import {
  applyMatToPoint,
  evaluateCamera,
  evaluateLayerProps,
  getCelStrokesAtFrame,
  getWorldMatrix,
  invertMat,
  isLayerActiveAtTime,
  resolveCelSequenceIndex,
} from '../../shared/engine.js';
import type { CelStroke, Layer, LayerProps, Project } from '../types';
import { drawAnimeBackdrop, drawAnimeCharacter, drawAnimeFx } from './animeRenderer';
import {
  getKeyedImageSource,
  getSlicedCel,
  getSyncedVideo,
  type CelKeyMode,
  type SlicedCel,
} from './celMediaCache';
import { renderSakugaCut } from './sakugaEngine';

const pathLengthCache = new Map<string, number>();

function getSvgPathLength(d: string): number {
  if (!d) return 0;
  const cached = pathLengthCache.get(d);
  if (cached !== undefined) return cached;
  try {
    const svgNS = 'http://www.w3.org/2000/svg';
    const pathEl = document.createElementNS(svgNS, 'path');
    pathEl.setAttribute('d', d);
    const len = pathEl.getTotalLength();
    if (pathLengthCache.size > 500) pathLengthCache.clear();
    pathLengthCache.set(d, len);
    return len;
  } catch {
    return 1000;
  }
}

function approximateRectPerimeter(w: number, h: number, r: number): number {
  const cr = Math.min(r, w / 2, h / 2);
  return 2 * (w + h) - 8 * cr + 2 * Math.PI * cr;
}

function approximateEllipsePerimeter(rx: number, ry: number): number {
  const h = Math.pow(rx - ry, 2) / Math.pow(rx + ry, 2);
  return Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

function buildPolygonPath(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  sides: number,
  isStar: boolean,
  innerRatio: number
): number {
  const count = Math.max(3, Math.round(sides || 5));
  const total = isStar ? count * 2 : count;
  let perim = 0;
  let prevX = 0;
  let prevY = 0;
  let firstX = 0;
  let firstY = 0;

  ctx.beginPath();
  for (let i = 0; i < total; i++) {
    const angle = (i * 2 * Math.PI) / total - Math.PI / 2;
    const mult = isStar && i % 2 === 1 ? innerRatio : 1;
    const x = Math.cos(angle) * rx * mult;
    const y = Math.sin(angle) * ry * mult;
    if (i === 0) {
      ctx.moveTo(x, y);
      firstX = x;
      firstY = y;
    } else {
      ctx.lineTo(x, y);
      perim += Math.hypot(x - prevX, y - prevY);
    }
    prevX = x;
    prevY = y;
  }
  ctx.closePath();
  perim += Math.hypot(firstX - prevX, firstY - prevY);
  return perim;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const cr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  if (cr === 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function applyTrimDash(
  ctx: CanvasRenderingContext2D,
  totalLength: number,
  trimStart: number,
  trimEnd: number,
  trimOffset: number
): boolean {
  const s = Math.max(0, Math.min(1, trimStart));
  const e = Math.max(0, Math.min(1, trimEnd));
  const lo = Math.min(s, e);
  const hi = Math.max(s, e);
  const frac = hi - lo;
  if (frac <= 0.0005) return false;
  if (frac >= 0.9995 && Math.abs(trimOffset) < 0.001) {
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    return true;
  }
  const visibleLen = totalLength * frac;
  const gapLen = Math.max(1, totalLength * 2);
  ctx.setLineDash([visibleLen, gapLen]);
  const offsetDist = ((lo + (trimOffset || 0)) % 1) * totalLength;
  ctx.lineDashOffset = -offsetDist;
  return true;
}

function drawCelStrokes(ctx: CanvasRenderingContext2D, strokes: CelStroke[]) {
  for (const st of strokes) {
    if (!st.points || st.points.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = st.color || '#111216';
    ctx.lineWidth = st.width || 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(st.points[0].x, st.points[0].y);
    for (let i = 1; i < st.points.length; i++) {
      ctx.lineTo(st.points[i].x, st.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export interface RenderOptions {
  showCheckerboard?: boolean;
  showGrid?: boolean;
  showSafeGuides?: boolean;
  showOverlays?: boolean;
  onionSkin?: boolean;
  selectedLayerId?: string | null;
}

export function getLayerLocalBounds(
  layer: Layer,
  p: LayerProps
): { x: number; y: number; w: number; h: number } {
  if (layer.type === 'celSequence') {
    const w = Math.max(120, Number(p.width ?? 1120));
    const h = Math.max(120, Number(p.height ?? 1080));
    return { x: -w / 2, y: -h / 2, w, h };
  }
  if (layer.type === 'image') {
    const w = Math.max(120, Number(p.width ?? 1920));
    const h = Math.max(120, Number(p.height ?? 1080));
    return { x: -w / 2, y: -h / 2, w, h };
  }
  if (layer.type === 'character') {
    return { x: -115, y: -335, w: 230, h: 350 };
  }
  if (layer.type === 'animeFx') {
    const w = Math.max(180, Number(p.width ?? 420));
    const h = Math.max(120, Number(p.height ?? 200));
    return { x: -w / 2, y: -h / 2, w, h };
  }
  if (layer.type === 'backdrop' || layer.type === 'cel') {
    return { x: -960, y: -540, w: 1920, h: 1080 };
  }
  if (
    layer.type === 'rect' ||
    layer.type === 'ellipse' ||
    layer.type === 'polygon' ||
    layer.type === 'star'
  ) {
    const w = Math.max(10, Number(p.width ?? 200));
    const h = Math.max(10, Number(p.height ?? 120));
    return { x: -w / 2, y: -h / 2, w, h };
  }
  if (layer.type === 'null') {
    return { x: -50, y: -50, w: 100, h: 100 };
  }
  if (layer.type === 'line') {
    const x2 = Number(p.x2 ?? 200);
    const y2 = Number(p.y2 ?? 0);
    const minX = Math.min(0, x2) - 10;
    const minY = Math.min(0, y2) - 10;
    const maxX = Math.max(0, x2) + 10;
    const maxY = Math.max(0, y2) + 10;
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
  if (layer.type === 'text') {
    const text = String(p.text ?? '');
    const lines = text.split('\n');
    const fs = Number(p.fontSize ?? 72);
    const lh = fs * Number(p.lineHeight ?? 1.2);
    const longest = Math.max(1, ...lines.map((l) => l.length));
    const estW = Math.max(60, longest * (fs * 0.62 + Number(p.letterSpacing ?? 0)));
    const estH = Math.max(fs, lines.length * lh);
    const align = p.textAlign || 'center';
    const x = align === 'left' ? 0 : align === 'right' ? -estW : -estW / 2;
    return { x, y: -estH / 2, w: estW, h: estH };
  }
  const w = Math.max(160, Number(p.width ?? 360));
  const h = Math.max(120, Number(p.height ?? 240));
  return { x: -w / 2, y: -h / 2, w, h };
}

export function hitTestLayer(
  project: Project,
  time: number,
  compX: number,
  compY: number
): Layer | null {
  const layerMap = new Map(project.layers.map((l) => [l.id, l]));
  for (let i = 0; i < project.layers.length; i++) {
    const layer = project.layers[i];
    if (layer.locked || layer.type === 'backdrop' || layer.type === 'cel' || layer.type === 'sakugaCut') continue;
    if (layer.type === 'image' && layer.props.fit === 'cover') continue;
    if (layer.type === 'animeFx' && (layer.props.fxKind === 'speedLines' || layer.props.fxKind === 'impactFlash')) {
      continue;
    }
    if (!isLayerActiveAtTime(layer, project.layers, time)) continue;
    const p = evaluateLayerProps(layer, time) as LayerProps;
    const m = getWorldMatrix(layer, layerMap, time);
    const inv = invertMat(m);
    const local = applyMatToPoint(inv, compX, compY);
    const b = getLayerLocalBounds(layer, p);
    const pad = 14;
    if (
      local.x >= b.x - pad &&
      local.x <= b.x + b.w + pad &&
      local.y >= b.y - pad &&
      local.y <= b.y + b.h + pad
    ) {
      return layer;
    }
  }
  return null;
}

function drawLayersPass(
  ctx: CanvasRenderingContext2D,
  project: Project,
  time: number,
  opts: {
    showOverlays?: boolean;
    skipBackdrop?: boolean;
    alphaScale?: number;
  }
) {
  const { width, height, fps } = project.composition;
  const frame = Math.floor(time * (fps || 24) + 1e-6);
  const layerMap = new Map(project.layers.map((l) => [l.id, l]));
  const alphaMult = opts.alphaScale ?? 1;

  for (let i = project.layers.length - 1; i >= 0; i--) {
    const layer = project.layers[i];
    if (opts.skipBackdrop && layer.type === 'backdrop') continue;
    if (opts.skipBackdrop && layer.type === 'image' && layer.props.fit === 'cover') continue;
    if (opts.skipBackdrop && layer.type === 'animeFx' && layer.props.fxKind === 'impactFlash') continue;
    if (!isLayerActiveAtTime(layer, project.layers, time)) continue;

    const p = evaluateLayerProps(layer, time) as LayerProps;
    const opacity = Math.max(0, Math.min(1, Number(p.opacity ?? 1))) * alphaMult;
    if (opacity <= 0.001 && layer.type !== 'null') continue;

    ctx.save();
    ctx.globalAlpha = opacity;
    if (p.blendMode && p.blendMode !== 'source-over') {
      ctx.globalCompositeOperation = String(p.blendMode) as GlobalCompositeOperation;
    }

    if (layer.type === 'sakugaCut') {
      const localSec = Math.max(0, time - Number(layer.inTime ?? 0));
      renderSakugaCut(ctx, width, height, localSec, p);
      ctx.restore();
      continue;
    }

    if (layer.type === 'backdrop') {
      drawAnimeBackdrop(ctx, width, height, p, frame);
      ctx.restore();
      continue;
    }

    if (layer.type === 'cel') {
      const strokes = getCelStrokesAtFrame(layer, frame) as CelStroke[];
      drawCelStrokes(ctx, strokes);
      ctx.restore();
      continue;
    }

    const m = getWorldMatrix(layer, layerMap, time);
    ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);

    if (layer.type === 'image') {
      const src = String(p.src || '');
      const keyMode = (String(p.keyMode || 'none') as CelKeyMode);
      const threshold = Number(p.keyThreshold ?? 42);
      const img = getKeyedImageSource(src, keyMode, threshold);
      if (img) {
        const iw = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
        const ih = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
        const fit = String(p.fit || 'cover');
        const flipX = Number(p.flipX ?? 1) < 0 ? -1 : 1;
        ctx.scale(flipX, 1);

        if (fit === 'cover') {
          const coverScale = Math.max(width / Math.max(1, iw), height / Math.max(1, ih));
          const dw = iw * coverScale;
          const dh = ih * coverScale;
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        } else if (fit === 'contain') {
          const containScale = Math.min(width / Math.max(1, iw), height / Math.max(1, ih));
          const dw = iw * containScale;
          const dh = ih * containScale;
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        } else {
          const dw = Number(p.width || iw);
          const dh = Number(p.height || ih);
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        }
      }
      ctx.restore();
      continue;
    }

    if (layer.type === 'video') {
      const src = String(p.src || '');
      const localSec = Math.max(0, time - Number(layer.inTime ?? 0));
      const speed = Math.max(0.1, Number(p.speed ?? 1));
      const step = Math.max(1, Math.round(Number(p.animeStep ?? 2)));
      // Quantize video timestamp to authentic Toei Anime-on-2s (12fps) or 1s (24fps) cadence!
      const quantFrame = Math.floor((localSec * (fps || 24)) / step) * step;
      const vidTime = Number(p.trimVideoStart ?? 0) + (quantFrame / (fps || 24)) * speed;
      const vid = getSyncedVideo(src, vidTime);
      if (vid) {
        const vw = vid.videoWidth || width;
        const vh = vid.videoHeight || height;
        const fit = String(p.fit || 'cover');
        const flipX = Number(p.flipX ?? 1) < 0 ? -1 : 1;
        ctx.scale(flipX, 1);
        if (fit === 'cover') {
          const s = Math.max(width / Math.max(1, vw), height / Math.max(1, vh));
          ctx.drawImage(vid, -(vw * s) / 2, -(vh * s) / 2, vw * s, vh * s);
        } else if (fit === 'contain') {
          const s = Math.min(width / Math.max(1, vw), height / Math.max(1, vh));
          ctx.drawImage(vid, -(vw * s) / 2, -(vh * s) / 2, vw * s, vh * s);
        } else {
          const dw = Number(p.width || vw);
          const dh = Number(p.height || vh);
          ctx.drawImage(vid, -dw / 2, -dh / 2, dw, dh);
        }
      }
      ctx.restore();
      continue;
    }

    if (layer.type === 'celSequence') {
      const localSec = Math.max(0, time - Number(layer.inTime ?? 0));
      const localFrame = Math.floor(localSec * (fps || 24) + 1e-6);
      const celIdx = resolveCelSequenceIndex(layer, localFrame);
      const keyMode = (String(p.keyMode || 'green') as CelKeyMode);
      const threshold = Number(p.keyThreshold ?? 40);
      const flipX = Number(p.flipX ?? 1) < 0 ? -1 : 1;
      const boxW = Math.max(64, Number(p.width ?? 1220));
      const boxH = Math.max(64, Number(p.height ?? 820));
      const inset = Math.max(0, Math.min(0.15, Number(p.insetCrop ?? 0.015)));
      const alignFeet = Boolean(p.alignFeet ?? 1);
      const motionTrail = Math.max(0, Math.min(0.6, Number(p.motionTrail ?? 0)));
      ctx.scale(flipX, 1);

      const fetchCelByIndex = (idx: number): SlicedCel | null => {
        if (Array.isArray(layer.celImages) && layer.celImages.length > 0) {
          const item = layer.celImages[Math.max(0, Math.min(layer.celImages.length - 1, idx))];
          return getSlicedCel(item.src, 0, 0, 1, 1, 0, keyMode, threshold);
        }
        if (Array.isArray(layer.sheets) && layer.sheets.length > 0) {
          let cursor = 0;
          for (const sh of layer.sheets) {
            const c = Math.max(1, Number(sh.cols || 2));
            const r = Math.max(1, Number(sh.rows || 2));
            const count = c * r;
            if (idx < cursor + count) {
              const local = idx - cursor;
              return getSlicedCel(sh.src, local % c, Math.floor(local / c), c, r, inset, keyMode, threshold);
            }
            cursor += count;
          }
          const last = layer.sheets[layer.sheets.length - 1];
          const c = Math.max(1, Number(last.cols || 2));
          const r = Math.max(1, Number(last.rows || 2));
          return getSlicedCel(last.src, c - 1, r - 1, c, r, inset, keyMode, threshold);
        }
        if (p.sheetSrc) {
          const cols = Math.max(1, Number(p.cols ?? 2));
          const rows = Math.max(1, Number(p.rows ?? 2));
          const col = idx % cols;
          const row = Math.floor(idx / cols) % rows;
          return getSlicedCel(String(p.sheetSrc), col, row, cols, rows, inset, keyMode, threshold);
        }
        return null;
      };

      const drawSliced = (cel: SlicedCel, offsetX = 0) => {
        const s = Math.min(boxW / Math.max(1, cel.w), boxH / Math.max(1, cel.h));
        const dw = cel.w * s;
        const dh = cel.h * s;
        if (alignFeet) {
          // Pin the exact tight non-transparent foot bottom & horizontal center so multi-sheet cuts NEVER hop!
          const contentCenterX = ((cel.minX + cel.maxX) * 0.5) * s;
          const footBottomY = cel.maxY * s;
          ctx.drawImage(cel.canvas, -contentCenterX + offsetX, boxH * 0.45 - footBottomY, dw, dh);
        } else {
          ctx.drawImage(cel.canvas, -dw / 2 + offsetX, -dh / 2, dw, dh);
        }
      };

      // Optional subtle 1-frame sakuga motion echo during fast transitions
      if (motionTrail > 0.02 && localFrame > 0) {
        const prevIdx = resolveCelSequenceIndex(layer, Math.max(0, localFrame - 2));
        if (prevIdx !== celIdx) {
          const prevCel = fetchCelByIndex(prevIdx);
          if (prevCel) {
            ctx.save();
            ctx.globalAlpha = opacity * motionTrail;
            drawSliced(prevCel, -22);
            ctx.restore();
          }
        }
      }

      const activeCel = fetchCelByIndex(celIdx);
      if (activeCel) {
        drawSliced(activeCel, 0);
      }
      ctx.restore();
      continue;
    }

    if (layer.type === 'character') {
      drawAnimeCharacter(ctx, p, frame);
      ctx.restore();
      continue;
    }

    if (layer.type === 'animeFx') {
      drawAnimeFx(ctx, p, width, height, frame);
      ctx.restore();
      continue;
    }

    const hasFill = Boolean(p.fill && p.fill !== 'none');
    const sw = Number(p.strokeWidth ?? 0);
    const hasStroke = Boolean(p.stroke && p.stroke !== 'none' && sw > 0);
    ctx.lineCap = (p.strokeCap as CanvasLineCap) || 'round';
    ctx.lineJoin = (p.strokeJoin as CanvasLineJoin) || 'round';
    ctx.lineWidth = sw;
    if (hasFill) ctx.fillStyle = String(p.fill);
    if (hasStroke) ctx.strokeStyle = String(p.stroke);

    const trimStart = Number(p.trimStart ?? 0);
    const trimEnd = Number(p.trimEnd ?? 1);
    const trimOffset = Number(p.trimOffset ?? 0);

    if (layer.type === 'rect') {
      const w = Number(p.width ?? 200);
      const h = Number(p.height ?? 120);
      const r = Number(p.cornerRadius ?? 0);
      drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, r);
      if (hasFill) ctx.fill();
      if (hasStroke) {
        const perim = approximateRectPerimeter(w, h, r);
        if (applyTrimDash(ctx, perim, trimStart, trimEnd, trimOffset)) ctx.stroke();
      }
    } else if (layer.type === 'ellipse') {
      const rx = Math.max(0.5, Number(p.width ?? 200) / 2);
      const ry = Math.max(0.5, Number(p.height ?? 200) / 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      if (hasFill) ctx.fill();
      if (hasStroke) {
        const perim = approximateEllipsePerimeter(rx, ry);
        if (applyTrimDash(ctx, perim, trimStart, trimEnd, trimOffset)) ctx.stroke();
      }
    } else if (layer.type === 'polygon' || layer.type === 'star') {
      const rx = Math.max(1, Number(p.width ?? 200) / 2);
      const ry = Math.max(1, Number(p.height ?? 200) / 2);
      const perim = buildPolygonPath(
        ctx,
        rx,
        ry,
        Number(p.points ?? 5),
        layer.type === 'star',
        Number(p.innerRadius ?? 0.45)
      );
      if (hasFill) ctx.fill();
      if (hasStroke) {
        if (applyTrimDash(ctx, perim, trimStart, trimEnd, trimOffset)) ctx.stroke();
      }
    } else if (layer.type === 'line') {
      const x2 = Number(p.x2 ?? 240);
      const y2 = Number(p.y2 ?? 0);
      const s = Math.max(0, Math.min(1, trimStart));
      const e = Math.max(0, Math.min(1, trimEnd));
      const lo = Math.min(s, e);
      const hi = Math.max(s, e);
      if (hi - lo > 0.0005 && hasStroke) {
        ctx.beginPath();
        ctx.moveTo(x2 * lo, y2 * lo);
        ctx.lineTo(x2 * hi, y2 * hi);
        ctx.stroke();
      }
    } else if (layer.type === 'path') {
      const d = String(p.d || '');
      if (d) {
        try {
          const path2d = new Path2D(d);
          if (hasFill) ctx.fill(path2d);
          if (hasStroke) {
            const totalLen = getSvgPathLength(d);
            if (applyTrimDash(ctx, totalLen, trimStart, trimEnd, trimOffset)) {
              ctx.stroke(path2d);
            }
          }
        } catch {
          // ignore
        }
      }
    } else if (layer.type === 'text') {
      const fullText = String(p.text ?? '');
      const reveal = Math.max(0, Math.min(1, Number(p.textReveal ?? 1)));
      const shown = fullText.slice(0, Math.round(fullText.length * reveal));
      const fs = Math.max(4, Number(p.fontSize ?? 72));
      const weight = String(p.fontWeight || '700');
      const family = String(p.fontFamily || 'Segoe UI, Inter, sans-serif');
      const align = (p.textAlign as CanvasTextAlign) || 'center';
      const spacing = Number(p.letterSpacing ?? 0);
      const lh = fs * Number(p.lineHeight ?? 1.2);

      ctx.font = `${weight} ${fs}px ${family}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = align;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
      }

      const lines = shown.split('\n');
      const startY = -((lines.length - 1) * lh) / 2;
      lines.forEach((line, idx) => {
        const y = startY + idx * lh;
        if (hasStroke) ctx.strokeText(line, 0, y);
        if (hasFill) ctx.fillText(line, 0, y);
      });
    } else if (layer.type === 'null' && opts.showOverlays) {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#d94848';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-45, -45, 90, 90);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderComposition(
  ctx: CanvasRenderingContext2D,
  project: Project,
  time: number,
  options: RenderOptions = {}
) {
  const { width, height, backgroundColor, fps, duration } = project.composition;
  ctx.save();

  // 1. Background or Checkerboard
  if (options.showCheckerboard) {
    const sq = 24;
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#252525';
    for (let y = 0; y < height; y += sq) {
      for (let x = ((y / sq) % 2) * sq; x < width; x += sq * 2) {
        ctx.fillRect(x, y, sq, sq);
      }
    }
  } else {
    ctx.fillStyle = backgroundColor || '#141518';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Apply 2D Anime Camera (Zoom, Pan, Tilt, Per-Frame Impact Shake!)
  const cam = evaluateCamera(project, time);
  ctx.save();
  ctx.translate(width / 2 + cam.x, height / 2 + cam.y);
  ctx.rotate((cam.rotation * Math.PI) / 180);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-width / 2, -height / 2);

  // 3. Adobe Animate Onion Skinning Ghosts (Previous & Next Frames)
  if (options.onionSkin && options.showOverlays) {
    const frameDur = 1 / (fps || 24);
    const prev2 = time - frameDur * 2;
    const prev1 = time - frameDur;
    const next1 = time + frameDur;
    if (prev2 >= 0) {
      drawLayersPass(ctx, project, prev2, { skipBackdrop: true, alphaScale: 0.14 });
    }
    if (prev1 >= 0) {
      drawLayersPass(ctx, project, prev1, { skipBackdrop: true, alphaScale: 0.24 });
    }
    if (next1 <= duration) {
      drawLayersPass(ctx, project, next1, { skipBackdrop: true, alphaScale: 0.2 });
    }
  }

  // 4. Current Frame Full Render
  drawLayersPass(ctx, project, time, { showOverlays: options.showOverlays });

  // 5. Editor Selection Gizmo (inside camera space)
  if (options.showOverlays && options.selectedLayerId) {
    const layerMap = new Map(project.layers.map((l) => [l.id, l]));
    const sel = layerMap.get(options.selectedLayerId);
    if (sel && sel.type !== 'backdrop' && sel.type !== 'cel' && sel.type !== 'sakugaCut') {
      const p = evaluateLayerProps(sel, time) as LayerProps;
      const m = getWorldMatrix(sel, layerMap, time);
      const b = getLayerLocalBounds(sel, p);

      const corners = [
        applyMatToPoint(m, b.x, b.y),
        applyMatToPoint(m, b.x + b.w, b.y),
        applyMatToPoint(m, b.x + b.w, b.y + b.h),
        applyMatToPoint(m, b.x, b.y + b.h),
      ];
      const anchorWorld = applyMatToPoint(m, Number(p.anchorX ?? 0), Number(p.anchorY ?? 0));

      ctx.save();
      ctx.strokeStyle = '#2d8ceb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      ctx.lineTo(corners[1].x, corners[1].y);
      ctx.lineTo(corners[2].x, corners[2].y);
      ctx.lineTo(corners[3].x, corners[3].y);
      ctx.closePath();
      ctx.stroke();

      const hs = 8;
      for (const c of corners) {
        ctx.fillStyle = '#141414';
        ctx.fillRect(c.x - hs / 2, c.y - hs / 2, hs, hs);
        ctx.strokeStyle = '#4aa8f5';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x - hs / 2, c.y - hs / 2, hs, hs);
      }

      ctx.strokeStyle = '#e05252';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(anchorWorld.x, anchorWorld.y, 7, 0, Math.PI * 2);
      ctx.moveTo(anchorWorld.x - 13, anchorWorld.y);
      ctx.lineTo(anchorWorld.x + 13, anchorWorld.y);
      ctx.moveTo(anchorWorld.x, anchorWorld.y - 13);
      ctx.lineTo(anchorWorld.x, anchorWorld.y + 13);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore(); // end camera

  // 6. Screen-Space Guides (Grid + Title/Action Safe)
  if (options.showGrid) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    const step = 120;
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (options.showSafeGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 168, 245, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(width * 0.05, height * 0.05, width * 0.9, height * 0.9);
    ctx.strokeRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    ctx.restore();
  }

  ctx.restore();
}

export function captureProjectToPng(
  project: Project,
  opts: { time?: number; times?: number[] | null; width?: number; height?: number | null }
): { dataUrl: string; width: number; height: number; time: number } {
  const comp = project.composition;
  const aspect = comp.height / comp.width;

  if (Array.isArray(opts.times) && opts.times.length > 0) {
    const count = Math.min(8, opts.times.length);
    const tileW = Math.max(160, Math.min(480, Math.round((opts.width || 1280) / count)));
    const tileH = Math.round(tileW * aspect);
    const totalW = tileW * count;
    const totalH = tileH + 22;

    const canvas = document.createElement('canvas');
    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0e0e0e';
    ctx.fillRect(0, 0, totalW, totalH);

    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = comp.width;
    frameCanvas.height = comp.height;
    const fCtx = frameCanvas.getContext('2d')!;

    for (let i = 0; i < count; i++) {
      const t = Number(opts.times[i]);
      renderComposition(fCtx, project, t, { showOverlays: false });
      ctx.drawImage(frameCanvas, i * tileW, 0, tileW, tileH);
      ctx.strokeStyle = '#333333';
      ctx.lineWidth = 1;
      ctx.strokeRect(i * tileW + 0.5, 0.5, tileW - 1, tileH - 1);
      ctx.fillStyle = '#4aa8f5';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText(`t = ${t.toFixed(2)}s`, i * tileW + 8, tileH + 15);
    }

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: totalW,
      height: totalH,
      time: opts.times[0],
    };
  }

  const targetW = Math.max(120, Math.min(comp.width, Math.round(opts.width || 960)));
  const targetH = opts.height ? Math.round(opts.height) : Math.round(targetW * aspect);
  const t = Number(opts.time ?? 0);

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = comp.width;
  fullCanvas.height = comp.height;
  const fCtx = fullCanvas.getContext('2d')!;
  renderComposition(fCtx, project, t, { showOverlays: false });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const oCtx = outCanvas.getContext('2d')!;
  oCtx.drawImage(fullCanvas, 0, 0, targetW, targetH);

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    width: targetW,
    height: targetH,
    time: t,
  };
}

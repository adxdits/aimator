// High-speed Image, Multi-Sheet Cel Slicer, Auto Foot-Pin Aligner & Video Sync Cache
// Automatically keys #00FF00 green screen (with ink despill!), white paper, or black VFX,
// and computes tight alpha bounding boxes per cel so multi-sheet characters NEVER jump or float!

type Listener = () => void;

const rawImages = new Map<string, HTMLImageElement | 'loading' | 'error'>();
const processedCache = new Map<string, HTMLCanvasElement>();
const celSliceCache = new Map<string, SlicedCel>();
const videoCache = new Map<string, HTMLVideoElement>();
const listeners = new Set<Listener>();

export interface SlicedCel {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  // Tight non-transparent bounds inside this cel
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  contentW: number;
  contentH: number;
}

export function subscribeMediaReady(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notifyAll() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

export function getLoadedImage(src: string): HTMLImageElement | null {
  if (!src) return null;
  const existing = rawImages.get(src);
  if (existing instanceof HTMLImageElement) return existing;
  if (existing === 'loading' || existing === 'error') return null;

  rawImages.set(src, 'loading');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    rawImages.set(src, img);
    notifyAll();
  };
  img.onerror = () => {
    rawImages.set(src, 'error');
  };
  img.src = src;
  return null;
}

export function getSyncedVideo(src: string, targetSec: number): HTMLVideoElement | null {
  if (!src) return null;
  let vid = videoCache.get(src);
  if (!vid) {
    vid = document.createElement('video');
    vid.src = src;
    vid.muted = true;
    vid.playsInline = true;
    vid.crossOrigin = 'anonymous';
    vid.preload = 'auto';
    vid.onloadeddata = () => notifyAll();
    vid.onseeked = () => notifyAll();
    videoCache.set(src, vid);
  }
  if (vid.readyState >= 2) {
    const dur = vid.duration || 10;
    const clamped = Math.max(0, Math.min(dur - 0.02, targetSec));
    if (Math.abs(vid.currentTime - clamped) > 0.035 && !vid.seeking) {
      try {
        vid.currentTime = clamped;
      } catch {
        // ignore seek race
      }
    }
    return vid;
  }
  return null;
}

export type CelKeyMode = 'none' | 'green' | 'white' | 'black';

function runKeyerOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  keyMode: CelKeyMode,
  threshold: number
): { minX: number; maxX: number; minY: number; maxY: number } {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const thr = Math.max(5, Math.min(180, Number(threshold || 42)));

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  if (keyMode === 'green') {
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = rowOffset + x * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const maxRB = r > b ? r : b;
        const greenDiff = g - maxRB;

        if (greenDiff > thr && g > 70) {
          const feather = Math.min(1, (greenDiff - thr) / 34);
          d[i + 3] = Math.round(d[i + 3] * (1 - feather));
        }
        // Clean green despill on black sumi ink & colored edges
        if (g > maxRB + 5 && d[i + 3] > 0) {
          d[i + 1] = Math.round(maxRB + (g - maxRB) * 0.2);
        }
        if (d[i + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else if (keyMode === 'white') {
    const cutoff = 255 - thr;
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = rowOffset + x * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (luma > cutoff && sat < 35) {
          const feather = Math.min(1, (luma - cutoff) / Math.max(12, thr));
          d[i + 3] = Math.round(d[i + 3] * (1 - feather));
        }
        if (d[i + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else if (keyMode === 'black') {
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = rowOffset + x * 4;
        const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (luma < thr) {
          d[i + 3] = Math.round((luma / thr) * d[i + 3]);
        }
        if (d[i + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else {
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (d[rowOffset + x * 4 + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  if (keyMode !== 'none') {
    ctx.putImageData(imgData, 0, 0);
  }
  if (minX >= maxX || minY >= maxY) {
    return { minX: 0, maxX: w, minY: 0, maxY: h };
  }
  return { minX, maxX, minY, maxY };
}

export function getKeyedImageSource(
  src: string,
  keyMode: CelKeyMode = 'none',
  threshold = 42
): HTMLImageElement | HTMLCanvasElement | null {
  const img = getLoadedImage(src);
  if (!img) return null;
  if (!keyMode || keyMode === 'none') return img;

  const cacheKey = `${src}::${keyMode}::${Math.round(threshold)}`;
  const cached = processedCache.get(cacheKey);
  if (cached) return cached;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return img;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img;
  ctx.drawImage(img, 0, 0);

  try {
    runKeyerOnCanvas(ctx, w, h, keyMode, threshold);
    if (processedCache.size > 48) {
      const firstKey = processedCache.keys().next().value;
      if (firstKey) processedCache.delete(firstKey);
    }
    processedCache.set(cacheKey, canvas);
    return canvas;
  } catch {
    return img;
  }
}

// Slice, key, and measure tight character foot-pin bounds for a single cell inside a Genga sheet!
export function getSlicedCel(
  src: string,
  col: number,
  row: number,
  cols: number,
  rows: number,
  insetCrop: number,
  keyMode: CelKeyMode,
  threshold: number
): SlicedCel | null {
  const img = getLoadedImage(src);
  if (!img) return null;

  const key = `${src}::${col},${row}/${cols}x${rows}::${insetCrop.toFixed(3)}::${keyMode}::${Math.round(threshold)}`;
  const cached = celSliceCache.get(key);
  if (cached) return cached;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;

  const cellW = iw / Math.max(1, cols);
  const cellH = ih / Math.max(1, rows);
  const inset = Math.max(0, Math.min(0.15, insetCrop));
  const sx = Math.round(col * cellW + cellW * inset);
  const sy = Math.round(row * cellH + cellH * inset);
  const sw = Math.max(8, Math.round(cellW * (1 - inset * 2)));
  const sh = Math.max(8, Math.round(cellH * (1 - inset * 2)));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  let bounds = { minX: 0, maxX: sw, minY: 0, maxY: sh };
  try {
    bounds = runKeyerOnCanvas(ctx, sw, sh, keyMode, threshold);
  } catch {
    // ignore taint
  }

  const sliced: SlicedCel = {
    canvas,
    w: sw,
    h: sh,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minY: bounds.minY,
    maxY: bounds.maxY,
    contentW: Math.max(1, bounds.maxX - bounds.minX),
    contentH: Math.max(1, bounds.maxY - bounds.minY),
  };

  if (celSliceCache.size > 160) {
    const firstKey = celSliceCache.keys().next().value;
    if (firstKey) celSliceCache.delete(firstKey);
  }
  celSliceCache.set(key, sliced);
  return sliced;
}

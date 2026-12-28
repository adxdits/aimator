import { CHARACTER_ARCHETYPES, ANIME_POSES } from './animeData.js';
import { evaluateEasing } from './easings.js';

// Classic Adobe After Effects Layer Label Colors (strictly flat solid colors)
export const AE_LABEL_COLORS = {
  red: '#b53838',
  yellow: '#d9c53b',
  aqua: '#4da8b8',
  pink: '#cf8da5',
  lavender: '#8c8cb8',
  peach: '#d49e72',
  seafoam: '#7aa686',
  blue: '#4d77d9',
  green: '#4c9c56',
  purple: '#8e4cb8',
  orange: '#d97a26',
  cyan: '#3298db',
  none: '#525252',
};

export const AE_LABEL_NAMES = Object.keys(AE_LABEL_COLORS);

export const LAYER_TYPES = [
  'sakugaCut',
  'celSequence',
  'video',
  'image',
  'cel',
  'animeFx',
  'character',
  'backdrop',
  'text',
  'rect',
  'ellipse',
  'polygon',
  'star',
  'line',
  'path',
  'null',
];

export const ANIMATABLE_PROPS = [
  'x',
  'y',
  'anchorX',
  'anchorY',
  'scaleX',
  'scaleY',
  'rotation',
  'opacity',
  'width',
  'height',
  'cornerRadius',
  'strokeWidth',
  'trimStart',
  'trimEnd',
  'trimOffset',
  'fill',
  'stroke',
  'fontSize',
  'letterSpacing',
  'textReveal',
  // Anime Character Rig Bones & Expression Frame Swaps
  'torsoTilt',
  'headTilt',
  'leftUpperArm',
  'leftForearm',
  'rightUpperArm',
  'rightForearm',
  'leftThigh',
  'leftShin',
  'rightThigh',
  'rightShin',
  'armStretch',
  'capeFlow',
  'squashX',
  'squashY',
  'facing',
  'expression',
  'mouth',
  // Anime VFX Animation Props
  'fxProgress',
  'fxIntensity',
  // Camera Props
  'zoom',
  'shake',
];

export const COLOR_PROPS = new Set(['fill', 'stroke', 'primaryColor', 'secondaryColor']);
export const STEP_PROPS = new Set(['expression', 'mouth', 'facing', 'weapon', 'hat']);

let idCounter = 1;
export function genId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 7);
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${rand}`;
}

export function defaultPropsForType(type, comp = { width: 1920, height: 1080 }, subtype = null) {
  const cx = Math.round((comp?.width ?? 1920) / 2);
  const cy = Math.round((comp?.height ?? 1080) / 2);
  const base = {
    x: cx,
    y: cy,
    anchorX: 0,
    anchorY: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    fill: '#2d8ceb',
    stroke: '#111217',
    strokeWidth: 0,
    strokeCap: 'round',
    strokeJoin: 'round',
    width: 240,
    height: 160,
    cornerRadius: 0,
    points: 5,
    innerRadius: 0.45,
    x2: 260,
    y2: 0,
    d: 'M -120 0 L 0 -90 L 120 0 L 0 90 Z',
    trimStart: 0,
    trimEnd: 1,
    trimOffset: 0,
    text: 'DON!!',
    fontSize: 84,
    fontFamily: 'Impact, Segoe UI, Arial Black, sans-serif',
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 2,
    lineHeight: 1.2,
    textReveal: 1,
  };

  if (type === 'image') {
    return {
      ...base,
      x: cx,
      y: cy,
      src: subtype || '',
      fit: 'cover',
      blendMode: 'source-over',
      keyMode: 'none',
      keyThreshold: 42,
      parallax: 1,
      flipX: 1,
    };
  }

  if (type === 'sakugaCut') {
    return {
      ...base,
      x: cx,
      y: cy,
      primaryColor: '#b8252f',
      secondaryColor: '#48d6ff',
      sceneStyle: subtype || 'stormDuel',
    };
  }

  if (type === 'video') {
    return {
      ...base,
      x: cx,
      y: cy,
      src: subtype || '',
      fit: 'cover',
      blendMode: 'source-over',
      animeStep: 2, // Authentic Toei 12fps-on-2s cadence (1 = full 24fps smooth)
      speed: 1,
      trimVideoStart: 0,
      flipX: 1,
    };
  }

  if (type === 'celSequence') {
    return {
      ...base,
      x: cx,
      y: cy,
      width: 1220,
      height: 820,
      sheetSrc: subtype || '',
      cols: 2,
      rows: 2,
      insetCrop: 0.015,
      keyMode: 'green',
      keyThreshold: 40,
      alignFeet: 1,
      motionTrail: 0.22,
      blendMode: 'source-over',
      loopSequence: 1,
      holdDefault: 2,
      flipX: 1,
      parallax: 1,
    };
  }

  if (type === 'character') {
    const archetypeKey = subtype && CHARACTER_ARCHETYPES[subtype] ? subtype : 'pirate';
    const arch = CHARACTER_ARCHETYPES[archetypeKey];
    return {
      ...base,
      x: cx,
      y: Math.round((comp?.height ?? 1080) * 0.72),
      scaleX: 1.15,
      scaleY: 1.15,
      archetype: archetypeKey,
      facing: 1,
      skinColor: arch.skinColor,
      skinShadow: arch.skinShadow,
      hairColor: arch.hairColor,
      hairStyle: arch.hairStyle,
      hat: arch.hat,
      outfitPrimary: arch.outfitPrimary,
      outfitSecondary: arch.outfitSecondary,
      beltColor: arch.beltColor,
      capeColor: arch.capeColor,
      shoeColor: arch.shoeColor,
      eyeColor: arch.eyeColor,
      scar: arch.scar,
      weapon: arch.weapon,
      expression: arch.expression,
      mouth: arch.mouth,
      inkColor: '#111216',
      ...ANIME_POSES.battleStance,
    };
  }

  if (type === 'animeFx') {
    const fxKind = subtype || 'speedLines';
    const fxDefaults = {
      speedLines: { x: cx, y: cy, primaryColor: '#f5f7fa', secondaryColor: '#111217', fxIntensity: 1, fxProgress: 0.5 },
      impactFlash: { x: cx, y: cy, primaryColor: '#ffffff', secondaryColor: '#0c0d10', fxIntensity: 1, fxProgress: 0.5 },
      slashArc: { x: cx, y: cy, width: 760, height: 340, primaryColor: '#4ad4ff', secondaryColor: '#ffffff', fxIntensity: 1, fxProgress: 0.6 },
      auraFlames: { x: cx, y: Math.round((comp?.height ?? 1080) * 0.72), width: 320, height: 420, primaryColor: '#f0b929', secondaryColor: '#fff0a6', fxIntensity: 1, fxProgress: 0.5 },
      dustBurst: { x: cx, y: Math.round((comp?.height ?? 1080) * 0.78), width: 380, height: 180, primaryColor: '#d9dfe8', secondaryColor: '#98a3b3', fxIntensity: 1, fxProgress: 0.5 },
      shockwave: { x: cx, y: cy, width: 420, height: 420, primaryColor: '#ffffff', secondaryColor: '#e05252', fxIntensity: 1, fxProgress: 0.5 },
      sfxText: { x: cx, y: Math.round((comp?.height ?? 1080) * 0.25), text: 'DON!!', fontSize: 168, primaryColor: '#f5f5f5', secondaryColor: '#d93838', rotation: -8, fxIntensity: 1, fxProgress: 1 },
      speechBubble: { x: cx, y: Math.round((comp?.height ?? 1080) * 0.24), width: 520, height: 150, text: 'I AM GOING TO BE KING!', fontSize: 32, primaryColor: '#ffffff', secondaryColor: '#111216', bubbleStyle: 'shout', tailDir: 'left' },
    };
    return {
      ...base,
      fxKind,
      ...(fxDefaults[fxKind] || fxDefaults.speedLines),
    };
  }

  if (type === 'backdrop') {
    return {
      ...base,
      x: cx,
      y: cy,
      backdropStyle: subtype || 'grandLineSea',
      skyColor: '#2d7ec9',
      horizonColor: '#76b5e8',
      seaColor: '#1d4c85',
      groundColor: '#7a5233',
      sunColor: '#f5dc7a',
      accentColor: '#14171f',
    };
  }

  if (type === 'cel') {
    return {
      ...base,
      x: 0,
      y: 0,
      stroke: '#111216',
      strokeWidth: 6,
    };
  }

  switch (type) {
    case 'rect':
      return { ...base, width: 260, height: 160, fill: '#2d8ceb' };
    case 'ellipse':
      return { ...base, width: 200, height: 200, fill: '#e05252' };
    case 'polygon':
      return { ...base, width: 200, height: 200, points: 6, fill: '#4c9c56' };
    case 'star':
      return { ...base, width: 220, height: 220, points: 5, innerRadius: 0.45, fill: '#d9c53b' };
    case 'line':
      return { ...base, fill: 'none', stroke: '#f0f0f0', strokeWidth: 8, x2: 320, y2: 0 };
    case 'path':
      return {
        ...base,
        fill: 'none',
        stroke: '#3fa9f5',
        strokeWidth: 8,
        d: 'M -180 40 C -90 -100, 90 -100, 180 40',
      };
    case 'text':
      return {
        ...base,
        fill: '#f2f2f2',
        stroke: '#111216',
        strokeWidth: 8,
        text: 'TO BE CONTINUED',
        fontSize: 82,
        fontWeight: '800',
        letterSpacing: 4,
      };
    case 'null':
      return { ...base, width: 100, height: 100, fill: 'none', stroke: 'none' };
    default:
      return base;
  }
}

export function defaultLabelColorForType(type) {
  switch (type) {
    case 'sakugaCut':
      return 'red';
    case 'celSequence':
      return 'orange';
    case 'image':
      return 'seafoam';
    case 'character':
      return 'orange';
    case 'animeFx':
      return 'yellow';
    case 'cel':
      return 'cyan';
    case 'backdrop':
      return 'seafoam';
    case 'text':
      return 'peach';
    case 'rect':
      return 'aqua';
    case 'ellipse':
      return 'blue';
    case 'polygon':
      return 'green';
    case 'star':
      return 'yellow';
    case 'line':
      return 'orange';
    case 'path':
      return 'purple';
    case 'null':
      return 'lavender';
    default:
      return 'lavender';
  }
}

export function createEmptyProject(opts = {}) {
  const duration = Number(opts.duration ?? 4);
  const fps = Number(opts.fps ?? 24);
  return {
    version: '2.0',
    name: opts.name ?? 'Untitled Anime Scene',
    composition: {
      name: opts.compName ?? 'Scene_01_24fps',
      width: Number(opts.width ?? 1920),
      height: Number(opts.height ?? 1080),
      fps,
      duration: duration > 0 ? duration : 4,
      backgroundColor: opts.backgroundColor ?? '#141518',
    },
    camera: {
      x: 0,
      y: 0,
      zoom: 1,
      rotation: 0,
      shake: 0,
      keyframes: {},
    },
    layers: [],
  };
}

function parseHexColor(hex) {
  if (typeof hex !== 'string') return null;
  let clean = hex.trim();
  if (!clean.startsWith('#')) return null;
  clean = clean.slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
}

function toHexColor(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const hex = (n) => clamp(n).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function interpolateColor(c1, c2, t) {
  const a = parseHexColor(c1);
  const b = parseHexColor(c2);
  if (!a || !b) return t < 0.5 ? c1 : c2;
  return toHexColor(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

export function evaluateKeyframesValue(kfs, baseVal, propName, time) {
  if (!kfs || kfs.length === 0) return baseVal;
  const sorted = kfs.length > 1 ? [...kfs].sort((a, b) => a.time - b.time) : kfs;
  if (time <= sorted[0].time) return sorted[0].value;
  if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (time >= k0.time && time <= k1.time) {
      const span = k1.time - k0.time;
      if (span <= 1e-6) return k1.value;
      const rawT = (time - k0.time) / span;
      if (STEP_PROPS.has(propName) || k0.easing === 'hold') {
        return rawT >= 0.9999 ? k1.value : k0.value;
      }
      const easing = k0.easing ?? k1.easing ?? 'linear';
      const easedT = evaluateEasing(easing, rawT);

      if (COLOR_PROPS.has(propName)) {
        return interpolateColor(k0.value, k1.value, easedT);
      }
      if (typeof k0.value === 'string' && typeof k1.value === 'string') {
        return rawT >= 0.9999 ? k1.value : k0.value;
      }
      const v0 = Number(k0.value);
      const v1 = Number(k1.value);
      if (Number.isNaN(v0) || Number.isNaN(v1)) return rawT < 0.5 ? k0.value : k1.value;
      return v0 + (v1 - v0) * easedT;
    }
  }
  return baseVal;
}

export function evaluateProperty(layer, propName, time) {
  return evaluateKeyframesValue(layer.keyframes?.[propName], layer.props?.[propName], propName, time);
}

export function evaluateLayerProps(layer, time) {
  const out = { ...layer.props };
  if (layer.keyframes) {
    for (const propName of Object.keys(layer.keyframes)) {
      if (layer.keyframes[propName]?.length > 0) {
        out[propName] = evaluateProperty(layer, propName, time);
      }
    }
  }
  return out;
}

export function evaluateCamera(project, time) {
  const cam = project.camera || { x: 0, y: 0, zoom: 1, rotation: 0, shake: 0, keyframes: {} };
  const kfs = cam.keyframes || {};
  const x = Number(evaluateKeyframesValue(kfs.x, cam.x ?? 0, 'x', time) ?? 0);
  const y = Number(evaluateKeyframesValue(kfs.y, cam.y ?? 0, 'y', time) ?? 0);
  const zoom = Math.max(0.2, Number(evaluateKeyframesValue(kfs.zoom, cam.zoom ?? 1, 'zoom', time) ?? 1));
  const rotation = Number(evaluateKeyframesValue(kfs.rotation, cam.rotation ?? 0, 'rotation', time) ?? 0);
  const shake = Math.max(0, Number(evaluateKeyframesValue(kfs.shake, cam.shake ?? 0, 'shake', time) ?? 0));

  let shakeX = 0;
  let shakeY = 0;
  if (shake > 0.1) {
    const fps = project.composition?.fps || 24;
    const frame = Math.floor(time * fps);
    // Deterministic pseudo-random anime camera shake per frame
    const s1 = Math.sin(frame * 127.1 + 311.7) * 43758.5453;
    const s2 = Math.sin(frame * 269.5 + 183.3) * 43758.5453;
    shakeX = ((s1 - Math.floor(s1)) * 2 - 1) * shake;
    shakeY = ((s2 - Math.floor(s2)) * 2 - 1) * shake;
  }

  return { x: x + shakeX, y: y + shakeY, zoom, rotation, shake };
}

// Resolve active cel index (0..N-1) at a given frame using authentic Japanese Anime X-Sheet exposure timing
export function resolveCelSequenceIndex(layer, localFrame) {
  const f = Math.max(0, Math.floor(localFrame));
  const xsheet = Array.isArray(layer.xsheet) && layer.xsheet.length > 0 ? layer.xsheet : null;
  const framesArr = Array.isArray(layer.celImages) && layer.celImages.length > 0 ? layer.celImages : null;
  const sheetsArr = Array.isArray(layer.sheets) && layer.sheets.length > 0 ? layer.sheets : null;
  const cols = Math.max(1, Number(layer.props?.cols ?? 2));
  const rows = Math.max(1, Number(layer.props?.rows ?? 2));
  const totalCels = framesArr
    ? framesArr.length
    : sheetsArr
    ? sheetsArr.reduce((acc, s) => acc + Math.max(1, Number(s.cols || 2)) * Math.max(1, Number(s.rows || 2)), 0)
    : cols * rows;
  const loop = Boolean(layer.props?.loopSequence ?? 1);

  if (xsheet) {
    const totalHold = xsheet.reduce((acc, row) => acc + Math.max(1, Number(row.hold || 1)), 0);
    if (totalHold <= 0) return 0;
    const targetF = loop ? f % totalHold : Math.min(f, totalHold - 1);
    let cursor = 0;
    for (const row of xsheet) {
      const h = Math.max(1, Number(row.hold || 1));
      if (targetF < cursor + h) {
        return Math.max(0, Math.min(totalCels - 1, Number(row.celIndex ?? 0)));
      }
      cursor += h;
    }
    return Math.max(0, Math.min(totalCels - 1, Number(xsheet[xsheet.length - 1].celIndex ?? 0)));
  }

  const hold = Math.max(1, Number(layer.props?.holdDefault ?? 2));
  const idx = Math.floor(f / hold);
  return loop ? idx % totalCels : Math.min(idx, totalCels - 1);
}

// Get active cel drawing strokes for a cel layer at a given frame (Adobe Animate hold-frame rule)
export function getCelStrokesAtFrame(layer, frame) {
  const frames = layer.celFrames || {};
  const keys = Object.keys(frames)
    .map((k) => Number(k))
    .filter((n) => !Number.isNaN(n) && n <= frame)
    .sort((a, b) => a - b);
  if (keys.length === 0) return [];
  const activeKey = keys[keys.length - 1];
  return frames[String(activeKey)] || [];
}

// 2D Affine Matrix [a, b, c, d, e, f]
export function matIdentity() {
  return [1, 0, 0, 1, 0, 0];
}

export function matMultiply(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

export function matFromLayerProps(p) {
  const rad = ((p.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const sx = p.scaleX ?? 1;
  const sy = p.scaleY ?? 1;
  const ax = p.anchorX ?? 0;
  const ay = p.anchorY ?? 0;
  const x = p.x ?? 0;
  const y = p.y ?? 0;

  const a = cos * sx;
  const b = sin * sx;
  const c = -sin * sy;
  const d = cos * sy;
  const e = x - (a * ax + c * ay);
  const f = y - (b * ax + d * ay);
  return [a, b, c, d, e, f];
}

export function applyMatToPoint(m, px, py) {
  return {
    x: m[0] * px + m[2] * py + m[4],
    y: m[1] * px + m[3] * py + m[5],
  };
}

export function invertMat(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-9) return matIdentity();
  const invDet = 1 / det;
  return [
    m[3] * invDet,
    -m[1] * invDet,
    -m[2] * invDet,
    m[0] * invDet,
    (m[2] * m[5] - m[3] * m[4]) * invDet,
    (m[1] * m[4] - m[0] * m[5]) * invDet,
  ];
}

export function getWorldMatrix(layer, layerMap, time, visited = new Set()) {
  const props = evaluateLayerProps(layer, time);
  const local = matFromLayerProps(props);
  if (!layer.parentId || visited.has(layer.id)) {
    return local;
  }
  const parent = layerMap.get(layer.parentId);
  if (!parent) return local;
  visited.add(layer.id);
  const parentMat = getWorldMatrix(parent, layerMap, time, visited);
  return matMultiply(parentMat, local);
}

export function isLayerActiveAtTime(layer, allLayers, time) {
  if (!layer.visible) return false;
  const anySolo = allLayers.some((l) => l.solo);
  if (anySolo && !layer.solo) return false;
  const inTime = layer.inTime ?? 0;
  const outTime = layer.outTime ?? 9999;
  return time >= inTime - 1e-6 && time <= outTime + 1e-6;
}

export function formatTimecode(seconds, fps = 24) {
  const safe = Math.max(0, seconds);
  const totalFrames = Math.floor(safe * fps + 1e-6);
  const frames = totalFrames % fps;
  const totalSec = Math.floor(totalFrames / fps);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60) % 60;
  const hrs = Math.floor(totalSec / 3600);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export function summarizeProject(project) {
  return {
    name: project.name,
    composition: project.composition,
    camera: {
      x: project.camera?.x ?? 0,
      y: project.camera?.y ?? 0,
      zoom: project.camera?.zoom ?? 1,
      shakeKeyframes: project.camera?.keyframes?.shake?.length ?? 0,
    },
    layerCount: project.layers.length,
    layers: project.layers.map((l, index) => ({
      index: index + 1,
      id: l.id,
      name: l.name,
      type: l.type,
      visible: l.visible,
      locked: l.locked,
      parentId: l.parentId,
      labelColor: l.labelColor,
      inTime: l.inTime,
      outTime: l.outTime,
      position: [l.props.x, l.props.y],
      ...(l.type === 'image'
        ? { src: l.props.src, fit: l.props.fit, blendMode: l.props.blendMode, keyMode: l.props.keyMode }
        : {}),
      ...(l.type === 'celSequence'
        ? {
            sheetSrc: l.props.sheetSrc,
            cols: l.props.cols,
            rows: l.props.rows,
            keyMode: l.props.keyMode,
            celImagesCount: l.celImages?.length || 0,
            xsheet: l.xsheet || null,
          }
        : {}),
      ...(l.type === 'character'
        ? {
            archetype: l.props.archetype,
            facing: l.props.facing,
            expression: l.props.expression,
            mouth: l.props.mouth,
            hat: l.props.hat,
            weapon: l.props.weapon,
          }
        : {}),
      ...(l.type === 'animeFx'
        ? { fxKind: l.props.fxKind, text: l.props.text, primaryColor: l.props.primaryColor }
        : {}),
      ...(l.type === 'backdrop' ? { backdropStyle: l.props.backdropStyle } : {}),
      ...(l.type === 'text' ? { text: l.props.text, fontSize: l.props.fontSize } : {}),
      ...(l.type === 'cel' ? { celKeyframes: Object.keys(l.celFrames || {}).length } : {}),
      animatedProperties: Object.keys(l.keyframes || {}).filter(
        (k) => (l.keyframes[k]?.length || 0) > 0
      ),
      keyframeCount: Object.values(l.keyframes || {}).reduce(
        (acc, arr) => acc + (arr?.length || 0),
        0
      ),
    })),
  };
}

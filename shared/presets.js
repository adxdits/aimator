import { genId } from './engine.js';

export const PRESET_LIST = [
  { id: 'fadeIn', description: 'Fade opacity from 0 to 1' },
  { id: 'fadeOut', description: 'Fade opacity from current to 0' },
  { id: 'slideInLeft', description: 'Slide in from left with smooth easeOutCubic + fade' },
  { id: 'slideInRight', description: 'Slide in from right with smooth easeOutCubic + fade' },
  { id: 'slideInUp', description: 'Slide in upward with smooth easeOutCubic + fade' },
  { id: 'slideInDown', description: 'Slide in downward with smooth easeOutCubic + fade' },
  { id: 'popIn', description: 'Pop scale from 0 to 1 with overshoot (easeOutBack)' },
  { id: 'bounceIn', description: 'Drop and bounce scale/position with easeOutBounce' },
  { id: 'drawStroke', description: 'Animate trimEnd from 0 to 1 (After Effects Trim Paths)' },
  { id: 'spin', description: 'Rotate 360 degrees smoothly' },
  { id: 'pulse', description: 'Scale pulse up and back down' },
  { id: 'float', description: 'Gentle vertical floating motion' },
  { id: 'typewriter', description: 'Reveal text character-by-character via textReveal' },
  { id: 'shake', description: 'Quick horizontal impact shake' },
];

function upsertKeyframes(layer, prop, list) {
  if (!layer.keyframes) layer.keyframes = {};
  const existing = layer.keyframes[prop] ? [...layer.keyframes[prop]] : [];
  for (const kf of list) {
    const idx = existing.findIndex((e) => Math.abs(e.time - kf.time) < 1e-4);
    const entry = {
      id: idx >= 0 ? existing[idx].id : genId('kf'),
      time: Number(kf.time),
      value: kf.value,
      easing: kf.easing ?? 'easeInOutCubic',
    };
    if (idx >= 0) existing[idx] = entry;
    else existing.push(entry);
  }
  existing.sort((a, b) => a.time - b.time);
  layer.keyframes[prop] = existing;
}

export function applyPresetToLayer(layer, presetName, options = {}) {
  const start = Number(options.startTime ?? layer.inTime ?? 0);
  const duration = Number(options.duration ?? 0.65);
  const end = start + duration;
  const distance = Number(options.distance ?? 180);
  const p = layer.props;

  switch (presetName) {
    case 'fadeIn':
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutCubic' },
        { time: end, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'fadeOut':
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: p.opacity ?? 1, easing: 'easeInCubic' },
        { time: end, value: 0, easing: 'linear' },
      ]);
      break;
    case 'slideInLeft':
      upsertKeyframes(layer, 'x', [
        { time: start, value: p.x - distance, easing: 'easeOutCubic' },
        { time: end, value: p.x, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutQuad' },
        { time: start + duration * 0.55, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'slideInRight':
      upsertKeyframes(layer, 'x', [
        { time: start, value: p.x + distance, easing: 'easeOutCubic' },
        { time: end, value: p.x, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutQuad' },
        { time: start + duration * 0.55, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'slideInUp':
      upsertKeyframes(layer, 'y', [
        { time: start, value: p.y + distance, easing: 'easeOutCubic' },
        { time: end, value: p.y, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutQuad' },
        { time: start + duration * 0.55, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'slideInDown':
      upsertKeyframes(layer, 'y', [
        { time: start, value: p.y - distance, easing: 'easeOutCubic' },
        { time: end, value: p.y, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutQuad' },
        { time: start + duration * 0.55, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'popIn':
      upsertKeyframes(layer, 'scaleX', [
        { time: start, value: 0, easing: 'easeOutBack' },
        { time: end, value: p.scaleX ?? 1, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'scaleY', [
        { time: start, value: 0, easing: 'easeOutBack' },
        { time: end, value: p.scaleY ?? 1, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutQuad' },
        { time: start + duration * 0.35, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'bounceIn':
      upsertKeyframes(layer, 'y', [
        { time: start, value: p.y - distance * 1.4, easing: 'easeOutBounce' },
        { time: end, value: p.y, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'opacity', [
        { time: start, value: 0, easing: 'easeOutQuad' },
        { time: start + duration * 0.25, value: p.opacity ?? 1, easing: 'linear' },
      ]);
      break;
    case 'drawStroke':
      upsertKeyframes(layer, 'trimStart', [
        { time: start, value: 0, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'trimEnd', [
        { time: start, value: 0, easing: 'easeInOutCubic' },
        { time: end, value: 1, easing: 'linear' },
      ]);
      break;
    case 'spin': {
      const deg = Number(options.degrees ?? 360);
      upsertKeyframes(layer, 'rotation', [
        { time: start, value: p.rotation ?? 0, easing: options.easing ?? 'easeInOutCubic' },
        { time: end, value: (p.rotation ?? 0) + deg, easing: 'linear' },
      ]);
      break;
    }
    case 'pulse': {
      const amount = Number(options.amount ?? 1.15);
      const mid = start + duration * 0.5;
      upsertKeyframes(layer, 'scaleX', [
        { time: start, value: p.scaleX ?? 1, easing: 'easeOutQuad' },
        { time: mid, value: (p.scaleX ?? 1) * amount, easing: 'easeInQuad' },
        { time: end, value: p.scaleX ?? 1, easing: 'linear' },
      ]);
      upsertKeyframes(layer, 'scaleY', [
        { time: start, value: p.scaleY ?? 1, easing: 'easeOutQuad' },
        { time: mid, value: (p.scaleY ?? 1) * amount, easing: 'easeInQuad' },
        { time: end, value: p.scaleY ?? 1, easing: 'linear' },
      ]);
      break;
    }
    case 'float': {
      const amp = Number(options.amplitude ?? 26);
      const mid = start + duration * 0.5;
      upsertKeyframes(layer, 'y', [
        { time: start, value: p.y, easing: 'easeInOutQuad' },
        { time: mid, value: p.y - amp, easing: 'easeInOutQuad' },
        { time: end, value: p.y, easing: 'linear' },
      ]);
      break;
    }
    case 'typewriter':
      upsertKeyframes(layer, 'textReveal', [
        { time: start, value: 0, easing: 'linear' },
        { time: end, value: 1, easing: 'linear' },
      ]);
      break;
    case 'shake': {
      const amp = Number(options.amplitude ?? 22);
      const steps = 6;
      const list = [];
      for (let i = 0; i <= steps; i++) {
        const t = start + (duration * i) / steps;
        const decay = 1 - i / steps;
        const offset = i === 0 || i === steps ? 0 : (i % 2 === 0 ? 1 : -1) * amp * decay;
        list.push({ time: Number(t.toFixed(3)), value: p.x + offset, easing: 'linear' });
      }
      upsertKeyframes(layer, 'x', list);
      break;
    }
    default:
      throw new Error(`Unknown preset: ${presetName}. Available: ${PRESET_LIST.map((x) => x.id).join(', ')}`);
  }
  return layer;
}

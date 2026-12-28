// Deterministic easing functions + cubic-bezier solver for Aimator 2D Engine

export const EASING_NAMES = [
  'linear',
  'hold',
  'easeIn',
  'easeOut',
  'easeInOut',
  'easeInQuad',
  'easeOutQuad',
  'easeInOutQuad',
  'easeInCubic',
  'easeOutCubic',
  'easeInOutCubic',
  'easeInQuart',
  'easeOutQuart',
  'easeInOutQuart',
  'easeInExpo',
  'easeOutExpo',
  'easeInOutExpo',
  'easeInBack',
  'easeOutBack',
  'easeInOutBack',
  'easeOutElastic',
  'easeOutBounce',
];

function cubicBezierY(t, x1, y1, x2, y2) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Newton-Raphson + bisection to solve x(u) = t
  const sampleX = (u) => ((1 - 3 * x2 + 3 * x1) * u + (3 * x2 - 6 * x1)) * u * u + 3 * x1 * u;
  const sampleDX = (u) => (3 * (1 - 3 * x2 + 3 * x1) * u + 2 * (3 * x2 - 6 * x1)) * u + 3 * x1;
  const sampleY = (u) => ((1 - 3 * y2 + 3 * y1) * u + (3 * y2 - 6 * y1)) * u * u + 3 * y1;

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < 1e-6) break;
    const dx = sampleDX(u);
    if (Math.abs(dx) < 1e-6) break;
    u -= err / dx;
  }
  if (u < 0 || u > 1 || Number.isNaN(u)) {
    let lo = 0;
    let hi = 1;
    u = t;
    for (let i = 0; i < 16; i++) {
      const x = sampleX(u);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) lo = u;
      else hi = u;
      u = (lo + hi) * 0.5;
    }
  }
  return sampleY(Math.max(0, Math.min(1, u)));
}

export function evaluateEasing(easing, t) {
  const x = Math.max(0, Math.min(1, t));
  if (Array.isArray(easing) && easing.length === 4) {
    return cubicBezierY(x, easing[0], easing[1], easing[2], easing[3]);
  }
  switch (easing) {
    case 'hold':
      return x >= 1 ? 1 : 0;
    case 'linear':
      return x;
    case 'easeIn':
    case 'easeInCubic':
      return x * x * x;
    case 'easeOut':
    case 'easeOutCubic':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOut':
    case 'easeInOutCubic':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'easeInQuad':
      return x * x;
    case 'easeOutQuad':
      return 1 - (1 - x) * (1 - x);
    case 'easeInOutQuad':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'easeInQuart':
      return x * x * x * x;
    case 'easeOutQuart':
      return 1 - Math.pow(1 - x, 4);
    case 'easeInOutQuart':
      return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
    case 'easeInExpo':
      return x === 0 ? 0 : Math.pow(2, 10 * x - 10);
    case 'easeOutExpo':
      return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case 'easeInOutExpo':
      if (x === 0) return 0;
      if (x === 1) return 1;
      return x < 0.5
        ? Math.pow(2, 20 * x - 10) / 2
        : (2 - Math.pow(2, -20 * x + 10)) / 2;
    case 'easeInBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return c3 * x * x * x - c1 * x * x;
    }
    case 'easeOutBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'easeInOutBack': {
      const c1 = 1.70158;
      const c2 = c1 * 1.525;
      return x < 0.5
        ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
        : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
    }
    case 'easeOutElastic': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'easeOutBounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) {
        return n1 * x * x;
      } else if (x < 2 / d1) {
        const u = x - 1.5 / d1;
        return n1 * u * u + 0.75;
      } else if (x < 2.5 / d1) {
        const u = x - 2.25 / d1;
        return n1 * u * u + 0.9375;
      } else {
        const u = x - 2.625 / d1;
        return n1 * u * u + 0.984375;
      }
    }
    default:
      return x;
  }
}

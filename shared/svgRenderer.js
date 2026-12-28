import {
  evaluateLayerProps,
  getWorldMatrix,
  isLayerActiveAtTime,
} from './engine.js';

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function polygonPoints(cx, cy, rx, ry, sides, isStar = false, innerRatio = 0.45) {
  const count = Math.max(3, Math.round(sides || 5));
  const total = isStar ? count * 2 : count;
  const pts = [];
  for (let i = 0; i < total; i++) {
    const angle = (i * 2 * Math.PI) / total - Math.PI / 2;
    const mult = isStar && i % 2 === 1 ? innerRatio : 1;
    const x = cx + Math.cos(angle) * rx * mult;
    const y = cy + Math.sin(angle) * ry * mult;
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

export function renderProjectToSvg(project, time = 0) {
  const { width, height, backgroundColor } = project.composition;
  const layerMap = new Map(project.layers.map((l) => [l.id, l]));
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <rect width="${width}" height="${height}" fill="${escXml(backgroundColor)}" />`,
  ];

  // Draw bottom-to-top so index 0 is on top (After Effects order)
  for (let i = project.layers.length - 1; i >= 0; i--) {
    const layer = project.layers[i];
    if (layer.type === 'null') continue;
    if (!isLayerActiveAtTime(layer, project.layers, time)) continue;

    const p = evaluateLayerProps(layer, time);
    const opacity = Math.max(0, Math.min(1, Number(p.opacity ?? 1)));
    if (opacity <= 0.001) continue;

    const m = getWorldMatrix(layer, layerMap, time);
    const transform = `matrix(${m.map((n) => Number(n.toFixed(4))).join(' ')})`;
    const fill = p.fill && p.fill !== 'none' ? p.fill : 'none';
    const stroke = p.stroke && p.stroke !== 'none' && Number(p.strokeWidth) > 0 ? p.stroke : 'none';
    const sw = Number(p.strokeWidth ?? 0);
    const common = `fill="${escXml(fill)}" stroke="${escXml(stroke)}" stroke-width="${sw}" stroke-linecap="${escXml(p.strokeCap || 'round')}" stroke-linejoin="${escXml(p.strokeJoin || 'round')}"`;

    let shapeSvg = '';
    if (layer.type === 'rect') {
      const w = Number(p.width ?? 200);
      const h = Number(p.height ?? 120);
      const r = Math.max(0, Number(p.cornerRadius ?? 0));
      shapeSvg = `<rect x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${r.toFixed(2)}" ry="${r.toFixed(2)}" ${common} />`;
    } else if (layer.type === 'ellipse') {
      const rx = Number(p.width ?? 200) / 2;
      const ry = Number(p.height ?? 200) / 2;
      shapeSvg = `<ellipse cx="0" cy="0" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" ${common} />`;
    } else if (layer.type === 'polygon' || layer.type === 'star') {
      const rx = Number(p.width ?? 200) / 2;
      const ry = Number(p.height ?? 200) / 2;
      const pts = polygonPoints(0, 0, rx, ry, p.points, layer.type === 'star', p.innerRadius ?? 0.45);
      shapeSvg = `<polygon points="${pts}" ${common} />`;
    } else if (layer.type === 'line') {
      const x2 = Number(p.x2 ?? 200);
      const y2 = Number(p.y2 ?? 0);
      const tStart = Math.max(0, Math.min(1, Number(p.trimStart ?? 0)));
      const tEnd = Math.max(0, Math.min(1, Number(p.trimEnd ?? 1)));
      const s = Math.min(tStart, tEnd);
      const e = Math.max(tStart, tEnd);
      shapeSvg = `<line x1="${(x2 * s).toFixed(2)}" y1="${(y2 * s).toFixed(2)}" x2="${(x2 * e).toFixed(2)}" y2="${(y2 * e).toFixed(2)}" ${common} />`;
    } else if (layer.type === 'path') {
      shapeSvg = `<path d="${escXml(p.d || '')}" ${common} />`;
    } else if (layer.type === 'text') {
      const fullText = String(p.text ?? '');
      const reveal = Math.max(0, Math.min(1, Number(p.textReveal ?? 1)));
      const shown = fullText.slice(0, Math.round(fullText.length * reveal));
      const anchor =
        p.textAlign === 'left' ? 'start' : p.textAlign === 'right' ? 'end' : 'middle';
      const lines = shown.split('\n');
      const fs = Number(p.fontSize ?? 72);
      const lh = fs * Number(p.lineHeight ?? 1.2);
      const startY = -((lines.length - 1) * lh) / 2;
      const tspans = lines
        .map(
          (line, idx) =>
            `<tspan x="0" y="${(startY + idx * lh).toFixed(2)}">${escXml(line)}</tspan>`
        )
        .join('');
      shapeSvg = `<text font-family="${escXml(p.fontFamily || 'sans-serif')}" font-size="${fs}" font-weight="${escXml(p.fontWeight || '700')}" letter-spacing="${Number(p.letterSpacing ?? 0)}" text-anchor="${anchor}" dominant-baseline="central" ${common}>${tspans}</text>`;
    }

    if (shapeSvg) {
      parts.push(
        `  <g id="${escXml(layer.id)}" opacity="${opacity.toFixed(4)}" transform="${transform}">${shapeSvg}</g>`
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

import { dimensions, halfSpans, sampleArch } from './geometry.js';
import { profiles } from './presentation.js';

export function drawElevation({ svg, note, legend }, params, { normalized, selectedArch }) {
  const trueScale = 12.4;
  const x = u => 170 + u * (normalized ? 127 : trueScale);
  const y = v => 165 - (normalized ? v * 140 : (v - 3) * trueScale);
  const ticks = normalized ? [0, .25, .5, .75, 1] : [4, 6, 8, 10, 12, 14];
  svg.innerHTML = `<title>${normalized ? 'Normalized profile overlay' : 'Profile overlay in model metres'}</title>` +
    ticks.map(v => `<path d="M37 ${y(v)}H304" stroke="#364349"/><text x="31" y="${y(v) + 3}" text-anchor="end" fill="#afb9b9" font-size="9">${v}${normalized ? '' : ' m'}</text>`).join('') +
    `<path d="M170 17V165" stroke="#516067" stroke-dasharray="3 4"/><text x="170" y="183" fill="#afb9b9" text-anchor="middle" font-size="9">${normalized ? 'SPRINGINGS ALIGNED · WIDTH AND RISE SCALED' : 'CENTERED VERTICAL SECTIONS · SHARED DATUM'}</text>` +
    [...profiles].reverse().map(({ key, color }) => {
      const half = halfSpans[key];
      const { h, y: level, lead } = dimensions(key, params);
      const samples = sampleArch(key, params);
      if (lead) { samples.unshift([-half, 0]); samples.push([half, 0]); }
      const plotX = u => x(normalized ? u / half : u);
      const plotY = v => y(normalized ? v / h : level + v);
      const path = samples.map(([u, v], i) => `${i ? 'L' : 'M'}${plotX(u).toFixed(2)},${plotY(v).toFixed(2)}`).join(' ');
      const markers = lead && key === selectedArch ? [-half, half].map(u => `<circle cx="${plotX(u)}" cy="${plotY(lead)}" r="2.6" fill="${color}" stroke="#191f23"/>`).join('') : '';
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2"/>${markers}`;
    }).join('');
  note.textContent = normalized
    ? 'All curves have the same width and rise here. Compare how far each moves inward at the same fraction of its rise.'
    : 'Each arch is drawn in its own plane and centered on the plot. Height is measured from the same model floor.';
  legend.innerHTML = profiles.map(({ key, label, color }) => {
    const half = halfSpans[key];
    const { h, y } = dimensions(key, params);
    return `<tr><td><i class="swatch" style="background:${color}"></i>${label}</td><td>${(2 * half).toFixed(2)}</td><td>${y.toFixed(2)}</td><td>${(y + h).toFixed(2)}</td></tr>`;
  }).join('');
}

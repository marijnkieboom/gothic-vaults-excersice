// Model units are illustrative metres. All profiles lie in vertical planes.
export const A = 5.2, B = 3.2, SPRING = 4, SILL = 3.65;
export const DIAG = Math.hypot(A, B);
export const MAX_BAYS = 8;

// Each bay is 2B deep. Adjacent bays use the same transverse frame.
export function naveLayout(count) {
  const frames = Array.from({ length: count + 1 }, (_, i) => (2 * i - count) * B);
  const centers = frames.slice(0, -1).map(z => z + B);
  return { frames, centers };
}
// Visual fit to the Cologne transverse section, not surveyed dimensions.
const DEFAULT_CROWN_RISE = 8.25;
export const defaults = {
  diagonal: DEFAULT_CROWN_RISE, transverse: 7.85, clerestory: DEFAULT_CROWN_RISE, ridgeBow: .5,
  diagonalHold: 0, transverseHold: 0, clerestoryHold: 30,
};
export const parameterLimits = {
  transverse: [A, 9], diagonal: [6.15, 10], clerestory: [B, 10], ridgeBow: [0, 1.5],
};
export const halfSpans = { transverse: A, diagonal: DIAG, clerestory: B };

// h >= a gives two non-reentrant circular arcs through the springings and apex.
// The circle for the right half is centred at x = -c, at springing level.
export function arch(a, h, u) {
  const c = (h * h - a * a) / (2 * a);
  const x = Math.min(a, Math.abs(u));
  return Math.sqrt((a - x) * (a + x + 2 * c));
}

// Height of the curved portion. At |u| = a this returns the top of
// the vertical lead-in; the lead-in itself has constant horizontal position.
export function archHeight(a, h, u, lead) {
  return lead + (1 - lead / h) * arch(a, h, u);
}

export const edges = [
  [[-A, -B], [ A, -B]], [[ A, -B], [ A,  B]],
  [[ A,  B], [-A,  B]], [[-A,  B], [-A, -B]],
];

export function webCornerFraction(edge, params) {
  const { lead } = dimensions(edge % 2 ? 'clerestory' : 'transverse', params);
  return lead === dimensions('diagonal', params).lead ? 0 : .08;
}

export function web(edge, s, t, params) {
  const [[x0, z0], [x1, z1]] = edges[edge];
  const across = edge % 2 === 0;
  const half = across ? A : B;
  const { h, lead } = dimensions(across ? 'transverse' : 'clerestory', params);
  const diagonal = dimensions('diagonal', params);
  // Reserve part of the perimeter for the vertical links between unequal
  // takeoff heights. At the two corners the web meets the diagonal exactly.
  const k = webCornerFraction(edge, params);
  const q = Math.max(0, Math.min(1, (s - k) / (1 - 2 * k)));
  const sideHeight = s < k ? diagonal.lead + (lead - diagonal.lead) * s / k
    : s > 1 - k ? diagonal.lead + (lead - diagonal.lead) * (1 - s) / k
      : archHeight(half, h, (2 * q - 1) * half, lead);
  const d = arch(DIAG, diagonal.h, (1 - t) * DIAG) / diagonal.h;
  const u = q + t * (s - q);
  // Bow the centerline of all four webs, from each perimeter crown to
  // the boss. The correction fades to zero at the diagonal ribs.
  const ridgeHeight = h + t * (diagonal.h - h) + 4 * params.ridgeBow * t * (1 - t);
  const originalRidge = h + d * (diagonal.h - h);
  const weight = Math.sin(Math.PI * u) ** 2;
  const height = d * diagonal.h + (1 - d) * sideHeight + weight * (ridgeHeight - originalRidge);
  return [
    (1 - t) * (x0 + u * (x1 - x0)),
    SPRING + height,
    (1 - t) * (z0 + u * (z1 - z0)),
  ];
}

export function dimensions(key, p) {
  return { h: p[key], y: SPRING, lead: p[key] * (p[`${key}Hold`] ?? 0) / 100 };
}

// Local [horizontal, height above springing] samples of the curved portion.
// Angle spacing gives extra resolution near the nearly vertical ends.
export function sampleArch(key, params, sections = 48) {
  const { h, lead } = dimensions(key, params);
  const a = halfSpans[key];
  return Array.from({ length: 2 * sections + 1 }, (_, i) => {
    const k = (i - sections) / sections;
    const u = a * Math.sin(k * Math.PI / 2);
    return [u, archHeight(a, h, u, lead)];
  });
}

// Curved rib centerlines as world-space [x, y, z] points, relative to a
// bay center or to a shared transverse frame. Leads live at the frames.
export function ribPaths(params, sections) {
  const points = (key, place) => {
    const { y } = dimensions(key, params);
    return { key, points: sampleArch(key, params, sections).map(([u, v]) => place(u, y + v)) };
  };
  return {
    frame: [points('transverse', (u, y) => [u, y, 0])],
    bay: [
      ...[-1, 1].map(sign => points('diagonal', (u, y) => [u * A / DIAG, y, sign * u * B / DIAG])),
      ...[-A, A].map(x => points('clerestory', (u, y) => [x, y, u])),
    ],
  };
}

// Plain vertex and triangle-index arrays, with no rendering dependencies.
export function sampleWeb(edge, params, n = 36) {
  const vertices = [], indices = [];
  const corner = webCornerFraction(edge, params);
  const cosine = u => (1 - Math.cos(Math.PI * u)) / 2;
  const columns = corner
    ? [0, ...Array.from({ length: n - 1 }, (_, i) => corner + (1 - 2 * corner) * cosine(i / (n - 2))), 1]
    : Array.from({ length: n + 1 }, (_, i) => cosine(i / n));
  for (let j = 0; j < n; j++) {
    const t = cosine(j / n);
    for (const s of columns) vertices.push(...web(edge, s, t, params));
  }
  const tip = vertices.length / 3;
  vertices.push(...web(edge, .5, 1, params));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * (n + 1) + i;
    if (j === n - 1) indices.push(k, k + 1, tip);
    else indices.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
  }
  return { vertices, indices };
}

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { A, B, SPRING, DIAG, arch, archHeight, web, webCornerFraction, edges, defaults, parameterLimits, halfSpans, dimensions, MAX_BAYS, naveLayout, ribPaths, sampleWeb } from './geometry.js';
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('repeated bays share one frame at each seam and stay centered', () => {
  for (let count = 1; count <= MAX_BAYS; count++) {
    const { frames, centers } = naveLayout(count);
    assert.equal(frames.length, count + 1);
    assert.equal(centers.length, count);
    close(frames[0], -count * B);
    close(frames[count], count * B);
    for (let i = 0; i < count; i++) {
      close(centers[i] - B, frames[i]);
      close(centers[i] + B, frames[i + 1]);
    }
  }
});

test('circular profiles meet their springings and crown', () => {
  for (const [key, a] of Object.entries(halfSpans)) {
    const { h } = dimensions(key, defaults);
    close(arch(a, h, -a), 0);
    close(arch(a, h, a), 0);
    close(arch(a, h, 0), h);
    close(arch(a, h, -.3 * a), arch(a, h, .3 * a));
    const c = (h * h - a * a) / (2 * a);
    close(Math.hypot(.3 * a + c, arch(a, h, .3 * a)), a + c);
  }
});

test('web edges follow the ribs and adjacent webs share the same diagonals', () => {
  const baseline = { ...defaults, clerestoryHold: 0 };
  for (const p of [baseline, { ...baseline, diagonal: 10, transverse: A }]) {
    for (let edge = 0; edge < edges.length; edge++) {
      const a = edge % 2 ? B : A;
      const h = edge % 2 ? p.clerestory : p.transverse;
      const [corner0, corner1] = edges[edge];
      const crown = [0, SPRING + p.diagonal, 0];
      web(edge, .5, 1, p).forEach((v, i) => close(v, crown[i]));
      for (let i = 0; i <= 20; i++) {
        const q = i / 20;
        const boundary = web(edge, q, 0, p);
        close(boundary[0], corner0[0] + q * (corner1[0] - corner0[0]));
        close(boundary[1], SPRING + arch(a, h, (2 * q - 1) * a));
        close(boundary[2], corner0[1] + q * (corner1[1] - corner0[1]));
        const right = web(edge, 1, q, p);
        const left = web((edge + 1) % 4, 0, q, p);
        right.forEach((k, j) => close(k, left[j]));
        close(right[1], SPRING + arch(DIAG, p.diagonal, (1 - q) * DIAG));
      }
    }
  }
});

test('the full-width clerestory head coincides with the glazed wall web edge', () => {
  const half = halfSpans.clerestory;
  const [min, max] = parameterLimits.clerestory;
  for (const clerestory of [min, defaults.clerestory, max]) {
    const params = { ...defaults, clerestory };
    const { h, y, lead } = dimensions('clerestory', params);
    const k = webCornerFraction(3, params);
    for (let i = 0; i <= 100; i++) {
      const q = i / 100;
      const u = (1 - 2 * q) * half;
      const [x, height, z] = web(3, k + (1 - 2 * k) * q, 0, params);
      close(x, -A);
      close(z, u);
      close(height, y + archHeight(half, h, u, lead));
    }
  }
});

test('independent convergence settings preserve crowns and join the webs to each rib', () => {
  const params = { ...defaults, clerestoryHold: 45, transverseHold: 65, diagonalHold: 20 };
  const diag = dimensions('diagonal', params);
  for (let edge = 0; edge < 4; edge++) {
    const key = edge % 2 ? 'clerestory' : 'transverse';
    const half = halfSpans[key];
    const { h, y, lead } = dimensions(key, params);
    const k = webCornerFraction(edge, params);
    close(archHeight(half, h, half, lead), lead);
    close(archHeight(half, h, 0, lead), h);
    close(web(edge, .5, 1, params)[1], y + diag.h);
    const [[x, z]] = edges[edge];
    const [cx, cy, cz] = web(edge, k / 2, 0, params);
    close(cx, x);
    close(cz, z);
    close(cy, y + (lead + diag.lead) / 2);
    for (let i = 0; i <= 20; i++) {
      const q = i / 20;
      close(web(edge, k + (1 - 2 * k) * q, 0, params)[1], y + archHeight(half, h, (2 * q - 1) * half, lead));
      const right = web(edge, 1, q, params);
      right.forEach((v, j) => close(v, web((edge + 1) % 4, 0, q, params)[j]));
      close(right[1], y + archHeight(DIAG, diag.h, (1 - q) * DIAG, diag.lead));
    }
  }
});

test('sampled ribs and indexed webs share the calculator’s boss', () => {
  const crown = [0, SPRING + defaults.diagonal, 0];
  const { frame, bay } = ribPaths(defaults, 12);
  assert.equal(frame.length, 1);
  assert.equal(bay.length, 4);
  for (const path of bay.filter(({ key }) => key === 'diagonal')) {
    path.points[12].forEach((v, i) => close(v, crown[i]));
  }
  for (const edge of edges.keys()) {
    const { vertices, indices } = sampleWeb(edge, defaults, 12);
    const count = vertices.length / 3;
    assert.equal(count, 12 * 13 + 1);
    assert.equal(indices.length, 12 * (11 * 6 + 3));
    assert.ok(vertices.every(Number.isFinite));
    assert.ok(indices.every(i => Number.isInteger(i) && i >= 0 && i < count));
    vertices.slice(-3).forEach((v, i) => close(v, crown[i]));
  }
});

test('all four ridges bow between their perimeter crowns and the boss without moving the ribs', () => {
  const plain = { ...defaults, ridgeBow: 0 };
  const bowed = { ...plain, ridgeBow: .75, clerestoryHold: 30 };
  const perimeter = [[0, -B], [A, 0], [0, B], [-A, 0]];
  for (const [edge, [wallX, wallZ]] of perimeter.entries()) {
    const rise = edge % 2 ? plain.clerestory : plain.transverse;
    for (const t of [0, .25, .5, .75, 1]) {
      const [x, y, z] = web(edge, .5, t, bowed);
      close(x, wallX * (1 - t));
      close(z, wallZ * (1 - t));
      const chord = SPRING + rise * (1 - t) + plain.diagonal * t;
      close(web(edge, .5, t, plain)[1], chord);
      close(y, chord + 4 * bowed.ridgeBow * t * (1 - t));
    }
  }
  const flat = { ...bowed, ridgeBow: 0 };
  for (const edge of perimeter.keys()) for (const s of [0, .25, .5, .75, 1]) {
    web(edge, s, 0, flat).forEach((v, i) => close(v, web(edge, s, 0, bowed)[i]));
    for (const side of [0, 1]) {
      web(edge, side, s, flat).forEach((v, i) => close(v, web(edge, side, s, bowed)[i]));
    }
  }
});

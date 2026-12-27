/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The supply drop's parachute, down on the ground: a big round of cloth with the air gone out of it. It's worked out as
// a surface (a few soft humps where air's still under it, its panels running together at the crown, creases over all of
// it) and lit from the moon's side, instead of drawn: drawn, it was a paper fan with a zigzag edge.
import { TAU, clamp } from '../../core/util.js';

const GORES = 20,
  CROWN = [20, 4], // where its panels meet: it came down past its load and lies downwind of it
  AIR = [
    [-24, -11, 13, 9],
    [-4, 15, 15, 10],
    [38, -9, 14, 10],
    [10, -17, 12, 8],
    [30, 19, 11, 8],
  ]; // the humps: where, how wide, how high
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function smoothNoise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (
    (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
  );
}
// how far out the cloth's edge is, that way from its middle
function hem(an) {
  return (
    0.86 +
    0.2 * (smoothNoise(3 + Math.cos(an) * 1.6, 7 + Math.sin(an) * 1.6) - 0.5) +
    0.13 * (smoothNoise(11 + Math.cos(an) * 5, 2 + Math.sin(an) * 5) - 0.5)
  );
}
// at a point of it (its own units, its middle at 0, 0): [how high, how far inside the edge, which panel and how far across]
function clothAt(x, y) {
  const wx = x + 9 * (smoothNoise(x * 0.055 + 5, y * 0.055) - 0.5) + 3 * (smoothNoise(x * 0.16, y * 0.16 + 9) - 0.5),
    wy = y + 9 * (smoothNoise(x * 0.055, y * 0.055 + 31) - 0.5) + 3 * (smoothNoise(x * 0.16 + 21, y * 0.16) - 0.5),
    ex = x / 64,
    ey = y / 40,
    inside = 1 - Math.hypot(ex, ey) / hem(Math.atan2(ey, ex)),
    dx = wx - CROWN[0],
    dy = (wy - CROWN[1]) * 1.25,
    r = Math.hypot(dx, dy),
    g = ((Math.atan2(dy, dx) / TAU + 1) * GORES) % GORES,
    across = g - Math.floor(g);
  let h = 0;
  for (const [hx, hy, hw, hh] of AIR) h += hh * Math.exp(-((wx - hx) ** 2 + (wy - hy) ** 2) / (hw * hw));
  h += Math.sin(across * Math.PI) ** 0.7 * Math.min(4.2, r * 0.13); // each panel bellies between its seams
  // the creases: sharp-topped, long ones the way it was dragged, small ones across them
  const c1 = 1 - Math.abs(2 * smoothNoise(wx * 0.07 + wy * 0.05, wy * 0.17 - wx * 0.05 + 40) - 1),
    c2 = 1 - Math.abs(2 * smoothNoise(wx * 0.2 + 60, wy * 0.24 + wx * 0.1) - 1);
  h += 5.5 * c1 * c1 + 2.2 * c2 * c2;
  return [h * clamp(inside * 5, 0, 1) ** 0.6, inside, Math.floor(g), across, r];
}
// the picture of it, W by H units, k dots to the unit: red, green, blue and how solid, a byte each
export function canopyDown(W, H, k) {
  const w = Math.round(W * k),
    h = Math.round(H * k),
    o = new Uint8ClampedArray(w * h * 4),
    z = new Float32Array(w * h),
    at = (i, j) => z[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)],
    keep = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const q = clothAt((i + 0.5) / k - W / 2, (j + 0.5) / k - H / 2);
      z[j * w + i] = q[0];
      keep.push(q);
    }
  const wide = Math.max(1, Math.round(2.2 * k));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const n = j * w + i,
        [, inside, gore, across, r] = keep[n],
        solid = clamp(inside * 40, 0, 1);
      if (solid <= 0) continue;
      const gx = ((at(i + 1, j) - at(i - 1, j)) * k) / 2,
        gy = ((at(i, j + 1) - at(i, j - 1)) * k) / 2,
        L = Math.hypot(gx, gy, 2.3),
        lit = clamp((gx * 0.5 + gy * 0.56 + 2.3 * 0.66) / L, 0, 1), // (the moon's up and to the left)
        low = (at(i + wide, j) + at(i - wide, j) + at(i, j + wide) + at(i, j - wide)) / 4 - z[n], // in a fold: darker
        seam = Math.min(across, 1 - across) * r * 0.31 < 0.55 && r > 6 ? 0.8 : 1, // the tape along each seam
        band = inside < 0.075 && inside > 0.03 ? 0.78 : 1, // the hem's webbing
        vent = clamp((r - 4.2) / 1.6, 0.16, 1),
        s =
          (0.34 + 0.86 * lit) *
          clamp(1 - low * 0.16, 0.45, 1.12) *
          seam *
          band *
          vent *
          (0.94 + 0.12 * hash(gore, 3)) *
          (0.96 + 0.08 * hash(i, j));
      o[n * 4] = 116 * s;
      o[n * 4 + 1] = 126 * s;
      o[n * 4 + 2] = 94 * s;
      o[n * 4 + 3] = 255 * solid;
    }
  return { w, h, o };
}

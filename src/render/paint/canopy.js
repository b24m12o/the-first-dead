/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The supply drop's parachute, down on the ground: a big round of cloth with the air gone out of it. It's worked out as
// a surface (a few soft humps where air's still under it, its panels running together at the crown, creases over all of
// it) and lit from the moon's side, instead of drawn: drawn, it was a paper fan with a zigzag edge.
import { TAU, clamp } from '../../core/util.js';

const GORES = 24,
  CROWN = [30, 3], // where its panels meet: it came down past its load and lies downwind of it
  AIR = [
    [-26, -9, 17, 8],
    [2, 12, 18, 9],
    [34, -8, 15, 8],
    [8, -15, 13, 6],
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
// how far out the cloth's edge is, that way from its middle: slack here, dragged out there, folded under in places
function hem(an) {
  const c = Math.cos(an),
    n = Math.sin(an);
  return (
    0.8 +
    0.42 * (smoothNoise(3 + c * 1.5, 7 + n * 1.5) - 0.5) +
    0.2 * (smoothNoise(17 + c * 3.4, 2 + n * 3.4) - 0.5) +
    0.05 * (smoothNoise(31 + c * 9, 12 + n * 9) - 0.5)
  );
}
// at a point of it (its own units, its middle at 0, 0): [how high, how far inside the edge, which panel and how far across]
function clothAt(x, y) {
  // (nylon: it lies in long soft swags, nothing sharp or small in it. The more it was crinkled, the more it was a leaf)
  const wx = x + 15 * (smoothNoise(x * 0.034 + 5, y * 0.045) - 0.5),
    wy = y + 15 * (smoothNoise(x * 0.034, y * 0.045 + 31) - 0.5),
    ex = x / 64,
    ey = y / 40,
    dx = wx - CROWN[0],
    dy = (wy - CROWN[1]) * 1.2,
    r = Math.hypot(dx, dy),
    g = ((Math.atan2(dy, dx) / TAU + 1) * GORES) % GORES,
    across = g - Math.floor(g),
    // (the hem drawn in a little at every seam, where a line pulled on it)
    inside = 1 - Math.hypot(ex, ey) / (hem(Math.atan2(ey, ex)) + 0.018 * (Math.sin(across * Math.PI) - 0.6));
  let h = 0;
  for (const [hx, hy, hw, hh] of AIR) h += hh * Math.exp(-((wx - hx) ** 2 + (wy - hy) ** 2) / (hw * hw));
  // the folds run out from the crown, two or three panels gathered into each, deeper toward the hem; and a few swags
  // lie over them where it slid as it came down
  const an = Math.atan2(dy, dx),
    f1 = smoothNoise(Math.cos(an) * 4.2 + 20, Math.sin(an) * 4.2 + r * 0.012),
    f2 = smoothNoise(Math.cos(an) * 9 + 50, Math.sin(an) * 9 + r * 0.02),
    sw = smoothNoise(wx * 0.045 + 3, wy * 0.11 + wx * 0.02 + 40);
  h += (9 * f1 + 4 * f2) * clamp(r / 34, 0, 1) + 11 * sw * sw;
  h += Math.sin(across * Math.PI) ** 0.8 * Math.min(1.5, r * 0.05); // each panel bellies a little between its seams
  return [h * clamp(inside * 9, 0, 1) ** 0.5 + 1, inside, Math.floor(g), across, r];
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
        L = Math.hypot(gx, gy, 1.5),
        lit = clamp((gx * 0.5 + gy * 0.56 + 1.5 * 0.66) / L, 0, 1), // (the moon's up and to the left)
        low = (at(i + wide, j) + at(i - wide, j) + at(i, j + wide) + at(i, j - wide)) / 4 - z[n], // in a fold: darker
        seam = Math.min(across, 1 - across) * r * 0.26 < 0.4 && r > 6 ? 0.84 : 1, // the tape along each seam
        band = inside < 0.075 && inside > 0.03 ? 0.78 : 1, // the hem's webbing
        vent = clamp((r - 2.6) / 1.6, 0.2, 1),
        s =
          (0.3 + 0.72 * lit + 0.34 * lit ** 6) *
          clamp(1 - low * 0.16, 0.45, 1.12) *
          seam *
          band *
          vent *
          (0.97 + 0.06 * hash(gore, 3)) *
          (0.985 + 0.03 * hash(i, j));
      o[n * 4] = 122 * s;
      o[n * 4 + 1] = 121 * s;
      o[n * 4 + 2] = 98 * s;
      o[n * 4 + 3] = 255 * solid;
    }
  return { w, h, o };
}

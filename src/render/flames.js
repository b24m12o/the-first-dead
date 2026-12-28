/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Fire and smoke. A tongue of flame is a short film, twelve pictures going round: hot gas torn upward through noise, pale at its
// heart low down, then yellow, orange, and a dull red where it thins out and breaks off. Each burns at its own point in
// the film, and one in front covers the one behind it. (It was one drawn tongue in three plain colours, twenty of them
// laid on top of each other as light: they added up to a flat cream blob with an orange rim.)
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { BARREL, TILT } from '../core/scale.js';
import { WINDX } from '../world/physics.js';
import { fires } from '../world/map.js';
import { drumLit } from '../world/fire.js';
import { R, region } from './atlas.js';
import { quad, viewH, viewW } from './sprites.js';

const N = 12, // pictures in the film
  FPS = 17,
  W = 24, // the picture, in units
  H = 36,
  HOT = 1.75; // the light in the pictures is kept under this, and put back when they're drawn
const hash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// noise that comes round again after p rows, so the film has no join
function noise(x, y, p, s) {
  const i = Math.floor(x),
    j = Math.floor(y),
    fx = x - i,
    fy = y - j,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    r = k => ((k % p) + p) % p,
    a = hash(i, r(j), s),
    b = hash(i + 1, r(j), s),
    c = hash(i, r(j + 1), s),
    d = hash(i + 1, r(j + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const RAMP = [
  // heat -> light: a dark red edge, red, orange, yellow, and the pale heart
  [0.0, 0.2, 0.015, 0.0],
  [0.22, 0.75, 0.12, 0.012],
  [0.48, 1.15, 0.36, 0.035],
  [0.76, 1.45, 0.72, 0.13],
  [1.05, 1.7, 1.15, 0.42],
];
function light(h) {
  let i = 1;
  while (i < RAMP.length - 1 && h > RAMP[i][0]) i++;
  const a = RAMP[i - 1],
    b = RAMP[i],
    t = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map(k => ((a[k] + (b[k] - a[k]) * t) / HOT) * 255);
}
const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function film(f, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    im = g.createImageData(w, h),
    s = f / N;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = 1 - (y + 0.5) / h, // 0 at its foot, 1 at the top
        u = ((x + 0.5) / w) * 2 - 1,
        // torn sideways as it climbs, by slow noise and by quick
        bend =
          (noise(u * 1.2 + 3, v * 2.5 - s * 3, 3, 1) - 0.5) * 1.1 * v +
          (noise(u * 3 + 9, v * 5 - s * 5, 5, 2) - 0.5) * 0.5 * v,
        wide = 0.74 * Math.pow(Math.max(0, 1 - v * 0.96), 0.62) * step(-0.03, 0.12, v),
        d = 1 - Math.abs(u + bend) / Math.max(0.02, wide),
        n = noise(u * 2.6 + 20, v * 4 - s * 4, 4, 3) * 0.6 + noise(u * 6 + 40, v * 9 - s * 9, 9, 4) * 0.4,
        heat = d * 1.05 + (n - 0.5) * (0.55 + 1.7 * v) - 0.62 * v + 0.1,
        [r, gr, b] = light(heat),
        i = (y * w + x) * 4;
      im.data[i] = r;
      im.data[i + 1] = gr;
      im.data[i + 2] = b;
      im.data[i + 3] = 255 * step(0.02, 0.34, heat) * step(-1.02, -0.8, u) * step(1.02, 0.8, u) * step(1, 0.92, v);
    }
  g.putImageData(im, 0, 0);
  return c;
}
export function paintFlames() {
  for (let f = 0; f < N; f++)
    region(
      'flame' + f,
      W,
      H,
      (a, e, w, h) => {
        const c = film(f, W * 3, H * 3);
        e.drawImage(c, -w / 2, -h / 2, w, h);
        // and what it hides behind it: the same shape in black, thinner than it looks (you see through a flame)
        a.globalAlpha = 0.62;
        a.drawImage(c, -w / 2, -h / 2, w, h);
        a.globalAlpha = 1;
        a.globalCompositeOperation = 'source-atop';
        a.fillStyle = '#000';
        a.fillRect(-w / 2, -h / 2, w, h);
      },
      0,
      1,
      0
    );
}
// Smoke and dust: a puff that boils, all lumps and hollows, and the shreds it comes apart into. (It was a round soft ball
// that grew and faded: in your torch, a disc of beige fog.)
const PUFFS = 3;
function puff(n, seed, thin, glow = false) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    im = g.createImageData(n, n),
    f = (x, y, k) => noise(x * k + 50, y * k + 50, 9999, seed + k);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = ((x + 0.5) / n) * 2 - 1,
        v = ((y + 0.5) / n) * 2 - 1,
        // pushed about by its own noise, so the lumps curl
        a = u + (f(u, v, 2.2) - 0.5) * 0.55,
        b = v + (f(v + 3, u, 2.2) - 0.5) * 0.55,
        lump = f(a, b, 2.6) * 0.5 + f(a, b, 5.5) * 0.3 + (1 - Math.abs(f(a, b, 9) * 2 - 1)) * 0.2,
        edge = 1 - Math.hypot(a, b) * 1.28,
        d = thin ? edge * 0.75 + (lump - 0.62) * 2.1 : edge * 1.25 + (lump - 0.5) * 1.15,
        al = step(0, thin ? 0.85 : 0.75, d) * step(0.93, 0.7, Math.hypot(u, v)) * (thin ? 0.75 : 0.9),
        lit = glow ? step(0.22, 0.72, lump) : 0.66 + 0.5 * (lump - 0.3), // the hollows darker than the lumps
        i = (y * n + x) * 4;
      im.data[i] = (glow ? 255 : 236) * Math.min(1, lit);
      im.data[i + 1] = (glow ? 255 * (0.55 + 0.45 * lit) : 226) * Math.min(1, lit);
      im.data[i + 2] = (glow ? 255 * lit : 204) * Math.min(1, lit);
      im.data[i + 3] = 255 * al;
    }
  g.putImageData(im, 0, 0);
  return c;
}
export function paintPuffs() {
  for (const [name, thin] of [
    ['puff', false],
    ['wisp', true],
  ])
    for (let k = 0; k < PUFFS; k++)
      region(
        name + k,
        64,
        64,
        (a, e, w, h) => {
          const seed = 70 + k * 31;
          a.drawImage(puff(128, seed, thin), -w / 2, -h / 2, w, h);
          e.drawImage(puff(128, seed, thin, true), -w / 2, -h / 2, w, h); // (as lit from inside: a fireball, a cloud of spores)
        },
        0,
        1.5,
        0
      );
  region('shock', 128, 128, (a, e, w, h) => e.drawImage(front(256), -w / 2, -h / 2, w, h), 0, 1, 0);
}
// the front of a blow through the air, or a stamp on the ground: grit and dust picked up along it, thick here and torn
// open there, trailing in behind (it was a clean bright hoop)
function front(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    im = g.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = ((x + 0.5) / n) * 2 - 1,
        v = ((y + 0.5) / n) * 2 - 1,
        r = Math.hypot(u, v) || 1e-6,
        // (its unevenness runs round it: taken off a circle, so it meets itself)
        cu = u / r,
        cv = v / r,
        rag = noise(cu * 3 + 60, cv * 3 + 60, 9999, 211) - 0.5,
        gap = noise(cu * 2.1 + 80, cv * 2.1 + 80, 9999, 223),
        streak = noise(cu * 13 + 90, cv * 13 + 90, 9999, 227),
        fine = noise(u * 14 + 30, v * 14 + 30, 9999, 229),
        R1 = 0.88 + rag * 0.13,
        d = (R1 - r) / 0.34, // 0 at the front, 1 where its trail ends
        body = d < 0 ? step(-0.13, 0, d) : Math.pow(Math.max(0, 1 - d), 2.2),
        al = body * step(0.2, 0.62, gap * 0.75 + streak * 0.4) * (0.35 + 0.95 * fine) * step(0.99, 0.94, r),
        i = (y * n + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
      im.data[i + 3] = 255 * Math.min(1, al);
    }
  g.putImageData(im, 0, 0);
  return c;
}
// one of them, t of the way through its life: thick at first, then in shreds
export function drawPuff(q, t, sx, sy, r, g, b, al, er = 0, eg = 0, eb = 0) {
  q.pv ??= Math.floor(Math.random() * PUFFS);
  const k = Math.min(1, Math.max(0, t * 1.5 - 0.25));
  if (k < 1) quad(R['puff' + q.pv], q.x, q.y, q.rot, sx, sy, r, g, b, al * (1 - k), er, eg, eb, 0);
  if (k > 0) quad(R['wisp' + q.pv], q.x, q.y, q.rot, sx * 1.1, sy * 1.1, r, g, b, al * k, er, eg, eb, 0);
}
// one tongue: its foot at x, y; sc its size, ph where in the film it is, hot how bright, al how much of it is there
export function tongue(x, y, sc, lean, ph, al, hot = 1) {
  const f = Math.floor(((GS.time * FPS) / N + ph) * N) % N,
    k = HOT * hot;
  quad(
    R['flame' + f],
    x + Math.sin(lean) * H * 0.42 * sc,
    y - Math.cos(lean) * H * 0.42 * sc,
    lean,
    (ph * 97) % 1 < 0.5 ? -sc : sc,
    sc,
    0,
    0,
    0,
    al,
    k,
    k,
    k,
    0
  );
}
// a patch of ground on fire: one blaze, not sparks. Its tongues have their own places, close enough to stand in each
// other, tall in the middle and low at the rim, and they stay there, swaying together as the air pulls them; it takes
// hold from the middle out, and goes out tongue by tongue. (Every tongue was thrown down anywhere in it and gone in half
// a second: a wall of fire looked like a row of candles blown about)
function seat(fp) {
  const n = clamp(Math.round((fp.r * fp.r) / (fp.line ? 52 : 58)), 5, 44);
  return Array.from({ length: n }, (_, i) => {
    const d = Math.sqrt((i + 0.4) / n),
      a = i * 2.39996 + fp.x,
      j = () => Math.random() - 0.5;
    return {
      x: fp.x + Math.cos(a) * d * fp.r * 0.86 + j() * (5 + fp.r * 0.14),
      y: fp.y + Math.sin(a) * d * fp.r * 0.7 + j() * (5 + fp.r * 0.14),
      s: (fp.line ? 0.92 : 0.86) * (1 - 0.6 * d * d) * (0.68 + Math.random() * 0.6),
      d,
      ph: Math.random(),
      lean: j() * 0.3 + Math.cos(a) * d * -0.16, // (drawn in toward the middle, where the air goes up)
    };
  });
}
// where patches lie over each other, one tongue to a spot: the later one waits till the other has gone out. (All of them
// at once, a wall of fire was one flat pale sheet)
function crowded(fp) {
  const near = [];
  for (const o of GS.firePools)
    if (o.tg)
      for (const q of o.tg) if (Math.abs(q.x - fp.x) < fp.r + 10 && Math.abs(q.y - fp.y) < fp.r + 10) near.push(q);
  for (const q of fp.tg) q.by = near.find(o => o !== q && !o.by && Math.hypot(o.x - q.x, (o.y - q.y) * 1.1) < 10);
}
// a drum burning at a street corner: the fire stands in its mouth, tall at the back and the middle, licking over the rim.
// (It was a sprinkle of tongues let go over a flat orange disc: they came off it and the drum looked like a lit ball)
const DRUM = [
  // across and down the mouth, how big, its place in the film
  [-0.3, -0.75, 0.78, 0.13],
  [0.42, -0.6, 0.7, 0.62],
  [0.05, -0.2, 1, 0.37],
  [-0.72, -0.05, 0.6, 0.81],
  [0.74, 0.05, 0.56, 0.24],
  [-0.3, 0.55, 0.62, 0.52],
  [0.34, 0.6, 0.66, 0.95],
];
function drums(all) {
  for (const f of fires) {
    const k = drumLit(f);
    if (k <= 0 || f.x < GS.camX - 60 || f.x > GS.camX + viewW + 60 || f.y < GS.camY - 20 || f.y > GS.camY + viewH + 90)
      continue;
    f.tg ??= DRUM.map(([u, v, s, ph]) => ({
      x: f.x + u * 8.5 * BARREL,
      y: f.y + v * 6.5 * BARREL - 16.5 * TILT * BARREL,
      s: s * 1.2 * BARREL,
      ph: (ph + f.ph * 0.37) % 1,
      lean: u * 0.12,
    }));
    for (const q of f.tg) {
      q.k = k;
      all.push(q);
    }
  }
}
function drawBlazes() {
  const all = [];
  drums(all);
  for (const fp of GS.firePools) {
    if (fp.x < GS.camX - 90 || fp.x > GS.camX + viewW + 90 || fp.y < GS.camY - 60 || fp.y > GS.camY + viewH + 110)
      continue;
    const up = Math.min(1, (fp.max - fp.life) * 2.6),
      left = clamp(fp.life / 1.6, 0, 1);
    if (!fp.tg) {
      fp.tg = seat(fp);
      crowded(fp);
    }
    for (const q of fp.tg) {
      q.k = clamp(up * 1.8 - q.d * 0.8, 0, 1) * clamp(left * 1.7 - (0.25 + 0.45 * q.ph), 0, 1);
      q.at = GS.time;
      if (q.k > 0.02 && !(q.by && q.by.k > 0.2 && q.at - q.by.at < 0.2)) all.push(q);
    }
  }
  all.sort((a, b) => a.y - b.y);
  const t = GS.time;
  for (const q of all) {
    const gust = Math.sin(t * 2.3 + q.x * 0.03) * 0.09 + Math.sin(t * 5.1 + q.ph * 30) * 0.06;
    tongue(
      q.x,
      q.y + 3,
      q.s * (0.35 + 0.65 * q.k) * (0.92 + 0.14 * Math.sin(t * 7 + q.ph * 50)),
      q.lean + gust + WINDX * 0.006,
      q.ph,
      0.88 * Math.min(1, q.k * 1.8),
      0.8
    );
  }
}
// everything that burns, over the street and whoever's in it, under the glow
export function drawFlames() {
  for (const q of GS.parts)
    if (q.k === 13) {
      // a billow of the fireball: a puff lit from inside, white-yellow through orange to dull red, its hollows going out
      // first, then cooling into the soot it's made of, so the fire turns into its own smoke instead of blinking out
      // (each cools at its own rate: some still white in the middle while the one over it is soot already. All at one
      // heat, they added up to a flat red ball)
      q.co ??= Math.random();
      const f = q.life / q.max,
        t = 1 - f,
        sc = q.size * (0.5 + t * 1.5),
        cold = 0.18 + 0.5 * q.co,
        h = clamp((f - cold) / (1 - cold), 0, 1),
        hot = light(0.2 + h * 0.72).map(x => (x / 255) * HOT * Math.min(1, h * h * 3.2) * (0.95 - 0.35 * q.co)),
        so = 0.05 + 0.06 * q.co + 0.07 * (1 - h);
      drawPuff(
        q,
        t * 0.45,
        sc * 0.6,
        sc * 0.56,
        so,
        so * 0.94,
        so * 0.88,
        Math.min(1, t * 14) * Math.min(1, f * 2.4) * (0.24 + 0.71 * Math.min(1, h * 2.2)), // (gone cold it's thin: you see what's in it)
        hot[0],
        hot[1],
        hot[2]
      );
    }
  drawBlazes();
  for (const q of GS.parts)
    if (q.k === 10) {
      const f = q.life / q.max,
        lean = (Math.atan2(q.vy, q.vx + WINDX * 0.6) + Math.PI / 2) * 0.55;
      q.ph ??= Math.random();
      tongue(
        q.x,
        q.y + 4 * q.size,
        q.size * (1.25 + (1 - f) * 0.75),
        lean,
        q.ph,
        Math.min(1, f * 2.4) * Math.min(1, (1 - f) * 7 + 0.15),
        0.75 + 0.3 * f
      );
    }
  for (const g of GS.grassFire) {
    if (g.fs === undefined) {
      g.fs = 0.6 + Math.random() * 0.75;
      g.fl = Math.random() * 0.7 - 0.35;
    }
    const sc = g.fs * Math.min(1, g.burn / 1.2); // each tuft burns at its own size and lean
    tongue(
      g.x,
      g.y + 1,
      0.42 * sc,
      Math.sin(GS.time * (4 + g.fs * 2) + g.ph) * 0.15 + g.fl * 0.6 + WINDX * 0.012,
      (g.ph * 0.37) % 1,
      0.95,
      0.9
    );
  }
}

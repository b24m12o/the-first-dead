/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Fire and smoke. A tongue of flame is a short film, twelve pictures going round: hot gas torn upward through noise, pale at its
// heart low down, then yellow, orange, and a dull red where it thins out and breaks off. Each burns at its own point in
// the film, and one in front covers the one behind it. (It was one drawn tongue in three plain colours, twenty of them
// laid on top of each other as light: they added up to a flat cream blob with an orange rim.)
import { ballsNow } from './fireball.js';
import { blazesNow } from './blaze3d.js';
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { BARREL, GK } from '../core/scale.js';
import { WINDX } from '../world/physics.js';
import { cars, fires, houses } from '../world/map.js';
import { fromAbove } from '../world/roofs.js';
import { drumLit, throughRoof } from '../world/fire.js';
import { R, region } from './atlas.js';
import { atHalf, quad, viewH, viewW } from './sprites.js';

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
// a front of fire, as fuel burns on the ground: one body of it along the foot, its top torn into tongues that climb, lean
// into each other and break off
const FRONT = { n: 16, fps: 20, w: 58, h: 40 };
function frontFilm(f, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    im = g.createImageData(w, h),
    s = f / FRONT.n;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = 1 - (y + 0.5) / h,
        u0 = ((x + 0.5) / w) * 2 - 1,
        u =
          u0 +
          ((noise(u0 * 2 + 5, v * 3 - s * 3, 3, 11) - 0.5) * 0.42 +
            (noise(u0 * 5 + 9, v * 6 - s * 6, 6, 12) - 0.5) * 0.2) *
            Math.min(1, v * 1.6),
        side = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4))), // (low at its two ends)
        // how high it stands here: a few tall tongues, moving, over a low wall of it
        a = noise(u * 3.8 + 30, s * 4, 4, 13),
        b = noise(u * 9 + 60, s * 7, 7, 14),
        top = side * (0.16 + 1.15 * Math.pow(a, 1.9) + 0.3 * (b - 0.4)),
        n = noise(u * 7 + 20, v * 3 - s * 3, 3, 15) * 0.6 + noise(u * 15 + 40, v * 6 - s * 6, 6, 16) * 0.4,
        // (its foot runs with the ground it's on: bowed, ragged, and it fades into its own glow)
        lift = 0.2 * u0 * u0 + 0.16 * (noise(u0 * 4 + 80, s * 2, 2, 17) - 0.35),
        foot = step(0, 0.17, v - lift),
        up = Math.max(0, v - lift * 0.8),
        heat = (1.12 - up / Math.max(0.04, top)) * 0.95 + (n - 0.5) * (0.55 + 1.5 * v) + 0.1 - 0.35 * (1 - side),
        [r, gr, bl] = light(heat),
        i = (y * w + x) * 4;
      im.data[i] = r;
      im.data[i + 1] = gr;
      im.data[i + 2] = bl;
      im.data[i + 3] = 255 * step(0.02, 0.4, heat) * foot * step(1, 0.9, Math.abs(u0)) * step(1, 0.92, v);
    }
  g.putImageData(im, 0, 0);
  return c;
}
// the ground where something has burnt: tarred black in a ragged patch, ash lying grey in it where it burned hottest, the
// ground browned past its edge; and what's still red in its cracks once the fire's gone (the glow of it: world/fire.js).
// (Every fire left a grenade's mark, spikes and all: a line of fire left a row of black stars)
const BURNT = 3;
function burntGround(v, W) {
  const cs = [0, 1].map(() => {
      const c = document.createElement('canvas');
      c.width = c.height = W;
      return c;
    }),
    [im, em] = cs.map(c => c.getContext('2d').createImageData(W, W));
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const p = ((x + 0.5) / W) * 2 - 1,
        q = ((y + 0.5) / W) * 2 - 1,
        o = v * 37,
        big = noise(p * 2.2 + o, q * 2.2 + 50, 97, 21),
        mid = noise(p * 6 + o, q * 6 + 50, 97, 22),
        fine = noise(p * 17 + o, q * 17 + 90, 97, 23),
        r = Math.hypot(p, q) + (big - 0.5) * 0.62 + (mid - 0.5) * 0.34 + (fine - 0.5) * 0.12,
        char = step(0.86, 0.3, r),
        brown = step(1.0, 0.5, r) * step(1, 0.88, Math.hypot(p, q)),
        ash = step(0.42, 0.85, mid * 0.5 + fine * 0.5) * step(0.7, 0.1, r),
        vein = Math.abs(noise(p * 8 + o + 200, q * 8 + 7, 97, 24) - 0.5) + Math.abs(fine - 0.5) * 0.16,
        i = (y * W + x) * 4,
        al = Math.max(char * (0.7 + 0.22 * fine), brown * 0.3);
      im.data[i] = 34 - 20 * char + ash * 58;
      im.data[i + 1] = 25 - 12 * char + ash * 54;
      im.data[i + 2] = 17 - 5 * char + ash * 49;
      im.data[i + 3] = 255 * al;
      const hot = step(0.07, 0.0, vein) * step(0.7, 0.2, r) * step(0.3, 0.62, big + (mid - 0.5) * 0.7);
      em.data[i] = 255 * hot;
      em.data[i + 1] = 110 * hot * hot;
      em.data[i + 2] = 26 * hot * hot;
      em.data[i + 3] = 255;
    }
  cs[0].getContext('2d').putImageData(im, 0, 0);
  cs[1].getContext('2d').putImageData(em, 0, 0);
  return cs;
}
export const burntMark = () => R['scorchb' + Math.floor(Math.random() * BURNT)];
export function paintFlames() {
  for (let v = 0; v < BURNT; v++)
    region(
      'scorchb' + v,
      110,
      110,
      (a, e, w, h) => {
        const [c, g] = burntGround(v, 165);
        a.drawImage(c, -w / 2, -h / 2, w, h);
        e.drawImage(g, -w / 2, -h / 2, w, h);
      },
      0.05,
      1,
      0.6
    );

  for (let f = 0; f < FRONT.n; f++)
    region(
      'blaze' + f,
      FRONT.w,
      FRONT.h,
      (a, e, w, h) => {
        const c = frontFilm(f, FRONT.w * 2, FRONT.h * 2);
        e.drawImage(c, -w / 2, -h / 2, w, h);
        a.globalAlpha = 0.86; // (thick: what's behind it doesn't show through, or a deep fire goes flat and white)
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
// out of a window: a front of it over the sill, hw half as wide as the window, up the wall as far as h
export function windowFire(x, y, hw, h, i) {
  for (let k = 0; k < 2; k++)
    blaze(
      x + (k ? 0.3 : -0.3) * hw,
      y + 1 - k * 2,
      (hw * 1.7) / FRONT.w,
      (h * (1.05 + 0.25 * Math.sin(GS.time * (3.1 + k) + i * 1.7 + k * 2))) / FRONT.h,
      0.05 * Math.sin(GS.time * 2.7 + i + k),
      (i * 0.37 + k * 0.45) % 1,
      0.95,
      0.75
    );
}
// one front of it: its foot at x, y
function blaze(x, y, sx, sy, lean, ph, al, hot) {
  const f = Math.floor(((GS.time * FRONT.fps) / FRONT.n + ph) * FRONT.n) % FRONT.n,
    k = HOT * hot;
  quad(
    R['blaze' + f],
    x + Math.sin(lean) * FRONT.h * 0.44 * sy,
    y - Math.cos(lean) * FRONT.h * 0.44 * sy,
    lean,
    (ph * 97) % 1 < 0.5 ? -sx : sx,
    sy,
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
// ---- fires that stay where they are: what each one is, for blaze3d.js to burn
// a drum burning at a street corner: the fire stands in its mouth, licking over the rim
function drums(all) {
  for (const f of fires)
    all.push({
      x: f.x,
      y: f.y,
      z: 15 * BARREL,
      a: 11 * BARREL,
      b: 9 * BARREL,
      h: 60 * BARREL,
      f: 1.9,
      k: drumLit(f),
    });
}
// a car alight: it starts under the hood, gets into the cabin, and then all of it's burning; a wreck burns on, lower, until
// there's nothing left in it. t: how long it's been burning
// how much of a fire is seen: less while you, or a boss, are in it or behind it. (Roadkill stood a whole breath in the wreck
// it had just blown up, and there was no telling which way it was about to come out)
function thinFor(o, r, h) {
  const in_ = e =>
    e && !e.dead && !e.ride && Math.abs(e.x - o.x) < r + 6 && e.y < o.y + r * 0.8 && e.y > o.y - r * 0.8 - h * 0.6;
  o.thru = (o.thru ?? 1) + ((in_(GS.boss) || in_(GS.P) ? 0.45 : 1) - (o.thru ?? 1)) * (GS.fadeK || 0.15);
  return o.thru;
}
function onCar(all, c, K, t, k) {
  const s = clamp(t / 2.2, 0, 1),
    u = (24 - 22 * s) * K;
  all.push({
    x: c.x + Math.cos(c.a) * u,
    y: c.y + Math.sin(c.a) * u,
    z: 9 * K,
    a: (13 + 21 * s) * K,
    b: (11 + 4 * s) * K,
    ang: c.a,
    h: (30 + 22 * s) * K,
    f: 1.25,
    k: k * clamp(t * 1.6, 0, 1),
    al: thinFor(c, 40 * K, 50 * K),
  });
}
// the patches it runs into, the three nearest: worked out again only when one more is lit
let poolsAt = 0;
function poolsBeside(fp) {
  if (fp.by && fp.byN === poolsAt) return fp.by;
  const L = [];
  for (const o of GS.firePools) {
    const d = Math.hypot(o.x - fp.x, o.y - fp.y);
    if (o !== fp && d < o.r + fp.r) L.push([d, o]);
  }
  fp.byN = poolsAt;
  return (fp.by = L.sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(q => q[1]));
}
const poolLit = fp => Math.min(1, (fp.max - fp.life) * 2.6) * clamp(fp.life / 1.6, 0, 1); // (it takes hold from the middle out, and goes out from the rim in)
// dry grass burning: what's alight in each stretch of it, a pace across, is one low fire that grows with every tuft that
// catches, runs on into the next, and shrinks to nothing as they burn out
const SWARD = new Map(),
  PACE = 34;
function grassAlight(all) {
  for (const g of GS.grassFire) {
    const id = Math.floor(g.x / PACE) * 4096 + Math.floor(g.y / PACE);
    let c = SWARD.get(id);
    if (!c) SWARD.set(id, (c = { x: g.x, y: g.y, a: 5, k: 0, n: 0, sx: 0, sy: 0, d: 0 }));
    const w = Math.min(1, g.burn / 0.8);
    c.n += w;
    c.sx += g.x * w;
    c.sy += g.y * w;
    c.d = Math.max(c.d, Math.hypot(g.x - c.x, g.y - c.y));
  }
  const f = GS.fadeK || 0.15;
  for (const [id, c] of SWARD) {
    if (c.n > 0.01) {
      c.x += (c.sx / c.n - c.x) * f * 0.5;
      c.y += (c.sy / c.n - c.y) * f * 0.5;
      c.a += (c.d * 0.8 + 7 - c.a) * f;
    }
    c.k += (Math.min(1, c.n * 0.6) - c.k) * f;
    c.n = c.sx = c.sy = c.d = 0;
    if (c.k < 0.02) SWARD.delete(id);
    else
      all.push({
        x: c.x,
        y: c.y + 2,
        z: 0,
        a: c.a,
        b: c.a * 0.85,
        h: 16 + c.a * 0.6,
        f: 1.8,
        k: c.k * 0.85,
        small: true,
      });
  }
}
const ALIGHT = new Map(),
  BIG_R = 20 * GK; // from this size up
let fireReady = false;
function drawBlazes() {
  const all = [];
  drums(all);
  for (const c of cars) if (c.fire && !c.dead) onCar(all, c, c.truck ? 1.4 : 1, GS.time - (c.litAt ??= GS.time), 1);
  for (const w of GS.wrecks) if (w.burn > 0) onCar(all, w, w.s > 1 ? 1.35 : 0.95, 9, 0.8 * Math.min(1, w.burn / 6));
  const last = GS.firePools[GS.firePools.length - 1];
  if (last && !last.seenLit) {
    last.seenLit = true;
    poolsAt++;
  }
  for (const fp of GS.firePools) {
    if (fp.x < GS.camX - 90 || fp.x > GS.camX + viewW + 90 || fp.y < GS.camY - 60 || fp.y > GS.camY + viewH + 110)
      continue;
    fp.wreck ??= cars.find(c => c.dead && Math.hypot(c.x - fp.x, c.y - fp.y) < 40) || 0; // (round a wreck, not through it)
    all.push({
      x: fp.x,
      y: fp.y,
      z: 0,
      a: fp.r,
      b: fp.r * 0.74,
      h: 26 + fp.r * 0.75,
      k: poolLit(fp),
      al: fromAbove(fp.x, fp.y) * thinFor(fp, fp.r, 26 + fp.r * 0.75),
      car: fp.wreck ? { x: fp.wreck.x, y: fp.wreck.y, a: fp.wreck.a, K: fp.wreck.truck ? 1.5 : 1 } : null,
      near: poolsBeside(fp).map(o => ({ x: o.x, y: o.y, r: o.r, k: poolLit(o) })),
    });
  }
  for (const o of houses) {
    if (!o.burning || o.fade < 0.05) continue;
    for (const q of throughRoof(o))
      all.push({ x: q.x, y: q.y, z: 0, a: q.r * 1.1, b: q.r * 0.8, h: 34 + q.r, k: 1, al: o.fade }); // (thinner as the roof goes, not smaller)
  }
  for (const e of GS.enemies) {
    if (!(e.burnV > 0) || e.dead) continue;
    const big = e.r > BIG_R,
      boss = e.type === 'queen', // (you have to see what it's about to do)
      L = ALIGHT.get(e) || ALIGHT.set(e, big ? [{}, {}, {}] : [{}]).get(e);
    L.at = GS.time;
    L.forEach((q, i) => {
      const R0 = big ? e.r * ((boss ? 0.42 : 0.72) - 0.06 * i) : Math.max(e.r, 8),
        a = (e.a || 0) + [2.6, 0.7, -1.9][i],
        d = big ? e.r * (boss ? 0.8 : 0.62) : 0;
      Object.assign(q, {
        x: e.x + Math.cos(a) * d,
        y: e.y + 1 + Math.sin(a) * d * 0.8,
        z: (e.z || 0) + (big ? 6 + e.r * 0.8 : 8 + R0 * 0.9),
        a: R0 * 1.1,
        b: R0 * 0.95,
        h: big ? 16 + R0 * 1.7 : 24 + R0 * 1.5,
        f: 2,
        k: e.burnV * clamp(e.burn / 0.5, 0, 1),
        al: (big ? 0.85 : 0.8) * fromAbove(e.x, e.y),
        vx: clamp((e.vx || 0) / 26, -7, 7),
        vy: clamp((e.vy || 0) / 26, -7, 7),
        small: true,
      });
      all.push(q);
    });
  } // (whoever has caught fire: clothes well alight. A giant burns in patches, on its shoulders and its back: in one sheet
  // of flame as wide as it was, there was no seeing what it was about to do)
  grassAlight(all);
  for (const [e, L] of ALIGHT) {
    // (and once it's down they burn on for a moment, and go out)
    const t = GS.time - L.at;
    if (t < 0 || t > 1.4 || (!e.dead && t > 0)) ALIGHT.delete(e);
    else if (t > 0)
      for (const q of L) all.push({ ...q, h: q.h * (1 - 0.35 * t), k: q.k * (1 - t / 1.4), vx: 0, vy: 0 });
  }
  const now = [ballsNow(), blazesNow(all)].filter(Boolean);
  if (!fireReady) {
    // (both drawn once while the menu is up, a pixel of each: the card finishes making a shader ready the first time it's
    // used, and the first grenade of the night would have been a hitch)
    fireReady = true;
    const x = GS.camX + 4,
      y = GS.camY + 4,
      b = blazesNow([{ x, y, z: 0, a: 4, b: 4, h: 4, k: 0.05, al: 0.021 }]),
      f = ballsNow([{ x, y, R: 2, t0: GS.time - 1.8, k: 1, s: 0, soot: 0.01 }]);
    atHalf([x - 2, y - 2, x + 2, y + 2], () => {
      if (b) b.draw();
      if (f) f.draw();
    });
  }
  if (!now.length) return;
  const L = now.flatMap(q => q.boxes),
    end = (i, f) => f(...L.map(b => b[i]));
  atHalf([end(0, Math.min), end(1, Math.min), end(2, Math.max), end(3, Math.max)], () => {
    for (const q of now) q.draw();
  });
}
// everything that burns, over the street and whoever's in it, under the glow
export function drawFlames() {
  drawBlazes();
  for (const q of GS.parts)
    if (q.k === 10 && (q.seen = fromAbove(q.x, q.y)) > 0.03) {
      const f = q.life / q.max,
        lean = (Math.atan2(q.vy, q.vx + WINDX * 0.6) + Math.PI / 2) * 0.55;
      q.ph ??= Math.random();
      tongue(
        q.x,
        q.y + 4 * q.size,
        q.size * (1.25 + (1 - f) * 0.75),
        lean,
        q.ph,
        Math.min(1, f * 2.4) * Math.min(1, (1 - f) * 7 + 0.15) * q.seen,
        0.75 + 0.3 * f
      );
    }
}

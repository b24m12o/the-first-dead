/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What lies on the ground and isn't a thing: standing water, skid marks, and the smear a body leaves when it's dragged.
// Each is worked out pixel by pixel or laid on in many thin passes, so none has an edge that looks cut with scissors.
import { TAU, clamp } from '../core/util.js';

// its own dice, thrown from where the mark is: the same map gets the same marks, and nothing placed after them moves
export const dice = (x, y) => {
  let s = (Math.abs(Math.round(x * 13.7 + y * 71.3)) % 2147483646) + 1;
  return (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647);
};
const hash = (i, j, s) => {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 974711);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const sm = t => t * t * (3 - 2 * t);
const step = (a, b, x) => sm(clamp((x - a) / (b - a), 0, 1));
function noise(x, y, s) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = sm(x - i),
    v = sm(y - j),
    a = hash(i, j, s),
    b = hash(i, j + 1, s);
  return a + (hash(i + 1, j, s) - a) * u + (b + (hash(i + 1, j + 1, s) - b) * u - a - (hash(i + 1, j, s) - a) * u) * v;
}
let pix;
const BYHAND = { willReadFrequently: true }; // (painted dot by dot: kept off the graphics card, there and back for each is slow)

// a dip in the road: how far in from the water's edge (1 across it, about; less than nothing outside) a spot is: a few slow
// waves round it, and here and there a smaller one it has run into
export function hollowAt(seed) {
  const r = dice(seed, 7),
    wave = [2, 3, 4, 5].map(f => [f, r(0, TAU), r(0.05, 0.3) / f]),
    more = Array.from({ length: 2 }, () => [r(0, TAU), r(0.6, 1.05), r(0.25, 0.5)]);
  return (x, y) => {
    const g = Math.atan2(y, x);
    let f = 0.8 + wave.reduce((q, [k, p, a]) => q + a * Math.sin(g * k + p), 0) - Math.hypot(x, y);
    for (const [p, dd, rr] of more) {
      const e = rr - Math.hypot(x - Math.cos(p) * dd, y - Math.sin(p) * dd),
        t = clamp(0.5 + (f - e) / 0.5, 0, 1);
      f = e + (f - e) * t + 0.125 * 4 * t * (1 - t) * 0.5; // (run together, no corner where they meet)
    }
    return f;
  };
}
// Standing water. w, h: its half width and height; sc: pixels to a unit. put(water, deep, damp) gives a pixel's colour
// (0 to 255, and alpha), from how much of it is water, how far in from the edge it is, and how damp the ground is round it
function water(w, h, sc, seed, put) {
  const W = Math.ceil(w * 4 * sc),
    H = Math.ceil(h * 4 * sc),
    at = hollowAt(seed);
  pix = pix || document.createElement('canvas');
  pix.width = W;
  pix.height = H;
  const c = pix.getContext('2d', BYHAND),
    im = c.createImageData(W, H),
    d = im.data;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W - 0.5) * 4,
        y = ((j + 0.5) / H - 0.5) * 4; // (1: its edge, about)
      let f = at(x, y);
      // it creeps along the grain of the road
      const px = (i / sc) * 0.16,
        py = (j / sc) * 0.16;
      f += (noise(px, py, seed) - 0.5) * 0.26 + (noise(px * 3.1, py * 3.1, seed + 5) - 0.5) * 0.05;
      const q = put(step(-0.05, 0.07, f), step(0, 0.55, f), step(-0.5, 0.02, f)),
        o = (j * W + i) * 4;
      if (!q) continue;
      d[o] = q[0];
      d[o + 1] = q[1];
      d[o + 2] = q[2];
      d[o + 3] = q[3] * 255;
    }
  c.putImageData(im, 0, 0);
  return pix;
}
// on the ground's picture (a) and its height and shine (h, half the size): the damp darkens the road, the water shows
// it through, more of the night sky in it the deeper it is, and shines enough to hold a lamp's reflection (render/gl.js)
export function paintPuddle(a, h, x, y, w, ht, sc) {
  const seed = Math.round(x * 3 + y * 17);
  a.drawImage(
    water(w, ht, sc, seed, (wa, deep, damp) => {
      const al = damp * damp * 0.36 * (1 - wa) + wa * (0.36 + 0.16 * deep); // (at its edge a skin of water, the road seen through it; dark only where it's deep)
      return al > 0.004 && [10 + 12 * deep * wa, 13 + 17 * deep * wa, 18 + 28 * deep * wa, al];
    }),
    x - w * 2,
    y - ht * 2,
    w * 4,
    ht * 4
  );
  h.drawImage(
    water(w, ht, 0.5, seed, (wa, deep, damp) => {
      const m = Math.min(1, wa * 2.5); // (it shines right to its edge: dark water that didn't drew a black line round it; and more the deeper it is)
      return damp > 0.01 && [0, 110 + (84 + 50 * step(0.05, 0.75, deep)) * m, 0, damp * 0.5 * (1 - m) + m];
    }),
    x - w * 2,
    y - ht * 2,
    w * 4,
    ht * 4
  );
}
// the same, for the picture of the water that gathers while it rains (render/atlas-paint.js), about its middle
export function puddlePicture(a, v) {
  a.drawImage(
    water(
      15,
      8.6,
      3,
      31 + v * 57,
      (wa, deep) => wa > 0.004 && [22 + 8 * deep, 28 + 11 * deep, 38 + 16 * deep, wa * (0.62 + 0.3 * deep)]
    ),
    -30,
    -17.2,
    60,
    34.4
  );
}

// how far in from its edge each point of a pool or a splash is. The same one is painted wet, dry of its middle and soaked in,
// one after another, and this is nearly all the work of it: the last few are kept
const DEPTHS = new Map();
function depths(key, W, sc, size, seed, run, balls, drops) {
  if (DEPTHS.has(key)) return DEPTHS.get(key);
  const F = new Float32Array(W * W),
    soft = run ? 3.2 : 1.6;
  for (let j = 0; j < W; j++)
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / sc - size / 2,
        y = (j + 0.5) / sc - size / 2;
      let f = -9;
      for (const [bx, by, br] of balls) {
        const e = br - Math.hypot(x - bx, y - by),
          t = clamp(0.5 + (f - e) / (2 * soft), 0, 1);
        f = e + (f - e) * t + soft * t * (1 - t); // (run together, no corner where they meet)
      }
      f +=
        (noise(x * 0.16, y * 0.16, seed) - 0.5) * (run ? 3 + (seed % 4) * 1.6 : 4) +
        (noise(x * 0.6, y * 0.6, seed + 3) - 0.5) * 1.5;
      for (const [bx, by, br, ux, uy, l] of drops) {
        const dx = x - bx,
          dy = y - by,
          al = (dx * ux + dy * uy) / l,
          e = br - Math.hypot(al, dy * ux - dx * uy);
        if (e > f) f = e;
      }
      F[j * W + i] = f;
    }
  if (DEPTHS.size > 1) DEPTHS.delete(DEPTHS.keys().next().value);
  DEPTHS.set(key, F);
  return F;
}

// Blood on the ground, in greys (what's drawn with it gives it its colour): 60 units and more across, about the middle.
// run: a pool that has spread from a body, smooth, with a tongue where the ground falls away. Otherwise a splash: a
// small ragged middle and drops flung one way, longer and finer the further they flew. Thin at the edge, where the
// ground shows through it, dark where it's deep, and a darker line just inside the edge where it has begun to clot
// core: only its deep middle, thinning out toward the edge. Laid over all the pools once they're all down, it hides
// the edges of the ones they ran into, so that pools that meet are one pool with one edge
// soak: on grass or earth, which drink it: no edge to it, no clot and no shine, it goes down between the blades and the
// clods and leaves them standing in it
// Gives back how high it stands off the ground (for region(), render/atlas.js): a bead all round where it stops, as
// anything thick and wet has, which is where the lamps and your torch find it, and a slack, uneven top
export function bloodPicture(a, size, sc, seed, run, core, soak) {
  const r = dice(seed * 31 + 5, run ? 11 : 3),
    W = Math.ceil(size * sc),
    dir = run ? r(0, TAU) : 0, // (a splash goes off to the right: turned the way it was flung as it's drawn)
    r0 = run ? r(14.5, 17) : r(9.5, 12),
    balls = [[0, 0, r0]],
    drops = [];
  if (run) {
    for (let k = 0; k < 3; k++) {
      const g = r(0, TAU),
        d = r0 * r(0.5, 0.95);
      balls.push([Math.cos(g) * d, Math.sin(g) * d, r0 * r(0.3, 0.65)]);
    }
    for (let q = 0, n = 1 + (seed % 3); q < n; q++) {
      // where it runs off to: one way or three, along the cracks
      let g = dir + q * r(1.6, 2.6),
        x = Math.cos(g) * r0 * 0.75,
        y = Math.sin(g) * r0 * 0.75;
      for (let k = 0, l = Math.round(r(3, q ? 6 : 9)), w = r(2.6, 4.6); k < l; k++) {
        g += r(-0.45, 0.45);
        x += Math.cos(g) * 2.5;
        y += Math.sin(g) * 2.5;
        balls.push([x, y, w * (1 - (0.6 * k) / l) + (k === l - 1 ? 0.9 : 0)]); // (a drop gathers at the end of it)
      }
    }
  } else
    for (let k = 0; k < 9; k++) {
      const g = k < 6 ? dir + r(-0.8, 0.8) : r(0, TAU),
        d = r0 * r(0.6, 1.25);
      balls.push([Math.cos(g) * d, Math.sin(g) * d, r(1.6, 4)]);
    }
  for (let k = 0, n = run ? 7 : 34; k < n; k++) {
    const far = run ? r(1.25, 1.8) : 1 + 2.7 * r() * r(0.5, 1), // (in middles)
      g = run || k > 26 ? r(0, TAU) : dir + r(-0.75, 0.75) * r(0.4, 1),
      d = Math.min(r0 * far, size / 2 - 5),
      q = r(0.35, run ? 1.1 : 1.9) * (1 - d / size);
    drops.push([Math.cos(g) * d, Math.sin(g) * d, q, Math.cos(g), Math.sin(g), run ? 1 : 1 + (d / r0) * r(0.2, 0.75)]);
  }
  pix = pix || document.createElement('canvas');
  pix.width = pix.height = W;
  const c = pix.getContext('2d', BYHAND),
    im = c.createImageData(W, W),
    o = im.data,
    hm = new Float32Array((W + 8) ** 2),
    F = depths(`${size} ${sc} ${seed} ${run}`, W, sc, size, seed, run, balls, drops);
  for (let j = 0; j < W; j++)
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / sc - size / 2,
        y = (j + 0.5) / sc - size / 2;
      const f = F[j * W + i];
      if (soak) {
        // (blades every way, clumps of them, and the bare earth between)
        const g = noise(x * 0.09, y * 0.09, seed + 21) * 2.4 + 0.4,
          u = x * Math.cos(g) + y * Math.sin(g),
          v = y * Math.cos(g) - x * Math.sin(g),
          blade = noise(u * 1.9, v * 0.36, seed + 13) * 0.62 + noise(u * 3.1 + 9, v * 0.7, seed + 14) * 0.38,
          clump = noise(x * 0.27, y * 0.27, seed + 15),
          q = (j * W + i) * 4,
          deep = step(-1.5, 8, f + (clump - 0.5) * 6);
        o[q] = o[q + 1] = o[q + 2] = 255 * (0.86 - 0.42 * deep);
        o[q + 3] =
          255 *
          step(-2.4, 3.5, f + (clump - 0.5) * 7) *
          (0.2 + 0.74 * step(0.56 + 0.3 * deep, 0.32 + 0.24 * deep, blade));
        continue;
      }
      if (f < -0.3) continue;
      const bead = core ? 1 : clamp(f / 2.4, 0, 1);
      hm[(j + 4) * (W + 8) + i + 4] =
        0.95 * (1 - (1 - bead) ** 2) +
        1.2 * noise(x * 0.14, y * 0.14, seed + 17) +
        0.22 * noise(x * 0.36, y * 0.36, seed + 18);
      if (core && f < 0.9) continue;
      const deep = step(0.4, run ? 9 : 6, f + (noise(x * 0.24, y * 0.24, seed + 9) - 0.5) * 3),
        clot = core ? 0 : step(0.1, 0.7, f) * (1 - step(0.9, 2.4, f)),
        v = 1 - 0.42 * deep - 0.3 * clot,
        q = (j * W + i) * 4;
      o[q] = o[q + 1] = o[q + 2] = 255 * v;
      o[q + 3] = core
        ? 255 * step(0.9, 5, f)
        : 255 *
          step(-0.3, 0.35, f) *
          (run ? 0.66 + 0.33 * Math.max(step(0.6, 5, f), clot * 0.7) : 0.87 + 0.12 * Math.max(deep, clot));
    }
  c.putImageData(im, 0, 0);
  a.drawImage(pix, -size / 2, -size / 2, size, size);
  return soak ? null : hm;
}

// the same long dry, twelve of them, turned and sized as they are laid on the ground (world/map.js): near black where it
// lay deep, a dull brown where it was thin, a dark line left round it as it dried inward, and worn: feet and tyres have
// taken it off the high stones of the road, in patches, and it has cracked where it was thickest
// (always the same twelve: painted for the first street, and kept for every one after it)
let dried = null;
export function dryBlood() {
  return (dried ??= Array.from({ length: 12 }, (_, k) => {
    const N = 228,
      cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.translate(N / 2, N / 2);
    c.scale(3, 3);
    bloodPicture(c, 76, 3, 40 + k, k % 6 < 4);
    const im = c.getImageData(0, 0, N, N),
      d = im.data,
      s = 90 + k * 7;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const o = (j * N + i) * 4;
        if (!d[o + 3]) continue;
        const deep = clamp((255 - d[o]) / 130, 0, 1), // (the greys: dark where it's deep and along its edge)
          x = i / 3,
          y = j / 3,
          worn = step(0.42, 0.7, noise(x * 0.11, y * 0.11, s) * 0.6 + noise(x * 0.42, y * 0.42, s + 1) * 0.4),
          grit = noise(x * 1.5, y * 1.5, s + 2),
          crack = deep * step(0.045, 0, Math.abs(noise(x * 0.34, y * 0.34, s + 3) - 0.5));
        d[o] = 84 - 50 * deep + 10 * grit;
        d[o + 1] = 44 - 28 * deep + 7 * grit;
        d[o + 2] = 32 - 19 * deep + 6 * grit;
        d[o + 3] *=
          (0.5 + 0.5 * deep) *
          (1 - worn * (0.5 + 0.4 * (1 - deep))) *
          (1 - 0.7 * step(0.55, 0.9, grit) * (1 - 0.6 * deep)) *
          (1 - 0.6 * crack);
      }
    c.putImageData(im, 0, 0);
    return cv;
  }));
}

// a line of points, laid on in passes: n of them, each from somewhere near the start to somewhere further on, wander
// off the middle, and thin, so it comes on and goes off as rubber and blood do
export function smear(a, pts, r, passes) {
  a.save();
  a.lineCap = 'round';
  a.lineJoin = 'round';
  for (const [n, from, to, wide, off, col] of passes)
    for (let p = 0; p < n; p++) {
      const N = pts.length - 1,
        i0 = Math.floor(N * r(...from)),
        i1 = Math.max(i0 + 2, Math.floor(N * r(...to))),
        o = r(-off, off);
      a.strokeStyle = col(r);
      a.lineWidth = r(...wide);
      a.beginPath();
      for (let k = i0; k <= Math.min(N, i1); k++) {
        const u = pts[Math.max(0, k - 1)],
          v = pts[Math.min(N, k + 1)],
          t = Math.atan2(v[1] - u[1], v[0] - u[0]),
          q = o + (noise(k * 0.3, p, 3) - 0.5) * 0.9;
        a[k === i0 ? 'moveTo' : 'lineTo'](pts[k][0] - Math.sin(t) * q, pts[k][1] + Math.cos(t) * q);
      }
      a.stroke();
    }
  a.restore();
}
// skids and swerves: both wheels on the side you see, the tread's ribs in them, pressed hardest in the middle of it
export function paintSkid(a, x, y, g, bend, n, al) {
  const r = dice(x, y);
  for (const off of [-9, 9]) {
    const pts = [];
    let px = x - Math.sin(g) * off,
      py = y + Math.cos(g) * off,
      gg = g;
    for (let k = 0; k <= n * 2; k++) {
      pts.push([px, py]);
      gg += bend / 2;
      px += Math.cos(gg) * 4;
      py += Math.sin(gg) * 4;
    }
    rubber(a, pts, r, 1, al);
  }
}
function rubber(a, pts, r, w, al) {
  smear(a, pts, r, [
    [7, [0, 0.45], [0.5, 1], [3 * w, 5 * w], 0.6 * w, q => `rgba(12,12,14,${q(0.12, 0.3) * al})`],
    [9, [0, 0.4], [0.35, 1], [0.6, 1.3], 2.2 * w, q => `rgba(8,8,10,${q(0.3, 0.7) * al})`],
  ]);
}
// one tyre's mark along a curve you give: at(t), t from 0 to 1, is a point on it, len about how long it is. w: 1 for a
// car's tyre (every mark on the road is laid on this way: drawn as one flat line it was a dark bar with cut ends)
export function paintTyre(a, at, len, w, al) {
  const n = Math.max(4, Math.ceil(len / 4)),
    pts = Array.from({ length: n + 1 }, (_, k) => at(k / n));
  rubber(a, pts, dice(pts[0][0], pts[0][1]), w, al);
}
export const curve = (x0, y0, x1, y1, x2, y2) => t => {
  const u = 1 - t;
  return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2];
};
// dragged: heavy where the body started, thinning out, streaked by fingers and clothes
export function paintDrag(a, pts, w) {
  const r = dice(pts[0][0], pts[0][1]);
  smear(a, pts, r, [
    [10, [0, 0.12], [0.06, 0.4], [w * 0.35, w * 0.8], w * 0.22, q => `rgba(62,10,8,${q(0.05, 0.12)})`],
    [9, [0, 0.16], [0.3, 1], [w * 0.2, w * 0.6], w * 0.32, q => `rgba(62,10,8,${q(0.05, 0.11)})`],
    [12, [0, 0.4], [0.35, 1], [0.4, 1.3], w * 0.46, q => `rgba(40,6,6,${q(0.12, 0.32)})`],
  ]);
}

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

// Standing water. w, h: its half width and height; sc: pixels to a unit. put(water, deep, damp) gives a pixel's colour
// (0 to 255, and alpha), from how much of it is water, how far in from the edge it is, and how damp the ground is round it
function water(w, h, sc, seed, put) {
  const W = Math.ceil(w * 4 * sc),
    H = Math.ceil(h * 4 * sc),
    r = dice(seed, 7),
    // a dip in the road: a few slow waves round it, and here and there a smaller one it has run into
    wave = [2, 3, 4, 5].map(f => [f, r(0, TAU), r(0.05, 0.3) / f]),
    more = Array.from({ length: 2 }, () => [r(0, TAU), r(0.6, 1.05), r(0.25, 0.5)]);
  pix = pix || document.createElement('canvas');
  pix.width = W;
  pix.height = H;
  const c = pix.getContext('2d'),
    im = c.createImageData(W, H),
    d = im.data;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W - 0.5) * 4,
        y = ((j + 0.5) / H - 0.5) * 4, // (1: its edge, about)
        g = Math.atan2(y, x);
      let f = 0.8 + wave.reduce((q, [k, p, a]) => q + a * Math.sin(g * k + p), 0) - Math.hypot(x, y);
      for (const [p, dd, rr] of more) {
        const e = rr - Math.hypot(x - Math.cos(p) * dd, y - Math.sin(p) * dd),
          t = clamp(0.5 + (f - e) / 0.5, 0, 1);
        f = e + (f - e) * t + 0.125 * 4 * t * (1 - t) * 0.5; // (run together, no corner where they meet)
      }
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
      const al = damp * 0.3 * (1 - wa) + wa * (0.3 + 0.24 * deep);
      return al > 0.004 && [10 + 12 * deep * wa, 13 + 17 * deep * wa, 18 + 28 * deep * wa, al];
    }),
    x - w * 2,
    y - ht * 2,
    w * 4,
    ht * 4
  );
  h.drawImage(
    water(w, ht, 0.5, seed, (wa, deep, damp) => damp > 0.01 && [0, 110 + 130 * wa, 0, damp * 0.5 * (1 - wa) + wa]),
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
    smear(a, pts, r, [
      [7, [0, 0.45], [0.5, 1], [3, 5], 0.6, q => `rgba(12,12,14,${q(0.12, 0.3) * al})`],
      [9, [0, 0.4], [0.35, 1], [0.6, 1.3], 2.2, q => `rgba(8,8,10,${q(0.3, 0.7) * al})`],
    ]);
  }
}
// dragged: heavy where the body started, thinning out, streaked by fingers and clothes
export function paintDrag(a, pts, w) {
  const r = dice(pts[0][0], pts[0][1]);
  smear(a, pts, r, [
    [10, [0, 0.12], [0.06, 0.4], [w * 0.35, w * 0.8], w * 0.22, q => `rgba(62,10,8,${q(0.05, 0.12)})`],
    [9, [0, 0.16], [0.3, 1], [w * 0.2, w * 0.6], w * 0.32, q => `rgba(62,10,8,${q(0.05, 0.11)})`],
    [12, [0, 0.4], [0.35, 1], [0.4, 1.3], w * 0.46, q => `rgba(40,6,6,${q(0.12, 0.32)})`],
  ]);
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// tall dry weeds, where nobody has cut anything for months (src/world/weeds.js): along fences, at the feet of walls and
// in stands out on the lots. Blade by blade, not cut from a solid as the other models are: a blade is thinner than any
// grid could hold. Each blade is a strip that arches over by its own weight, drawn from both sides; some are stalks,
// with a seed head on the end
import { of } from './street.mjs';

const mulberry = a => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const STRAW = [0xc2ac74, 0xa8945f, 0x8f8152, 0xb8a06a, 0x7f7a4a],
  SHORT = [0x8c8455, 0x79764a, 0x9a8b5c, 0x6b6b42, 0xa5925f],
  BROWN = [0x9a835a, 0x85704c, 0xa98f63];
const hexc = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map(v => (v / 255) ** 1.0);
const pack = c => {
  const q = c.map((v, i) => Math.floor(Math.sqrt(Math.min(1, Math.max(0, v))) * [31, 63, 31][i] + 0.5));
  return q[0] * 2048 + q[1] * 32 + q[2];
};
// seed; n blades, their lengths, how far out their roots are, how they arch; stalks with heads, their lengths; the head's
// own length and thickness; seen dry (its colours)
const stand = (seed, { n, L, sp, arch, w, stalks = 0, SL = [0, 0], head = [3, 0.5], pal = STRAW, hp = BROWN }) => {
  const rnd = mulberry(seed),
    R = (a, b) => a + (b - a) * rnd(),
    P = [],
    N = [],
    A = [],
    idx = [];
  let nv = 0;
  const v = (p, m, c, ao) => {
    P.push(...p, 0);
    N.push(...m, ao);
    A.push(0, 96, 0.5, pack(c));
    return nv++;
  };
  // from p, going out toward a, up at el; seg pieces of it, bending over by arch in all
  const blade = (p, a, el, len, ww, bend, seg, c, foot, taper = t => (1 - t) ** 0.6, edge = 0) => {
    const s = edge
      ? [-Math.cos(a) * Math.sin(el), -Math.sin(a) * Math.sin(el), Math.cos(el)]
      : [-Math.sin(a), Math.cos(a), 0];
    let prev = null;
    for (let q = 0; q <= seg; q++) {
      const t = q / seg,
        d = [Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el)],
        // (its face, eased toward the sky: a stand of grass takes the light as one soft thing)
        m = [
          -Math.cos(a) * Math.sin(el) * 0.5 + Math.cos(a) * 0.3,
          -Math.sin(a) * Math.sin(el) * 0.5 + Math.sin(a) * 0.3,
          Math.cos(el) * 0.5 + 0.8,
        ],
        l = Math.hypot(...m),
        h = ww * taper(t),
        k = c.map(x => x * (foot + (1.08 - foot) * Math.min(1, t * 1.5))),
        ao = 0.72 + 0.28 * Math.min(1, t * 1.4),
        nn = m.map(x => x / l),
        now =
          q < seg
            ? [
                v(
                  p.map((x, i) => x - s[i] * h),
                  nn,
                  k,
                  ao
                ),
                v(
                  p.map((x, i) => x + s[i] * h),
                  nn,
                  k,
                  ao
                ),
              ]
            : [v(p, nn, k, ao)];
      if (prev) idx.push(prev[0], prev[1], now[now.length - 1], ...(now.length > 1 ? [prev[0], now[1], now[0]] : []));
      prev = now;
      if (q < seg) {
        p = p.map((x, i) => x + (d[i] * len) / seg);
        p[2] = Math.max(0.2, p[2]);
        el -= (bend / seg) * (0.6 + t);
      }
    }
    return { p, a, el };
  };
  for (let i = 0; i < n; i++) {
    const t = R(0, 6.283),
      r = sp * Math.sqrt(rnd()),
      c = hexc(pal[Math.floor(rnd() * pal.length)]).map(
        (
          f => x =>
            x * f
        )(R(0.8, 1.15))
      ),
      a = t + (rnd() + rnd() - 1) * 1.3;
    blade(
      [Math.cos(t) * r, Math.sin(t) * r * 0.85, 0],
      a,
      R(1.0, 1.5),
      R(...L),
      w * R(0.7, 1.25),
      R(...arch),
      3,
      c,
      0.62
    );
  }
  for (let i = 0; i < stalks; i++) {
    const t = R(0, 6.283),
      r = sp * 0.6 * Math.sqrt(rnd()),
      c = hexc(pal[i % pal.length]).map(
        (
          f => x =>
            x * f
        )(R(0.75, 1))
      ),
      e = blade(
        [Math.cos(t) * r, Math.sin(t) * r, 0],
        t,
        R(1.25, 1.52),
        R(...SL),
        w * 0.6,
        R(0.15, 0.5),
        3,
        c,
        0.5,
        () => 1
      ),
      k = hexc(hp[i % hp.length]).map(
        (
          f => x =>
            x * f
        )(R(0.8, 1.2))
      );
    // its head: a spindle, twice across, so it's a head from any side
    const l = head[0] * R(0.8, 1.2),
      q = [Math.cos(e.a) * Math.cos(e.el), Math.sin(e.a) * Math.cos(e.el), Math.sin(e.el)],
      p = e.p.map((x, i) => x - q[i] * 1.6);
    for (const edge of [0, 1])
      blade(p, e.a, e.el, l + 1.6, head[1], 0.5, 4, k, 0.85, t => 0.25 + Math.sin(t * 2.9) * 0.9, edge);
  }
  const zs = P.filter((_, i) => i % 4 === 2),
    xs = Math.max(...P.filter((_, i) => i % 4 < 2).map(Math.abs));
  return {
    ...of('', [-xs, -xs, 0], [xs, xs, Math.max(...zs)], 0.8),
    RAW: () => ({ P, N, A, idx, nv }),
  };
};
export const WEEDS = {
  st_weed0: stand(11, {
    n: 27,
    L: [10, 19],
    sp: 6.5,
    arch: [0.5, 1.7],
    w: 0.8,
    stalks: 6,
    SL: [17, 24],
    head: [4.2, 0.6],
  }),
  st_weed1: stand(23, {
    n: 32,
    L: [7, 14],
    sp: 8.5,
    arch: [0.7, 2.0],
    w: 0.78,
    stalks: 3,
    SL: [14, 18],
    head: [3.4, 0.55],
  }),
  st_weed2: stand(37, {
    n: 15,
    L: [6, 12],
    sp: 5,
    arch: [0.6, 1.6],
    w: 0.82,
    stalks: 9,
    SL: [15, 23],
    head: [2.6, 0.95],
    hp: [0x7c6246, 0x8a6f4e],
  }),
  st_weed3: stand(41, {
    n: 24,
    L: [12, 21],
    sp: 4.5,
    arch: [0.4, 1.3],
    w: 0.8,
    stalks: 4,
    SL: [19, 26],
    head: [4.6, 0.7],
  }),
  // (short: what's left of the grass, ankle high, out on the lots)
  st_weed4: stand(53, { n: 20, L: [4, 8], sp: 5.5, arch: [0.6, 1.9], w: 0.62, pal: SHORT }),
  st_weed5: stand(59, { n: 26, L: [3, 6.5], sp: 7.5, arch: [0.8, 2.1], w: 0.6, pal: SHORT }),
  st_weed6: stand(61, { n: 15, L: [5, 10], sp: 3.6, arch: [0.4, 1.5], w: 0.6, stalks: 2, SL: [9, 12], pal: SHORT }),
  st_weed7: stand(67, { n: 24, L: [2.5, 6], sp: 9, arch: [0.8, 2.2], w: 0.62, pal: SHORT }),
};

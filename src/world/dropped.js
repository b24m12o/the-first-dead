/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What a giant had on it, once it has let go: the Chief's axe, the Gravekeeper's spade and lantern and the stone off his
// back, Patient Zero's pole and its bag, Roadkill's sign and the wheels it wore. Each leaves the hand it was in from
// where it was held, falls and turns over as its own shape makes it, rings on the street and lies there: the same
// thing all the way. (They went out of its hands as it died, and pictures of them appeared on the road.)
// Each is a few points of its own hull held at their distances from each other, thrown about by the ground; how it's
// turned is read back off them.
import { GS } from '../core/gs.js';
import { clamp, rand } from '../core/util.js';
import { GK } from '../core/scale.js';
import { solidPt } from './nav.js';
import { held3D, drawFig3D, drawPick3D, drawTyre3D, is3D } from '../render/fig3d.js';
import { decal, dust, sparks } from '../render/effects.js';
import { R } from '../render/atlas.js';
import { firePool } from './fire.js';
import { sfx } from '../audio/sfx.js';
import { thr } from '../audio/audio.js';

// name: the corners of it that touch the ground (its own units), and the sound it makes
const THINGS = {
  axe: { p: [[-2, 0, 0.6], [24.2, 0.7, -5.2], [27, 0.3, 4.7], [21.4, -0.3, 4.7], [-2, 0, -0.6], [24, -0.7, 0]], ring: 'axeRing' }, // prettier-ignore
  spade: { p: [[-3, 3.4, 0], [-3, -3.4, 0], [28, 4, -0.8], [28, -4, -0.8], [37, 0, 0.4], [18, 0, 0.7]], ring: 'axeRing' }, // prettier-ignore
  ivpole: { p: [[-1.6, 6.4, 0], [-1.6, -3, 5.6], [-1.6, -3, -5.6], [49.6, 4, 0], [49.6, -4, 0]], ring: 'signClang' }, // prettier-ignore
  ivbag: { p: [[-1.2, -2.4, -18], [-1.2, 2.4, -18], [1.2, -2.4, -9], [1.2, 2.4, -9], [0, 0, 0]], ring: 'wet' }, // prettier-ignore
  stopsign: { p: [[-3, 0, 2.4], [-3, 2.2, -1.4], [-3, -2.2, -1.4], [42, 13, 0.4], [42, -13, 0.4], [55.5, 5, -0.4], [55.5, -5, -0.4]], ring: 'signClang' }, // prettier-ignore
  lantern: { p: [[2.2, 0, -9], [-1.2, 2, -9], [-1.2, -2, -9], [1.6, 1.4, -2], [-1.6, -1.4, -2], [0, 0, 0]], ring: 'shatter' }, // prettier-ignore
  gkstone: { p: null, ring: 'thump' },
  tyre: { p: null, ring: 'thump' },
  // what's left of a roof something went through (roofs.js)
  st_joist: { p: null, ring: 'plankDown', wood: true, mu: 1.9 },
  st_roofbit: { p: null, ring: 'plankDown', wood: true, mu: 2.1 },
};
const box = (a, b, c) => [a, -a].flatMap(x => [b, -b].flatMap(y => [c, -c].map(z => [x, y, z])));
THINGS.gkstone.p = box(12, 8.4, 2);
THINGS.st_joist.p = box(23, 1.7, 2.9);
THINGS.st_roofbit.p = box(14, 12, 2.2);
THINGS.tyre.p = Array.from({ length: 12 }, (_, i) => {
  const a = (Math.floor(i / 2) / 6) * Math.PI * 2;
  return [Math.cos(a) * 10, Math.sin(a) * 10, i % 2 ? 3.3 : -3.3];
});
// (the hill's headstones, thrown off him who was under one: actors/bury.js)
[[12, 3.4, 38], [11, 5, 64], [20, 3.4, 36], [12, 3.4, 37], [11, 11, 80], [12, 5, 65]].forEach(([w, d, h], k) => {
  THINGS['st_grave' + k] = { p: box(w, d, h / 2).map(([x, y, z]) => [x, y, z + h / 2]), ring: 'logDown', mu: 1.6 };
}); // prettier-ignore
const FALL = 420,
  STEP = 1 / 120;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = a => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
// a frame off three points: its axes, as columns
const frameOf = (a, b, c) => {
  const X = unit(sub(b, a)),
    d = sub(c, a),
    k = dot(d, X),
    Y = unit([d[0] - X[0] * k, d[1] - X[1] * k, d[2] - X[2] * k]);
  return [X, Y, cross(X, Y)];
};
// n: which thing; R: how it's turned (3×3, by rows); o: where its origin is; s: its size; v: how fast it's going;
// spin: how fast it turns (about x, y, z)
export function letGo(n, R, o, s, v = [0, 0, 0], spin = [0, 0, 0]) {
  const T = THINGS[n];
  if (!T) return null;
  const d = hull(n, T, R, o, s, v, spin);
  GS.dropped.push(d);
  if (GS.dropped.length > 110)
    GS.dropped.splice(
      GS.dropped.findIndex(q => !q.keep),
      1
    ); // (keep: one that's still wanted: actors/drip.js)
  return d;
}
export function hull(n, T, R, o, s, v = [0, 0, 0], spin = [0, 0, 0]) {
  const at = q => [0, 1, 2].map(i => o[i] + (R[i * 3] * q[0] + R[i * 3 + 1] * q[1] + R[i * 3 + 2] * q[2]) * s),
    P = T.p.map(at),
    m = [0, 1, 2].map(i => P.reduce((a, q) => a + q[i], 0) / P.length),
    Q = P.map(q => {
      const w = cross(spin, sub(q, m));
      return q.map((c, i) => c - (v[i] + w[i]) * STEP);
    }),
    L = [];
  // the three furthest apart it's read back off: not all in a line
  let far = 1;
  for (let i = 2; i < P.length; i++)
    if (Math.hypot(...sub(T.p[i], T.p[0])) > Math.hypot(...sub(T.p[far], T.p[0]))) far = i;
  let off = -1,
    most = 0;
  for (let i = 1; i < P.length; i++) {
    const w = Math.hypot(...cross(unit(sub(T.p[far], T.p[0])), sub(T.p[i], T.p[0])));
    if (w > most) (most = w), (off = i);
  }
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) L.push([i, j, Math.hypot(...sub(P[i], P[j]))]);
  const d = {
    n,
    T,
    P,
    Q,
    L,
    s,
    tri: [0, far, off],
    B: frameOf(T.p[0], T.p[far], T.p[off]),
    t: 0,
    acc: 0,
    hits: 0,
    E: {},
  };
  place(d);
  return d;
}
export function place(d) {
  const [a, b, c] = d.tri,
    F = frameOf(d.P[a], d.P[b], d.P[c]),
    r0 = d.T.p[a],
    R = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) R.push(F[0][i] * d.B[0][j] + F[1][i] * d.B[1][j] + F[2][i] * d.B[2][j]);
  d.R = R;
  d.o = [0, 1, 2].map(i => d.P[a][i] - (R[i * 3] * r0[0] + R[i * 3 + 1] * r0[1] + R[i * 3 + 2] * r0[2]) * d.s);
  d.x = d.P.reduce((q, p) => q + p[0], 0) / d.P.length;
  d.y = d.P.reduce((q, p) => q + p[1], 0) / d.P.length;
}
// (T.mu: a thing that slides, by its weight, instead of only scraping to a stop; T.stop: what holds a corner of it)
export function step(d) {
  const { P, Q, L, T } = d;
  let hit = 0,
    fast = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      q = Q[i],
      down = p[2] < 0.5;
    let k = down ? 0.8 : 0.9995; // (scraping)
    if (down && T.mu) k = Math.max(0, 1 - (T.mu * FALL * STEP * STEP) / (Math.hypot(p[0] - q[0], p[1] - q[1]) || 1));
    for (let c = 0; c < 3; c++) {
      const w = (p[c] - q[c]) * (c < 2 ? k : 0.9995);
      q[c] = p[c];
      p[c] += w;
      fast = Math.max(fast, Math.abs(w));
    }
    p[2] -= FALL * STEP * STEP;
  }
  for (let it = 0; it < 6; it++) {
    for (const [i, j, l] of L) {
      const a = P[i],
        b = P[j],
        x = b[0] - a[0],
        y = b[1] - a[1],
        z = b[2] - a[2],
        n = Math.hypot(x, y, z) || 1e-4,
        w = ((n - l) / n) * 0.5;
      a[0] += x * w;
      a[1] += y * w;
      a[2] += z * w;
      b[0] -= x * w;
      b[1] -= y * w;
      b[2] -= z * w;
    }
    for (let i = 0; i < P.length; i++)
      if (P[i][2] < 0.4) {
        const w = (Q[i][2] - P[i][2]) / STEP; // (how hard it came down)
        if (!it && w > 30) hit = Math.max(hit, w);
        P[i][2] = 0.4;
        if (!it) Q[i][2] = 0.4 - Math.max(0, w) * STEP * (w > 40 ? 0.22 : 0);
      }
  }
  if (T.stop)
    for (let i = 0; i < P.length; i++) {
      const p = P[i],
        q = Q[i];
      if (!T.stop(p[0], p[1]) || T.stop(q[0], q[1])) continue;
      const bx = T.stop(p[0], q[1]),
        by = T.stop(q[0], p[1]);
      if (bx || !by) p[0] = q[0];
      if (by || !bx) p[1] = q[1];
    }
  // a wall stops it
  const x = P.reduce((a, p) => a + p[0], 0) / P.length,
    y = P.reduce((a, p) => a + p[1], 0) / P.length;
  if (solidPt(x, y) && !solidPt(d.x, d.y))
    for (let i = 0; i < P.length; i++)
      for (const c of [0, 1]) {
        const b = c ? y - d.y : x - d.x;
        P[i][c] -= b;
        Q[i][c] = P[i][c];
      }
  d.x = x;
  d.y = y;
  return [hit, fast / STEP];
}
// an egg sac, shot or split open: the same sac, gone slack where it sat
export function sacSlack(e) {
  if (!is3D(e)) return decal(R.ab_egg, e.x, e.y, 1.35, [0.42, 0.46, 0.3, 0.85], [0, 0, 0], 120);
  e.dying = 0;
  e.keep = 1e9;
  GS.dropped.push({ sac: e, x: e.x, y: e.y });
}
export function droppedTick(dt) {
  for (const d of GS.dropped) {
    if (d.sac && !d.still) {
      d.sac.dying += dt;
      d.still = d.sac.dying > 2;
    }
    if (d.still || !d.P) continue;
    d.t += dt;
    d.acc = Math.min(d.acc + dt, 0.1);
    let fast = 99;
    while (d.acc >= STEP) {
      d.acc -= STEP;
      const [hit, w] = step(d);
      fast = w;
      if (hit > 60 && d.hits < 4 && d.t - (d.rang ?? -1) > 0.12) {
        d.rang = d.t;
        if (!d.hits || thr('dropped', 120)) sfx[THINGS[d.n].ring](d.x, d.y);
        if (!d.hits) {
          dust(d.x, d.y, 4, 50, 1, 0.7);
          if (!d.T.wood && d.n !== 'ivbag' && d.n !== 'tyre' && d.T.ring !== 'logDown' && d.n !== 'gkstone')
            sparks(d.x, d.y, [1, 0.85, 0.5], 5, 140);
          if (d.n === 'lantern' && d.lit && GS.state === 'play') firePool(d.x, d.y, 24, 6); // (its oil burns out)
        }
        d.hits++;
      }
    }
    place(d);
    if ((d.t > 0.8 && fast < 5) || d.t > 6) d.still = true;
  }
}
export function drawDropped(d) {
  if (d.in) return; // (through the one who threw it, and drawn with him: actors/drip.js)
  if (d.sac) return drawFig3D(d.sac);
  if (d.tyre) return drawTyre3D(d.tyre); // (bowled at you, and rattled flat: projectiles.js)
  drawPick3D(d.E, d.n, d.R, d.o[0], d.o[1], d.o[2], d.s, d.s, 1, 99);
}
// all a giant has on it, as it dies: from where each was the last time it was seen
export function dropAll(e) {
  const H = held3D(e);
  if (!H) return false;
  const a = e.a || 0;
  for (const { n, R, o, s, v } of H) {
    const out = n === 'gkstone' || n === 'tyre' ? 55 : 26,
      b = n === 'gkstone' ? a + Math.PI + rand(-0.5, 0.5) : n === 'tyre' ? rand(0, 6.28) : a + rand(-1.3, 1.3),
      d = letGo(
        n,
        R,
        o,
        s,
        [
          clamp(v[0], -60, 60) + Math.cos(b) * out,
          clamp(v[1], -60, 60) + Math.sin(b) * out,
          clamp(v[2], -80, 90) + rand(10, 40),
        ],
        [rand(-2, 2), rand(-2, 2), rand(-1.5, 1.5)]
      );
    if (d && n === 'lantern') d.lit = e.st !== 'buried'; // (gone out under the stone: bury.js)
  }
  return H.length > 0;
}
// the sign, from how it stood stuck in the road: it goes over and lies there
export function signFalls(sa) {
  const s = held3D.sign(sa);
  if (!s) return false;
  letGo(
    'stopsign',
    s.R,
    s.o,
    s.s,
    [Math.cos(sa.a) * 26 * GK, Math.sin(sa.a) * 26 * GK, 0],
    [-Math.sin(sa.a) * 1.2, Math.cos(sa.a) * 1.2, rand(-0.6, 0.6)]
  );
  return true;
}

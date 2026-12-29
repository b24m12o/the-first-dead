/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What comes off a body: the very arm, leg or head it had, not a picture of one. The figure as it was last drawn is kept
// (fig3d.js rowCopy), all but the limb is drawn to nothing at the joint it tore from, and from there the limb goes as
// one stiff thing: thrown, turning over, bouncing, and lying still along the ground. It stays there like the bodies do,
// painted into the street in the end (remains.js).
import { GS } from '../core/gs.js';
import { TAU, clamp, rand, randi } from '../core/util.js';
import { gib, part } from './effects.js';
import { fig3dOn, rowCopy } from './fig3d.js';
import { quad } from './sprites.js';
import { topAt } from '../actors/climb.js';
import { R } from './atlas.js';

// of the fourteen bones: what goes with each (0 its hips, 1 its back, 2 its chest, 3 its head, then arms and legs)
const PART = {
    head: [3],
    arm0: [6, 7],
    arm1: [4, 5],
    leg0: [11, 12, 13],
    leg1: [8, 9, 10],
    hips: [0],
    chest: [1, 2],
    shield: [7], // (strapped to that forearm: only it goes, not the arm)
  },
  // what each bone hangs from, of the fourteen and of the twenty-two
  UP14 = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12],
  UP22 = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
const OF22 = [0, 1, 2, 2, 3, 3, 2, 4, 5, 5, 2, 6, 7, 7, 8, 9, 10, 10, 11, 12, 13, 13]; // (the skeleton of 22, bone by bone)
const MOST = 60;
const mul = (M, v) => [
  M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
  M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
  M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
];
// facing yaw, pointing up by pitch
const frameOf = (yaw, pitch) => {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    C = Math.cos(pitch),
    S = Math.sin(pitch);
  return [c * C, -s, -c * S, s * C, c, -s * S, S, 0, C];
};
// turned about its own length
const about = a => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const flip = M => [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];
const by = (A, B) => {
  const R = new Array(9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return R;
};
const lift = (rest, d) => [rest[0], rest[1], rest[2] + d];
// the riot shield in its own model: its middle, and its corners (tools/mesh/humanoid.mjs, KIT.shield)
function slab(rest, end) {
  const d = [end[0] - rest[0], -(end[1] - rest[1]), end[2] - rest[2]],
    l = Math.hypot(...d);
  for (let i = 0; i < 3; i++) d[i] /= l;
  const w = [0, d[2], -d[1]], // (across it: d × x)
    wl = Math.hypot(w[1], w[2]) || 1,
    at = (b, a) => {
      const q = [0, 1, 2].map(i => d[i] * (a - 1) + (w[i] / wl) * (b + 4.5) + (i ? 0 : 4 - b * b * 0.014));
      return [rest[0] + q[0], rest[1] - q[1], rest[2] + q[2]];
    };
  return [at(0, 0), at(-9.6, -16), at(9.6, -16), at(-9.6, 16), at(9.6, 16)];
}
// a part of e, off it and thrown the way of dx, dy: true once it's away; false if e wasn't on the screen, or isn't in
// 3D. which: one of PART; or 'lump', a torn scrap of it, raw all over
export function sever(e, which, col, sp = 260, dx = 0, dy = 0) {
  const lump = which === 'lump',
    shield = which === 'shield';
  if (GS.GIBN + GS.pieces.length > (lump ? MOST : MOST * 2)) return false;
  const K = rowCopy(e);
  if (!K) return false;
  const nb = K.rest.length,
    own = PART[which],
    up = nb === 22 ? UP22 : UP14,
    S = [];
  if (lump) S.push(randi(0, nb - 1));
  else for (let b = 0; b < nb; b++) if (own.includes(nb === 22 ? OF22[b] : b)) S.push(b);
  if (!S.length) return false;
  const D = K.row,
    at = (b, p) => {
      const o = b * 12;
      return [
        D[o] * p[0] + D[o + 1] * p[1] + D[o + 2] * p[2] + D[o + 3],
        D[o + 4] * p[0] + D[o + 5] * p[1] + D[o + 6] * p[2] + D[o + 7],
        D[o + 8] * p[0] + D[o + 9] * p[1] + D[o + 10] * p[2] + D[o + 11],
      ];
    },
    gone = b => Math.hypot(D[b * 12], D[b * 12 + 4], D[b * 12 + 8]) < 0.05;
  if (gone(S[0])) return false; // (it had gone already)
  let pts,
    root = at(S[0], K.rest[S[0]]);
  if (shield) pts = slab(K.rest[S[0]], K.rest[S[0] + 1] || K.ends[S[0]]).map(p => at(S[0], p));
  else {
    const last = S[S.length - 1],
      // the far end of it: a skull's length past the neck, the neck for a chest
      tip =
        which === 'head' || which === 'hips' || lump
          ? at(S[0], lift(K.rest[S[0]], 6))
          : which === 'chest'
            ? at(S[0], K.rest[nb === 22 ? 4 : 3])
            : K.ends && K.ends[last]
              ? at(last, K.ends[last])
              : at(last, K.rest[last]);
    pts = [
      root,
      ...S.slice(1)
        .filter(b => which !== 'chest' || b < 4)
        .map(b => at(b, K.rest[b])),
      tip,
    ];
  }
  const tip = pts[pts.length - 1];
  if (!Number.isFinite(root[0] + tip[0] + tip[2])) return false;
  // the shield's own axes: up it, and out of its face, which has to end up flat on the ground whichever way it was held
  const hi = shield && [0, 1, 2].map(i => pts[3][i] - pts[1][i]),
    wd = shield && [0, 1, 2].map(i => pts[2][i] - pts[1][i]);
  const mid = shield ? pts[0] : [0, 1, 2].map(i => (root[i] + tip[i]) / 2),
    ax = hi || [0, 1, 2].map(i => tip[i] - root[i]),
    l = Math.hypot(...ax) || 1,
    yaw = Math.atan2(ax[1], ax[0]),
    pitch = Math.asin(clamp(ax[2] / l, -1, 1)),
    F = frameOf(yaw, pitch),
    roll = shield
      ? Math.atan2(wd[0] * F[2] + wd[1] * F[5] + wd[2] * F[8], wd[0] * F[1] + wd[1] * F[4] + wd[2] * F[7])
      : 0;
  // all of it but this, to nothing at the joint it hung from it by, or at the one this tore from
  let mask = 0;
  const J = [];
  for (let b = 0; b < nb; b++) {
    let a = b,
      c = b; // (c: the first of them gone, on the way down from what stays)
    while (a >= 0 && !S.includes(a)) (c = a), (a = up[a] ?? -1);
    J[b] = a >= 0 && a !== b ? at(a, K.rest[c]) : root;
  }
  for (let b = 0; b < nb; b++) {
    const o = b * 12;
    if (S.includes(b)) {
      if (lump) {
        // a scrap of it: its own flesh, squashed small
        const q = [rand(0.35, 0.6), rand(0.4, 0.75), rand(0.3, 0.55)];
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) D[o + i * 4 + j] *= q[i];
          D[o + i * 4 + 3] = mid[i] + (D[o + i * 4 + 3] - mid[i]) * q[i];
        }
        mask = 2 ** nb - 1; // (raw all over)
      }
      for (let i = 0; i < 3; i++) D[o + i * 4 + 3] -= mid[i];
    } else {
      if (!lump) mask |= 1 << b;
      D.fill(0, o, o + 12);
      for (let i = 0; i < 3; i++) D[o + i * 4 + 3] = (lump ? 0 : J[b][i] - mid[i]) || 0;
    }
  }
  if (shield) mask = 0;
  const a = rand(0, TAU),
    s = rand(0.35, 1) * sp;
  part({
    k: 9,
    pc: {
      piece: true,
      gone: true, // (nothing of a figure's own ways: fig3d.js rowOf)
      gm: K.gm,
      _kits: shield
        ? ['shield']
        : which === 'head' && K.kits
          ? K.kits.filter(k => k !== 'plates' && k !== 'shield')
          : null,
      only: shield, // (not the body: fig3d.js figFlush)
      row: D,
      nb,
      mask,
      back: flip(by(F, about(roll))),
      pts: pts.map(p => p.map((v, i) => (v - mid[i]) * (lump ? 0.5 : 1))),
      thick: shield ? 0.5 : lump ? 0.6 : which === 'chest' || which === 'hips' ? 3 : which === 'head' ? 1.6 : 0.9,
      wide: shield ? 9 : lump ? 2.4 : which === 'chest' ? 7 : which === 'hips' ? 5 : 4.2,
      x: mid[0],
      y: mid[1],
      z: mid[2],
      yaw,
      pitch,
      roll,
      // turning end over end; a shield only tips over, the way it was knocked
      vp: shield
        ? Math.cos(e.a) * dx + Math.sin(e.a) * dy > 0
          ? -3
          : 3
        : rand(5, 12) * (Math.random() < 0.5 ? -1 : 1),
    },
    x: mid[0],
    y: mid[1],
    z: Math.max(0, mid[2] - 2),
    vz: shield ? 25 : rand(60, 150),
    vx: Math.cos(a) * s * 0.5 + dx * sp * 0.6,
    vy: Math.sin(a) * s * 0.5 + dy * sp * 0.6,
    life: 30,
    max: 30,
    size: 1,
    rot: 0,
    vr: shield ? rand(-1.5, 1.5) : rand(-5, 5),
    drag: 1.2,
    c: col,
  });
  return true;
}
// off comes a part of e, or, with no 3D to draw it in, a picture of one (reg, at x, y, in the colours tc)
export function comesOff(e, which, x, y, reg, tc, col, sp, dx, dy, sz = 1) {
  if (!fig3dOn()) gib(x, y, reg, tc, col, sp, dx, dy, sz);
  else sever(e, which, col, sp, dx, dy);
}
// how it lies now, for this frame (fig3d.js poseFig0)
export function posePiece(p, D, o, NB) {
  // (one that has come to rest is worked out once, and copied after that: a street full of them was worked out anew,
  // every bone, every frame)
  const w = (p.was ??= { lay: new Float32Array(p.nb * 12) });
  if (
    w.x !== p.x ||
    w.y !== p.y ||
    w.z !== p.z ||
    w.yaw !== p.yaw ||
    w.pitch !== p.pitch ||
    w.roll !== p.roll ||
    w.floor !== p.floor
  ) {
    const M = by(by(frameOf(p.yaw, p.pitch), about(p.roll)), p.back),
      R = p.row,
      L = w.lay;
    let low = 1e9;
    for (const q of p.pts) low = Math.min(low, mul(M, q)[2]);
    const z = Math.max(p.z, (p.floor || 0) + p.thick - low); // (never into the street)
    for (let b = 0; b < p.nb; b++) {
      const k = b * 12;
      for (let j = 0; j < 4; j++) {
        const v = mul(M, [R[k + j], R[k + 4 + j], R[k + 8 + j]]);
        L[k + j] = v[0] + (j === 3 ? p.x : 0);
        L[k + 4 + j] = v[1] + (j === 3 ? p.y : 0);
        L[k + 8 + j] = v[2] + (j === 3 ? z : 0);
      }
    }
    w.x = p.x;
    w.y = p.y;
    w.z = p.z;
    w.yaw = p.yaw;
    w.pitch = p.pitch;
    w.roll = p.roll;
    w.floor = p.floor;
  }
  D.set(p.row, o);
  D.set(w.lay, o);
  const q = o + NB * 12;
  D[q] = p.x;
  D[q + 1] = p.y;
  D[q + 2] = p.al ?? 1;
  D[q + 3] = Math.min(0, D[q + 3]); // (the flare of the hit isn't its own)
  D[q + 24] = p.mask;
}
// q, a thing in the air or bouncing (world/tick.js moves it): its turning over, and its coming to rest
export function pieceTick(q, dt) {
  const p = q.pc,
    h = topAt(q.x, q.y) || 0;
  p.floor = q.floor = h > 0 && q.z > h - 14 ? h : 0; // (off one of them on a roof: that's what it lands on)
  p.x = q.x;
  p.y = q.y;
  p.z = q.z + 2;
  p.yaw += (q.vr || 0) * dt;
  const flat = Math.round(p.pitch / Math.PI) * Math.PI,
    even = p.only ? Math.round(p.roll / Math.PI) * Math.PI : p.roll; // (a shield lies on its face or its back)
  if (q.z > q.floor + 1.5 || q.vz > 25) p.pitch += p.vp * dt;
  else {
    // down: it falls over on its side, and rolls out
    p.vp *= Math.exp(-9 * dt);
    p.pitch += (flat - p.pitch) * (1 - Math.exp(-14 * dt)) + p.vp * dt;
    p.roll += (even - p.roll) * (1 - Math.exp(-14 * dt));
    q.vr *= Math.exp(-6 * dt);
    q.vx *= Math.exp(-3 * dt);
    q.vy *= Math.exp(-3 * dt);
  }
  if (q.life < 1)
    p.al = q.life; // (the river has it: river.js)
  else if (
    q.z < q.floor + 0.5 &&
    Math.abs(q.vz) < 20 &&
    Math.hypot(q.vx, q.vy) < 3 &&
    Math.abs(flat - p.pitch) + Math.abs(even - p.roll) < 0.04
  ) {
    q.life = 0;
    p.rest = GS.time;
    p.z = q.floor;
    GS.pieces.push(p);
    if (GS.pieces.length > MOST) GS.pieces.shift();
  }
}
export const aloft = p => p.z > 34; // up over the houses' roofs, or lying on one
// the soft shadow under it, fainter the higher it is
export function pieceAO(p) {
  if (aloft(p)) return;
  const z = Math.max(0, p.z || 0);
  quad(
    R.blob,
    p.x + z * 0.12,
    p.y + 1 + z * 0.1,
    p.yaw,
    (p.wide * 1.35 * (1 + z * 0.015)) / 15,
    (p.wide * (1 + z * 0.015)) / 15,
    0,
    0,
    0,
    (0.4 / (1 + z * 0.06)) * (p.al ?? 1),
    0,
    0,
    0,
    0
  );
}

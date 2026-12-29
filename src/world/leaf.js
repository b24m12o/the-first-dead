/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The leaves of the doors (game/doors.js): one, or two for a wide doorway, each hung on its jamb. It's thrown open and
// swings past and back, jumps in its frame under their fists, and leans further the less there is left of it; broken,
// it comes off its hinges and goes down flat, away from whoever broke it, and lies there to be walked over: the same
// door all the way. (It was a strip of paint that went out like a light.) The holes your rounds leave in it are its own:
// drawn on its two faces (fig3d.js: shots), they swing, lean and go down with it.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { TILE, isWall } from './map.js';
import { solidPt } from './nav.js';
import { hull, place, step } from './dropped.js';
import { drawPick3D } from '../render/fig3d.js';
import { doorSet } from '../render/masonry.js';
import { boardShake } from '../game/boards.js';
import { dust, shake } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';

const FRAME = 1 / 120,
  TALL = 52.6,
  AJAR = 0.88; // how much of a quarter turn it opens
const slab = w => ({
  p: [1, 1 + w].flatMap(x => [-1.3, 1.3].flatMap(y => [0.2, TALL].map(z => [x, y, z]))),
  mu: 0.7,
  stop: (x, y) => solidPt(x, y) || isWall(Math.floor(x / TILE), Math.floor(y / TILE)),
});
const LEAF = slab(38),
  BROAD = slab(58);
// how it's painted: each door its own
const paintOf = b => (((b.x / TILE) | 0) * 7 + ((b.y / TILE) | 0) * 13) % 5;
// which way it goes when it goes: 1 in, -1 out into the street. Away from the most of them; a blast, away from that; shot
// down (from.k: how hard, a blast's 1), away from them if they're at it, or else from you
function giveWay(b, from) {
  const away = from && ((from.x - b.x) * b.nx + (from.y - b.y) * b.ny >= 0 ? 1 : -1);
  if (from && !(from.k < 1)) return away;
  let n = 0;
  for (const e of GS.enemies)
    if (!e.dead && d2(e.x, e.y, b.x, b.y) < 60 ** 2 && (!from || GS.time - (e.boardT ?? -9) < 0.5))
      n += (e.x - b.x) * b.nx + (e.y - b.y) * b.ny > 0 ? 1 : -1;
  if (from && !n) return away;
  return n < 0 || (!n && b.chained) ? -1 : 1; // (chained shut on a roomful of them: out it comes)
}
// where each leaf hangs, and how it's turned: [hinge x, y, angle]
function hung(b) {
  const [sx, sy] = doorSet(b),
    hz = b.side === 0 || b.side === 2,
    half = (b.w * TILE) / 2,
    n = b.w > 1 ? 2 : 1,
    inA = Math.atan2(-b.ny, -b.nx),
    jolt = (boardShake(b, 1) * 0.05) / n,
    lean = 0.07 * (1 - b.hp / b.max);
  return Array.from({ length: n }, (_, k) => {
    const s = n === 1 || !k ? -1 : 1,
      base = hz ? (s < 0 ? 0 : Math.PI) : (-s * Math.PI) / 2,
      to = angDiff(base, inA);
    return [
      b.x + (hz ? s * half : 0) + sx,
      b.y + (hz ? 0 : s * half) + sy,
      base + to * AJAR * (b.ajar || 0) + Math.sign(to) * (jolt + lean),
    ];
  });
}
const turned = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const nameOf = b => 'st_door' + (b.w > 2 ? 5 : paintOf(b));
// where a round going from (x0, y0) to (x1, y1) meets a leaf, shut or open: how far along its way (t, 0..1), which leaf (k),
// how far along that (u) and on which face (side). Null if it doesn't
export function leafMet(b, x0, y0, x1, y1) {
  const reach = (b.w * TILE) / 2 + 44; // (a leaf open, with its tile's half)
  if (Math.abs(x0 - b.x) > reach || Math.abs(y0 - b.y) > reach) return null;
  const w = b.w > 2 ? 58 : 38;
  let met = null;
  hung(b).forEach(([hx, hy, a], k) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      v0 = (y0 - hy) * c - (x0 - hx) * s,
      v1 = (y1 - hy) * c - (x1 - hx) * s;
    if (v0 > 0 === v1 > 0) return;
    const t = v0 / (v0 - v1),
      u = (x0 + (x1 - x0) * t - hx) * c + (y0 + (y1 - y0) * t - hy) * s;
    if (u > 1 && u < 1 + w && (!met || t < met.t)) met = { t, k, u, w, c, side: v0 > 0 ? 1 : -1 };
  });
  return met;
}
// a hole in leaf k of it, u along and h up, size r, gone in at that side
const HOLES = 40; // (as many as the shader is told of: fig3d.js)
export function leafHole(b, { k, u, w, side }, h, r) {
  const L = ((b.holes ??= [])[k] ??= []);
  if (L.length < HOLES) L.push([clamp(u, 2.2, w - 0.2), h, r, side * rand(1, 2)]);
}
// off its hinges. from: what by, if not by hand, and how hard. Already down when you got here (settle): lying where it came to rest
export function leafDown(b, from = null, settle = false) {
  if (b.steel || b.fell) return;
  const way = giveWay(b, from),
    hard = from ? (from.k ?? 1) : 0;
  b.fell = hung(b).map(([x, y, a], k) => {
    const nx = -Math.sin(a),
      ny = Math.cos(a),
      s = nx * -b.nx * way + ny * -b.ny * way < 0 ? -1 : 1, // (its own face, whichever way that's turned by now)
      d = hull(nameOf(b), b.w > 2 ? BROAD : LEAF, turned(a), [x, y, 0.4], 1),
      v = 200 * GK * hard;
    if (b.leaves && b.leaves[k]) d.E = b.leaves[k]; // (the same one, its worn paint and all)
    d.E.holes = b.holes && b.holes[k];
    d.P.forEach((p, i) => {
      const go = v + 24 + 16 * hard + (p[2] / TALL) * (120 + 30 * hard) + (d.T.p[i][0] > 20 === !k ? 26 : 0); // (one side lets go before the other)
      d.Q[i][0] = p[0] - nx * s * go * FRAME;
      d.Q[i][1] = p[1] - ny * s * go * FRAME;
      d.Q[i][2] = p[2] - 70 * GK * hard * FRAME;
    });
    if (settle) {
      for (let i = 0; i < 360; i++) step(d);
      place(d);
      d.still = true;
    }
    return d;
  });
}
function falls(d, dt) {
  d.acc = Math.min(d.acc + dt, 0.05);
  let fast = 0;
  while (d.acc >= FRAME) {
    d.acc -= FRAME;
    const [w, f] = step(d);
    fast = f;
    if (w > 60 && GS.time - (d.fell || -9) > 0.2) {
      d.fell = GS.time;
      sfx.doorFlat(d.x, d.y, Math.min(1, w / 220));
      for (const p of d.P) dust(p[0], p[1], 1, 30, 0.9, 0.5);
      if (GS.P && d2(d.x, d.y, GS.P.x, GS.P.y) < 200 ** 2) shake(0.06);
    }
  }
  place(d);
  d.t += dt;
  d.slow = fast < 6 ? (d.slow || 0) + dt : 0;
  if (d.slow > 0.25 || d.t > 5) d.still = true;
}
export function leavesTick(dt) {
  for (const b of GS.doors) {
    if (b.steel) continue;
    if (b.broken) {
      if (!b.fell) leafDown(b, null, true);
      for (const d of b.fell) if (!d.still) falls(d, dt);
      continue;
    }
    // thrown open, it goes past where it's held and comes back; let go, it swings to and stops dead in its frame
    const to = b.open || 0;
    if (b.ajar === undefined) b.ajar = to;
    if (b.ajar === to && !b.ajarV) continue;
    const t = Math.min(dt, 0.033);
    b.ajarV = (b.ajarV || 0) + ((to - b.ajar) * 420 - (b.ajarV || 0) * 21) * t;
    b.ajar += b.ajarV * t;
    if (b.ajar < 0) (b.ajar = 0), (b.ajarV *= -0.25);
    if (Math.abs(b.ajar - to) < 0.002 && Math.abs(b.ajarV) < 0.05) (b.ajar = to), (b.ajarV = 0);
  }
}
export function drawLeaves(b) {
  const P = GS.P,
    behind =
      !GS.SHMODE && P && Math.abs(P.x - b.x) < (b.w * TILE) / 2 + 26 && P.y < b.y + 4 && P.y > b.y - 58 && !b.broken;
  if (!GS.SHMODE) b.thin = lerp(b.thin ?? 1, behind ? 0.45 : 1, GS.fadeK || 0.15); // you, behind it: seen through, as through a wall
  hung(b).forEach(([x, y, a], k) => {
    const E = ((b.leaves ??= [])[k] ??= { still: true });
    E.holes = b.holes && b.holes[k];
    drawPick3D(E, nameOf(b), turned(a), x, y, 0, 1, 1, b.thin ?? 1, 99);
  });
}
export function drawFell(d) {
  d.E.still = true;
  drawPick3D(d.E, d.n, d.R, d.o[0], d.o[1], d.o[2], 1, 1, 1, 99);
}
// how far down the picture it goes: standing or falling, where its foot is; flat, under whoever walks over it
export const fellKey = d => (d.still ? d.P.reduce((m, p) => Math.min(m, p[1]), 1e9) - 6 : d.y - 2);

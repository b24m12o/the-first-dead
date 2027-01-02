/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Up into the helicopter by its side door: where someone's hips, hands and feet are at each moment, on the helicopter
// itself (u toward its nose from the mast, v out of its right-hand side, w up off its wheels). As people get into one:
// both hands on the door's frame, the left foot up on the step, ducking in under the roof with the right foot onto the
// floor, a few steps in stooped, round, and down on the bench; or, in last, down in the doorway with your boots on the
// step. game/evac-ride.js moves them by it, fig3d.js poses them by it (as by the truck's ladder: ladder.js)
import { GS } from '../core/gs.js';
import { angDiff, clamp, lerp } from '../core/util.js';
import { heliAt, heliTurn } from './heli.js';

const H = Math.PI / 2,
  ANK = 2.4, // (an ankle, over what the foot's on)
  STEP = 9.3 + ANK,
  FLOOR = 14 + ANK,
  POST_AT = [23.4, 26.6, 40], // the door's front post, and the edge over it
  OVER = [3, 27.6, 51],
  BENCH = { hip: -16.5, foot: -6.5, w: 28.6 };
export const DOOR = { u: 8, v: 46, in: 1.25 }; // the foot of it; and how soon after one the next can start up
// the bench's places, across the cabin: the last one in has the one by the door
export const PLACES = [15, 4.5, -6, -16.5];
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// a smooth line through moments [t, value, value...], none of them overshot
function through(K, t, j) {
  const n = K.length - 1;
  let i = 0;
  while (i < n - 1 && K[i + 1][0] < t) i++;
  const slope = k => {
      if (k === 0 || k === n) return 0;
      const d0 = (K[k][j] - K[k - 1][j]) / (K[k][0] - K[k - 1][0]),
        d1 = (K[k + 1][j] - K[k][j]) / (K[k + 1][0] - K[k][0]);
      return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
    },
    a = K[i],
    b = K[i + 1],
    h = b[0] - a[0],
    x = clamp((t - a[0]) / h, 0, 1),
    x2 = x * x,
    x3 = x2 * x;
  return a[j] * (2 * x3 - 3 * x2 + 1) + slope(i) * h * (x3 - 2 * x2 + x) + b[j] * (3 * x2 - 2 * x3) + slope(i + 1) * h * (x3 - x2); // prettier-ignore
}
// a foot on its way from one hold to the next: [leaves, there, [u, v, w], how high it's lifted over the two, which way
// it points]; up first and then in, where the next is higher
function moved(E, t) {
  let k = 0;
  while (k < E.length - 1 && E[k + 1][0] <= t) k++;
  const [a, b, to, up = 2, ya = 0] = E[k];
  if (!k || t >= b) return { at: to, go: 0, ya };
  const [, , from, , yb = 0] = E[k - 1],
    x = (t - a) / (b - a),
    rise = to[2] > from[2] + 1,
    i = ease(rise ? 0.2 : 0, rise ? 1 : 0.9, x);
  return {
    at: [
      lerp(from[0], to[0], i),
      lerp(from[1], to[1], i),
      lerp(from[2], to[2], ease(rise ? 0 : 0.25, rise ? 0.7 : 1, x)) + up * Math.sin(Math.PI * x),
    ],
    go: x,
    ya: yb + angDiff(yb, ya) * i,
  };
}
// someone's way in, worked out as they start up. from: where they are, on the helicopter { hip: [u, v], a, feet: left and
// right, each [u, v, w] }; v: their place on the bench (none: yours, the doorway)
export function boarding(from, v) {
  const [u0, v0] = from.hip,
    hips = [
      [0, u0, v0, 25, 0.06],
      [0.3, 8.6, 40.5, 24.4, 0.34],
      [0.52, 9, 36, 27, 0.78],
      [0.78, 9.4, 28.5, 32, 1.02],
      [1.02, 9.4, 20, 33, 1.02],
    ],
    turn = [
      [0, from.a],
      [0.3, -H],
      [0.98, -H],
    ],
    L = [
      [-1, 0, from.feet[0], 0, from.a],
      [0.06, 0.36, [5.2, 31, STEP], 2.5, -H],
    ],
    R = [
      [-1, 0, from.feet[1], 0, from.a],
      [0.5, 0.9, [12.8, 17.5, FLOOR], 3.2, -H],
    ],
    // the hands, left and right: what each has hold of, [from, by then]; when it lets go and is before him, low, as he
    // goes in stooped; and what it's on after that, and when
    hands = [
      { on: [0, 0.26], at: OVER, off: [0.8, 1.06] },
      { on: [0.06, 0.34], at: POST_AT, off: [0.95, 1.24] },
    ];
  let end;
  if (v === undefined) {
    L.push(
      [0.95, 1.22, [8, 9, FLOOR], 2.5, -0.35],
      [1.46, 1.68, [13.4, 16.5, FLOOR], 2.5, 1.4],
      [2.02, 2.36, [13.4, 30.4, STEP], 4, H]
    );
    R.push([1.22, 1.46, [5.6, 16.5, FLOOR], 2.5, 1], [1.84, 2.18, [5.6, 30.4, STEP], 4, H]);
    hips.push([1.24, 9.6, 14.5, 32, 1], [1.5, 9, 12.6, 31.5, 0.95], [1.7, 9.5, 11.6, 29, 0.9], [2.12, 9.5, 19, 17.9, 0.6], [2.5, 9.5, 20.5, 17.9, 0.36]); // prettier-ignore
    turn.push([1.72, H]);
    Object.assign(hands[0], { to: [POST_AT[0], 26.6, 35], then: [1.6, 2] });
    Object.assign(hands[1], { to: [5.8, 28, 25.6], then: [1.9, 2.35] });
    end = 2.5;
  } else {
    // in to his place, his feet by turns, coming round to face the nose; then back onto the bench
    const A = [9, 15],
      B = [BENCH.foot, v],
      n = Math.max(3, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 11) + 1),
      T = 0.22;
    for (let i = 0; i < n; i++) {
      const s = Math.min(1, (i + 1) / (n - 1)),
        a = -H + H * ease(0, 0.95, s),
        q = i % 2 ? 3.6 : -3.6,
        c = [lerp(A[0], B[0], s), lerp(A[1], B[1], s)],
        t = 1 + i * T;
      (i % 2 ? R : L).push([
        t - (i ? 0 : 0.05),
        t + T - 0.01,
        [c[0] - Math.sin(a) * q, c[1] + Math.cos(a) * q, FLOOR],
        2.2,
        a,
      ]);
      const b = Math.min(1, (i + 0.6) / (n - 1));
      hips.push([t + T, lerp(A[0], B[0], b), lerp(A[1], B[1], b), 32.2, 0.98]);
      turn.push([t + T, a]);
    }
    const t = 1 + n * T;
    hips.push([t + 0.36, BENCH.hip, v, BENCH.w, 0.62], [t + 0.6, BENCH.hip, v, BENCH.w, 0.44]);
    Object.assign(hands[0], { to: [-7.4, v - 4.4, 30.2], then: [t - 0.05, t + 0.35] });
    Object.assign(hands[1], { to: [-7.4, v + 4.4, 30.2], then: [t, t + 0.4] });
    end = t + 0.6;
  }
  return { hips, turn, feet: [L, R], hands, end, door: v === undefined };
}
// how they are t seconds up it, all of it on the helicopter. give: a hand up by the one on the bench by the door, how far
// he's reaching it out and to where; take: how much of your left hand is in it
export function boardAt(B, t, give = 0, hand = null, take = 0) {
  const [u, v, w, bend] = [1, 2, 3, 4].map(j => through(B.hips, t, j)),
    F = B.feet.map(E => moved(E, t)),
    a = through(B.turn, t, 1),
    low = B.hands.map(h => ease(...h.off, t) * (1 - ease(...h.then, t))),
    at = B.hands.map((h, i) => {
      const r = i ? 6 : -6,
        on = t < h.then[0] ? h.at : h.to,
        by = [u + Math.cos(a) * 14 - Math.sin(a) * r, v + Math.sin(a) * 14 + Math.cos(a) * r, w - 4];
      return on.map((q, j) => lerp(q, by[j], low[i]));
    }),
    K = B.hands.map(h => ease(...h.on, t)),
    sw = F.map(f => Math.sin(Math.PI * f.go));
  if (take > 0 && hand) {
    at[0] = at[0].map((q, i) => lerp(q, hand[i], take));
    K[0] = Math.max(K[0], take);
  }
  if (give > 0 && hand) at[1] = at[1].map((q, i) => lerp(q, hand[i], give));
  return {
    k: ease(0, 0.14, t),
    // (reaching out, he's off the bench and half out of the door to you)
    hip: give > 0 ? [lerp(u, -11.5, give), lerp(v, 16, give), lerp(w, 27, give)] : [u, v, w],
    a: a + 0.5 * give,
    bend: bend + 0.42 * give,
    side: 0.2 * give,
    roll: 0.045 * (sw[0] - sw[1]),
    feet: F.map(f => f.at),
    ya: F.map(f => f.ya),
    toe: F.map(f => 0.35 * Math.sin(Math.PI * f.go)),
    hands: at,
    handK: K,
    open: low.map((q, i) => q > 0.3 && (i ? give : take) < 0.5),
    // (on the post; on the edge over the door; in another's hand; on his knee)
    hold: [
      take > 0.3 ? 'hand' : t < 1.2 ? 'over' : B.door ? 'post' : 'knee',
      give > 0.3 ? 'hand' : t < 1.2 ? 'post' : 'knee',
    ],
    up: 14 * ease(0.1, 0.9, t),
  };
}
// and so where all of him is in the world, for fig3d.js to pose (o._lad), and where he is himself. What's off his hips is
// turned with the helicopter, and stays a man's size however near the eye it has come
export function board(e, o, A) {
  const M = heliTurn(e),
    way = (x, y, z) => [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z],
    [X, Y, Z] = heliAt(e, A.hip[0], A.hip[1], A.up, M),
    at = q => {
      const d = way(q[0] - A.hip[0], q[1] - A.hip[1], q[2] - A.up);
      return [X + d[0], Y + d[1], d[2]];
    },
    face = (e.ha || 0) + A.a,
    fwd = (f, r, z) => way(Math.cos(A.a) * f - Math.sin(A.a) * r, Math.sin(A.a) * f + Math.cos(A.a) * r, z),
    on = (k, i) =>
      k === 'post'
        ? { b: way(0, 0, 1), a: way(0, -1, 0) }
        : k === 'over'
          ? { b: way(1, 0, 0), a: way(0, -0.5, 1) }
          : k === 'hand'
            ? { b: way(1, 0, 0.3), a: way(0, i ? 1 : -1, 0) }
            : { b: fwd(0, i ? -1 : 1, 0), a: fwd(1, 0, -0.35), k: 'flat' };
  o.x = X;
  o.y = Y;
  o._lift = Math.max(0, Z);
  o.bodyA = o.aim = o.aimA = o.moveA = face;
  o.vx = o.vy = 0;
  o._slT = GS.time; // (the gun on his back: both hands for it)
  o._lad = {
    k: A.k,
    hip: at(A.hip),
    a: face,
    yaw: 0,
    roll: A.roll,
    side: A.side,
    bend: A.bend,
    feet: A.feet.map(at).reverse(), // (fig3d.js has the right one first)
    fa: A.ya.map(a => (e.ha || 0) + a).reverse(),
    knee: [fwd(1, 0.22, 0.5), fwd(1, -0.22, 0.5)],
    toe: A.toe.slice().reverse(),
    footK: [A.k, A.k],
    hands: A.hands.map(at),
    handK: A.handK,
    on: A.hold.map((k, i) => ({ k: 'bar', wa: 0.3, ...on(k, i), ...(A.open[i] && { k: 'open' }) })),
  };
}

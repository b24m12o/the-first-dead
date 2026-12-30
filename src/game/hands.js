/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What your free hand is on (fig3d.js atWork draws it): asked for each step of the world while you're working something.
import { GS } from '../core/gs.js';

// x, y on the street and z off it; beat: seconds between one knock and the next, for what's hammered
// (P: whose, if not yours)
export function workHand(x, y, z, beat = 0, P = GS.P) {
  const W = P.workAt || (P.workAt = {});
  W.x = x;
  W.y = y;
  W.z = z;
  W.beat = beat;
  W.t = GS.time;
}
// both hands on something, and all of you at it: asked for each step too, in a scene (fig3d.js tasked draws it). R, L: where
// each hand is, onR, onL: how it lies on that (render/hands.js), kr, kl: how much each is on it; lean: bent forward to it,
// side: over to the right, turn: the trunk round from the way you face; nod, look: the head, down and round;
// dip, sway: the hips let down into the knees, and over to the right foot, in legs' lengths
const AT_EASE = {
  kr: 1,
  kl: 1,
  lean: 0,
  side: 0,
  turn: 0,
  nod: 0,
  look: 0,
  out: 0.25,
  dip: 0,
  sway: 0,
};
export function atTask(P, o) {
  const K = P.task || (P.task = { w: 0 });
  Object.assign(K, AT_EASE, o);
  K.t = GS.time;
  return K;
}
// a recorded move (render/motion-cmu.js: k), all of you from the hips up, s seconds into it, w of the way from how you'd
// stand: asked for each step too. Your hands have to be empty (the gun away)
export function playMove(P, k, s, w = 1) {
  const M = P.move || (P.move = {});
  M.k = k;
  M.s = s;
  M.w = w;
  M.t = GS.time;
}

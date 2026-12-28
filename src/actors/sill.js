/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The dead coming out through a window: the glass gone, the one that was up against it pushes on, its shins meet the sill
// and it goes over it, arms first, down on its face on the pavement; it falls as a body does (render/ragdoll.js), lies
// there a moment, and gets up and comes. Nobody that dead steps over
// anything. And the other way about, in at the windows of a house you're holding up in (game/windows.js)
import { clamp, damp, rand } from '../core/util.js';
import { sfx } from '../audio/sfx.js';
import { DOWN_T } from '../render/draw-bodies.js';

export const SILL = {
  push: [0, 0.35], // seconds it's at it before it goes
  go: 0.62, // and going over, till it's let fall
  tip: 1.05, // how far over it is by then (rad)
  hip: 29, // how high its hips are
  low: 12, // where a shop window's sill meets it: across the shins; and an ordinary one's, across the thighs
  high: 23,
};
// e, off its window at x in a front whose face is at y; w: seconds more before it starts. up: going in, not out: over an
// ordinary sill, on its belly, and down inside at to
export function overSill(e, x, y, w = 0, to = null) {
  const up = to !== null;
  e.x = x;
  e.y = up ? y + 4 : y - 6;
  e.a = e.hl = e.fallA = up ? -Math.PI / 2 : Math.PI / 2;
  e.vx = e.vy = 0;
  e.aw = 9;
  e.idle = null;
  e.sv = 1;
  e.emerge = up ? 0.9 : 0.3; // (still inside: nothing out here hits it yet, nor it you)
  e.sill = {
    y: up ? y + 2 : y,
    d: up ? -1 : 1,
    z: up ? SILL.high : SILL.low,
    slide: up ? y - to : 0,
    go: up ? 1.15 : SILL.go,
    t: -w - rand(...SILL.push),
    tip: 0,
  };
}
export function sillTick(e, dt) {
  const S = e.sill;
  S.t += dt;
  const u = clamp(S.t / S.go, 0, 1),
    v = S.slide ? clamp(u / 0.55, 0, 1) : u; // (first over on to it, then dragging itself on across it)
  S.tip = v ? (S.slide ? 1.3 : SILL.tip) * v ** 1.8 : 0;
  e.aw = 9;
  e.lunge = 0;
  e.vy = u ? 0 : 14 * S.d; // (its feet still going)
  const y =
    S.y + S.d * ((u ? Math.sin(S.tip) * (SILL.hip - S.z) : 0) - (u || S.slide ? 0 : 6) + S.slide * lyS(0.45, 1, u));
  e.y += (y - e.y) * damp(16, dt);
  if (u > 0.45) e.emerge = 0.9; // (out from the waist up: it can be shot)
  if (u < 1) return;
  e.sill = null; // (it falls from how it was last seen)
  e.emerge = 1;
  e.dT = DOWN_T * rand(0.8, 1.05);
  e.down = e.dT;
  e.sup = false;
  e.splay = rand(0.4, 1);
  e.apose = 0;
  e.lyG = 0;
  e.vx = e.vy = 0;
  sfx.groan(e.x, e.y);
}
const lyS = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

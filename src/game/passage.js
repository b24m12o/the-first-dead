/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// From one place to the next, on foot. The way out is the checkpoint at the end of the road (world/edge.js): you come up
// to the gap in its barriers and from there it's done for you, a second or two of it. You put a hand to the road-closed
// barricade and walk it round on its outer foot, your people come through behind you, and you go on down the road into the
// dark as the picture goes. At the next place you come in the same way, out of the dark through the checkpoint on its west
// side, and it's yours again as soon as you're through and touch a key. (It cut to black at a line half way up the
// street, under the words WALK HERE TO LEAVE, and you were stood in the next street when it came back.)
import { GS } from '../core/gs.js';
import { angDiff, clamp, damp, lerp } from '../core/util.js';
import { moveInput } from '../core/input.js';
import { DEEP, roadMouth, swingWay } from '../world/edge.js';
import { WW } from '../world/map.js';
import { sfx } from '../audio/sfx.js';
import { gaitOfSpeed } from '../core/scale.js';
import { releaseGrab } from './combat.js';
import { workHand } from './hands.js';
import { S } from './state.js';

export const PASSAGE = {
  near: 44, // how far short of the barriers it begins, going out
  side: 78, // and how far to either side of the gap's middle
  pace: 0.72, // of your full run: a jog
  dark: 26, // this far from the end of the road the picture starts to go
  fade: 0.46, // seconds it takes to
  in: 175, // coming in, how far you walk on if you leave it to itself
};
let W = null; // the walk under way: { out, t, side, m: its road mouth, done }
export const passing = () => !!W;
export const outX = () => WW - DEEP - 18; // where to go to leave: up against the gap
export function atWayOut(P) {
  const m = roadMouth('e');
  return !!m && P.x > WW - DEEP - PASSAGE.near && Math.abs(P.y - m.c) < PASSAGE.side;
}
// each of you: a way through the gap of your own, close to its middle, then straight on down the road
const LANE = [0, -6, 8, -3, 5];
function heading(o, i) {
  const gate = W.out ? WW - DEEP + 12 : DEEP - 12,
    y = W.m.c + LANE[i % LANE.length],
    left = gate - o.x;
  return left > 0 ? Math.atan2(y - o.y, Math.max(16, left)) : Math.atan2(y - o.y, 60);
}
export function startOut(fade, onLeave) {
  const P = GS.P,
    m = roadMouth('e');
  if (W || !m) return;
  if (P.held) releaseGrab();
  W = { out: true, side: 'e', m, t: 0, fade, onLeave, x: P.x, y: P.y };
}
// in through the west side: you at the end of the road, your people strung out behind you
export function startIn() {
  const P = GS.P,
    m = roadMouth('w');
  W = null;
  if (!m) return false;
  P.x = 40;
  P.y = m.c;
  GS.buddies.forEach((b, i) => {
    b.x = 22 - i * 7;
    b.y = m.c + LANE[(i + 1) % LANE.length] * 1.5;
    b.slot = null;
    b.cvx = b.cvy = 0;
  });
  W = { out: false, side: 'w', m, t: 0, x: P.x, y: P.y };
  return true;
}
export function clearPass() {
  if (W && GS.P) GS.P.busy = false;
  W = null;
}
// which way you walk, in place of the keys (core/update.js)
export function passMove() {
  const P = GS.P,
    a = heading(P, 0);
  return [Math.cos(a) * PASSAGE.pace, Math.sin(a) * PASSAGE.pace];
}
export const passAim = () => heading(GS.P, 0);
// one of your people in the walk: on their own way through, no nearer the one in front than a stride. False: not here yet
// (further back, or off the road), and they come after you as they always do
export function passBud(s, i, dt) {
  if (!W) return false;
  const P = GS.P,
    near = W.out ? s.x > WW - DEEP - 190 && Math.abs(s.y - W.m.c) < 74 : s.x < P.x + 10;
  if (!near) return false;
  const a = heading(s, i + 1),
    ahead = Math.min(P.x, ...GS.buddies.slice(0, i).map(b => (b.down > 0 ? 1e9 : b.x + 6))) - s.x, // (to the last one on ahead)
    v = S.speed * PASSAGE.pace * clamp((ahead - 10) / 14, 0, 1.25),
    k = damp(8, dt);
  s.cvx = lerp(s.cvx || 0, Math.cos(a) * v, k);
  s.cvy = lerp(s.cvy || 0, Math.sin(a) * v, k);
  s.x += s.cvx * dt;
  s.y += s.cvy * dt;
  const spd = Math.hypot(s.cvx, s.cvy);
  s.moveA += angDiff(s.moveA, a) * damp(10, dt);
  s.strideAmp = lerp(s.strideAmp, Math.min(1, spd / S.speed), damp(10, dt));
  s.stride += gaitOfSpeed(spd, S.speed).f * dt * clamp(spd / 12, 0, 1);
  s.aim = s.aim + angDiff(s.aim, a) * damp(6, dt);
  s.aimA = s.aim;
  s.bodyA += angDiff(s.bodyA, s.aim) * damp(8, dt);
  s.slot = null;
  return true;
}
// one step of it, after everyone has moved
export function tickPass(dt) {
  if (!W) return;
  const P = GS.P;
  W.t += dt;
  // (put down somewhere else, or down: it's over)
  if (!(P.hp > 0) || Math.hypot(P.x - W.x, P.y - W.y) > 60) return clearPass();
  W.x = P.x;
  W.y = P.y;
  P.inv = Math.max(P.inv, 0.5);
  P.busy = true;
  const push = swingWay(W.side, P, dt);
  if (push) {
    workHand(push.x, push.y, push.z);
    if (!W.heard) {
      W.heard = true;
      sfx.scrape(P.x, P.y);
    }
  }
  if (W.out) {
    if (!W.dim && (P.x > WW - PASSAGE.dark || W.t > 2.6)) {
      W.dim = W.t;
      W.fade(true);
    }
    if (W.dim && W.t - W.dim >= PASSAGE.fade) {
      const go = W.onLeave;
      clearPass();
      go('foot', true);
    }
    return;
  }
  const [mx, my] = moveInput();
  if (P.x > DEEP + PASSAGE.in - 80 || (P.x > DEEP + 16 && (mx || my)) || W.t > 4) clearPass();
}

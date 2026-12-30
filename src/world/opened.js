/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A supply crate or a weapon case, once you've got into it: the lid goes over on its hinges and hangs there, and it
// stands open where it came down, emptied, for the rest of your time in the place. (It burst into chips and was gone.)
import { GS } from '../core/gs.js';
import { d2 } from '../core/util.js';
import { workHand } from '../game/hands.js';
import { drawPick3D, pick3dOn } from '../render/fig3d.js';
import { sfx } from '../audio/sfx.js';

// where the hinge is, in its own units; how far over the lid goes; how far round it's in the way, px
const HINGED = {
    crate: { at: [0, -13.4, 9.7], front: 12, over: 1.95, r: 10 },
    wcase: { at: [0, -9.6, 4], front: 9.6, over: 1.85, r: 8 },
  },
  LEFT_OUT = 14;
GS.opened = [];
// c: the crate; k: its size as it was drawn
export function lidUp(c, k) {
  const n = c.gun || c.kit ? 'wcase' : 'crate';
  GS.opened.push({
    n,
    // (a weapon case's foam is cut for the gun that was in it; the plain one, for gun parts)
    box: n + 'box' + (c.gun && !c.kit && pick3dOn(`${n}box_${c.gun}`) ? '_' + c.gun : ''),
    x: c.x + (c.sx || 0),
    y: c.y + (c.sy || 0),
    a: c.ang || 0,
    k,
    r: HINGED[n].r,
    t: 0,
    lid: 0,
    // (a crate's lid lifts at the side you're on; a case has its catches where it has them)
    turn:
      n === 'crate' && GS.P && (GS.P.y - c.y) * Math.cos(c.ang || 0) - (GS.P.x - c.x) * Math.sin(c.ang || 0) < -6
        ? -1
        : 1,
    v: 0,
    E: [{ still: true }, { still: true }],
  });
  if (GS.opened.length > LEFT_OUT) GS.opened.shift();
  sfx.crateOpen(c.x, c.y);
}
export function openedTick(dt) {
  for (const o of GS.opened) {
    if (o.done) continue;
    const { at, front, over } = HINGED[o.n],
      t = Math.min(dt, 0.033);
    o.t += t;
    // thrown up by your hand, over the top of its swing by its own weight, and brought up short by its stays
    const push = o.lid < 1.1 ? 62 - o.t * 40 : 14;
    o.v += (push - o.v * 1.6) * t;
    o.lid += o.v * t;
    if (o.lid > over) {
      o.lid = over;
      if (o.v > 1.4 && !o.hit) sfx.dig(o.x, o.y);
      o.hit = true;
      o.v *= -0.28;
    }
    if (o.t > 1.6) o.done = true;
    const P = GS.P;
    if (P && o.lid < 1.2 && d2(P.x, P.y, o.x, o.y) < 30 ** 2) {
      // (your hand under the front of it, as far as it goes up)
      const y = o.turn * (at[1] + Math.cos(o.lid) * (front - at[1])) * o.k,
        z = (at[2] + Math.sin(o.lid) * (front - at[1])) * o.k;
      workHand(o.x - Math.sin(o.a) * y, o.y + Math.cos(o.a) * y, z);
    }
  }
}
export function drawOpened(o) {
  const c = Math.cos(o.a),
    s = Math.sin(o.a),
    C = Math.cos(o.lid),
    S = Math.sin(o.lid) * o.turn,
    [ax, ay, az] = HINGED[o.n].at,
    at = [ax, ay * o.turn, az],
    k = o.k;
  drawPick3D(o.E[0], o.box, [c, -s, 0, s, c, 0, 0, 0, 1], o.x, o.y, 0, k, k, 1, 99);
  drawPick3D(
    o.E[1],
    o.n + 'lid',
    [c, -s * C, s * S, s, c * C, -c * S, 0, S, C],
    o.x - s * at[1] * k,
    o.y + c * at[1] * k,
    at[2] * k,
    k,
    k,
    1,
    99,
    at
  );
}

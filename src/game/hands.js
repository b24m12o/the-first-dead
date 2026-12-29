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

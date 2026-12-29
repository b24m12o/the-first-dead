/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// HELP, across the crossroads on Main Street (painted by world/map.js): where its letters are, and what it was painted
// with, still lying by it: the tub on its side in what ran out of it, its lid, and the roller, by the last letter. In the opening
// (story-scenes.js) you've the same roller in your hand, and it stays where you put it down.
import { GS } from '../core/gs.js';
import { LAYOUT, WH, WW } from '../world/map.js';

export const signHere = D => D === 'town' && (!LAYOUT || LAYOUT === 'main');
// a point of it as painted (origin, slant and scale: map.js), on the street
const TURN = -0.05,
  SIZE = 0.76;
export const signAt = (lx, ly) => [
  WW / 2 + 12 + (lx * Math.cos(TURN) - ly * Math.sin(TURN)) * SIZE,
  WH / 2 + 4 + (lx * Math.sin(TURN) + ly * Math.cos(TURN)) * SIZE,
];
// a spot on its P: u across it, v down it (0 to 1 each)
export const onP = (u, v) => signAt(62.6 + u * 58, -33 + v * 58);
// no water stands on it (r: how wide the puddle is): the one thing in town that has to be read
export const onSign = (x, y, r = 0) =>
  signHere((GS.RUN && GS.RUN.district) || 'town') &&
  Math.abs(x - WW / 2 - 12) < 108 + r &&
  Math.abs(y - WH / 2 - 4) < 36 + r;

let roller = null;
// (where the lid is, that the roller's loaded from)
export const lidAt = () => onP(0.31, 0.79);
export const theRoller = () => roller;
export function signGear() {
  roller = null;
  if (!signHere((GS.RUN && GS.RUN.district) || 'town')) return;
  const [cx, cy] = signAt(133, 29),
    [rx, ry] = onP(0.1, 1.16);
  roller = { kind: 'roller', x: rx, y: ry, a: 0.7, lift: 0, z: 0, fixed: true };
  GS.decor.push({ kind: 'painttub', x: cx, y: cy, a: 2.75, fixed: true }, { kind: 'paintlid', x: lidAt()[0], y: lidAt()[1], a: 0.4, fixed: true, ord: -40 }, roller); // prettier-ignore
}

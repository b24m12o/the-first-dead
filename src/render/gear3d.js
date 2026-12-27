/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What you set down and what you throw, as solid things (tools/mesh/gear.mjs makes them): the mine, the alarm clock,
// the charge on a car's roof, the claymore, flares, dynamite, grenades and the petrol bottle. (They were a green
// square, a yellow square and one small picture tinted six ways.) Each a little over life size, so it's found at a
// glance from above.
import { TILT } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { drawPick3D, figFlush, pick3dOn, pickTurn } from './fig3d.js';

const SIZE = {
    mine: 0.26,
    clock: 0.3,
    charge: 0.32,
    clay: 0.36,
    flare: 0.3,
    dyna: 0.3,
    flash: 0.42,
    frag: 0.58,
    bottle: 0.3,
  },
  E = new WeakMap(); // (what fig3d.js keeps for each, apart from the thing itself: that's saved with the run)
// one of them (o: whose it is), lift up the screen, turned by yaw; spin: end over end, in the air
export function drawGear(o, name, x, y, lift, yaw, spin = 0, k = 1) {
  if (!pick3dOn('gr_' + name)) return false;
  let e = E.get(o);
  if (!e || e.n !== name) E.set(o, (e = { n: name }));
  const s = SIZE[name] * k;
  drawPick3D(
    e,
    'gr_' + name,
    pickTurn(yaw, yaw + Math.PI / 2, spin),
    x,
    y,
    lift / Math.max(0.2, TILT),
    s,
    s,
    GS.gA ?? 1,
    99
  );
  figFlush();
  return true;
}

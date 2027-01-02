/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// County Hospital's emergency lights. The generator that keeps the scanner alive feeds these too: a box with two lamps
// high on the wall, a few to a wing, cold and going. The last fight is in here, and by three lanterns on the floor you
// couldn't see who you were fighting. You can now, in patches: he walks through the light, and one of them keeps failing.
import { GS } from '../core/gs.js';
import { TILT } from '../core/scale.js';
import { R } from '../render/atlas.js';
import { addLight, quad, setH } from '../render/sprites.js';
import { WARD } from './layouts.js';
import { TILE, houses } from './map.js';

const HIGH = 40; // how high up the wall they are
// how bright one is now: a slow hum in it; a bad one drops out, catches, and drops out again
export function wardLit(l, t) {
  return lit(l, t) * Math.max(0, GS.wardK ?? 1); // (the lot of them failing: game/arrivals.js)
}
function lit(l, t) {
  const hum = 0.94 + 0.06 * Math.sin(t * 5.1 + l.x);
  if (!l.bad) return hum;
  const p = (t * 0.43 + l.x * 0.013) % 1;
  if (p < 0.62) return hum * (Math.sin(t * 37) > 0.93 ? 0.5 : 1);
  return Math.sin(t * 53) * Math.sin(t * 17.3) > 0.35 ? 0.8 : 0.12;
}
// (seen only with the roof off: from outside they'd light the top of it)
function shown(l) {
  if (!l.o)
    l.o =
      houses.find(
        o => l.x > o.x * TILE && l.x < (o.x + o.w) * TILE && l.y > o.y * TILE - 4 && l.y < (o.y + o.h) * TILE + 4
      ) || {};
  const f = l.o.fade;
  return f === undefined ? 0 : Math.max(0, Math.min(1, (0.8 - f) / 0.6));
}
export function wardLights() {
  for (const l of WARD.spots || []) {
    const k = shown(l) * wardLit(l, GS.time);
    if (k < 0.02) continue;
    for (const s of [-0.42, 0.42]) addLight(l.x, l.y, 400, 1.0 * k, 1.2 * k, 1.16 * k, l.a + s, 0.82);
    addLight(l.x, l.y + 8, 110, 0.5 * k, 0.6 * k, 0.58 * k);
  }
}
export function wardProps(push, vis) {
  if (GS.SHMODE) return;
  for (const l of WARD.spots || []) if (vis(l.x, l.y, 60) && shown(l) > 0.02) push(l.y + 30, drawSpot, l);
}
function drawSpot(l) {
  const a = shown(l),
    k = a * wardLit(l, GS.time),
    y = l.y - HIGH * TILT;
  setH(HIGH);
  quad(R.pixel, l.x, y, 0, 2.3, 1.1, 0.34, 0.35, 0.33, a, 0, 0, 0, 0);
  quad(R.pixel, l.x, y - 1.7, 0, 2.3, 0.3, 0.5, 0.51, 0.48, a, 0, 0, 0, 0);
  for (const s of [-1, 1]) {
    quad(R.pixel, l.x + s * 3.4, y + 1, 0, 0.6, 0.6, 0.1, 0.1, 0.1, a, 2 * k, 2.3 * k, 2.2 * k, 0);
    quad(R.glow, l.x + s * 3.4, y + 1.4, 0, 0.16, 0.16, 0, 0, 0, 0, 0.5 * k, 0.6 * k, 0.58 * k, 0);
  }
}

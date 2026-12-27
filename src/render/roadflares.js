/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Road flares laid out on the ground to mark a place: round where the helicopter comes down, and along both sides of
// the road out. Each is a red paper stick lying as it was dropped, burning white-pink at one end, spitting now and
// then, with a little red light on the ground round it. (These were a green hoop and a dashed box drawn over the world.)
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { opt } from '../core/settings.js';
import { ROAD_OUT, roadOutLive } from '../game/journey.js';
import { WINDX } from '../world/physics.js';
import { R } from './atlas.js';
import { addLight, lineQ, quad, setH } from './sprites.js';
import { part } from './effects.js';
import { drawGear } from './gear3d.js';

const LZ_N = 9, // round the landing zone
  LZ_R = 80; // ... as far out as you have to be in to climb aboard (evac.js)
// where they lie, each with the way it points and how it burns (settled once, from where it is: it stays put)
function layLz(e) {
  return Array.from({ length: LZ_N }, (_, i) => {
    const a = ((i + 0.5) / LZ_N) * TAU,
      w = Math.sin(i * 12.9898 + e.x) * 0.5;
    return {
      x: e.x + Math.cos(a) * LZ_R * GK,
      y: e.y + Math.sin(a) * LZ_R * GK,
      a: a * 3 + w * 4,
      ph: i * 1.7,
      lit: i % 3 === 0,
    };
  });
}
function layRoad(O) {
  const o = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      o.push({
        x: O.x + ROAD_OUT.w * GK * (-1 + (i / 3) * 2),
        y: O.y + ROAD_OUT.h * GK * s,
        a: i * 2.3 + s,
        ph: i * 2.1 + s,
        lit: i === 0 || i === 3,
      });
  return o;
}
function sets() {
  const o = [];
  if (GS.evac && !GS.evac.ride && !(GS.evac.leave > 0)) o.push(...(GS.evac.fl ??= layLz(GS.evac)));
  if (roadOutLive()) o.push(...(GS.roadOut.fl ??= layRoad(GS.roadOut)));
  return o;
}
const burnAt = f =>
  opt.flash ? 0.9 : 0.82 + 0.12 * Math.sin(GS.time * 23 + f.ph * 5) + 0.08 * Math.sin(GS.time * 41 + f.ph); // (steady with flashes reduced)
const tip = f => [f.x + Math.cos(f.a) * 3.6, f.y + Math.sin(f.a) * 3.6];
export function flareLights() {
  for (const f of sets())
    if (f.lit) {
      const k = burnAt(f);
      addLight(f.x, f.y, 150, 1.05 * k, 0.2 * k, 0.13 * k);
    }
}
export function drawRoadFlares() {
  for (const f of sets()) {
    const [tx, ty] = tip(f),
      c = Math.cos(f.a),
      s = Math.sin(f.a),
      k = burnAt(f);
    setH(2);
    quad(R.glow, f.x, f.y + 1, 0, 0.16, 0.12, 0, 0, 0, 0.45, 0, 0, 0, 0); // it lies on the ground: its shade
    if (!drawGear(f, 'flare', f.x, f.y, 0.5, f.a))
      lineQ(f.x - c * 3.5, f.y - s * 3.5, tx, ty, 1.2, 0.5, 0.1, 0.07, 1, 0.05, 0, 0, 0, R.pixel);
    quad(R.glow, tx, ty, 0, 0.55 * k, 0.45 * k, 0, 0, 0, 0, 0.42 * k, 0.05 * k, 0.03 * k, 0);
    quad(R.glow, tx, ty, 0, 0.13 * k, 0.13 * k, 0, 0, 0, 0, 2.4 * k, 1.3 * k, 1 * k, 0);
  }
}
// what they give off: a spit of sparks, a thread of red-grey smoke that goes with the wind, and flat along the ground
// when the rotors come down over them
export function tickRoadFlares(dt) {
  const e = GS.evac,
    wash = e && !e.ride ? clamp(1 - (e.z ?? 300) / 140, 0, 1) : 0;
  for (const f of sets()) {
    if (Math.random() < dt * 5) {
      const [x, y] = tip(f),
        a = f.a + rand(-0.7, 0.7),
        v = rand(30, 90);
      part({
        k: 0,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: rand(0.15, 0.35),
        max: 0.35,
        size: rand(0.03, 0.06),
        c: [1, 0.5, 0.35],
        drag: 3,
      });
    }
    if (Math.random() < dt * 1.6) {
      const [x, y] = tip(f),
        d = e && wash > 0 ? Math.atan2(f.y - e.y, f.x - e.x) : 0,
        L = rand(1.4, 2.2) * (1 - 0.5 * wash);
      part({
        k: 2,
        x,
        y: y - 3,
        vx: WINDX * 1.2 + rand(-5, 5) + Math.cos(d) * 170 * wash,
        vy: rand(-22, -10) + Math.sin(d) * 170 * wash,
        life: L,
        max: L,
        size: rand(0.18, 0.3),
        grow: 1.6,
        drag: 0.6,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: [0.42, 0.24, 0.22],
        wind: 1,
      });
    }
  }
}

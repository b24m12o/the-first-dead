/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The power boxes on the pavements and the station's fuel pumps: real things standing in the street, and still there
// when they've blown. A box is gutted, its front open on what's left inside, spitting and smoking a while, and its door
// goes spinning off over the road; a pump is torn off at half its height. (Shot to pieces, they used to be gone.)
// Their shapes: tools/mesh/street.mjs. What the shot does: game/combat.js shatterCrystal
import { GS } from '../core/gs.js';
import { TAU, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { crystals } from './map.js';
import { solidPt } from './nav.js';
import { sparks } from '../render/effects.js';
import { drawStreet3D, pick3dOn } from '../render/fig3d.js';
import { smoke } from './fire.js';
import { boxCut } from './lights.js';
import { thr } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';

const K = 0.8, // a box: a metre across
  PUMP = 0.68,
  FRONT_Y = 7.7 * K, // its door, before its middle
  MID = 15.4 * K, // and that high
  HALF = 13 * K; // half as tall as it is
export const box3dOn = () => pick3dOn('st_ebox0');
// it goes: what's left stands where it stood, and the door's away (dx, dy the way it was hit: it comes off the front
// whatever hit it, carried a little that way)
export function boxBlown(c, dx, dy) {
  c.wreck = GS.time;
  c.spit = 0.4;
  if (c.hue === 2) return;
  c.door = {
    x: c.x,
    y: c.y + FRONT_Y,
    z: MID,
    vx: rand(-32, 32) + dx * 20,
    vy: rand(52, 78) + dy * 20,
    vz: rand(55, 80),
    a: 0, // turned about its own upright
    va: rand(-2.5, 2.5),
    fall: 9, // quarter turns: odd, up on edge, as it stood in its frame; even, flat, on its back or its face
    vf: rand(3.5, 6) * (Math.random() < 0.5 ? -1 : 1),
  };
}
// drunk dry (actors/plug.js): burnt out where it stands, its door hanging off it, no blast
export function boxDrained(c) {
  c.alive = false;
  boxBlown(c, 0, 0);
  sparks(c.x, c.y - 6, [0.9, 1, 1.4], 10, 180);
  smoke(c.x, c.y - 6, 4, 30, true);
  sfx.zap();
  boxCut(c.x, c.y);
}
// and working again
export function boxBack(c) {
  c.alive = true;
  c.hp = 45;
  c.wreck = c.door = c.over = null;
}
// a giant walks into it: off its bolts and over, the way it was going
export function boxFelled(c, ux, uy) {
  c.over = { fall: 0.02, w: 1.6, fa: Math.atan2(uy, ux), hit: false };
}
function overTick(o, c, dt) {
  if (o.w === 0) return;
  o.w += Math.sin((o.fall * Math.PI) / 2) * 7 * dt;
  o.fall += o.w * dt;
  if (o.fall < 1) return;
  o.fall = 1;
  if (!o.hit) {
    o.hit = true;
    sfx.crunch(c.x, c.y);
    sparks(c.x + Math.cos(o.fa) * 14, c.y + Math.sin(o.fa) * 14, [1, 0.85, 0.5], 8, 160);
  }
  o.w = o.w > 0.8 ? o.w * -0.2 : 0; // (it bounces, once)
}
function doorTick(d, dt) {
  if (d.still) return;
  d.vz -= 260 * dt;
  const nx = d.x + d.vx * dt,
    ny = d.y + d.vy * dt;
  if (solidPt(nx, d.y) && !solidPt(d.x, d.y)) d.vx *= -0.4;
  else d.x = nx;
  if (solidPt(d.x, ny) && !solidPt(d.x, d.y)) d.vy *= -0.4;
  else d.y = ny;
  d.z += d.vz * dt;
  d.a += d.va * dt;
  d.fall += d.vf * dt;
  // the street, under whichever edge of it is lowest
  const flat = Math.round(d.fall / 2) * 2,
    low = () => 0.7 + HALF * Math.abs(Math.sin((d.fall * Math.PI) / 2));
  if (d.z > low()) return;
  if (d.vz < -30) {
    if (thr('boxDoor', 90)) sfx.crunch(d.x, d.y);
    d.vz *= -0.32;
    d.vf = d.vf * 0.45 + (flat - d.fall) * 3;
    d.va *= 0.6;
  } else {
    // down for good: it topples flat, scrapes on a little and stops
    d.vz = 0;
    d.vf += (Math.sign(flat - d.fall) * 26 - d.vf * 3) * dt;
    if (Math.abs(flat - d.fall) < 0.06) (d.fall = flat), (d.vf = 0);
  }
  const f = Math.exp(-9 * dt);
  d.vx *= f;
  d.vy *= f;
  d.va *= f;
  d.z = low();
  if (d.vf === 0 && d.vz === 0 && Math.hypot(d.vx, d.vy) < 2) d.still = true;
}
export function boxTick(dt) {
  for (const c of crystals) {
    if (!c.wreck) continue;
    if (c.door) doorTick(c.door, dt);
    if (c.over) overTick(c.over, c, dt);
    const t = GS.time - c.wreck;
    if (t > 26) continue;
    // what's left in it goes on burning out, less and less
    if (Math.random() < dt * 5 * (1 - t / 26)) smoke(c.x + rand(-4, 4), c.y - 6, 1, 14, true);
    if (c.hue !== 2 && (c.spit -= dt) < 0) {
      c.spit = rand(0.3, 1.4) * (1 + t * 0.12);
      sparks(c.x + rand(-5, 5), c.y + FRONT_Y - rand(4, 9), [0.9, 1, 1.4], 4, 150, Math.PI / 2, 1.6);
    }
  }
}
// drawn with the street's things; its shadow by the same call
export function drawBox(c) {
  const o = c.over,
    fall = o ? o.fall : 0,
    fa = o ? o.fa : 0,
    // (lying on its side, not sunk half into the street)
    z = o ? 5 * Math.sin((fall * Math.PI) / 2) : 0;
  if (c.hue === 2) return drawStreet3D(c.wreck ? 'pumpw' : 'pump', c.x, c.y, c.rot, PUMP, fall, fa, 0, z);
  return drawStreet3D((c.wreck ? 'eboxw' : 'ebox') + c.hue, c.x, c.y, c.rot, K, fall, fa, 0, z);
}
export function drawBoxDoor(c) {
  const d = c.door;
  drawStreet3D('boxdoor' + c.hue, d.x, d.y, d.a % TAU, K, d.fall, d.a + Math.PI / 2, 0, d.z, 'd' + c.x + ',' + c.y);
}
// its light, blinking while there's current in it: on the door by the lock, or a pump's window
export const boxLamp = c =>
  c.hue === 2
    ? [c.x, c.y + 6.4 * PUMP - 36.7 * PUMP * TILT, 0.13]
    : [c.x + 6.4, c.y + FRONT_Y + 0.6 - 25.5 * K * TILT, 0.09];

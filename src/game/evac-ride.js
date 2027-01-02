/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The way out. Once you're aboard, the helicopter lifts off the landing zone and goes, the way the sun comes up, and the
// end screen follows. Nothing is fired from it: you're out, and nothing can hurt you.
import { GS } from '../core/gs.js';
import { TAU, angDiff, damp, rand } from '../core/util.js';
import { MUS } from '../audio/audio.js';
import { part, shake } from '../render/effects.js';
import { releaseGrab } from './combat.js';
import { banner } from './waves.js';

const LIFT = 3.2, // seconds rising off the landing zone
  AWAY = 7.5, // and when it's gone
  RIDE_Z = 230,
  OUT = -0.16; // (which way: east, and a little north)
export function startRide(e) {
  MUS.ride = MUS.jump = true; // the band jumps to its ride-out run at the next bar: the chorus and the solos
  e.ride = { t: 0, v: 0 };
  GS.P.ride = true;
  GS.P.inv = 1e9;
  GS.P.reload = 0;
  GS.P.vx = GS.P.vy = 0;
  banner('You made it', 'The helicopter is taking you out', false);
  shake(0.12);
}
// one frame of it; true once it's away
export function rideTick(e, dt) {
  const r = e.ride,
    k = Math.min(1, r.t / LIFT);
  r.t += dt;
  e.z = RIDE_Z * k * k * (3 - 2 * k) + Math.max(0, r.t - LIFT) * 20;
  e.ha += angDiff(e.ha, OUT) * damp(1.3, dt);
  if (r.t > LIFT * 0.55) r.v = Math.min(420, r.v + 110 * dt); // (gathering way as it clears the roofs)
  e.hx += Math.cos(e.ha) * r.v * dt;
  e.hy += Math.sin(e.ha) * r.v * dt;
  // you go with it
  const P = GS.P;
  P.x = e.hx;
  P.y = e.hy;
  P.vx = P.vy = 0;
  P.inv = 1e9;
  P.hp = Math.max(P.hp, 1);
  if (P.held) releaseGrab(0); // nothing on the ground holds on to you up here
  e.slx += (e.hx + Math.cos(e.ha) * 190 - e.slx) * damp(4, dt); // (its light, ahead of it)
  e.sly += (e.hy + Math.sin(e.ha) * 190 - e.sly) * damp(4, dt);
  // rotor wash on the ground while it is low
  if (e.z < 160 && Math.random() < dt * 24) {
    const a = rand(0, TAU),
      rr = rand(30, 90);
    part({ k: 2, x: e.hx + Math.cos(a) * rr, y: e.hy + Math.sin(a) * rr, vx: Math.cos(a) * rand(120, 220), vy: Math.sin(a) * rand(120, 220), life: rand(0.8, 1.4), max: 1.4, size: rand(0.6, 1), grow: 1.6, drag: 1.6, rot: rand(0, TAU), vr: rand(-2, 2), c: [0.42, 0.42, 0.4] }); // prettier-ignore
  }
  return r.t >= AWAY;
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ground just before something big lands on it. It used to be a glowing ring laid over everybody, like a target in
// a shooting gallery. Now it's what the ground itself does: the shadow of what is coming down draws together and
// darkens, the grit at the edge of it shivers into a rough line, and pebbles jump. Bodies stand on top of it.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, clamp, rand } from '../core/util.js';
import { R } from './atlas.js';
import { quad } from './sprites.js';
import { dust, part } from './effects.js';
import { cars } from '../world/map.js';
import { carBlastR } from '../world/fire.js';

// how the grit at the edge catches the light, and whether something comes down from above (then it has a shadow)
const KIND = {
  friend: { c: [0.55, 0.5, 0.38], fall: false },
  dust: { c: [0.62, 0.54, 0.42], fall: true },
  slam: { c: [0.86, 0.42, 0.3], fall: false },
  bile: { c: [0.5, 0.68, 0.2], fall: true },
  rock: { c: [0.72, 0.52, 0.32], fall: true },
  dead: { c: [0.66, 0.52, 0.36], fall: false },
};
const at = w => (w.follow ? [w.follow.x, w.follow.y] : [w.x, w.y]);

// a burning car: how far its blast will reach, in scorched, glowing grit on the road. Faint while there's time, plain
// when you're standing inside it, shivering as it comes to go up (this was a dashed ring crawling round it)
const near = c => clamp(1 - c.hp / (c.max * 0.3), 0, 1); // 0 as it catches, 1 as it goes up
function drawCarReach() {
  if (GS.state !== 'play' && GS.state !== 'pause') return;
  for (const c of cars) {
    if (!c.fire || c.dead) continue;
    const r = carBlastR(c),
      d = Math.hypot(c.x - GS.P.x, c.y - GS.P.y);
    if (d > r + 900 * GK) continue;
    const t = near(c),
      inside = clamp((r * 1.25 - d) / (r * 0.25), 0, 1),
      beat = 0.5 + 0.5 * Math.sin(GS.time * (3 + 9 * t)),
      k = 0.2 + 0.35 * inside + t * (0.35 + 0.4 * beat),
      s = (r / 58) * (1 + 0.01 * t * Math.sin(GS.time * 61));
    quad(R.grit, c.x, c.y, c.a * 3, s, s, 0, 0, 0, 0.4, 1.0 * k, 0.4 * k, 0.12 * k, 0);
    quad(R.grit, c.x, c.y, c.a * 3 + 2.1, s * 0.985, s * 0.985, 0, 0, 0, 0.25, 0.6 * k, 0.2 * k, 0.05 * k, 0);
  }
}
export function drawWarns() {
  drawCarReach();
  for (const w of GS.warns) {
    if (w.lane) continue; // (a move down a line isn't drawn on the ground: the body shows it, the wind-up and the turn)
    const K = KIND[w.k] || KIND.slam,
      [x, y] = at(w),
      t = clamp(w.t / w.dur, 0, 1),
      left = w.dur - w.t,
      k = clamp(w.t / 0.12, 0, 1) * (0.55 + 0.45 * t) * (left < 0.18 ? 1.4 : 1), // (there at once, plainest in the last instant)
      s = w.r / 58,
      j = 1 + 0.012 * Math.sin(GS.time * 61); // the shiver in it
    if (w.rot === undefined) w.rot = rand(0, TAU);
    if (K.fall) {
      const q = (w.r / 15) * (1.25 - 0.35 * t);
      quad(R.blob, x, y, 0, q, q, 0, 0, 0, 0.24 + 0.4 * t, 0, 0, 0, 0);
    } else if (w.k !== 'friend')
      quad(R.blob, x, y, 0, (w.r / 15) * 0.95, (w.r / 15) * 0.95, 0, 0, 0, 0.3 * t, 0, 0, 0, 0);
    quad(R.grit, x, y, w.rot, s * j, s * j, 0, 0, 0, 0.5, K.c[0] * k, K.c[1] * k, K.c[2] * k, 0);
    quad(
      R.grit,
      x,
      y,
      w.rot + 2.1,
      s * 0.985,
      s * 0.985,
      0,
      0,
      0,
      0.3,
      K.c[0] * k * 0.6,
      K.c[1] * k * 0.6,
      K.c[2] * k * 0.6,
      0
    );
  }
}
// pebbles jumping on it, more of them the nearer it is
export function warnGrit(dt) {
  for (const c of cars) {
    if (!c.fire || c.dead || Math.random() > dt * (3 + 22 * near(c))) continue;
    const a = rand(0, TAU),
      d = carBlastR(c) * Math.sqrt(rand(0.3, 1));
    part({
      k: 0,
      x: c.x + Math.cos(a) * d,
      y: c.y + Math.sin(a) * d,
      vx: rand(-10, 22),
      vy: rand(-26, -8),
      life: rand(0.4, 0.9),
      max: 0.9,
      size: rand(0.03, 0.05),
      c: [1, 0.45, 0.14],
      drag: 1,
    }); // (embers coming down inside it)
  }
  for (const w of GS.warns) {
    if (w.lane || w.k === 'friend') continue;
    const [x, y] = at(w),
      t = clamp(w.t / w.dur, 0, 1),
      n = dt * (w.r / GK) * (0.25 + 0.6 * t);
    if (Math.random() < n) {
      const a = rand(0, TAU),
        d = w.r * Math.sqrt(rand(w.k === 'dead' ? 0 : 0.45, 1));
      part({
        k: 4,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        z: 1,
        vx: rand(-14, 14),
        vy: rand(-14, 14),
        vz: rand(50, 110) * (0.6 + 0.6 * t),
        life: rand(0.5, 0.8),
        max: 0.8,
        size: rand(0.3, 0.7),
        rot: rand(0, TAU),
        vr: rand(-9, 9),
        c: [0.5, 0.45, 0.4],
        drag: 1.5,
      });
      if (Math.random() < 0.18) dust(x + Math.cos(a) * w.r, y + Math.sin(a) * w.r, 1, 14, 0.8, 0.7);
    }
  }
}

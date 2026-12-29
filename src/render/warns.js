/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ground just before something big lands on it, and round a car that's about to go up. There's no mark on it: no
// ring, no coloured edge (it was a glowing ring, then a ring of coloured grit, and both looked like a target in a
// shooting gallery). It's what the ground does by itself. Loose stones all over the place it will hit tremble, then hop,
// higher the nearer it is, with the shadow of what's coming drawing together over them: where they've stopped moving
// you're out of it. A burning car has spat its cinders over as much road as its blast will reach, and they catch, more
// and more of them, as the fire gets to the tank. Your own fire mission lands on the flare you fired (roadflares.js).
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, clamp, rand } from '../core/util.js';
import { opt } from '../core/settings.js';
import { R } from './atlas.js';
import { quad } from './sprites.js';
import { dust, part } from './effects.js';
import { cars } from '../world/map.js';
import { carBlastR } from '../world/fire.js';

const FALLS = { dust: 1, bile: 1, rock: 1 }; // (something comes down from above: it has a shadow)
const at = w => (w.follow ? [w.follow.x, w.follow.y] : [w.x, w.y]);

// stones scattered over a round place, a little thicker towards the edge of it, settled once: how far out (of its
// radius), which way, how big, how it lies, and when it hops
const spin = 2.39996; // (the golden angle: evenly spread, no rows)
const STONES = Array.from({ length: 150 }, (_, i) => {
  const h = k => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    },
    d = i % 3 ? Math.sqrt((i + 0.5) / 150) : 0.84 + 0.14 * h(1);
  return { d: d * (0.95 + 0.08 * h(2)), a: i % 3 ? i * spin + 0.5 * h(3) : h(3) * TAU, s: 0.16 + 0.5 * h(4) ** 3, r: h(5) * TAU, p: h(6) * TAU, o: h(7) }; // prettier-ignore
});

// a burning car: 0 as it catches, 1 as it goes up
const near = c => clamp(1 - c.hp / (c.max * 0.3), 0, 1);
// its fire breathing, quicker as it comes to blow: -1 to 1 (its cinders, and its light on the road: render.js)
export const breathe = c => (opt.flash ? 0 : near(c) * Math.sin(GS.time * (5 + 11 * near(c))));
function drawCinders() {
  if (GS.state !== 'play' && GS.state !== 'pause') return;
  for (const c of cars) {
    if (!c.fire || c.dead) continue;
    const r = carBlastR(c);
    if (Math.hypot(c.x - GS.P.x, c.y - GS.P.y) > r + 900 * GK) continue;
    const t = near(c),
      lit = 0.3 + 0.7 * t, // (how many of them have caught)
      beat = 0.35 * breathe(c); // (they breathe with the fire, quicker and quicker)
    for (let i = 0; i < 64; i++) {
      const q = STONES[i * 2],
        on = clamp((lit - q.o * 0.95) * 6, 0, 1);
      if (!on) continue;
      const a = q.a + c.a,
        x = c.x + Math.cos(a) * r * q.d,
        y = c.y + Math.sin(a) * r * q.d,
        k = on * (0.55 + 0.45 * t + beat + 0.2 * Math.sin(GS.time * 7 + q.p)),
        s = 0.5 + q.s;
      quad(R.rockchip, x, y, q.r, s * 0.4, s * 0.3, 0.1, 0.06, 0.05, on, 0, 0, 0, 0); // (a charred scrap, alight)
      quad(R.glow, x, y, 0, s * 0.2, s * 0.17, 0, 0, 0, 0, 0.34 * k, 0.09 * k, 0.015 * k, 0);
      quad(R.glow, x, y, 0, s * 0.075, s * 0.065, 0, 0, 0, 0, 2.6 * k, 1.05 * k, 0.28 * k, 0);
    }
  }
}
export function drawWarns() {
  drawCinders();
  for (const w of GS.warns) {
    if (w.lane || w.k === 'friend') continue; // (a move down a line isn't drawn on the ground: the body shows it, the wind-up and the turn)
    const [x, y] = at(w),
      t = clamp(w.t / w.dur, 0, 1),
      k = clamp(w.t / 0.1, 0, 1), // (there at once)
      b = w.r / 15,
      n = clamp(Math.round((w.r / GK) * 0.95), 34, STONES.length);
    if (w.rot === undefined) w.rot = rand(0, TAU);
    if (FALLS[w.k]) {
      const q = b * (1.3 - 0.35 * t);
      quad(R.blob, x, y, 0, q, q, 0, 0, 0, k * (0.36 + 0.44 * t), 0, 0, 0, 0);
    } else quad(R.blob, x, y, 0, b * 1.15, b * 1.15, 0, 0, 0, k * (0.22 + 0.28 * t), 0, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      const q = STONES[Math.floor((i * STONES.length) / n)],
        a = q.a + w.rot,
        px = x + Math.cos(a) * w.r * q.d,
        py = y + Math.sin(a) * w.r * q.d,
        hop = Math.abs(Math.sin(w.t * (15 + 6 * q.o) + q.p)) * (0.6 + 6.5 * t * t) * (1.3 - q.s), // (the small ones highest)
        s = q.s * 0.85,
        g = 0.75 + 0.5 * q.o;
      quad(R.blob, px + hop * 0.3, py + 0.6, 0, s * 0.3, s * 0.24, 0, 0, 0, 0.75 * k, 0, 0, 0, 0);
      quad(i % 3 ? R.rockchip : R.chip, px, py - hop, q.r + w.t * (q.o - 0.5) * 9 * t, s, s * 0.85, g, g * 0.97, g * 0.9, k, 0.07 * k, 0.065 * k, 0.055 * k, 0); // prettier-ignore
    }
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
      if (Math.random() < 0.45) dust(x + Math.cos(a) * w.r * 0.94, y + Math.sin(a) * w.r * 0.94, 1, 14, 0.8, 0.7); // (and dust lifting at the edge of it)
    }
  }
}

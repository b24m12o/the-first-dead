/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { TAU, clamp, keepIf, rand, randi } from '../core/util.js';
import { opt } from '../core/settings.js';
import { R } from './atlas.js';
import { MH, MW, ROAD, TILE } from '../world/map.js';
import { inPool, inRiver } from '../world/layouts.js';
import { riverStain } from '../world/river.js';
import { surfaceAt } from '../world/shock.js';
import { BILE, BLOOD } from './draw-enemies.js';
import { GK } from '../core/scale.js';
export function part(o) {
  if (GS.parts.length > 2600) {
    // full: make room in one go, the shortest-lived bits first (sparks and glints go before smoke, gibs and casings)
    let n = 0;
    for (let i = 0; i < GS.parts.length && n < 160; i++) {
      const q = GS.parts[i];
      if (q.k === 0 || q.k === 1) {
        q.life = 0;
        n++;
      }
    }
    if (n < 160) GS.parts.splice(0, 160 - n);
    keepIf(GS.parts, q => q.life > 0);
  }
  // made at the old size of things, brought to life size (core/scale.js): how far and fast it flies, how big it is
  o.vx *= GK;
  o.vy *= GK;
  if (o.vz !== undefined) o.vz *= GK;
  if (o.z !== undefined) o.z *= GK;
  if (o.size !== undefined) {
    o.size0 = o.size;
    o.size *= GK;
  }
  GS.parts.push(o);
  return o;
}
export function glowBurst(x, y, col, n, sp, life, size) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU),
      s = rand(sp * 0.2, sp);
    part({
      k: 0,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(life * 0.5, life),
      max: life,
      size: rand(size * 0.5, size),
      c: col,
      drag: 3,
    });
  }
}
// hot bits of metal: thrown up and out, down again, off the street once and out, white, then orange, then a dull red as
// they cool. h: how high up they come off what was hit (the picture of it; without it, x and y are where they're seen)
export function sparks(x, y, col, n, sp, dir = null, spread = Math.PI, h) {
  for (let i = 0; i < n; i++) {
    const a = dir === null ? rand(0, TAU) : dir + rand(-spread, spread),
      s = rand(sp * 0.4, sp * 1.9),
      life = rand(0.14, 0.42);
    part({
      k: 1,
      x,
      y,
      z: h === undefined ? 0 : h / GK,
      floor: h === undefined ? -200 : 0,
      vz: rand(-20, 170),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.8,
      life,
      max: life,
      size: rand(0.7, 1.25),
      c: col,
      drag: 3.6,
    });
  }
}
// a round going into one: a puff of fine dark spray at the wound (x, y on the screen's picture, not the street), out
// the far side the way the round went, gone in a fifth of a second
export const MIST = { n: 4, life: 0.2, size: 0.26, dark: 0.55 };
export function mist(x, y, dx, dy, col, k = 1) {
  if (!opt.gore) return;
  const dl = Math.hypot(dx, dy) || 1,
    c = [col[0] * MIST.dark, col[1] * MIST.dark, col[2] * MIST.dark];
  for (let i = 0; i < MIST.n; i++) {
    const s = rand(20, 70) * k;
    part({
      k: 2,
      x: x + rand(-1.5, 1.5),
      y: y + rand(-1.5, 1.5),
      vx: (dx / dl) * s + rand(-15, 15),
      vy: (dy / dl) * s + rand(-15, 15),
      life: rand(0.7, 1) * MIST.life,
      max: MIST.life,
      size: rand(0.8, 1.2) * MIST.size * k,
      grow: rand(1, 1.6),
      rot: Math.atan2(dy, dx) + rand(-0.35, 0.35), // (drawn out the way the round went: it was a round soft ball)
      long: rand(1.7, 2.6),
      vr: 0,
      drag: 5,
      c,
    });
  }
}
export function dust(x, y, n, sp = 40, size = 1, life = 1, c = null) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU),
      s = rand(5, sp);
    part({
      k: 2,
      x: x + rand(-6, 6),
      y: y + rand(-6, 6),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(life * 0.6, life),
      max: life,
      size: rand(0.5, 0.9) * size,
      grow: rand(0.6, 1.2),
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      drag: 2,
      c,
      low: size < 1, // (kicked up by feet: it lies along the ground, under whoever stands in it; a big cloud hides them)
    });
  }
}
export function chips(x, y, n, col, kind = 3, sp = 240, h = 0) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU),
      s = rand(60, sp);
    part({
      k: kind,
      x,
      y,
      z: h / GK,
      vz: rand(80, 220),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rand(1.2, 2.4),
      max: 2.4,
      size: rand(0.7, 1.4),
      rot: rand(0, TAU),
      vr: rand(-12, 12),
      drag: 2.5,
      c: col || [1, 1, 1],
    });
  }
}
// splinters out of a door a round goes through: h up it, thrown the way a
export function splinters(x, y, h, a, n, sp) {
  for (let i = 0; i < n; i++) {
    const q = a + rand(-0.6, 0.6),
      v = rand(0.35, 1) * sp,
      k = rand(0.8, 1.2);
    part({
      k: 3,
      x,
      y,
      z: h / GK,
      vz: rand(-20, 130),
      vx: Math.cos(q) * v,
      vy: Math.sin(q) * v,
      life: rand(1.2, 2.4),
      max: 2.4,
      size: rand(0.7, 1.5),
      thin: rand(0.22, 0.4),
      rot: rand(0, TAU),
      vr: rand(-14, 14),
      drag: 2.8,
      c: [0.8 * k, 0.65 * k, 0.46 * k],
    });
  }
}
let WET = null;
const wetMarks = () =>
  (WET = WET || Object.keys(R).flatMap(k => (/^(splat|pool|speck|soaks?)\d$/.test(k) ? [R[k]] : [])));
export function decal(reg, x, y, scale, tint, emit, life = 30) {
  if (inPool(x, y)) return {}; // (nothing lies on the motel's pool: blood goes into the water, pool.js)
  if (inRiver(x, y)) {
    if (tint && Math.max(tint[0], tint[1]) > tint[2] * 2.5 && reg && wetMarks().includes(reg))
      riverStain(x, y, clamp(scale * 60, 4, 20), tint, 0.4);
    return {}; // (nor on the river)
  }
  if (
    scale < 0.26 &&
    reg &&
    R.splat0 &&
    (reg === R.splat0 || reg === R.splat1 || reg === R.splat2 || reg === R.splat3)
  ) {
    // tiny splats: round specks that fade sooner, so the ground doesn't fill with little dark shapes
    let near = 0;
    for (let i = GS.decals.length - 1, n = 0; i >= 0 && n < 60; i--, n++) {
      const d = GS.decals[i];
      if (Math.abs(d.x - x) < 14 * GK && Math.abs(d.y - y) < 14 * GK) {
        near++;
        if (near > 1) return d;
      }
    }
    reg = R['speck' + randi(0, 2)];
    scale *= 2.6;
    tint = [tint[0], tint[1], tint[2], tint[3] * 0.7];
    life = Math.min(life, 16);
  }
  const isBlood =
    tint && tint[0] > 0.12 && tint[0] > tint[1] * 3.5 && tint[0] > tint[2] * 3.5 && reg && wetMarks().includes(reg);
  if (isBlood) {
    const tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE),
      road = tx >= 0 && ty >= 0 && tx < MW && ty < MH && ROAD[ty * MW + tx];
    tint = road ? [tint[0] * 0.7, tint[1] * 0.6, tint[2] * 0.6, tint[3] * 0.92] : [tint[0], tint[1], tint[2], tint[3]];
  } // on asphalt blood soaks in almost black; on pale concrete it stays red
  // on grass and earth it soaks in: the same mark, gone down between the blades (world/stains.js)
  if (reg && tint && wetMarks().includes(reg) && surfaceAt(x, y) === 'd') {
    const k = [0, 1, 2, 3].find(k => reg === R['pool' + k] || reg === R['splat' + k]);
    if (k !== undefined) {
      reg = R[(reg === R['pool' + k] ? 'soak' : 'soaks') + k];
      tint = [tint[0] * 0.75, tint[1] * 0.95, tint[2] * 0.5, tint[3]];
      emit = [0, 0, 0];
    }
  }
  if (GS.decals.length > 420) GS.decals.shift();
  const d = { reg, x, y, rot: rand(0, TAU), s: scale * GK, tint, emit, life, max: life }; // life size (core/scale.js)
  if (isBlood) {
    d.blood = true;
    d.dry = 1;
    d.ky = (Math.random() < 0.5 ? -1 : 1) * rand(0.68, 1.12); // no two alike: turned over, and spread wider or narrower
  }
  GS.decals.push(d);
  return d;
}
// the ground dug in, knocked in or burst up by something heavy (a boss's fist, one come up out of the earth): broken as
// whatever it is there breaks, the road in slabs, a pavement, earth in clods, as a blast's crater is (shock.js)
export function dent(x, y, scale, al, life) {
  return decal(R['crater_' + surfaceAt(x, y)], x, y, scale * 0.7, [1, 1, 1, al], [0, 0, 0], life);
}
export function flashLight(x, y, r, col, life) {
  GS.dlights.push({ x, y, r: r * GK, col, life, max: life });
}
// the air of a blast, a stamp, a roar: what's behind its front shifts a little as it goes by. No more than that, and least
// at the middle (render/post.js): strong, and close in, it turned the picture inside out: a whirl like a drain, for a
// tenth of a second, over whatever had gone off or come down there
export function distort(x, y, s, sp, life) {
  if (GS.dwaves.length >= 8) GS.dwaves.shift();
  GS.dwaves.push({ x, y, s: s / (1 + GS.shakeLoad * 0.8), sp: sp * GK, t: 0, life });
}
GS.shakeLoad = 0; // how much the screen has been shaken lately: the more it has, the less each new jolt adds, so a run of blasts reads as a rumble, not a constant judder
export function shake(v) {
  if (!opt.shake) return;
  if (GS.pad && GS.pad.on && v >= 0.1) GS.pad.rumble = Math.max(GS.pad.rumble || 0, v); // and the gamepad's motors, for the hits that matter
  const k = 1 / (1 + GS.shakeLoad * 1.6);
  GS.trauma = Math.min(0.85, GS.trauma + v * k * (1 - GS.trauma * 0.5));
  GS.shakeLoad = Math.min(3, GS.shakeLoad + v);
}
export function floatText(x, y, txt, col, size) {
  if (GS.texts.length > 70) GS.texts.shift();
  const L = txt.length > 12 ? 1.6 : 0.8;
  const t = { x, y, txt, col, size, life: L, max: L, vy: -60 * GK };
  GS.texts.push(t);
  return t;
} // a sentence stays up long enough to read
export function ring(x, y, r0, r1, life, col, w = 1) {
  const o = { x, y, r0: r0 * GK, r1: r1 * GK, life, max: life, c: col, w: w * GK };
  GS.rings.push(o);
  if (r1 < 60) return; // (a drop in a puddle: that is a ring)
  // a blast, a stamp, a roar: the front of it goes out as torn grit, no brighter than the street it lifts it off
  // (render/flames.js), and what lies loose is picked up as it passes
  const k = Math.min(1, 0.5 / Math.max(...col));
  o.front = true;
  o.a = rand(0, TAU);
  o.c = col.map(v => v * k);
  o.w = Math.min(1, w * 1.3) * GK;
  if (w < 0.6) return;
  const n = Math.round(clamp(r1 / 11, 6, 18));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.25, 0.25),
      cs = Math.cos(a),
      sn = Math.sin(a),
      d = r1 * rand(0.35, 0.6) * GK,
      v = (r1 * rand(1, 1.7)) / 1.2;
    part({
      k: 2,
      x: x + cs * d,
      y: y + sn * d,
      vx: cs * v,
      vy: sn * v,
      life: rand(0.5, 1),
      max: 1,
      size: rand(0.45, 0.85),
      grow: rand(1, 1.6),
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      drag: 3.4,
      c: null,
    });
  }
}

/* ---------- Combat ---------- */
export const HUMAN = { skitter: 1, wasp: 1, flower: 1, beetle: 1, mini: 1 };
export function bloodOf(e) {
  return e.type === 'hopper' || e.type === 'egg' ? BILE : BLOOD;
}
// blood out of a wound: a short spray of small dark drops along the way the round went (they splat where they land:
// world/tick.js), and a puff of dark mist at the wound that's gone in a moment. Not big bright beads
export function bleed(x, y, z, dx, dy, n, col, sp = 260, size = 1) {
  if (!opt.gore) n = Math.ceil(n * 0.4);
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl;
  dy /= dl;
  const dk = [col[0] * 0.72, col[1] * 0.72, col[2] * 0.72];
  if (n >= 3)
    part({
      k: 2,
      x: x + dx * 4,
      y: y - z + dy * 4,
      vx: dx * 40 * size,
      vy: dy * 40 * size,
      life: 0.3,
      max: 0.3,
      size: rand(0.35, 0.5) * Math.min(1.6, size),
      grow: 1.3,
      drag: 4,
      rot: rand(0, TAU),
      vr: 0,
      c: [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5],
    });
  for (let i = 0; i < n; i++) {
    const s = rand(0.25, 1) * sp;
    part({
      k: 8,
      x,
      y,
      z,
      vz: rand(20, 170),
      vx: dx * s + rand(-70, 70),
      vy: dy * s + rand(-70, 70),
      life: 3,
      max: 3,
      size: rand(0.28, 0.6) * size,
      rot: 0,
      vr: 0,
      drag: 1.4,
      c: dk,
    });
  }
}
GS.GIBN = 0; // pieces on the ground right now: past forty, new ones don't stay long
export function gib(x, y, reg, tc, col, sp = 260, dx = 0, dy = 0, sz = 1) {
  const a = rand(0, TAU),
    s = rand(0.35, 1) * sp;
  part({
    k: 9,
    reg,
    tc,
    x,
    y,
    z: rand(10, 24),
    vz: rand(120, 300),
    vx: Math.cos(a) * s + dx * sp * 0.5,
    vy: Math.sin(a) * s + dy * sp * 0.5,
    life: GS.parts.length > 500 || GS.GIBN > 40 ? rand(2.5, 4) : rand(5, 8),
    max: 8,
    size: rand(0.9, 1.15) * sz,
    rot: rand(0, TAU),
    vr: rand(-14, 14),
    drag: 1.5,
    c: col,
  });
}
// blood (or bile) on the ground. dir: the way it was flung, for what comes out of a blow; without it, it runs out of
// what lies there and spreads over a few seconds (world/tick.js)
export function pool(x, y, scale, col, life = 45, dir = null) {
  const runs = dir === null && scale >= 0.5,
    d = decal(
      R[(runs ? 'pool' : 'splat') + randi(0, 3)],
      x,
      y,
      scale,
      [col[0], col[1], col[2], 0.92],
      col === BILE ? [0.12, 0.2, 0.02] : [0, 0, 0],
      life
    );
  if (dir !== null) d.rot = dir + rand(-0.15, 0.15);
  if (runs && d.s) {
    d.gs = d.s;
    d.s *= 0.4;
  }
}

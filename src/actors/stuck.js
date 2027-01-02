/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How Roadkill is beaten: by what it can't leave alone. It's everything Highway 9 has run down, and bullets are lost in
// that much hide and bone. But it goes for a car alarm whatever else it was doing, goes into the car head first, and its
// antlers stay in there:
//  - on the truck (game/rundown.js) the driver does the rest: he backs up, puts his foot down and runs it over, a third
//    of it each time. Nothing else ever kills it there
//  - on foot its head's in a car: that's when rounds go in, a third of it at the most before it's out again. But it swings
//    that car round itself at you, drives at you with it, and throws it at you at the last (car-swing.js). Any car it charges into will do; a screaming one it comes to by itself, and is in deeper
// hook: on its way to the car. stuck: its antlers in it. hit: thrown by the truck. floored: lying where it came to rest.
// rise: getting up again. One beast all through, posed by the same springs (render/fig3d.js, poseBeast)
import { GS } from '../core/gs.js';
import { angDiff, clamp, d2, rand } from '../core/util.js';
import { cars } from '../world/map.js';
import { solidPt } from '../world/nav.js';
import { damageCar } from '../world/fire.js';
import { knockCar } from '../world/trample.js';
import { letGo } from '../world/dropped.js';
import { held3D } from '../render/fig3d.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { bleed, chips, dust, part, shake, sparks } from '../render/effects.js';
import { BLOOD } from '../render/draw-enemies.js';
import { interruptBoss } from './bosses.js';
import { takeHold, tickSwing } from './car-swing.js';
import { knows, learnt } from './fightback.js';

// hard: what gets through to it while it isn't stuck (on foot; road: from the truck), takes: the most it can lose each
// time it is, least: bullets never bring it lower than this on the road; cars: how near there has to be a car that would
// do for it to be fought this way at all; head: how far its antlers are from its middle, into: how deep they go in;
// hold: how long it's in there on foot, by phase, after an alarm and after only a charge; free: getting out; again: how
// long after that before an alarm can draw it
export const STUCK = {
  hard: 0.1,
  road: 0.03,
  takes: 0.34,
  least: 0.03,
  cars: 620,
  head: 61,
  into: 15,
  hold: [11, 10.5, 10],
  less: 7,
  free: 0.5,
  again: 4,
  run: 330,
  lunge: 520,
  lie: 1.5,
  rise: 1,
};
export const DOWNED = { hit: 1, floored: 1, rise: 1 };
export const caught = e => e.st === 'stuck' || !!DOWNED[e.st];
const onRoad = () => !!(GS.RUN.chase && GS.RUN.chase.stands.some(k => !k.done));
// a car that would do: whole, and not one it has been in
export const baitCar = c => !c.dead && !c.burnt && !c.truck && !c.spent;
// fought this way: on the road while there's a car to run it down by (rundown.js), on foot while there's one about
export function rkHard(e) {
  if (e.btype !== 'roadkill') return false;
  if (e.chase) return onRoad();
  if (caught(e) || e.stunT > 0) return false;
  return cars.some(c => baitCar(c) && d2(c.x, c.y, GS.P.x, GS.P.y) < STUCK.cars ** 2);
}
// (on the road it can't be shot lower than what the times it's still to be run over are there for)
export function roadLeft() {
  const L = GS.RUN.chase.stands;
  return Math.max(0, L.filter(k => !k.done).length - 1) / L.length;
}
// how much can be taken off it just now
export const rkTakes = e =>
  e.chase && onRoad()
    ? Math.max(0, e.hp - e.maxHp * (roadLeft() + STUCK.least))
    : e.st === 'stuck' && e.ph < 2
      ? Math.max(0, e.hp - (e.hook.hp - e.maxHp * STUCK.takes))
      : Infinity;

// ---- into the car ----
// off after a screaming car on the road: to beside it, a look, and in. (x, y): where it goes at it from
export function goHook(e, car, x, y) {
  interruptBoss(e);
  e.st = 'hook';
  e.stT = 0;
  e.busyT = 9;
  e.recT = e.stunT = e.turnT = 0;
  e.hook = { car, x, y, p: 'go', t: 0, all: 0 };
  sfx.roar(e.x, e.y);
}
// (way: round whatever's between it and there, from rundown.js)
export function tickHook(e, dt, way) {
  const H = e.hook,
    c = H.car,
    to = Math.atan2(c.y - e.y, c.x - e.x);
  H.t += dt;
  H.all += dt;
  e.busyT = 1;
  if (c.alarm > 0) c.alarm = Math.max(c.alarm, 2); // (it's not let off now)
  if (c.dead || H.all > 8) return void ((e.st = 'move'), (c.alarm = 0)); // (it can't get there)
  if (H.p === 'go') {
    const [x, y] = way(e, H.x, H.y),
      dx = x - e.x,
      dy = y - e.y,
      d = Math.hypot(dx, dy) || 1,
      last = x === H.x && y === H.y,
      sp = last ? Math.min(STUCK.run, 70 + d * 5) : STUCK.run;
    e.tvx = (dx / d) * sp;
    e.tvy = (dy / d) * sp;
    e.face = last && d < 60 ? to : Math.atan2(dy, dx);
    if ((last && d < 12) || (H.all > 4 && d2(c.x, c.y, e.x, e.y) < 190 ** 2)) {
      H.p = 'look';
      H.t = 0;
      sfx.snort(e.x, e.y);
    }
    return;
  }
  e.face = to;
  if (H.p === 'look') {
    e.vx *= 0.8;
    e.vy *= 0.8;
    if (Math.random() < 0.5) dust(e.x - Math.cos(to) * 20, e.y - Math.sin(to) * 20, 1, 50, 1, 0.6);
    if (H.t < 0.28 || (Math.abs(angDiff(e.a, to)) > 0.3 && H.t < 0.8)) return;
    H.p = 'in';
    H.t = 0;
    sfx.roar(e.x, e.y);
    return;
  }
  const sp = STUCK.lunge * Math.min(1, 0.4 + H.t / 0.25);
  e.tvx = e.vx = Math.cos(to) * sp;
  e.tvy = e.vy = Math.sin(to) * sp;
  if (toCar(e, c, to) <= STUCK.head - STUCK.into || H.t > 1.2) stickIn(e, c, 12, true);
}
// from its middle to the side of the car, the way it's going
function toCar(e, c, a) {
  const u = a - c.a,
    far = Math.min(39 / Math.max(1e-3, Math.abs(Math.cos(u))), 19 / Math.max(1e-3, Math.abs(Math.sin(u))));
  return Math.hypot(c.x - e.x, c.y - e.y) - far;
}
// head first into it: the glass out, the car rocked, and its antlers are through the side of it
export function stickIn(e, c, hold, bait) {
  const a = Math.atan2(c.y - e.y, c.x - e.x),
    ux = Math.cos(a),
    uy = Math.sin(a),
    x = e.x + ux * 48,
    y = e.y + uy * 48;
  interruptBoss(e);
  e.st = 'stuck';
  e.stT = hold;
  e.busyT = hold + 1;
  e.recT = e.stunT = 0;
  e.bait = null;
  e.hook = { car: c, a, t: 0, hp: e.hp, bait };
  if (!e.chase) takeHold(e);
  e.vx = e.vy = e.tvx = e.tvy = 0;
  if (c.alarm > 0) c.alarm = Math.min(c.alarm, 1.1); // (it goes on a moment, and dies)
  c.hasAlarm = false;
  c.spent = true;
  c.hp = Math.max(c.hp, c.max * 0.6);
  c.fire = 0;
  c.held = true;
  c.crush = 1;
  c.flash = 0.15;
  c.jvx = (c.jvx || 0) + ux * 190;
  c.jvy = (c.jvy || 0) + uy * 190;
  c.jva = (c.jva || 0) + rand(-0.3, 0.3);
  glass(x, y, ux, uy, 18);
  sparks(x, y, [1, 0.9, 0.6], 20, 360);
  chips(x, y, 12, [0.75, 0.85, 0.9], 3, 340);
  sfx.crunch(x, y);
  sfx.boom(x, y);
  sfx.shatter();
  shake(0.5);
  GS.hitstop = Math.max(GS.hitstop, 0.05);
}
export function glass(x, y, ux, uy, n) {
  for (let i = 0; i < n; i++)
    part({
      k: 3,
      x,
      y,
      z: 14,
      vz: rand(40, 160),
      vx: ux * rand(40, 240) + rand(-100, 100),
      vy: uy * rand(40, 240) + rand(-100, 100),
      life: 1.5,
      max: 1.5,
      size: rand(0.25, 0.5),
      rot: rand(0, 6.28),
      vr: rand(-14, 14),
      drag: 2.5,
      c: [0.75, 0.85, 0.9],
    });
}
// in there: it heaves back, and the car comes with it a little, again and again. On foot it gets out in the end
export function tickStuck(e, dt, ph) {
  const H = e.hook,
    c = H.car;
  let ux = Math.cos(H.a),
    uy = Math.sin(H.a);
  H.t += dt;
  e.tvx = e.tvy = 0;
  e.vx *= 0.7;
  e.vy *= 0.7;
  e.face = H.a;
  const was = H.tug || 0;
  H.tug = H.t > 0.35 && !(H.p && H.p !== 'heave') ? Math.max(0, Math.sin((H.t - 0.35) * 5.2)) ** 2 : 0;
  c.jvx = (c.jvx || 0) - ux * H.tug * 620 * dt;
  c.jvy = (c.jvy || 0) - uy * H.tug * 620 * dt;
  if (H.tug > 0.9 && was <= 0.9) {
    sfx.grunt(e.x, e.y);
    sfx.crate(c.x, c.y);
    c.jva = (c.jva || 0) + rand(-0.4, 0.4);
    dust(e.x - ux * 24, e.y - uy * 24, 3, 50, 1, 0.8);
    glass(e.x + ux * 46, e.y + uy * 46, -ux, -uy, 3);
  }
  e.stT -= dt;
  e.busyT = Math.max(e.busyT, 0.5);
  if (!e.chase && !c.dead) {
    if (!tickSwing(e, dt, ph, e.stT <= 0 || (ph < 2 && rkTakes(e) <= 0))) return;
    ux = Math.cos(H.a);
    uy = Math.sin(H.a);
  } else if (e.stT > 0 && !c.dead) return;
  const knew = knows('roadkill');
  if (!e.chase) learnt('roadkill');
  // out: the door, or what's left of it, comes too, and the car's alight
  e.st = 'move';
  e.busyT = 1.1;
  e.recT = 0;
  e.vx = e.vy = e.tvx = e.tvy = 0;
  e.baitT = STUCK.again;
  e.kx -= ux * 150;
  e.ky -= uy * 150;
  glass(e.x + ux * 46, e.y + uy * 46, -ux, -uy, 12);
  chips(e.x + ux * 46, e.y + uy * 46, 10, null, 4, 300);
  sfx.crunch(c.x, c.y);
  sfx.roar(e.x, e.y);
  shake(0.35);
  if (!H.flung) (c.jvx = (c.jvx || 0) + ux * 160), (c.jvy = (c.jvy || 0) + uy * 160);
  c.held = false;
  c.burnK = 0.08;
  damageCar(c, Math.max(0, c.hp - c.max * 0.28));
  c.held = true; // (3.5 s, and it goes up, whoever shoots at it: time to get clear)
  e.stg = 0;
  if (!e.chase && !knew) showStreak('It is loose again', 'Get a car between you, or shoot one to set off its alarm');
}

// ---- under the truck ----
// (ux, uy): the way the truck's going; (nx, ny): the way to the car it was in. It's torn out of it and thrown, over and
// over, on down the road and off to the other side, and the truck goes by
export function runDown(e, ux, uy, nx, ny, take, last) {
  const c = e.hook && e.hook.car,
    Rt = [-Math.sin(e.a), Math.cos(e.a)];
  interruptBoss(e);
  e.st = 'hit';
  e.stT = 9;
  e.busyT = 9;
  e.stunT = e.recT = 0;
  e.hook = null;
  e.kx = e.ky = 0;
  e.tum = {
    t: 0,
    vx: ux * 300 - nx * (last ? 150 : 110),
    vy: uy * 300 - ny * (last ? 150 : 110),
    vz: 165,
    z: 0,
    roll: 0,
    s: -Math.sign(ux * Rt[0] + uy * Rt[1]) || 1, // (which way over: its top the way it's thrown)
    down: 0,
    hops: 0,
  };
  const x = e.x - ux * 14,
    y = e.y - uy * 14;
  // the sign goes its own way
  const S = e.sign && (held3D(e) || []).find(h => h.n === 'stopsign');
  if (S) letGo('stopsign', S.R, S.o, S.s, [ux * 210 + nx * 90, uy * 210 + ny * 90, 190], [rand(-5, 5), rand(-5, 5), 7]);
  e.sign = false;
  e.signAt = null;
  if (c) {
    knockCar(c, ux * 120 + nx * 150, uy * 120 + ny * 150, (ux * ny - uy * nx) * -2.6);
    glass(e.x + nx * 46, e.y + ny * 46, ux, uy, 14);
    c.hp = Math.min(c.hp, c.max * 0.32);
    c.held = false;
  }
  for (let i = 0; i < 3; i++) bleed(x, y, 30, ux + rand(-0.3, 0.3), uy + rand(-0.3, 0.3), 16, BLOOD, 420, 1.3);
  sparks(x, y, [1, 0.85, 0.5], 22, 400);
  chips(x, y, 14, [0.16, 0.13, 0.11], 4, 340);
  sfx.boom(x, y);
  sfx.crunch(x, y);
  sfx.thump(x, y);
  sfx.roar(x, y);
  shake(0.9);
  e.flash = 0.12;
  e.hp = last ? 0 : Math.max(1, take);
  return last;
}
// over the road: its flight, the bounce, the slide, and how far over it is. Dead or alive, the same
export function tickTumble(e, dt) {
  const K = e.tum;
  if (!K || K.done) return true;
  K.t += dt;
  K.down = clamp(K.t / 0.3, 0, 1);
  const over = clamp(K.t / 1.15, 0, 1);
  K.roll = Math.PI * 2 * (1 - (1 - over) ** 2);
  if (K.z > 0 || K.vz > 0) {
    K.vz -= 430 * dt;
    K.z += K.vz * dt;
    if (K.z <= 0) {
      K.z = 0;
      const hard = -K.vz;
      K.vz = K.hops++ ? 0 : hard * 0.3;
      dust(e.x, e.y, 10, 120, 1.5, 1.1);
      chips(e.x, e.y, 6, null, 4, 220);
      bleed(e.x, e.y, 24, K.vx, K.vy, 8, BLOOD, 200);
      sfx.thump(e.x, e.y);
      if (K.hops < 2) sfx.crunch(e.x, e.y);
      shake(0.3);
    }
  } else {
    const k = Math.exp(-3.4 * dt);
    K.vx *= k;
    K.vy *= k;
    if (Math.random() < 0.5 && Math.hypot(K.vx, K.vy) > 40) dust(e.x, e.y, 1, 50, 1.2, 0.8);
  }
  if (solidPt(e.x + Math.sign(K.vx) * 22, e.y)) K.vx *= -0.2;
  if (solidPt(e.x, e.y + Math.sign(K.vy) * 22)) K.vy *= -0.2;
  e.z = K.z;
  return (K.done = K.t > 1.15 && K.z <= 0 && Math.hypot(K.vx, K.vy) < 16);
}
export function tickDowned(e, dt) {
  const K = e.tum;
  e.face = e.a;
  e.av = 0;
  e.busyT = 1;
  e.tvx = e.tvy = e.vx = e.vy = 0;
  if (e.st === 'hit') {
    const done = tickTumble(e, dt);
    e.tvx = e.vx = K.vx;
    e.tvy = e.vy = K.vy;
    if (!done) return;
    e.vx = e.vy = e.tvx = e.tvy = 0;
    K.roll = 0;
    e.st = 'floored';
    e.stT = STUCK.lie;
    return;
  }
  e.stT -= dt;
  if (e.st === 'floored') {
    if (e.stT > 0) return;
    e.st = 'rise';
    e.stT = STUCK.rise;
    sfx.grunt(e.x, e.y, true);
    return;
  }
  const u = clamp(1 - e.stT / STUCK.rise, 0, 1);
  K.down = 1 - u * u * (3 - 2 * u);
  if (e.stT > 0) return;
  e.tum = null;
  e.st = 'roar';
  e.stT = e.busyT = 0.6;
  sfx.roar(e.x, e.y);
  shake(0.3);
}

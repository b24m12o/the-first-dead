/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Roadkill on foot, its antlers in a car (stuck.js). It can't get out, so the car goes where it goes: it heaves back at it
// (get your rounds in), plants its feet, draws the car back, and swings it right round itself at you; further off, it
// drives at you with the car held out in front, and into whatever's there. Last, it swings once more and lets go of it.
// It's the same car all the time, on its own wheels, and stands wherever it ends up (world/trample.js)
import { GS } from '../core/gs.js';
import { angDiff, clamp } from '../core/util.js';
import { GK } from '../core/scale.js';
import { carHalf, query } from '../world/nav.js';
import { carBreaks, carFits, carStands, dragCar, knockCar } from '../world/trample.js';
import { sfx } from '../audio/sfx.js';
import { chips, dust, shake, sparks } from '../render/effects.js';
import { hurtEnemy, hurtPlayer } from '../game/combat.js';

// heave: how long it only tugs at it, by phase; plant: feet planted, and the car drawn back (by back, radians), before it
// goes; w: how fast it swings it round, and past: how far on beyond you; near: nearer than this it swings, further it
// drives; run: how fast, for how long, how quickly it turns with a car on its head, and as it runs; jar: how long it's
// dazed having run it into something; fling: how fast the car leaves it at the last; dmg: of its blow
export const SWING = {
  heave: [1.35, 1.1, 0.9],
  plant: 0.62,
  back: 0.45,
  w: 5.4,
  past: 0.6,
  near: 135,
  run: { v: 290, t: 1.15, turn: 1.7, steer: 0.55 },
  jar: 1.3,
  fling: 540,
  dmg: 0.55,
  rate: [0.05, 0.032, 0.06, 0.25],
};
const TAU = Math.PI * 2;
// the car, held to its head: how far out, and how it lies across it
export function takeHold(e) {
  const H = e.hook,
    c = H.car;
  Object.assign(H, { p: 'heave', pt: 0, d: Math.hypot(c.x - e.x, c.y - e.y), ca: c.a - H.a, x: e.x, y: e.y, w: 0, F: { t: 0, lost: 0 } }); // prettier-ignore
}
// it with it, turned to a, stood at x, y. False if something's in the way of the car
function bring(e, H, x, y, a) {
  const c = H.car,
    cx = x + Math.cos(a) * H.d,
    cy = y + Math.sin(a) * H.d,
    mx = cx - c.x,
    my = cy - c.y,
    m = Math.hypot(mx, my);
  if (!carFits(c, cx, cy, a + H.ca)) return false;
  H.x = x;
  H.y = y;
  H.a = a;
  c.x = cx;
  c.y = cy;
  c.a = a + H.ca;
  if (m > 0.05) {
    dragCar(c);
    carBreaks(c, mx / m, my / m);
  }
  return true;
}
// whoever's in the way of it, moving: you, and the dead
const inside = (c, o, pad) => {
  const [hl, hw] = carHalf(c),
    dx = o.x - c.x,
    dy = o.y - c.y,
    C = Math.cos(c.a),
    S = Math.sin(c.a);
  return Math.abs(dx * C + dy * S) < hl + pad && Math.abs(dy * C - dx * S) < hw + pad;
};
function strike(c, K, vx, vy, dmg, by) {
  const P = GS.P,
    v = Math.hypot(vx, vy) || 1;
  if (v < 70) return;
  if (!K.you && GS.state === 'play' && inside(c, P, 8) && !(P.dashT > 0) && P.inv <= 0) {
    K.you = true;
    hurtPlayer(dmg, c.x, c.y);
    P.vx += (vx / v) * 520 * GK;
    P.vy += (vy / v) * 520 * GK;
    sfx.thump(P.x, P.y);
    shake(0.4);
  }
  K.dead ??= new Set();
  query(c.x, c.y, 60, o => {
    if (o.dead || o.big || o.type === 'queen' || o === by || K.dead.has(o) || !(o.emerge >= 1) || !inside(c, o, 6))
      return;
    K.dead.add(o);
    hurtEnemy(o, 60 + 30 * GS.wave, false, (vx / v) * 300, (vy / v) * 300, 1, 'car', o.x, o.y);
  });
}
const swingTo = (H, p) => {
  H.p = p;
  H.pt = 0;
};
// into something with it: the car takes it, and so does its neck
function jar(e, H, vx, vy) {
  const c = H.car,
    v = Math.hypot(vx, vy) || 1,
    x = c.x + (vx / v) * 24,
    y = c.y + (vy / v) * 24;
  swingTo(H, 'jar');
  c.jvx = (c.jvx || 0) + (vx / v) * 170;
  c.jvy = (c.jvy || 0) + (vy / v) * 170;
  sparks(x, y, [1, 0.9, 0.6], 22, 360);
  chips(x, y, 12, [0.75, 0.85, 0.9], 3, 320);
  dust(x, y, 8, 90, 1.2, 0.9);
  sfx.crunch(x, y);
  sfx.boom(x, y);
  shake(0.45);
}
// every frame it's in there (stuck.js tickStuck, which tugs at it): over: it's had long enough, or as much as it'll take.
// True when it's out
export function tickSwing(e, dt, ph, over) {
  const H = e.hook,
    c = H.car,
    P = GS.P,
    R = SWING.run,
    far = Math.hypot(P.x - H.x, P.y - H.y),
    you = Math.atan2(P.y - H.y, P.x - H.x);
  H.pt += dt;
  H.F.t += dt;
  e.x = H.x;
  e.y = H.y;
  e.vx = e.vy = e.tvx = e.tvy = 0;
  if (H.p === 'heave') {
    if (H.pt < SWING.heave[ph] && !(over && H.pt > 0.25)) return face(e, H);
    if (GS.state !== 'play') return face(e, H), over;
    // what next. Letting go of it, it has to be going round the way that sends it at you
    H.s = angDiff(H.a, you) < 0 ? -1 : 1;
    H.out = over;
    if (over) {
      const turn = s => (((s * (you - s * (Math.PI / 2) - H.a)) % TAU) + TAU) % TAU,
        ways = [1, -1].map(s => ({ s, t: turn(s) })).map(o => (o.t < 1.2 ? { s: o.s, t: o.t + TAU } : o));
      H.s = ways.sort((a, b) => a.t - b.t)[0].s;
    }
    H.to = !over && far > SWING.near ? 'run' : 'swing';
    swingTo(H, H.to === 'run' ? 'round' : 'plant');
    sfx.snort(e.x, e.y);
  }
  if (H.p === 'round') {
    // round to you with it first, the car scraping round after it
    const D = angDiff(H.a, you);
    H.w += (clamp(D * 4, -R.turn, R.turn) - H.w) * Math.min(1, dt * 7);
    if (!bring(e, H, H.x, H.y, H.a + H.w * dt)) H.w = H.stop = 1e-3 * (H.stop || 1);
    if (Math.abs(D) < 0.2 || H.pt > 1.9 || H.w === H.stop) swingTo(H, Math.abs(D) < 0.7 ? 'plant' : 'heave');
  } else if (H.p === 'plant') {
    const u = H.pt / SWING.plant;
    if (Math.random() < dt * 30) dust(H.x - Math.cos(H.a) * 20, H.y - Math.sin(H.a) * 20, 1, 50, 1, 0.7);
    // (drawn back: the other way from the one it'll go)
    if (H.to === 'swing') bring(e, H, H.x, H.y, H.a - H.s * SWING.back * dt * (u < 0.8 ? 1 / (0.8 * SWING.plant) : 0));
    else {
      const D = angDiff(H.a, you);
      if (u < 0.7) bring(e, H, H.x, H.y, H.a + clamp(D * 4, -1, 1) * dt);
    }
    if (u >= 1) {
      H.hit = {};
      H.w = H.v = 0;
      H.left = H.to === 'run' ? 0 : ((((H.s * angDiff(H.a, you)) % TAU) + TAU) % TAU) + SWING.past;
      swingTo(H, H.to);
      sfx.roar(e.x, e.y);
      sfx.poleWhoosh(e.x, e.y);
    }
  } else if (H.p === 'swing') {
    H.w = Math.min(SWING.w, H.w + dt * 22);
    // (coming to the end of it, the weight of it takes some stopping)
    const w = H.out ? H.w : Math.min(H.w, Math.max(0.5, H.left * 6)),
      t = H.a + (H.s * Math.PI) / 2,
      v = w * H.d;
    if (!bring(e, H, H.x, H.y, H.a + H.s * w * dt)) {
      jar(e, H, Math.cos(t) * v, Math.sin(t) * v);
      return face(e, H), H.out;
    }
    strike(c, H.hit, Math.cos(t) * v, Math.sin(t) * v, e.dmg * SWING.dmg, e);
    if (Math.random() < dt * 40) sparks(c.x, c.y, [1, 0.85, 0.5], 2, 160);
    H.left -= w * dt;
    if (H.out) {
      // and lets go as it comes round to send it your way
      const off = H.s * angDiff(t, Math.atan2(P.y - c.y, P.x - c.x));
      if ((H.pt > 0.3 && off < 0.05 && off > -0.6) || H.pt > 1.7) {
        const K = {};
        knockCar(c, Math.cos(t) * SWING.fling, Math.sin(t) * SWING.fling, H.s * 2.2, (c, vx, vy) => strike(c, K, vx, vy, e.dmg * SWING.dmg, e)); // prettier-ignore
        H.flung = true;
        return face(e, H), true;
      }
    } else if (H.left <= 0) swingTo(H, 'heave'), carStands(c);
  } else if (H.p === 'run') {
    H.v = Math.min(R.v, H.v + dt * 900) * (H.pt > R.t ? Math.exp(-7 * dt) : 1);
    const a = H.a + clamp(angDiff(H.a, you) * 3, -R.steer, R.steer) * dt,
      vx = Math.cos(a) * H.v,
      vy = Math.sin(a) * H.v;
    if (!bring(e, H, H.x + vx * dt, H.y + vy * dt, a)) jar(e, H, vx, vy);
    else {
      e.vx = e.tvx = vx;
      e.vy = e.tvy = vy;
      strike(c, H.hit, vx, vy, e.dmg * SWING.dmg, e);
      if (Math.random() < dt * 30) dust(H.x, H.y, 1, 60, 1.2, 0.8);
      if (H.pt > R.t + 0.3) swingTo(H, 'heave'), carStands(c);
    }
  } else if (H.p === 'jar' && H.pt > SWING.jar) swingTo(H, 'heave');
  return face(e, H);
}
function face(e, H) {
  e.face = e.a = H.a;
  e.av = 0;
  return false;
}

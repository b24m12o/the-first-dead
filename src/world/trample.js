/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What a giant walks into gives way. It used to go through a parked car, a fence, a dead tree or a burning drum as if
// none of them were there. Now a car is shouldered along and slewed round, tyres scraping, and stays where it ends up;
// a panel of fence goes over flat and lies there; a tree cracks off its stump and comes down; a drum goes over with
// its fire. (Fences go down the same way for a charge, a crowd's weight or a blast: physics.js breakTile)
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { angDiff, clamp, d2, rand } from '../core/util.js';
import { MH, MW, TILE, cars, crystals, fires, grid, trees, ttype } from './map.js';
import { SQUARE, carHalf, carMoved, inCarPt, offCar } from './nav.js';
import { breakTile } from './physics.js';
import { droppedTick } from './dropped.js';
import { boxFelled } from './powerbox.js';
import { crushCrystals } from '../game/combat.js';
import { carAt, damageCar, smoke } from './fire.js';
import { occDirty } from '../render/lampocc.js';
import { chips, decal, dust, shake, sparks } from '../render/effects.js';
import { lineQ, quad } from '../render/sprites.js';
import { ironAt } from '../render/blocks.js';
import { R } from '../render/atlas.js';
import { sfx } from '../audio/sfx.js';
import { noise, playS, spat, thr } from '../audio/audio.js';

const CAR = { v: 95, turn: 1.9 }; // the most a giant moves a car: px a second, radians a second
// ---------- a fence panel, going over ----------
// i: its tile; along: it runs across the screen; H: how high it's drawn; dir: which way it goes (−1 up or left, +1)
export function fellFence(i, along, H, dx = 0, dy = 0) {
  const d = along ? dy : dx;
  GS.flat = GS.flat || [];
  GS.flat.push({
    x: ((i % MW) + 0.5) * TILE,
    y: (Math.floor(i / MW) + 0.5) * TILE,
    along,
    H,
    dir: d ? Math.sign(d) : Math.random() < 0.5 ? -1 : 1,
    th: 0.02,
    w: rand(1.2, 2.2),
    lean: rand(-0.05, 0.05),
  });
  if (GS.flat.length > 90) GS.flat.shift();
}
export function drawFlat(f) {
  if (ironAt(f.x, f.y, f.along, f.th / (Math.PI / 2), f.dir, f.lean)) return;
  const S = Math.sin(f.th),
    C = Math.cos(f.th),
    H = f.H;
  if (f.along) {
    const off = -H * C + f.dir * H * S; // where its top edge is, from its foot
    quad(
      R.wf_fence,
      f.x,
      f.y + 6 + off / 2,
      f.lean * S,
      1,
      (Math.abs(off) < 1 ? 1 : off < 0 ? -off : off) / 26,
      0.9,
      0.9,
      0.9,
      1,
      0,
      0,
      0,
      0
    );
    return;
  }
  const at = (s, h) => [f.x + f.dir * h * S, f.y + s - h * C],
    line = (a, b, w) => lineQ(a[0], a[1], b[0], b[1], w, 0.08, 0.08, 0.08, 1, 0, 0, 0, 0, R.pixel);
  for (const s of [-12, 8]) line(at(s, 0), at(s, H), 2.4);
  for (const h of [0.8, 0.2]) line(at(-20, H * h), at(20, H * h), 2.2);
  if (S > 0.3) for (let s = -17; s <= 18; s += 5) line(at(s, 0), at(s, H * 0.96), 1); // (its pickets, seen as it opens out)
}
// ---------- a tree, coming down ----------
function fellTree(t, dx) {
  t.fall = { th: 0.03, w: 0.25, dir: dx < 0 ? -1 : 1 };
  open(t.tx, t.ty);
  chips(t.x, t.y - 10, 10, [0.42, 0.32, 0.22], 4, 200);
  const b = spat(t.x, t.y);
  noise(0.09, 0.5, 1900, 500, 'bandpass', 0, b); // the crack of it
  noise(0.5, 0.2, 700, 160, 'lowpass', 0.08, b);
}
// how far over it is, for its picture (render/ground.js)
export const treeLean = t => (t.fall ? t.fall.dir * t.fall.th : 0);
const open = (tx, ty) => {
  const i = ty * MW + tx;
  grid[i] = 0;
  ttype[i] = 0;
  GS.flowTile = -1;
};
const LIE = 1.5; // (a tree's branches hold it a little off the ground)
function fallTick(dt) {
  for (const f of GS.flat || [])
    if (f.w) {
      f.w += (9 * Math.sin(f.th) + 1.5) * dt * 2.4;
      f.th += f.w * dt;
      if (f.th >= Math.PI / 2) {
        f.th = Math.PI / 2;
        if (f.w > 1.6) {
          dust(f.x, f.y, 3, 40, 0.8, 0.6);
          if (thr('fenceDown', 120)) playS('dry', 0.3, 0.6, 0, 0);
          f.w *= -0.22; // (it bounces, once)
        } else f.w = 0;
      } else if (f.w < 0 && f.th < 0.1) f.w = 0.5;
    }
  for (const t of trees)
    if (t.fall && !t.fall.done) {
      const f = t.fall;
      f.w += Math.sin(f.th) * 5.2 * dt;
      f.th += f.w * dt;
      if (f.th >= LIE) {
        f.th = LIE;
        if (f.w > 0.7) {
          if (!f.hit) {
            f.hit = true;
            const L = 70 * t.s;
            for (let k = 1; k <= 3; k++) dust(t.x + f.dir * L * k * 0.33, t.y, 4, 60, 1.2, 0.9);
            chips(t.x + f.dir * L * 0.8, t.y - 4, 12, [0.36, 0.28, 0.2], 3, 170);
            sfx.thump(t.x, t.y);
            shake(0.2);
          }
          f.w *= -0.2;
        } else (f.w = 0), (f.done = true);
      }
    }
  for (const f of fires)
    if (f.tip && f.tip.t < 1) {
      f.tip.t = Math.min(1, f.tip.t + dt * 2.6);
      f.x += f.tip.ux * 46 * (1 - f.tip.t) * dt;
      f.y += f.tip.uy * 46 * (1 - f.tip.t) * dt;
      if (f.tip.t === 1) smoke(f.x, f.y, 3, 24, true);
    }
}
// ---------- a car, shouldered along ----------
const hard = (x, y) => {
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  if (tx < 3 || ty < 3 || tx >= MW - 3 || ty >= MH - 3) return true;
  const t = grid[ty * MW + tx] ? ttype[ty * MW + tx] : 0;
  return SQUARE(t) || t === 11;
};
// (but: a car that's going along with it)
const fits = (c, x, y, a, but = null) => {
  const [hl, hw] = carHalf(c),
    C = Math.cos(a),
    S = Math.sin(a);
  for (const u of [-1, 0, 1])
    for (const v of [-1, 1]) {
      const px = x + C * u * hl - S * v * hw,
        py = y + S * u * hl + C * v * hw;
      if (hard(px, py)) return false;
      if (cars.some(o => o !== c && o !== but && d2(o.x, o.y, px, py) < 30 * 30)) return false;
    }
  return true;
};
// thrown aside by the truck (actors/stuck.js): it goes, turning, on its locked wheels, till the road stops it
// (or flung by it: hits, called with how fast it's going)
export function knockCar(c, vx, vy, w, hits = null) {
  c.slide = { vx, vy, w, hits };
}
// for one held by its antlers, going where it's taken (actors/car-swing.js): is there room for it, its tyres dragging, what it
// goes through, and where it stands
export const carFits = (c, x, y, a) => fits(c, x, y, a);
export function dragCar(c) {
  drag(c, Math.cos(c.a), Math.sin(c.a), ...carHalf(c));
  if (thr('carDrag', 170)) noise(0.22, 0.1, 900, 300, 'bandpass', 0, spat(c.x, c.y));
}
export function carBreaks(c, ux, uy) {
  for (let ty = Math.floor((c.y - 40) / TILE); ty <= (c.y + 40) / TILE; ty++)
    for (let tx = Math.floor((c.x - 40) / TILE); tx <= (c.x + 40) / TILE; tx++) {
      if (tx < 3 || ty < 3 || tx > MW - 4 || ty > MH - 4) continue;
      const i = ty * MW + tx;
      if (grid[i] && ttype[i] === 9) breakTile(i, false, ux, uy);
    }
  for (const t of trees)
    if (!t.fall && grid[t.ty * MW + t.tx] && ttype[t.ty * MW + t.tx] === 3 && d2(c.x, c.y, t.x, t.y) < 32 * 32)
      fellTree(t, Math.abs(ux) > 0.25 ? ux : t.x - c.x || 1);
}
export const carStands = c => reseat(c);
function slideCar(c, dt) {
  const K = c.slide,
    k = Math.exp(-2.6 * dt),
    x = c.x + K.vx * dt,
    y = c.y + K.vy * dt,
    a = c.a + K.w * dt;
  if (fits(c, x, y, a)) (c.x = x), (c.y = y), (c.a = a);
  else (K.vx *= 0.3), (K.vy *= 0.3), (K.w *= -0.2);
  K.vx *= k;
  K.vy *= k;
  K.w *= k;
  if (K.hits) K.hits(c, K.vx, K.vy);
  dragCar(c);
  if (Math.hypot(K.vx, K.vy) > 8) return;
  c.slide = null;
  reseat(c);
}
// the squares of the map under it, once it has moved
export const seatCar = c => reseat(c);
function reseat(c) {
  carMoved();
  occDirty();
  const n = cars.indexOf(c);
  for (let ty = Math.floor(c.y / TILE) - 3; ty <= c.y / TILE + 3; ty++)
    for (let tx = Math.floor(c.x / TILE) - 3; tx <= c.x / TILE + 3; tx++) {
      if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) continue;
      const i = ty * MW + tx,
        under = inCarPt((tx + 0.5) * TILE, (ty + 0.5) * TILE);
      if (grid[i] && ttype[i] === 6 && !under) {
        grid[i] = ttype[i] = 0;
        if (carAt[i] === n) carAt[i] = -1;
      } else if (!grid[i] && under) {
        grid[i] = 1;
        ttype[i] = 6;
        carAt[i] = n;
      }
    }
  GS.flowTile = -1;
}
// its tyres drag, all four of them, each a black streak drawn out behind it as it goes; where it turns, the next one is
// begun from the end of the last
function drag(c, C, S, hl, hw) {
  const on = !!c.skid && GS.time - c.skid.t < 0.4;
  if (!on) c.skid = { x: c.x, y: c.y, w: [] };
  const K = c.skid;
  K.t = GS.time;
  if (Math.hypot(c.x - K.x, c.y - K.y) > 5) {
    K.x = c.x;
    K.y = c.y;
    reseat(c);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i < 2 ? 0.62 : -0.62) * hl,
      b = (i % 2 ? -0.8 : 0.8) * hw,
      x = c.x + C * a - S * b,
      y = c.y + S * a + C * b;
    let w = K.w[i];
    const turned = w && w.m && Math.abs(angDiff(w.m.rot, Math.atan2(y - w.y, x - w.x))) > 0.07;
    if (!w || turned || (w.m && w.m.life < 40)) w = K.w[i] = { x: w ? w.ex : x, y: w ? w.ey : y, m: null };
    w.ex = x;
    w.ey = y;
    const L = Math.hypot(x - w.x, y - w.y);
    if (L < 1.5) continue;
    if (!w.m) w.m = decal(R.pixel, x, y, 1, [0.02, 0.02, 0.022, 0.42], [0, 0, 0], 60);
    w.m.x = (x + w.x) / 2;
    w.m.y = (y + w.y) / 2;
    w.m.rot = Math.atan2(y - w.y, x - w.x);
    w.m.s = L / 4;
    w.m.ky = 4.4 / L;
  }
}
// one shoulders a car along: 0 if it isn't against it, 1 if the car gives, 2 if it can't be moved (jammed against a wall
// or another car)
function shoveCar(e, c, dt) {
  const [hl, hw] = carHalf(c),
    C = Math.cos(c.a),
    S = Math.sin(c.a),
    dx = e.x - c.x,
    dy = e.y - c.y,
    u = dx * C + dy * S,
    v = -dx * S + dy * C,
    r = e.r * 0.62,
    qu = clamp(u, -hl, hl),
    qv = clamp(v, -hw, hw),
    gap = Math.hypot(u - qu, v - qv);
  if (gap >= r) return 0;
  // pushed the way it's walking, and off to whichever side it's already on
  const sp = Math.hypot(e.vx, e.vy) || 1,
    fx = e.vx / sp,
    fy = e.vy / sp,
    out = Math.hypot(dx, dy) || 1,
    px = fx * 0.75 - (dx / out) * 0.45,
    py = fy * 0.75 - (dy / out) * 0.45,
    ahead = -(dx * fx + dy * fy); // (behind it already: let go of it)
  if (ahead < -hw) return 0;
  const k = (c.truck ? 0.35 : 1) * CAR.v * clamp((r - gap) / 10, 0.25, 1) * clamp(sp / (70 * GK), 0.2, 1) * dt,
    // where it's leaning on it, off the car's middle: that end swings round
    tq = ((qu * C - qv * S) * py - (qu * S + qv * C) * px) / hl,
    da = clamp(tq, -1, 1) * CAR.turn * (c.truck ? 0.3 : 1) * dt * clamp((r - gap) / 10, 0.25, 1);
  let moved = false;
  if (fits(c, c.x + px * k, c.y + py * k, c.a + da)) (c.x += px * k), (c.y += py * k), (c.a += da), (moved = true);
  else if (fits(c, c.x, c.y, c.a + da)) (c.a += da), (moved = true);
  else {
    // parked up against another: the two of them go together, slower
    const h = k * 0.6,
      o = cars.find(
        o => o !== c && !o.truck && d2(o.x, o.y, c.x, c.y) < 110 * 110 && fits(c, c.x + px * h, c.y + py * h, c.a, o)
      );
    if (o && fits(o, o.x + px * h, o.y + py * h, o.a, c)) {
      for (const w of [c, o]) (w.x += px * h), (w.y += py * h);
      const [l, w] = carHalf(o);
      o.shoved = GS.time;
      drag(o, Math.cos(o.a), Math.sin(o.a), l, w);
      moved = true;
    }
  }
  if (!c.shoved || GS.time - c.shoved > 0.7) {
    sfx.crunch(c.x, c.y);
    shake(0.18);
    sparks(e.x - dx * 0.4, e.y - dy * 0.4, [1, 0.85, 0.5], 10, 240);
    chips(e.x - dx * 0.4, e.y - dy * 0.4, 6, [0.5, 0.55, 0.6], 3, 220);
  }
  c.shoved = GS.time;
  c.jvx = (c.jvx || 0) + rand(-1, 1) * 260 * dt;
  c.jvy = (c.jvy || 0) + rand(-1, 1) * 260 * dt;
  if (!moved) return 2;
  drag(c, C, S, hl, hw);
  if (thr('carDrag', 170)) noise(0.22, 0.1, 900, 300, 'bandpass', 0, spat(c.x, c.y));
  return 1;
}
// ---------- a car, in the way ----------
// However hard it leans, it never goes into one. It used to walk on through a car that couldn't move, or moved slower
// than it walks, and ran through any car in a charge as if it weren't there. A car it can't shift it goes round, by the end
// nearer the way it's going; flat out, it slams into it and pulls up there
const CARBODY = 16, // (how near its middle comes to a car's side: the breadth of its body)
  FAST = { charge: 1, sprint: 1, rush: 1 };
const AT = { x: 0, y: 0, vx: 0, vy: 0 };
// stuck: the car won't move; gives: it's being thrown aside by a charge, and doesn't stop it
function offCars(e, dt, stuck, gives = false) {
  if (GS.time < (e.thruT || 0)) return;
  AT.x = e.x;
  AT.y = e.y;
  AT.vx = AT.vy = 0;
  if (!offCar(AT, CARBODY)) return;
  const dx = AT.x - e.x,
    dy = AT.y - e.y,
    d = Math.hypot(dx, dy);
  if (d < 0.01) return;
  const sp = Math.hypot(e.vx, e.vy),
    nx = dx / d,
    ny = dy / d,
    k = Math.min(1, Math.max(2.5, sp * dt * 1.5) / d), // (come down inside one, it's eased out of it, not snapped)
    into = -(e.vx * nx + e.vy * ny) / (sp || 1); // (1: head on)
  e.x += dx * k;
  e.y += dy * k;
  if (FAST[e.st]) {
    if (into > 0.5 && !gives && !(e.bait && near(e, e.bait.x, e.bait.y, 90))) slam(e, nx, ny); // (the car it's after: bossCharge)
    return;
  }
  e.wgN = 0; // (it's only a car: not wedged in a building, enemy-ai.js giantWedge)
  if (into < 0.15 || !stuck) return;
  // round it: along its side, one way till it's by; if that way is shut too, the other
  if (!e.rnd || GS.time - e.rnd.at > 0.5) {
    const P = GS.P,
      s = -ny * (P.x - e.x) + nx * (P.y - e.y);
    e.rnd = { s: s < 0 ? -1 : 1, t: 0, x: e.x, y: e.y, n: 0 };
  }
  const R = e.rnd;
  R.at = GS.time;
  e.x += -ny * R.s * sp * into * dt;
  e.y += nx * R.s * sp * into * dt;
  if ((R.t += dt) < 1) return;
  if (Math.hypot(e.x - R.x, e.y - R.y) < sp * 0.35) {
    R.s = -R.s;
    if (++R.n > 3) {
      e.thruT = GS.time + 2; // (cars and walls on every side of it: over them it goes, as nothing else would get it out)
      e.rnd = null;
      return;
    }
  }
  R.t = 0;
  R.x = e.x;
  R.y = e.y;
}
// flat out into a car: the car rocks on its springs and takes it, the giant stops dead
function slam(e, nx, ny) {
  if (GS.time - (e.slamT ?? -9) < 0.5) return;
  e.slamT = GS.time;
  const x = e.x - nx * CARBODY,
    y = e.y - ny * CARBODY;
  let c = null,
    bd = 1e9;
  for (const o of cars) {
    const d = d2(o.x, o.y, x, y);
    if (d < bd) (bd = d), (c = o);
  }
  if (c && bd < 70 * 70) {
    c.jvx = (c.jvx || 0) - nx * 170;
    c.jvy = (c.jvy || 0) - ny * 170;
    c.jva = (c.jva || 0) + rand(-0.3, 0.3);
    if (!c.engine) damageCar(c, c.max * 0.25); // (his own Engine 4 is made of more than that)
  }
  sparks(x, y, [1, 0.9, 0.6], 16, 320);
  chips(x, y, 8, [0.75, 0.85, 0.9], 3, 260);
  dust(x, y, 5, 60, 1, 0.8);
  sfx.crunch(x, y);
  shake(0.35);
  if (e.st !== 'sprint') e.stT = 0; // (it ends there: queen.js, bossCharge; Patient Zero's own bolt reels: bossSprint)
}
// ---------- the giants ----------
const near = (e, x, y, r) => d2(e.x, e.y, x, y) < r * r;
export function trampleTick(dt) {
  fallTick(dt);
  droppedTick(dt);
  for (const c of cars) if (c.slide) slideCar(c, dt);
  if (GS.state !== 'play') return;
  for (const e of GS.enemies) {
    if (
      !e.big ||
      e.dead ||
      e.fly ||
      e.st === 'stuck' ||
      e.st === 'hit' ||
      (e.hook && e.hook.p === 'in') ||
      (e.z || 0) > 10 ||
      !(e.emerge >= 1) ||
      e.cine ||
      e.dormant
    )
      continue;
    const sp = Math.hypot(e.vx || 0, e.vy || 0);
    if (sp < 12 * GK) {
      if (!e.chase && !e.unw) offCars(e, dt, false); // (stopped, or come down, against one)
      continue;
    }
    const ux = e.vx / sp,
      uy = e.vy / sp,
      r = e.r * 0.8;
    for (let ty = Math.floor((e.y - r) / TILE); ty <= Math.floor((e.y + r) / TILE); ty++)
      for (let tx = Math.floor((e.x - r) / TILE); tx <= Math.floor((e.x + r) / TILE); tx++) {
        if (tx < 3 || ty < 3 || tx > MW - 4 || ty > MH - 4) continue;
        const i = ty * MW + tx;
        if (grid[i] && ttype[i] === 9) breakTile(i, false, ux, uy);
      }
    for (const t of trees)
      if (!t.fall && grid[t.ty * MW + t.tx] && ttype[t.ty * MW + t.tx] === 3 && near(e, t.x, t.y, r + 4))
        fellTree(t, Math.abs(ux) > 0.25 ? ux : t.x - e.x || 1);
    for (const f of fires)
      if (!f.tip && near(e, f.x, f.y, r + 2)) {
        const a = Math.atan2(uy, ux) + clamp(angDiff(Math.atan2(uy, ux), Math.atan2(f.y - e.y, f.x - e.x)), -0.9, 0.9);
        f.tip = { t: 0, fa: a, ux: Math.cos(a), uy: Math.sin(a) };
        open(Math.floor(f.x / TILE), Math.floor(f.y / TILE));
        sparks(f.x + Math.cos(a) * 9, f.y + Math.sin(a) * 9 - 6, [1.6, 0.7, 0.2], 26, 260, a, 0.9);
        smoke(f.x, f.y - 6, 4, 40, true);
        sfx.crunch(f.x, f.y);
      }
    // a power box or a pump: it blows as he breaks it, and what's left goes over
    crushCrystals(e.x, e.y, r - 6);
    for (const c of crystals)
      if (c.wreck && !c.over && near(e, c.x, c.y, r + 8)) {
        boxFelled(c, ux, uy);
        open(Math.floor(c.x / TILE), Math.floor(c.y / TILE));
      }
    const chased = e.chase; // (down the road after the truck, it knocks them aside as it runs: chase.js)
    let held = 0;
    // (Roadkill after a screaming car throws any other out of its way: bossCharge)
    const plow = e.st === 'charge' && e.bait && !e.bait.dead;
    if (plow || !FAST[e.st])
      for (const c of cars) {
        if (c === (plow && e.bait) || !near(e, c.x, c.y, e.r + (c.truck ? 64 : 44))) continue;
        const h = shoveCar(e, c, plow ? dt * 3 : dt);
        held = Math.max(held, h && c.truck ? 2 : h); // (a truck gives an inch at a time: it goes round one)
      }
    if (!plow && (held === 1 || (held && chased))) {
      // it leans into it: slower while it has a car against it
      e.x -= e.vx * dt * 0.4;
      e.y -= e.vy * dt * 0.4;
    }
    if (!chased && !e.unw) offCars(e, dt, held !== 1, plow && held === 1);
  }
}

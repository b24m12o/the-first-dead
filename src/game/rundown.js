/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Running Roadkill down, on the run for the bridge (chase.js). Bullets don't stop it, so it's done with the truck. Three
// times along the road it gets round in front and stands in the way, and the driver stops. Beside it there's a parked
// car: shoot that, its alarm goes, and the thing turns on it and is stuck in it by the antlers, side on across the road
// (actors/stuck.js). The driver backs up, puts his foot down and runs it over. Shot as the truck comes up to it, there's
// no stop at all: he goes straight through. Left standing there, it works the truck over until it's wrecked.
// The cars have stood by the road since you got to the place, like the roadblock: the same ones all through
import { GS } from '../core/gs.js';
import { angDiff, clamp, d2, rand } from '../core/util.js';
import { MH, MW, TILE, cars, fires, lamps } from '../world/map.js';
import { blockPt, solidPt } from '../world/nav.js';
import { dust, shake } from '../render/effects.js';
import { hexTint } from '../render/blocks.js';
import { seatCar } from '../world/trample.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { killEnemy } from './combat.js';
import { parkGate } from './chase-scene.js';
import { STUCK, baitCar, caught, goHook, runDown } from '../actors/stuck.js';

// gap: how far on from where the truck stops the car is, off: how far to the side of its line; front: how long before
// that it starts to get round in front; first, last: where the first stop is, and the last, from the road's end; apart:
// open road between two of them; back: how far he backs up, and the speeds he does it all at (px/s, and /s)
export const RUNOVER = { gap: 178, off: 82, front: 250, first: 540, last: 400, apart: 400, back: 74, backV: 100, goV: 300, acc: 430, after: 120 }; // prettier-ignore
const TLH = 63; // (the truck's half length, and its ram's nose past that)
export const DRUM_IN = 440; // from how far off the drum in a roadblock is pointed out
const HEED = [0, 1.4, 2.8]; // how long an alarm screams before it turns on the car, by how often it's been run down

// ---- where ----
const at = (path, s) => {
  s = clamp(s, 0, path.len);
  let k = 1;
  while (k < path.L.length - 1 && path.L[k] < s) k++;
  const [ax, ay] = path.pts[k - 1],
    [bx, by] = path.pts[k],
    f = (s - path.L[k - 1]) / Math.max(1e-6, path.L[k] - path.L[k - 1]);
  return [ax + (bx - ax) * f, ay + (by - ay) * f, Math.atan2(by - ay, bx - ax)];
};
// (the way the road goes there, by a stretch of it: it's drawn in short lengths)
const lie = (path, s) => {
  const [ax, ay] = at(path, s - 45),
    [bx, by] = at(path, s + 45);
  return Math.atan2(by - ay, bx - ax);
};
// a car can stand there, by a straight enough bit of the road, with room for what's to happen beside it
function spot(path, s, side, off, B, far) {
  const cs = s + RUNOVER.gap,
    [x, y] = at(path, cs),
    a = lie(path, cs),
    c = Math.cos(a),
    n = Math.sin(a),
    P = (u, v) => [x + c * u - n * v * side, y + n * u + c * v * side];
  for (let q = s - RUNOVER.back; q <= cs + 90; q += 24) if (Math.abs(angDiff(lie(path, q), a)) > 0.6) return null;
  if (B && B.s - s > -190 && B.s - s < 380) return null; // (not on top of the roadblock)
  const [cx, cy] = P(0, off);
  if (cx < 5 * TILE || cy < 5 * TILE || cx > (MW - 5) * TILE || cy > (MH - 5) * TILE || (far && !far(cx, cy))) return null; // prettier-ignore
  for (const u of [-46, -23, 0, 23, 46]) for (const v of [-25, 0, 25]) if (blockPt(...P(u, off + v))) return null;
  for (const u of [-24, 0, 24]) for (const v of [-62, -35, 0, 35]) if (blockPt(...P(u, v))) return null; // (where it stands)
  if (cars.some(o => d2(o.x, o.y, cx, cy) < 115 ** 2)) return null;
  if (fires.some(f => d2(f.x, f.y, cx, cy) < 60 ** 2) || lamps.some(l => d2(l.bx, l.by, cx, cy) < 50 ** 2)) return null;
  return { s, side, x: cx, y: cy, a };
}
// three cars by the road he'll take, or as many as there's room for (have: the stops there are already, by their s):
// one early, one near the end, one between them, each as near where it's wanted as it can be, and then anywhere at all
export function parkCars(path, B, have = [], far = null) {
  const R = RUNOVER,
    end = path.len - R.last,
    got = have.slice(),
    add = (lo, hi, want) => {
      const L = [];
      for (let s = lo; s <= hi; s += 20) if (got.every(g => Math.abs(g - s) >= R.apart)) L.push(s);
      L.sort((p, q) => Math.abs(p - want) - Math.abs(q - want));
      for (const s of L)
        for (const off of [R.off, R.off + 16])
          for (const side of s % 40 ? [1, -1] : [-1, 1]) {
            const k = spot(path, s, side, off, B, far);
            if (!k) continue;
            put(k);
            return got.push(k.s);
          }
    };
  const lo = R.first - 120;
  if (got.length < 3) add(end - 260, end + 40, end);
  if (got.length < 3) add(lo, R.first + 240, R.first);
  while (got.length < 3 && add(lo, end + 40, (R.first + end) / 2));
}
const LOOKS = [['car', '#7c2f28'], ['wagon', '#6f7f86'], ['hatchback', '#9a8a5c'], ['suv', '#3f5a4c'], ['car', '#b9b4a6']]; // prettier-ignore
function put(k, road = true) {
  const [body, col] = LOOKS[Math.floor(Math.abs(k.x * 3 + k.y)) % LOOKS.length],
    c = {
      x: k.x,
      y: k.y,
      tx: Math.floor(k.x / TILE),
      ty: Math.floor(k.y / TILE),
      a: k.a + (Math.random() < 0.5 ? Math.PI : 0) + rand(-0.16, 0.16),
      body,
      col,
      tint: hexTint(col),
      hp: 320,
      max: 320,
      dead: false,
      burnt: false,
      truck: false,
      police: false,
      tanker: false,
      rig: false,
      fire: 0,
      char: 0,
      hasAlarm: false,
      alarmUsed: false,
      alarm: 0,
      road, // (one of these)
    };
  cars.push(c);
  seatCar(c);
  return c;
}
// the place is laid out: the car it comes on through (chase-scene.js), and then the three
export function parkRoad(path, B) {
  parkGate(path, at, put);
  parkCars(path, B);
}
// boarding: where it'll stop him, from how the cars stand now. Any that has burnt out or been shoved off since has
// another for it, somewhere on the road you can't see from here
export function setStands(path, B, far) {
  const find = () =>
      cars
        .filter(c => c.road && baitCar(c))
        .map(car => {
          let s = 0,
            bd = 1e18;
          for (let q = 0; q < path.len; q += 8) {
            const [x, y] = at(path, q),
              d = d2(x, y, car.x, car.y);
            if (d < bd) (bd = d), (s = q);
          }
          const [x, y] = at(path, s),
            a = lie(path, s),
            v = -Math.sin(a) * (car.x - x) + Math.cos(a) * (car.y - y),
            side = Math.sign(v) || 1;
          return { car, s: s - RUNOVER.gap, x, y, a, nx: -Math.sin(a) * side, ny: Math.cos(a) * side, off: Math.abs(v), done: false }; // prettier-ignore
        })
        .filter(k => k.off > 58 && k.off < 125 && k.s > 380 && k.s < path.len - 300)
        .sort((p, q) => p.s - q.s),
    L = find();
  if (L.length >= 3) return L;
  parkCars(path, B, L.map(k => k.s), far); // prettier-ignore
  return find();
}

// ---- the stands ----
export const stand = () => {
  const C = GS.RUN && GS.RUN.chase;
  return (C && C.stands.find(k => !k.done)) || null;
};
// caught on a wall or a fence beside the road on its way to (x, y) (running, and getting nowhere for a second): it gets
// back onto the road and comes along that, and then past the truck on its other side. Without it it could stand behind
// a hedge for good, with the truck waiting for it. Nothing when it isn't caught
const roadAt = (path, x, y) => {
  let s = 0,
    bd = 1e18;
  for (let q = 0; q < path.len; q += 12) {
    const [px, py] = at(path, q),
      d = d2(px, py, x, y);
    if (d < bd) (bd = d), (s = q);
  }
  return s;
};
export function byRoad(e, x, y) {
  const T = GS.truck,
    r = T.ride,
    t = GS.time,
    G = e.snag || (e.snag = { t, x: e.x, y: e.y, road: 0, side: 0, sideT: 0 });
  if (t - G.t > 1) {
    if (t - G.t < 1.3 && d2(e.x, e.y, G.x, G.y) < 16 ** 2 && d2(x, y, e.x, e.y) > 60 ** 2) {
      G.road = t + 4;
      G.side = sideOf(e, T);
      G.sideT = t + 9;
    }
    G.t = t;
    G.x = e.x;
    G.y = e.y;
  }
  if (t > G.road) return null;
  const s = roadAt(r.path, e.x, e.y),
    back = r.s - TLH - 50,
    to = at(r.path, s < r.s + TLH ? Math.min(s + 80, Math.max(0, back)) : s + 80 * Math.sign(roadAt(r.path, x, y) - s));
  if (d2(to[0], to[1], e.x, e.y) < 36 ** 2) return (G.road = 0), null;
  return to;
}
// the side of the truck it goes by: the one it's on, or the other if that one was shut to it
const sideNow = (e, T) => (-(e.x - T.x) * Math.sin(T.a) + (e.y - T.y) * Math.cos(T.a) < 0 ? -1 : 1);
const sideOf = (e, T) => -passSide(e, T);
export const passSide = (e, T) => (e.snag && e.snag.sideT > GS.time ? e.snag.side : sideNow(e, T));
// round the truck, not through it: the next point on the way to (x, y)
export function roundTruck(e, x, y) {
  const T = GS.truck;
  if (!T || !T.ride) return [x, y];
  const by = byRoad(e, x, y);
  if (by) return by;
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = (e.x - T.x) * c + (e.y - T.y) * s,
    v = -(e.x - T.x) * s + (e.y - T.y) * c,
    u1 = (x - T.x) * c + (y - T.y) * s;
  if (u > TLH + 34 || u1 < u) return [x, y];
  const shut = e.snag.sideT > GS.time,
    sd = (shut ? e.snag.side : Math.abs(v) < 14 ? -(x - T.x) * s + (y - T.y) * c : v) < 0 ? -1 : 1,
    w = sd * 72,
    k = Math.abs(v) < 58 && u > -TLH - 40 ? u + 20 : Math.min(u + 130, TLH + 60); // (out to the side first, then along it)
  return [T.x + c * k - s * w, T.y + s * k + c * w];
}
// one frame of it, before the truck moves (chase.js). e: Roadkill, up and about, or null. say: the driver shouts
export function tickStands(dt, T, r, e, say) {
  const C = GS.RUN.chase;
  // the cars it'll be done with: nothing burns or blows them up on the way there (a tanker, the drum, a stray tyre)
  for (const k of C.stands) if (!k.done && !k.car.spent) (k.car.held = true), (k.car.fire = 0);
  if (C.stands.some(k => !k.done && k.car.dead)) C.stands = C.stands.filter(k => k.done || !k.car.dead);
  const K = stand();
  C.front = C.hold = false;
  if (!e || !K || T.stall || GS.state !== 'play') return;
  const c = K.car;
  // only the next one's alarm is live: it's the one that's marked (ui/markers.js)
  for (const k of C.stands) k.car.hasAlarm = k === K && !k.car.alarmUsed;
  if (c.alarmUsed && !(c.alarm > 0) && !c.spent) c.alarmUsed = false; // (it died before the thing got to it: again)
  C.front = r.s > K.s - RUNOVER.front;
  C.hold = C.front && r.s >= K.s - 14 && !C.ram;
  if (C.hold && !K.told) {
    K.told = true;
    showStreak('It blocks the road', 'Shoot the car beside it · the alarm pulls it in', true, () => !K.rang && !K.done);
    say(['block', 'again', 'last'][Math.min(2, C.runs)]);
  }
  if (c.alarm > 0 && !caught(e) && e.st !== 'hook') {
    c.alarm = Math.max(c.alarm, 3);
    K.rang = K.rang ?? C.t; // (the second time it's slower to fall for it, the third time slower still: it goes on at the cab)
    if (C.t - K.rang >= HEED[Math.min(2, C.runs)] && (e.st === 'move' || e.st === 'act')) goHook(e, c, c.x - K.nx * (STUCK.head + 50), c.y - K.ny * (STUCK.head + 50)); // prettier-ignore
  }
  if (e.st === 'stuck' && e.hook.car === c && !C.ram) {
    if (!K.caught) {
      K.caught = true;
      showStreak('It is stuck in the car', 'Hold on · he runs it down', true, () => !K.done);
    }
    // standing there, he backs up for it; still coming, he just keeps going
    const room = K.s - r.s;
    if (room < 14) C.ram = { k: K, st: 'wait', t: 0 };
    else if (room < 150) C.ram = { k: K, st: 'go', t: 0 };
    if (C.ram) say('ram');
  }
  if (C.ram && e.st !== 'stuck') C.ram = null;
}
// lying in the road with the truck coming on: it's shouldered off to the side it lies to, not driven through
export function shoulder(e, T, dt) {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = (e.x - T.x) * c + (e.y - T.y) * s,
    v = -(e.x - T.x) * s + (e.y - T.y) * c;
  if (!e.tum || e.tum.t < 0.3 || Math.abs(u) > TLH + 42 || Math.abs(v) > 66 || T.ride.v < 15) return;
  const w = (v < 0 ? -1 : 1) * Math.min(170, 50 + (66 - Math.abs(v)) * 5) * dt,
    x = e.x - s * w,
    y = e.y + c * w;
  if (solidPt(x - s * Math.sign(w) * 24, y + c * Math.sign(w) * 24)) return;
  e.x = x;
  e.y = y;
  if (Math.random() < 0.4) dust(e.x, e.y, 1, 60, 1.2, 0.8);
  if (e.tum.hit) return;
  e.tum.hit = true;
  sfx.thump(e.x, e.y);
  sfx.crunch(e.x, e.y);
  shake(0.25);
}
// the truck on its way back for a run at it, and the run: what moves it, for as long as that takes (journey.js)
export function ramDrive(dt, T, r, honk) {
  const C = GS.RUN.chase,
    R = C && C.ram;
  if (!R) return false;
  const G = RUNOVER,
    e = GS.boss;
  if (!e || e.dead || T.stall) return (C.ram = null), false;
  R.t += dt;
  if (R.st === 'wait') {
    r.v = 0;
    if (R.t < 0.25) return true;
    R.st = 'back';
    R.to = r.s - G.back;
  }
  if (R.st === 'back') {
    const left = r.s - R.to;
    r.v = -Math.min(G.backV, 20 + left * 5, 40 + (R.t - 0.25) * 400);
    r.s += r.v * dt;
    if (left > 1.5 && R.t < 1.7) return true;
    R.st = 'go';
    R.t = 0;
    r.v = 0;
    honk(1);
  }
  r.v = Math.min(G.goV, Math.max(0, r.v) + G.acc * dt);
  r.s += r.v * dt;
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = (e.x - T.x) * c + (e.y - T.y) * s;
  if (u > TLH + 27) return true;
  // and over it goes
  const K = R.k,
    left = C.stands.filter(k => !k.done).length,
    dead = runDown(e, c, s, K.nx, K.ny, (e.maxHp * (left - 1)) / C.stands.length, left <= 1);
  K.done = true;
  C.ram = null;
  C.runs = (C.runs || 0) + 1;
  C.signBack = GS.time + 4.5;
  C.atkT = Math.max(C.atkT, 2.5);
  T.flash = 0.18;
  r.v = G.after;
  if (dead) {
    C.body = e;
    killEnemy(e, 999, 'truck', c, s);
    C.say('flat');
  } else
    showStreak('The truck hit it', `It is getting up · hit it ${left > 2 ? 'two more times' : 'one more time'}`, true);
  sfx.signClang(e.x, e.y);
  return true;
}
// wrecks across the road ahead, and the fuel drum among them that's to be shot: the next thing to do, unless there's a
// car to be rid of it with before them (chase.js)
export function drumMark() {
  const T = GS.truck,
    r = GS.RUN && GS.RUN.chase && GS.P.ride && T && T.ride,
    B = r && r.block;
  if (!B || !(B.hp > 0) || !B.drum || B.drum.dead || B.s - r.s > DRUM_IN) return null;
  const K = stand();
  return K && K.s < B.s && baitUp() ? null : B.drum;
}
// what the car's for, on the screen: only while it's wanted
export const baitMark = () => (drumMark() ? null : baitUp());
function baitUp() {
  const C = GS.RUN && GS.RUN.chase,
    K = stand(),
    e = GS.boss;
  if (!C || !K || !GS.P.ride || !e || e.dead || caught(e) || K.car.alarm > 0 || K.car.spent) return null;
  const r = GS.truck.ride;
  return r.s > K.s - 330 ? K.car : null;
}
export const roadLine = k => {
  const K = stand(),
    e = GS.boss;
  if (drumMark()) return `Truck ${k}% · shoot the fuel drum to clear the road`;
  if (!K || !e || e.dead) return null;
  if (e.st === 'stuck') return `Truck ${k}% · it is stuck · he runs it down`;
  if (K.car.alarm > 0) return e.st === 'hook' ? `Truck ${k}% · it’s after the car alarm` : `Truck ${k}% · the alarm is on · it will turn on the car`; // prettier-ignore
  if (GS.RUN.chase.hold || baitMark()) return `Truck ${k}% · shoot the parked car to set off its alarm`;
  return null;
};

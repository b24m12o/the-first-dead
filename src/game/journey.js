/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The campaign: fifteen nights on the road from Dead Acre to the County Hospital, a night or a few at each stop
// (route.js). When it's time to move on, the dawn doesn't run out. Either you walk out through the checkpoint at the end
// of the road, coming in through the next place's; or you leave by truck: there is one shut
// in a garage on the west side, with a dry tank (that's why nobody drove off in it). You find fuel cans round the
// place, bring them to the garage, the door goes up and it pulls out, and you climb into the back and ride the
// mounted gun east across the map while the dead come at it. (The last one has fuel and a cold engine: you hold the
// garage while the driver cranks it.) The dead that heard the
// night's fight drift in while you make your way out. The whole run goes with you: gear, guns, ammo, traps, your
// people and your level.
import { fuelFewer } from './rampjob.js';
import { GS } from '../core/gs.js';
import { CAN_K, GK, TILT } from '../core/scale.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, d2, damp, lerp, pick, rand } from '../core/util.js';
import { GARAGE, MH, MW, ROAD, RY, TILE, WH, WW, cars, fires, grid, isWall, lamps, ttype } from '../world/map.js';
import { breakTile, standable } from '../world/physics.js';
import { pullField, pullTo } from './gadgets.js';
import { ZOOM, addLight, viewH, viewW } from '../render/sprites.js';
import { CLING, RIG_NOSE, rigNose } from './truck-dims.js';
import { atCab, cabHold, cabSpeedK, cabStart, tickCab } from './cab.js';
import { noise, playS, thr, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { chips, dust, flashLight, floatText, part, shake, sparks } from '../render/effects.js';
import { makeEnemy } from '../actors/enemies.js';
import { freeSpot, makeSurvivor } from '../actors/backups.js';
import { bringers, pourer } from '../actors/posts.js';
import { npcSay } from '../audio/barks.js';
import { smoke } from '../world/fire.js';
import { ramWay, roadMouth } from '../world/edge.js';
import { atWayOut, clearPass, outX, startIn, startOut, tickPass } from './passage.js';
import { isPit } from '../world/layouts.js';
import { DRIVER } from '../audio/hero-lines.js';
import { mouse, moveInput } from '../core/input.js';
import { opt } from '../core/settings.js';
import { S, cam } from './state.js';
import { hurtEnemy, hurtPlayer } from './combat.js';
import { blockPt, carHalf, flow, los, query, reachPt, solidPt, wreckPose } from '../world/nav.js';
import { STOPS, stopAt } from './route.js';
import { deedCans, deedSteel } from './deeds.js';
import { spanStays } from './drawbridge.js';
import { parkRoad, ramDrive } from './rundown.js';
import { CHASE, chaseSpeedK, chaseStop, endChase, startChase, tickChase } from './chase.js';
import { muzzleOf } from '../actors/player-weapons.js';
import { CAN_MID, carTop, pickTurn, pourU, slerpR } from '../render/fig3d.js';
import { GUN_U, LADDER, climbAt } from '../render/ladder.js';
import { TGUN, gunTurn, holdOf, setTruckGun, truckGunShot } from './truckgun.js';

export const journeyOn = () => !!(GS.RUN && GS.RUN.journey && !GS.RUN.hm && !GS.RUN.practice);
export const stopNow = () => (GS.RUN && Number.isInteger(GS.RUN.stop) ? GS.RUN.stop : stopAt(GS.wave + 1));
// how you leave after this night, if this is the place's last one: 'foot' or 'truck'
export const leaveAfter = w => {
  if (!journeyOn()) return null;
  const s = STOPS[stopNow()];
  return s && s.to === w && s.leave ? s.leave : null;
};
export const leavesOnFoot = () => journeyOn() && STOPS[stopNow()]?.leave === 'foot';
export const nextStop = () => STOPS[Math.min(STOPS.length - 1, stopNow() + 1)];
export const nextName = () => nextStop().name.replace(/^The /, 'the '); // (in the middle of a sentence)

// the cab: its doorways' middle along it, how far out you stand to get in, how far in the seats are, its floor's height;
// and the filler necks, one on each flank, up from the tanks slung under the box (tools/mesh/vehicles.mjs)
export const CAB = { u: 43, out: 32, in: 6, floor: 9 },
  FILLER = { u: -12, v: 23.6, z: 17 };
const smooth = x => x * x * (3 - 2 * x),
  carTop0 = T => carTop(T, -40, 0) || 30; // (the height fig3d.js lifts a climber by, at _climbZ 1)
const BOARD = 0.5, // seconds at the tailgate before you climb in
  TL = 118,
  TW_ = 44; // the box truck's length and width, as the parked ones on the map
const lo = () => 5 * TILE,
  hi = () => (MW - 5) * TILE; // the map's inner edge (as functions: this module loads before the map's sizes do)
const open = (x, y) => {
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  return tx > 1 && ty > 1 && tx < MW - 2 && ty < MH - 2 && !isWall(tx, ty);
};
const roomy = (x, y, r = 16) => open(x, y) && open(x + r, y) && open(x - r, y) && open(x, y + r) && open(x, y - r);
// a spot near one edge of the map: on the main road if there is one, else the open ground nearest the middle
// of that edge. side 1 is east, -1 west
function edgeSpot(side) {
  const xs = [];
  for (let k = 0; k < 12; k++) xs.push(side > 0 ? hi() - k * TILE : lo() + k * TILE);
  if (RY && RY.includes(30)) for (const x of xs) if (roomy(x, 30.5 * TILE, 18)) return [x, 30.5 * TILE];
  for (const x of xs)
    for (let d = 0; d < 20; d++)
      for (const sg of [1, -1]) {
        const y = WH / 2 + sg * d * TILE;
        if (roomy(x, y, 18)) return [x, y];
      }
  return null;
}
// ---- the dead that heard the fight: they come in behind you as soon as you head out, more the longer you take, so the
// walk to the next place is a retreat and never a stroll ----
export const STRAY = { first: 2.5, gap: [3.4, 1.6], max: 12 }; // the first after, the gap between them going from and to (s), how many
function stragglers(J, dt) {
  if (spanStays()) return; // (the bridge is up behind you: deeds.js)
  J.strT = (J.strT ?? STRAY.first) - dt;
  J.str = J.str || 0;
  if (J.strT > 0 || J.str >= STRAY.max) return;
  J.strT = Math.max(STRAY.gap[1], STRAY.gap[0] - J.str * 0.25);
  J.str++;
  // they come from behind you, where the night's fight was, not from the road ahead: of a few spots, the one furthest
  // from the way out
  const W = wayOut();
  let best = null,
    bd = -1;
  for (let k = 0; k < (W ? 5 : 1); k++) {
    const sp = freeSpot(560, 900, true),
      d = W ? d2(sp[0], sp[1], W.x, W.y) : 0;
    if (d > bd) {
      bd = d;
      best = sp;
    }
  }
  const [x, y] = best,
    e = makeEnemy(Math.random() < 0.8 ? 'skitter' : 'hound', x, y);
  e.emerge = 1;
  e.aw = 6;
}

// ---- the fuel run: the place hasn't gone quiet. While you hunt the cans down the dead keep coming, in knots of a few
// from somewhere out of sight, sooner and more of them the longer it takes; and a can picked up clanks (fuelRun),
// which brings a knot your way. FUEL_DEAD: the first after (s), the gap between them going from and to (s, over the
// first dozen), how many in each, how many in all (a clanking can brings its knot whatever the count); after night 8, now and then a brute among them
export const FUEL_DEAD = { first: 4, gap: [6, 2.8], group: [2, 4], max: 34 };
function fuelDead(T, dt) {
  T.fdN = T.fdN || 0;
  T.fdT = (T.fdT ?? FUEL_DEAD.first) - dt;
  if (T.fdT > 0 || T.fdN >= FUEL_DEAD.max * fuelFewer()) return; // (fewer, with the ramp's under the rock: rampjob.js)
  T.fdT = lerp(FUEL_DEAD.gap[0], FUEL_DEAD.gap[1], Math.min(1, T.fdN / 12)) * rand(0.8, 1.2);
  fuelKnot(T, 560, 860);
}
function fuelKnot(T, d0, d1, cap = FUEL_DEAD.max, more = 0) {
  const [x, y] = freeSpot(d0, d1, true),
    n = more + FUEL_DEAD.group[0] + Math.floor(Math.random() * (FUEL_DEAD.group[1] - FUEL_DEAD.group[0] + 1));
  for (let i = 0; i < n && T.fdN < cap; i++) {
    const r = Math.random(),
      kind = GS.wave >= 8 && r < 0.08 ? 'beetle' : r < 0.2 ? 'hound' : r < 0.35 ? 'mini' : 'skitter',
      e = makeEnemy(kind, x + rand(-30, 30) * GK, y + rand(-30, 30) * GK);
    e.emerge = 1;
    e.aw = 7;
    T.fdN++;
  }
}

// ---- on foot: the road out, through the checkpoint at the east edge (passage.js) ----
export function markRoadOut() {
  GS.roadOut = { x: outX(), y: roadMouth('e').c, t: 0 };
}
export function roadOutLive() {
  return !!(GS.roadOut && !GS.roadOut.gone);
}
function tickRoadOut(dt, onLeave) {
  const O = GS.roadOut,
    P = GS.P;
  O.t += dt;
  if (P.hp > 0 && !(P.dashT > 0) && atWayOut(P)) {
    O.gone = true;
    startOut(fade, onLeave);
    return;
  }
  stragglers(O, dt);
}

// ---- the truck ----
export function truckLive() {
  return !!(GS.truck && !GS.truck.gone);
}
// where it can pull up: along the main road from whichever end leaves it a clear run to a spot a fair walk from
// you, or, on ground with no road through it, parked out of sight in the open
export function callTruck(now = false) {
  if (GARAGE && !GARAGE.open && !now) return garageTruck();
  const P = GS.P,
    row = RY && RY.includes(30) ? 30 : null;
  let t = null;
  if (row !== null) {
    const y = (row + 0.5) * TILE,
      clear = (x0, x1) => {
        const a = clamp(Math.min(x0, x1), TILE / 2, WW - TILE / 2),
          b = clamp(Math.max(x0, x1), TILE / 2, WW - TILE / 2);
        for (let x = a; x <= b; x += TILE / 2)
          for (const dy of [-14, 14]) if (isWall(Math.floor(x / TILE), Math.floor((y + dy) / TILE))) return false;
        return true;
      }; // the lane from the map's edge to the spot, inside the map
    for (const side of P.x < WW / 2 ? [1, -1] : [-1, 1]) {
      const edge = side > 0 ? (MW - 4.5) * TILE : 4.5 * TILE; // in from just inside the map's edge, well off screen
      let stop = clamp(P.x + side * rand(440, 560), lo(), hi());
      if (Math.abs(stop - P.x) < 300) continue;
      while (stop > lo() && stop < hi() && !clear(edge, stop - side * (TL / 2 + 10))) stop += side * TILE; // something on the road: pull up on the near side of it
      if (stop <= lo() || stop >= hi() || !clear(edge, stop - side * (TL / 2 + 10))) continue;
      t = { x: now ? stop : edge, y, a: side > 0 ? Math.PI : 0, stopX: stop, v: now ? 0 : 260, drive: !now };
      break;
    }
  }
  if (!t) {
    const [x, y] = freeSpot(380, 620, !now);
    t = { x, y, a: rand(0, TAU), stopX: x, v: 0, drive: false, parked: true };
  }
  GS.truck = Object.assign(t, {
    truck: true,
    armored: true, // (made ready for the dead: its model, fig3d.js vehOf. A charge on a parked truck is its rig, and turned it into this one)
    hp: 1,
    max: 1,
    lights: true,
    tint: [0.72, 0.78, 0.66], // convoy olive, under the grime
    col: '#7a8466',
    t: 0,
    board: 0,
    honked: now,
  });
  if (now) GS.truck.parked = true;
  if (!t.drive) GS.truck.honked = false; // no road to come up: it is simply there, out of sight, and sounds its horn
}
// ---- the truck in the garage: shut in, tank dry, until you bring it fuel ----
const FUEL_N = 3,
  POUR = 1.7, // cans to find; seconds each one takes: picked up, tipped to the filler, emptied, put down (fig3d.js: pourAt)
  FLOW = [0.43, 0.75], // when in that the fuel runs
  UNLOAD = 0.45; // seconds to set each can down beside it first, off his back
export const truckPlan = () => (GARAGE ? 'garage' : 'convoy');
function garageTruck() {
  const G = GARAGE,
    cold = !!STOPS[stopNow()].cold;
  GS.truck = {
    x: G.tx,
    y: G.ty,
    a: Math.PI / 2, // nose to the door
    v: 0,
    drive: false,
    parked: false,
    truck: true,
    armored: true,
    hp: 1,
    max: 1,
    lights: false,
    tint: [0.72, 0.78, 0.66],
    col: '#7a8466',
    t: 0,
    board: 0,
    honked: true,
    garage: G,
    dry: !cold,
    cold: cold ? { n: 0, t: 0, st: 'wait' } : null,
    fuel: 0,
    fill: 0,
    cans: cold ? [] : fuelCans(G, FUEL_N),
  };
  {
    const [dx, dy] = driverSpot(GS.truck);
    GS.truck.driver = Object.assign(makeSurvivor(dx, dy), {
      driver: true,
      said: {},
      bodyA: Math.PI / 2,
      aimA: Math.PI / 2,
    });
  } // whoever is holed up in there with it: by the cab door, out of sight until the roller door goes up
  for (const o of [GS.P, ...GS.buddies]) o.cans = 0; // (who has how many of them on his back: fig3d.js)
  // at the quarry: what you filled from the fuel truck at the gas station (deeds.js) is on your back already
  const had = !cold && stopNow() === 4 ? deedCans() : 0,
    T = GS.truck;
  for (const c of T.cans.slice(0, had)) c.got = true;
  T.fuel = GS.P.cans = had;
  T.steel = deedSteel() > 1; // (the plates their driver put on it: story-scenes.js; drawn by truckgun.js)
}
// ---- the driver: the one holed up in the garage. He raises the door for you, tells you what the truck needs, and
// when it has it he gets in the cab and drives. You never drive: you are on the gun in the back ----
export const driverSpot = T => {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    f = CAB.u - 3, // by the cab door,
    l = CAB.out + 5; // on the driver's side (the left, the way the truck faces)
  return [T.x + c * f + s * l, T.y + s * f - c * l];
};
function driverSay(T, kind) {
  const D = T.driver,
    L = DRIVER.lines[kind];
  if (!D || (D.in && !T.cold) || D.said[kind] || !L) return; // (from the cab, he shouts out of its window)
  D.said[kind] = true;
  npcSay(D, 'Pdriver', L[Math.floor(Math.random() * L.length)], 0.3);
}
// and on the road, out of the cab's window (chase.js, rundown.js): each thing once
const driverShout = (T, kind) => {
  const D = T.driver,
    L = DRIVER.lines[kind];
  if (!D || !L || D.said[kind]) return;
  D.said[kind] = true;
  npcSay(D, 'Pdriver', L[Math.floor(Math.random() * L.length)], 0.15);
};
function driverTick(T, P, dt) {
  const D = T.driver;
  if (!D || D.in || !T.garage || !T.garage.open) return;
  if (D.getIn) return; // (getting into the cab: cabTick)
  D.strideAmp = 0;
  const a = Math.atan2(P.y - D.y, P.x - D.x); // he watches you
  D.bodyA += angDiff(D.bodyA, a) * damp(6, dt);
  D.aimA = D.bodyA;
}
// where the cans are: by the wrecks first (the one in a trunk, what's left in a tank), spread round the place, well
// away from the garage and from each other, somewhere you can walk to
function fuelCans(G, N = FUEL_N) {
  const out = [],
    walk = (x, y) => {
      const tx = Math.floor(x / TILE),
        ty = Math.floor(y / TILE);
      return roomy(x, y, 12) && standable(x, y) && flow && flow[ty * MW + tx] < 65535;
    },
    far = (x, y, k = 1) => d2(x, y, G.tx, G.ty) > (380 * k) ** 2 && out.every(c => d2(c.x, c.y, x, y) > (440 * k) ** 2),
    add = (x, y) => out.push({ x, y, got: false, t: rand(0, 5) });
  const wrecks = cars.filter(c => !c.dead).sort(() => Math.random() - 0.5);
  for (const c of wrecks) {
    if (out.length >= N - 1) break; // one by a wreck or two; the last one anywhere
    for (const sd of [1, -1]) {
      const x = c.x - Math.sin(c.a) * sd * 42,
        y = c.y + Math.cos(c.a) * sd * 42;
      if (walk(x, y) && far(x, y)) {
        add(x, y);
        break;
      }
    }
  }
  for (const k of [1, 0.7, 0.4, 0])
    for (let n = 0; n < 60 && out.length < N; n++) {
      const [x, y] = freeSpot(300, 1300);
      if (walk(x, y) && far(x, y, k)) add(x, y);
    }
  for (let n = 0; out.length < N; n++) {
    const [x, y] = freeSpot(200, 1600);
    if (n > 80 || reachPt(x, y)) add(x, y);
  } // a cramped place: anywhere it can be reached
  return out;
}
const doorSpot = G => [(G.x + G.w / 2) * TILE, (G.y + G.h) * TILE + 30];
// the roller door goes up: its tiles open, quietly (no rubble), and the way in is walkable
function openGarage(G) {
  G.open = true;
  for (const i of G.door) breakTile(i, true);
  for (let k = 0; k < 7; k++) noise(0.11, 0.035, 2600 - k * 120, 1500, 'bandpass', k * 0.13); // the shutter rattling up its runners
  noise(0.25, 0.05, 400, 120, 'lowpass', 0.95); // and banging home at the top
}
// a round into the door while it's down (combat.js impact): it rings, and whoever is in there tells you what to do
export function garageRap(i) {
  const T = GS.truck,
    G = T && !T.gone && (T.dry || T.cold) && T.garage;
  if (!G || G.open || !G.door.includes(i)) return false;
  if (T.driver && thr('garageRap', 6000)) npcSay(T.driver, 'Pdriver', DRIVER.lines.hey[0], 0.25);
  return true;
}
// the tank's filler, by the truck's side in the garage (the side you're on): where you pour the cans in
const flank = (T, o) => (T.row ? T.row.sd : -(o.x - T.x) * Math.sin(T.a) + (o.y - T.y) * Math.cos(T.a) < 0 ? -1 : 1); // (the side the cans were set down on, once they are)
const capOf = (T, P, inset = 16) => {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = FILLER.u,
    v = (P ? flank(T, P) : 1) * (TW_ / 2 + inset);
  return [T.x + u * c - v * s, T.y + u * s + v * c];
}; // (inset 16: where you stand to pour)
// the cans by the truck, in a row along it either side of where you stand to pour, each clear of the next (a can is 5
// by 10, and stands 14 high). Whoever has one on their back brings it there themselves and sets it down by hand: nobody
// else's comes off their back from where they stand. Each is then lifted from there, emptied into the filler and put
// back by whoever pours, who steps along to each. u: where, along the truck, from the filler. The one who pours has the
// ones by the filler, and keeps to the back of it while there's somebody still to come up the lane with theirs
const SLOTS = { all: [-17, 17, 30], back: [-17, -30, 17, 30, 43], front: [17, 30, 43, -30, -17] };
const rowBy = (T, o) =>
  (T.row = T.row || {
    sd: flank(T, o),
    a: T.a - (flank(T, o) * Math.PI) / 2,
    f: fillerAt(T, flank(T, o)),
    cans: [],
    who: new Map(), // (who's at it there, and where each has got to)
  });
const fillerAt = (T, sd) => {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    v = FILLER.v * sd;
  return [T.x + FILLER.u * c - v * s, T.y + FILLER.u * s + v * c, FILLER.z];
};
const setting = (T, o) => T.row && T.row.cans.find(q => q.by === o && q.e < 1), // (the one they're setting down now)
  coming = (T, o) => !!T.pass && T.pass.some(q => q.o === o); // (one on its way onto their back)
// how far along the truck from the filler they are
const alongOf = (T, o) => {
  const [x, y] = capOf(T, o);
  return clamp((o.x - x) * Math.cos(T.a) + (o.y - y) * Math.sin(T.a), -46, 46);
};
// held in close beside the truck, so far along it (by), turned a little to the can (at) as they go down to it (low).
// Their feet go with it (feet)
function standBy(T, o, by, at, low, dt, feet) {
  const R = T.row,
    Z = R.who.get(o) || { near: false },
    [cx, cy] = capOf(T, o),
    tx = cx + Math.cos(T.a) * by,
    ty = cy + Math.sin(T.a) * by,
    ox = o.x,
    oy = o.y,
    g = damp(Z.near ? 16 : 6, dt);
  R.who.set(o, Z);
  Z.on = true;
  Z.to = [tx, ty];
  o.x += (tx - o.x) * g;
  o.y += (ty - o.y) * g;
  if (d2(o.x, o.y, tx, ty) < 9) Z.near = true;
  if (feet && dt > 0) o._climbV = [(o.x - ox) / dt, (o.y - oy) / dt];
  // (round to each can and back to the filler as a body turns: from one can to the next, he was round in a frame)
  const to = R.a + clamp(angDiff(R.a, Math.atan2(at[1] - o.y, at[0] - o.x)), -0.7, 0.7) * low;
  Z.aim = (Z.aim ?? o.bodyA) + angDiff(Z.aim ?? o.bodyA, to) * damp(10, dt);
  o.aimA = o.bodyA = Z.aim;
  if (o !== GS.P) o.aim = o.aimA;
}
// one of you at the truck with cans on their back: each set down by it in turn, the last first. True while they're at it
function setDown(T, o, dt, pours) {
  const R = rowBy(T, o);
  let q = setting(T, o);
  if (!q) {
    if (coming(T, o)) return true;
    if (!(o.cans > 0)) return false;
    const more = pours && T.cans.length > R.cans.length + o.cans,
      u = SLOTS[!pours ? 'front' : more ? 'back' : 'all'].find(u => !R.cans.some(c => c.u === u)) ?? 56,
      c = Math.cos(T.a),
      s = Math.sin(T.a),
      v = 31.5 * R.sd;
    q = {
      u,
      at: [T.x + (FILLER.u + u) * c - v * s, T.y + (FILLER.u + u) * s + v * c],
      stand: u - Math.sign(u) * 9, // (where they stand to lift it)
      turn: [0.1, -0.12, 0.05][R.cans.length % 3],
      back: [o, --o.cans], // (off this back, that one of them)
      by: o,
      from: alongOf(T, o),
      e: 0,
    };
    q.put = !pours && u === 17 ? 26 : q.stand; // (clear of whoever is at the filler)
    R.cans.push(q);
  }
  q.wx = o.x;
  q.wy = o.y;
  const go = smooth(clamp(q.e / 0.6, 0, 1)),
    D = canDown(R, q);
  standBy(T, o, lerp(q.from, q.put, go), q.at, go, dt, true);
  o.pour = { a: R.a, k: 0, turn: q.turn, slot: q.at, f: R.f, set: { e: D.e, c: D.c } };
  return true;
}
// where a can is as it's set down: on the back it's on (or in the hands of someone called away from pouring it); round to
// in front of them; and down
function canDown(R, q) {
  const e = q.e;
  if (e >= 1) return { e, c: [q.at[0], q.at[1], CAN_MID[2] * CAN_K], R: pickTurn(R.a + q.turn, 0, 0) };
  if (e <= 0 && q.back) return { e, ...onBack(...q.back), eye: q.back[0].y };
  const { c: f, R: fR } = q.was || (q.was = onBack(...q.back)),
    m = [q.at[0] + (q.wx - q.at[0]) * 0.35, q.at[1] + (q.wy - q.at[1]) * 0.35, 17],
    a = smooth(Math.min(1, e / 0.5)),
    b = smooth(clamp((e - 0.45) / 0.5, 0, 1)),
    c = [0, 1, 2].map(k => lerp(lerp(f[k], m[k], a), k < 2 ? q.at[k] : CAN_MID[2] * CAN_K, b));
  c[2] += Math.sin(Math.PI * a) * 4;
  return { e, c, R: slerpR(fR, pickTurn(R.a + q.turn, 0, 0), a) };
}
// called away with a can up, or someone else taking over: it goes back down out of their hands, and is poured afresh
function putBack(T) {
  const R = T.row,
    q = R.cans[T.poured],
    o = R.by;
  if (R.held && q && o._can) {
    q.was = { c: o._can.c.slice(), R: o._can.R.slice() };
    q.back = q.by = null;
    q.wx = o.x;
    q.wy = o.y;
    q.e = 0.001;
  }
  R.held = false;
  R.by = null;
  T.fill = 0;
}
// the cans by the truck, for drawing (draw-props.js): where each is, how high and how it's turned. The one in his
// hands is drawn with him
export function fuelRow() {
  const T = GS.truck,
    W = T && !T.gone && T.row,
    out = T && !T.gone && T.pass ? T.pass.filter(q => q.x !== undefined) : [];
  if (!W) return out;
  W.cans.forEach((q, i) => {
    if (T.dry && i === (T.poured || 0) && W.held) return;
    const D = canDown(W, q);
    [q.x, q.y, q.z] = D.c;
    q.R = D.R;
    q.eye = D.eye; // (still on his back)
    out.push(q);
  });
  return out;
}
// a can on its way onto someone's back: up off the ground, or over from whoever had it
const PASS = 0.45;
function passCan(T, from, o) {
  const a = o.bodyA || 0,
    off = Math.sin(a) * (o.x - from.c[0]) + Math.cos(a) * (from.c[1] - o.y),
    sd = (Math.abs(off) < 12 ? Math.cos(a) : off) < 0 ? -1 : 1; // (round the side of him it's on; straight ahead of him, the near one)
  (T.pass = T.pass || []).push({ from, o, sd, t: 0 });
}
// (where the can with i under it on o's back is, and how it's turned: fig3d.js)
const onBack = (o, i) =>
  o._back ? o._back.can(i) : { c: [o.x, o.y, 26], R: pickTurn((o.bodyA || 0) + Math.PI / 2, 0, 0) };
function passTick(T, dt) {
  if (!T.pass || !T.pass.length) return;
  for (const q of T.pass) {
    if (q.can) {
      fallTick(T, q, dt);
      continue;
    }
    const o = q.o,
      n = (o.cans || 0) + 1,
      to = onBack(o, n - 1);
    q.t += dt / PASS;
    const e = smooth(Math.min(1, q.t)),
      a = (o.bodyA || 0) + (q.sd * Math.PI) / 2,
      by = [o.x + Math.cos(a) * 24, o.y + Math.sin(a) * 24, 30]; // (round him, not through him)
    [q.x, q.y, q.z] = by.map((m, i) => lerp(lerp(q.from.c[i], m, e), lerp(m, to.c[i], e), e));
    q.eye = e > 0.7 ? o.y : undefined; // (in one depth with him as it comes to lie there: fig3d.js)
    q.R = slerpR(q.from.R, to.R, e);
    if (q.t >= 1) o.cans = n;
  }
  T.pass = T.pass.filter(q => q.t < 1);
}
// someone down lets go of what's on their back: it lies beside them, to be picked up again by any of you
const FALL = 0.5;
function dropCans(T, o) {
  for (; o.cans > 0; ) {
    const can = T.cans.find(c => c.got && !c.air),
      n = --o.cans;
    if (!can) return;
    can.air = true;
    let to = [o.x, o.y];
    for (let k = 0; k < 8; k++) {
      const a = (o.bodyA || 0) + 1.9 + n * 1.2 + k * 0.8,
        x = o.x + Math.cos(a) * 22,
        y = o.y + Math.sin(a) * 22;
      if (blockPt(x, y) || !los(o.x, o.y, x, y)) continue;
      to = [x, y];
      break;
    }
    (T.pass = T.pass || []).push({ can, from: onBack(o, n), to, t: 0 });
  }
}
function fallTick(T, q, dt) {
  const c = q.can;
  q.t += dt / FALL;
  const e = Math.min(1, q.t);
  if (c._yaw === undefined) c._yaw = Math.random() * TAU;
  q.x = lerp(q.from.c[0], q.to[0], e);
  q.y = lerp(q.from.c[1], q.to[1], e);
  q.z = lerp(q.from.c[2], 2.6 * CAN_K, e * e);
  q.R = slerpR(q.from.R, pickTurn(c._yaw, c._yaw, Math.PI / 2), smooth(e));
  if (e < 1) return;
  [c.x, c.y] = q.to;
  c.got = c.air = false;
  c.again = true;
  c.by = 0;
  T.fuel--;
  noise(0.1, 0.06, 900, 300, 'bandpass'); // the clank of it
}
// one of your people off to pour the fuel gets the cans first, from whoever has them on their back (actors/posts.js
// takes them there): who has some, and a can handed over, one at a time
export function canHolder(s) {
  const T = GS.truck;
  if (!T || s.noCans > GS.time) return null;
  let best = null;
  for (const o of [GS.P, ...GS.buddies])
    if (
      o !== s &&
      o.cans > 0 &&
      !(o.down > 0) &&
      !(o.task && o.task.k === 'bring') && // (on their way to the truck with it)
      d2(o.x, o.y, s.x, s.y) < (best ? d2(best.x, best.y, s.x, s.y) : 320 ** 2) &&
      los(o.x, o.y, s.x, s.y)
    )
      best = o;
  return best;
}
export function handOver(o, s, dt) {
  const T = GS.truck;
  if ((s.takeT = (s.takeT || 0) - dt) > 0) return;
  s.takeT = PASS * 0.8;
  o.cans--;
  passCan(T, onBack(o, o.cans), s);
  noise(0.05, 0.05, 1100, 400, 'bandpass'); // the clank of it
}
// a can picked up, by you or by one of your people (by)
export function takeCan(c, by = null) {
  const T = GS.truck;
  if (!T || !T.dry || c.got) return;
  c.got = true;
  T.fuel++;
  passCan(T, { c: [c.x, c.y, 2.6 * CAN_K], R: pickTurn(c._yaw || 0, c._yaw || 0, Math.PI / 2) }, by || GS.P); // (onto his back, till it's poured)
  sfx.ammo();
  if (T.fuel < T.cans.length && !c.again) fuelKnot(T, 480, 760, Infinity); // (the clank of it carries: a knot of them comes to see)
  floatText(
    c.x,
    c.y - 30,
    `${by ? `${by.nm} has it · fuel` : 'Fuel'} ${T.fuel} / ${T.cans.length}`,
    '#ffd08a',
    by ? 14 : 16
  );
  if (T.fuel >= T.cans.length)
    showStreak(
      'You have all the fuel',
      T.garage.open ? 'Take it to the truck in the garage' : 'Take it to the garage',
      true
    );
}
const hands = () => GS.buddies.some(b => !(b.down > 0)); // (anyone with you to pour while you hold the door)
// the fuel run, in the order it would go: get to the garage and he lets you in (the door goes up, there's the truck,
// dry); find the cans round the place (in any order: some may be in your hands already); pour them into its tank,
// standing at its side; he starts it and pulls it out, and you climb in the back
const CAN_REACH = 82; // (before GK)
const setTick = (q, dt) => {
  const was = q.e;
  q.e = Math.min(1, q.e + dt / UNLOAD);
  if (was < 0.9 && q.e >= 0.9) noise(0.12, 0.06, 700, 260, 'bandpass'); // set down on the concrete
};
// one can lifted from where it stands by the truck, emptied into the filler and put back
function pourCan(T, W, dt) {
  const R = T.row;
  if (R.by !== W) {
    // (the nearest to him of those set down)
    const u = alongOf(T, W);
    let n = -1;
    R.cans.forEach((q, i) => {
      if (i >= T.poured && q.e >= 1 && (n < 0 || Math.abs(q.stand - u) < Math.abs(R.cans[n].stand - u))) n = i;
    });
    [R.cans[T.poured], R.cans[n]] = [R.cans[n], R.cans[T.poured]];
    R.by = W;
    R.from = u;
  }
  const q = R.cans[T.poured],
    k = T.fill / POUR,
    K = { k },
    by = k < 0.5 ? lerp(R.from, q.stand, pourU(K, 'go')) * (1 - pourU(K, 'back')) : q.stand * pourU(K, 'go2'),
    low = k < 0.5 ? pourU(K, 'go') * (1 - pourU(K, 'back')) : pourU(K, 'go2');
  standBy(T, W, by, q.at, low, dt, W === GS.P);
  W.pour = { a: R.a, k, turn: q.turn, slot: q.at, f: R.f };
  R.held = k > 0.13 && k < 0.98;
  T.fill += dt * (W === GS.P ? 1 : 0.8); // (a little slower, one of them)
}
function fuelRun(T, P, dt) {
  const G = T.garage;
  passTick(T, dt);
  for (const c of T.cans) {
    c.t += dt;
    if (c.got || P.hp <= 0) continue;
    const d = d2(c.x, c.y, P.x, P.y);
    // (right at it; or a moment beside it, for one a wreck was shoved up against: he reaches over)
    c.by = d < (CAN_REACH * GK) ** 2 ? (c.by || 0) + dt : 0;
    if (d < (38 * GK) ** 2 || c.by > 0.8) takeCan(c);
  }
  if (!G.open) {
    const [dx, dy] = doorSpot(G);
    if (P.hp > 0 && d2(P.x, P.y, dx, dy) < (110 * GK) ** 2) {
      openGarage(G);
      driverSay(T, T.fuel >= T.cans.length ? 'doorFull' : 'door');
      showStreak(
        'The garage is open',
        T.fuel >= T.cans.length
          ? hands()
            ? 'Your people fill the tank · keep the dead away from them, or fill it yourself'
            : 'Stand still beside the truck to fill the tank'
          : `The truck has no fuel · find ${T.cans.length - T.fuel} more can${T.cans.length - T.fuel > 1 ? 's' : ''} and bring ${T.cans.length - T.fuel > 1 ? 'them' : 'it'} here`,
        true
      );
    } // you're at the door: he lets you in
    return;
  }
  for (const b of GS.buddies) if (b.down > 0 && b.cans > 0) dropCans(T, b);
  if (T.fuel < T.cans.length && !T.row) return;
  // pouring: at the filler and standing there, the gun lowered, a can lifted and tipped into it, one can after
  // another (each one's empty thrown down); step away and what's poured stays poured. One of your people does it if
  // you leave them to it (actors/posts.js), a little slower, with your gun free to hold the door
  // (he steps along to the cans himself, so while he's at it that's no walking away: you leave it by walking off, out
  // from the truck or on from the filler, for a fifth of a second. A key still held as you get there doesn't)
  const [ix, iy] = moveInput(),
    il = Math.hypot(ix, iy) || 1,
    face = T.a - (flank(T, P) * Math.PI) / 2,
    [px, py] = capOf(T, P),
    pl = Math.hypot(P.x - px, P.y - py),
    off =
      pl > 3 &&
      (-(ix * Math.cos(face) + iy * Math.sin(face)) / il > 0.4 || (ix * (P.x - px) + iy * (P.y - py)) / il / pl > 0.4);
  T.offT = off ? (T.offT || 0) + dt : 0;
  const zone = (40 * GK) ** 2,
    near =
      (pl * pl < zone || (P.pour && T.row && T.row.who.has(P) && d2(P.x, P.y, ...T.row.who.get(P).to) < zone)) &&
      T.offT < 0.2 &&
      P.hp > 0 &&
      !(P.dashT > 0) &&
      !P.held,
    B = pourer(),
    // (one of them already at it is left to it)
    H = B && (!near || B.cans > 0 || setting(T, B) || (T.row && T.row.by === B)) ? B : null,
    W = H || (near ? P : null),
    [cx, cy] = capOf(T, W || P);
  T.pourer = H;
  T.mine = W === P; // (so your people bring theirs, and hold the door)
  T.wait = null;
  // (who's on their way to do it, for the line at the top: ui/hud.js)
  T.pourBy = T.mine ? null : GS.buddies.find(b => b.task && b.task.k === 'pour' && !(b.down > 0)) || null;
  T.poured = T.poured || 0;
  if (T.row) for (const q of T.row.cans) if (q.e < 1) setTick(q, dt);
  if (T.row && T.row.by && T.row.by !== W) putBack(T);
  for (const b of bringers()) if (!setDown(T, b, dt, false)) b.pour = b._climbV = null;
  if (W) {
    const R = rowBy(T, W);
    if (setDown(T, W, dt, true)) {
      /* his own first */
    } else if (R.by === W || R.cans.some((q, i) => i >= T.poured && q.e >= 1)) pourCan(T, W, dt);
    else {
      // nothing by the truck to pour: it's on its way, or on the back of someone right here, who hands it over
      W.pour = W._climbV = null;
      const all = [P, ...GS.buddies].filter(o => o !== W && o.cans > 0),
        by = all.find(o => o.task && o.task.k === 'bring'),
        o = all.find(o => o !== by && d2(o.x, o.y, W.x, W.y) < 46 ** 2 && los(o.x, o.y, W.x, W.y));
      if (o) handOver(o, W, dt);
      T.wait = { by: by || all.find(o => o !== P) || null, you: !by && P !== W && P.cans > 0 };
    }
    const run = W.pour && W.pour.k > FLOW[0] && W.pour.k < FLOW[1];
    T.glugT = (T.glugT || 0) - dt;
    if (run && T.glugT <= 0) {
      T.glugT = 0.16;
      noise(0.09, 0.05, 340, 160, 'lowpass');
      tone(110 + Math.random() * 40, 0.06, 'sine', 0.03, 0.6);
    } // the fuel glugging out of the can
    if (run && W._spout && Math.random() < dt * 40)
      part({
        k: 8,
        x: W._spout[0],
        y: W._spout[1],
        z: W._spout[2] * TILT,
        vz: -20,
        vx: (R.f[0] - W._spout[0]) * 2 + rand(-3, 3),
        vy: (R.f[1] - W._spout[1]) * 2 + rand(-3, 3),
        life: 0.16,
        max: 0.16,
        size: 0.3,
        size0: 0.3,
        drag: 2,
        c: [0.78, 0.6, 0.2],
      }); // its stream, running down into the filler
  }
  if (T.row)
    for (const [o, Z] of T.row.who) {
      if (!Z.on) {
        T.row.who.delete(o);
        if (o === P || !(o.task && o.task.there)) o.pour = o._climbV = null;
      }
      Z.on = false;
    }
  if (T.fill > 0.3) driverSay(T, 'pour');
  if (T.fill >= POUR) {
    T.fill = 0;
    T.row.by = null;
    T.row.held = false;
    T.poured++; // (the marker's bar shows it, a part of it a can: ui/markers.js)
    noise(0.1, 0.06, 900, 300, 'bandpass'); // the empty, put down
  }
  if (T.poured >= T.cans.length) {
    T.dry = false;
    T.fill = 0;
    T.pourer = null;
    if (W) W.pour = W._climbV = null;
    floatText(cx, cy - 40, 'The tank is full', '#8ef0b8', 16);
    T.crank = 1.5;
    T.lights = true;
    if (T.driver && !T.driver.in) {
      driverSay(T, 'go');
      getIn(T, T.driver, -1); // he is in the cab before it moves
    }
    for (let k = 0; k < 3; k++) tone(52, 0.22, 'sawtooth', 0.05, 1.25, 0.25 + k * 0.3, 380); // the starter, turning it over
  }
}
// ---- the cold start (Hollow Hill): the tank's full, but the engine has stood for weeks. He gets in and cranks it,
// again and again, and each try is heard all over the hill: a knot of the dead comes to every one, for the truck and
// not for you. With any of them at its nose he stops, and goes on once they're off it; he stops, too, if you leave him
// to it. CRANK: how many tries it takes, how long each is and the rest between them (s), how near the truck they
// have to be to stop him, and how far off you can be ----
export const CRANK = { tries: 8, crank: 1.9, rest: 2.5, nose: 62, stay: 460 };
const noseOf = T => [T.x + Math.cos(T.a) * (TL / 2 + 6), T.y + Math.sin(T.a) * (TL / 2 + 6)];
function coldStart(T, P, dt) {
  const G = T.garage,
    C = T.cold,
    [dx, dy] = doorSpot(G);
  if (!G.open) {
    if (P.hp > 0 && d2(P.x, P.y, dx, dy) < (110 * GK) ** 2) {
      openGarage(G);
      driverSay(T, 'cold');
      C.t = 2.2; // (he says his piece, and gets in)
      GS.later.push({
        t: 3.6, // (once he's said his piece: the two of them stood over each other)
        fn: () =>
          T.cold &&
          showStreak(
            'The engine is cold',
            'He has to try again and again, and every try is loud · keep the dead off the truck until it starts',
            true
          ),
      });
    }
    return;
  }
  const D = T.driver,
    [nx, ny] = noseOf(T);
  if (D && !D.in) {
    C.t -= dt;
    if (C.t <= 0 && !D.getIn) getIn(T, D, -1);
    if (D.in) C.t = 0.6;
    return;
  }
  T.lights = true;
  if (!C.lure) C.lure = Object.assign(pullField(nx, ny), { truck: true, reach: 2400 * GK, t0: GS.time }); // (what they go for)
  C.lure.alarm = 1;
  if ((C.pull = (C.pull || 0) - dt) <= 0) {
    C.pull = 0.5;
    pullTo(C.lure);
  }
  C.held = GS.enemies.some(e => !e.dead && e.emerge >= 1 && !(e.down > 0) && d2(e.x, e.y, nx, ny) < CRANK.nose ** 2);
  C.away = d2(P.x, P.y, dx, dy) > CRANK.stay ** 2;
  if (C.held || C.away) {
    if (C.held) driverSay(T, 'off');
    if (C.st === 'crank') noise(0.3, 0.05, 260, 90, 'lowpass'); // (that try is lost)
    C.st = 'wait';
    C.t = 0.9;
    return;
  }
  C.t -= dt;
  if (C.st === 'wait') {
    if (C.t > 0) return;
    C.st = 'crank';
    C.t = CRANK.crank;
    C.whir = 0;
    C.lure.t0 = GS.time; // (a fresh noise: whoever your guns drew off it hears this one too)
    if (C.n === 2) driverSay(T, 'try');
    if (C.n === CRANK.tries - 2) driverSay(T, 'near');
    if ((T.fdN = T.fdN || 0) < 70) fuelKnot(T, 480, 760, Infinity, C.n >> 1); // (they come to the noise of it)
    GS.noiseRings.push({ x: nx, y: ny, r: 950 * GK, t0: GS.time, alarm: true }); // (on the radar, as a car alarm is)
    return;
  }
  // the starter, dragging it over: slower and heavier than a warm one, and quicker with each try
  C.whir -= dt;
  if (C.whir <= 0) {
    const k = C.n / CRANK.tries;
    C.whir = 0.3 - 0.1 * k;
    tone(44 + 10 * k + rand(-2, 2), 0.2, 'sawtooth', 0.06, 1.3, 0, 360);
    noise(0.12, 0.05, 500 + 300 * k, 180, 'bandpass', 0.05);
    shake(0.03);
  }
  if (C.t > 0) return;
  C.n++;
  C.st = 'wait';
  C.t = CRANK.rest;
  const ex = T.x - Math.cos(T.a) * (TL / 2 + 4),
    ey = T.y - Math.sin(T.a) * (TL / 2 + 4);
  smoke(ex, ey, 1 + C.n * 0.12, 40); // a cough of it out of the exhaust
  if (C.n >= CRANK.tries / 2) noise(0.35, 0.05, 200, 60, 'lowpass'); // it nearly caught
  if (C.n < CRANK.tries) return;
  C.lure.alarm = 0;
  driverSay(T, 'go');
  T.cold = null;
  T.crank = 0.05;
}
// how far along he is, for the marker and the line at the top
export const coldK = T =>
  clamp((T.cold.n + (T.cold.st === 'crank' ? 1 - Math.max(0, T.cold.t) / CRANK.crank : 0)) / CRANK.tries, 0, 1);

// what there is for your people to do round the truck (actors/posts.js shares it out): the cans still lying about; the
// fuel to pour, with the garage door to hold either side of it; and, once it's running, a guard at its cab, who get in
// as you climb up the back
export function truckWork() {
  const T = GS.truck,
    P = GS.P;
  if (!T || T.gone || T.ride) return null;
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    at = (u, v) => [T.x + u * c - v * s, T.y + u * s + v * c],
    uv = o => [(o.x - T.x) * c + (o.y - T.y) * s, -(o.x - T.x) * s + (o.y - T.y) * c];
  if (T.dry && T.fuel < T.cans.length) return { k: 'cans', cans: truckCans() };
  if (T.garage && (T.dry || T.cold || T.crank > 0 || T.drive)) {
    const G = T.garage,
      [dx, dy] = doorSpot(G);
    if (!G.open || d2(P.x, P.y, dx, dy) > 440 ** 2) return null;
    const posts = [
      { k: 'post', x: dx - 58, y: dy - 8, face: Math.PI * 0.68 },
      { k: 'post', x: dx + 58, y: dy - 8, face: Math.PI * 0.32 },
      { k: 'post', x: dx + 100, y: dy + 30, face: Math.PI * 0.12 },
      { k: 'post', x: dx - 100, y: dy + 30, face: Math.PI * 0.88 },
      { k: 'post', x: dx - 104, y: dy - 6, face: Math.PI },
    ]; // (clear of the way the truck comes out: they hold there till it's through)
    const lane = {
      way(o) {
        const [u, v] = uv(o),
          sd = T.row ? T.row.sd : v < 0 ? -1 : 1;
        [this.x, this.y] = capOf(T, o, this.k === 'bring' ? 18 : 16);
        if (this.k === 'bring') [this.x, this.y] = [this.x + c * 24, this.y + s * 24]; // (a step short of whoever pours)
        this.face = T.a - (sd * Math.PI) / 2;
        if (u <= TL / 2 - 6) return [];
        const D = T.driver,
          [du, dv] = D && !D.in ? uv(D) : [0, -sd * 40],
          by = dv * sd > 0; // (the driver standing there: round him, along the wall)
        return by
          ? [at(TL / 2 + 16, sd * 44), at(du + 14, sd * 66), at(du - 18, sd * 64)]
          : [at(TL / 2 + 16, sd * 40), at(TL / 2 - 20, sd * 40)];
      },
    }; // (in past the truck's nose, down the side they're nearer, to its filler)
    if (!T.dry) return { k: 'fuel', key: 'door', spots: () => posts };
    // whoever has cans on their back brings them in, when it's you pouring, or when whoever it is couldn't get to them;
    // the next as the one before is setting theirs down
    const [px, py] = capOf(T, P),
      by = [];
    if (T.mine || T.row) {
      const on = b => (b.task && b.task.k === 'bring' ? 0 : 1),
        L = GS.buddies
          .filter(
            b =>
              !(b.down > 0) &&
              (b.cans > 0 || setting(T, b)) &&
              !(b.noTask > GS.time) &&
              !(b.task && b.task.k === 'pour')
          )
          .sort((a, b) => on(a) - on(b) || d2(a.x, a.y, px, py) - d2(b.x, b.y, px, py));
      if (L[0]) by.push(L[0]);
      if (L[1] && !on(L[0]) && L[0].task.there) by.push(L[1]);
    }
    return {
      k: 'fuel',
      keep: b => (b.task.k === 'pour' && !T.mine) || (b.task.k === 'bring' && by.includes(b)),
      key: `${T.mine ? 'door' : 'fuel'}${by.map(b => b.id)}`,
      spots: () => [
        ...(T.mine ? [] : [{ ...lane, k: 'pour', x: px, y: py, first: T.row ? null : o => o.cans || 0 }]),
        ...by.map(b => ({ ...lane, k: 'bring', x: px, y: py, who: b })),
        ...posts,
      ],
    };
  }
  if (!T.parked || d2(P.x, P.y, T.x, T.y) > 250 ** 2) return null;
  // which side of the cab
  // (the passenger's, unless something's in the way there; and kept to once they've started getting in)
  const sd = (T.climb && T.climb.sd) || (cabRoom(at, 1) >= Math.min(4, cabRoom(at, -1)) ? 1 : -1),
    way = far => o => {
      const [u, v] = uv(o);
      if (v * sd > TW_ / 2 - 4) return [];
      const e = u > -10 ? TL / 2 + 18 : -TL / 2 - 14;
      return Math.abs(u) > TL / 2 ? [at(e, sd * far)] : [at(e, v), at(e, sd * far)];
    }; // (round its nose or its tail to that side, never through it)
  if (T.climb) {
    T.climb.sd = sd;
    return {
      k: 'board',
      key: 'board',
      spots: () =>
        GS.buddies.map((_, i) => {
          const [x, y] = at(CAB.u - 1 - 15 * i, sd * CAB.out); // (at its door, the next behind)
          return { k: 'board', x, y, way: way(CAB.out) };
        }),
    };
  }
  const out = (sd * Math.PI) / 2;
  return {
    k: 'guard',
    key: `guard${sd}`,
    spots: () =>
      [
        [TL / 2 - 30, 40, 0],
        [TL / 2 + 8, 46, -0.7],
        [-6, 42, 0.5],
      ].map(([u, v, a]) => {
        const [x, y] = at(u, sd * v);
        return { k: 'post', x, y, face: T.a + out + a * sd, way: way(v) };
      }),
  };
}
const cabRoom = (at, sd) =>
  [
    [30, 36],
    [30, 48],
    [66, 44],
    [-6, 42],
    [84, 0],
  ].filter(([u, v]) => !blockPt(...at(u, sd * v))).length;
// into the cab: out of the fight, and along for the ride (startRide)
export function boardCab(b) {
  const T = GS.truck,
    i = GS.buddies.indexOf(b);
  if (!T || i < 0) return;
  GS.buddies.splice(i, 1);
  b.task = b.slot = b.say = null;
  getIn(T, b, (T.climb && T.climb.sd) || 1);
}
// getting in, one at a time at each door (sd: -1 the driver's side, 1 the other): the door swings open, a step to the
// doorway, up onto its floor and in under the roof (draw-props.js draws the cab over them), and it shuts after the last
// (T: yours, or one of the convoy's: arrivals.js)
export function getIn(T, o, sd) {
  o.getIn = { T, sd, k: 0, up: false };
  (T.getting = T.getting || []).push(o);
}
export function cabTick(T, dt) {
  T.getting = T.getting || [];
  const D = T.door || (T.door = [0, 0]),
    c = Math.cos(T.a),
    s = Math.sin(T.a),
    at = (u, v) => [T.x + u * c - v * s, T.y + u * s + v * c];
  for (const sd of [-1, 1]) {
    const i = sd < 0 ? 0 : 1,
      o = T.getting.find(q => q.getIn.sd === sd),
      was = D[i];
    D[i] = clamp(was + (o ? dt * 4.5 : -dt * 5), 0, 1);
    if (!was && D[i]) noise(0.06, 0.07, 700, 260, 'bandpass'); // its catch
    if (was && !D[i]) noise(0.07, 0.1, 380, 120, 'lowpass'); // and shut
    if (!o) continue;
    const I = o.getIn,
      [x, y] = at(CAB.u, sd * (I.up ? CAB.in : CAB.out - 2)),
      dx = x - o.x,
      dy = y - o.y,
      l = Math.hypot(dx, dy),
      face = I.up || l < 6 ? T.a - (sd * Math.PI) / 2 : Math.atan2(dy, dx);
    o.bodyA += angDiff(o.bodyA, face) * damp(12, dt);
    o.aim = o.aimA = o.moveA = o.bodyA;
    if (!I.up && l < 2) {
      if (D[i] > 0.8) I.up = true;
      continue;
    }
    const st = Math.min(l, (I.up ? 58 : 95) * dt);
    if (l > 0) {
      o.x += (dx / l) * st;
      o.y += (dy / l) * st;
    }
    if (!I.up) continue;
    I.k = clamp(1 - (l - st) / (CAB.out - 2 - CAB.in), 0, 1);
    o._lift = CAB.floor * smooth(clamp(I.k / 0.55, 0, 1));
    o.low = 0.6 * smooth(clamp((I.k - 0.3) / 0.4, 0, 1)); // (ducking in under its roof)
    I.under = I.k > 0.45;
    if (l - st < 0.5) seated(T, o);
  }
}
function seated(T, o) {
  T.getting = T.getting.filter(q => q !== o);
  o.getIn = null;
  o._lift = o.low = 0;
  o.say = null;
  if (o.driver) o.in = true;
  else (T.inCab = T.inCab || []).push(o);
}
// it's coming out of the garage at someone: they step out of its way, to the side with room (it would push them along
// ahead of it, on its nose)
function stepAside(T, o, dt) {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = (o.x - T.x) * c + (o.y - T.y) * s,
    v = -(o.x - T.x) * s + (o.y - T.y) * c,
    hv = TW_ / 2 + o.r + 5;
  if (u < TL / 2 - 12 || u > TL / 2 + RIG_NOSE + 30 || Math.abs(v) >= hv || o.down > 0) return;
  const ok = sd => !blockPt(T.x + u * c - sd * hv * s, T.y + u * s + sd * hv * c),
    near = v < 0 ? -1 : 1,
    sd = ok(near) || !ok(-near) ? near : -near,
    d = Math.min(190 * dt, Math.abs(sd * hv - v));
  o.x -= sd * d * s;
  o.y += sd * d * c;
}
// where you climb aboard: the foot of the ladder up its back doors (LADDER), facing it. The marker and its boarding
// ring are there; anywhere in that ring counts
const ladderFoot = T => {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = LADDER.u - LADDER.off,
    v = LADDER.v;
  return [T.x + u * c - v * s, T.y + u * s + v * c];
};
const atBack = (T, P) => {
  const [x, y] = ladderFoot(T);
  return d2(P.x, P.y, x, y) < (74 * GK) ** 2; // (inside the boarding ring: ui/markers.js)
};
const rearOf = T => ladderFoot(T);
function honk(k = 1) {
  tone(196, 0.42, 'sawtooth', 0.045 * k, 1, 0, 900);
  tone(247, 0.42, 'sawtooth', 0.035 * k, 1, 0, 900);
  tone(196, 0.3, 'sawtooth', 0.04 * k, 1, 0.55, 900);
  tone(247, 0.3, 'sawtooth', 0.03 * k, 1, 0.55, 900);
} // a tired two-tone horn, twice
// the old diesel: a low, steady knock (the pieces overlap into one note), louder near it; it was a few faint blips
function diesel(T, P, dt, k = 1) {
  if ((T.engT = (T.engT || 0) - dt) > 0) return;
  T.engT = 0.09;
  const near = k * clamp(1 - Math.hypot(T.x - P.x, T.y - P.y) / 1400, 0, 1);
  if (near <= 0) return;
  noise(0.2, 0.1 * near, 170, 90, 'lowpass');
  tone(46 + 10 * near, 0.18, 'sawtooth', 0.05 * near, 1, 0, 240);
}
// you can't walk through it (out by the shorter way; as it pulls out of the garage, always to the side: it doesn't
// shove you ahead of it into whatever is in front)
function keepOff(T, P) {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    rx = P.x - T.x,
    ry = P.y - T.y,
    u = rx * c + ry * s,
    v = -rx * s + ry * c,
    hu = TL / 2 + (u > 0 ? rigNose(v) : 0) + P.r * 0.6,
    hv = TW_ / 2 + P.r * 0.6;
  if (Math.abs(u) < hu && Math.abs(v) < hv) {
    let nu = u,
      nv = v;
    if (T.climb)
      nu = u; // (climbing in over the tailgate: not pushed back off it)
    else if (hu - Math.abs(u) < hv - Math.abs(v) && !(T.drive && T.garage)) nu = Math.sign(u || 1) * hu;
    else nv = Math.sign(v || 1) * hv;
    P.x = T.x + nu * c - nv * s;
    P.y = T.y + nu * s + nv * c;
  }
}
// the engine's dead in the chase: you jump down off the back, on the side away from it, and fight it on foot (your
// own guns, the roll, the shove); it stops running after a truck and fights you the way it does on any street
export function jumpDown(T) {
  const P = GS.P;
  if (!P || P.ride !== 'truck') return;
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    B = GS.boss,
    side = B ? (-(B.x - T.x) * s + (B.y - T.y) * c < 0 ? 1 : -1) : 1;
  let at = null;
  for (const [u, v] of [
    [-TL / 2 + 20, side * (TW_ / 2 + 22)],
    [0, side * (TW_ / 2 + 22)],
    [-TL / 2 - 26, 0],
    [-TL / 2 + 20, -side * (TW_ / 2 + 22)],
  ]) {
    const x = T.x + u * c - v * s,
      y = T.y + u * s + v * c;
    if (!solidPt(x, y)) {
      at = [x, y];
      break;
    }
  }
  if (!at) at = [T.x - c * (TL / 2 + 26), T.y - s * (TL / 2 + 26)];
  for (const z of GS.enemies) z.cling = null;
  P.ride = false;
  P.hmg = null;
  P.x = at[0];
  P.y = at[1];
  P.vx = P.vy = 0;
  P.inv = 0.8;
  P.ant.x = P.x;
  P.ant.y = P.y;
  dust(P.x, P.y, 6, 60, 1, 0.8);
  sfx.thump(P.x, P.y);
  if (B) {
    B.chase = false; // (no truck to run after: the street fight, sign, charges, alarms and all)
    for (const c of cars) if (!c.spent) c.held = false;
    for (const c of cars) if (!c.burnt && !c.police && !c.dead && !c.alarmUsed) c.hasAlarm = true;
  }
}
// one frame of climbing aboard; true when he's at the gun and it can go
function climbTick(T, P, dt) {
  // climbing on: round to the ladder up its back doors, up it and over onto the roof (render/ladder.js has where all of
  // him is, moment by moment; fig3d.js poses him by it: P._lad), along the roof, and onto the truck's gun (truckgun.js)
  const C = T.climb,
    L = LADDER,
    c = Math.cos(T.a),
    s = Math.sin(T.a),
    at = (u, v) => [T.x + u * c - v * s, T.y + u * s + v * c],
    [fx, fy] = at(L.u - L.off, L.v); // the foot of it, facing it
  C.t += dt;
  const walkT = C.walkT || (C.walkT = Math.max(0.3, (Math.hypot(C.x0 - fx, C.y0 - fy) * 1.25) / 150)),
    tU = C.t - walkT,
    r = clamp((tU - L.time) / L.walk, 0, 1);
  C.face ??= P.bodyA;
  P.vx = P.vy = 0;
  P._climbV = null;
  let to = T.a; // (the way he faces: turned to from wherever he was looking, as a body turns, not in a frame)
  if (tU < 0) {
    // (from beside it: back past its corner first, not through it)
    if (!C.way) {
      const u0 = (C.x0 - T.x) * c + (C.y0 - T.y) * s,
        v0 = -(C.x0 - T.x) * s + (C.y0 - T.y) * c;
      C.way = u0 > L.u - L.off ? [at(L.u - L.off - 2, v0), [fx, fy]] : [[fx, fy]];
    }
    const pts = [[C.x0, C.y0], ...C.way];
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let d = (C.t / walkT) * len,
      i = 1;
    for (; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= l) break;
      d -= l;
    }
    const [ax, ay] = pts[i - 1],
      [bx, by] = pts[i],
      l = Math.hypot(bx - ax, by - ay) || 1,
      k = C.t / walkT;
    P.x = ax + ((bx - ax) * Math.min(d, l)) / l;
    P.y = ay + ((by - ay) * Math.min(d, l)) / l;
    P._climbV = [((bx - ax) / l) * (len / walkT), ((by - ay) / l) * (len / walkT)];
    to = T.a + angDiff(T.a, Math.atan2(fy - C.y0, fx - C.x0)) * (1 - k); // (where he's going, and round to the ladder)
  } else if (tU < L.time) {
    const A = climbAt(tU),
      x = P.x,
      y = P.y;
    [P.x, P.y] = at(A.hip[0], A.hip[1]);
    P._climbZ = A.up / carTop0(T);
    P._lad = { ...A, T };
    if (A.walk > 0 && dt > 0) P._climbV = [((P.x - x) / dt) * A.walk, ((P.y - y) / dt) * A.walk];
    // (a boot or a hand landing: a clank on a rung, a thud on the roof)
    const on = A.feet.findIndex((f, i) => C.toe && C.toe[i] > 0 && !(A.toe[i] > 0));
    if (on >= 0)
      if (A.feet[on][2] > L.roof) noise(0.09, 0.08, 240, 90, 'lowpass');
      else noise(0.05, 0.05, 800 + A.feet[on][2] * 7, 300, 'bandpass');
    C.toe = A.toe;
  } else {
    // up: along the roof onto the floor the truck's gun turns on, his hands to its grips (his own gun away: fig3d.js),
    // and round with it to where you aim
    const [tx, ty] = at(...climbAt(L.time).hip),
      [gx, gy] = at(GUN_U, 0),
      a = Math.atan2(cam.y + mouse.y / ZOOM - P.y, cam.x + mouse.x / ZOOM - P.x),
      e = 1 - (1 - r) ** 2, // (slowing to a stand at the gun)
      v = (2 * (1 - r)) / L.walk;
    P._lad = null;
    P.x = lerp(tx, gx, e);
    P.y = lerp(ty, gy, e);
    P._climbV = r < 1 ? [(gx - tx) * v, (gy - ty) * v] : null;
    P._climbZ = L.roof / carTop0(T);
    P._onGun = clamp((tU - L.time - L.walk) / L.gun, 0, 1);
    C.aim = (C.aim ?? T.a) + angDiff(C.aim ?? T.a, a) * (P._onGun < 0.6 ? 0 : damp(9, dt)); // (looking where he's going, then round to the aim)
    P.aimA = P.bodyA = C.aim;
    setTruckGun(T, P, holdOf(P._onGun), 0);
    if (P._onGun >= 0.5 && !C.gun) {
      C.gun = true;
      sfx.pump(); // (he racks it)
    }
    if (P._onGun >= 1) {
      // and it sets off once everyone's in the cab and its doors are shut (whoever can't get there is hauled in)
      const all = T.ride || (!GS.buddies.some(b => !(b.down > 0)) && !T.getting.length && !T.door[0] && !T.door[1]);
      if (all || tU - L.time - L.walk > L.wait) {
        P._climbZ = P._onGun = 0;
        P._climbV = null;
        P.busy = false;
        return true;
      }
    }
    return false;
  }
  C.face += angDiff(C.face, to) * damp(10, dt);
  P.aimA = P.bodyA = C.face;
  return false;
}
function tickTruck(dt) {
  const T = GS.truck,
    P = GS.P;
  T.t += dt;
  driverTick(T, P, dt);
  cabTick(T, dt);
  if (T.cold) coldStart(T, P, dt);
  else if (T.dry) fuelRun(T, P, dt);
  else if (T.crank > 0) {
    T.crank -= dt;
    if (T.driver && !T.driver.in) {
      T.crank = Math.max(T.crank, 0.05); // (not before he's in his seat)
      if (!T.driver.getIn) getIn(T, T.driver, -1);
    }
    if (T.crank <= 0) {
      noise(0.5, 0.06, 220, 70, 'lowpass');
      shake(0.12);
      T.drive = true;
      T.pull = (T.garage.y + T.garage.h) * TILE + 24 + TL / 2 - T.y; // right out: its tailgate clear of the door, so you can get round to it
    } // it catches
  }
  if (T.drive && T.garage) {
    const st = Math.min(T.pull, (T.v = Math.min(80, Math.sqrt(2 * 160 * Math.max(0, T.pull)) + 10)) * dt);
    T.pull -= st;
    T.x += Math.cos(T.a) * st;
    T.y += Math.sin(T.a) * st;
    for (const o of [P, ...GS.buddies]) stepAside(T, o, dt);
    if (T.pull <= 0.5) {
      T.drive = false;
      T.parked = true;
      T.honked = false;
      T.v = 0;
    }
    diesel(T, P, dt);
  } else if (T.drive) {
    const left = (T.stopX - T.x) * Math.cos(T.a);
    T.v = Math.min(260, Math.sqrt(2 * 320 * Math.max(0, left)) + 6); // a steady run in, then brakes
    T.x += Math.cos(T.a) * T.v * dt;
    if (left <= 2) {
      T.x = T.stopX;
      T.drive = false;
      T.parked = true;
      T.v = 0;
    }
    diesel(T, P, dt);
  }
  if (T.parked && !T.honked) {
    T.honked = true;
    honk();
  }
  keepOff(T, P);
  if (T.parked && T.climb) {
    if (climbTick(T, P, dt)) {
      startRide(T);
    }
    return;
  }
  if (T.parked) {
    T.parkT = (T.parkT || 0) + dt;
    const near = T.parkT > 2 && atBack(T, P) && P.hp > 0 && !(P.dashT > 0) && !P.held; // you climb in at the back, and not the instant it stops
    T.board = near ? T.board + dt : Math.max(0, T.board - dt * 2);
    if (T.board >= BOARD) {
      T.climb = { t: 0, x0: P.x, y0: P.y };
      P.busy = true; // (no shooting while you climb: update.js)
      noise(0.1, 0.07, 600, 200, 'lowpass'); // a boot on the tailgate
      return;
    }
    // it waits running: smoke off the exhaust, and the driver leans on the horn now and then if you're far off
    T.exT = (T.exT || 0) - dt;
    if (T.exT <= 0) {
      T.exT = 0.45;
      const c = Math.cos(T.a),
        s = Math.sin(T.a),
        ex = T.x - c * (TL / 2 + 4) + s * (TW_ / 2 - 6),
        ey = T.y - s * (TL / 2 + 4) - c * (TW_ / 2 - 6);
      smoke(ex, ey, 1, 30);
    }
    T.hornT = (T.hornT ?? 6) - dt;
    if (T.hornT <= 0 && T.parkT > 6 && d2(P.x, P.y, T.x, T.y) > (420 * GK) ** 2) {
      T.hornT = 7;
      honk(0.55);
    }
  }
  if (T.dry || (T.cold && !T.garage.open)) fuelDead(T, dt);
  else if (T.parked || T.crank > 0 || T.drive) stragglers(T, dt);
}

// ---- the ride: the truck drives on across the map and out, and you're on the gun on its roof ----
const N8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]; // across open ground it can go on the slant, not in steps
const SMASH = new Set([2, 8, 9]), // rubble, headstones, fences: what the truck goes through
  smash = i => SMASH.has(ttype[i]) && !isPit(i); // (not the pit's rock, nor a machine)
const RAMS = 5, // how many it takes to push the roadblock's wrecks apart
  RAM_T = 1.7, // seconds each: he backs off, drives into them, and pushes
  RAM_BACK = 10, // how far he backs off: half a metre
  DENT = 2; // how far the ram bites into a wreck's side
const RIDE_V = 175; // a working truck's pace through wrecked streets: quicker than you can run, slow enough to be caught on the corners
// the drive out: the cheapest way from where the truck stands to the far edge, down the middle of the streets where
// there are any (the truck is wider than a tile, so it keeps off the wrecks and the walls), then rounded off so it
// takes the corners in curves. No detours: it heads straight out
function ridePath(T, via = null) {
  const side = T.x > WW / 2 ? -1 : 1,
    N = MW * MH,
    shut = new Uint8Array(N), // the road just driven, behind the truck: no turning round on it
    s0 = Math.floor(T.y / TILE) * MW + Math.floor(T.x / TILE),
    mouth = roadMouth(side > 0 ? 'e' : 'w'), // where the road leaves on that side, through its checkpoint (world/edge.js)
    brink = i => (side > 0 ? i % MW >= MW - 6 : i % MW <= 5),
    outBy = i => brink(i) && Math.abs(((i / MW) | 0) - Math.floor(mouth.c / TILE)) < 1,
    base = new Float32Array(N),
    poles = new Uint8Array(N); // lamp posts, traffic lights, stop signs: it steers round them where it can
  for (const L of lamps) if (!L.down && !L.lantern) poles[Math.floor(L.by / TILE) * MW + Math.floor(L.bx / TILE)] = 1;
  for (const d of GS.decor)
    if ((d.kind === 'tlight' || d.kind === 'stop') && !d.down)
      poles[Math.floor(d.y / TILE) * MW + Math.floor(d.x / TILE)] = 1;
  // the parked wrecks reach out of their own tiles (a car is two tiles long and lies at any angle): a tile whose middle
  // is closer to one than half the truck's width is somewhere the truck's flank would go through it
  const byCar = new Uint8Array(N);
  for (const c of cars) {
    if (c.dead) continue;
    const hl = (c.truck ? 59 : 39) + TW_ / 2 + 6,
      hw = (c.truck ? 22 : 19) + TW_ / 2 + 6,
      R = Math.hypot(hl, hw),
      ca = Math.cos(c.a),
      sa = Math.sin(c.a);
    for (let ty = Math.max(0, Math.floor((c.y - R) / TILE)); ty <= Math.min(MH - 1, Math.floor((c.y + R) / TILE)); ty++)
      for (
        let tx = Math.max(0, Math.floor((c.x - R) / TILE));
        tx <= Math.min(MW - 1, Math.floor((c.x + R) / TILE));
        tx++
      ) {
        const dx = (tx + 0.5) * TILE - c.x,
          dy = (ty + 0.5) * TILE - c.y;
        if (Math.abs(dx * ca + dy * sa) < hl && Math.abs(-dx * sa + dy * ca) < hw) byCar[ty * MW + tx] = 1;
      }
  }
  // each tile's own cost, once: down the middle of the road, clear of the wrecks (the truck is wider than a tile)
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      const i = ty * MW + tx;
      if (isWall(tx, ty)) {
        base[i] = 1e9;
        continue;
      }
      let near = 0,
        far = 0;
      for (let j = -2; j <= 2; j++)
        for (let k = -2; k <= 2; k++)
          if (isWall(tx + k, ty + j)) {
            if (Math.abs(j) <= 1 && Math.abs(k) <= 1) near++;
            else far++;
          }
      let pole = 0;
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          if (poles[(ty + j) * MW + tx + k]) pole += j || k ? 1.5 : 5;
          // a crate, a power box, a burning barrel right beside it: the truck's flank would go through it (it can't
          // smash them: a power box goes up), so it keeps well off
          const t = isWall(tx + k, ty + j) ? ttype[(ty + j) * MW + tx + k] : 0;
          if (t === 4 || t === 7) pole += 40;
        }
      const W = (k, j) => isWall(tx + k, ty + j) && !smash((ty + j) * MW + tx + k),
        narrow = (W(-1, 0) && W(1, 0)) || (W(0, -1) && W(0, 1)); // a one-tile gap: narrower than the truck
      base[i] =
        1 +
        near * 6 +
        far * 0.6 +
        pole +
        (narrow ? 400 : 0) +
        (byCar[i] ? 300 : 0) + // (it goes round a wreck where there's road to: through one only where there's no other way)
        (ROAD && ROAD[i] === 1 ? 0 : ROAD && ROAD[i] ? 0.9 : 2.6);
    }
  const step = i => (shut[i] ? 1e9 : base[i]),
    cost = new Float32Array(N),
    from = new Int32Array(N),
    done = new Uint8Array(N);
  const edge = 'edge',
    leg = (from0, goal) => (goal !== edge ? go(from0, goal) : (mouth && go(from0, outBy)) || go(from0, brink));
  const go = (from0, goal) => {
    cost.fill(1e9);
    from.fill(-1);
    done.fill(0);
    cost[from0] = 0;
    let end = -1;
    // a binary heap on cost (stale entries are skipped when they come up)
    const heap = [from0],
      hpush = v => {
        heap.push(v);
        for (let c = heap.length - 1; c > 0; ) {
          const pa = (c - 1) >> 1;
          if (cost[heap[pa]] <= cost[heap[c]]) break;
          [heap[pa], heap[c]] = [heap[c], heap[pa]];
          c = pa;
        }
      },
      hpop = () => {
        const top = heap[0],
          last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          for (let c = 0; ; ) {
            const l = 2 * c + 1,
              r = l + 1;
            let m = c;
            if (l < heap.length && cost[heap[l]] < cost[heap[m]]) m = l;
            if (r < heap.length && cost[heap[r]] < cost[heap[m]]) m = r;
            if (m === c) break;
            [heap[m], heap[c]] = [heap[c], heap[m]];
            c = m;
          }
        }
        return top;
      };
    while (heap.length) {
      const i = hpop();
      if (done[i]) continue;
      done[i] = 1;
      if (goal(i) && i !== from0) {
        end = i;
        break;
      }
      const tx = i % MW,
        ty = (i / MW) | 0;
      for (const [ox, oy] of N8) {
        const nx = tx + ox,
          ny = ty + oy;
        if (nx < 2 || ny < 2 || nx >= MW - 2 || ny >= MH - 2) continue;
        if (ox && oy && (step(ty * MW + nx) >= 1e9 || step(ny * MW + tx) >= 1e9)) continue; // no cutting a wall's corner
        const j = ny * MW + nx,
          c = cost[i] + step(j) * (ox && oy ? 1.414 : 1);
        if (c < cost[j]) {
          cost[j] = c;
          from[j] = i;
          hpush(j);
        }
      }
    }
    const out = [];
    for (let i = end; i >= 0 && i !== from0; i = from[i]) out.push(i);
    return end >= 0 ? out.reverse() : null;
  };
  // the road just behind it is shut (it drives on, not back the way it came), then the cheapest way off the far side
  shut.fill(0);
  {
    const ax = s0 % MW,
      ay = (s0 / MW) | 0,
      dx = Math.cos(T.a),
      dy = Math.sin(T.a);
    for (let j = -3; j <= 3; j++)
      for (let q = -3; q <= 3; q++) {
        const tx = ax + q,
          ty = ay + j;
        if (tx >= 0 && ty >= 0 && tx < MW && ty < MH && q * dx + j * dy < -0.5) shut[ty * MW + tx] = 1;
      }
  }
  let L2 = null;
  if (via) {
    const vi = Math.floor(via.y / TILE) * MW + Math.floor(via.x / TILE),
      L1 = leg(s0, i => i === vi);
    if (L1) {
      const ax = vi % MW,
        ay = (vi / MW) | 0;
      for (let j = -3; j <= 3; j++)
        for (let q = -3; q <= 3; q++) {
          const tx = ax + q,
            ty = ay + j;
          if (tx >= 0 && ty >= 0 && tx < MW && ty < MH && q * via.dx + j * via.dy < -0.5) shut[ty * MW + tx] = 1;
        } // through the roadblock and on the way it faces, not back
      const L3 = leg(vi, edge);
      if (L3) L2 = L1.concat(L3);
    }
  } // by way of the roadblock that has stood across the road since you got here
  if (!L2) L2 = leg(s0, edge);
  if (!L2) {
    shut.fill(0);
    L2 = leg(s0, edge);
  } // nose to a dead end: it turns round
  const idx = L2 ? [s0].concat(L2) : [];
  let pts = idx.map(i => [(i % MW) * TILE + TILE / 2, ((i / MW) | 0) * TILE + TILE / 2]);
  if (pts.length < 4)
    pts = [
      [T.x, T.y],
      [T.x + Math.cos(T.a) * 600, T.y + Math.sin(T.a) * 600],
    ];
  // nowhere to go: straight on
  else if (mouth) pts.push([side > 0 ? WW - 110 : 110, mouth.c], [side > 0 ? WW + 10 : -10, mouth.c]); // and out along it, through the barricades
  pts[0] = [T.x, T.y];
  {
    const c = Math.cos(T.a),
      s = Math.sin(T.a),
      fw = q => (q[0] - T.x) * c + (q[1] - T.y) * s;
    let k = 1;
    while (k < pts.length - 2 && k < 6 && fw(pts[k]) < 80) k++;
    pts = [pts[0], [T.x + c * 40, T.y + s * 40], [T.x + c * 80, T.y + s * 80], ...pts.slice(k)];
  } // it sets off the way it's facing (its front wheels can't start it sideways), and turns from there
  for (let it = 0; it < 3; it++) {
    const q = [pts[0]];
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k],
        [bx, by] = pts[k + 1];
      q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    q.push(pts[pts.length - 1]);
    pts = q;
  } // corner-cutting smooths the tile path into curves
  {
    const q = [pts[0]];
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1],
        [bx, by] = pts[k],
        n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 8));
      for (let j = 1; j <= n; j++) q.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
    }
    for (let it = 0; it < 3; it++) {
      const o = q.map(p => p.slice());
      for (let k = 1; k < q.length - 1; k++) {
        const w = Math.min(8, k, q.length - 1 - k);
        let sx = 0,
          sy = 0;
        for (let j = -w; j <= w; j++) {
          sx += o[k + j][0];
          sy += o[k + j][1];
        }
        q[k] = [sx / (2 * w + 1), sy / (2 * w + 1)];
      }
    }
    pts = q;
  } // and drawn out into the long, easy curves a truck drives: a corner taken wide and steady, not on the spot
  const L = [0];
  for (let k = 1; k < pts.length; k++)
    L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  return { pts, L, len: L[L.length - 1] };
}
// past the ends: on along the way it was going (the front axle runs ahead of the road's end as it pulls up)
const alongX = (Rp, s) => {
  if (s <= Rp.len) return along(Rp, s);
  const [x, y, a] = along(Rp, Rp.len),
    e = s - Rp.len;
  return [x + Math.cos(a) * e, y + Math.sin(a) * e, a];
};
// the box truck's axles from its middle (its mesh: tools/mesh/vehicles.mjs): the front wheels follow the road, the
// back ones are dragged after them, so it swings through a corner as a truck does, its back cutting in
const AXF = 46,
  AXR = 34;
export function along(Rp, s) {
  s = clamp(s, 0, Rp.len);
  let k = 1;
  while (k < Rp.L.length - 1 && Rp.L[k] < s) k++;
  const [ax, ay] = Rp.pts[k - 1],
    [bx, by] = Rp.pts[k],
    f = (s - Rp.L[k - 1]) / Math.max(1e-6, Rp.L[k] - Rp.L[k - 1]);
  return [ax + (bx - ax) * f, ay + (by - ay) * f, Math.atan2(by - ay, bx - ax)];
}
// out of the truck's box, by the shorter way: nothing stands inside it
function outOfBox(T, o, pad) {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    rx = o.x - T.x,
    ry = o.y - T.y,
    u = rx * c + ry * s,
    v = -rx * s + ry * c,
    hu = TL / 2 + (u > 0 ? rigNose(v) : 0) + pad,
    hv = TW_ / 2 + pad;
  if (Math.abs(u) >= hu || Math.abs(v) >= hv) return false;
  let nu = u,
    nv = v;
  if (hu - Math.abs(u) < hv - Math.abs(v)) nu = Math.sign(u || 1) * hu;
  else nv = Math.sign(v || 1) * hv;
  o.x = T.x + nu * c - nv * s;
  o.y = T.y + nu * s + nv * c;
  return true;
}
const offView = (x, y, m = 70) => x < cam.x - m || x > cam.x + viewW + m || y < cam.y - m || y > cam.y + viewH + m;
// a spot to the side of the road some way ahead, out of sight: a yard, an alley, a gap between houses
function sideSpot(r, a0, a1, o0, o1) {
  for (let k = 0; k < 40; k++) {
    const [ax, ay, aa] = along(r.path, r.s + rand(a0, a1)),
      off = rand(o0, o1) * (Math.random() < 0.5 ? 1 : -1),
      x = ax - Math.sin(aa) * off,
      y = ay + Math.cos(aa) * off;
    if (roomy(x, y, 12) && offView(x, y)) return [x, y];
  }
  return null;
}
function startRide(T) {
  const P = GS.P;
  const BL = GS.blockade && GS.blockade.cars ? GS.blockade : null;
  if (BL) unblock(BL); // no longer a wall on the map: the way out goes through it
  T.ride = {
    t: 0,
    s: 0,
    path: ridePath(T, BL ? { x: BL.cx, y: BL.cy, dx: BL.dx, dy: BL.dy } : null),
    heat: 0,
    over: 0,
    cd: 0,
    spawnT: 1.5,
    kills0: GS.kills,
  };
  T.parked = false;
  T.climb = null;
  for (const o of (T.getting || []).slice()) seated(T, o);
  cabStart(T); // (its doors shut, and nothing at them yet: cab.js)
  T.bud = (T.inCab || []).concat(GS.buddies); // your people are in the cab
  T.inCab = null;
  GS.buddies = [];
  GS.fallen = []; // (left behind with the place)
  GS.leftGuns = [];
  P.ride = 'truck';
  P.inv = 1e9;
  P.vx = P.vy = 0;
  honk(0.6);
  GS.streakQ = GS.streakQ.filter(q => !/^The truck|truck is running|truck is here/i.test(q[0]));
  if (GS.streakCur && /truck/i.test(GS.streakCur[0])) GS.streakT = 0; // "the truck is here" is done with; other news waits
  GS.meta.tips = GS.meta.tips || {};
  if (!GS.meta.tips.gun) showStreak('On the gun', 'Watch the heat bar: too hot, and it stops', true);
  GS.meta.tips.gun = 1; // (told on your first ride, not every one)
  // the dead already shambling about on the road ahead, out of sight: there when the truck comes round the corner
  const r = T.ride;
  if (BL) {
    let bs = 0,
      bd = 1e18;
    for (let q = 0; q < r.path.len; q += 8) {
      const [x, y] = along(r.path, q),
        dd = d2(x, y, BL.cx, BL.cy);
      if (dd < bd) {
        bd = dd;
        bs = q;
      }
    }
    if (bd < 90 ** 2) {
      BL.s = bs;
      r.block = BL;
      const a = along(r.path, bs)[2];
      if (Math.cos(a) * BL.dx + Math.sin(a) * BL.dy < 0) {
        BL.dx *= -1; // (come at from the other side than was planned on: shoved on the way it's driven, its drum this side)
        BL.dy *= -1;
      }
    } // the wrecks that have stood there since you arrived: the route goes through them (ridePath via: it passes
    // within a car's length of their middle, 36-43 px off on the quarry's road). Not another pair somewhere else
    // while these vanish and stay solid where they stood
  } else if (r.path.len > 1100 && !GS.blockade) r.block = blockOn(r.path); // no plan for this place: one now
  const chase = startChase(
    T,
    r.path,
    r.block,
    (x, y) => offView(x, y, 120),
    k => driverShout(T, k)
  ); // (the place's last night is the ride: chase.js)
  if (chase && !r.block && r.path.len > 900 && !GS.RUN.chase.stands.length) r.block = blockOn(r.path); // (chased, there's always one in the way)
  if (chase && r.block) {
    // a fuel drum up against the wrecks, on his side of them, clear of the truck's way: shot from the roof, it blows
    // them clear (chase.js). (It stood in the gap beyond them, and every round from the truck went into the wrecks)
    const B = r.block,
      dr = { ...drumSpot(B, r.path), r: 14, hp: 20, dead: false };
    GS.barrels.push(dr);
    B.drum = dr;
  }
  for (let s0 = 520; s0 < r.path.len - 320; s0 += rand(380, 560)) {
    const [ax, ay] = along(r.path, s0);
    if (!offView(ax, ay, 120)) continue;
    const n = 3 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const x = ax + rand(-70, 70),
        y = ay + rand(-70, 70);
      if (!roomy(x, y, 10)) continue;
      const z = makeEnemy('skitter', x, y);
      z.emerge = 1;
      z.cvy = true; // one of the dead that came at the convoy
    }
  }
}
export const riding = () => !!(GS.truck && GS.truck.ride && !GS.truck.gone);
// the roadblock: two burnt-out wrecks across the road on a straight near halfway, where both stand on open road (not on
// a burning barrel or a wall). Built on a path; returns null where there's no such straight
function blockOn(path, skip = []) {
  const bend = s0 => {
      const a = along(path, s0)[2];
      let m = 0;
      for (let q = s0 - 210; q <= s0 + 60; q += 15) m = Math.max(m, Math.abs(angDiff(along(path, q)[2], a)));
      return m;
    }, // how far the road bends just before it: a straight lets him come at it square, bumper to the wrecks
    clearAt = s0 => {
      const [x, y, a] = along(path, s0);
      return [-1, 1].every(k => {
        const cx = x - Math.sin(a) * k * 34,
          cy = y + Math.cos(a) * k * 34;
        return (
          !isWall(Math.floor(cx / TILE), Math.floor(cy / TILE)) &&
          !fires.some(f => d2(f.x, f.y, cx, cy) < (56 * GK) ** 2)
        );
      });
    },
    spots = [];
  // (chased, a stretch of open road after it before the end, where it gets round in front (chase.js CHASE.hold): the
  // two came on top of each other, the stand starting as the truck cleared the wrecks. A road too short for both has
  // no roadblock)
  const last = chaseStop() ? path.len - CHASE.hold - CHASE.afterBlock : path.len - 360;
  for (let s0 = 480; s0 <= last; s0 += 30) spots.push(s0);
  spots.sort((p, q) => Math.abs(p - path.len * 0.52) - Math.abs(q - path.len * 0.52));
  const open = spots.filter(q => clearAt(q) && !skip.some(k => Math.abs(k - q) < 150)); // (not where one wouldn't do)
  let bs = open.find(q => bend(q) <= 0.1); // the straight nearest halfway
  if (bs === undefined) {
    const b2 = open.map(q => [q, bend(q)]).sort((p, q) => p[1] - q[1])[0];
    if (b2) bs = b2[0];
  } // no true straight: the straightest stretch there is
  if (bs === undefined) return null;
  const [bx, by, ba] = along(path, bs),
    px = -Math.sin(ba),
    py = Math.cos(ba);
  return {
    s: bs,
    cx: bx,
    cy: by,
    hp: RAMS,
    t: 0,
    on: false,
    push: 0,
    fwd: 0, // how far the rams have shoved the wrecks on down the road
    dx: Math.cos(ba),
    dy: Math.sin(ba),
    cars: [-1, 1].map(k => ({
      x: bx + px * k * 34,
      y: by + py * k * 34,
      a: ba + Math.PI / 2 + rand(-0.35, 0.35),
      k,
      px,
      py,
    })),
  };
}
// where its fuel drum stands: against one of the two, on the side the truck comes from, out from the middle of the road
// (the bumper goes by it), wherever there's ground for it and a clear line to it from up the road
function drumSpot(B, path) {
  const px = -B.dy,
    py = B.dx,
    spots = [];
  for (const k of [1, -1])
    for (const [u, w] of [[-34, 50], [-40, 62], [-52, 56], [-34, 72]]) spots.push({ x: B.cx + B.dx * u + px * k * w, y: B.cy + B.dy * u + py * k * w }); // prettier-ignore
  const seen = p => [300, 240, 180, 120].filter(d => los(...along(path, Math.max(0, B.s - d)).slice(0, 2), p.x, p.y)).length; // prettier-ignore
  return spots.map(p => ({ ...p, n: blockPt(p.x, p.y) ? -1 : seen(p) })).sort((p, q) => q.n - p.n)[0];
}
// at a place you'll leave by truck, the roadblock is there from the moment you arrive: worked out on the way the
// truck will take from the garage, and solid (you and the dead go round it) until the truck rams it
export function planBlockade() {
  if (GS.blockade !== undefined && GS.blockade !== null) return;
  if (!GARAGE || !GS.RUN || !GS.RUN.journey) return void (GS.blockade = false);
  const G = GARAGE,
    path = ridePath({ x: G.tx, y: (G.y + G.h) * TILE + 24 + TL / 2, a: Math.PI / 2 });
  layBlockade(path);
  if (chaseStop()) parkRoad(path, GS.blockade || null); // (and the cars it'll be run down by: rundown.js)
}
function layBlockade(path) {
  // solid where the wrecks stand, but never sealing anything off: where they'd cut a part of the place away (a road
  // between walls) they go somewhere else along the way out, where there's a way round them. Only if there's nowhere
  // does the solid part shrink toward the middle of the road
  const reach = () => {
    const vis = new Uint8Array(MW * MH),
      q = [(MH >> 1) * MW + (MW >> 1)];
    let n = 0;
    vis[q[0]] = 1;
    while (q.length) {
      const c = q.pop();
      n++;
      for (const m of [c + 1, c - 1, c + MW, c - MW])
        if (m >= 0 && m < MW * MH && !vis[m] && !grid[m]) {
          vis[m] = 1;
          q.push(m);
        }
    }
    return n;
  };
  const n0 = reach(),
    solid = B => {
      B.tiles = [];
      for (const c of B.cars)
        for (let u = -38; u <= 38; u += 10)
          for (const w of [-15, 0, 15]) {
            const x = c.x + Math.cos(c.a) * u - Math.sin(c.a) * w,
              y = c.y + Math.sin(c.a) * u + Math.cos(c.a) * w,
              i = Math.floor(y / TILE) * MW + Math.floor(x / TILE);
            if (!grid[i] && !B.tiles.includes(i)) {
              grid[i] = 1;
              ttype[i] = 6;
              B.tiles.push(i);
            }
          }
      return reach() >= n0 - B.tiles.length - 1;
    },
    tried = [];
  let B = null;
  for (let k = 0; k < 6 && path.len > 1100; k++) {
    const b = blockOn(path, tried);
    if (!b) break;
    if (solid(b)) {
      B = b;
      break;
    }
    unblock(b);
    tried.push(b.s);
    B = B || b; // (the first, if nowhere has a way round)
  }
  if (!B) return void (GS.blockade = false);
  if (B.tiles && B.tiles.length) {
    GS.flowTile = -1;
    GS.blockade = B;
    return;
  } // solid, with a way round
  B.tiles = [];
  for (const span of [38, 26, 14]) {
    for (const c of B.cars)
      for (let u = -span; u <= span; u += 10)
        for (const w of [-15, 0, 15]) {
          const x = c.x + Math.cos(c.a) * u - Math.sin(c.a) * w,
            y = c.y + Math.sin(c.a) * u + Math.cos(c.a) * w,
            i = Math.floor(y / TILE) * MW + Math.floor(x / TILE);
          if (!grid[i] && !B.tiles.includes(i)) {
            grid[i] = 1;
            ttype[i] = 6;
            B.tiles.push(i);
          }
        }
    if (reach() >= n0 - B.tiles.length - 1) break;
    unblock(B);
  }
  GS.flowTile = -1;
  GS.blockade = B;
}
function unblock(B) {
  for (const i of B.tiles || [])
    if (ttype[i] === 6) {
      grid[i] = 0;
      ttype[i] = 0;
    }
  B.tiles = [];
  GS.flowTile = -1;
} // the truck hits them: no longer walls on the map, just the two wrecks it's shoving
// how far the truck can still drive, the way it faces, before its ram meets a wreck of the roadblock: from the ram's
// swept plates to the wrecks' boxes, both as drawn. Below nothing: the ram is that far into one
function ramRoom(T, B) {
  const c = Math.cos(T.a),
    s = Math.sin(T.a);
  let room = 1e9;
  for (const w of B.cars) {
    const p = wreckPose(w, B),
      [hl, hw] = carHalf(p),
      ca = Math.cos(p.a),
      sa = Math.sin(p.a),
      du = c * ca + s * sa,
      dw = s * ca - c * sa;
    for (let v = -21; v <= 21; v += 3) {
      const n = TL / 2 + rigNose(v),
        x = T.x + n * c - v * s - p.x,
        y = T.y + n * s + v * c - p.y,
        a = [x * ca + y * sa, y * ca - x * sa];
      let t0 = -1e9,
        t1 = 1e9;
      for (const [q, d, h] of [
        [a[0], du, hl],
        [a[1], dw, hw],
      ]) {
        if (Math.abs(d) < 1e-6) {
          if (Math.abs(q) > h) t1 = -1e9;
          continue;
        }
        const m = -q / d,
          e = h / Math.abs(d);
        t0 = Math.max(t0, m - e);
        t1 = Math.min(t1, m + e);
      }
      if (t1 > 0 && t0 < t1) room = Math.min(room, t0);
    }
  }
  return room;
}
function tickRide(dt, onLeave) {
  const T = GS.truck,
    r = T.ride,
    P = GS.P;
  if (r.out) return;
  r.t += dt;
  if (GS.RUN.chase) tickChase(dt, T, r);
  const B = r.block && r.block.hp > 0 ? r.block : null;
  if (r.block && r.block.shove) {
    // the wrecks give under the ram: on down the road, apart, and swung open about their outer ends, like a gate
    const K = r.block,
      f = Math.min(dt / 0.35, K.shove.k);
    K.fwd += K.shove.fwd * f;
    K.push += K.shove.push * f;
    for (const c of K.cars) c.a += c.k * c.give * f;
    if ((K.shove.k -= f) <= 0) K.shove = null;
  }
  // where he stops: the ram on the wrecks as they lie now, by their real shapes (at a set distance from their middles it
  // stood up to a metre short of them, or halfway into one, by how each was turned). And never on past them
  const blockAt = !B
    ? 1e9
    : r.s < B.s - 260
      ? B.s - TL / 2
      : Math.min(r.s - (r.back || 0) + ramRoom(T, B) + DENT, B.s + B.fwd - TL / 2 + 20);
  // it brakes for the corners and the end of the road, and picks up speed again after
  const [, , ca] = along(r.path, r.s + 30),
    [, , cb] = along(r.path, r.s + 150),
    turn = Math.abs(angDiff(ca, cb)),
    vw =
      RIDE_V *
      clamp(1.15 - turn * 0.85, 0.42, 1) *
      (r.s > r.path.len - 200 ? 0.6 : 1) *
      (GS.RUN.chase ? chaseSpeedK(T) : cabSpeedK(T)) * // (chased: slower as it's hurt, stopped if it's wrecked)
      (P.ride ? 1 : 0); // (and it waits for you to get back on)
  r.v = r.v ?? 0;
  r.v += (vw - r.v) * damp(vw < r.v ? 3 : 0.9, dt);
  let v = r.v;
  const ram = GS.RUN.chase && P.ride && ramDrive(dt, T, r, honk); // (backing up, and over it: rundown.js)
  if (ram) v = r.v;
  else if (B && r.s > blockAt - 220) v = r.v = Math.min(v, 30 + (blockAt - r.s) * 0.6); // he brakes for it
  if (ram);
  else if (B && B.on)
    r.s += clamp(blockAt - r.s, -40 * dt, 60 * dt); // against them, and on with them as they give
  else r.s = Math.min(r.s + Math.max(0, v) * dt, Math.max(r.s, blockAt));
  let back = 0;
  if (B && !ram && (B.on || r.s >= blockAt - 0.5)) {
    v = r.v = 0;
    if (!B.on) {
      B.on = true;
      honk(1);
      // (with a drum left to shoot, that's still the quick way: drumMark, rundown.js)
      const drum = GS.RUN.chase && B.drum && !B.drum.dead;
      showStreak('Roadblock', drum ? 'Shoot the fuel drum, or wait while the truck pushes through' : 'The truck has to push through · keep the dead off it', true); // prettier-ignore
      r.rush = (26 + 3 * Math.min(6, GS.wave >> 1)) * (GS.RUN.chase ? 0.25 : 1); // they heard the horn (chased, a
      // few: the thing at the bumper is the fight; a full rush left 140 dead round the truck for when you jump down)
    }
    B.t += dt;
    const ph = B.t % RAM_T;
    if (B.t > RAM_T)
      back = RAM_BACK * smooth(clamp((ph - 0.25) / 0.4, 0, 1)) * (1 - clamp((ph - 0.98) / 0.14, 0, 1) ** 2);
    // (he pulls up against them and pushes; from then on he backs off a little each time and floors it into them)
    if (B.t > 0.6 && ph >= 1.12 && !B.hit) {
      B.hit = true;
      B.hp--;
      shake(0.55);
      sfx.crunch(B.cars[0].x, B.cars[0].y);
      sfx.signClang(B.cars[1].x, B.cars[1].y);
      sfx.thump(B.cars[0].x, B.cars[0].y);
      sfx.tink(B.cars[1].x, B.cars[1].y); // steel on steel, and the glass going
      for (const c of B.cars) {
        const w = (c.px * -Math.sin(T.a) + c.py * Math.cos(T.a) > 0 ? 1 : -1) * c.k * 13,
          u = TL / 2 + rigNose(w),
          hx = T.x + Math.cos(T.a) * u - Math.sin(T.a) * w,
          hy = T.y + Math.sin(T.a) * u + Math.cos(T.a) * w; // where steel meets steel: along the ram, by each wreck
        chips(hx, hy, 10, null, 4, 220);
        sparks(hx, hy, [1, 0.7, 0.35], 8, 260);
        c.give = rand(0.04, 0.12);
      }
      B.shove = { k: 1, fwd: B.hp ? 7 : 4, push: B.hp ? 6 : 0 }; // each ram shoves them on a little; he goes on with them
      if (!B.hp) B.pv = 210; // the last one throws them apart: hard, then dragging to a stop on their rims
      const [fx, fy] = along(r.path, r.s + TL / 2);
      query(fx, fy, 70 * GK, z => {
        if (!z.dead && z.dying === undefined && z.type !== 'queen' && !z.cling)
          hurtEnemy(z, 400, false, Math.cos(T.a), Math.sin(T.a), 3, 'truck');
      }); // whatever stood between the bumper and the wrecks (not one hanging off the side)
      if (!B.hp) {
        floatText(B.cars[0].x, B.cars[0].y - 40, 'Through', '#ffd08a', 18);
        honk(0.8);
      }
    }
    if (ph < 1.12) B.hit = false;
  }
  r.back = back;
  if (r.block && r.block.hp <= 0 && r.block.pv > 0.5) {
    r.block.push += r.block.pv * dt;
    r.block.pv *= Math.exp(-5.2 * dt);
  } // shoved aside as he goes through, scraping to a stop (about 40 more: a gap the truck's width and more)
  {
    const [fx, fy] = alongX(r.path, r.s - back + AXF),
      R0 = r.rear || [T.x - Math.cos(T.a) * AXR, T.y - Math.sin(T.a) * AXR],
      dx = fx - R0[0],
      dy = fy - R0[1],
      d = Math.hypot(dx, dy) || 1,
      WB = AXF + AXR;
    r.rear = [fx - (dx / d) * WB, fy - (dy / d) * WB];
    const p0 = r.p0 || (r.p0 = [T.x, T.y, T.a]),
      k = smooth(clamp(r.t / 0.8, 0, 1)); // (from where it stood as you climbed on, eased onto the road's line as it sets off)
    T.a = p0[2] + angDiff(p0[2], Math.atan2(dy, dx)) * k;
    T.x = lerp(p0[0], r.rear[0] + (dx / d) * AXR, k);
    T.y = lerp(p0[1], r.rear[1] + (dy / d) * AXR, k);
  } // the front wheels on the road, the back ones dragged after them along the line between
  diesel(T, P, dt, ram ? 2.4 : 1.6);
  if (T.driver) [T.driver.x, T.driver.y] = [T.x + Math.cos(T.a) * CAB.u, T.y + Math.sin(T.a) * CAB.u]; // (in the cab: where he's heard from)
  // whatever stands in the road ahead goes under the bumper or is thrown aside
  if (v > 30) {
    const fx = T.x + Math.cos(T.a) * (TL / 2 - 6),
      fy = T.y + Math.sin(T.a) * (TL / 2 - 6);
    query(fx, fy, 46 * GK, z => {
      if (z.dead || z.dying !== undefined || z.type === 'queen' || z.cling || (z.ramT || 0) > GS.time) return;
      if (d2(z.x, z.y, fx, fy) > (46 * GK) ** 2) return;
      z.ramT = GS.time + 0.5;
      hurtEnemy(z, 160 + 10 * GS.wave, false, Math.cos(T.a), Math.sin(T.a), 3.2, 'truck');
      if (thr('ram', 90)) sfx.crate(z.x, z.y); // the thump of it
    });
  }
  // fences, rubble and headstones it clips go down under it
  {
    const c = Math.cos(T.a),
      sn = Math.sin(T.a);
    for (const u of [TL / 2 - 4, TL / 4, 0, -TL / 4])
      for (const w of [-TW_ / 2 + 4, TW_ / 2 - 4]) {
        const tx = Math.floor((T.x + u * c - w * sn) / TILE),
          ty = Math.floor((T.y + u * sn + w * c) / TILE),
          i = ty * MW + tx;
        if (tx > 0 && ty > 0 && tx < MW && ty < MH && grid[i] && smash(i)) {
          breakTile(i);
          shake(0.12);
        }
      }
  }
  // a pole it can't miss goes down: lamp posts and traffic lights fold over the bumper, the light going out
  if (v > 20) {
    const hitPole = (x, y) => {
      const c = Math.cos(T.a),
        sn = Math.sin(T.a),
        u = (x - T.x) * c + (y - T.y) * sn,
        w = -(x - T.x) * sn + (y - T.y) * c;
      return Math.abs(u) < TL / 2 + (u > 0 ? RIG_NOSE : 4) && Math.abs(w) < TW_ / 2 + 3;
    };
    const fold = (x, y) => {
      sparks(x, y - 20, [1, 0.88, 0.55], 10, 260);
      sfx.crunch(x, y);
      shake(0.18);
      return T.a + rand(-0.5, 0.5); // it falls the way the truck was going
    };
    for (const L of lamps)
      if (!L.down && !L.lantern && hitPole(L.bx, L.by)) {
        L.down = true;
        L.fa = fold(L.bx, L.by);
        flashLight(L.hx, L.hy, 160, [1.3, 1.15, 0.8], 0.12);
      }
    ramWay(T, hitPole);
    for (const d of GS.decor)
      if ((d.kind === 'tlight' || d.kind === 'stop') && !d.down && hitPole(d.x, d.y)) {
        d.down = true;
        d.fa = fold(d.x, d.y);
      }
  }
  if (!P.ride) {
    // down off it (the engine died in the chase): it's in the way like any truck; once it's going again it waits for
    // you to climb back on at the back
    keepOff(T, P);
    if (T.climb) {
      // (up the ladder again, as the first time)
      P.inv = Math.max(P.inv, 0.2);
      if (climbTick(T, P, dt)) {
        T.climb = null;
        P.ride = 'truck';
        P.inv = 1e9;
        P.vx = P.vy = 0;
        sfx.ammo();
        honk(0.6);
        showStreak('Back on the gun', 'The truck drives on to the bridge', true);
      }
    } else if (!T.stall && !(GS.boss && !GS.boss.dead && GS.RUN.chase && GS.RUN.chase.came)) {
      r.board = atBack(T, P) && P.hp > 0 && !(P.dashT > 0) && !P.held ? (r.board || 0) + dt : 0;
      if (r.board >= BOARD) {
        r.board = 0;
        T.climb = { t: 0, x0: P.x, y0: P.y };
        P.busy = true;
      }
    }
    return;
  }
  // you ride in the bed, behind the cab
  P.x = T.x + Math.cos(T.a) * GUN_U;
  P.y = T.y + Math.sin(T.a) * GUN_U;
  P.vx = Math.cos(T.a) * v;
  P.vy = Math.sin(T.a) * v;
  P.inv = 1e9;
  P.hp = Math.max(P.hp, 1);
  // (he shoves the gun round after your aim: it's heavy, truckgun.js)
  P.aimA = gunTurn(T, P.aimA, Math.atan2(cam.y + mouse.y / ZOOM - P.y, cam.x + mouse.x / ZOOM - P.x), dt);
  P.bodyA += angDiff(P.bodyA, P.aimA) * damp(10, dt);
  setTruckGun(T, P, 1, dt);
  mountedGun(r, P, dt);
  if (GS.xp >= GS.xpNeed && !r.lvTold) {
    r.lvTold = true;
    floatText(P.x, P.y - 70, 'Level up · pick when you climb down', '#8ef0b8', 15);
  } // the cards wait for solid ground
  // the dead come out of the side streets ahead of the truck, running at the engine: they start out of sight
  // and you see them come in from the edges, never out of thin air
  // and every so often a surge: the whole of a side street empties at the engine, from both sides at once, for a
  // few seconds (not in the last stretch: you get there)
  r.surgeT = (r.surgeT ?? rand(7, 10)) - dt;
  if (r.surgeT <= 0 && !(r.rush > 0) && r.s < r.path.len - 700) {
    r.surgeT = rand(9, 13);
    r.surge = 3;
    showStreak(
      pick(['From the side streets', 'From both sides', 'Here they come']),
      'Shoot them before they reach the truck',
      true
    );
  }
  if (r.surge > 0) r.surge -= dt;
  const wk = 1 + 0.06 * Math.min(10, GS.wave); // later nights, more of them
  r.spawnT -= dt;
  const held = GS.RUN.chase && r.v < 8 && !(r.rush > 0); // (chased and stood still, at the wrecks or in front of it:
  // nobody new off the side streets; the ones the horn called still come)
  if (r.spawnT <= 0 && !held && GS.enemies.length < 140 && r.s < r.path.len - 300) {
    const rush = r.rush > 0,
      surge = r.surge > 0;
    r.spawnT = ((rush ? 0.26 : surge ? 0.2 : 0.34) / wk) * (GS.RUN.chase ? 4.4 : 1); // (chased: the thing behind is the fight)
    if (rush) r.rush -= 2;
    const spots = surge
      ? [sideSpot(r, 260, 700, 150, 420), sideSpot(r, 260, 700, 150, 420)]
      : [rush ? sideSpot(r, -380, 380, 300, 520) : sideSpot(r, 480, 900, 150, 460)];
    for (const sp of spots) {
      if (!sp) continue;
      const n = 3 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const z = makeEnemy(Math.random() < 0.14 ? 'hound' : 'skitter', sp[0] + rand(-16, 16), sp[1] + rand(-16, 16));
        z.emerge = 1;
        z.aw = 9;
        z.cvy = true; // one of the dead that came at the convoy
        if (Math.random() < 0.65) {
          z.run = true;
          z.sp *= 1.8;
        }
      }
    }
  }
  // they can climb at it, not into it: the ones that reach it grab on and claw at you until you shoot them off,
  // or the truck picks up speed and shakes them loose
  tickCab(T, dt);
  let cl = 0;
  for (const z of GS.enemies) if (z.cling && !z.dead) cl++;
  query(T.x, T.y, TL / 2 + 40, z => {
    if (z.dead || z.type === 'queen' || z.fly || z.cling) return;
    if (outOfBox(T, z, z.r * 0.7) && !z.crawl && cl < 6 && Math.random() < dt * CLING.grab * (v < 60 ? 1 : 0.27)) {
      // (a hold, now and then: about once in two-thirds of a second against a slow truck, in two and a half moving)
      const c = Math.cos(T.a),
        sn = Math.sin(T.a),
        rx = z.x - T.x,
        ry = z.y - T.y;
      const w0 = -rx * sn + ry * c;
      z.cling = {
        u: clamp(rx * c + ry * sn, CLING.u0 + 6, CLING.u1 - 4),
        w: (Math.sign(w0) || 1) * (CLING.w + 6),
        t: 0,
        hitT: CLING.first,
      }; // (against the box's side, up it: fig3d.js)
      sfx.growl(z.x, z.y); // one has a hold of the side
      cl++;
      if (cl >= 3 && GS.time - (r.climbTold ?? -99) > 8) {
        r.climbTold = GS.time;
        floatText(P.x, P.y - 60, 'They\u2019re climbing on · shoot them', '#ff8a5a', 16);
        shake(0.2);
      } // the truck lurching under their weight
    }
  });
  for (const z of GS.enemies) {
    const g = z.cling;
    if (!g) continue;
    if (z.dead || z.dying !== undefined) {
      z.cling = null;
      continue;
    }
    g.t += dt;
    atCab(T, z, dt); // (along to the cab, and at its door)
    if (!z.cling) continue; // (kicked off it)
    const c = Math.cos(T.a),
      sn = Math.sin(T.a),
      u = g.u;
    const wob = Math.sin(GS.time * 9 + z.id) * 1.6; // hauling at the side, not buzzing
    z.x = T.x + u * c - g.w * sn + wob * c;
    z.y = T.y + u * sn + g.w * c + wob * sn;
    z.vx = P.vx;
    z.vy = P.vy;
    z.a = g.cab ? T.a - (Math.sign(g.w) * Math.PI) / 2 : Math.atan2(P.y - z.y, P.x - z.x);
    if ((g.hitT -= dt) <= 0 && Math.hypot(z.x - P.x, z.y - P.y) < CLING.reach + z.r) {
      // (only one with a hold near where you stand can reach you: the rest hang on along the side, there to be shot)
      g.hitT = rand(0.9, 1.3);
      const dmg = 5 + GS.wave * 0.6;
      if (P.hp - dmg * 1.6 > S.maxHp * 0.35) {
        P.inv = 0;
        hurtPlayer(dmg, z.x, z.y, 'a climber');
        P.inv = 1e9;
      } else {
        shake(0.3);
        sfx.wet(z.x, z.y);
        floatText(P.x, P.y - 40, 'Hold on', '#ff8a5a', 14);
      } // it can bleed you, but a ride never ends you: you get there on whatever you have left
    }
    if (v > 70 && g.t > 2.2 && !cabHold(z) && Math.random() < dt * 0.9) {
      z.cling = null;
      hurtEnemy(z, 30, false, -Math.sin(T.a) * Math.sign(g.w || 1), Math.cos(T.a) * Math.sign(g.w || 1), 2.5, 'truck');
    } // shaken loose at speed
  }
  if (r.s >= r.path.len - 1) {
    endChase(); // (a chase: its night is over with the ride)
    for (const z of GS.enemies) z.cling = null;
    r.out = true; // (the truck and you in it stay to the end of the fade, rolling on out of the place: rollOut)
    GS.buddies = T.bud || [];
    const k = GS.kills - r.kills0;
    if (k) floatText(P.x, P.y - 50, `${k} killed from the truck`, '#ffd08a', 15);
    onLeave('truck');
  }
}
// the end of the ride, under the fade to the next place: the truck doesn't stop dead and vanish with you left
// standing in the road; it rolls on out at the pace it came in, you in the back (the next place is a new run of the
// world: the truck and the rider are gone with this one)
export function rollOut(dt) {
  const T = GS.truck,
    r = T && T.ride,
    P = GS.P;
  if (!r || !r.out || !P) return;
  const v = Math.max(90, r.v || 0);
  T.x += Math.cos(T.a) * v * dt;
  T.y += Math.sin(T.a) * v * dt;
  P.x = T.x - Math.cos(T.a) * 30;
  P.y = T.y - Math.sin(T.a) * 30;
  setTruckGun(T, P, 1, dt);
}
// the gun on the truck's roof: where you aim, while you hold it, until it overheats. Its heat: about seven seconds of fire
// from cold before it locks up for 1.8 s; let go and it cools slowly (about four and a half seconds from hot), so you can
// fire about three fifths of the time without it locking: bursts, with real breaks between
const GUN_HEAT = { cool: 0.22, lock: 1.8, after: 0.35 };
function mountedGun(r, P, dt) {
  r.cd -= dt;
  if (r.over > 0) {
    r.over -= dt;
    r.heat = Math.max(GUN_HEAT.after, r.heat - dt * 0.4);
    if (r.over <= 0) {
      r.heat = GUN_HEAT.after;
      sfx.pump(); // cooled enough: the gunner racks it, ready again
    }
  } else if (!mouse.down) r.heat = Math.max(0, r.heat - dt * GUN_HEAT.cool);
  if (!mouse.down || r.over > 0 || r.cd > 0 || r.t < 1.2) return;
  r.cd = Math.max(r.cd, -1 / 60) + 0.08;
  r.heat += 0.0115; // about seven seconds from cold (GUN_HEAT)
  shake(0.025);
  const c = Math.cos(P.aimA),
    s = Math.sin(P.aimA),
    sp = 0.03 + r.heat * 0.09,
    a = P.aimA + rand(-sp, sp),
    M = muzzleOf(P, { muzzle: 36 }, c, s); // (up there, at the gun's muzzle as posed: its tracer drawn from there)
  GS.pbullets.push({
    x: P.x + c * 12,
    y: P.y + s * 12,
    sx: P.x + c * 12,
    sy: P.y + s * 12,
    mz: Math.max(0, M.f - 12),
    h: M.h,
    lx: M.lx,
    ly: M.ly,
    vx: Math.cos(a) * 1500,
    vy: Math.sin(a) * 1500,
    life: 0.6,
    dmg: TGUN.dmg + 2.5 * GS.wave,
    pierce: TGUN.pierce,
    kb: TGUN.kb,
    bounce: 0,
    hits: [],
  });
  // the flash at the gun's muzzle, up on the truck where you stand, not down on the road
  GS.flashes.push({
    x: M.x,
    y: M.y,
    h: M.h,
    rot: P.aimA,
    life: 0.05,
    max: 0.05,
    kind: 'rifle',
    fs: 1,
  });
  truckGunShot(GS.truck, P);
  if (!playS('lmg', 0.36, 0.92, 0, 0.4)) noise(0.06, 0.12, 2200, 500, 'bandpass');
  if (r.heat >= 1) {
    r.over = GUN_HEAT.lock;
    noise(0.6, 0.08, 6000, 3000, 'highpass');
    floatText(P.x, P.y - 60, 'Too hot · wait a moment', '#ff8a5a', 15);
  } // the barrel glows and the gun locks up a moment
}

// one frame of whatever the journey has going: the truck coming, the ride, or the road out
export function tickJourney(dt, onLeave) {
  if (!GS.P || !GS.RUN || !GS.RUN.journey) return;
  if (GS.blockade === null || GS.blockade === undefined) planBlockade(); // once a place is laid out
  if (GS.truck && !GS.truck.gone && !GS.P.ride) setTruckGun(GS.truck, null, 0, dt); // (nobody on it)
  tickPass(dt); // (walking out, or in)
  if (riding()) tickRide(dt, onLeave);
  else if (truckLive()) tickTruck(dt);
  else if (roadOutLive()) tickRoadOut(dt, onLeave);
}
// where your way on is, for the markers, the radar and the boarding ring
export function wayOut() {
  const T = GS.truck;
  if (T && !T.gone && T.ride && !GS.P.ride && !T.stall && !(GS.boss && !GS.boss.dead)) {
    const [x, y] = rearOf(T, GS.P);
    return {
      x,
      y,
      label: 'CLIMB IN',
      on: 'STAND HERE · GET IN THE TRUCK',
      short: 'TRUCK',
      board: (T.ride.board || 0) / BOARD,
    };
  } // off it in the chase, and it's going again: back on at the back
  if (T && !T.gone && !T.ride && T.parked) {
    const [x, y] = rearOf(T, GS.P);
    return {
      x,
      y,
      label: 'CLIMB IN',
      on: 'STAND HERE · GET IN THE TRUCK',
      short: 'TRUCK',
      board: T.climb ? 1 : T.board / BOARD,
    };
  }
  if (T && !T.gone && (T.dry || T.cold)) {
    if (!T.garage.open) {
      const [x, y] = doorSpot(T.garage);
      return { x, y, label: 'GARAGE', on: 'GARAGE · WALK TO THE DOOR', short: 'GAR', board: 0 };
    } // first the garage: the door goes up when you get there
    if (T.cold) {
      const [x, y] = doorSpot(T.garage);
      return { x, y, label: 'TRUCK', on: 'HOLD THE GARAGE', short: 'TRUCK', board: coldK(T), hold: true };
    } // then, with a cold engine, right there until it starts
    if (T.fuel >= T.cans.length) {
      const [x, y] = capOf(T, GS.P);
      return {
        x,
        y,
        label: 'POUR FUEL',
        on: 'STAND HERE · FILL THE TANK',
        short: 'TRUCK',
        board: ((T.poured || 0) + T.fill / POUR) / T.cans.length,
      };
    } // then the tank, at the truck's side
    let best = null,
      bd = 1e18;
    for (const c of T.cans)
      if (!c.got && d2(c.x, c.y, GS.P.x, GS.P.y) < bd) {
        bd = d2(c.x, c.y, GS.P.x, GS.P.y);
        best = c;
      }
    if (best) return { x: best.x, y: best.y, label: 'FUEL', short: 'FUEL', board: 0, can: true };
  } // the nearest can, then the garage door to pour them in at
  if (roadOutLive()) return { x: GS.roadOut.x, y: GS.roadOut.y, label: 'ROAD OUT', board: 0, far: true };
  return null;
}
// every can still out there, for the markers and the drawing
export const truckCans = () => (GS.truck && !GS.truck.gone && GS.truck.dry ? GS.truck.cans.filter(c => !c.got) : []);
export function journeyLights() {
  const T = GS.truck;
  if (T && !T.gone && T.lights !== false) {
    // (the starter drags the lamps down)
    const cr = T.cold ? (T.cold.st !== 'crank' ? 0.75 : opt.flash ? 0.4 : 0.3 + 0.14 * Math.sin(GS.time * 21)) : 1,
      c = Math.cos(T.a),
      s = Math.sin(T.a),
      fx = T.x + c * (TL / 2 + 8),
      fy = T.y + s * (TL / 2 + 8);
    addLight(fx, fy, 520, cr, 0.95 * cr, 0.8 * cr, T.a, 0.55); // headlights down the road
    const bx = T.x - c * (TL / 2 + 2),
      by = T.y - s * (TL / 2 + 2),
      k = T.parked ? (opt.flash ? 0.8 : 0.55 + 0.45 * (Math.sin(GS.time * 5) > 0 ? 1 : 0)) : 0.8;
    addLight(bx, by, 150, 1.1 * k, 0.55 * k, 0.12 * k); // the hazards blinking at the back, where you climb in
  }
}
export function clearJourney() {
  GS.truck = null;
  GS.roadOut = null;
  clearPass();
}
// where you come in at a new place: at its west edge, on the road if there is one, your people with you. on: out of the
// dark past the checkpoint there, walking (passage.js)
export function placeArrival(on = false) {
  const P = GS.P,
    sp = edgeSpot(-1);
  if (!sp) return;
  P.x = sp[0];
  P.y = sp[1];
  P.vx = P.vy = 0;
  P.moveA = P.bodyA = P.aimA = 0;
  P.ant.x = P.x;
  P.ant.y = P.y;
  for (const q of P.scarf) {
    q.x = q.px = P.x;
    q.y = q.py = P.y;
  }
  if (!on || !startIn())
    GS.buddies.forEach((b, i) => {
      b.x = P.x - 40 - i * 22;
      b.y = P.y + (i % 2 ? -28 : 28);
      b.slot = null;
    });
  cam.x = P.x - viewW / 2;
  cam.y = P.y - viewH / 2;
  cam.vx = cam.vy = 0;
}

// a quick fade to black and back, for the walk from one place into the next
export function fade(on) {
  const f = $('fade');
  if (f) f.classList.toggle('on', on);
}

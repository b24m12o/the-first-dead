/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { heaveK } from '../actors/grave-pits.js';
import { tombProps } from '../actors/bury.js';
import { drawWeed, drawWeeds } from '../world/weeds.js';
import { drawOpened } from '../world/opened.js';
import { CAN } from '../game/traps.js';
import { deedPicks } from '../game/deeds.js';
import { spanProps } from '../game/drawbridge.js';
import { callGens, callRuns } from '../game/signal.js';
import { poolProps } from '../game/pool.js';
import { parkProps } from '../game/truckpark.js';
import { faceProps } from '../game/quarryshot.js';
import { magProps } from '../game/magnet.js';
import { guardProps } from '../game/guardpost.js';
import { oxyProps } from '../game/oxygen.js';
import { wardProps } from '../world/wardlights.js';
import { hoseProps } from '../game/hose.js';
import { doorFrames, doorSet, drawWall } from './masonry.js';
import { youRing } from './render.js';
import { gunPose, rideCiv } from '../game/evac-ride.js';
import { GS } from '../core/gs.js';
import { GROUND } from './ground.js';
import { drawPosts } from '../world/planks.js';
import { TAU, angDiff, clamp, d2, lerp } from '../core/util.js';
import { lineQ, quad, scaled, setH, viewH, viewW, scaleNow } from './sprites.js';
import { BARREL, BOX, CAN_K, CRATE, GEAR, GEN, JERRY, MANHOLE, TILT, WCASE } from '../core/scale.js';
import { R } from './atlas.js';
import { drawMuzzles } from './muzzle3d.js';
import { MH, MW, TILE, cars, crystals, fires, lamps, roofs, trees, ttype } from '../world/map.js';
import { drumLit } from '../world/fire.js';
import { drawRanger, lampHot, thrownAt } from './draw-player.js';
import { drawEnemy } from './draw-enemies.js';
import { crows, drawCrow, drawFlies, drawRat, drawSheet, lying, rats, sheets } from '../world/life.js';
import { victims } from '../actors/feeding.js';
import { topAt } from '../actors/climb.js';
import {
  FIGK,
  drawCar3D,
  drawHero3D,
  drawLeftGun,
  drawPick3D,
  drawStreet3D,
  drawOver,
  drawFig3D,
  figFlush,
  figWait,
  figHold,
  onTruck,
  drawOnTruck,
  pick3dOn,
  pickTurn,
} from './fig3d.js';
import { drawCrate3D, drawPickup, pickup3D } from './pickups3d.js';
import { boonBlink } from '../game/boons.js';
import { drawBlock } from './blocks.js';
import { drawGear } from './gear3d.js';
import { aloft } from './pieces.js';
import { drawDropped } from '../world/dropped.js';
import { chairSeen, drawChair } from '../world/chairs.js';
import { drawFell, drawLeaves, fellKey } from '../world/leaf.js';
import { drawFlat } from '../world/trample.js';
import { box3dOn, drawBox, drawBoxDoor } from '../world/powerbox.js';
import { drawAloft, drawFallen, overhead } from './canopy.js';
import { CAN_MID, carTop } from './fig3d.js';
import { tongue } from './flames.js';
import { carKey, drawCar, drawWreck } from './cars.js';
import {
  STONE_K,
  decorKey,
  drawDecor,
  drawGrave,
  drawLampPole,
  graves3D,
  drawPole,
  drawProp,
  drawTrunk,
  propShadow,
} from './decor.js';
import { HATCHES } from '../world/sewers.js';
import { carHalf, liveBlock, solidPt, wreckPose } from '../world/nav.js';
import { drawTruckGun } from '../game/truckgun.js';
import { fuelRow, truckCans } from '../game/journey.js';
const DQ = [];
const MOON_CAP = 90; // past this many zombies on screen, the furthest throw a simple shadow
const FL_CAP = 48; // zombies whose shadows the flashlight throws, nearest first: each costs three smeared copies of the body
// a crate and its parachute at life size (core/scale.js): the long weapon case a little smaller than the supply box
const crateK = c => (c && c.gun ? WCASE : CRATE);
function drawCrate(c) {
  if (c.landed && c.flare > 0 && !GS.SHMODE)
    drawGear((c.fl ??= {}), 'flare', c.x + 20 * CRATE, c.y + 12 * CRATE, 0.5, 0.78, 0, 1.2); // (the flare that came down with it, knocked off its corner and still burning)
  if (!(GS.SHMODE && !c.landed) && drawCrate3D(c, crateK(c))) return;
  return scaled(c.x, c.y - c.z, crateK(c), drawCrate0, c);
}
// the things to pick up, in 3D among the street's things (pickups3d.js); their pictures draw on the street (render.js)
const drawPick = k => drawPickup(k);
const drawBoonPick = k => drawPickup(k, true, boonBlink(k));
// what stands about the street in 3D, as a rule, and may have a picture or two of its own to lay down
const MOSTLY3D = new Set([drawBlock, drawLampPole, drawDecor, drawPick, drawBoonPick, drawBarrel, drawBurnBarrel]);
function drawCrate0(c) {
  if (GS.SHMODE && !c.landed) return;
  setH(c.landed ? 10 : 0);
  const sq = c.squash > 0 ? Math.sin(c.squash * Math.PI) * 0.12 : 0,
    a = c.landed ? c.ang || 0 : (c.thx || 0) * 0.5;
  const dm = c.landed ? 1 / (1 + 3.2 * lampHot(c.x, c.y)) : 1;
  {
    const ks = c.gun ? 1.08 : 1.22;
    quad(
      c.gun ? R.wcase : R.crate,
      c.x + (c.sx || 0),
      c.y - c.z + (c.sy || 0),
      a,
      ks * (1 + sq),
      ks * (1 - sq),
      dm,
      dm,
      dm,
      1,
      0.55,
      0.55,
      0.55,
      0
    ); // a little bigger than before: an air-dropped supply box is about waist-high
  } /* lit like the street, not glowing: the long case and the square box stay readable under a lamp */
} // airborne crates cast a landing shadow instead (contact-shadow pass); the canopy is drawn overhead
const ringUp = p => youRing(p, 0.55);
GS.chutesDown = [];
// overhead: the parachutes, on their way down with a load or after it (canopy.js)
export function drawChutes() {
  for (const c of GS.crates) if (!c.landed) drawAloft(c);
  for (const h of GS.chutesDown) if (overhead(h)) drawFallen(h);
}
function drawChuteDown(h) {
  if (!GS.SHMODE && !overhead(h)) drawFallen(h);
}
function drawCrystal(c) {
  if (box3dOn() && drawBox(c)) return; // (world/powerbox.js)
  if (!c.alive) return;
  return scaled(c.x, c.y, BOX, drawCrystal0, c);
}
function drawCrystal0(c) {
  const g = c.grow < 1 ? c.grow * (2 - c.grow) : 1,
    f = c.flash > 0 ? 1 : 0,
    pu = Math.sin(GS.time * 5 + c.x) > 0 ? 1.6 : 0.6;
  if (GS.SHMODE) {
    setH(26 * g);
    quad(R['crystal' + c.hue], c.x, c.y, c.rot, c.s * g, c.s * g, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  const sc = c.hue ? [0.3, 0.32, 0.34] : [0.19, 0.25, 0.18],
    bs = 10 * c.s * g * 0.98;
  for (let k = 0; k < 16; k++) {
    const sh = 0.55 + (0.45 * k) / 15;
    quad(R.pixel, c.x, c.y - 4 * g - k * g, c.rot, bs, bs, sc[0] * sh, sc[1] * sh, sc[2] * sh, 1, 0, 0, 0, f);
  }
  quad(R['crystal' + c.hue], c.x, c.y - 20 * g, c.rot, c.s * g, c.s * g, 1, 1, 1, 1, pu, pu, pu, f);
} // plain metal sides rising to the painted top: no stack of repeated hazard stripes
function drawBurnBarrel(f) {
  return scaled(f.x, f.y, BARREL, drawBurnBarrel0, f);
}
function drawBurnBarrel0(f) {
  if (f.tip) {
    const k = f.tip.t;
    if (drawStreet3D('burn', f.x, f.y, 0, scaleNow(), k * k, f.tip.fa, 0, k * k * 14.5 * scaleNow())) return; // (over on its side: trample.js)
  }
  if (GS.SHMODE && propShadow('o_burn', f.x, f.y)) return;
  if (GS.SHMODE) {
    setH(18);
    quad(R.rustdisc, f.x, f.y, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  if (!drawProp('o_burn', f.x, f.y))
    for (let k = 0; k <= 17; k++) {
      const sh = 0.4 + (0.6 * k) / 17;
      quad(R.rustdisc, f.x, f.y - k, f.ph, 1, 1, sh, sh, sh, 1, 0, 0, 0, 0);
    }
  const fk = (0.8 + Math.sin(GS.time * 13 + f.ph) * 0.2) * drumLit(f);
  quad(
    R.bbtop,
    f.x,
    f.y - (pick3dOn('st_burn') ? 16.5 * TILT : 18),
    f.ph,
    1,
    pick3dOn('st_burn') ? 0.92 : 1,
    1,
    1,
    1,
    1,
    1.1 * fk,
    0.95 * fk,
    0.9 * fk,
    0
  ); // (embers down in it, not a lamp)
}
// yours, a can of fuel (traps.js), in his hand on its way down and then where he set it
const CAN_E = new WeakMap();
export function drawFuelCan(b, x, y, z, yaw) {
  let e = CAN_E.get(b);
  if (!e) CAN_E.set(b, (e = { still: true }));
  drawPick3D(e, 'jerry', pickTurn(yaw, 0, 0), x, y, z, CAN.k, CAN.k, 1, 99);
}
function drawPutting(P) {
  const g = GS.putting,
    h = P._put;
  if (!g.held || !h) return;
  const a = P.bodyA ?? P.aimA;
  // (over the car he's leaning on: brought up toward the eye, it stays in the same place in the picture)
  if (g.car) drawGear(g, 'charge', h[0], h[1] + 18 * TILT, (h[2] + 17) * TILT, g.car.a + 0.35);
  else drawFuelCan(g, h[0], h[1], h[2] - CAN.grip * CAN.k, a);
}
function drawBarrel(b) {
  if (b.gas) return drawFuelCan(b, b.x, b.y, b.z || 0, b.yaw || 0);
  return scaled(b.x, b.y, BARREL, drawBarrel0, b);
}
function drawBarrel0(b) {
  if (GS.SHMODE && propShadow('o_drum', b.x, b.y)) return;
  if (GS.SHMODE) {
    setH(16);
    quad(R.canister, b.x, b.y, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  if (drawProp('o_drum', b.x, b.y)) return;
  for (let k = 0; k <= 9; k++) {
    const sh = 0.62 + (0.38 * k) / 9;
    quad(R.canister, b.x, b.y - k * 1.6, 0, 1, 1, sh, sh * 0.96, sh * 0.94, 1, 0, 0, 0, 0);
  }
} // fewer, lighter slices: a drum, not a dark capsule
function drawPillar(p) {
  if (drawStreet3D('post', p[0], p[1])) return;
  drawPole(p[0], p[1], 56, 6, 0.4);
}
// a door (doors.js), its leaves on their hinges (world/leaf.js), and the chain through its handles
const DOOR_H = 24; // how far up the picture it stands
function drawDoor(b) {
  drawLeaves(b);
  if (!b.chained || GS.SHMODE) return;
  const [sx, sy] = doorSet(b);
  figFlush();
  drawChain(b.x + sx, b.y + sy, b.chainT);
}
// the chain through the handles of a door shut from outside (the diner's: game/moments.js), looped twice and hung with a
// padlock; it jumps when a round hits it
function drawChain(x, y, t0) {
  const j = Math.max(0, 1 - (GS.time - (t0 ?? -9)) * 2.6),
    rat = j * Math.sin(GS.time * 55) * 1.3,
    hy = y - DOOR_H * 0.45,
    W = 9.5; // (from the middle to where it goes round each handle)
  for (const [sag, up, k] of [
    [2.2, -1.6, 0.78],
    [5.2, 0.6, 1],
  ]) {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1,
        px = x + u * W + rat * 0.3,
        py = hy + up + sag * (1 - u * u) + rat * (1 - Math.abs(u)),
        a = Math.atan2(-2 * sag * u, W);
      quad(R.limb, px + 0.4, py + 0.9, a, 0.13, 0.17, 0.02, 0.02, 0.02, 0.7, 0, 0, 0, 0); // (its shadow on the wood)
      if (i % 2) quad(R.limb, px, py, a, 0.13, 0.17, 0.5 * k, 0.51 * k, 0.53 * k, 1, 0, 0, 0, 0);
      else quad(R.pixel, px, py, a, 0.62, 0.24, 0.66 * k, 0.67 * k, 0.69 * k, 1, 0, 0, 0, 0); // (every other link edge on)
    }
  }
  const px = x + rat * 0.6,
    py = hy + 8.4 + rat * 0.5;
  lineQ(px - 1.2, py - 1, px - 1.2, py - 3, 0.7, 0.62, 0.63, 0.65, 1, 0, 0, 0, 0, R.pixel);
  lineQ(px + 1.2, py - 1, px + 1.2, py - 3, 0.7, 0.62, 0.63, 0.65, 1, 0, 0, 0, 0, R.pixel);
  lineQ(px - 1.2, py - 3, px + 1.2, py - 3, 0.7, 0.62, 0.63, 0.65, 1, 0, 0, 0, 0, R.pixel);
  quad(R.pixel, px + 0.4, py + 1.3, 0, 1.15, 1, 0.05, 0.04, 0.03, 0.7, 0, 0, 0, 0);
  quad(R.pixel, px, py + 0.8, 0, 1.1, 0.95, 0.62, 0.48, 0.2, 1, 0, 0, 0, 0); // the padlock, brass
  quad(R.pixel, px, py + 1, 0, 0.18, 0.36, 0.06, 0.05, 0.03, 1, 0, 0, 0, 0);
}
const UPRIGHT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function drawShutter(b) {
  const hz = b.side === 0 || b.side === 2,
    Rm = hz ? UPRIGHT : [0, -1, 0, 1, 0, 0, 0, 0, 1],
    lift = b.lift || 0;
  if (!pick3dOn('shutter')) {
    if (!GS.SHMODE)
      quad(R.pixel, b.x, b.y - 14 - lift * 14, 0, hz ? 20 : 2, 14 * (1 - lift) + 1, 0.5, 0.53, 0.55, 1, 0, 0, 0, 0);
    return;
  }
  const E = b.E3 || (b.E3 = { a: {}, b: {} });
  const sh = b.hitT > 0 ? Math.sin(GS.time * 90) * 1.2 : 0; // (rattling in its runners as they hit it from inside)
  if (lift < 0.97) drawPick3D(E.a, 'shutter', Rm, b.x + sh, b.y, lift * 28, 1, Math.max(0.03, 1 - lift), 1, 99);
  drawPick3D(E.b, 'shutbox', Rm, b.x, b.y, 0, 1, 1, 1, 99);
}
// g: one of the three at the bridge you aren't on (signal.js), or none: the night's own
let genAt = null;
function drawGen(g) {
  genAt = g || GS.obj;
  return scaled(genAt.x, genAt.y, GEN, drawGen0);
}
function drawGen0() {
  const { x: X, y: Y } = genAt,
    own = genAt === GS.obj;
  if (GS.SHMODE && propShadow('o_gen', X, Y)) return;
  if (GS.SHMODE) {
    setH(18);
    quad(R.gen, X, Y, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  const ok = GS.obj.hp / GS.obj.max,
    fl = Math.sin(GS.time * 9) > 0 ? 1 : 0.3,
    lamp = (x, y) =>
      own &&
      quad(
        R.glow,
        x,
        y,
        0,
        0.07,
        0.07,
        0,
        0,
        0,
        1,
        ok > 0.35 ? 0.3 : 1.4 * fl,
        ok > 0.35 ? 1 : 0.15 * fl,
        ok > 0.35 ? 0.35 : 0.1,
        0
      ); // green while it runs, a red flicker when it is failing
  if (drawProp('o_gen', X + (own && callRuns() ? Math.sin(GS.time * 70) * 0.35 : 0), Y)) {
    // (shaking, as it runs)
    lamp(X + 11, Y + 2);
    return;
  } // the status lamp on its panel door
  for (let k = 0; k <= 9; k++) {
    const sh = 0.45 + (0.5 * k) / 9;
    quad(R.gen, X, Y - k * 2, 0, 1, 1, sh, sh, sh, 1, 0, 0, 0, 0);
  }
  lamp(X + 13, Y - 10);
}
// you, climbing the truck (fig3d.js)
const drawClimber = p => drawOnTruck(drawRanger, p);
// one of the dead, hanging off its side
const drawClinger = e => drawOnTruck(drawEnemy, e);
// a boss towers over the clutter it wades through; but one that walks as a man does is behind a car it stands behind (his
// boots were drawn on its roof). The Abomination climbs over things, and Roadkill's long body reaches out over them
function bossKey(e) {
  let k = e.y + 240;
  if (e.btype === 'abom' || e.btype === 'roadkill' || (e.z || 0) > 10 || GS.time < (e.thruT || 0)) return k;
  for (const c of cars) {
    const dx = e.x - c.x,
      dy = e.y - c.y;
    if (dx * dx + dy * dy > 110 * 110) continue;
    const [hl, hw] = carHalf(c),
      ca = Math.cos(c.a),
      sa = Math.sin(c.a),
      u = dx * ca + dy * sa,
      v = -dx * sa + dy * ca,
      qu = clamp(u, -hl, hl),
      qv = clamp(v, -hw, hw);
    // (the nearest of the car to him is further down the screen than he is)
    if (qu * sa + qv * ca - dy > 0.35 * Math.hypot(u - qu, v - qv)) k = Math.min(k, carKey(c) - 0.5);
  }
  return k;
}
// someone getting into the truck: inside its cab, it's drawn over them
const cabKey = o => (o.getIn && o.getIn.under ? Math.min(o.y, carKey(GS.truck) - 0.5) : o.y);
// a can standing by the truck, full or empty, or on its way down to there off his back (journey.js: fuelRow)
function drawRowCan(q) {
  drawPick3D(q, 'jerry', q.R, q.x, q.y, q.z, CAN_K, CAN_K, 1, 99, CAN_MID);
  if (q.eye === undefined || q.t !== undefined) return;
  const L = q.lash || (q.lash = {}); // (still lashed on)
  L.eye = q.eye;
  drawPick3D(L, 'canlash', q.R, q.x, q.y, q.z, CAN_K, CAN_K, 1, 99, CAN_MID);
}
function drawCan(c) {
  // a jerrycan of fuel lying on its side on the road, in 3D (its X up), a shine running over it now and then
  if (!c.reg && pick3dOn('jerry')) {
    if (c._yaw === undefined) c._yaw = (Math.sin(c.x * 12.9898 + c.y * 78.233) * 43758.5453) % TAU;
    const s = CAN_K,
      u = (GS.time + (c.t || 0)) % 2.6;
    return drawPick3D(
      c,
      'jerry',
      pickTurn(c._yaw, c._yaw, Math.PI / 2),
      c.x,
      c.y,
      2.6 * s,
      s,
      s,
      1,
      u < 0.5 ? -10 + u * 40 : 99,
      CAN_MID
    );
  }
  return scaled(c.x, c.y, JERRY, drawCan0, c);
}
function drawCan0(c) {
  setH(14);
  quad(
    R[c.reg || 'fuelcan'],
    c.x,
    c.y - 8 + Math.sin(c.t * 3) * 2,
    Math.sin(c.t) * 0.2,
    c.reg ? 1.35 : 1,
    c.reg ? 1.35 : 1,
    1,
    1,
    1,
    1,
    1.4,
    1.4,
    1.4,
    0
  );
}
export function drawCasters() {
  DQ.length = 0;
  const push = (y, f, a) => DQ.push({ y, f, a });
  const tx0 = Math.max(0, Math.floor((GS.camX - 60) / TILE)),
    tx1 = Math.min(MW - 1, Math.floor((GS.camX + viewW + 60) / TILE)),
    ty0 = Math.max(0, Math.floor((GS.camY - 60) / TILE)),
    ty1 = Math.min(MH - 1, Math.floor((GS.camY + viewH + 120) / TILE));
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++) {
      const i = ty * MW + tx,
        t = ttype[i];
      if (t === 5 || t === 1 || t === 9) push((ty + 1) * TILE - 0.5, drawBlock, i);
      else if (t === 8) push((ty + 0.5) * TILE - 2, drawGrave, i);
    }
  if (!(GS.SHMODE > 1)) drawWeeds(push, tx0, tx1, ty0, ty1);
  const vis = (x, y, m = 130) =>
    x > GS.camX - m && x < GS.camX + viewW + m && y > GS.camY - m && y < GS.camY + viewH + m * 1.4;
  for (const c of cars) if (vis(c.x, c.y)) push(carKey(c), drawCar, c); // (one blown up: its burnt-out shell)
  for (const c of GS.vehIn || []) if (vis(c.x, c.y, 300)) push(carKey(c), drawCar, c); // (one still driving in: the Fire Chief's engine)
  if (
    GS.truck &&
    GS.truck.driver &&
    !GS.truck.driver.in &&
    GS.truck.garage &&
    (GS.truck.garage.open || GS.seeIn) &&
    !GS.NOHERO
  )
    push(cabKey(GS.truck.driver), drawRanger, GS.truck.driver); // the driver, by his cab, once the door is up
  if (GS.truck && !GS.truck.gone && (!GS.NOHERO || GS.SHMODE === 1))
    for (const o of GS.truck.getting || []) if (!o.driver) push(cabKey(o), drawRanger, o); // your people, getting into it
  for (const q of fuelRow()) push(q.y, drawRowCan, q); // the cans set down beside it
  if (GS.truck && !GS.truck.gone && vis(GS.truck.x, GS.truck.y, 200)) {
    push(carKey(GS.truck), drawCar, GS.truck); // the convoy truck come for you
    push(carKey(GS.truck) + 0.005, drawTruckGun, GS.truck); // and the gun on it (truckgun.js)
  }
  for (const w of GS.wrecks) if (!w.car && vis(w.x, w.y)) push(w.y + 20, drawWreck, w);
  for (const d of GS.decor) if (vis(d.x, d.y, d.fixed ? 240 : 130)) push(decorKey(d), drawDecor, d);
  for (const L of lamps) if (vis(L.bx, L.by)) push(L.by, drawLampPole, L);
  for (const t of trees) if (vis(t.x, t.y)) push(t.y, drawTrunk, t);
  for (const r of roofs)
    if (vis(r.x, r.y, 200))
      for (const [ox, oy] of [
        [-110, -40],
        [110, -40],
        [-110, 40],
        [110, 40],
      ])
        push(r.y + oy, drawPillar, [r.x + ox, r.y + oy]);
  for (const c of GS.crates) push(c.y, drawCrate, c);
  for (const o of GS.opened) if (vis(o.x, o.y, 60)) push(o.y, drawOpened, o);
  for (const k of GS.pickups) if (vis(k.x, k.y, 40) && pickup3D(k)) push(k.y, drawPick, k);
  for (const k of deedPicks()) if (vis(k.x, k.y, 40) && pickup3D(k)) push(k.y, drawPick, k);
  for (const k of GS.boonDrops || []) if (vis(k.x, k.y, 40) && pickup3D(k, true)) push(k.y, drawBoonPick, k);
  for (const h of GS.chutesDown) if (vis(h.x, h.y, 160)) push(h.cy - 30, drawChuteDown, h);
  if (!GS.NOHERO || GS.SHMODE === 1) for (const b of GS.buddies) push(b.y, drawRanger, b);
  for (const b of GS.leftGuns || []) if (vis(b.x, b.y)) push(b.y - 19, drawLeftGun, b); // the gun of one who got up without it
  for (const b of GS.fallen || []) if (vis(b.x, b.y)) push(b.y - 18, drawHero3D, b); // (lying: under whoever stands by them)
  for (const b of victims) if (vis(b.x, b.y)) push(b.y - 18, drawHero3D, b); // (the town's own dead: the same)
  for (const c of crystals) {
    if ((c.alive || c.wreck) && vis(c.x, c.y)) push(c.y + (box3dOn() ? 6 : 16), drawCrystal, c);
    if (c.door && vis(c.door.x, c.door.y)) push(c.door.y + (c.door.still ? -14 : 8), drawBoxDoor, c);
  }
  for (const d of GS.chairs) if (vis(d.x, d.y, 30) && chairSeen(d)) push(d.y - (d.still ? 0 : 1), drawChair, d);
  for (const d of GS.dropped) if (vis(d.x, d.y, 90)) push(d.y - (d.still ? 24 : 0), drawDropped, d);
  if (!GS.SHMODE) for (const f of GS.flat) if (vis(f.x, f.y)) push(f.y + (f.w ? 6 : -22), drawFlat, f); // (a fence going over: trample.js)
  for (const f of fires) if (vis(f.x, f.y)) push(f.y + (f.tip ? -6 : 12), drawBurnBarrel, f);
  for (const b of GS.barrels) if (!b.dead && vis(b.x, b.y)) push(b.y + 10, drawBarrel, b);
  {
    const B = liveBlock();
    if (B) for (const c of B.cars) if (vis(c.x, c.y)) push(c.y + 20, drawRoadblock, [c, B]);
  } // the wrecks across the convoy's road: there from the moment you arrive at a place you'll leave by truck
  if (!GS.SHMODE) for (const h of HATCHES) if (h.open > 0 && h.open < 1 && vis(h.x, h.y)) push(h.y - 60, drawHatch, h); // (a lid being shoved off, lifted as it goes: with the street's things; lying flat, with the street: drawFlatHatches)
  for (const e of GS.corpses) if (!e.offRoof && vis(e.x, e.y)) push(e.y - 18, drawEnemy, e);
  for (const e of GS.crew) if (vis(e.x, e.y)) push(e.y - 18, drawEnemy, e); // (Engine 4's: game/engine4.js)
  for (const p of GS.pieces) if (!aloft(p) && vis(p.x, p.y)) push(p.y - 16, drawFig3D, p); // (an arm, a leg, a shield: pieces.js)
  for (const q of GS.parts)
    if (q.pc && !aloft(q.pc) && vis(q.x, q.y)) push(q.y - 16 + Math.min(24, q.z), drawFig3D, q.pc);
  if (!GS.SHMODE) for (const e of GS.corpses) if (!e.burnt && vis(e.x, e.y, 20)) push(e.y - 17, drawFlies, e); // (life.js)
  if (!GS.SHMODE) for (const e of lying) if (vis(e.x, e.y, 20)) push(e.y - 17, drawFlies, e);
  if (!GS.SHMODE) for (const e of victims) if (vis(e.x, e.y, 20)) push(e.y - 17, drawFlies, e); // (the town's dead too)
  for (const r of rats) if (vis(r.x, r.y, 20)) push(r.y, drawRat, r);
  for (const s of sheets) if (vis(s.x, s.y, 30)) push(s.y - 6, drawSheet, s); // (lying flat: under whoever walks over it)
  if (GS.pits) for (const p of GS.pits) if (!p.sunk && vis(p.x, p.y, 70)) push(p.y - 30, drawSpoil, p);
  tombProps(push); // (the Gravekeeper under a headstone)
  for (const h of heaves()) if (vis(h.x, h.y, 40)) push(h.y - 6 - (1 - heaveK(GS.boss, h)) * 4, drawHeave, h);
  for (const c of crows) if (vis(c.x, c.y - c.z * 0.5, 60)) push(c.y + (c.z > 30 ? 60 + c.z : 0), drawCrow, c);
  {
    let L = GS.enemies.filter(e => (!e.fly || e.hid) && vis(e.x, e.y));
    if (GS.SHMODE === 2) {
      L = L.filter(e => (e._fd = d2(e.x, e.y, GS.FLX, GS.FLY)) < 800 * 800);
      if (L.length > FL_CAP) {
        L.sort((a, b) => (b.big ? 1 : 0) - (a.big ? 1 : 0) || a._fd - b._fd);
        L.length = FL_CAP;
      } // a boss always throws its shadow
    } // the flashlight's shadows: only the nearest of a crowd (the ones behind stand in their shadows anyway)
    else if (GS.SHMODE === true) {
      for (const e of L) e._lod = false;
      if (L.length > MOON_CAP && GS.P) {
        const M = L.slice();
        for (const e of M) e._fd = d2(e.x, e.y, GS.P.x, GS.P.y);
        M.sort((a, b) => a._fd - b._fd);
        for (let i = MOON_CAP; i < M.length; i++) if (!M[i].big && !M[i].dying) M[i]._lod = true;
      }
    } // the moon's shadows: in a big crowd, the ones further off cast a soft blob, not every limb
    for (const e of L)
      if (e.cling && GS.truck && !GS.truck.gone)
        push(carKey(GS.truck) + 0.003, drawClinger, e); // with the truck they hang off: on its near side too
      else push(e.type === 'queen' ? bossKey(e) : e.y, drawEnemy, e);
  }
  if (GS.P && onTruck(GS.P) && !GS.NOHERO)
    push(carKey(GS.truck) + 0.01, drawClimber, GS.P); // up its ladder and along its roof (walking round to it, he's where he stands: behind the truck when it's between you and him)
  else if (GS.P && (GS.state !== 'over' || GS.P.down > 0) && !GS.NOHERO && !GS.P.ride) {
    // (up against a wall, the half of your ring that lies under it goes up it, faintly, behind you: it was cut in two)
    if (!GS.SHMODE && [-12, 0, 12].some(d => solidPt(GS.P.x + d, GS.P.y - GS.P.r - 6)))
      push(GS.P.y - 0.01, ringUp, GS.P);
    push(GS.P.y, drawRanger, GS.P);
    if (GS.putting) push(GS.P.y + 0.02, drawPutting, GS.P);
  } else if (GS.P && GS.P.ride === 'truck' && GS.truck && !GS.NOHERO) push(carKey(GS.truck) + 0.02, drawClimber, GS.P); // up on the truck, on its gun // aboard the chopper, you're up in its door; dead, you lie where you fell
  for (const s of rideCiv()) push(s.y, drawRanger, s);
  if (GS.obj && GS.obj.type === 'gen' && GS.obj.hp > 0) push(GS.obj.y, drawGen, null);
  for (const g of callGens()) push(g.y, drawGen, g);
  if (GS.obj && GS.obj.type === 'siege') {
    if (!GS.NOHERO || GS.SHMODE === 1) for (const s of GS.obj.off || GS.obj.civ) push(s.y, drawRanger, s);
  }
  for (const b of GS.planks) {
    if (!vis(b.x, b.y, 90)) continue;
    push(b.y + 18, drawPosts, b);
    for (const { d } of b.pl) if (d) push(fellKey(d), drawFell, d);
  }
  for (const [i, y] of doorFrames()) if (vis(((i % MW) + 0.5) * TILE, y)) push(y - 0.6, drawWall, i);
  for (const b of GS.doors || []) {
    if (b.off || !vis(b.x, b.y, 60)) continue;
    if (b.steel || !b.broken) push(b.y + 18, b.steel ? drawShutter : drawDoor, b);
    else for (const d of b.fell || []) push(fellKey(d), drawFell, d);
  }
  if (GS.obj && GS.obj.type === 'rescue' && (GS.obj.s.hp > 0 || GS.obj.s.down > 0) && !GS.obj.joined)
    push(GS.obj.s.y, drawRanger, GS.obj.s);
  for (const c of truckCans()) push(c.y, drawCan, c); // fuel for the truck in the garage
  for (const o of GS.lying || []) if (vis(o.x, o.y)) push(o.y, drawLying, o); // what a boss left lying (Patient Zero's IV pole)
  spanProps(push); // Mill River's gates, and the bridge itself as it goes up
  poolProps(push); // the Starlite's sign, over the pool or in it
  faceProps(push, vis); // the quarry's blasting box, its charges, and the rock they bring down
  magProps(push, vis); // the hospital's scanner, and what it pulls in
  parkProps(push, vis); // the truck stop's trailers and logs
  guardProps(push, vis); // the Guard's gun and mines at Mill River
  oxyProps(push, vis); // St. Mary's oxygen
  wardProps(push, vis); // the hospital's emergency lights
  hoseProps(push, vis); // the fire station's hose
  if (!GS.SHMODE) DQ.sort((a, b) => a.y - b.y); // (shadows: the order is no matter)
  const stones = graves3D();
  if (GS.SHMODE) figHold(true);
  for (const q of DQ) {
    // a run of 3D figures (and the graves among them) goes down before whatever comes next that isn't one
    if (q.f === drawEnemy || q.f === drawWeed || (stones && q.f === drawGrave)) q.f(q.a);
    else if (MOSTLY3D.has(q.f)) figWait(q.f, q.a);
    else {
      figFlush();
      q.f(q.a);
    }
  }
  figHold(false);
  if (!GS.SHMODE && GS.P && !GS.NOHERO && GS.state !== 'over') {
    const P = GS.P,
      over = e =>
        e.type === 'queen' &&
        (e.dead ? e.y - 18 : e.y + 240) > P.y &&
        Math.hypot(P.x - e.x, (P.y - e.y) * 1.2) < e.r * (e.sc || 1) * 1.9 + 24;
    // and the crowd: bodies standing in front of you (drawn after you) and across your figure hide you in a mob,
    // gun, ring and all, so you show through them too, and your ring over them, faintly
    const front = e =>
      !e.dead && !(e.emerge < 1) && e.y > P.y && e.y - P.y < 26 && Math.abs(e.x - P.x) < (e.r || 6) + 12;
    const thick = GS.enemies.reduce((n, e) => n + (front(e) ? 1 : 0), 0), // (how many of them stand over you)
      mob = thick > 0 || GS.buddies.some(front);
    // and whatever's solid just south of you (a trailer, a van, a wall): it stands up over you on the screen, and a man
    // behind a high trailer was gone altogether
    const wall = !P.ride && [10, 24, 38].some(d => solidPt(P.x, P.y + d));
    if (GS.enemies.some(over) || GS.corpses.some(over) || mob || wall) {
      if (mob || wall) youRing(P, thick > 2 ? 0.8 : 0.5); // (under your own figure: it ran across your head and your gun)
      GS.xray = thick > 2 ? 0.8 : 0.5;
      drawOver(drawRanger, P);
      GS.xray = 0;
      GS.gA = 1;
    }
  } // a boss standing over you, alive or dead, or a trailer, never hides you: you show through it, faintly
  for (const g of GS.bangs) {
    const [gx, gy, gz, gs] = thrownAt(g, GS.P);
    setH(gz + 3);
    const what = g.frag ? 'frag' : g.dyn ? 'dyna' : g.flare ? 'flare' : 'flash';
    if (!drawGear(g, what, gx, gy, gz + 2, g.a0 ?? (g.a0 = g.spin), gz > 0.5 ? g.spin : 0, gs))
      scaled(gx, gy - gz, GEAR * gs, quad, R.flashbang, gx, gy - gz, g.spin, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0);
  }
  for (const f of GS.flares) {
    if (f.noise) continue;
    setH(3);
    const fl = 0.8 + 0.2 * Math.sin(f.t * 31);
    if (!drawGear(f, 'flare', f.x, f.y, 0.5, 0.3))
      scaled(f.x, f.y, GEAR, quad, R.pipebomb, f.x, f.y, 0.6, 0.8, 0.6, 1, 0.35, 0.3, 1, 1.4, 0.3, 0.2, 0);
    scaled(
      f.x,
      f.y,
      GEAR,
      quad,
      R.glow,
      f.x + 3.5,
      f.y + 0.6,
      0,
      0.35 * fl,
      0.35 * fl,
      0,
      0,
      0,
      1,
      3 * fl,
      1.2 * fl,
      0.8 * fl,
      0
    );
  } // a burning road flare: the stick and its white-hot tip
  for (const g of GS.tthrows) {
    const [gx, gy, gz, gs] = thrownAt(g, GS.P);
    setH(gz + 3);
    const mine = g.kind === 'mine';
    if (!drawGear(g, mine ? 'mine' : 'clock', gx, gy, gz + 1, g.spin * 0.6, mine ? 0.25 : g.spin * 0.7, gs))
      scaled(gx, gy - gz, GEAR * gs, quad, R.pipebomb, gx, gy - gz, g.spin, 0.8, 0.8, 0.6, 0.6, 0.4, 1, 0, 0, 0, 0);
  } // a mine or a noise maker in the air
  for (const m of GS.lmines) {
    setH(3);
    if (!drawGear(m, 'mine', m.x, m.y, 0, m.x * 0.7))
      scaled(m.x, m.y, GEAR, quad, R.pixel, m.x, m.y, 0, 3.6, 2.6, 0.32, 0.36, 0.28, 1, 0, 0, 0, 0);
    if (m.arm <= 0 && Math.sin(GS.time * 7 + m.x) > 0.4)
      scaled(m.x, m.y, GEAR, quad, R.glow, m.x, m.y - 2, 0, 0.07, 0.07, 0, 0, 0, 1, 2.8, 0.25, 0.15, 0);
  } // a land mine, dug in flat, its light blinking once armed
  for (const f of GS.flares)
    if (f.noise && !f.bell) {
      // (the noise maker's little clock on the ground: a shop's bell rings high up on its wall, not drawn)
      setH(5);
      const sh = Math.sin(GS.time * 60) * 0.6;
      if (!drawGear(f, 'clock', f.x + sh, f.y, 0, f.x * 0.7 + sh * 0.12, Math.sin(GS.time * 47) * 0.07))
        scaled(f.x, f.y, GEAR, quad, R.pixel, f.x + sh, f.y, 0, 2.6, 2.6, 0.75, 0.72, 0.62, 1, 0, 0, 0, 0);
    } // the alarm clock, rattling as it rings
  for (const c of cars)
    if (c.rig && !c.dead) {
      setH(30);
      const [u, v] = c.rigAt || [0, 0],
        x = c.x + u * Math.cos(c.a) - v * Math.sin(c.a),
        y = c.y + u * Math.sin(c.a) + v * Math.cos(c.a),
        z = carTop(c, u, v) * TILT || 4;
      if (!drawGear(c, 'charge', x, y, z, c.a + 0.35))
        scaled(x, y, GEAR, quad, R.pipebomb, x, y - z, c.a + 0.3, 0.9, 0.9, 0.5, 0.55, 0.4, 1, 0, 0, 0, 0);
      if (Math.sin(GS.time * 7) > 0.3)
        scaled(x, y, GEAR, quad, R.glow, x + 1, y - z - 2, 0, 0.09, 0.09, 0, 0, 0, 1, 3, 0.2, 0.15, 0);
    } // a charge taped to the roof, its light blinking
  for (const m of GS.mines) {
    setH(4);
    if (!drawGear(m, 'clay', m.x, m.y, 0, m.a))
      scaled(m.x, m.y, GEAR, quad, R.pipebomb, m.x, m.y, m.a + Math.PI / 2, 1.3, 0.75, 0.55, 0.62, 0.42, 1, 0, 0, 0, 0);
    if (m.arm <= 0 && Math.sin(GS.time * 6 + m.x) > 0.6)
      scaled(m.x, m.y, GEAR, quad, R.glow, m.x, m.y, 0, 0.08, 0.08, 0, 0, 0, 1, 2.5, 0.2, 0.15, 0);
  } // a claymore, curved face out, its arming light blinking
  for (const m of GS.molos) {
    setH(m.z);
    if (drawGear(m, 'bottle', m.x, m.y, m.z, m.spin * 0.35, m.spin)) {
      const l = Math.cos(m.spin) * 4.2; // the rag alight, streaming out behind
      tongue(
        m.x + Math.cos(m.spin * 0.35) * l,
        m.y - m.z + Math.sin(m.spin * 0.35) * l,
        0.3,
        -clamp(m.vx || 0, -1, 1) * 0.9,
        0.3,
        1
      );
    } else scaled(m.x, m.y - m.z, GEAR, quad, R.molotov, m.x, m.y - m.z, m.spin, 1, 1, 1, 1, 1, 1, 1.5, 1.5, 1.5, 0);
  }
  for (const b of GS.pbullets)
    if (b.shell && b.t >= 0) {
      setH(b.z);
      scaled(
        b.x,
        b.y - b.z,
        GEAR,
        quad,
        R.grenade,
        b.x,
        b.y - b.z,
        b.spin,
        b.mini ? 0.7 : 1,
        b.mini ? 0.7 : 1,
        1,
        1,
        1,
        1,
        1.5,
        1.5,
        1.5,
        0
      );
    }
  for (const m of GS.darts)
    if (m.t >= 0) {
      setH(m.z + 4);
      scaled(m.x, m.y - m.z, GEAR, quad, R.pipebomb, m.x, m.y - m.z, m.spin, 1, 1, 1, 1, 1, 1, 1.4, 1.4, 1.4, 0);
    }
  // what's up on a roof, or coming off one: over the houses
  for (const p of GS.pieces) if (aloft(p) && vis(p.x, p.y)) drawFig3D(p);
  for (const q of GS.parts) if (q.pc && aloft(q.pc) && vis(q.x, q.y)) drawFig3D(q.pc);
  for (const e of GS.corpses) if (e.offRoof && vis(e.x, e.y)) drawEnemy(e);
  for (const e of GS.enemies)
    if (e.fly && !e.hid) {
      if (e.z > 40 && !GS.SHMODE)
        quad(R.blob, e.x, e.y - topAt(e.x, e.y) * TILT, e.a, 0.55, 0.4, 0, 0, 0, 0.5, 0, 0, 0, 0); // (its shadow, on the roof it's on)
      drawEnemy(e);
    }
  for (const m of GS.mortars) {
    setH(m.z);
    if (m.slab) {
      if (flungStone(m)) continue;
      scaled(
        m.x,
        m.y - m.z,
        GEAR,
        quad,
        R['grave' + m.gk],
        m.x,
        m.y - m.z,
        GS.time * 6,
        1.25,
        1.25,
        1,
        1,
        1,
        1,
        0,
        0,
        0,
        0
      );
      continue;
    }
    if (m.walker) {
      const a = GS.time * 9;
      scaled(
        m.x,
        m.y - m.z,
        GEAR,
        quad,
        R['z_torso' + Math.min(2, m.walker.v || 0)],
        m.x,
        m.y - m.z,
        a,
        1.15,
        1.15,
        1,
        1,
        1,
        1,
        0.6,
        0.6,
        0.6,
        0
      );
      scaled(
        m.x,
        m.y - m.z,
        GEAR,
        quad,
        R['z_head' + Math.min(2, m.walker.hv || 0)],
        m.x + Math.cos(a) * 18,
        m.y - m.z + Math.sin(a) * 18,
        a,
        1.1,
        1.1,
        1,
        1,
        1,
        1,
        0.6,
        0.6,
        0.6,
        0
      );
      continue;
    }
    if (m.flare) {
      if (!drawGear(m, 'flare', m.x, m.y, m.z, GS.time * 3, GS.time * 9))
        scaled(
          m.x,
          m.y - m.z,
          GEAR,
          quad,
          R.pixel,
          m.x,
          m.y - m.z,
          GS.time * 9,
          5,
          1.3,
          0.62,
          0.1,
          0.08,
          1,
          0.25,
          0.04,
          0.03,
          0
        ); // the stick: red paper, lit only at its end (render.js)
      continue;
    }
    if (m.ext)
      scaled(m.x, m.y - m.z, GEAR, quad, R.cf_ext, m.x, m.y - m.z, GS.time * 7, 1.6, 1.6, 1, 1, 1, 1, 0, 0, 0, 0);
    else if (m.rock)
      scaled(
        m.x,
        m.y - m.z,
        GEAR,
        quad,
        R.rockchip,
        m.x,
        m.y - m.z,
        GS.time * 5,
        3.4,
        3.4,
        0.62,
        0.6,
        0.56,
        1,
        0,
        0,
        0,
        0
      );
    else
      scaled(m.x, m.y - m.z, GEAR, quad, R.acid, m.x, m.y - m.z, GS.time * 6, 1.4, 1.4, 1, 1, 1, 1, 1.5, 1.5, 1.5, 0);
  }
  for (const b of GS.butterflies) {
    setH(b.z);
    const f = Math.abs(Math.sin(b.t * 16));
    for (const sd of [-1, 1])
      quad(
        R.bf_wing,
        b.x + Math.cos(b.a + (sd * Math.PI) / 2) * 2.4 * f,
        b.y - b.z + Math.sin(b.a + (sd * Math.PI) / 2) * 2.4 * f,
        b.a + sd * 1.2,
        (0.3 + f * 0.7) * 0.5,
        sd * 0.5,
        0.6 * b.hue,
        0.58,
        0.55,
        1,
        0,
        0,
        0,
        0
      );
  }
  const heli = GS.evac || GS.flyby;
  if (heli && (GS.SHMODE || heli.z < 20)) {
    const e = heli;
    setH(e.z + 60);
    drawHeli(e);
    heliCrew(e);
    heliRotor(e);
  } // in the air it is drawn later, over roofs and trees
}
// on the ride out the gun shows by what it does, not by a drawing of it: the flash at the right-hand door and the
// brass falling from it to the street (the tracers, hits and heat ring are drawn with the other effects)
// a boss's thing left lying in the road: in 3D, on its side (its length along the ground, what stood up from it now
// standing out sideways), its own size at the boss's scale
function drawLying(o) {
  if (o.kerb && !GS.SHMODE) drawStreet3D('gravekerb', o.x, o.y + 26, 0, 1, 0, 0, 0, 0, 'k' + o.id);
  if (o.stone) return drawStreet3D(o.m, o.x, o.y, o.a, o.s, 0.94, o.fa, 0, 0, o.id);
  if (!pick3dOn(o.m)) return;
  const c = Math.cos(o.a),
    s = Math.sin(o.a),
    k = FIGK * 1.62,
    E = o.E || (o.E = { id: 16000 + Math.floor(Math.random() * 900) });
  drawPick3D(E, o.m, [c, 0, s, s, 0, -c, 0, 1, 0], o.x, o.y, 5 * k, k, k, 1, 99);
}
// a headstone the Gravekeeper has thrown, the very one he pulled up, turning end over end in the air
function flungStone(m) {
  if (!graves3D()) return false;
  const s = STONE_K[m.gk],
    a = Math.atan2(m.ty - m.y0, m.tx - m.x0);
  drawPick3D(m.E || (m.E = {}), 'st_grave' + m.gk, pickTurn(0.6, a + Math.PI / 2, m.t * 7), m.x, m.y, m.z / (TILT || 0.45) + 8, s, s, 1, 99, [0, 0, m.gk === 6 ? 7 : 20]); // prettier-ignore
  figFlush();
  return true;
}
// the helicopter: in 3D when its mesh is in (nose along its heading; its height drawn as the picture's was, a third
// of it up the screen, and a little bigger the higher it is), else its picture
// In the air it leans as a helicopter flies: into its turns (BANK per radian a second of turn), nose down as it
// gathers speed and up as it slows (PITCH per px/s/s), each eased; on the ground it sits level
const HELI_E = { id: 15500 },
  HB = { bank: 0.5, maxB: 0.38, pitch: 0.0016, maxP: 0.16, ease: 3 };
function heliLean(e) {
  const L = e._lean || (e._lean = { t: GS.time, ha: e.ha ?? 2.4, x: e.hx, y: e.hy, v: 0, b: 0, p: 0 }),
    dt = GS.time - L.t;
  if (dt <= 0 || dt > 0.25) {
    L.t = GS.time;
    return L;
  } // (once a frame; a pause resets it)
  const turn = angDiff(L.ha, e.ha ?? 2.4) / dt,
    v = Math.hypot(e.hx - L.x, e.hy - L.y) / dt,
    acc = (v - L.v) / dt,
    air = clamp(e.z / 60, 0, 1),
    k = 1 - Math.exp(-HB.ease * dt);
  L.b += (clamp(-turn * HB.bank, -HB.maxB, HB.maxB) * air - L.b) * k;
  L.p += (clamp(acc * HB.pitch + v * 0.0006, -HB.maxP, HB.maxP) * air - L.p) * k;
  Object.assign(L, { t: GS.time, ha: e.ha ?? 2.4, x: e.hx, y: e.hy, v });
  return L;
}
export function drawHeli(e) {
  const s = (1 + e.z / 900) * 2, // (its mesh is made at half size)
    a = e.ha ?? 2.4,
    c = Math.cos(a),
    sn = Math.sin(a);
  if (pick3dOn('heli')) {
    const L = heliLean(e),
      cb = Math.cos(L.b),
      sb = Math.sin(L.b),
      cp = Math.cos(L.p),
      sp = Math.sin(L.p);
    // yaw · pitch · roll, row by row
    const P = [cp, sp * sb, sp * cb, 0, cb, -sb, -sp, cp * sb, cp * cb],
      M = [
        c * P[0] - sn * P[3],
        c * P[1] - sn * P[4],
        c * P[2] - sn * P[5],
        sn * P[0] + c * P[3],
        sn * P[1] + c * P[4],
        sn * P[2] + c * P[5],
        P[6],
        P[7],
        P[8],
      ];
    if (
      drawPick3D(HELI_E, 'heli', M, e.hx, e.hy, (e.z * 0.35) / Math.max(0.2, TILT) + 12 * s, s, s, 1, 99, [0, 0, 12])
    ) {
      // (it leans about the middle of its cabin, not its wheels)
      figFlush();
      return;
    }
  }
  const hk = e.t >= e.land ? 0.8 : 1.4;
  quad(R.heli, e.hx, e.hy - e.z * 0.35, a, s / 2, s / 2, 1, 1, 1, 1, hk, hk, hk, 0);
}
export function heliCrew(e) {
  const r = e.ride;
  if (!r || GS.SHMODE || e.z < 20) return;
  const S = 1 + e.z / 900,
    G = gunPose(e);
  setH(e.z + 65);
  if (r.flashT > 0)
    drawMuzzles([
      {
        x: G.fx + Math.cos(G.a) * 6 * S,
        y: G.fy + Math.sin(G.a) * 6 * S,
        rot: G.a,
        kind: 'big',
        fs: 1.1 * S,
        life: r.flashT,
        max: 0.05,
        al: 1,
      },
    ]);
  for (const k of r.cases) {
    const q = k.t / 0.7,
      x = lerp(k.x0, k.x, q),
      y = lerp(k.y0, k.y, q * q),
      sc = (0.7 - q * 0.25) * S;
    setH(lerp(e.z + 60, 4, q));
    scaled(x, y, GEAR, quad, R.shell, x, y, k.rot + k.t * 22, sc, sc, 1, 0.85, 0.5, 1, 0.12, 0.1, 0.04, 0);
  } // the brass, out of the door and down to the street
}
export function heliRotor(e) {
  // the disc of its four main blades (paint/survivors.js), the hub on the mast ahead of centre
  const S = 1 + e.z / 900,
    ha = e.ha ?? 2.4,
    cx = e.hx + Math.cos(ha) * 48 * S,
    cy = e.hy - e.z * 0.35 + Math.sin(ha) * 48 * S,
    k = (136 * S) / 64;
  setH(e.z + 72);
  quad(R.rotor, cx, cy, GS.time * 24, k, k, 1, 1, 1, GS.SHMODE ? 0.8 : 1, 0, 0, 0, 0);
  if (GS.SHMODE) return;
  for (let b = 0; b < 2; b++) {
    // the grips by the hub, slow enough at that reach to see
    const a = GS.time * 24 + 0.62 + (b * Math.PI) / 2,
      c = Math.cos(a) * 15 * S,
      s = Math.sin(a) * 15 * S;
    lineQ(cx - c, cy - s, cx + c, cy + s, 3.4 * S, 0.1, 0.105, 0.09, 0.85, 0, 0, 0, 0, R.pixel);
  }
}
export const PREG = () => [null, null, null, R.chip, R.rockchip, R.leafbit, R.petalbit, R.brass, R.drop, R.g_meat0];
GS.PARTREG = null;
GS.WETV = 0.42;
// the shade under the ground the Gravekeeper heaves up; and his open graves, where the ground has no surfaces of its own
export function drawFlatPits() {
  if (GS.SHMODE) return;
  setH(0);
  drawFlatHeave();
  if (GROUND.on) return; // (the ground's own holes: ground.js)
  if (!GS.pits || !GS.pits.length) return;
  for (const p of GS.pits) {
    if (Math.abs(p.x - GS.camX - viewW / 2) > viewW || Math.abs(p.y - GS.camY - viewH / 2) > viewH) continue;
    quad(R.pixel, p.x, p.y, 0, 11, 21, 0.25, 0.19, 0.13, 1, 0, 0, 0, 0); // (R.pixel: 4 px a unit)
    if (p.filled) {
      quad(R.pixel, p.x, p.y, 0, 9, 18.5, 0.2, 0.15, 0.1, 1, 0, 0, 0, 0);
      continue;
    }
    quad(R.pixel, p.x, p.y, 0, 9.6, 19.6, 0.13, 0.095, 0.07, 1, 0, 0, 0, 0);
    quad(R.pixel, p.x, p.y + 4, 0, 7.4, 16.4, 0.03, 0.026, 0.022, 1, 0, 0, 0, 0);
  }
}
// the Gravekeeper under his hill (actors/grave-pits.js): the ground broken open over him, in plates and clods, sinking
// again behind
const NOHEAVE = [];
const heaves = () => (GS.boss && GS.boss.mound && GS.boss.mound.length ? GS.boss.mound : NOHEAVE);
// (flat under it: its own shade)
function drawFlatHeave() {
  for (const h of heaves()) {
    const k = heaveK(GS.boss, h);
    if (k > 0.02) quad(R.blob, h.x, h.y + 2, 0, 1.15, 0.95, 0, 0, 0, 0.32 * k, 0, 0, 0, 0);
  }
}
// (a stretch of it: up out of the ground by k, and down into it, never squashed flat: its own shape throughout)
function drawHeave(h) {
  const k = heaveK(GS.boss, h);
  if (k < 0.01 || !pick3dOn(h.m)) return;
  if (!h.R) {
    const c = Math.cos(h.a),
      s = Math.sin(h.a);
    h.R = [c, -s, 0, s, c, 0, 0, 0, 1];
    h.E = {};
  }
  drawPick3D(h.E, h.m, h.R, h.x, h.y, -10.5 * h.s * (1 - k), h.s, h.s, 1, 99);
}
// the spoil heaped along an open grave's east side (pickups.js: spoil)
function drawSpoil(p) {
  if (!pick3dOn('spoil')) return;
  drawPick3D(p.E || (p.E = {}), 'spoil', UPRIGHT, p.x + TILE * 0.9, p.y, 0, 1, 1, 1, 99);
}
// a manhole: its lid, or once shoved off, the black hole and the lid lying beside it
function drawHatch(h) {
  return scaled(h.x, h.y, MANHOLE, drawHatch0, h);
}
// the manholes as they lie flat in the road (shut, or open with the lid beside): drawn with the street, before the
// ring round your feet and the shadows under people, so whoever stands on one stands on it (render.js)
export function drawFlatHatches() {
  for (const h of HATCHES)
    if (
      !(h.open > 0 && h.open < 1) &&
      Math.abs(h.x - GS.camX - viewW / 2) < viewW &&
      Math.abs(h.y - GS.camY - viewH / 2) < viewH
    )
      drawHatch(h);
}
function drawHatch0(h) {
  setH(0);
  if (h.open > 0) quad(R.hatchhole, h.x, h.y, 0, 1.1, 1.1, 1, 1, 1, h.open, 0, 0, 0, 0);
  const d = h.open * 30;
  setH(1 + Math.sin(h.open * Math.PI) * 6); // lifted as it goes
  quad(
    R.hatch,
    h.x + Math.cos(h.side) * d,
    h.y + Math.sin(h.side) * d,
    h.a + h.open * 0.7,
    1.1,
    1.1,
    1,
    1,
    1,
    1,
    0,
    0,
    0,
    0
  );
}
function drawRoadblock([c, B]) {
  const { x, y, a } = wreckPose(c, B); // (where it blocks too: nav.js)
  // a burnt-out car, in 3D as the street's others are (fig3d.js), shoved along as the truck rams it
  const v = c._v || (c._v = { burnt: true, hp: 1, max: 1 });
  v.x = x;
  v.y = y;
  v.a = a;
  if (drawCar3D(v)) return;
  setH(14);
  quad(R.carburn, x, y, a, 1, 1, 0.8, 0.78, 0.74, 1, 0, 0, 0, 0);
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Fire Chief's own fight: what makes it his and nobody else's.
// - Forcible entry. A giant can't get into a building (nav.js: it goes round them), so a house was somewhere to hide
//   from every boss. Not from him: put a wall between you and he walks straight at it and takes it down with the axe,
//   three blocks wide, and comes through. Doors he doesn't even slow for.
// - The blaze. From his first turn on, the fire he brings creeps: every little while a new patch catches beside one
//   already burning (his flares', his engine's), so the street closes up around you as the fight goes on. He walks
//   through it; you can't.
// - Engine 4. The engine he came in is part of the fight: its lights strobe red the whole time; at his first turn it
//   catches and burns, slowly; shot (or burnt) through, it goes up, and if he's beside it then it throws him down, blows
//   his fire out and takes a piece of him with it. His road flares are kept in it: he carries four, and when they're gone he walks back
//   to it for more (a moment at its locker with his back to you); once it's gone, so are the flares.
// - The fire lines. Kept at arm's length he does what a fire crew does to hold a blaze: he burns a line down either side
//   of it. The axe comes down, two lines of fire run along the street from it, one each side of where you're heading and
//   on past you; he braces, and then he comes down between them. Out before they close, through one with a roll, or stand and slip by him with no room to spare. Hurt, he does it again from where he pulls up.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, d2, rand } from '../core/util.js';
import { MH, MW, TILE, cars, houses, ttype } from '../world/map.js';
import { GARAGE } from '../world/map.js';
import { blockPt, firstSolid, flowBig, inCarPt } from '../world/nav.js';
import { breakTile } from '../world/physics.js';
import { firePool } from '../world/fire.js';
import { freeAround } from '../game/boss-flow.js';
import { dust, flashLight, floatText, shake, sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';
import { bossAct, bossWarn } from './bosses.js';
import { showStreak } from '../ui/callouts.js';
import { catching, furyTick, spent } from './chief-out.js';
import { knows } from './fightback.js';
import { JETW, chiefOut, putOut, soakFor } from '../game/hose.js';

// - Water. He's on fire, and while he is his gear is baked hard: bullets, blasts and fire do next to nothing to him. The
//   station's hose puts him out (game/hose.js): his flames go down as it plays on him, then he's out and steaming, his
//   gear cracked, with no flares, no lines and no blaze, and comes at you with the axe and tries to get to a fire to light
//   himself at (chief-out.js). Kept from it, he stays out for JETW.out seconds, or till you've had a third of his health
//   off him; then he lights a road flare on himself and it all comes up again. So it takes the hose three times at the
//   least. (Anywhere there's no hose he's fought as he is: chiefHard)
export const CHIEF = {
  // forcible entry: how much longer than straight at you the way round must be before he goes through instead (in
  // tiles: x times the straight run, plus), how near the wall must be to bother, and how close he stands to swing
  detour: 1.6,
  detourAdd: 5,
  wallNear: 6,
  swingAt: 70,
  look: 0.4, // how often he looks again for a way through, s
  // the blaze: a new patch every few seconds by his phase, up to how many of his burning at once, how long each burns
  blazeGap: [99, 3.4, 2.4],
  blazeMax: [0, 6, 10],
  blazeLife: [14, 19],
  blazeR: 42,
  // Engine 4 burning: the share of its body it loses a second (a parked car on fire goes in a few seconds; this one
  // burns for half a minute), and what its blast does to him if he's within reach of it
  engineBurn: 0.03,
  // the flares: how many he carries, thrown two at a time (every flareEvery by phase); at the engine's locker, how long
  // he takes over the new ones, and how long he tries to get there before he gives it up for a while (giveFor)
  flares: 4,
  flareEvery: [4.5, 3.8, 3.2],
  restock: 1.8,
  restockTry: 14,
  restockFar: 1800, // (further from his engine than this, he doesn't go back: the axe and the rush will do)
  giveFor: 12,
  takes: 0.34, // (of all his health, the most he can lose each time he's out)
  spent: 0.14, // (with less of his health left than this he can't get it lit again: he's out for good)
  relight: 1.3, // (how long he stands and roars as it comes up again)
  blastR: 280,
  blastHurt: 0.08,
  blastStun: 1.6,
  // the fire lines: how far off you have to be (px, life size) and for how long (s) before he burns them, how often by
  // phase, how long the axe is up; the furthest he'll do it from; how far either side of you they run and how far on past
  // you; how fast the fire runs along them (px, life size, a second), how far apart its patches are, how big, how long
  // they burn; how long he's braced before he comes, and how far on past you he'd go; near: by you, it's the axe; how
  // many more, by phase
  far: 380, // (and he comes on faster from further off than this: still slower than you)
  farSp: 1.5,
  lineFar: 340,
  lineWait: 1,
  lineEvery: [4.5, 4, 3.4],
  lineUp: 0.55,
  lineMax: 900,
  lineSide: 165,
  linePast: 260,
  linePace: 1100,
  lineGap: 54,
  lineR: 42,
  lineLife: [4.5, 5.5],
  lineBrace: 0.7,
  lineOver: 90,
  lineNear: 180,
  lineAgain: [0, 1, 1],
};
// his fire's armour is up
export const chiefHard = e => e.btype === 'chief' && !!GS.hose && !chiefOut(e);
// how much can still be taken off him before he goes up again: a third of him for each time he's out, till his last turn
export const chiefTakes = e =>
  !GS.hose || (e.ph || 0) >= 2 ? Infinity : Math.max(0, e.hp - ((e.outHp ?? e.hp) - e.maxHp * CHIEF.takes));
// at one of his turns (queen.js, his phases) it comes up again, unless he's only just been put out
export const chiefTurn = e => chiefOut(e) && e.outHp - e.hp > e.maxHp * 0.15 && chiefRelight(e, true);
// alight again. turn: at one of his turns, which has a roar of its own
export function chiefRelight(e, turn) {
  if (!chiefOut(e)) return;
  e.out = false;
  e.fury = null;
  e.soak = 0;
  if (!turn) {
    e.st = 'roar';
    e.stT = e.busyT = CHIEF.relight;
    sfx.roar(e.x, e.y, 'chief');
  }
  e.toss = [GS.time + 0.1]; // (the flare, struck in his left hand)
  sfx.flareLight(e.x, e.y);
  const [x, y] = (e._burn && e._burn[0]) || [e.x, e.y - 40];
  sparks(x, y, [1, 0.6, 0.25], 22, 260);
  flashLight(x, y, 260, [1.6, 0.8, 0.35], 0.35);
}
// every frame, whatever he's doing (queen.js): how high he's burning (e.lit, 0 to 1: render/flames.js), and when he's
// alight again. The flames go down as the water's on him, and climb back
export function chiefBurn(e, dt) {
  if (!chiefOut(e) && e.soak > 0 && GS.time - (e.soakT ?? 0) > 0.4) e.soak = Math.max(0, e.soak - JETW.dries * dt);
  furyTick(e, dt);
  const to = chiefOut(e) ? catching(e) : 1 - 0.8 * Math.min(1, (e.soak || 0) / soakFor(e)),
    k = e.lit ?? 1;
  e.lit = k + Math.max(-2.5 * dt, Math.min(0.8 * dt, to - k));
  if (
    chiefOut(e) &&
    !spent(e) &&
    !(e.fury && e.fury.to) &&
    (GS.time >= e.outT || chiefTakes(e) <= 0) &&
    e.st === 'move' &&
    !(e.stunT > 0) &&
    !(e.spinT > 0) &&
    GS.state === 'play'
  )
    chiefRelight(e);
}
// a wall he can take down: a building's or a fence, not the map's edge, the garage the truck is kept in, or a crypt
function breakable(i) {
  const t = ttype[i],
    tx = i % MW,
    ty = (i / MW) | 0;
  if (t !== 5 && t !== 9) return false;
  if (tx < 3 || ty < 3 || tx > MW - 4 || ty > MH - 4) return false;
  if (GARAGE && tx >= GARAGE.x - 1 && tx <= GARAGE.x + GARAGE.w && ty >= GARAGE.y - 1 && ty <= GARAGE.y + GARAGE.h)
    return false;
  return !houses.some(o => o.style === 'crypt' && tx >= o.x && tx < o.x + o.w && ty >= o.y && ty < o.y + o.h);
}
// the way through to you, if there's one worth taking: the wall tile in the way and where to stand to swing at it
function plan(e) {
  const P = GS.P;
  if (!firstSolid(e.x, e.y, P.x, P.y, 8)) return null; // (nothing in the way)
  // the first wall along the way to you (past a tree, a car or a post in the street: he goes round those)
  let hit = null;
  const L = Math.hypot(P.x - e.x, P.y - e.y);
  for (let d = 8; d < L; d += 8) {
    const x = e.x + ((P.x - e.x) * d) / L,
      y = e.y + ((P.y - e.y) * d) / L,
      t = ttype[Math.floor(y / TILE) * MW + Math.floor(x / TILE)];
    if (t === 5 || t === 9 || t === 1) {
      hit = { x, y };
      break;
    }
  }
  if (!hit) return null;
  const tx = Math.floor(hit.x / TILE),
    ty = Math.floor(hit.y / TILE),
    i = ty * MW + tx;
  const toWall = Math.hypot(hit.x - e.x, hit.y - e.y),
    straight = Math.hypot(P.x - e.x, P.y - e.y) / TILE;
  if (toWall > CHIEF.wallNear * TILE) return null;
  const here = flowBig ? flowBig[Math.floor(e.y / TILE) * MW + Math.floor(e.x / TILE)] : 65535,
    round = here >= 65535 || GS.bigShut ? 1e9 : here / 2; // (the giants' map: two to a tile)
  if (round < straight * CHIEF.detour + CHIEF.detourAdd) return null; // the way round isn't far: he goes round
  // one wall's thickness, and open (or you) behind it: not a whole block of buildings
  const ux = (P.x - e.x) / (straight * TILE),
    uy = (P.y - e.y) / (straight * TILE);
  let thin = false;
  for (let d = 0.6; d <= 1.6; d += 0.25) {
    const x = hit.x + ux * d * TILE,
      y = hit.y + uy * d * TILE;
    if (!blockPt(x, y)) {
      thin = true;
      break;
    }
  }
  if (!thin || !breakable(i)) {
    if (round < 1e9) return null; // (there is a way round)
    const was = e.br;
    return was && was.side && breakable(was.i) && d2(was.x, was.y, hit.x, hit.y) < (4 * TILE) ** 2
      ? was // (picked already: not one side, then the other)
      : beside(tx, ty, ux, uy);
  }
  return { i, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, ux, uy };
}
// shut out, and straight at you is the end of a wall between two rooms, or a stretch that won't give: the nearest block to it, along the
// face he's at, that does and has a room behind it (at the hospital he stood behind one of those all night)
function beside(tx, ty, ux, uy) {
  const down = Math.abs(uy) > Math.abs(ux),
    sx = down ? 0 : Math.sign(ux),
    sy = down ? Math.sign(uy) : 0,
    open = (x, y) => !blockPt((x + 0.5) * TILE, (y + 0.5) * TILE),
    to = Math.sign(down ? ux : uy) || 1; // (your side of it first)
  for (const k of [1, -1, 2, -2, 3, -3]) {
    const x = tx + (down ? k * to : 0),
      y = ty + (down ? 0 : k * to),
      i = y * MW + x;
    if (breakable(i) && open(x + sx, y + sy) && open(x - sx, y - sy))
      return { i, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, ux: sx, uy: sy, side: true };
  }
  return null;
}
// called as he walks (queen.js): the way he should go instead of round, or null; starts his swing at the wall when
// he's there
export function chiefBreach(e, dt) {
  return breach(e, dt, B => {
    e.st = 'chop';
    e.stT = 0.55;
    e.busyT = e.stT + 1.2;
    e.breachI = B.i;
    sfx.axeRing(e.x, e.y);
    floatText(e.x, e.y - 90, 'Fire department!', '#ffb070', 14);
  });
}
// the other three don't carry an axe for it, but no wall keeps them out for good: with you somewhere they can't get in
// and as near as they can stand, a few seconds of that and they come through (a small ward at the hospital was a place
// to sit out Patient Zero's whole fight)
const SHUT = { t: 4, near: 14, far: 34, by: 10, act: { grave: 'shovel', pz: 'spear', abom: 'stomp' } }; // near: on the giants' map, two to a tile
export function shutOut(e, dt) {
  const at = flowBig ? flowBig[Math.floor(e.y / TILE) * MW + Math.floor(e.x / TILE)] : 65535;
  const d = Math.hypot(GS.P.x - e.x, GS.P.y - e.y) / TILE,
    out = at >= 65535 || (GS.bigShut ? at <= SHUT.near : at >= SHUT.far && d < SHUT.by); // shut out, or right across the building from you with a long way round
  if (!out || !SHUT.act[e.btype]) {
    e.shutT = Math.max(0, (e.shutT || 0) - dt * 0.4); // (stepping in and out of a door doesn't start it over)
    return (e.br = null);
  }
  if ((e.shutT = (e.shutT || 0) + dt) < SHUT.t) return null;
  return breach(e, dt, B => {
    e.shutT = SHUT.t - 1.5; // (more wall behind it: again, before long)
    bossAct(
      e,
      SHUT.act[e.btype],
      0.75,
      () => {
        e.breachI = B.i;
        e.ga = Math.atan2(B.y - e.y, B.x - e.x);
        if (chiefChopWall(e)) {
          sfx.thump(B.x, B.y);
          dust(B.x, B.y, 14, 90, 1.4, 1);
        }
      },
      { arm: true, busy: 0.7 }
    );
  });
}
function breach(e, dt, swing) {
  if (GS.state !== 'play' || !GS.P) return null;
  if ((e.brLook = (e.brLook || 0) - dt) <= 0) {
    e.brLook = CHIEF.look;
    e.br = plan(e);
  }
  const B = e.br;
  if (!B || !breakable(B.i)) return (e.br = null);
  const dx = B.x - e.x,
    dy = B.y - e.y,
    d = Math.hypot(dx, dy) || 1;
  if (d < (CHIEF.swingAt + 20) * GK + e.r * 0.6 && !(e.busyT > 0) && !(e.recT > 0)) {
    e.ga = Math.atan2(dy, dx);
    e.br = null;
    swing(B);
    return null;
  }
  return [dx / d, dy / d];
}
// the axe comes down (bossChop): through the wall it was swung at, three blocks wide so he fits the hole; and any
// chop at all takes down the first bit of wall or fence its blade meets, close in
export function chiefChopWall(e) {
  let i = e.breachI;
  e.breachI = null;
  if (i == null) {
    const c = Math.cos(e.ga),
      s = Math.sin(e.ga);
    for (let d = e.r * 0.6; d < e.r * 0.6 + TILE * 1.4; d += 8) {
      const tx = Math.floor((e.x + c * d) / TILE),
        ty = Math.floor((e.y + s * d) / TILE),
        j = ty * MW + tx;
      if (tx >= 0 && ty >= 0 && tx < MW && ty < MH && ttype[j] && (ttype[j] === 5 || ttype[j] === 9)) {
        if (breakable(j)) i = j;
        break;
      }
    }
  }
  if (i == null || !breakable(i)) return false;
  const tx = i % MW,
    ty = (i / MW) | 0,
    c = Math.abs(Math.cos(e.ga)),
    s = Math.abs(Math.sin(e.ga)),
    wl = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && (ttype[y * MW + x] === 5 || ttype[y * MW + x] === 9),
    h = wl(tx - 1, ty) || wl(tx + 1, ty),
    v = wl(tx, ty - 1) || wl(tx, ty + 1),
    along = h && !v ? [1, 0] : v && !h ? [0, 1] : c > s ? [0, 1] : [1, 0]; // (the way the wall runs: across his swing)
  // three blocks: the one it hit and its neighbours along the wall, or, at a corner, the next on the other side
  // (one block is narrower than he is)
  const at = k => (ty + along[1] * k) * MW + tx + along[0] * k;
  let lo = 0,
    hi = 0;
  while (hi - lo < 2) {
    if (breakable(at(lo - 1)) && (lo - 1 >= -2 || !breakable(at(hi + 1)))) lo--;
    else if (breakable(at(hi + 1))) hi++;
    else break;
  }
  for (let k = lo; k <= hi; k++) breakTile(at(k));
  sparks((tx + 0.5) * TILE, (ty + 0.5) * TILE, [1, 0.85, 0.55], 16, 280);
  shake(0.3);
  return true;
}
// Engine 4, while it stands
export const engineOf = () => cars.find(c => c.engine && !c.dead) || null;
// called as he walks (queen.js), out of flares: the way to Engine 4's locker, or null. There, he takes four more,
// his back to you (an opening). Not with you in his face (he fights), and not for ever if he can't get to it
export function chiefRestock(e, dt, dist) {
  if (!(e.flares <= 0) || GS.state !== 'play' || !GS.P) return null;
  const T = engineOf();
  if (!T || dist < 200 * GK || d2(T.x, T.y, e.x, e.y) > (CHIEF.restockFar * GK) ** 2) return null;
  if ((e.rsGive = (e.rsGive || 0) - dt) > 0) return null;
  if ((e.rsT = (e.rsT || 0) + dt) > CHIEF.restockTry) {
    e.rsT = 0;
    e.rsGive = CHIEF.giveFor;
    return null;
  }
  if (!GS.RUN.flareTold && !knows('chief')) {
    GS.RUN.flareTold = true;
    showStreak('He has no more flares', 'He goes back to his fire truck for more · blow it up when he is next to it');
  }
  // the locker: halfway along the engine's body, on the side he's on
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    sd = -(e.x - T.x) * s + (e.y - T.y) * c >= 0 ? 1 : -1,
    w = sd * (22 + e.r + 6),
    lx = T.x - c * 15 - s * w,
    ly = T.y - s * 15 + c * w,
    dx = lx - e.x,
    dy = ly - e.y,
    d = Math.hypot(dx, dy) || 1;
  if (d < 20 && !(e.busyT > 0) && !(e.recT > 0)) {
    e.rsT = 0;
    e.st = 'act';
    e.act = 'restock';
    e.stT = CHIEF.restock;
    e.actFace = Math.atan2(T.y - e.y, T.x - e.x);
    e.actRec = 0.6;
    e.busyT = CHIEF.restock + 0.5;
    e.clawW = e.clawT = CHIEF.restock;
    sfx.signClang(e.x, e.y); // (the locker's roller door going up)
    e.actFn = () => {
      if (!engineOf()) return; // (it went up while he stood at it)
      e.flares = CHIEF.flares;
      sfx.flareLight(e.x, e.y);
    };
    return null;
  }
  return [dx / d, dy / d];
}
let strobeT = 0;
// every frame of his fight (bossChief): the engine's lights, and the blaze creeping
export function chiefTick(e, dt, ph) {
  const T = engineOf();
  if (T) {
    strobeT += dt;
    const on = Math.floor(strobeT * 5) % 2,
      c = Math.cos(T.a),
      s = Math.sin(T.a),
      fx = T.x + c * 40,
      fy = T.y + s * 40;
    flashLight(fx + (on ? s : -s) * 16, fy - (on ? c : -c) * 16, 220, [1.5, 0.1, 0.05], 0.06); // its lights, strobing red
  }
  if (ph < 1 || chiefOut(e)) return; // (hosed down: nothing of his takes)
  if ((e.blazeT = (e.blazeT ?? 1.5) - dt) > 0) return;
  e.blazeT = CHIEF.blazeGap[ph] * rand(0.8, 1.2);
  const mine = GS.firePools.filter(f => f.chief && f.life > 3);
  if (mine.length >= CHIEF.blazeMax[ph]) return;
  const from = mine.slice();
  if (T && T.fire) from.push({ x: T.x, y: T.y, r: 40 * GK });
  if (!from.length) return;
  for (let k = 0; k < 12; k++) {
    const f = from[(Math.random() * from.length) | 0],
      a = rand(0, TAU),
      r = f.r * 1.6 + rand(0, 20) * GK,
      x = f.x + Math.cos(a) * r,
      y = f.y + Math.sin(a) * r;
    if (blockPt(x, y) || d2(x, y, GS.P.x, GS.P.y) < (70 * GK) ** 2) continue;
    if (mine.some(m => d2(m.x, m.y, x, y) < (CHIEF.blazeR * GK * 1.1) ** 2)) continue;
    chiefFire(x, y, rand(...CHIEF.blazeLife));
    return;
  }
}
// kept off (bossChief): is this the moment for the fire lines?
export function chiefLine(e, dist, dt, ph) {
  e.lnT = (e.lnT ?? 2.5) - dt;
  e.lnF = dist > CHIEF.lineFar * GK ? (e.lnF || 0) + dt : 0;
  if (e.lnT > 0 || e.lnF < CHIEF.lineWait || !e.los || chiefOut(e)) return false;
  if (!burnLines(e, dist)) {
    e.lnT = 0.3; // (something in his way, or too far: he looks again in a moment)
    return false;
  }
  e.lnT = CHIEF.lineEvery[ph];
  e.lnF = 0;
  e.lnN = CHIEF.lineAgain[ph];
  sfx.breath(e.x, e.y, true);
  if (GS.RUN && !GS.RUN.lineTold && !knows('chief')) {
    GS.RUN.lineTold = true;
    showStreak('Fire on both sides of you', 'He runs at you between the two lines · get out of his way', true);
  }
  return true;
}
// how far it's open street for him, going a, up to max
export function openWay(e, a, max) {
  const c = Math.cos(a),
    s = Math.sin(a);
  let d = 0;
  while (d < max && freeAround(e.x + c * (d + 12), e.y + s * (d + 12), e.r * 0.8)) d += 12;
  return d;
}
// a car between him and you: he walks round it (trample.js) sooner than run into it. Get one between you once he has
// squared up to come, and he does run into it
export function carBetween(e, dist) {
  const c = (GS.P.x - e.x) / (dist || 1),
    s = (GS.P.y - e.y) / (dist || 1);
  for (let d = 20; d < dist; d += 10)
    for (const w of [-14, 0, 14]) if (inCarPt(e.x + c * d - s * w, e.y + s * d + c * w)) return true;
  return false;
}
function burnLines(e, dist) {
  const P = GS.P;
  if (dist > CHIEF.lineMax * GK || openWay(e, Math.atan2(P.y - e.y, P.x - e.x), dist) < dist - 30 * GK) return false;
  // round where you'll be by the time the fire's there
  const t = CHIEF.lineUp + dist / (CHIEF.linePace * GK),
    v = Math.hypot(P.vx, P.vy),
    k = v > 260 * GK ? (260 * GK) / v : 1,
    px = P.x + P.vx * k * t * 0.8,
    py = P.y + P.vy * k * t * 0.8,
    a = Math.atan2(py - e.y, px - e.x),
    c = Math.cos(a),
    s = Math.sin(a),
    len = Math.hypot(px - e.x, py - e.y) + CHIEF.linePast * GK,
    off = CHIEF.lineSide * GK,
    // (from his feet out to the side, then straight on)
    at = (d, sd) => {
      const o = off * sd * Math.min(1, d / (off * 1.4));
      return [e.x + c * d - s * o, e.y + s * d + c * o];
    };
  for (const sd of [-1, 1])
    bossWarn({
      lane: true,
      x: e.x - s * off * sd + c * off,
      y: e.y + c * off * sd + s * off,
      a,
      len: (len - off) / GK,
      w: CHIEF.lineR * 1.6,
      dur: CHIEF.lineUp,
      k: 'rock',
    });
  sfx.axeRing(e.x, e.y);
  bossAct(
    e,
    'line',
    CHIEF.lineUp,
    () => {
      const x0 = e.x + c * 45 * GK,
        y0 = e.y + s * 45 * GK;
      sparks(x0, y0, [1, 0.7, 0.3], 18, 300);
      sfx.crunch(x0, y0);
      sfx.flareLight(x0, y0);
      shake(0.25);
      for (let d = 80 * GK; d <= len; d += CHIEF.lineGap * GK)
        for (const sd of [-1, 1]) {
          const [x, y] = at(d, sd);
          GS.later.push({
            t: d / (CHIEF.linePace * GK),
            fn: () => {
              if (GS.state !== 'play' || blockPt(x, y)) return;
              firePool(x, y, CHIEF.lineR, rand(...CHIEF.lineLife)); // (not the blaze's: it doesn't creep, and burns out)
              GS.firePools[GS.firePools.length - 1].line = true;
              if (sd > 0) flashLight(x, y, 150, [1.4, 0.7, 0.3], 0.15);
            },
          });
        }
      // and down between them he comes (queen.js, the brace and the rush), at you as you are now
      const d = Math.hypot(P.x - e.x, P.y - e.y);
      e.ra = Math.atan2(P.y - e.y, P.x - e.x);
      e.line = openWay(e, e.ra, d + CHIEF.lineOver * GK);
      e.st = 'brace';
      e.stT = CHIEF.lineBrace;
      e.busyT = e.stT + e.line / (600 * GK) + 0.6;
      bossWarn({
        lane: true,
        x: e.x,
        y: e.y,
        a: e.ra,
        len: e.line / GK,
        w: (e.r * 1.8) / GK,
        dur: e.stT,
        k: 'slam',
      });
      sfx.breath(e.x, e.y, true);
    },
    { face: a, busy: 0.5 }
  );
  return true;
}
// coming down between them, he pulls up when he's level with you (queen.js)
export const chiefLevel = e =>
  (GS.P.x - e.x) * e.lx + (GS.P.y - e.y) * e.ly < 40 * GK && Math.hypot(GS.P.x - e.x, GS.P.y - e.y) < 260 * GK;
// there (queen.js): by you, he swings; hurt, and you're out of the axe's reach, two more lines from there
export function chiefLineEnd(e) {
  const dist = Math.hypot(GS.P.x - e.x, GS.P.y - e.y);
  e.recT = e.turnT = 0;
  e.swingCd = 0;
  e.busyT = 0;
  // straight at you from there: the axe if it reaches (bossChief), else the rush
  if (dist < 330 * GK) e.mortT = 0;
  e.rushT = dist < 330 * GK ? Math.max(e.rushT, 1.4) : 0;
  if (e.lnN > 0 && GS.state === 'play' && dist > CHIEF.lineNear * GK) {
    e.lnN--;
    burnLines(e, dist);
  }
}
// a patch of his fire: it counts toward the blaze
export function chiefFire(x, y, life, r = CHIEF.blazeR) {
  firePool(x, y, r, life);
  GS.firePools[GS.firePools.length - 1].chief = true;
  flashLight(x, y, 160, [1.4, 0.7, 0.3], 0.2);
}
// Engine 4 goes up: if he's beside it, it throws him down and takes a piece of him with it
export function engineBlast(c) {
  if (!c.engine) return;
  for (const e of GS.enemies) {
    if (e.dead || e.type !== 'queen' || e.btype !== 'chief') continue;
    if (d2(e.x, e.y, c.x, c.y) > (CHIEF.blastR * GK) ** 2) continue;
    e.hp -= Math.min(e.maxHp * CHIEF.blastHurt, chiefTakes(e));
    e.stunT = Math.max(e.stunT || 0, CHIEF.blastStun);
    e.st = 'move';
    e.busyT = 0;
    if (GS.hose) putOut(e, CHIEF.blastStun); // (a blast that near takes the fire off him, as it does off an oil well)
    floatText(e.x, e.y - 100, 'His own fire truck knocks him down!', '#ffd27a', 18);
    shake(0.6);
  }
}

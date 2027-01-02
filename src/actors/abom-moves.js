/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the Abomination does to you, one thing at a time. There are two of it:
//  - with its plates whole it keeps its distance and picks at you: it spits, hoses, leaps, charges, and between two of
//    them there's a moment to shoot back. What it does opens it: its throat is bare as it heaves up bile (shot there
//    enough, it chokes on it), and its tail as it hoses. The rest of it turns your rounds
//  - split open by the current (plug.js) it's hurt wherever it's hit, and that's when it's worst: it comes straight at
//    you, leap upon charge upon blades, in the same order every time, and stops to breathe only at the end of them. It
//    never lies still to be shot. When it has lost a third of itself, or held on long enough, its plates knit again;
//    at the last they don't any more
import { GS } from '../core/gs.js';
import { GK, PEOPLE, TILT, figK } from '../core/scale.js';
import { TAU, angDiff, clamp, d2, keepIf, lerp, rand, randi } from '../core/util.js';
import { TILE, WH, WW, lamps } from '../world/map.js';
import { thr } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { bleed, chips, flashLight, shake, sparks } from '../render/effects.js';
import { BILE } from '../render/draw-enemies.js';
import { aheadOf } from './queen.js';
import { bossAct, bossWarn, interruptBoss } from './bosses.js';
import { toWorld } from './projectiles.js';
import { queenTail, tailUp } from './queen-tail.js';
import { PLUG, abomHard, goPlug, plugged } from './plug.js';

// its reach, at the old size of things (core/scale.js): it leaps from as far off as you can see it (leapR), spits a fan at
// you within volleyR if it sees you, and if it doesn't heaves sacs of bile over what's between (lobR; lobN of them, by
// phase); it scuttles after you faster when you keep off (far, farSp). gap: between two of its moves, by phase; heave: how
// long it has its throat bare before it spits; choke: how much through the throat it can take then (of all it has), and
// gag: what choking costs it; cut, land: what its blades do, and its coming down on you (of its full blow: it has the
// use of both often)
export const ABOM = {
  leapR: 1150,
  volleyR: 760,
  volleyLife: 2.0,
  lobR: [420, 1700],
  lobN: [2, 3, 4],
  far: 600,
  farSp: 1.7,
  gap: [2, 1.5, 1.2],
  heave: 1,
  choke: 0.022,
  gag: 0.02,
  cut: 0.75,
  land: 0.9,
};
// split open. takes: what gets through to it, hit by hit (so you're through a round or two of it before it's lost its
// third), and rate: faster than that (at once, a second), it gets the less off it, down to the last of these, over this
// much: however good your gun, you've some of it to go through; hold: how long, by phase (s; at the last, till it's dead); run: what it does, over and over; pace: how fast
// it comes at you to use its blades (px/s: you're a little faster, till the last), rush: for how long at the most, and cuts: how many
// times it strikes; breath: how long it stops for after; land: and after each leap or charge
export const HUNT = {
  takes: 0.7,
  rate: [0.04, 0.03, 0.06, 0.25],
  hold: [17, 17, Infinity],
  run: [
    ['leap', 'blades', 'breathe'],
    ['charge', 'leap', 'blades', 'breathe'],
    ['leap', 'charge', 'blades', 'leap', 'blades', 'breathe'],
  ],
  pace: [106, 117, 128],
  rush: 2.6,
  cuts: 2,
  breath: [1.9, 1.5, 1.2],
  land: 0.45,
};
// the Abomination's bile: gobs the size of the thing that hacks them up, a metre across, not a man's spit
const GLOB = 6.3;

// ---------- its throat ----------
export const heaving = e => (e.st === 'act' && e.act === 'volley') || (e.st === 'drink' && e.plug.gag > 0);
// a round of yours has gone in there (game/combat.js bossDefense)
export function throatHit(e, dmg) {
  e.throat = (e.throat || 0) + dmg;
  bleed(...mouthOf(e), 3, 0, 0, 3, BILE, 120);
}
// enough of them (every frame): it chokes on what it was bringing up
function choked(e) {
  if (!heaving(e)) return void (e.throat = 0);
  if (!(e.throat > e.maxHp * ABOM.choke)) return;
  const [x, y] = mouthOf(e);
  e.throat = 0;
  e.hp = Math.max(e.maxHp * 0.01, e.hp - e.maxHp * ABOM.gag);
  e.flash = 0.1;
  if (e.st === 'drink') {
    e.plug.gag = 0;
    e.plug.gagT = 2.5;
  } else {
    interruptBoss(e);
    e.st = 'move';
    e.stunT = 1;
    e.busyT = 1.3;
  }
  bleed(x, y, 30, Math.cos(e.a), Math.sin(e.a), 16, BILE, 260);
  flashLight(x, y, 260, [0.6, 1.3, 0.3], 0.25);
  sfx.retch(e.x, e.y);
  sfx.gib(x, y);
  shake(0.3);
  GS.hitstop = Math.max(GS.hitstop, 0.05);
}
// where its mouth is seen (as it was drawn last; or ahead of it)
function mouthOf(e) {
  const m = e._ab && e._ab.mouth;
  return m ? [m[0], m[1] - m[2] * TILT] : toWorld(e, 70, 0, e.sc || 1);
}

// ---------- every frame (queen.js) ----------
export function abomTick(e, dt) {
  const up = e.emerge >= 1 && GS.state !== 'cine';
  if (!plugged(e) && !e.live && up) e.plugT = (e.plugT ?? PLUG.first) - dt; // (hungrier all the while: plug.js)
  if (e.tailLimp > 0) e.tailLimp -= dt;
  // its tail, up over its back to hose and down again
  e.hoseR =
    (e.hoseR || 0) +
    ((e.st === 'act' && (e.act === 'hosewind' || e.act === 'hose') ? 1 : 0) - (e.hoseR || 0)) * Math.min(1, dt * 7);
  // what it's bringing up, lit from inside
  if (heaving(e) && thr('heaveLit', 60)) flashLight(...mouthOf(e), 130, [0.45, 0.85, 0.12], 0.12);
  choked(e);
  // its plates split, the current still in it
  const open = e.live || e.st === 'fried' || e.st === 'belly' || e.st === 'right';
  e.crk = clamp((e.crk || 0) + (open ? dt * 5 : -dt * 1.6), 0, 1);
  if (!e.live || !up) return;
  e.live.t += dt;
  crackle(e, dt);
  if (e.live.t < HUNT.hold[e.ph || 0] || e.st !== 'move' || e.clawT > 0) return;
  // held on long enough: they close over again
  e.live = null;
  e.st = 'roar';
  e.stT = e.busyT = 0.9;
  e.plugT = PLUG.every[e.ph || 0];
  sfx.roar(e.x, e.y, 'abom');
}
// current running over it, limb to limb, and sparks off it
function crackle(e, dt) {
  const n = ((e._ab && e._ab.joints) || []).length;
  if (n && Math.random() < dt * 7) {
    // (from one joint to another, and they go along with it: left where they were they hung in the air behind it)
    keepIf(GS.arcs, z => GS.time - z.t0 < 0.45);
    const on = (i, dy) => ({
      get x() {
        return e._ab.joints[i][0];
      },
      get y() {
        return e._ab.joints[i][1] - e._ab.joints[i][2] * TILT + dy;
      },
    });
    const A = on(randi(0, n - 1), 0);
    A.e = on(randi(0, n - 1), 14 * PEOPLE);
    A.t0 = GS.time - 0.1;
    GS.arcs.push(A);
  }
  if (Math.random() < dt * 6) sparks(e.x + rand(-20, 20), e.y + rand(-22, 8), [0.8, 0.95, 1.5], 2, 150);
  if (Math.random() < dt * 5) flashLight(e.x, e.y, 170, [0.35, 0.5, 1], 0.1);
  if (thr('liveZap', 900)) sfx.zap();
}
// up again after the current's been through it, its plates burst along their seams
export function splitOpen(e) {
  e.live = { t: 0, lost: 0, i: 0, rush: 0, cuts: 0, was: false };
  chips(e.x, e.y - 8, 16, [0.62, 0.55, 0.42], 5, 300);
  bleed(e.x, e.y, 14, 0, 0, 12, BILE, 200);
  flashLight(e.x, e.y, 300, [0.7, 0.95, 1.8], 0.3);
}

// ---------- choosing ----------
export function bossAbom(dist, dt, e, lead, ph) {
  if (e.live) return hunt(dist, dt, e, lead, ph);
  if (e.plugT <= 0) {
    if (abomHard(e) && goPlug(e, ph)) return; // to a power box, to feed (plug.js)
    e.plugT = 2;
  }
  if ((e.moveT = (e.moveT ?? 1) - dt) > 0) return;
  const can = Object.keys(ABOM_MOVES).filter(k => ABOM_MOVES[k].ok(e, dist / GK, ph)),
    L = can.length > 1 ? can.filter(k => k !== e.did) : can; // (never the same again if it's another it could do)
  if (!L.length) return void (e.moveT = 0.3);
  e.did = L[Math.floor(Math.random() * L.length)];
  e.moveT = ABOM.gap[ph];
  ABOM_MOVES[e.did].go(e, ph, lead);
}
// (d: at the old size of things)
export const ABOM_MOVES = {
  spit: { ok: (e, d) => e.los && d > 180 && d < ABOM.volleyR, go: (e, ph) => heave(e, () => abomFan(e, ph)) },
  lob: { ok: (e, d) => !e.los && d > ABOM.lobR[0] && d < ABOM.lobR[1], go: (e, ph) => heave(e, () => abomLob(e, ph)) },
  leap: { ok: (e, d) => d > 300 && d < ABOM.leapR, go: (e, ph, lead) => leap(e, lead, 0.7, 0.8) },
  hose: { ok: (e, d, ph) => ph >= 1 && e.los && d < 560 && !(e.tailLimp > 0), go: (e, ph) => hose(e, ph) },
  charge: { ok: (e, d, ph) => ph >= 1 && e.los && d > 200 && d < 900, go: e => charge(e, 0.75) },
};
// what a hit takes off it then (game/combat.js bossDefense)
export function huntTakes(e, dmg) {
  const [once, sec, over, least] = HUNT.rate,
    H = e.live,
    k = HUNT.takes * clamp(1 - (H.lost - once - sec * H.t) / over, least, 1);
  H.lost += (dmg * k) / e.maxHp;
  return dmg * k;
}
// split open, straight at you
function hunt(dist, dt, e, lead, ph) {
  const H = e.live;
  if (H.rush > 0) {
    // on its way to you with its blades (huntPace), or using them (queen.js closeSwing)
    H.rush -= dt;
    if (e.clawT > 0 && !H.was) H.cuts++;
    H.was = e.clawT > 0;
    if (H.was) H.rush = Math.max(H.rush, 0.1);
    else if (H.cuts >= HUNT.cuts) H.rush = 0;
    return;
  }
  const R = HUNT.run[ph],
    k = R[H.i++ % R.length];
  if (k === 'breathe') {
    e.recT = HUNT.breath[ph];
    e.busyT = e.recT + 0.1;
  } else if (k === 'blades') {
    H.rush = HUNT.rush;
    H.cuts = 0;
    H.was = false;
  } else if (k === 'charge' && e.los && dist > 90 * GK) charge(e, 0.6);
  else leap(e, lead, 0.5, 0.65);
}
// how it comes at you then, when it's nothing else to do: no circling; off you again if it's come down on top of you, to get its blades to you
export function huntPace(e, ux, uy, dist, ph) {
  const v = e.recT > 0 ? 0 : e.clawT > 0 ? 26 : dist < 70 * GK ? -60 : dist < 100 * GK ? 0 : HUNT.pace[ph];
  e.tvx = ux * v;
  e.tvy = uy * v;
}

// ---------- what it does ----------
// it swells and draws its head back, its throat bare, and out it comes
function heave(e, out) {
  bossAct(e, 'volley', ABOM.heave, out, { busy: 0.4 });
  e.throat = 0;
  sfx.wet(e.x, e.y);
}
// sacs of bile heaved up over whatever's between you, to come down where you're going
export function abomLob(e, ph) {
  const n = ABOM.lobN[ph],
    [hx, hy] = toWorld(e, 70, 0, e.sc || 1);
  for (let i = 0; i < n; i++) {
    const dur = 0.85 + Math.hypot(GS.P.x - hx, GS.P.y - hy) / 900 + i * 0.12,
      [tx, ty] = aheadOf(dur * [1, 1.5, 0.5, 2][i], (i ? 40 : 0) * GK); // (where you'll be, and either side of it along your way)
    GS.mortars.push({ x0: hx, y0: hy, tx, ty, t: 0, dur, x: hx, y: hy, z: 0, abom: true });
    bossWarn({ x: tx, y: ty, r: 62, dur, k: 'bile' });
  }
  sfx.retch(e.x, e.y);
  sfx.spit(e.x, e.y);
}
// and a fan of it, hacked up at where you're heading
export function abomFan(e, ph) {
  const n = 5 + ph,
    [hx, hy] = toWorld(e, 70, 0, e.sc || 1),
    v = 400 * GK,
    [tx, ty] = aheadOf(Math.hypot(GS.P.x - hx, GS.P.y - hy) / v),
    base = Math.atan2(ty - hy, tx - hx);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.13;
    GS.ebullets.push({
      k: 'acid',
      x: hx,
      y: hy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: GLOB,
      dmg: 9 * (1 + 0.04 * GS.wave),
      life: ABOM.volleyLife,
      c: BILE,
      ghost: 0.2,
      owner: e,
    });
  }
  sfx.spit(e.x, e.y);
  sfx.retch(e.x, e.y);
}
// down on where you'll be. It jumps for the street light nearest you when there is one: the lights go out as the fight
// goes on. (wind: gathering itself, air: how long it's up)
function leap(e, lead, wind, air) {
  e.st = 'crouch';
  e.stT = wind;
  e.ldur = air;
  e.busyT = wind + air + (e.live ? HUNT.land : 1.2);
  let [tx, ty] = lead(air + 0.1);
  const L = lamps
    .filter(l => !l.down && !l.lantern && d2(l.bx, l.by, GS.P.x, GS.P.y) < (200 * GK) ** 2)
    .sort((a, b) => d2(a.bx, a.by, GS.P.x, GS.P.y) - d2(b.bx, b.by, GS.P.x, GS.P.y))[0];
  if (L && !e.live) {
    tx = lerp(tx, L.bx, 0.5);
    ty = lerp(ty, L.by, 0.5);
  }
  e.tx = clamp(tx, 3 * TILE + 40 * GK, WW - 3 * TILE - 40 * GK);
  e.ty = clamp(ty, 3 * TILE + 40 * GK, WH - 3 * TILE - 40 * GK);
  bossWarn({ x: e.tx, y: e.ty, r: 150, dur: wind + air, k: 'dust' }); // where it will land, in the colour of the dust it throws up
  sfx.chitter(e.x, e.y, 0.7);
}
// down (bosses.js bossLeap): with the current in it, it runs out through the street round it
export function leapt(e) {
  e.recT = e.live ? HUNT.land : 1.2;
  if (!e.live) return;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rand(-0.3, 0.3),
      r = rand(44, 58);
    GS.arcs.push({ x: e.x, y: e.y - 6, e: { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r + 6 }, t0: GS.time + i * 0.012 }); // prettier-ignore
  }
  flashLight(e.x, e.y, 260, [0.6, 0.85, 1.7], 0.2);
  sfx.zap();
}
// reared up, then head down along the way it's facing (queen.js)
function charge(e, wind) {
  e.st = 'rear';
  e.stT = wind;
  e.busyT = wind + 0.95 + (e.live ? HUNT.land : 1.2);
  e.lx = Math.cos(e.face);
  e.ly = Math.sin(e.face);
  sfx.roar(e.x, e.y);
}
// the acid hose: the tail rears over its back, gurgles, then hoses a sweeping arc of acid across the ground
function hose(e, ph) {
  const base = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
  bossAct(
    e,
    'hosewind',
    0.6,
    () => {
      e.hoseA0 = base;
      e.hoseDir = Math.random() < 0.5 ? -1 : 1;
      e.hoseN = 0;
      bossAct(e, 'hose', HOSE_T, null, { busy: 0.8, rec: 0.9, tick: dt => hosing(e, dt) });
    },
    { busy: 0.2 }
  );
  sfx.retch(e.x, e.y);
}
const HOSE_T = 2.2;
function hosing(e, dt) {
  const a = e.hoseA0 + Math.sin((1 - e.stT / HOSE_T) * TAU) * 0.8 * e.hoseDir;
  e.hoseNow = a;
  e.hoseAcc = (e.hoseAcc || 0) + dt;
  e.hoseA0 += clamp(angDiff(e.hoseA0, Math.atan2(GS.P.y - e.y, GS.P.x - e.x)), -0.7 * dt, 0.7 * dt);
  const hd = Math.hypot(GS.P.x - e.x, GS.P.y - e.y),
    tpp = queenTail(e),
    tip = tpp[tpp.length - 1],
    [mx0, my0] = toWorld(e, tip[0], tip[1], e.sc || 1);
  while (e.hoseAcc > 0.03) {
    e.hoseAcc -= 0.03;
    e.hoseN++;
    // out of the tail's mouth, reared over its back: from where that's seen, up the screen by its height, for the
    // street that way
    const up = (24 + tailUp(6) / 2) * 2 * figK(e) * (e.sc || 1) * TILT,
      [sx, sy] = [mx0 + Math.cos(a) * 12 * GK, my0 + Math.sin(a) * 12 * GK - up],
      v = (430 + 22 * Math.sin(e.hoseN * 0.55)) * GK, // (it wavers as a hose does; at random, each gout its own way, the stream was a zigzag)
      aim = Math.max(hd, 260 * GK),
      aa = Math.atan2(e.y + Math.sin(a) * aim - sy, e.x + Math.cos(a) * aim - sx) + 0.03 * Math.sin(e.hoseN * 0.8 + 1);
    GS.ebullets.push({
      k: 'acid',
      x: sx,
      y: sy,
      vx: Math.cos(aa) * v,
      vy: Math.sin(aa) * v,
      r: GLOB * 0.85,
      dmg: 10 * (1 + 0.04 * GS.wave),
      life: clamp((hd + rand(30, 110)) / v, 0.5, 1.45),
      c: BILE,
      ghost: 0.3,
      pool: e.hoseN % 5 === 0,
      hose: 1,
    });
  }
  if (Math.random() < 0.3) sfx.spit(e.x, e.y);
}

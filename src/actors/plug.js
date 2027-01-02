/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How the Abomination is beaten: by what it lives on. It came up out of the wiring under the street, its back is horn and
// plate, and bullets do little to it. But it has to feed:
//  - every little while it leaps to a power box on the pavement, bites its tail into the top of it and drinks. It can't
//    leave while it does, and it keeps itself between you and the box, but it comes round slowly: run round it
//  - shoot the box then. It blows with its tail still in it, all the current goes through it, it's thrown over on its back
//    and straight round on to its hands again, and its plates have split: now it can be hurt, and now it comes for you
//    (abom-moves.js hunt). A third of it goes at the most before they knit
// Left to drink a box dry, it has some of its strength back. And with no box left anywhere, its plates are only plates.
// You're told none of that unless you've let it drink one dry, and not once you've ever done it (abomKnown).
// drink: at a box (plug: where, and how far along). fried, belly, right: thrown over, on its back, getting up (fry).
// One body all through, posed in render/abom.js
import { GS } from '../core/gs.js';
import { TAU, angDiff, clamp, d2, rand } from '../core/util.js';
import { WH, WW, crystals, lamps } from '../world/map.js';
import { blockPt } from '../world/nav.js';
import { BOX_CUT } from '../world/lights.js';
import { boxBack, boxDrained } from '../world/powerbox.js';
import { BOSS_RADIO } from '../game/boss-flow.js';
import { outOfView } from '../game/restock.js';
import { thr } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { radio } from '../audio/radio.js';
import { chips, dust, flashLight, floatText, shake, sparks } from '../render/effects.js';
import { bossWarn, interruptBoss } from './bosses.js';
import { abomFan, abomLob, splitOpen } from './abom-moves.js';
import { closeSwing } from './queen.js';

// hard: what gets through its plates; soft: and while it's being thrown over; till: how far down it can be brought before its plates knit, by
// phase (past where the next begins: queen.js); shock: what the current takes, and thrown: what
// you can while it's over; off: how far from the box it stands; first, every: how long till it feeds, and after, by phase;
// into: getting its tail in; hold: how long a box lasts it; turn: how fast it comes round (rad/s); heal: what it gets
// back off one (of all it has, a second); gag: how often it spits at you from there, and heave: how long it has its throat bare first; fried, over: in the grip of it, and
// then over; belly: how long it's on its back; up: getting off it
export const PLUG = {
  hard: 0.12,
  soft: 0.5,
  till: [0.655, 0.325, 0],
  shock: 0.04,
  thrown: 0.06,
  off: 66,
  first: 9,
  every: [12, 11, 10],
  into: 0.95,
  out: 0.45,
  hold: [9.5, 8.5, 8],
  turn: [0.36, 0.45, 0.54],
  heal: 0.012,
  gag: [2.8, 2.5, 2.2],
  heave: 0.7,
  fried: 0.6,
  over: 0.55,
  belly: 0.5,
  up: 1.05,
  least: 4, // (boxes there ought to be as it comes)
};
export const OVER = { fried: 1, belly: 1, right: 1 };
export const plugged = e => e.st === 'drink' || !!OVER[e.st];
const liveBox = c => c.alive && c.hue !== 2 && !c.pool,
  isAbom = e => !!e && e.type === 'queen' && e.btype === 'abom';
// fought this way: while there's a box left for it to feed from
export function abomHard(e) {
  if (!isAbom(e) || OVER[e.st] || e.live) return false;
  return e.st === 'drink' || crystals.some(c => liveBox(c) && c.feeds !== false);
}
// how much can be taken off it just now: with its plates split, down to where they knit (at the last they don't, and it
// dies as it comes at you); nor is it killed through its plates, or while it's being thrown over
export const abomTakes = e =>
  !isAbom(e)
    ? Infinity
    : Math.max(0, e.hp - e.maxHp * (e.live ? PLUG.till[e.ph || 0] : OVER[e.st] ? Math.max(PLUG.till[e.ph || 0] + 0.02, e.fry.hp - PLUG.thrown) : abomHard(e) ? 0.02 : 0)); // prettier-ignore
// you've done it before: nothing more to tell you
export const abomKnown = () => !!((GS.meta.tips || {}).abom || (GS.meta.trophies || {}).abom);
// a box only goes up with its tail in it: till then it takes what hits it. (own: a round of yours, or a blast)
export function boxKept(c, own = true) {
  const e = GS.boss;
  if (!isAbom(e) || e.dead || !liveBox(c)) return false;
  return !(own && e.st === 'drink' && e.plug.c === c && e.plug.on);
}
export function boxTold(c) {
  if (!abomKnown() && thr('boxKept', 6000)) floatText(c.x, c.y - 34, 'Wait till its tail is in the box', '#cfd6d9', 14);
}

// ---------- finding one ----------
const clear = (x, y) => {
  for (const [a, b] of [[0, 0], [26, 0], [-26, 0], [0, 26], [0, -26], [18, 18], [18, -18], [-18, 18], [-18, -18]]) if (blockPt(x + a, y + b)) return false; // prettier-ignore
  return x > 150 && y > 150 && x < WW - 150 && y < WH - 150;
};
const spot = (c, th) => [c.x + Math.cos(th) * PLUG.off, c.y + Math.sin(th) * PLUG.off];
// where it can stand at a box, as near to between you and it as there's room for; and how much room there is round it
function standAt(c) {
  const to = Math.atan2(GS.P.y - c.y, GS.P.x - c.x);
  let th = null,
    n = 0;
  for (let i = 0; i < 24; i++) {
    const o = to + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (TAU / 24);
    if (!clear(...spot(c, o))) continue;
    n++;
    if (th === null) th = o;
  }
  c.feeds = n >= 8; // (hemmed in, it's no use to it)
  return c.feeds ? { c, th, n } : null;
}
// the box nearest you, or near enough, with the most room round it
function pickBox() {
  let best = null,
    bs = 1e9;
  for (const c of crystals) {
    if (!liveBox(c)) continue;
    const S = standAt(c);
    if (!S) continue;
    const s = Math.max(130, Math.hypot(c.x - GS.P.x, c.y - GS.P.y)) + (24 - S.n) * 5;
    if (s < bs) (bs = s), (best = S);
  }
  return best;
}
// as it comes: boxes that were blown are working again, never one you can see
export function boxesFor() {
  const dead = crystals.filter(c => !c.alive && c.wreck && !c.pool && c.hue !== 2 && outOfView(c.x, c.y));
  while (dead.length && crystals.filter(liveBox).length < PLUG.least) boxBack(dead.pop());
  for (const c of crystals) c.feeds = undefined;
}

// ---------- to it, and at it ----------
export function goPlug(e, ph) {
  const S = pickBox();
  if (!S) return false;
  interruptBoss(e);
  const [x, y] = spot(S.c, S.th),
    d = Math.hypot(x - e.x, y - e.y);
  e.plug = { c: S.c, th: S.th, p: 'in', t: 0, u: 0, drunk: 0, on: false, gag: 0, gagT: 1.5 };
  e.tailLimp = 0;
  if (d < 80) return sitDown(e), true;
  e.st = 'crouch';
  e.stT = 0.7;
  e.ldur = clamp(d / 520, 0.8, 1.7);
  e.busyT = e.stT + e.ldur + 1;
  e.tx = x;
  e.ty = y;
  bossWarn({ x, y, r: 150, dur: e.stT + e.ldur, k: 'dust' });
  sfx.chitter(e.x, e.y, 0.7);
  return true;
}
export function sitDown(e) {
  e.st = 'drink';
  e.busyT = 1;
  e.recT = e.stunT = e.clawT = 0;
  Object.assign(e.plug, { p: 'in', t: 0 });
}
const tip = c => [c.x, c.y - 9]; // (the top of the box, as it's seen)
export function tickDrink(e, dt, ph, dist) {
  const K = e.plug,
    c = K.c;
  K.t += dt;
  e.busyT = 0.5;
  e.recT = e.stunT = 0;
  // round the box, to between you and it; stopped while it spits or strikes
  const to = Math.atan2(GS.P.y - c.y, GS.P.x - c.x),
    step = clamp(angDiff(K.th, to), -PLUG.turn[ph] * dt, PLUG.turn[ph] * dt);
  if (K.p === 'drink' && !(K.gag > 0) && !(e.clawT > 0) && clear(...spot(c, K.th + step))) K.th += step;
  const [x, y] = spot(c, K.th),
    dx = x - e.x,
    dy = y - e.y,
    dd = Math.hypot(dx, dy),
    sp = Math.min(70, dd * 6);
  e.tvx = dd > 0.5 ? (dx / dd) * sp : 0;
  e.tvy = dd > 0.5 ? (dy / dd) * sp : 0;
  const off = angDiff(e.a, K.th);
  e.av = 0;
  e.a += clamp(off * 5, -3.2, 3.2) * dt;
  e.face = e.a;
  if (K.p === 'out') {
    K.u = Math.max(0, 1 - K.t / PLUG.out);
    if (K.t < PLUG.out) return;
    e.plug = null;
    e.st = 'move';
    e.busyT = 0.6;
    e.plugT = PLUG.every[ph];
    return;
  }
  if (!c.alive) return leave(e);
  if (K.p === 'in') {
    // round on you first, and its tail up over and down
    const set = Math.abs(off) < 0.5 && dd < 16;
    if (!set && K.t < 2.6 && !(K.u > 0)) return;
    K.u = Math.min(1, K.u + dt / (PLUG.into * 0.7));
    if (K.u < 1) return;
    // (the further off you are, the longer it lasts: time to get to it, whatever the streets)
    const far = clamp((Math.hypot(GS.P.x - c.x, GS.P.y - c.y) - 160) / 110, 0, 5);
    Object.assign(K, { p: 'drink', t: 0, on: true, hold: PLUG.hold[ph] + far });
    const [bx, by] = tip(c);
    sparks(bx, by, [0.9, 1, 1.5], 16, 260);
    chips(c.x, c.y - 8, 6, null, 3, 180);
    flashLight(c.x, c.y, 200, [0.7, 0.95, 1.6], 0.2);
    sfx.crunch(c.x, c.y);
    sfx.zap();
    shake(0.15);
    return;
  }
  // drinking: the box spits, the lamps on its block sag, and it has some of its strength back
  K.drunk = Math.min(1, K.t / K.hold);
  if (GS.state === 'play')
    e.hp = Math.max(e.hp, Math.min(e.hp + e.maxHp * PLUG.heal * dt, e.maxHp * [1, 0.72, 0.4][ph]));
  if (Math.random() < dt * 7) sparks(...tip(c), [0.8, 0.95, 1.5], 3, 150);
  if ((K.beat = (K.beat ?? 0) - dt) <= 0) {
    K.beat = rand(0.9, 1.4);
    sfx.zap();
    sfx.gurgle(e.x, e.y);
    flashLight(c.x, c.y, 150, [0.45, 0.65, 1.2], 0.25);
    for (const L of lamps)
      if (!L.down && !L.off && !L.broken && !L.lantern && !(GS.time - L.on < 0.9) && d2(L.bx, L.by, c.x, c.y) < BOX_CUT ** 2) L.on = GS.time; // prettier-ignore
  }
  // it isn't helpless there: it spits where you're going, over the houses if it must, and strikes if you're close
  if (K.gag > 0) {
    if ((K.gag -= dt) <= 0) (e.los && dist < 320 ? abomFan : abomLob)(e, ph);
  } else {
    closeSwing(e, dist);
    if (!(e.clawT > 0) && (K.gagT -= dt) <= 0 && dist > 70 && dist < 620) {
      K.gag = PLUG.heave;
      K.gagT = PLUG.gag[ph];
      sfx.wet(e.x, e.y);
    }
  }
  if (K.t < K.hold) return;
  // dry
  boxDrained(c);
  sfx.roar(e.x, e.y);
  e.dry = (e.dry || 0) + 1;
  if (e.dry === 1 && !abomKnown()) radio(BOSS_RADIO.abom.how, null, 2); // (you've let it: what it's after, said once)
  leave(e);
}
function leave(e) {
  Object.assign(e.plug, { p: 'out', t: 0, on: false, gag: 0 });
}
// the box has gone up (combat.js shatterCrystal): with its tail in it?
export function boxWent(c) {
  const e = GS.boss;
  if (!isAbom(e) || e.dead || e.st !== 'drink' || e.plug.c !== c) return false;
  const a = Math.atan2(e.y - c.y, e.x - c.x),
    n = [-Math.sin(e.a), Math.cos(e.a)],
    room = s => [20, 40, 60].filter(d => clear(e.x + Math.cos(a) * 14 + n[0] * d * s, e.y + Math.sin(a) * 14 + n[1] * d * s)).length; // prettier-ignore
  (GS.meta.tips ??= {}).abom = 1;
  interruptBoss(e);
  e.plug = null;
  e.st = 'fried';
  e.busyT = 9;
  e.clawT = 0;
  // (over to the side there's room on: sd -1 its left, +1 its right)
  e.fry = { t: 0, hp: e.hp / e.maxHp - PLUG.shock, a, sd: room(1) >= room(-1) ? 1 : -1, c };
  e.hp -= Math.min(e.maxHp * PLUG.shock, Math.max(0, e.hp - e.maxHp * 0.01));
  e.flash = 0.12;
  for (let i = 0; i < 9; i++) arc(e, c, i * 0.06);
  sfx.roar(e.x, e.y, 'abom');
  sfx.flashbang();
  shake(0.55);
  GS.hitstop = Math.max(GS.hitstop, 0.07);
  flashLight(e.x, e.y, 300, [0.8, 1.1, 2], 0.3);
  return true;
}
const arc = (e, c, t) =>
  GS.arcs.length < 40 &&
  GS.arcs.push({ x: c.x + rand(-6, 6), y: c.y - 12 + rand(-5, 5), e: { x: e.x + rand(-20, 20), y: e.y + rand(-16, 10) }, t0: GS.time + t }); // prettier-ignore

// ---------- over ----------
// how far over it is (roll: 0 on its hands, half a turn on its back, and on round), how far off the street that throws it,
// and how far its limbs are drawn up off the street (fold)
const ease = u => ((u = clamp(u, 0, 1)), u * u * (3 - 2 * u));
export function flipOf(e) {
  const F = e.fry,
    P = PLUG;
  if (!F) return null;
  if (F.p === 'belly') {
    const t = F.t,
      w = 0.3 * Math.sin(t * 7.5) * Math.exp(-t * 2.4) + 0.045 * Math.sin(t * 3.1) * Math.sin(t * 0.9);
    return { roll: Math.PI + w, hop: 0, fold: 1, t };
  }
  if (F.p === 'right') {
    const u = F.t / P.up;
    return {
      roll: Math.PI - 0.34 * Math.sin(Math.PI * clamp(u / 0.34, 0, 1)) + Math.PI * ease((u - 0.3) / 0.55),
      hop: 5 * Math.sin(Math.PI * clamp((u - 0.34) / 0.45, 0, 1)),
      fold: 1 - ease((u - 0.55) / 0.4),
      t: F.t,
    };
  }
  const u = clamp((F.t - P.fried) / P.over, 0, 1);
  return {
    roll: Math.PI * (u * u * (1.6 - 0.6 * u)),
    hop: 17 * Math.sin(Math.PI * u),
    fold: ease((F.t - P.fried + 0.08) / 0.34),
    t: F.t,
    jolt: F.t < P.fried ? 1 : 1 - u,
  };
}
export function tickOver(e, dt) {
  const F = e.fry,
    P = PLUG;
  F.t += dt;
  e.busyT = 1;
  e.recT = e.stunT = e.clawT = 0;
  e.face = e.a;
  e.av = e.tvx = e.tvy = 0;
  const out = [Math.cos(F.a), Math.sin(F.a)],
    side = [-Math.sin(e.a) * F.sd, Math.cos(e.a) * F.sd],
    go = (o, s) => {
      e.tvx = e.vx = out[0] * o + side[0] * s;
      e.tvy = e.vy = out[1] * o + side[1] * s;
    };
  if (e.st === 'fried') {
    if (F.t < P.fried) {
      if (Math.random() < dt * 26) sparks(e.x + rand(-22, 22), e.y + rand(-22, 8), [0.8, 0.95, 1.5], 3, 190);
      if (Math.random() < dt * 14) flashLight(e.x, e.y, 210, [0.5, 0.75, 1.5], 0.07);
      if (thr('fryZap', 110)) sfx.zap();
      e.vx = e.vy = 0;
      return;
    }
    if (F.t < P.fried + P.over) return go(38, 42);
    e.st = F.p = 'belly';
    F.t = 0;
    e.vx = e.vy = 0;
    for (let i = 0; i < 12; i++) {
      const o = (i / 12) * TAU; // (out from under it all round)
      dust(e.x + Math.cos(o) * 34, e.y + Math.sin(o) * 30, 1, 90, 1.2, 1);
    }
    chips(e.x, e.y, 10, null, 4, 220);
    sfx.thump(e.x, e.y);
    sfx.crunch(e.x, e.y);
    shake(0.45);
    return;
  }
  e.vx *= 0.8;
  e.vy *= 0.8;
  if (e.st === 'belly') {
    if (Math.random() < dt * 3 * Math.exp(-F.t * 0.6))
      sparks(e.x + rand(-20, 20), e.y + rand(-18, 6), [0.8, 0.95, 1.4], 2, 120);
    if (F.t < P.belly) return;
    e.st = F.p = 'right';
    F.t = 0;
    sfx.chitter(e.x, e.y, 0.5);
    return;
  }
  const u = F.t / P.up;
  if (u > 0.34 && u < 0.85) go(0, 46);
  if (u > 0.8 && !F.down) {
    F.down = true;
    dust(e.x, e.y, 8, 90, 1.2, 1);
    sfx.thump(e.x, e.y);
    shake(0.2);
  }
  if (u < 1) return;
  e.fry = null;
  e.st = 'move';
  e.busyT = 0;
  splitOpen(e); // (and it comes for you: abom-moves.js)
  sfx.roar(e.x, e.y, 'abom');
  shake(0.3);
}

// ---------- what you're told ----------
// the box it's after, or at, on the screen: once you've let it drink one dry, and not once you know
export function plugMark() {
  const e = GS.boss;
  if (
    !isAbom(e) ||
    e.dead ||
    !e.dry ||
    abomKnown() ||
    !e.plug ||
    (e.st !== 'drink' && e.st !== 'crouch' && e.st !== 'leap') ||
    e.plug.p === 'out'
  )
    return null;
  const { c, on, drunk } = e.plug;
  return on
    ? { x: c.x, y: c.y, col: '#ffcf3a', label: 'SHOOT THE POWER BOX', ring: 26, f: 1 - drunk }
    : { x: c.x, y: c.y, col: '#c8c2b4', label: 'POWER BOX' };
}

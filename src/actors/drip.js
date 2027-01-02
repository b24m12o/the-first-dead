/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How Patient Zero is beaten: by the steel he carries. Whatever is in his drip closes every wound as it's made, so on his
// feet bullets do next to nothing to him. But the drip hangs off a steel stand, the line of it is in his arm, he won't let
// go of it, and there's a scanner in County's car park whose magnet still works (game/magnet.js):
//  - let him come close to it and throw its switch: the stand goes to the magnet, and he's dragged after it, heels in
//  - held there by it his wounds stay open. A third of him goes at the most, then he wrenches it off. He's pulling away
//    from it all the while, heave by heave, and every hit you land lets it draw him back; and what steel flies past him
//    he takes out of the air and throws at you (pz-catch.js)
//  - at his last he tears the line out and hurls the stand across the car park, and changes. His own flesh closes up now.
//    But the stand's still steel, and the magnet still draws it, in a straight line: get him between the two and throw
//    the switch, and it goes clean through him and nails him to the scanner. The last of him goes there
//  - and if it doesn't, the stand's still in him, and the magnet has him by that
// The switch waits till it would catch him (gate), so it's never thrown for nothing.
// hauled, held, wrench: dragged to it, stuck there, tearing loose. hears, run, nailed: the stand coming, carried back on
// it, fixed there. One stand all through: in his hands (render/fig3d.js giantFK), thrown (world/dropped.js), and through him
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { TILE, WH, WW } from '../world/map.js';
import { los, solidPt } from '../world/nav.js';
import { SCAN } from '../world/layouts.js';
import { letGo } from '../world/dropped.js';
import { thr } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { bleed, chips, dust, flashLight, shake, sparks } from '../render/effects.js';
import { BLOOD } from '../render/draw-enemies.js';
import { FIGK, drawPick3D, held3D } from '../render/fig3d.js';
import { quad } from '../render/sprites.js';
import { R as REG } from '../render/atlas.js';
import { interruptBoss } from './bosses.js';
import { knowsIt, learntIt, needsHelp, rated } from './fightback.js';
import { dropCatch, keepSome, tickCatch } from './pz-catch.js';
import { magStop } from '../game/magnet.js';

// hard: what gets through to him on his feet; soft: and held; takes: the most he can lose each time he's held; least: he
// can't be brought lower than this (of all he has) but there; clang: what being slammed into it takes, and the stand
// through him; reach: how near the magnet he has to be for it to have him, px; lane: how far off the line from the stand
// to the magnet he can be; gain: how long he takes to pull himself off it, by phase, with nobody shooting, and back: how much of that he loses (1:
// all of it) for so much off him (of all he has); away: how far off it he gets, px; hold: the longest it has him; rate: how fast he can
// be hurt there (fightback.js rated); rest: how long it cools then; work: how long at the
// switch it takes, and how fast that's lost again, a second, if you're driven off it; spent: with less of him
// left than this he can't get loose; off: tearing loose; at: how far off its middle he's held, on his feet, and nailed
export const DRIP = {
  hard: 0.1,
  soft: 3,
  takes: 0.34,
  least: 0.03,
  clang: 0.02,
  spear: 0.05,
  reach: 300,
  lane: 88,
  gain: [5.5, 5, 5],
  back: 2.6,
  away: 30,
  hold: [14, 13, 14],
  rate: [0.05, 0.032, 0.06, 0.25],
  rest: 7,
  work: [0.65, 0.15],
  spent: 0.1,
  off: 0.95,
  at: [94, 72],
};
export const ONMAG = { hauled: 1, held: 1, wrench: 1, hears: 1, run: 1, nailed: 1 };
const OPEN = { held: 1, nailed: 1 };
export const isPz = e => !!e && e.type === 'queen' && e.btype === 'pz';
export const onMag = e => isPz(e) && !!ONMAG[e.st];
// fought this way wherever the scanner is
export const pzHard = e => isPz(e) && !!GS.mag && !OPEN[e.st];
// how much can be taken off him just now
export const pzTakes = e =>
  !isPz(e) || !GS.mag
    ? Infinity
    : !OPEN[e.st]
      ? Math.max(0, e.hp - e.maxHp * DRIP.least)
      : (e.ph || 0) >= 2
        ? Infinity
        : Math.max(0, e.hp - (e.drip.hp - e.maxHp * DRIP.takes));
export const heldTakes = (e, dmg) => (e.drip && e.drip.lost !== undefined ? rated(e, e.drip, dmg, DRIP.rate) : dmg);
const all = () => GS.enemies.filter(e => isPz(e) && !e.dead && e.emerge >= 1);
export const magHolds = () => all().some(e => ONMAG[e.st] && e.st !== 'wrench');

// ---------- where the stand is, and who's in its way ----------
const LEN = 49.6; // (its length, in its own units)
const axis = d => [d.R[0], d.R[3], d.R[6]];
const midOf = d => d.o.map((c, i) => c + axis(d)[i] * (LEN / 2) * d.s);
// it lies somewhere, thrown down, not in him
const loose = e => (e.mut && e.stand && !e.stand.in ? e.stand.d : null);
// on the line from where it lies to the magnet
export function inLine(e) {
  const d = loose(e);
  if (!d || e.z > 2) return false;
  const [x, y] = midOf(d),
    dx = SCAN.x - x,
    dy = SCAN.y - y,
    l = Math.hypot(dx, dy) || 1,
    u = ((e.x - x) * dx + (e.y - y) * dy) / l,
    off = Math.abs((e.x - x) * dy - (e.y - y) * dx) / l;
  return u > 20 && u < l && off < DRIP.lane;
}
// it would have him, thrown now
const caught = e => !ONMAG[e.st] && (loose(e) ? inLine(e) : e.stand || !e.mut ? d2(e.x, e.y, SCAN.x, SCAN.y) < DRIP.reach ** 2 : false); // prettier-ignore
// why the switch isn't thrown yet, if it isn't (null: throw it)
export function gate() {
  const L = all();
  if (!L.length || L.some(caught)) return null;
  return L.some(loose) ? 'GET IT BETWEEN ITS STAND AND THE SCANNER' : 'WAIT TILL IT IS CLOSER';
}
// the switch is over
export function magThrown() {
  for (const e of all()) {
    if (!caught(e)) continue;
    const d = loose(e);
    interruptBoss(e);
    e.z = 0;
    e.busyT = 9;
    e.stunT = e.recT = e.clawT = e.spinT = 0;
    e.drip = { t: 0, hp: e.hp, x: e.x, y: e.y, stuck: 0 };
    keepSome(e);
    if (!d) {
      e.st = e.stand ? 'run' : 'hauled';
      e.drip.side = e.y < SCAN.y ? -1 : 1;
      sfx.grunt(e.x, e.y, true);
      sparks(e.x, e.y - 30, [0.8, 0.9, 1.1], 6, 180);
      continue;
    }
    // it stirs where it lies, and he hears it
    const a = axis(d),
      m = midOf(d);
    d.still = true;
    e.st = 'hears';
    e.drip.side = m[1] < SCAN.y ? -1 : 1;
    Object.assign(e.stand, { m, m0: m, a0: Math.atan2(a[1], a[0]), p0: Math.asin(clamp(a[2], -1, 1)), r0: rollOf(d.R), v: 0 }); // prettier-ignore
    sfx.signClang(m[0], m[1]);
  }
}

// ---------- the stand, flying ----------
// it's turned by its bearing, its rise and its roll: R, by rows
function turned(a, p, r) {
  const X = [Math.cos(p) * Math.cos(a), Math.cos(p) * Math.sin(a), Math.sin(p)],
    Y0 = [-Math.sin(a), Math.cos(a), 0],
    Z0 = cross(X, Y0),
    c = Math.cos(r),
    s = Math.sin(r),
    Y = Y0.map((v, i) => v * c + Z0[i] * s),
    Z = cross(X, Y);
  return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function rollOf(R) {
  const X = [R[0], R[3], R[6]],
    Y = [R[1], R[4], R[7]],
    h = Math.hypot(X[0], X[1]) || 1,
    Y0 = [-X[1] / h, X[0] / h, 0];
  return Math.atan2(dot(Y, cross(X, Y0)), dot(Y, Y0));
}
function lay(d, m, a, p, r) {
  d.R = turned(a, p, r);
  const X = axis(d);
  d.o = m.map((c, i) => c - X[i] * (LEN / 2) * d.s);
  d.x = m[0];
  d.y = m[1];
}
// his chest, as he was last drawn (fig3d.js poseMany)
const chest = e => (e._mch && GS.time - e._mch.t < 0.2 ? e._mch.J : [e.x, e.y, 30]);
const THRU = 0.1; // (how far past its middle it's in him, of its length)
function tickHears(e, dt) {
  const M = GS.mag,
    K = e.stand,
    d = K.d,
    D = e.drip,
    c = chest(e),
    to = [c[0] - K.m[0], c[1] - K.m[1], c[2] - K.m[2]],
    l = Math.hypot(...to) || 1,
    a1 = Math.atan2(to[1], to[0]),
    p1 = Math.asin(clamp(to[2] / l, -1, 1));
  e.face = a1 + Math.PI; // (he turns to it)
  if (M.st !== 'on') {
    // up off the road, rattling, its end round to him
    const u = clamp((D.t - 0.1) / 0.6, 0, 1),
      k = u * u * (3 - 2 * u),
      j = (1 - k) * 0.07 + 0.012;
    K.m = [K.m0[0], K.m0[1], lerp(K.m0[2], c[2] - 4, k)];
    lay(d, K.m, K.a0 + angDiff(K.a0, a1) * k + rand(-j, j), lerp(K.p0, p1, k) + rand(-j, j), K.r0);
    if (thr('standRattle', 130)) sfx.chain(K.m[0], K.m[1]);
    if (Math.random() < dt * 16) sparks(K.m[0], K.m[1], [1, 0.85, 0.5], 2, 110);
    return;
  }
  K.v = Math.min(1150, Math.max(160, K.v) + 2600 * dt);
  const reach = l - (LEN / 2) * d.s,
    go = Math.min(reach, K.v * dt);
  K.m = K.m.map((v, i) => v + (to[i] / l) * go);
  lay(d, K.m, a1, p1, K.r0);
  if (Math.random() < 0.5) dust(K.m[0], K.m[1], 1, 30, 0.8, 0.5);
  if (reach - go > 1) return;
  // through him
  e.st = 'run';
  D.t = 0;
  Object.assign(K, { in: true, u: 0, a: a1, p: p1 });
  d.in = true;
  e.hp = Math.max(e.hp - e.maxHp * DRIP.spear, e.maxHp * 0.01);
  D.hp = e.hp;
  e.flash = 0.1;
  const dx = Math.cos(a1),
    dy = Math.sin(a1);
  bleed(c[0] + dx * 12, c[1] - 16 + dy * 12, 20, dx, dy, 34, BLOOD, 420);
  bleed(c[0], c[1] - 16, 12, -dx, -dy, 12, BLOOD, 220);
  sfx.crunch(e.x, e.y);
  sfx.gib(e.x, e.y);
  sfx.roar(e.x, e.y, 'pz');
  shake(0.55);
  GS.hitstop = Math.max(GS.hitstop, 0.08);
}
// drawn through him, with him (drawGiant3D, once he's posed): till it's all the way in it goes as it flew, and then as
// his chest goes
export function drawStandIn(e, al) {
  const K = e.stand,
    C = e._mch;
  if (!K || !K.in || !C) return;
  const d = K.d;
  if (K.u < 1 || !K.l) {
    const X = turned(K.a, K.p, K.r0),
      at = lerp(-0.5, THRU, K.u) * LEN * d.s;
    lay(d, [C.J[0] + X[0] * at, C.J[1] + X[3] * at, C.J[2] + X[6] * at], K.a, K.p, K.r0);
    if (K.u >= 1) {
      // (fixed: its turn and its place, in his chest's own frame)
      const v = d.o.map((q, i) => q - C.J[i]),
        T = [0, 1, 2].map(j => C.R[j] * v[0] + C.R[3 + j] * v[1] + C.R[6 + j] * v[2]);
      K.l = { o: T, R: mulT(C.R, d.R) };
    }
  } else {
    const { o, R } = K.l;
    d.R = mul3x3(C.R, R);
    d.o = [0, 1, 2].map(i => C.J[i] + C.R[i * 3] * o[0] + C.R[i * 3 + 1] * o[1] + C.R[i * 3 + 2] * o[2]);
    d.x = e.x;
    d.y = e.y;
  }
  d.E.eye = e.y;
  drawPick3D(d.E, 'ivpole', d.R, d.o[0], d.o[1], d.o[2], d.s, d.s, al, 99);
}
const mul3x3 = (A, B) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j])), // prettier-ignore
  mulT = (A, B) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => A[i] * B[j] + A[3 + i] * B[3 + j] + A[6 + i] * B[6 + j]));

// ---------- on it ----------
// where he's held: at the long side of the flatbed he's on
function spot(e) {
  const at = DRIP.at[e.mut ? 1 : 0],
    x = clamp((e.drip.x - SCAN.x) * 0.45, -at * 0.5, at * 0.5);
  return [SCAN.x + x, SCAN.y + e.drip.side * Math.sqrt(at * at - x * x)];
}
function toSpot(e, v, dt) {
  const [x, y] = spot(e),
    dx = x - e.x,
    dy = y - e.y,
    l = Math.hypot(dx, dy),
    go = Math.min(l, v * dt);
  if (l < 1) return 0;
  const ux = dx / l,
    uy = dy / l,
    D = e.drip;
  // (round what's in the way; and if it's still in the way, over it)
  let ok = false;
  for (const r of D.stuck > 0.35 ? [] : [0, 0.6, -0.6, 1.2, -1.2]) {
    const c = Math.cos(r),
      s = Math.sin(r),
      nx = e.x + (ux * c - uy * s) * go,
      ny = e.y + (ux * s + uy * c) * go;
    if (solidPt(nx, ny)) continue;
    e.x = nx;
    e.y = ny;
    ok = true;
    break;
  }
  if (!ok) {
    D.stuck += dt;
    if (D.stuck > 0.35) {
      e.x += ux * go;
      e.y += uy * go;
    }
  }
  return Math.hypot(x - e.x, y - e.y);
}
function slam(e) {
  const D = e.drip,
    M = GS.mag,
    nailed = !!e.mut;
  e.st = nailed ? 'nailed' : 'held';
  D.t = 0;
  D.hp = Math.max(D.hp, e.hp);
  D.lost = D.gain = 0;
  // (as far as there's room behind him)
  const b = Math.atan2(e.y - SCAN.y, e.x - SCAN.x);
  for (D.room = 0; D.room < DRIP.away && !solidPt(e.x + Math.cos(b) * (D.room + 20), e.y + Math.sin(b) * (D.room + 20)); ) D.room += 3; // prettier-ignore
  D.was = e.hp;
  e.hp = Math.max(e.hp - e.maxHp * DRIP.clang, e.maxHp * 0.01);
  const x = lerp(e.x, SCAN.x, 0.6),
    y = lerp(e.y, SCAN.y, 0.6) - 18;
  sparks(x, y, [1, 0.9, 0.7], 26, 340);
  chips(x, y, 6, [0.55, 0.58, 0.62], 3, 220);
  flashLight(x, y, 260, [1, 1.1, 1.4], 0.2);
  dust(e.x, e.y, 8, 90, 1.2, 1);
  sfx.signClang(x, y);
  sfx.crunch(x, y);
  shake(0.45);
  GS.hitstop = Math.max(GS.hitstop, 0.05);
  M.t = 0;
  if (!knowsIt(e))
    showStreak('Stuck to the scanner', 'Shoot it now · it throws what flies past it', true, () => !!OPEN[e.st]);
  learntIt(e);
}
export function tickOnMag(e, dt, ph) {
  const D = e.drip,
    M = GS.mag;
  D.t += dt;
  e.busyT = 1;
  e.stunT = e.recT = e.clawT = 0;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  e.av = 0;
  if (!M || (e.st !== 'wrench' && M.st !== 'on' && M.st !== 'wind'))
    return void (dropCatch(D), (e.drip = null), (e.st = 'move')); // (off, whatever put it off)
  const to = Math.atan2(SCAN.y - e.y, SCAN.x - e.x);
  if (e.st === 'hears') {
    tickHears(e, dt);
  } else if (e.st === 'hauled') {
    // dug in, and dragged for all that: slow at first, then all at once
    e.face = to;
    const l = toSpot(e, 330 * M.k ** 1.5 * Math.min(1, 0.25 + D.t * 0.7), dt);
    if (M.k > 0.3) {
      if (Math.random() < dt * 30) dust(e.x + rand(-9, 9), e.y + 4, 1, 50, 1, 0.8);
      if (thr('heels', 170)) sfx.chain(e.x, e.y);
    }
    if (l < 4 || D.t > 4) slam(e);
  } else if (e.st === 'run') {
    // on the end of it, and back
    const K = e.stand;
    K.u = Math.min(1, K.u + dt / 0.07);
    e.face = to + Math.PI;
    if (M.st !== 'on') return; // (by the one already in him: once the magnet's up)
    const l = toSpot(e, Math.min(560, 160 + D.t * 1500), dt);
    if (Math.random() < dt * 40) dust(e.x, e.y + 4, 1, 60, 1, 0.8);
    if (Math.random() < dt * 30) bleed(e.x, e.y - 18, 10, Math.cos(to), Math.sin(to), 3, BLOOD, 160);
    if (l < 4 || D.t > 4) slam(e);
  } else if (OPEN[e.st]) {
    // he draws off it, and what you put into him lets it have him back
    D.gain = Math.max(0, D.gain + dt / DRIP.gain[ph] - ((D.was - e.hp) / e.maxHp) * DRIP.back);
    D.was = e.hp;
    tickCatch(e, dt, ph);
    const back = 9 * (D.pull || 0) ** 0.7 + D.room * Math.min(1, D.gain),
      x = spot(e)[0] - Math.cos(to) * back,
      y = spot(e)[1] - Math.sin(to) * back;
    e.x += (x - e.x) * Math.min(1, dt * 10);
    e.y += (y - e.y) * Math.min(1, dt * 10);
    e.face = e.st === 'nailed' ? to + Math.PI : to;
    // he heaves at it, and it gives a little, and has him again
    if ((D.tug = (D.tug ?? 0.7) - dt) <= 0) {
      D.tug = rand(0.65, 1.1);
      D.pull = 1;
      sfx.grunt(e.x, e.y, true);
      sfx.chain(e.x, e.y);
      sparks(lerp(e.x, SCAN.x, 0.6), lerp(e.y, SCAN.y, 0.6) - 18, [1, 0.9, 0.7], 5, 170);
    }
    D.pull = Math.max(0, (D.pull || 0) - dt * 2.2);
    if (e.st === 'nailed' && Math.random() < dt * 7) bleed(e.x, e.y - 14, 8, rand(-1, 1), 1, 2, BLOOD, 90);
    const spent = e.ph >= 2 && e.hp < e.maxHp * DRIP.spent;
    if (!spent && D.t > 0.8 && !D.cat && (D.gain >= 1 || D.t > DRIP.hold[ph] || (e.ph < 2 && pzTakes(e) <= 0))) {
      e.st = 'wrench';
      D.t = 0;
      dropCatch(D);
      sfx.roar(e.x, e.y, 'pz');
    }
  } else {
    // wrench: back with all he has, and it comes off
    const u = D.t / DRIP.off;
    e.face = e.mut ? to + Math.PI : to;
    if (u > 0.5 && !D.off) {
      D.off = true;
      if (!all().some(o => o !== e && ONMAG[o.st] && o.st !== 'wrench')) magStop(M);
      sparks(lerp(e.x, SCAN.x, 0.6), lerp(e.y, SCAN.y, 0.6) - 18, [1, 0.9, 0.7], 18, 300);
      sfx.signClang(e.x, e.y);
      shake(0.35);
    }
    if (u > 0.5) {
      const v = 120 * (1 - (u - 0.5) * 2) * dt,
        nx = e.x - Math.cos(to) * v,
        ny = e.y - Math.sin(to) * v;
      if (!solidPt(nx, ny)) (e.x = nx), (e.y = ny);
    }
    if (u < 1) return;
    leave(e, ph);
  }
  e.a += clamp(angDiff(e.a, e.face), -7 * dt, 7 * dt);
}
function leave(e, ph) {
  dropCatch(e.drip);
  e.drip = null;
  e.st = 'roar';
  e.stT = e.busyT = 0.9;
  e.stg = 0;
  e.scrT = Math.max(e.scrT ?? 0, 2.5 - ph * 0.4);
  e.swT = e.spT = Math.max(1.5, e.swT ?? 0);
  e.pnT = 1.4;
  sfx.roar(e.x, e.y, 'pz');
  shake(0.3);
}
// off it, whatever it was doing to him (his change: boss-flow.js)
export function letLoose(e) {
  if (!onMag(e)) return;
  dropCatch(e.drip);
  e.drip = null;
  e.st = 'move';
  if (GS.mag && !magHolds()) magStop(GS.mag);
}

// ---------- thrown away ----------
// where he throws it: out in the open, off the scanner, with nothing solid on the way back to it, and where you'd see it go
const clearAt = (x, y, r) =>
  [
    [0, 0],
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ].every(([a, b]) => !solidPt(x + a, y + b));
export function throwAt(e) {
  const a0 = (e.face ?? e.a ?? 0) + 1.9;
  let best = null,
    bs = 1e9;
  for (let i = 0; GS.mag && i < 72; i++) {
    const a = (i / 24) * Math.PI * 2,
      r = 170 + Math.floor(i / 24) * 35,
      x = SCAN.x + Math.cos(a) * r,
      y = SCAN.y + Math.sin(a) * r;
    if (x < 3 * TILE || y < 3 * TILE || x > WW - 3 * TILE || y > WH - 3 * TILE || !clearAt(x, y, 26)) continue;
    // (the way back clear of walls; and not over whoever's at the switch)
    const [bx, by] = SCAN.box,
      off = Math.abs((bx - x) * (SCAN.y - y) - (by - y) * (SCAN.x - x)) / r,
      ahead = (bx - x) * (SCAN.x - x) + (by - y) * (SCAN.y - y) > 0;
    if ((off < 42 && ahead) || !los(x, y, SCAN.x, SCAN.y)) continue;
    // (south of it, by choice: the switch is on that side)
    const far = Math.hypot(x - e.x, y - e.y),
      s = Math.abs(far - 210) + (y < SCAN.y + 90 ? 260 : 0) + Math.abs(r - 190) * 1.2; // (and near the scanner: from further off the line was long, and he wandered off it for a minute)
    if (s < bs) (bs = s), (best = [x, y]);
  }
  return best || [e.x + Math.cos(a0) * 46 * GK, e.y + Math.sin(a0) * 46 * GK];
}
export function throwStand(e, [x, y]) {
  const H = held3D(e) || [],
    h = H.find(q => q.n === 'ivpole') || { R: turned(e.a || 0, 0.9, 0), o: [e.x, e.y, 40], s: FIGK * 1.7 },
    X = [h.R[0], h.R[3], h.R[6]],
    m = h.o.map((c, i) => c + X[i] * (LEN / 2) * h.s),
    D = Math.hypot(x - m[0], y - m[1]),
    t = clamp(D / 300, 0.45, 1.5),
    ux = (x - m[0]) / (D || 1),
    uy = (y - m[1]) / (D || 1),
    d = letGo('ivpole', h.R, h.o, h.s, [(ux * D) / t, (uy * D) / t, (210 * t * t - m[2]) / t], [-uy * 3.4, ux * 3.4, 1.2]); // prettier-ignore
  d.keep = true;
  e.bare = true;
  e.stand = { d, in: false };
  const b = H.find(q => q.n === 'ivbag');
  if (b) letGo('ivbag', b.R, b.o, b.s, [ux * 30, uy * 30, 40], [1, 1, 0]);
}

// ---------- shown ----------
// steel dust and screws on the road, creeping along the line from the stand to the scanner: where he has to be
export function drawLine() {
  if (GS.state !== 'play' || !GS.mag || GS.mag.st !== 'up') return;
  for (const e of all()) {
    const d = loose(e);
    if (!d) continue;
    const [x, y] = midOf(d),
      dx = SCAN.x - x,
      dy = SCAN.y - y,
      l = Math.hypot(dx, dy) || 1,
      n = Math.round(l / 2.6),
      on = inLine(e) ? 1 : 0;
    d.lit = (d.lit ?? 0) + (on - (d.lit ?? 0)) * 0.15;
    for (let i = 0; i < n; i++) {
      const q = ((i * 0.618034) % 1) * 1,
        u = (i / n + GS.time * (0.05 + 0.02 * q)) % 1,
        w = (((i * 0.7548777) % 1) - 0.5) * (16 + 22 * (1 - u)),
        k = Math.min(1, u * 7, (1 - u) * 5),
        px = x + dx * u - (dy / l) * w,
        py = y + dy * u + (dx / l) * w,
        b = (0.6 + 0.4 * Math.sin(GS.time * 5 - u * 22 + q) ** 2) * k * (2.2 + 3 * d.lit),
        s = 0.28 + 0.24 * q;
      quad(i % 3 ? REG.chip : REG.rockchip, px, py, Math.atan2(dy, dx) + (q - 0.5), s * 1.5, s * 0.7, 0.7, 0.75, 0.85, k, 0.25 * b, 0.55 * b, 0.95 * b, 0); // prettier-ignore
    }
  }
}
export const standMarks = () =>
  GS.mag && GS.mag.st === 'up'
    ? all().filter(e => loose(e) && needsHelp(e)).map(e => ({ x: e.stand.d.x, y: e.stand.d.y, col: '#9fd4ff', label: 'ITS STAND' })) // prettier-ignore
    : [];
export function dripHint(e) {
  if (OPEN[e.st]) return 'Stuck to the scanner · shoot it before it gets loose';
  if (!pzHard(e))
    return e.mut
      ? 'Changed · no stand now · it throws itself at where you’re going · roll as it lands'
      : 'Shoot it as it breathes in · break line of sight · roll late when it bolts';
  if (loose(e)) return 'Its wounds close up · get it between its stand and the scanner, then throw the switch';
  return 'Its wounds close up · let it come close to the scanner and throw the switch';
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// County Hospital's scanner. They'd got it out of the building and strapped it to a flatbed in the car park, and the
// truck to pull it never came. The magnet's still cold, and the pack on the bed still runs it:
//  - Stand at its panel and the switch goes over. It winds up, knocking, and for a few seconds everything steel within a
//    stone's throw goes to it: riot shields, body armour, and whoever is strapped into them.
//  - What lies about the car park goes as well, stretchers, drip stands, carts, in a straight line and through whoever's
//    in the way. You too, if you're standing there.
//  - Patient Zero carries a steel drip stand, and won't let go of it: it's hauled in after it and held there, and that's how
//    it's beaten (actors/drip.js). While it's up, the switch waits till it would be caught.
//  - It has hold of your gun, and you're on the other end of that: near it you're drawn in.
// Then it has to cool. Where it stands, and where the loose steel is, is the layout's (world/layouts.js SCAN).
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { SCAN } from '../world/layouts.js';
import { solidPt } from '../world/nav.js';
import { addLight, quad } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { FIGK, drawPick3D, drawStreet3D, figFlush, pickTurn } from '../render/fig3d.js';
import { glint } from '../render/glint.js';
import { distort, dust, flashLight, part, shake, sparks } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { sfx } from '../audio/sfx.js';
import { breakShield, hurtEnemy, hurtPlayer, tripOver } from './combat.js';
import { workHand } from './hands.js';
import { LOUD, makeNoise } from './noise.js';
import { DRIP, drawLine, gate, isPz, magHolds, magThrown, pzHard, standMarks } from '../actors/drip.js';
import { tickToss } from '../actors/pz-catch.js';
import { needsHelp } from '../actors/fightback.js';

export const MAG = {
  hold: 0.9, // at the panel before the switch goes over, s
  near: 40,
  wind: 0.7, // winding up, s; how long it pulls; and how long it has to cool
  on: 4.6,
  rest: 26, // (after Patient Zero, less: DRIP.rest)
  r: 350, // how far off it reaches, px
  pull: 330, // how fast it hauls one of the dead in, px/s, and a boss
  boss: 250,
  hug: 52, // how close they're held to its middle; and a boss
  hugBoss: 74,
  dmg: [45, 12], // what a stretcher does on its way through one of the dead: and so much more a night
  you: 22,
  tug: [190, 95], // you: from how far off, and how hard right up against it, px/s
};
GS.mag = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);

// a new map (run.js)
export function magReset() {
  GS.mag = null;
  if (!SCAN.on) return;
  GS.mag = {
    st: 'up',
    t: 0,
    rest: 0,
    work: 0,
    k: 0, // how hard it's pulling, 0 to 1
    uses: 0,
    loose: SCAN.loose
      .filter(([, x, y]) => !solidPt(x, y))
      .map(([m, x, y], i) => ({ m, x, y, z: 0, a: (i * 2.4) % TAU, roll: 0, tilt: 0, v: 0, hit: [], i })),
  };
}
// has it steel on it? (Patient Zero's own, and what that does to it: actors/drip.js)
export const steel = e =>
  e.type === 'queen' ? e.btype !== 'abom' && e.btype !== 'pz' : !!e.shield || e.trait === 'armored';

const toIt = (x, y) => Math.hypot(SCAN.x - x, SCAN.y - y);
function start(M) {
  M.st = 'wind';
  M.t = 0;
  M.uses++;
  M.down = GS.time;
  sfx.magnetOn(SCAN.x, SCAN.y, MAG.wind + MAG.on);
  makeNoise(SCAN.x, SCAN.y, LOUD.shotgun, true, false);
  for (const o of M.loose) o.hit = [];
  magThrown();
}
export function magStop(M) {
  if (M.st !== 'on' && M.st !== 'wind') return;
  M.st = 'rest';
  M.rest = GS.enemies.some(e => isPz(e) && !e.dead) ? DRIP.rest : MAG.rest;
  sfx.magnetOff(SCAN.x, SCAN.y);
  for (const o of M.loose)
    if ((o.v > 0 || o.stuck) && !o.toss && !inHand(o)) {
      // it lets go: what was on it slides down and lies by the bed
      const s = o.y < SCAN.y ? -1 : 1;
      o.stuck = false;
      o.v = 0;
      o.fall = { x: SCAN.x + rand(-60, 60), y: SCAN.y + s * rand(40, 62), t: 0, x0: o.x, y0: o.y, z0: o.z };
    }
  for (const e of GS.enemies) e.mag = 0;
}
const inHand = o => GS.enemies.some(e => e.drip && e.drip.cat && e.drip.cat.o === o);
// one of them, hauled in by what it's wearing. Returns true once it's up against it
function haul(e, dt, k) {
  const big = e.type === 'queen',
    hug = big ? MAG.hugBoss : MAG.hug,
    // round to whichever long side of the bed it's on: it can't be drawn through it
    side = e.y < SCAN.y ? -1 : 1,
    tx = SCAN.x + clamp(e.x - SCAN.x, -26, 26),
    ty = SCAN.y + side * (big ? hug * 0.8 : 36),
    dx = tx - e.x,
    dy = ty - e.y,
    d = Math.hypot(dx, dy),
    v = Math.min((big ? MAG.boss : MAG.pull) * k * (1.25 - 0.6 * clamp(d / MAG.r, 0, 1)), d / Math.max(dt, 1e-3));
  if (d > 3) {
    const nx = e.x + (dx / d) * v * dt,
      ny = e.y + (dy / d) * v * dt;
    if (!solidPt(nx, e.y)) e.x = nx;
    if (!solidPt(e.x, ny)) e.y = ny;
    if (Math.random() < dt * 14) dust(e.x, e.y + 4, 1, 40, 0.9, 0.7);
  }
  return d < 16;
}
function pullDead(M, dt) {
  for (const e of GS.enemies) {
    if (e.dead || e.under || !(e.emerge >= 1) || e.z > 4 || !steel(e)) continue;
    const d = toIt(e.x, e.y);
    if (d > MAG.r) continue;
    if (!e.mag) {
      e.mag = 1;
      sparks(e.x, e.y - 20, [0.8, 0.9, 1.1], 5, 180);
    }
    const boss = e.type === 'queen';
    if (boss) {
      if (e.chase || GS.state !== 'play') continue;
      // off whatever it was doing
      if (e.st !== 'move') {
        e.st = 'move';
        e.atk = null;
      }
      e.stunT = Math.max(e.stunT || 0, 0.25);
      e.vx = e.vy = e.tvx = e.tvy = 0;
      e.face = Math.atan2(SCAN.y - e.y, SCAN.x - e.x); // (leaning back from the thing on the end of its arm)
      e.a += Math.atan2(Math.sin(e.face - e.a), Math.cos(e.face - e.a)) * Math.min(1, dt * 6);
    } else {
      e.stag = Math.max(e.stag || 0, 0.2);
      e.vx *= 0.8;
      e.vy *= 0.8;
    }
    if (!haul(e, dt, M.k) || e.mag > 1) continue;
    e.mag = 2;
    sfx.signClang(e.x, e.y);
    sparks(e.x, e.y - 24, [1, 0.9, 0.7], boss ? 22 : 9, 320);
    shake(boss ? 0.4 : 0.1);
    if (boss) flashLight(e.x, e.y, 260, [1, 1.1, 1.4], 0.2);
    else if (e.shield) breakShield(e, SCAN.x - e.x, SCAN.y - e.y);
    hurtEnemy(
      e,
      boss ? e.maxHp * 0.02 : MAG.dmg[0] + MAG.dmg[1] * GS.wave,
      false,
      SCAN.x - e.x,
      SCAN.y - e.y,
      0,
      'boom'
    );
  }
}
// the loose steel: slow to start, then all at once
function fly(M, o, dt) {
  const tz = 34;
  let dx = SCAN.x + ((o.i % 5) - 2) * 9 - o.x,
    dy = SCAN.y + ((o.i * 3) % 5) * 4 - 8 - o.y;
  const d = Math.hypot(dx, dy) || 1;
  if (!o.v && (d > MAG.r || M.k < 0.5 || M.t < (o.i % 7) * 0.12)) return;
  if (!o.v) sfx.signClang(o.x, o.y);
  o.v = Math.min(760, (o.v || 40) + (520 + 90000 / Math.max(60, d)) * dt);
  dx /= d;
  dy /= d;
  const go = Math.min(d, o.v * dt);
  o.x += dx * go;
  o.y += dy * go;
  o.tl = (o.tl || 0) + (0.35 - (o.tl || 0)) * Math.min(1, dt * 5);
  o.z += (Math.min(tz, 10 + (1 - d / MAG.r) * 26) - o.z) * Math.min(1, dt * 6);
  o.roll += dt * Math.min(9, o.v * 0.02) * (o.i % 2 ? 1 : -1);
  if (d < 20) {
    o.stuck = true;
    o.z = tz;
    sfx.signClang(o.x, o.y);
    sparks(o.x, o.y - tz * TILT, [1, 0.9, 0.7], 10, 300);
    shake(0.12);
    return;
  }
  if (o.v < 170) return;
  const P = GS.P;
  for (const e of GS.enemies) {
    if (e.dead || e.under || !(e.emerge >= 1) || o.hit.includes(e)) continue;
    const big = e.type === 'queen';
    if (Math.hypot(e.x - o.x, e.y - o.y) > 14 + (big ? e.r * 0.8 : e.r * 0.6)) continue;
    o.hit.push(e);
    hurtEnemy(e, (MAG.dmg[0] + MAG.dmg[1] * GS.wave) * (big ? 1.5 : 1), false, dx, dy, 1.4, 'boom');
    sfx.crunch(e.x, e.y);
    if (!e.dead && !big) tripOver(e, Math.atan2(dy, dx));
  }
  if (P && !o.hit.includes(P) && Math.hypot(P.x - o.x, P.y - o.y) < 15 && !(P.dashT > 0)) {
    o.hit.push(P);
    if (hurtPlayer(MAG.you, o.x, o.y, 'the scanner’s magnet')) {
      P.vx += dx * 260;
      P.vy += dy * 260;
    }
  }
}
export function tickMag(dt) {
  const M = GS.mag,
    P = GS.P;
  if (!M || !P) return;
  const [bx, by] = SCAN.box,
    d = Math.hypot(P.x - bx, P.y - by);
  M.near = d < MAG.near;
  M.t += dt;
  if (M.rest > 0) {
    M.rest = Math.max(0, M.rest - dt);
    if (!M.rest) M.st = 'up';
  }
  const T = (GS.RUN.told = GS.RUN.told || {});
  if (!T.mag && live() && (toIt(P.x, P.y) < 420 || (M.unseen = (M.unseen || 0) + dt) > 12)) {
    T.mag = 1;
    const pz = GS.enemies.find(e => isPz(e) && !e.dead);
    if (!pz) showStreak('The hospital’s scanner', 'A magnet, still live · it pulls in anything steel', true);
  }
  if (M.st === 'up') {
    M.pz = GS.enemies.some(e => !e.dead && pzHard(e));
    M.wait = M.near ? gate() : null; // (Patient Zero about, it's only thrown when it would have it)
    const still = M.near && !M.wait && live() && Math.hypot(P.vx || 0, P.vy || 0) < 70 && !P.held;
    if (still && !(M.work > 0)) sfx.plungerUp(bx, by);
    M.work = clamp(M.work + (still ? dt / (M.pz ? DRIP.work[0] : MAG.hold) : -dt * (M.pz ? DRIP.work[1] : 0.6)), 0, 1);
    if (still) workHand(bx, by - 4, 34);
    if (M.work >= 1) {
      M.work = 0;
      start(M);
    }
  } else if (M.st === 'wind') {
    M.k = clamp(M.t / MAG.wind, 0, 1) ** 2;
    if (M.t >= MAG.wind) {
      M.st = 'on';
      M.t = 0;
      M.k = 1;
      shake(0.25);
      distort(SCAN.x, SCAN.y, 0.014, 0.9, 0.5);
    }
  } else if (M.st === 'on' && ((M.t >= MAG.on && !magHolds()) || !live())) magStop(M);
  if (M.st !== 'wind' && M.st !== 'on') M.k = Math.max(0, M.k - dt * 2.5);
  if (M.k > 0.15 && (M.st === 'on' || M.st === 'wind') && GS.state === 'play') {
    pullDead(M, dt);
    // you
    const e = toIt(P.x, P.y),
      [far, hard] = MAG.tug;
    if (e < far && e > 48 && !P.ride) {
      const v = hard * M.k * (1 - e / far) * dt,
        nx = P.x + ((SCAN.x - P.x) / e) * v,
        ny = P.y + ((SCAN.y - P.y) / e) * v;
      if (!solidPt(nx, P.y)) P.x = nx;
      if (!solidPt(P.x, ny)) P.y = ny;
    }
    // filings, grit, spent brass, off the ground and in
    if (Math.random() < dt * 60) {
      const a = rand(0, TAU),
        r = rand(70, 210),
        x = SCAN.x + Math.cos(a) * r,
        y = SCAN.y + Math.sin(a) * r * 0.8,
        s = rand(1.6, 2.6);
      part({ k: 3, x, y, z: 2, vz: 60, vx: -Math.cos(a) * r * s, vy: -Math.sin(a) * r * 0.8 * s, life: 0.45, max: 0.45, size: rand(0.1, 0.22), rot: a, vr: 9, drag: 0.2, c: [0.75, 0.8, 0.9] }); // prettier-ignore
    }
  }
  for (const o of M.loose) {
    if (!o.v && !o.toss && !o.stuck && !o.fall && o.tl > 0 && !inHand(o))
      o.tl = o.tl > 0.5 ? Math.min(1, o.tl + dt * 3) : Math.max(0, o.tl - dt * 3); // (it settles: on its side, or back on its wheels)
    if (o.toss) tickToss(o, dt);
    else if (inHand(o))
      continue; // (Patient Zero has it, or it's on its way to him: actors/pz-catch.js)
    else if (o.fall) {
      const f = o.fall,
        t = (f.t = Math.min(1, f.t + dt * 2.6));
      o.x = f.x0 + (f.x - f.x0) * t;
      o.y = f.y0 + (f.y - f.y0) * t;
      o.z = f.z0 * (1 - t * t);
      if (t >= 1) {
        o.fall = null;
        o.z = 0;
        sfx.signClang(o.x, o.y);
        dust(o.x, o.y, 3, 40, 1, 0.8);
      }
    } else if (!o.stuck && (o.v || ((M.st === 'on' || M.st === 'wind') && !(o.keep && magHolds())))) fly(M, o, dt);
  }
}
// beside the panel: that something is happening, and when it can be done again; out of sight, the way there (ui/markers.js)
export function magMark() {
  const M = GS.mag;
  if (!M || !live()) return null;
  const [x, y] = SCAN.box,
    need = GS.enemies.some(e => !e.dead && pzHard(e)), // (Patient Zero can't be beaten without it: where it is, all through)
    cools = M.st === 'rest' ? `SCANNER READY IN ${Math.ceil(M.rest)} S` : '';
  if (!M.near) {
    // (and in view, the moment he's where it would have him)
    const now = need && !cools && !gate();
    if (need && M.st !== 'on' && M.st !== 'wind') return { x, y, col: cools ? '#c8c2b4' : '#9fd4ff', label: cools || 'SCANNER SWITCH', on: now && GS.enemies.some(e => pzHard(e) && needsHelp(e)) ? 'STAND HERE NOW · SWITCH IT ON' : undefined }; // prettier-ignore
    return !M.uses && GS.RUN.told && GS.RUN.told.mag ? { x, y, col: '#9fd4ff', label: 'SCANNER', far: true } : null;
  }
  const m = { x, y: y - 26, low: true };
  if (cools) return { ...m, col: '#c8c2b4', label: cools };
  if (M.st === 'up' && M.wait) return { ...m, col: '#c8c2b4', label: M.wait };
  return M.st === 'up'
    ? { ...m, col: '#9fd4ff', label: M.work > 0.02 ? 'SWITCHING IT ON' : 'STAND STILL', f: Math.max(0.01, M.work) }
    : null;
}

// ---- drawn ----
function drawBed(M) {
  const on = M.st === 'wind' || M.st === 'on',
    jig = on ? Math.sin(GS.time * 88) * 0.5 * M.k : 0;
  drawStreet3D('mri', SCAN.bx + jig, SCAN.y, 0, 1, 0, 0, 0, 0, 'mri');
  // its handle: up when it can be thrown, over while it runs
  const th = on ? 1 : M.st === 'rest' ? clamp(M.rest / 2, 0, 1) : M.work * 0.5;
  drawPick3D(M.E || (M.E = {}), 'st_mrih', pickTurn(0, 0, 0.35 + th * 2.3), SCAN.bx - 78, SCAN.y + 19.4, 34.5, 1, 1, 1, 9999); // prettier-ignore
  if (GS.SHMODE) return;
  figFlush();
  if (M.k > 0.01) {
    // the light round the mouth of the bore
    const y = SCAN.y - 54 * TILT,
      f = M.k * (0.8 + 0.2 * Math.sin(GS.time * 44));
    quad(R.ring, SCAN.x, y, 0, 0.21, 0.19, 0, 0, 0, f, 1.3 * f, 2.4 * f, 3.4 * f, 0);
    quad(R.glow, SCAN.x, y, 0, 1.1, 0.95, 0, 0, 0, f, 0.22 * f, 0.5 * f, 0.8 * f, 0);
  } else if (M.st === 'up') glint(SCAN.bx - 78, SCAN.y + 19 - 40 * TILT, 0.3, 420);
}
function drawLoose(o) {
  if (o.m === 'ivpole') {
    const c = Math.cos(o.a),
      s = Math.sin(o.a),
      k = FIGK * 1.62; // (as Patient Zero's own: draw-props.js drawLying)
    drawPick3D(o.E || (o.E = {}), 'ivpole', [c, 0, s, s, 0, -c, 0, 1, 0], o.x, o.y, 5 + o.z, k, k, 1, 99);
  } else drawStreet3D(o.m, o.x, o.y, o.a, 1, o.tl || 0, o.roll * 0.5, o.roll, o.z, 'ls' + o.i);
}
export const magMarks = () => [magMark(), ...standMarks()].filter(Boolean);
export { drawLine as magLine };
export function magProps(push, vis) {
  const M = GS.mag;
  if (!M) return;
  if (vis(SCAN.bx, SCAN.y, 190)) push(SCAN.y + 14, drawBed, M);
  for (const o of M.loose) if (vis(o.x, o.y, 60)) push(o.stuck ? SCAN.y + 14.1 : o.y, drawLoose, o);
}
export function magLights() {
  const M = GS.mag;
  if (!M) return;
  addLight(SCAN.box[0], SCAN.box[1] + 4, 96, 0.3, 0.36, 0.34); // the panel's own light
  if (M.k > 0.02) {
    const f = M.k * (0.85 + 0.15 * Math.sin(GS.time * 44));
    addLight(SCAN.x, SCAN.y, 330, 0.8 * f, 1.25 * f, 1.8 * f);
  }
}

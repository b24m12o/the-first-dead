/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The chairs and stools in the rooms (set out by furnish.js): nobody is held up by one. Walked into, one skids off
// your shins, turns, and goes over if it's caught high enough; the dead coming through a doorway send them all ways;
// a round aimed at one knocks it over, a blast throws them across the room, a body lands among them. Each is a dozen
// points of its own shape held together (dropped.js), so how it falls is how a chair falls; at rest it costs nothing.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { angDiff, d2, rand } from '../core/util.js';
import { TILE, houses, isWall } from './map.js';
import { query, solidPt } from './nav.js';
import { hull, place, step } from './dropped.js';
import { drawPick3D } from '../render/fig3d.js';
import { chips, dust } from '../render/effects.js';
import { hurtEnemy, tripOver } from '../game/combat.js';
import { sfx } from '../audio/sfx.js';
import { saveMeta } from '../core/settings.js';
import { showStreak } from '../ui/callouts.js';

const STEP = 1 / 120,
  SIZE = 1.3, // over life size, as the people are
  LEG = 4.5, // how far a stride reaches past the body it's part of
  KICK = 1.3, // and how much quicker than them it's sent off
  APART = 14, // no two of them closer than this
  WIDE = 9; // how far its corners are from the middle of it, at most
const held = (x, y) => solidPt(x, y) || isWall(Math.floor(x / TILE), Math.floor(y / TILE)); // (a counter holds a chair, though a round goes over it)
const both = (x, y, z) => [[x, y, z], [-x, y, z]]; // prettier-ignore
const CHAIR = {
  p: [...both(4.5, 4.3, 0), ...both(4.5, -5, 0), ...both(4.4, 4.4, 9.2), ...both(4.3, -4, 9.2), ...both(4.6, -6.2, 17.2), [0, -5.6, 14], [0, 4.6, 9.2]], // prettier-ignore
  mu: 0.5,
  stop: held,
};
const STOOL = {
  p: [...both(3.6, 3.6, 0), ...both(3.6, -3.6, 0), ...[0, 1, 2, 3, 4, 5].map(i => [Math.cos((i * Math.PI) / 3) * 4.6, Math.sin((i * Math.PI) / 3) * 4.6, 14])], // prettier-ignore
  mu: 0.45,
  stop: held,
};
// turned by a; t: tipped back by that much
const turn = (a, t = 0) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    C = Math.cos(t),
    S = Math.sin(t);
  return [c, -s * C, s * S, s, c * C, -c * S, 0, S, C];
};
export function setChairs(list) {
  GS.chairs = [];
  for (const { n, x, y, a, over } of list) {
    const d = hull(n, n === 'st_stool' ? STOOL : CHAIR, turn(a, over ? 1.2 : 0), [x, y, over ? 9 : 0.4], SIZE);
    if (over) {
      // (over already: let come to rest before anyone's there)
      for (let i = 0; i < 240; i++) step(d);
      place(d);
    }
    d.still = true;
    GS.chairs.push(d);
  }
}
// sent off at (vx, vy), and up: the corners of it above z, the rest dragged after them
function shove(d, vx, vy, vz = 0, z = 0) {
  d.P.forEach((p, i) => {
    if (p[2] < z) return;
    const q = d.Q[i];
    q[0] = p[0] - vx * STEP;
    q[1] = p[1] - vy * STEP;
    q[2] = p[2] - vz * STEP;
  });
  wake(d);
}
const wake = d => {
  d.still = false;
  d.slow = d.t = 0;
};
// one of the living or the dead against it: what of it is inside them is out of the way, going as fast as they are
function against(d, o, r, dt) {
  const vx = o.vx || 0,
    vy = o.vy || 0,
    going = Math.hypot(vx, vy) > 8;
  if (d.still && !going) return 0; // (one left leaning on you, and you standing there: at rest)
  let hit = 0,
    top = 0;
  for (const p of d.P) top = Math.max(top, p[2]);
  for (let i = 0; i < d.P.length; i++) {
    const p = d.P[i],
      dx = p[0] - o.x,
      dy = p[1] - o.y,
      l = Math.hypot(dx, dy) || 0.01;
    if (l >= r) continue;
    const ux = dx / l,
      uy = dy / l,
      out = Math.min(r - l, 60 * dt), // (eased out, not thrown, when one is set down on it)
      q = d.Q[i];
    p[0] += ux * out;
    p[1] += uy * out;
    q[0] += ux * out;
    q[1] += uy * out;
    // a shin or a hip takes it above its feet; lying, wherever it is
    if (p[2] < 6 && top > 12) continue;
    const go = (vx * ux + vy * uy) * KICK,
      had = ((p[0] - q[0]) * ux + (p[1] - q[1]) * uy) / STEP;
    if (go > had + 4) {
      q[0] -= ux * (go - had) * STEP;
      q[1] -= uy * (go - had) * STEP;
      hit = Math.max(hit, go - had);
    }
  }
  if (hit && going) wake(d);
  return hit;
}
// two of them don't stand in each other: shouldered apart, the one that was at rest set going
function apart(d, o) {
  const dx = o.x - d.x,
    dy = o.y - d.y,
    l = Math.hypot(dx, dy) || 0.01,
    pen = APART - l;
  if (pen < 0.5) return;
  const kx = ((dx / l) * pen) / 8,
    ky = ((dy / l) * pen) / 8;
  for (const [c, k] of [
    [d, -1],
    [o, 1],
  ])
    for (const p of c.P) {
      p[0] += kx * k;
      p[1] += ky * k;
    }
  if (o.still && pen > 2) wake(o);
}
// your kick (the shove: game/abilities.js), with one of them in front of you: it goes off your boot, end over end, and takes
// the legs from under whoever it reaches while it's still flying: a walker, a runner; not the big ones. Returns how many went
const KICKED = { sp: 330, up: 60, trips: 100, hurt: 12 };
export function kickChairs(x, y, a, reach, half) {
  let n = 0;
  for (const d of GS.chairs) {
    const dx = d.x - x,
      dy = d.y - y,
      l = Math.hypot(dx, dy);
    if (l > reach + WIDE || (l > 12 && Math.abs(angDiff(a, Math.atan2(dy, dx))) > half)) continue;
    if (solidPt(x + dx * 0.5, y + dy * 0.5)) continue;
    const go = a + angDiff(a, Math.atan2(dy, dx)) * 0.25; // (where you're aiming, more than where it stood)
    shove(d, Math.cos(go) * KICKED.sp * 0.75, Math.sin(go) * KICKED.sp * 0.75, KICKED.up);
    shove(d, Math.cos(go) * KICKED.sp, Math.sin(go) * KICKED.sp, KICKED.up * 1.6, 8);
    d.kicked = [];
    sfx.chairDown(d.x, d.y, 1);
    n++;
  }
  return n;
}
// one that was kicked, going past: whose legs it's in
function takesLegs(d, e) {
  if (!d.kicked || d.kicked.includes(e) || Math.hypot(d.x - e.x, d.y - e.y) > e.r + WIDE + 3) return;
  const vx = d.gx || 0,
    vy = d.gy || 0,
    v = Math.hypot(vx, vy);
  if (v < KICKED.trips || vx * (e.x - d.x) + vy * (e.y - d.y) < 0) return;
  d.kicked.push(e);
  const down = tripOver(e, Math.atan2(vy, vx));
  hurtEnemy(e, KICKED.hurt, false, vx, vy, 0.6);
  sfx.thump(d.x, d.y);
  for (let i = 0; i < d.P.length; i++) for (const c of [0, 1]) d.Q[i][c] = d.P[i][c] - (d.P[i][c] - d.Q[i][c]) * 0.55; // (it costs it half its way)
  if (!down) return;
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.chairs = (GS.RUN.metrics.chairs || 0) + 1;
  if (GS.meta.tips && GS.meta.tips.chair) return;
  (GS.meta.tips ??= {}).chair = 1;
  saveMeta();
  showStreak(
    'Off its feet',
    'Kick a chair at them and it takes their legs. One that is down is finished with a shove',
    true
  );
}
const near = (o, d) => Math.abs(o.x - d.x) < WIDE * SIZE + 30 && Math.abs(o.y - d.y) < WIDE * SIZE + 30;
// (the chair in hand, and how hard it has been hit: kept here rather than in functions made afresh for every chair twice
// a frame, whose quick code the browser threw away and worked out again several times a second)
let cur = null,
  curDt = 0,
  hit = 0;
const touch = (o, r) => {
  if (near(o, cur)) hit = Math.max(hit, against(cur, o, r + LEG, curDt));
};
const touchDead = e => {
  if (e.dead || e.fly || e.z > 8) return;
  if (cur.kicked && !cur.still) takesLegs(cur, e);
  touch(e, e.cr || e.r);
};
const thrown = { x: 0, y: 0, vx: 0, vy: 0 };
export function chairsTick(dt) {
  curDt = dt;
  for (const d of GS.chairs) {
    cur = d;
    hit = 0;
    if (GS.P && !GS.P.ride && !GS.P.dead) touch(GS.P, GS.P.r);
    for (const b of GS.buddies) touch(b, b.r || 12);
    query(d.x, d.y, WIDE + 40, touchDead);
    for (const e of GS.corpses)
      if (near(e, d) && !(e.z > 12) && Math.hypot(e.rvx || 0, e.rvy || 0) > 30) {
        thrown.x = e.x;
        thrown.y = e.y;
        thrown.vx = e.rvx;
        thrown.vy = e.rvy;
        touch(thrown, 9); // (thrown down among them)
      }
    if (hit > 25 && GS.time - (d.rang || -9) > 0.35) {
      d.rang = GS.time;
      sfx.chair(d.x, d.y, Math.min(1, hit / 130));
    }
    if (d.still) continue;
    for (const o of GS.chairs) if (o !== d && near(o, d)) apart(d, o);
    const x = d.x,
      y = d.y;
    d.acc = Math.min(d.acc + dt, 0.05);
    let fast = 0;
    while (d.acc >= STEP) {
      d.acc -= STEP;
      const [w, f] = step(d);
      fast = f;
      if (w > 45 && GS.time - (d.fell || -9) > 0.15) {
        d.fell = GS.time;
        sfx.chairDown(d.x, d.y, Math.min(1, w / 160));
        if (w > 90) dust(d.x, d.y, 2, 24, 0.6, 0.4);
      }
    }
    place(d);
    if (dt > 0) {
      d.gx = (d.x - x) / dt;
      d.gy = (d.y - y) / dt;
    }
    d.slow = fast < 6 ? (d.slow || 0) + dt : 0;
    d.t += dt;
    if (d.slow > 0.25 || d.t > 5) {
      d.still = true;
      d.kicked = null;
    }
  }
}
// a round, at one of them if that's what you aimed at: it goes through, and the chair goes over
export function chairShot(b) {
  if (b.ax === undefined) return;
  for (const d of GS.chairs) {
    if (b.chair === d || d2(b.x, b.y, d.x, d.y - 5) > 144 || d2(b.ax, b.ay, d.x, d.y - 5) > 484) continue;
    b.chair = d;
    const sp = Math.hypot(b.vx, b.vy) || 1,
      k = (b.heavy ? 260 : b.pellet ? 60 : 130) * GK;
    shove(d, (b.vx / sp) * k, (b.vy / sp) * k, k * rand(0.1, 0.4), 8);
    chips(d.x, d.y - 4, 3, d.n === 'st_stool' ? [0.5, 0.2, 0.17] : [0.75, 0.6, 0.4], 2, 130);
    sfx.chairDown(d.x, d.y, 0.8);
  }
}
export function chairsBlast(x, y, R0) {
  for (const d of GS.chairs) {
    const dx = d.x - x,
      dy = d.y - y,
      l = Math.hypot(dx, dy) || 1;
    if (l > R0 * 1.8) continue;
    const k = 420 * GK * (1 - l / (R0 * 1.8));
    shove(d, (dx / l) * k, (dy / l) * k, k * 0.8);
    shove(
      d,
      (dx / l) * k * 1.3,
      (dy / l) * k * 1.3,
      k * rand(0.7, 1.2),
      d.P.reduce((m, p) => Math.max(m, p[2]), 0) * 0.6
    ); // (its top more than its feet: it goes end over end)
  }
}
export function drawChair(d) {
  d.E.still = true;
  drawPick3D(d.E, d.n, d.R, d.o[0], d.o[1], d.o[2], d.s, d.s, 1, 99);
}
// (under a roof that's on, there's nobody to see it)
export function chairSeen(d) {
  if (d.home === undefined)
    d.home =
      houses.find(
        h => h.roof && d.x > h.x * TILE && d.x < (h.x + h.w) * TILE && d.y > h.y * TILE && d.y < (h.y + h.h) * TILE
      ) || null;
  return !d.home || d.home.fade < 0.97;
}

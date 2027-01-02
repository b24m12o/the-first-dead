/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How Roadkill comes on, on the run for the bridge (chase.js). The truck pulls out past a parked car, and sets off its
// alarm: lights going, in the dark off the road. Something heavy is running out there, and the car shakes with every step
// of it. It comes out of the dark head down and goes through the car: gets its antlers under it, throws it over its
// shoulder on to its roof, and the alarm dies. It pulls up behind you, goes up on its hind legs, comes down and bellows
// at you. So you've seen what an alarm does to it, which is what it's beaten by (rundown.js).
// The car has stood there since you got to the place, like the ones it's run down by: the same one all through
import { GS } from '../core/gs.js';
import { angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { MH, MW, TILE, cars, fires, lamps } from '../world/map.js';
import { blockPt, query } from '../world/nav.js';
import { chips, dent, dust, flashLight, ring, shake, sparks } from '../render/effects.js';
import { viewH, viewW } from '../render/sprites.js';
import { seatCar } from '../world/trample.js';
import { glass } from '../actors/stuck.js';
import { sfx } from '../audio/sfx.js';
import { hurtEnemy } from './combat.js';
import { CINE, cinePlay } from './cine.js';
import { startAlarm } from './noise.js';
import { bossArrive, bossName, roofed } from './boss-flow.js';

// run: how fast it comes, px/s; out: from how far beyond the car; far: from the car to where it pulls up; fly: how long
// the car's in the air, high: how high; aside, on: where that comes down, off its line and along it; reach: how far its
// antlers are ahead of its middle, and the side of the car; jar: how long the weight of it stops it for
const IN = { run: 285, out: 330, far: 118, fly: 0.8, high: 74, aside: 104, on: 20, cam: 1.25, reach: 84, jar: 0.08 };
// (along the road to where the truck is as it comes, in the order they're tried; how far off it pulls up; and from
// where round the truck it does, from straight behind)
const WHERE = { s: [215, 240, 190, 270, 300, 330, 165], d: [215, 190, 240, 170], a: [0.5, -0.5, 0.25, -0.25, 0.8, -0.8, 0, 1.1, -1.1, 1.4, -1.4] }; // prettier-ignore

const offMap = (x, y) => x < 4 * TILE || y < 4 * TILE || x > (MW - 4) * TILE || y > (MH - 4) * TILE;
const clear = (x, y, r) => !offMap(x, y) && ![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([u, v]) => blockPt(x + u, y + v)); // prettier-ignore
const run = (x0, y0, a, n, r) => {
  for (let k = 0; k <= n; k += 14) if (!clear(x0 + Math.cos(a) * k, y0 + Math.sin(a) * k, r)) return false;
  return true;
};
// room for a car there, lying any way round
const carRoom = (x, y) => run(x - 30, y, 0, 60, 20);
// where it could all happen, on the way the truck will take: at (x, y, a) along it, or null. slack: 0 with room to spare,
// 1 where there's none of that: a tighter way through, and it starts out nearer
function plan(path, at, slack = 0) {
  const body = 20 - slack * 5,
    out = IN.out - slack * 70;
  const offRoad = (x, y, r) => {
    for (let q = 0; q < Math.min(path.len, 700); q += 16) {
      const [px, py] = at(path, q);
      if (d2(px, py, x, y) < r * r) return false;
    }
    return true;
  };
  let best = null,
    bk = -9;
  for (const s of WHERE.s)
    for (const o of WHERE.a)
      for (const d of WHERE.d) {
        const [tx, ty, ta] = at(path, s),
          h = ta + Math.PI + o, // (from the truck, out to it)
          x = tx + Math.cos(h) * d,
          y = ty + Math.sin(h) * d;
        if (Math.abs(Math.sin(h) * d) > viewH * 0.62 || !clear(x, y, 24)) continue; // (it and the truck both in the picture)
        for (const t of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) {
          const a = h + t, // (from where it pulls up, out along the way it comes)
            // (across the screen is best, where there's the most of it to be seen; then soon, and close)
            k = Math.abs(Math.cos(a)) * 2 - Math.abs(t) * 0.3 - Math.abs(s - 215) / 150 - Math.abs(d - 205) / 200;
          if (k <= bk) continue;
          const cx = x + Math.cos(a) * IN.far,
            cy = y + Math.sin(a) * IN.far;
          if (!slack && (roofed(x, y + 46) || roofed(cx, cy + 46))) continue; // (behind a building's roof, as you see it)
          if (!carRoom(cx, cy) || !offRoad(cx, cy, 78 - slack * 8) || !run(x, y, a, IN.far + out, body)) continue;
          if (cars.some(c => d2(c.x, c.y, cx, cy) < 110 ** 2)) continue;
          if (fires.some(f => d2(f.x, f.y, cx, cy) < 60 ** 2) || lamps.some(l => d2(l.bx, l.by, cx, cy) < 50 ** 2)) continue; // prettier-ignore
          for (const sd of [1, -1]) {
            const [lx, ly] = lands(cx, cy, a, sd);
            if (!carRoom(lx, ly) || !offRoad(lx, ly, 72 - slack * 8) || d2(lx, ly, tx, ty) < 130 ** 2) continue;
            if (cars.some(c => d2(c.x, c.y, lx, ly) < 90 ** 2)) continue;
            bk = k;
            best = { s, x, y, a, sd, cx, cy, out };
            break;
          }
        }
      }
  return best || (slack ? null : plan(path, at, 1));
}
const lands = (cx, cy, a, sd) => [
  cx - Math.cos(a) * IN.on - Math.sin(a) * sd * IN.aside,
  cy - Math.sin(a) * IN.on + Math.cos(a) * sd * IN.aside,
];
// the place is laid out: the car's put there (add: rundown.js). at: along the road (path, s)
export function parkGate(path, at, add) {
  const g = plan(path, at);
  if (g) g.car = add({ x: g.cx, y: g.cy, a: g.a + Math.PI / 2 }, false);
  GS.gate = g;
}
// it's still there, whole: the truck has to have got this far along for it
export const gateAt = () => {
  const g = GS.gate;
  return g && !g.car.dead && !g.car.burnt && d2(g.car.x, g.car.y, g.cx, g.cy) < 14 ** 2 ? g.s : null;
};

// the scene. T: the truck; w: with no car there, the way it comes in on, or null; got(e): it's there
export function runIn(T, w, got) {
  const g = gateAt() === null ? null : GS.gate,
    c = g && g.car,
    a = g ? g.a : w.a + Math.PI, // (out along the way it comes)
    ux = -Math.cos(a),
    uy = -Math.sin(a),
    sx = g ? g.x : w.sx,
    sy = g ? g.y : w.sy,
    len = g ? IN.far + g.out : w.len,
    from = [sx - ux * len, sy - uy * len],
    tS = IN.cam, // (once the camera's there: set off before, it was on the screen as it panned)
    hitAt = len - IN.far - IN.reach, // (its antlers at the side of the car)
    tH = tS + hitAt / IN.run,
    brake = 1.3, // how long it takes to pull up
    left = len - hitAt,
    tP = tH + brake,
    tR = tP + 0.75, // down off its hind legs, and the bellow
    face = Math.atan2(T.y - sy, T.x - sx);
  let e = null,
    hit = false,
    down = false,
    last = null,
    roared = false;
  const C0 = c && { x: c.x, y: c.y, a: c.a },
    L = g && lands(g.cx, g.cy, g.a, g.sd),
    steps = [[0.2, () => c && startAlarm(c)]]; // (the truck going by sets it off)
  // its feet, off in the dark, nearer and nearer: and the car feels each of them
  for (let t = 0.25, k = 0; t < tH - 0.1; t += k < 4 ? 0.3 : 0.22, k++)
    steps.push([
      t,
      () => {
        const f = clamp(t / tH, 0, 1);
        sfx.thump(sx - ux * lerp(900, 200, f), sy - uy * lerp(900, 200, f));
        shake(0.03 + 0.14 * f * f);
        if (c) (c.jvx = (c.jvx || 0) + rand(-1, 1) * (20 + 60 * f)), (c.jva = (c.jva || 0) + rand(-0.25, 0.25) * f);
      },
    ]);
  const wreck = () => {
    if (hit || !c) return;
    hit = true;
    c.alarmUsed = true;
    const x = c.x - ux * 12,
      y = c.y - uy * 12;
    c.hasAlarm = false;
    c.alarm = 0;
    c.spent = true;
    c.lights = 0;
    c.crush = 1;
    c.flash = 0.12;
    c.jx = c.jy = c.ja = c.jvx = c.jvy = c.jva = 0;
    glass(x, y, ux, uy, 26);
    sparks(x, y, [1, 0.9, 0.6], 30, 420);
    chips(x, y, 16, [0.75, 0.85, 0.9], 3, 340);
    dust(x, y, 10, 90, 1.3, 1, [0.26, 0.25, 0.24]);
    flashLight(x, y, 620, [1.5, 1, 0.55], 0.28);
    sfx.crunch(x, y);
    sfx.boom(x, y, 0.8);
    sfx.shatter();
    shake(0.7);
  };
  const landed = quiet => {
    if (down || !c) return;
    down = true;
    c.x = L[0];
    c.y = L[1];
    c.a = C0.a + g.sd * 0.75;
    c.up = 0;
    c.roll = Math.PI;
    c.tx = Math.floor(c.x / TILE);
    c.ty = Math.floor(c.y / TILE);
    seatCar(c);
    c.hp = Math.min(c.hp, c.max * 0.5);
    c.fire = 1; // (its petrol's run out over the engine: it lights what's going on, and burns as long as you're there. It
    // went up, and where the road comes back by it that set off the alarm of the last car there is to shoot)
    c.spilt = true;
    c.burnK = 0.07;
    if (quiet) return;
    glass(c.x, c.y, ux, uy, 16);
    sparks(c.x, c.y, [1, 0.85, 0.5], 22, 300);
    dust(c.x, c.y, 16, 110, 1.6, 1.2, [0.26, 0.25, 0.24]);
    sfx.crunch(c.x, c.y);
    sfx.thump(c.x, c.y);
    sfx.signClang(c.x, c.y);
    shake(0.5);
  };
  const stand = () => {
    if (!e || e.dead) return;
    e.cine = { vx: 0, vy: 0, t: 0 };
    e.x = sx;
    e.y = sy;
    e.vx = e.vy = e.tvx = e.tvy = 0;
    e.face = e.a = face;
  };
  steps.push([
    tS,
    () => {
      e = bossArrive(...from, true, true);
      if (!e) return e;
      e.st = 'move';
      e.stT = e.busyT = 0;
      e.cine = { vx: ux * IN.run, vy: uy * IN.run, t: 9 };
      e.rev = 0.25; // (out of the dark)
      e.revT = (tH - tS) * 1.1;
      got(e);
      return e;
    },
  ]);
  steps.push([tH, wreck]);
  // where it is, and what its body does, from the clock (however the scene is joined: seen before, it starts late)
  const onTick = t => {
    if (e && !e.dead) {
      const v = e.cine || (e.cine = { t: 9 }),
        q = clamp((t - tH - (c ? IN.jar : 0)) / (brake - IN.jar), 0, 1),
        p = t < tH ? (t - tS) * IN.run : hitAt + left * (1 - (1 - q) ** 2); // (from a flat run to a stop, leaning on its heels)
      if (t < tP) {
        e.x = from[0] + ux * p;
        e.y = from[1] + uy * p;
        const sp = t < tH ? IN.run : (2 * left * (1 - q)) / brake;
        v.t = 9;
        v.vx = ux * sp;
        v.vy = uy * sp;
        e.vx = e.tvx = v.vx;
        e.vy = e.tvy = v.vy;
        e.st = t < tH && t > tH - 0.45 ? 'charge' : 'move'; // (head down for it)
        if (t >= tH && t < tH + 0.5 && c) e.heaveT = tH - t;
        else e.heaveT = null;
        // (the dead in its way go under it)
        query(e.x + ux * 24, e.y + uy * 24, 40, z => {
          if (z !== e && !z.dead && z.dying === undefined && !z.big && !z.cling) hurtEnemy(z, 999, false, ux, uy, 3.2, 'truck'); // prettier-ignore
        });
        if (q > 0.35 && Math.random() < 0.7) dust(e.x + ux * 20, e.y + uy * 20, 2, 70, 1.3, 0.9); // (its hooves dug in)
        if (q > 0.55) {
          const k = (q - 0.55) / 0.45,
            f = Math.atan2(uy, ux) + angDiff(Math.atan2(uy, ux), face) * k * k * (3 - 2 * k); // (round to you as it pulls up)
          v.vx = Math.cos(f) * 1e-3;
          v.vy = Math.sin(f) * 1e-3;
        }
      } else {
        stand();
        e.heaveT = null;
        e.st = t < tR ? 'act' : 'roar'; // up on its hind legs, and down
        e.act = 'stomp';
        e.stT = t < tR ? tR - t : 1;
        if (t >= tR && !roared) {
          roared = true;
          sfx.roar(e.x, e.y, 'roadkill');
          sfx.thump(e.x, e.y);
          shake(0.6);
          const x = e.x + Math.cos(face) * 26,
            y = e.y + Math.sin(face) * 26;
          dust(x, y, 14, 120, 1.5, 1.1, [0.26, 0.25, 0.24]);
          ring(x, y, 8, 80, 0.45, [0.55, 0.5, 0.45], 0.5);
          dent(x, y, 3, 0.9, 40);
        }
      }
    }
    if (c && hit && !down) {
      const q = (t - tH) / IN.fly;
      if (q >= 1) return landed();
      // off its antlers: up, over its long side and down on its roof, the way it throws its head
      const s = 1 - (1 - q) ** 1.9; // (flung clear of it at once)
      c.x = lerp(C0.x, L[0], s);
      c.y = lerp(C0.y, L[1], s);
      c.a = C0.a + g.sd * 0.75 * q;
      c.up = IN.high * 4 * q * (1 - q);
      c.roll = Math.PI * Math.min(1, q * 1.08);
      if (last === null || t - last > 0.05) {
        last = t;
        glass(c.x, c.y, ux * 0.4, uy * 0.4, 1);
      }
    }
  };
  // the eye: on the car till it comes, ahead of it as it goes through, then on it and the truck together
  const A = g ? [g.cx - ux * 40, g.cy - uy * 40] : [sx - ux * 90, sy - uy * 90],
    M = [lerp(g ? g.cx : sx, sx, 0.75), lerp(g ? g.cy : sy, sy, 0.75)],
    // (all of it in the picture, its antlers too, whatever that leaves of the truck)
    Z = [
      clamp(lerp(sx, T.x, 0.42), sx - viewW / 2 + 80, sx + viewW / 2 - 80),
      clamp(lerp(sy, T.y, 0.42), sy - viewH / 2 + 62, sy + viewH / 2 - 104),
    ],
    to = (t, t0, d) => {
      const k = clamp((t - t0) / d, 0, 1);
      return k * k * (3 - 2 * k);
    };
  cinePlay({
    x: A[0],
    y: A[1],
    steps,
    onTick: t => {
      onTick(t);
      const s = to(t, tH - 0.35, 0.6),
        z = to(t, tH + 0.7, 0.9);
      CINE.ex = lerp(lerp(A[0], M[0], s), Z[0], z);
      CINE.ey = lerp(lerp(A[1], M[1], s), Z[1], z);
    },
    reveal: tH - 0.35,
    end: tR + 1.75,
    key: 'ride',
    name: bossName(),
    sub: 'It heard the engine · keep it off the truck',
    onEnd: () => {
      wreck();
      landed(CINE.t < tH); // (skipped: it's done, the car's on its roof)
      if (!e || e.dead) return;
      stand();
      e.cine = null;
      e.heaveT = null;
      e.st = 'move';
      e.stT = e.busyT = 0;
    },
  });
  return true;
}

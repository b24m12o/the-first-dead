/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How a climber gets over a building: up the wall hand over hand, over the edge of the roof, across it on all fours,
// and a leap down the other side. Low things (a fence, a crate, a car) it goes over in one bound. It slid through
// houses before, flat, in under a second, and you couldn't tell what it was doing. On the wall and on the roof it can
// be shot, and comes off; at the edge above you it stops for a beat before it jumps: that's your moment.
// specials.js runs climbTick; fig3d.js poses it by e.clLean, e.clHip and climbHold
import { GK, strideLen } from '../core/scale.js';
import { clamp, lerp } from '../core/util.js';
import { MH, MW, TILE, grid, ttype } from '../world/map.js';
import { SQUARE, collide } from '../world/nav.js';
import { roofOver } from '../world/roofs.js';
import { MAS } from '../render/masonry.js';
import { roofZ } from '../render/houses.js';
import { chips, dust } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';

export const CLIMB = {
  low: 30, // anything no higher than this it clears in one bound
  up: 118, // up a wall, units a second (a wall is 62 high)
  lip: 0.3, // over the edge, seconds
  top: 0.85, // its pace across a roof, of its run
  eye: 0.32, // the beat at the edge above you, before it leaps
  near: 190, // that close to you it takes it
  land: 0.2, // down on all fours, before it runs on
  g: 780,
  step: 25, // a hold to the next, up the wall
  in: 3, // its hands on the wall, and over the edge by this much
};
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const STAND = 9; // how far off the wall it hangs
// how high what's at (x, y) stands, off the street: 0 where it's open, null for what can't be climbed (the river, a tree)
export function topAt(x, y) {
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) return null;
  const o = roofOver(x, y);
  if (o) return roofZ(o, x, y);
  const i = ty * MW + tx;
  if (!grid[i]) return 0;
  const t = ttype[i];
  if (t === 3 || t === 11) return null;
  if (t === 1 || t === 5) return MAS.h.has(i) ? MAS.h.get(i) / 0.45 : 50;
  if (t === 9 || t === 6 || SQUARE(t)) return 21;
  return 24;
}
const stageTo = (e, m) => {
  e.cl = Object.assign(e.cl || {}, { m, t: 0 });
};
const down = e => {
  e.cl = null;
  e.fly = e.hid = false;
  e.z = 0;
};
// off its feet or its holds, into the air
function leap(e, vx, vy, vz) {
  stageTo(e, 'air');
  e.cl.vx = vx;
  e.cl.vy = vy;
  e.vz = vz;
}
// the nearest side of a roof with open ground beyond it, and the way there (you're inside under it: it comes down by the door)
function edgeOf(o, x, y, south) {
  const L = [
    [(o.x + o.w) * TILE - x, 1, 0],
    [x - o.x * TILE, -1, 0],
    [(o.y + o.h) * TILE - y, 0, 1],
    [y - o.y * TILE + (south ? 400 : 0), 0, -1],
  ].sort((a, b) => a[0] - b[0]);
  return L.find(([d, i, j]) => topAt(x + i * (d + 22), y + j * (d + 22)) === 0) || L[0];
}
// true while it's going over something (it has moved itself this frame). want: nothing but a building between you
export function climbTick(e, dt, p, k, want) {
  const c = e.cl,
    dx = p.x - e.x,
    dy = p.y - e.y,
    d = Math.hypot(dx, dy) || 1;
  let lean = 1.15,
    hip = 0.58;
  if (!c) {
    if (!want) return false;
    const x = e.x + (dx / d) * 20,
      y = e.y + (dy / d) * 20,
      h = topAt(x, y),
      o = roofOver(x, y);
    if (!h || roofOver(e.x, e.y) || (o && o === roofOver(p.x, p.y))) return false; // (you're in there: it looks for the door, as they all do)
    e.a = Math.atan2(dy, dx);
    e.fly = true;
    if (h <= CLIMB.low) {
      leap(e, (dx / d) * e.sp * k * 0.9, (dy / d) * e.sp * k * 0.9, Math.sqrt(2 * CLIMB.g * (h + 5)));
      e.cl.hop = true;
      return true;
    }
    // square to the wall: into the side of the tile it's nearest
    const tx = Math.floor(x / TILE) * TILE,
      ty = Math.floor(y / TILE) * TILE,
      sx = Math.max(tx - e.x, e.x - tx - TILE),
      sy = Math.max(ty - e.y, e.y - ty - TILE),
      onX = sx > sy,
      nx = onX ? Math.sign(dx) || 1 : 0,
      ny = onX ? 0 : Math.sign(dy) || 1;
    const fx = onX ? (nx > 0 ? tx : tx + TILE) : e.x,
      fy = onX ? e.y : ny > 0 ? ty : ty + TILE;
    stageTo(e, 'up');
    Object.assign(e.cl, { nx, ny, fx, fy, h: topAt(fx + nx * 4, fy + ny * 4) || h, hop: false });
    sfx.scrabble(e.x, e.y);
    e.vx = e.vy = 0;
    return true;
  }
  c.t += dt;
  let run = 0;
  if (c.m === 'up') {
    // a good shove takes it off the wall
    if (Math.hypot(e.kx || 0, e.ky || 0) > 420 * GK) {
      leap(e, -c.nx * 45, -c.ny * 45, 30);
      return true;
    }
    lean = 0.16;
    hip = 0.86;
    e.a = Math.atan2(c.ny, c.nx);
    e.x = ease(e.x, c.fx - c.nx * STAND, 14, dt);
    e.y = ease(e.y, c.fy - c.ny * STAND, 14, dt);
    // (in pulls, hand over hand)
    const f = (e.z / (CLIMB.step / 2)) % 1;
    e.z += CLIMB.up * k * (0.62 + 0.76 * Math.sin(Math.min(1, f) * Math.PI)) * dt;
    if (e.z > c.h - 19) {
      c.z0 = e.z;
      stageTo(e, 'lip');
    }
  } else if (c.m === 'lip') {
    const u = clamp(c.t / CLIMB.lip, 0, 1),
      q = u * u * (3 - 2 * u);
    lean = lerp(0.3, 1.15, q);
    hip = lerp(0.86, 0.5, q);
    const to = STAND - (STAND + 13) * q;
    e.x = c.nx ? c.fx - c.nx * to : e.x;
    e.y = c.ny ? c.fy - c.ny * to : e.y;
    e.z = lerp(c.z0, topAt(e.x, e.y) || c.h, Math.sin((u * Math.PI) / 2));
    if (u >= 1) stageTo(e, 'top');
  } else if (c.m === 'top') {
    const o = roofOver(e.x, e.y),
      mine = o && o === roofOver(p.x, p.y);
    let ux = dx / d,
      uy = dy / d;
    if (mine) {
      if (!c.way) c.way = edgeOf(o, e.x, e.y);
      [, ux, uy] = c.way;
    } else c.way = null;
    const h = topAt(e.x + ux * 12, e.y + uy * 12);
    if (h === null || h < e.z - 16) {
      // the edge. You're near, below: it gathers itself, and you see it
      const near = !mine && d < CLIMB.near;
      c.eye = (c.eye || 0) + dt;
      if (near && c.eye === dt) sfx.growl(e.x, e.y);
      hip = 0.42;
      lean = 1.0;
      e.a = Math.atan2(uy, ux);
      if (c.eye >= (near ? CLIMB.eye : 0.08)) {
        // (at you, but no further than you: it lands on its hands, an arm's length off)
        const fall = Math.sqrt((2 * e.z) / CLIMB.g) + 0.2,
          v = clamp(near ? (d - 14) / fall : e.sp * 0.8, 70, 230);
        c.eye = 0;
        leap(e, ux * v, uy * v, 78);
      }
    } else {
      c.eye = 0;
      run = e.sp * k * CLIMB.top;
      e.a = Math.atan2(uy, ux);
      e.x += ux * run * dt;
      e.y += uy * run * dt;
      e.z = ease(e.z, topAt(e.x, e.y) || e.z, 22, dt);
    }
  } else if (c.m === 'air') {
    e.vz -= CLIMB.g * dt;
    const x = e.x + c.vx * dt,
      y = e.y + c.vy * dt,
      h = topAt(x, y);
    // (something taller in its way stops it there; what's below its feet it passes over, or comes down on)
    if (h !== null && h <= e.z + 7) {
      e.x = x;
      e.y = y;
    }
    e.z += e.vz * dt;
    lean = c.hop ? 0.9 : e.vz > 0 ? 0.75 : 0.95;
    hip = e.vz > 0 ? 0.8 : 0.7;
    const under = topAt(e.x, e.y) || 0;
    if (e.vz < 0 && e.z <= under) {
      const v = -e.vz;
      e.z = under;
      e.vz = 0;
      if (under > 0) stageTo(e, 'top');
      else {
        stageTo(e, 'land');
        c.v = v;
        e.hid = false;
        dust(e.x, e.y, v > 250 ? 6 : 3, 55, 0.9, 0.6);
        if (v > 250) {
          chips(e.x, e.y, 4, [0.4, 0.38, 0.35], 2, 110);
          sfx.thump(e.x, e.y);
        }
      }
    }
  } else if (c.m === 'land') {
    hip = 0.3;
    lean = 1.2;
    e.vx = e.vy = 0;
    collide(e);
    if (c.t >= (c.v > 250 ? CLIMB.land : 0.07)) {
      down(e);
      return false;
    }
  }
  e.vx = c.m === 'air' ? c.vx : Math.cos(e.a) * run;
  e.vy = c.m === 'air' ? c.vy : Math.sin(e.a) * run;
  e.stride = (e.stride || 0) + (run * dt) / strideLen(e);
  // behind the building, low on its far wall, you don't see it: its head comes up over the edge of the roof
  e.hid = (c.m === 'up' || c.m === 'lip') && c.ny > 0 && e.z < c.h - 26;
  e.clLean = ease(e.clLean ?? 1.15, lean, c.m === 'lip' ? 30 : 15, dt);
  e.clHip = ease(e.clHip ?? 0.58, hip, c.m === 'land' ? 26 : 15, dt);
  return true;
}
// where a hand (or a foot) of it is: on its holds up the wall, each in turn; sd 1 its right, -1 its left; or null, when
// it's on its own pose (the street, a roof, the air)
export function climbHold(e, sd, foot, s1) {
  const c = e.cl;
  if (!c || (c.m !== 'up' && c.m !== 'lip')) return null;
  const S = CLIMB.step,
    off = sd > 0 === !foot ? 0 : 0.5, // (a hand and the other foot together)
    p = e.z / S + off,
    n = Math.floor(p),
    f = clamp((p - n - 0.45) / 0.55, 0, 1),
    s = f * f * (3 - 2 * f),
    rx = -c.ny,
    ry = c.nx,
    side = sd * (foot ? 5.5 : 8.5) * s1,
    top = c.h + 1.5;
  let z = (n - off + s) * S + (foot ? 5 : 30 * s1);
  let ins = -1 - Math.sin(f * Math.PI) * 5; // (off the wall on its way to the next)
  if (!foot && z >= top - 4) {
    z = top;
    ins = CLIMB.in + 2;
  }
  if (c.m === 'lip' && foot) {
    // one knee up over the edge, and then the other
    const u = clamp((c.t / CLIMB.lip - (sd > 0 ? 0.1 : 0.45)) / 0.5, 0, 1);
    z = lerp(Math.min(z, top - 12), top, Math.sin((u * Math.PI) / 2));
    ins = lerp(ins, 6, u);
  }
  return [c.fx + c.nx * ins + (c.nx ? 0 : rx * side), c.fy + c.ny * ins + (c.ny ? 0 : ry * side), z];
}
// shot up there: it comes off, down the side nearest you can see
export function climbFall(e) {
  if (!e.fly || !(e.z > 6)) return;
  const o = roofOver(e.x, e.y),
    c = e.cl;
  e.hid = false;
  e.vz = 60;
  if (o) {
    const [d, i, j] = edgeOf(o, e.x, e.y, true);
    e.offRoof = [i, j, Math.max(90, Math.min(210, d * 1.7))];
  } else if (c && c.nx !== undefined && c.m === 'up') e.offRoof = [-c.nx, -c.ny, 55];
  else e.fly = false;
  e.cl = null;
}
// a body on its way off a roof: along it, over the edge, and down (physics.js corpsePhys). Its height, or null once it's off
export function fallTick(e, dt) {
  const [i, j, v] = e.offRoof,
    h = topAt(e.x, e.y) || 0;
  e.x += i * v * dt;
  e.y += j * v * dt;
  e.vz -= CLIMB.g * dt;
  e.z += e.vz * dt;
  e.rvx = i * v;
  e.rvy = j * v;
  if (h > 0 && e.z < h) {
    e.z = h;
    e.vz = Math.max(0, e.vz);
  }
  if (e.z > 2 || h > 0) return true;
  e.z = 0;
  e.fly = false;
  e.offRoof = null;
  const s = -e.vz;
  e.vz = 0;
  dust(e.x, e.y, 5, 50, 1, 0.7);
  if (s > 150) sfx.thump(e.x, e.y);
  e.rvx *= 0.4;
  e.rvy *= 0.4;
  return true;
}

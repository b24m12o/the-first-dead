/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What a roof does to a throw. Anything lobbed (a grenade from the launcher, dynamite, a flare, a flashbang, a mine,
// a noise maker, a molotov, a pipe bomb) arcs over cars, fences and the broken walls of a ruin, and clean over a
// house it only passes. It does not go through a roof: thrown from inside a roofed building, or into one, it has to
// leave or enter by a doorway or a gap in the wall, or it hits the wall and drops there.
import { MH, MW, TILE, houses, ttype } from './map.js';
import { TAU, clamp, rand } from '../core/util.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { R } from '../render/atlas.js';
import { chips, decal, dust, part } from '../render/effects.js';
import { letGo } from './dropped.js';
import { sfx } from '../audio/sfx.js';

// a wall proper (its own and a room's partitions): a crate or a table inside is thrown over like anything else
const wall = (i, j) => {
  if (i < 0 || j < 0 || i >= MW || j >= MH) return true;
  const t = ttype[j * MW + i];
  return t === 1 || t === 5;
};
const inside = (o, x, y) => x > o.x * TILE && x < (o.x + o.w) * TILE && y > o.y * TILE && y < (o.y + o.h) * TILE;
// from (x0, y0) to (tx, ty): null when the throw gets there, or [x, y], where it comes down against the wall instead
export function roofStop(x0, y0, tx, ty) {
  const dx = tx - x0,
    dy = ty - y0,
    L = Math.hypot(dx, dy);
  if (L < 1) return null;
  const ux = dx / L,
    uy = dy / L;
  let best = null;
  for (const o of houses) {
    if (!o.roof || o.open) continue;
    if (!inside(o, x0, y0) && !inside(o, tx, ty)) continue; // over it, start to finish
    for (let d = 6; d < L; d += 6) {
      const x = x0 + ux * d,
        y = y0 + uy * d;
      if (!inside(o, x, y)) continue;
      const i = Math.floor(x / TILE),
        j = Math.floor(y / TILE);
      if (wall(i, j) && i >= o.x && j >= o.y && i < o.x + o.w && j < o.y + o.h) {
        if (!best || d < best) best = d;
        break;
      }
    }
  }
  if (best === null) return null;
  const d = Math.max(0, best - 20); // it drops at the foot of the wall, on the thrower's side
  return [x0 + ux * d, y0 + uy * d];
}

// ---- a boss that leaps goes through a roof, it doesn't pass it by: down through it onto you in a shop, or up out of it
// the roof over (x, y), if there is one
export const roofOver = (x, y) => houses.find(o => o.roof && !o.open && inside(o, x, y)) || null;
// a house you're looking into, its roof gone thin: no rain falls in it, no ash
export const seenInto = o => o.roof && !o.open && o.fade < 0.7;
export const underSeen = (x, y) => houses.some(o => seenInto(o) && inside(o, x, y));
// it's up there, or about to be: the ceiling creaks and sheds plaster where it will give
export function roofShed(x, y, dt) {
  if (Math.random() < dt * 26) {
    const a = rand(0, TAU),
      d = Math.sqrt(Math.random()) * 85 * GK,
      px = x + Math.cos(a) * d,
      py = y + Math.sin(a) * d;
    part({
      k: 4,
      x: px,
      y: py,
      z: 70,
      vz: 0,
      vx: rand(-12, 12),
      vy: rand(-12, 12),
      life: rand(0.8, 1.4),
      max: 1.4,
      size: rand(0.4, 1),
      rot: rand(0, TAU),
      vr: rand(-6, 6),
      drag: 1,
      c: PLASTER,
    });
    if (Math.random() < 0.4) dust(px, py, 1, 14, 0.8, 1.1, PLASTER);
  }
  if (Math.random() < dt * 3.5) sfx.joist(x, y);
}
// how much of what's at x, y on the ground can be seen from above: nothing under a roof, but by its holes, and all of it
// once the roof has faded off whoever is in there (a fire on a shop's floor burned on top of its roof)
export function fromAbove(x, y) {
  const o = roofOver(x, y);
  if (!o || !o.fade || o.burning) return 1;
  return o.holes && o.holes.some(h => Math.hypot(h.x - x, h.y - y) < 40) ? 1 : 1 - Math.min(1, o.fade);
}
const PLASTER = [0.62, 0.59, 0.54],
  GAPE = 62; // half as wide as the hole it leaves
// and through: a hole in it for the rest of the night, its beams and boards down on the floor. Down: it came in by it
export function roofBreak(x, y, down) {
  const o = roofOver(x, y);
  if (!o) return false;
  o.holes = o.holes || [];
  // (up out of the one it came in by, or near it: only what's left hanging comes down)
  const again = o.holes.some(h => Math.hypot(h.x - x, h.y - y) < GAPE);
  if (!again && o.holes.length < 6)
    o.holes.push({
      x: clamp(x, o.x * TILE + GAPE, (o.x + o.w) * TILE - GAPE),
      y: clamp(y, o.y * TILE + GAPE * 0.8, (o.y + o.h) * TILE - GAPE * 0.8),
      r: rand(-0.3, 0.3),
      s: rand(0.92, 1.1),
    });
  const k = again ? 0.35 : 1;
  sfx.roofBreak(x, y, k);
  for (let i = Math.round(15 * k); i--; ) {
    const a = rand(0, TAU),
      d = rand(25, 150) * GK;
    dust(x + Math.cos(a) * d, y + Math.sin(a) * d, 1, 60, 1.7, 2.2, PLASTER);
  }
  chips(x, y, Math.round(26 * k), PLASTER, 4, 420);
  chips(x, y, Math.round(14 * k), [0.42, 0.32, 0.22], 3, 380);
  // the roof itself, down round it: joists and lumps of boarding, thrown out from where it came through
  for (let i = Math.round(15 * k); i--; ) {
    const a = i * 2.4 + rand(-0.4, 0.4),
      c = Math.cos(a),
      s = Math.sin(a),
      out = rand(8, 80),
      t = rand(0, TAU);
    letGo(
      i % 5 < 3 ? 'st_joist' : 'st_roofbit',
      [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1],
      [x + c * rand(6, 46), y + s * rand(6, 46), rand(48, 62)],
      rand(0.8, 1.05),
      [c * out, s * out, down ? rand(-70, 10) : rand(30, 110)],
      [rand(-4, 4), rand(-4, 4), rand(-3, 3)]
    );
  }
  // what's under it: the floor white with plaster
  if (!again) decal(R.cloud, x, y, 1.2, [0.62, 0.6, 0.55, 0.6], [0, 0, 0], 400);
  GS.roofBroke = GS.time;
  return true;
}

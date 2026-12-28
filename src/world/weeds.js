/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Tall dry weeds (tools/mesh/weeds.mjs): grown up along fences and at the feet of walls, and in stands out on the lots
// where nobody has cut anything for months. They stand knee to waist high, move in the wind, part for whoever goes
// through them and close again behind, lie flat under a body, and burn. They're kept with the rest of the grass
// (map.js grassCells, with tall: true), so whatever burns, singes or blows that away does it to them
import { GS } from '../core/gs.js';
import { TAU, clamp, d2, rand, randi } from '../core/util.js';
import { MH, MW, ROAD, TILE, grassCells, houses, ttype } from './map.js';
import { query } from './nav.js';
import { shockLean, shocking } from './shock.js';
import { drawStreet3D, pick3dOn } from '../render/fig3d.js';

const MOST_WEEDS = 1300,
  // how near its middle someone has to be to push it over, px; how far over it goes, of a quarter turn
  WEED_R = 15,
  LEANS = 0.62;
const anyBeside = (tx, ty, f) => f(tx - 1, ty) || f(tx + 1, ty) || f(tx, ty - 1) || f(tx, ty + 1);
const kindAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= MW || ty >= MH ? 0 : ttype[ty * MW + tx]);
const earth = (tx, ty) =>
  tx > 0 &&
  ty > 0 &&
  tx < MW - 1 &&
  ty < MH - 1 &&
  !kindAt(tx, ty) &&
  !ROAD[ty * MW + tx] &&
  !houses.some(o => tx >= o.x && tx < o.x + o.w && ty >= o.y && ty < o.y + o.h);
// once a place is laid out (map.js, after its grass)
export function growWeeds() {
  if (!pick3dOn('st_weed0')) return;
  let n = 0;
  const put = (x, y, s, foot) => {
    const tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE);
    if (n >= MOST_WEEDS || !(earth(tx, ty) || (foot && kindAt(tx, ty) === 9))) return;
    n++;
    grassCells[ty * MW + tx].push({
      tall: true,
      x,
      y,
      v: randi(0, 3),
      s,
      a: rand(0, TAU),
      ph: rand(0, TAU),
      E: { still: true },
      lx: 0, // which way it's pushed over, and how far
      ly: 0,
      bend: 0,
    });
  };
  for (let ty = 1; ty < MH - 1; ty++)
    for (let tx = 1; tx < MW - 1; tx++) {
      if (!earth(tx, ty)) continue;
      const X = (tx + 0.5) * TILE,
        Y = (ty + 0.5) * TILE,
        // (they come up in runs, with bare lengths between)
        run = Math.sin(tx * 0.71 + Math.sin(ty * 0.37) * 2) + Math.sin(ty * 0.83 + Math.sin(tx * 0.29) * 2.3),
        fence = anyBeside(tx, ty, (x, y) => kindAt(x, y) === 9),
        wall = anyBeside(tx, ty, (x, y) => kindAt(x, y) === 1 || kindAt(x, y) === 5);
      if ((fence && run > -0.5) || (wall && run > 0.45)) {
        // hard up against it, where a mower never reached
        for (let k = fence ? randi(2, 4) : randi(1, 3); k > 0; k--) {
          let x = X + rand(-20, 20),
            y = Y + rand(-20, 20);
          const at = fence ? q => q === 9 : q => q === 1 || q === 5,
            e = fence ? rand(14, 32) : rand(10, 19); // (right in under a fence)
          if (at(kindAt(tx - 1, ty))) x = X - e;
          else if (at(kindAt(tx + 1, ty))) x = X + e;
          if (at(kindAt(tx, ty - 1))) y = Y - e + 4;
          else if (at(kindAt(tx, ty + 1))) y = Y + e - 4;
          put(x, y, rand(0.7, 1.08), fence);
        }
      } else if (run > 1.45)
        for (let k = randi(1, 3); k > 0; k--) put(X + rand(-19, 19), Y + rand(-19, 19), rand(0.62, 1));
    }
}
// those in view: pushed about by whoever is among them
export function drawWeeds(push, x0, x1, y0, y1) {
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++)
      // (half a row at a time, not each at its own depth, so that a stand of them goes in one draw. People among them
      // are sorted by the depth buffer; what's painted, a fence or a grave, stands between one half row and the next)
      for (const g of grassCells[ty * MW + tx])
        if (g.tall) push(g.y > (ty + 0.5) * TILE ? (ty + 1) * TILE - 0.4 : (ty + 0.5) * TILE - 2.5, drawWeed, g);
}
function stir(g) {
  const dt = clamp(GS.time - (g.at ?? GS.time), 0, 0.1);
  g.at = GS.time;
  let x = 0,
    y = 0;
  const by = o => {
    const d = d2(o.x, o.y, g.x, g.y),
      r = WEED_R + (o.r || 10) * 0.5;
    if (o.dead || d > r * r || o.z > 14) return;
    const l = Math.sqrt(d) || 1,
      k = (1 - l / r) ** 0.6;
    // (away from them, and along with them as they go)
    x += ((g.x - o.x) / l) * k + clamp((o.vx || 0) / 160, -0.5, 0.5) * k;
    y += ((g.y - o.y) / l) * k + clamp((o.vy || 0) / 160, -0.5, 0.5) * k;
  };
  if (GS.P) by(GS.P);
  query(g.x, g.y, WEED_R + 12, by);
  const l = Math.hypot(x, y);
  if (l > 1) (x /= l), (y /= l);
  // over at once, up again slowly
  const q = 1 - Math.exp(-dt * (l > g.bend ? 14 : 2.6));
  if (!g.flat) (g.lx += (x - g.lx) * q), (g.ly += (y - g.ly) * q);
  else (g.lx += (Math.cos(g.flat.a) * 1.42 - g.lx) * dt * 7), (g.ly += (Math.sin(g.flat.a) * 1.42 - g.ly) * dt * 7);
  g.bend = Math.hypot(g.lx, g.ly);
  // burning, it goes black and falls in on itself
  if (g.burn > 0 || g.burnt) g.gone = Math.min(1, (g.gone || 0) + dt / (g.burn > 0 ? 2.4 : 0.8));
}
export function drawWeed(g) {
  if (GS.SHMODE > 1) return;
  if (!GS.SHMODE) stir(g);
  const w = Math.sin(GS.time * 1.7 + g.x * 0.012 + g.y * 0.008) * 0.07 + Math.sin(GS.time * 3.1 + g.ph) * 0.025,
    b = shocking() ? shockLean(g.x, g.y) * 0.8 : 0,
    x = g.lx * LEANS + (w + b) * (1 - g.bend * 0.6),
    y = g.ly * LEANS + w * 0.3,
    o = g.gone || 0;
  g.E.dark = o * 0.86;
  drawStreet3D(
    'weed' + g.v,
    g.x,
    g.y,
    g.a,
    g.s,
    Math.min(0.92, Math.hypot(x, y)),
    Math.atan2(y, x),
    0,
    0,
    0,
    g.E,
    g.s * (1 - o * 0.62)
  );
}

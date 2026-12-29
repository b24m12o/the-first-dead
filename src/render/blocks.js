/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { clamp } from '../core/util.js';
import { GS } from '../core/gs.js';
import { lineQ, quad, setH, slabShadow } from './sprites.js';
import { R } from './atlas.js';
import { GROUND } from './ground.js';
import { windowFire } from './flames.js';
import { GARAGE, MH, MW, TILE, cars, houses, ttype } from '../world/map.js';
import { drawEdge, isBarrier } from '../world/edge.js';
import { MAS, drawWall, ruinWall, wallShadow } from './masonry.js';
import { canLight, groups, kindOf, roofedAt } from './houses.js';
import { drawBell, drawCrowd } from '../game/moments.js';
import { WBURN, WHOLES } from '../world/wear.js';
import { WB_SIZES } from './bake.js';
import { drawStreet3D } from './fig3d.js';
/* =====================================================================
   2.5D: extruded blocks, stacked props, cars, roofs, decor
   ===================================================================== */
const BH = { brick: 28, conc: 30, barr: 16, stone: 30, bord: 34, fence: 24, int: 26 },
  FACEH = { brick: 28, conc: 30, barr: 16, stone: 30, bord: 32, int: 30 };
export const WSTN = ['brick', 'conc', 'barr', 'stone', 'bord', 'fence', 'int'];
export let WST, WHT, WVAR;
export let hsh;
export let isBlock;
// where a window's pane sits on a wall's face, down from the middle of the face (the broken pane is laid there)
const WINDY = { brick: 0, conc: 0 };
const houseAt = (tx, ty) => houses.find(h => tx >= h.x && tx < h.x + h.w && ty >= h.y && ty < h.y + h.h) || {};
export let windows,
  WINAT = new Map(); // a window by its wall tile
function hexTint(h) {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 208, ((n >> 8) & 255) / 208, (n & 255) / 208];
}
const innerEdge = (tx, ty) => Math.min(tx, ty, MW - 1 - tx, MH - 1 - ty) === 1;
function wallStyleOf(tx, ty) {
  const t = ttype[ty * MW + tx];
  // the edge of the place: a line of concrete barriers, and past it the dark (with the ground's own surfaces on:
  // ground.js); a wall two tiles thick without them
  if (t === 1) return GROUND.on && innerEdge(tx, ty) ? 'barr' : 'bord';
  if (t === 9) return 'fence';

  const D = GS.RUN.district || 'town',
    hz = houses.find(o => tx >= o.x && tx < o.x + o.w && ty >= o.y && ty < o.y + o.h);
  if (D === 'cemetery') return hz && hz.style === 'store' ? 'conc' : 'stone'; // the hospital is concrete; the crypts and chapel stone
  if (D === 'highway') return ty === 28 || ty === 32 ? 'barr' : hz && hz.style === 'store' ? 'conc' : 'brick';
  return hz && hz.style === 'store' ? 'conc' : 'brick';
}
export function prepBlocks() {
  windows = [];
  for (const o of houses) {
    const k = kindOf(o);
    o.roof =
      !o.open &&
      (!!o.inside ||
        o.style === 'crypt' ||
        o.style === 'store' ||
        // (the Starlite's one long roof: burnt off its first three rooms, whole over the rest)
        (k === 'room' ? o.x >= 20 : o.style !== 'chapel' && hsh(o.x, o.y) < 0.5));
    o.fade = 1;
  }
  groups();
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      const i = ty * MW + tx;
      WVAR[i] = 0;
      if (!isBlock(ttype[i])) {
        WHT[i] = 0;
        continue;
      }
      const st = wallStyleOf(tx, ty),
        r = hsh(tx, ty);
      WST[i] = WSTN.indexOf(st);
      let H = BH[st];
      if (st === 'brick' && r < 0.3 && !roofedAt(tx, ty)) H *= 0.45 + r * 1.6;
      if (st === 'stone') H *= 0.85 + r * 0.15;
      WHT[i] = H;
    }
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      const i = ty * MW + tx;
      if (!WHT[i] || ttype[i] === 9) continue;
      const below = ty + 1 < MH ? i + MW : -1,
        faceShown = below < 0 || !(isBlock(ttype[below]) && WHT[below] >= WHT[i]);
      const st = WSTN[WST[i]],
        r = hsh(tx + 7, ty + 3);
      const o = roofedAt(tx, ty),
        ruin = !o && ruinWall(tx, ty);
      if (o) {
        // (under a roof: lit where the wall has a window on the street, warm in a house, cold strip light in the rest)
        if (canLight(tx, ty) && (o.shop === 'diner' || r < (o.shop ? 0.25 : o.style ? 0.4 : 0.22))) {
          WVAR[i] = 1;
          windows.push({ x: (tx + 0.5) * TILE, y: (ty + 1.6) * TILE, cool: !!o.style && o.shop !== 'diner', i });
        }
      } else if (ruin) {
        // (a ruin's: a lantern still going behind a window or two, on the side you see from the street, but never in the burnt-out
        // fire station; the rest of
        // what's in its walls is built: masonry.js)
        if (ruin === 's' && r < 0.16 && !houseAt(tx, ty).open) {
          WVAR[i] = 1;
          windows.push({ x: (tx + 0.5) * TILE, y: (ty + 1.6) * TILE, i });
        }
      } else if (st === 'brick' && faceShown && WHT[i] >= 26) {
        WVAR[i] = r < 0.07 ? 1 : r < 0.12 ? 2 : r < 0.18 ? 3 : r < 0.26 ? 4 : 0;
        if (WVAR[i] === 1) windows.push({ x: (tx + 0.5) * TILE, y: (ty + 1.6) * TILE, i });
      }
      if (st === 'bord') WVAR[i] = r < 0.25 ? 1 : r < 0.33 ? 2 : 0;
      if (st === 'int' && faceShown) WVAR[i] = r < 0.1 ? 1 : r < 0.17 ? 2 : r < 0.23 ? 3 : r < 0.3 ? 4 : 0;
    }
  if (GARAGE) for (const i of GARAGE.door) WVAR[i] = 0; // no window in a roller door
  WINAT = new Map(windows.map(w => [w.i, w]));
  for (const c of cars) {
    c.tint = hexTint(c.col || '#a0a0a0');
    c.police = c.police || false;
  }
}
// and the windows with no light on, in a building with its roof (houses.js, once it's built): nothing to see but the glass,
// till it breaks. Rounds went into them as into brick
export function darkWindows() {
  for (const [i, d] of MAS.win) {
    const v = WVN[WSTN[WST[i]]];
    if (WINAT.has(i) || !d.front || d.shut || d.w === 'high' || !v || !v.includes('win')) continue;
    WVAR[i] = v.indexOf('win');
    WINAT.set(i, { x: ((i % MW) + 0.5) * TILE, y: (Math.floor(i / MW) + 1.6) * TILE, i, dark: true });
  }
}
export let WVN;
// a fence tile's way: along the screen, or up it. Settled the first time it's asked: a panel left standing on its own
// when the next one goes down used to turn round where it stood
// a panel of the iron railings in 3D (tools/mesh/street.mjs): it stands along the tile's foot; q: how far over it has
// gone (0 up, 1 lying), dir: which way (world/trample.js)
export const ironAt = (x, y, along, q = 0, dir = 1, lean = 0) =>
  drawStreet3D(
    'iron',
    x,
    y,
    (along ? 0 : Math.PI / 2) + lean * q,
    1,
    q,
    along ? (dir * Math.PI) / 2 : dir < 0 ? Math.PI : 0,
    0,
    1.2 * q
  );
export function fenceAlong(i) {
  let v = GS.fenceWay.get(i);
  if (v === undefined) {
    v = ttype[i - 1] === 9 || ttype[i + 1] === 9 || !(ttype[i - MW] === 9 || ttype[i + MW] === 9);
    GS.fenceWay.set(i, v);
    for (const j of v ? [i - 1, i + 1] : [i - MW, i + MW]) if (ttype[j] === 9) fenceAlong(j);
  }
  return v;
}
// how a blast's soot darkens a piece of wall, corner by corner, each as black as the pieces that meet there: it fades along
// the wall. (Each piece was one shade all over: a dark box on the wall, with straight sides)
const SOOT = [1, 1, 1, 1];
function sooty(i) {
  const at = (a, b, c) => {
      let s = WBURN[i],
        n = 1;
      for (const j of [i + a, i + b, i + c])
        if (j >= 0 && j < WBURN.length && isBlock(ttype[j])) {
          s += WBURN[j];
          n++;
        }
      return 1 - (s / n) * 0.6;
    },
    W = -1,
    N = -MW;
  if (!(WBURN[i] || WBURN[i - 1] || WBURN[i + 1] || WBURN[i - MW] || WBURN[i + MW])) return null;
  SOOT[0] = at(W, N, N + W);
  SOOT[1] = at(1, N, N + 1);
  SOOT[2] = at(1, MW, MW + 1);
  SOOT[3] = at(W, MW, MW + W);
  return SOOT;
}
export function drawBlock(i) {
  const tx = i % MW,
    ty = (i / MW) | 0,
    x = (tx + 0.5) * TILE,
    y = (ty + 0.5) * TILE,
    st = WSTN[WST[i]],
    H = WHT[i];
  if (ttype[i] === 1) return drawEdge(i, !!GS.SHMODE); // the place's edge: fences and checkpoints, not a wall (world/edge.js)
  if (st === 'bord' && GROUND.on) return;
  if (st === 'barr' && isBarrier(i)) return; // (concrete barriers, stood there as things: world/edge.js)
  if (GS.SHMODE) {
    if (wallShadow(i)) return;
    setH(H);
    if (st === 'fence') {
      if (GS.SHMODE === 1 && ironAt(x, y, fenceAlong(i))) return;
      const horiz = fenceAlong(i),
        a = horiz ? 0 : Math.PI / 2,
        c = Math.cos(a),
        sn = Math.sin(a); // a railing throws a railing's shadow: two rails and a row of pickets, light showing between them
      quad(R.pixel, x, y, a, 10.4, 0.5, 1, 1, 1, 0.85, 0, 0, 0, 0);
      for (let k = -3; k <= 3; k++)
        quad(R.pixel, x + c * k * 5.7, y + sn * k * 5.7, a, 0.35, 1.6, 1, 1, 1, 0.75, 0, 0, 0, 0);
      return;
    }
    if (GS.SHMODE === true) slabShadow(x - 20, y - 20, x + 20, y + 20, H);
    else quad(R.pixel, x, y, 0, 10, 10, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  if (
    GS.P &&
    st !== 'bord' &&
    Math.abs(GS.P.x - x) < 36 &&
    GS.P.y < y + (GS.P.vault ? 60 : 24) &&
    GS.P.y > y - 20 - H - 30
  )
    GS.gA = 0.42 + 0.58 * clamp((GS.P.y - y - (GS.P.vault ? 44 : 14)) / 12, 0, 1); // (see through as you go behind it, and not all at once)
  if (st === 'fence') {
    const horiz = fenceAlong(i);
    if (ironAt(x, y, horiz)) {
      GS.gA = 1;
      return;
    }
    if (horiz) quad(R.wf_fence, x, y - H / 2 + 6, 0, 1, H / 26, 0.9, 0.9, 0.9, 1, 0, 0, 0, 0);
    else {
      for (const oy of [-12, 8]) lineQ(x, y + oy, x, y + oy - H, 2.4, 0.08, 0.08, 0.08, 1, 0, 0, 0, 0, R.pixel);
      lineQ(x, y - 20 - H * 0.8, x, y + 20 - H * 0.8, 2.2, 0.08, 0.08, 0.08, 1, 0, 0, 0, 0, R.pixel);
      lineQ(x, y - 20 - H * 0.2, x, y + 20 - H * 0.2, 2.2, 0.08, 0.08, 0.08, 1, 0, 0, 0, 0, R.pixel);
    }
    GS.gA = 1;
    return;
  }
  const below = ty + 1 < MH ? i + MW : -1,
    faceShown = below < 0 || !(isBlock(ttype[below]) && WHT[below] >= H);
  const bu = 1 - WBURN[i] * 0.6;
  const built = drawWall(i, sooty(i)),
    wb = !built && wallBlock(st, i, H, tx, ty);
  const wn = WINAT.get(i);
  if (built && wn && (wn.broke || (!wn.dark && WVAR[i] === 1))) litSash(x, y + 1, wn, MAS.win.get(i));
  if (built && wn && (wn.fire || (wn.house ??= houseAt(tx, ty)).burning)) burningSash(x, y + 1, i, MAS.win.get(i));
  if (wb) {
    const z = WB_SIZES[wb][2],
      broke = WVN[st] && WVN[st][WVAR[i]] === 'brk',
      lit = /win$/.test(wb) && !broke ? 0.62 : 0; // (its panes and the blind in them, lit: any brighter and they burned out to blank white)
    setH(z);
    quad(R[wb], x, y - z / 2, 0, 1, 1, bu, bu, bu, 1, lit, lit, lit, 0);
    // broken (world/wear.js): its glass gone, the dark behind and the teeth of it left in the frame, over the pane
    if (broke)
      quad(
        st === 'conc' ? R.wbroke_c : R.wbroke_b,
        x,
        y + 20 - H * 0.55 + WINDY[st],
        0,
        1,
        1,
        bu,
        bu,
        bu,
        1,
        0,
        0,
        0,
        0
      );
  } // the 3D block: its top and the face toward you in one picture (the row in front covers a face that isn't shown)
  else if (faceShown && !built) {
    const v = WVN[st] ? WVN[st][WVAR[i]] : '',
      reg = R['wf_' + st + v] || R['wf_' + st + '0'],
      lit = v === 'win' ? 1.4 : 0;
    const ft = [1, 1, 1];
    quad(
      reg,
      x,
      y + 20 - H / 2,
      0,
      1,
      H / FACEH[st],
      0.84 * bu * ft[0],
      0.84 * bu * ft[1],
      0.84 * bu * ft[2],
      1,
      lit,
      lit,
      lit,
      0
    );
  }
  if (!wb && !built) quad(R['wt_' + st], x, y - H, 0, 1, 1, bu, bu, bu, 1, 0, 0, 0, 0);
  if (faceShown && GARAGE && !GARAGE.open && GARAGE.door.includes(i)) shutter(x, y, H, i, bu);
  drawBell(i);
  const hl = WHOLES.get(i);
  if (hl)
    for (const h of hl)
      if (h.f ? faceShown : true) quad(R.bhole, x + h.dx, y + h.dy, h.r, h.s, h.s, 1, 1, 1, 1, 0, 0, 0, 0);
  if (WBURN[i] > 0.05) quad(R.scorch, x, y + 20 - H * 0.5, i * 2.4, 0.36, H / 110, 1, 1, 1, WBURN[i] * 0.7, 0, 0, 0, 0);
  // a window the dead have been beating on: its glass crazed, more with each stage (world/wear.js), white where it
  // catches the light
  if (faceShown && wn && wn.crack > 0 && !wn.broke)
    quad(
      R.wcrack,
      x + (wn.hx || 0),
      built ? y + 1 : y + 20 - H * 0.55,
      wn.hr || 0,
      0.5 + wn.crack * 0.12,
      0.5 + wn.crack * 0.12,
      1,
      1,
      1,
      0.55 + wn.crack * 0.15,
      0.6,
      0.6,
      0.65,
      0
    );
  GS.gA = 1;
}

// a window with its glass gone and the place behind it alight: fire out over the sill and up the wall (the diner: moments.js; any
// house that's burning)
function burningSash(x, y, i, d) {
  if (!d) return;
  y += 15 - (d.z0 + d.z1) * 0.225;
  const hh = (d.z1 - d.z0) * 0.225,
    f = 0.72 + 0.28 * Math.sin(GS.time * 11 + i) * Math.sin(GS.time * 7.3 + i * 2);
  quad(R.pixel, x, y, 0, d.hw / 2, hh / 2, 0.1, 0.03, 0.01, 1, 0.75 * f, 0.22 * f, 0.04 * f, 0);
  quad(R.scorch, x, y - hh * 1.1, 0, d.hw / 26, hh / 15, 0.4, 0.4, 0.4, 0.85, 0, 0, 0, 0); // (the wall over it sooted)
  windowFire(x, y + hh * 0.9, d.hw, hh * 3.4, i);
}
// a window with a light behind it: the pane, its curtain half across, the bars of the sash over it; its glass gone, the
// dark. d: the size of it, in a house with its roof (houses.js), and whether it's a shop's or a strip of three
function litSash(x, y, w, d) {
  const v = w.broke ? 0 : 1,
    q = ((w.i * 7) % 5) * 1.6,
    hw = d ? d.hw : 8.4,
    hh = d ? (d.z1 - d.z0) * 0.225 : 5.3,
    big = d && d.w !== 'sash';
  if (d) y += 15 - (d.z0 + d.z1) * 0.225;
  if (d && !v) return void quad(R.wbroke_b, x, y, 0, hw / 7.6, hh / 6.1, 0.8, 0.8, 0.8, 0.9, 0, 0, 0, 0); // (the teeth of it left in the frame)
  if (w.cool)
    // (strip light behind dirty glass: dim enough to stay a colour with a torch on it as well)
    quad(R.pixel, x, y, 0, hw / 2, hh / 2, 0.035, 0.04, 0.04, 1, 0.24 * v, 0.31 * v, 0.28 * v, v * 0.3);
  else {
    const g = w.crowd ? 0.17 * v : v; // (the diner's: a room you see into, its far wall in lamplight)
    quad(R.pixel, x, y, 0, hw / 2, hh / 2, 0.05, 0.045, 0.04, 1, 0.95 * g, 0.52 * g, 0.17 * g, g ? 0.35 : 0);
  }
  if (big) {
    if (v && w.crowd) {
      // (the diner: moments.js) its lamps up under the ceiling, the backs of its booths along the bottom; then them; then
      // what their hands have left on the inside of the glass
      const u = (w.i * 5) % 9;
      quad(R.pixel, x, y - hh * 0.86, 0, hw / 2, hh * 0.07, 0.03, 0.02, 0.015, 0.7, 0, 0, 0, 0);
      for (const k of [-0.55, 0.45]) {
        const lx = x + (k + u * 0.02) * hw;
        quad(R.glow, lx, y - hh * 0.62, 0, 0.12, 0.1, 0, 0, 0, 0, 0.62, 0.38, 0.15, 0);
        quad(R.pixel, lx, y - hh * 0.7, 0, 1.1, 0.35, 0, 0, 0, 0, 1.1, 0.8, 0.42, 0);
      }
      quad(R.pixel, x + (u - 4) * 0.5, y + hh * 0.05, 0, hw * 0.2, hh * 0.16, 0.05, 0.02, 0.015, 0.55, 0, 0, 0, 0); // (a board on the far wall)
      quad(R.pixel, x, y + hh * 0.62, 0, hw / 2, hh * 0.19, 0.16, 0.03, 0.025, 0.9, 0.07, 0.012, 0.008, 0);
      quad(R.pixel, x, y + hh * 0.42, 0, hw / 2, 0.22, 0.4, 0.2, 0.1, 0.8, 0.12, 0.06, 0.03, 0);
      drawCrowd(x, y, w, hw, hh);
      const h = (w.i * 13) % 7;
      quad(R.smear, x - 9 + h * 2.4, y + 1.5, 1.35 + h * 0.08, 0.2, 0.3, 0.2, 0.02, 0.015, 0.85, 0, 0, 0, 0);
      quad(R.smear, x + 8 - h * 1.7, y - 1, 1.7 - h * 0.06, 0.15, 0.24, 0.2, 0.02, 0.015, 0.7, 0, 0, 0, 0);
    } else if (v) {
      // what stands inside against the light: shelves in a shop, a blind part way down in a ward
      if (d.w === 'shop')
        for (const [a, b, c] of [
          [-0.62, 0.2, 0.5],
          [-0.1, 0.12, 0.3],
          [0.5, 0.3, 0.42],
        ])
          quad(
            R.pixel,
            x + a * hw,
            y + hh * (1 - c),
            0,
            (b * hw) / 2,
            (c * hh) / 2,
            0.03,
            0.035,
            0.035,
            0.85,
            0,
            0,
            0,
            0
          );
      else quad(R.pixel, x, y - hh * 0.5, 0, hw / 2, hh * 0.22, 0.14, 0.14, 0.12, 0.7, 0.05, 0.06, 0.05, 0);
    }
    for (const f of d.w === 'shop' ? [0] : [-1 / 3, 1 / 3])
      lineQ(x + f * hw * 2, y - hh, x + f * hw * 2, y + hh, 1, 0.16, 0.17, 0.16, 1, 0, 0, 0, 0, R.pixel);
    if (d.w === 'shop')
      lineQ(x - hw, y - hh * 0.55, x + hw, y - hh * 0.55, 1, 0.16, 0.17, 0.16, 1, 0, 0, 0, 0, R.pixel);
    return;
  }
  if (v) {
    quad(R.pixel, x - 6 + q * 0.3, y, 0, 1.1, 2.65, 0.22, 0.11, 0.05, 0.75, 0, 0, 0, 0);
    quad(R.pixel, x + 7, y, 0, 0.7, 2.65, 0.22, 0.11, 0.05, 0.75, 0, 0, 0, 0);
  }
  lineQ(x, y - 5.3, x, y + 5.3, 0.9, 0.2, 0.17, 0.13, 1, 0, 0, 0, 0, R.pixel);
  lineQ(x - 8.4, y, x + 8.4, y, 0.9, 0.2, 0.17, 0.13, 1, 0, 0, 0, 0, R.pixel);
}
// the garage's roller door, down: a slatted steel shutter over the wall's face, its slats catching the light, rust and
// grime toward the foot, the frame's dark edge at each end of the opening
function shutter(x, y, H, i, bu) {
  const top = y + 20 - H + 3,
    hgt = H - 3,
    G = GARAGE,
    first = G.door[0] === i,
    last = G.door[G.door.length - 1] === i,
    k = 0.62 * bu;
  quad(R.pixel, x, top + hgt / 2, 0, 10, hgt / 4, k, k * 1.02, k * 1.04, 1, 0, 0, 0, 0);
  for (let yy = top + 2; yy < top + hgt - 1; yy += 3.2) {
    lineQ(x - 20, yy, x + 20, yy, 0.9, 0.3 * bu, 0.31 * bu, 0.32 * bu, 1, 0, 0, 0, 0, R.pixel);
    lineQ(x - 20, yy + 1.1, x + 20, yy + 1.1, 0.6, 0.82 * bu, 0.84 * bu, 0.86 * bu, 0.8, 0, 0, 0, 0, R.pixel);
  }
  quad(R.pixel, x, top + hgt - 3, 0, 10, 1.2, 0.4 * bu, 0.3 * bu, 0.22 * bu, 0.55, 0, 0, 0, 0); // rust at the foot
  if (first) quad(R.pixel, x - 19, top + hgt / 2, 0, 0.6, hgt / 4, 0.12, 0.12, 0.12, 1, 0, 0, 0, 0);
  if (last) quad(R.pixel, x + 19, top + hgt / 2, 0, 0.6, hgt / 4, 0.12, 0.12, 0.12, 1, 0, 0, 0, 0);
}
// the 3D picture for a brick or concrete wall tile: its height to the nearest one baked, its face's variant (a window,
// lit or dark or boarded, a poster, a crack) as the painted version chose it. Null when the pictures aren't in
function wallBlock(st, i, H, tx, ty) {
  if (st !== 'brick' && st !== 'conc' && st !== 'stone' && st !== 'barr' && st !== 'bord') return null;
  const v = WVAR[i],
    r = hsh(tx * 3 + 5, ty * 7 + 1),
    n =
      st === 'stone'
        ? H < 24.5
          ? 'wb_s21'
          : r < 0.5
            ? 'wb_s28a'
            : 'wb_s28b'
        : st === 'barr'
          ? r < 0.8
            ? 'wb_r16a'
            : 'wb_r16b'
          : st === 'bord'
            ? v === 1
              ? 'wb_h34b'
              : v === 2
                ? 'wb_h34c'
                : 'wb_h34a'
            : st === 'conc'
              ? v === 1 || v === 2
                ? 'wb_c30win'
                : 'wb_c30'
              : H < 17.5
                ? r < 0.5
                  ? 'wb_b14a'
                  : 'wb_b14b'
                : H < 24.5
                  ? r < 0.5
                    ? 'wb_b21a'
                    : 'wb_b21b'
                  : v === 1 || v === 5
                    ? 'wb_b28win'
                    : v === 2
                      ? r < 0.5
                        ? 'wb_b28dark'
                        : 'wb_b28board'
                      : v === 3
                        ? 'wb_b28post'
                        : v === 4
                          ? 'wb_b28crack'
                          : r < 0.5
                            ? 'wb_b28a'
                            : 'wb_b28b';
  return R[n] && R[n].bk ? n : null;
}
// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  WST = new Uint8Array(MW * MH);
  WHT = new Float32Array(MW * MH);
  WVAR = new Uint8Array(MW * MH);
  hsh = (x, y) => ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000) / 1000;
  isBlock = t => t === 5 || t === 1 || t === 9;
  windows = [];
  GS.decor = [];
  GS.jets = [];
  WVN = {
    brick: ['', 'win', 'dark', 'post', 'crack', 'brk'],
    conc: ['', 'win', 'brk'],
    bord: ['0', '1', '2'],
    int: ['', 'stain', 'blood', 'board', 'crack'],
  };
}

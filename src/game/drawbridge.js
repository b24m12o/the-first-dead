/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Mill River's bridge opens. Its tender is gone, but there's enough pressure left in the tanks to lift the middle of it
// now and then: stand still at the box on his house, the bell goes and the gates come down, and the span breaks in two
// and goes up. What's near the middle goes in the river; what's further back slides down to its own bank. For as long as
// it stands open nothing crosses: a horde coming from both ends of Route 9 comes from one, and the other end stands at
// the water's edge to be shot at. Then it comes down by itself, and the pump needs a while. It's loud: both banks hear it.
// The tiles, the river and the house are the layout's (world/layouts.js SPAN); the water under it is render/ground.js's.
import { GS } from '../core/gs.js';
import { clamp, rand } from '../core/util.js';
import { LAYOUT, MW, TILE, grid, ttype } from '../world/map.js';
import { SPAN } from '../world/layouts.js';
import { addLight, lineQ, quad, viewH, viewW } from '../render/sprites.js';
import { blockPt } from '../world/nav.js';
import { cam } from './state.js';
import { R } from '../render/atlas.js';
import { drawPick3D, drawStreet3D } from '../render/fig3d.js';
import { TILT } from '../core/scale.js';
import { dust, floatText, ring, shake } from '../render/effects.js';
import { lookTo } from '../render/camera.js';
import { sfx } from '../audio/sfx.js';
import { thr } from '../audio/audio.js';
import { RADIO, tellPlace } from '../audio/radio.js';
import { showStreak } from '../ui/callouts.js';
import { radarTile } from '../ui/radar.js';
import { startFlare } from './gadgets.js';
import { workHand } from './hands.js';
import { callEast } from './signal.js';
import { drowned } from './combat.js';
import { askBridge, bridgeUp, overBridge } from './deeds.js';

// hold: seconds at the box; warn: the bell before it moves; rise, open, fall: seconds each; rest: before it can go again;
// reach: how far off they hear the bell; mid: this near the middle there's nothing to hold on to
export const BRIDGE = { hold: 1.1, warn: 2.6, rise: 3, open: 20, fall: 4, rest: 45, reach: 900, mid: 62, up: 1.2 };
GS.span = null;
const X0 = () => SPAN.x0 * TILE,
  X1 = () => SPAN.x1 * TILE,
  Y0 = () => SPAN.y0 * TILE,
  Y1 = () => SPAN.y1 * TILE;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);

// a new map (run.js)
export function spanReset() {
  GS.span =
    LAYOUT === 'bridge' && SPAN.on
      ? { st: 'down', t: 0, lean: 0, work: 0, rest: 0, x: SPAN.box[0], y: SPAN.box[1], keep: null, f: null }
      : null;
}
export const onSpan = (x, y, m = 0) => x > X0() - m && x < X1() + m && y > Y0() - 4 && y < Y1() + 4;
export const spanOpen = () => !!(GS.span && GS.span.keep);
// up behind you as you leave, and staying up (deeds.js)
export const spanStays = () => !!(GS.span && GS.span.stay && GS.span.st !== 'down');
// whether the river lies between two places while the span is up
export const riverBetween = (x, x2) => spanOpen() && (x - SPAN.cx) * (x2 - SPAN.cx) < 0;

// somewhere on the road across the river, out of sight, for half of what comes while it's up (waves.js)
export function farBank() {
  if (!spanOpen() || Math.random() < 0.5) return null;
  const s = GS.P.x < SPAN.cx ? 1 : -1;
  for (let k = 0; k < 14; k++) {
    const x = SPAN.cx + s * rand(330, 720),
      y = rand(25, 36) * TILE;
    if (blockPt(x, y) || (x > cam.x - 20 && x < cam.x + viewW + 20 && y > cam.y - 20 && y < cam.y + viewH + 20))
      continue;
    return [x, y];
  }
  return null;
}
function setTiles(B, open) {
  if (open === !!B.keep) return;
  if (open) B.keep = [];
  let n = 0;
  for (let ty = SPAN.y0; ty < SPAN.y1; ty++)
    for (let tx = SPAN.x0; tx < SPAN.x1; tx++) {
      const i = ty * MW + tx;
      if (open) {
        B.keep.push(grid[i], ttype[i]);
        grid[i] = 1;
        ttype[i] = 11; // (the river: you can't cross it, but shots and sight go over it)
      } else {
        grid[i] = B.keep[n++];
        ttype[i] = B.keep[n++];
      }
      radarTile(i);
    }
  if (!open) B.keep = null;
  GS.flowTile = -1;
}
// into the river
function splash(x, y, k = 1) {
  sfx.plunge(x, y);
  ring(x, y, 6, 46 * k, 0.7, [0.5, 0.62, 0.66], 0.5);
  ring(x, y, 3, 26 * k, 0.5, [0.7, 0.8, 0.82], 0.6);
  dust(x, y, Math.round(7 * k), 70, 0.8, 0.6);
}
// everyone on it as it starts to move: each is on one half or the other, u px along it from its hinge, and goes up with
// it. The dead out by the middle never think to turn back: they lurch on for the gap, and over the edge of it. Anyone
// else keeps their feet while they can, and once it's too steep slides down it to their own bank
const LEN = () => SPAN.cx - X0(); // (each half)
const sideOf = x => (x < SPAN.cx ? -1 : 1);
const alongIt = (x, s) => (s < 0 ? x - X0() : X1() - x);
function clearSpan(B) {
  let wet = 0;
  const on = (o, more) => {
    const s = sideOf(o.x);
    o.span = { s, u: alongIt(o.x, s), v: 0, z: 0, ...more };
  };
  for (const e of GS.enemies) {
    if (e.dead || !onSpan(e.x, e.y, 2) || e.type === 'queen') continue;
    const over = Math.abs(e.x - SPAN.cx) < BRIDGE.mid + rand(-10, 10);
    on(e, { wet: over, go: rand(44, 74), wait: rand(1.25, 1.9), t: 0 });
    if (over) wet++;
  }
  for (const b of [GS.P, ...GS.buddies]) if (b && onSpan(b.x, b.y, 2)) on(b);
  B.wet = wet;
  // and whatever else is lying about on it slides down with them (its y is put up the screen as it rises: nothing but
  // its picture minds)
  B.load = [];
  for (const L of [GS.pickups, GS.boonDrops, GS.crates, GS.barrels, GS.lying, GS.mines, GS.lmines, GS.corpses])
    for (const o of L || [])
      if (onSpan(o.x, o.y, 8)) {
        const s = sideOf(o.x);
        B.load.push({ o, s, u: alongIt(o.x, s), v: 0, y: o.y, to: -rand(14, 40) });
      }
  B.marks = new WeakSet(GS.decals);
  for (const k of ['firePools', 'pools', 'gasClouds']) if (GS[k]) GS[k] = GS[k].filter(o => !onSpan(o.x, o.y));
}
// The marks on the road (blood, scorches) stay where they are on it and go up with it (render/remains.js). One that's made
// while it's up is put where it is on the road then; over the gap there's nothing to mark
function marksUp(B, c) {
  let gap = null;
  for (const d of GS.decals) {
    if (B.marks.has(d)) continue;
    B.marks.add(d);
    if (!onSpan(d.x, d.y)) continue;
    const s = sideOf(d.x),
      u = alongIt(d.x, s) / c;
    if (u > LEN()) (gap = gap || new Set()).add(d);
    else d.x = s < 0 ? X0() + u : X1() - u;
  }
  if (gap) GS.decals = GS.decals.filter(d => !gap.has(d));
}
// where such a mark shows: [x, y, how wide and how high it looks], or nothing if it's on no road that's up
export function markUp(d) {
  const B = GS.span;
  if (!B || !(B.lean > 0) || !onSpan(d.x, d.y)) return null;
  const th = B.lean * BRIDGE.up,
    c = Math.cos(th),
    s = sideOf(d.x),
    u = alongIt(d.x, s),
    q = Math.cos(d.rot) ** 2;
  return [
    s < 0 ? X0() + u * c : X1() - u * c,
    d.y - u * Math.sin(th) * TILT,
    Math.sqrt(q * c * c + 1 - q),
    Math.sqrt((1 - q) * c * c + q),
  ];
}
// down it by its steepness, once that's more than the grip there is; and where that leaves them
const GRAV = 210; // (px a second, each second: life size)
function slip(S, th, grip, dt) {
  S.v = Math.max(0, S.v + GRAV * (Math.sin(th) - grip * Math.cos(th)) * dt);
  S.u -= S.v * dt;
}
const xAt = (S, c) => (S.s < 0 ? X0() + S.u * (S.u > 0 ? c : 1) : X1() - S.u * (S.u > 0 ? c : 1));
function tickRiders(B, dt) {
  const th = B.lean * BRIDGE.up,
    c = Math.cos(th),
    n = Math.sin(th);
  if (B.marks && B.st !== 'down' && B.st !== 'warn') marksUp(B, c);
  for (const e of GS.enemies) {
    const S = e.span;
    if (!S) continue;
    if (e.dead) {
      e.span = null;
      continue;
    }
    S.t += dt;
    e.kx = e.ky = 0;
    if (S.drop) {
      // over the edge: on the way it was going, and down
      e.vx = e.vy = 0;
      e.x = S.x -= S.s * 26 * dt;
      S.v += 420 * dt;
      S.z -= S.v * dt;
      if (S.z < -30) {
        e.span = null;
        splash(e.x, e.y, e.big ? 1.6 : 1);
        drowned(e);
      }
      continue;
    }
    if (S.wet) {
      S.u = Math.min(LEN() - 2, S.u + S.go * dt);
      if (S.u >= LEN() - 3 && S.t > S.wait) {
        S.drop = true;
        S.v = 0;
      }
    } else slip(S, th, 0.17, dt);
    const x = (S.x = xAt(S, c));
    e.vx = S.wet && S.u < LEN() - 3 ? -S.s * S.go * c : 0; // (its feet go with it)
    e.vy = 0;
    e.x = x;
    S.z = Math.max(0, S.u) * n;
    if (S.wet) continue;
    e.stag = Math.max(e.stag || 0, 0.25);
    if (S.u < -16) {
      e.span = null;
      e.stag = 0.7;
    }
  }
  for (const b of [GS.P, ...GS.buddies]) {
    const S = b && b.span;
    if (!S) continue;
    // (they can still run for it, on top of that; never off the end)
    const d = alongIt(b.x, S.s);
    S.u = Math.min(LEN() - 8, d > 0 ? d / c : d);
    slip(S, th, 0.2, dt);
    b.x = xAt(S, c);
    S.z = Math.max(0, S.u) * n;
    if (S.u < -16) b.span = null;
  }
  for (const L of B.load || []) {
    slip(L, th, 0.26, dt);
    L.o.x = xAt(L, c);
    L.o.y = L.y - Math.max(0, L.u) * n * TILT;
  }
  if (B.load) B.load = B.load.filter(L => L.u > L.to);
}
export function raiseSpan() {
  const B = GS.span;
  if (!B || B.st !== 'down' || (B.rest > 0 && !B.stay)) return false;
  B.st = 'warn';
  B.t = 0;
  B.f = startFlare(SPAN.house[0], SPAN.house[1] + 70, true, true, {
    dur: BRIDGE.warn + BRIDGE.rise + 3,
    reach: BRIDGE.reach,
    school: true,
  });
  sfx.spanHorn(SPAN.house[0], SPAN.house[1]);
  showStreak('The bridge goes up', 'Get off the middle · everything on it falls in the river', true);
  return true;
}
// a round into the box (combat.js impact): it's steel, and it isn't worked that way
export function spanRap(x, y) {
  const B = GS.span;
  if (!B || Math.hypot(x - B.x, y - B.y) > 26) return false;
  if (live() && B.st === 'down' && thr('spanRap', 2500))
    floatText(
      B.x,
      B.y - 44,
      B.rest > 0 ? `Ready in ${Math.ceil(B.rest)} s` : 'Stand beside it to use it',
      '#9fe0a8',
      14
    );
  return true;
}
export function tickSpan(dt) {
  const B = GS.span,
    P = GS.P;
  if (!B || !P) return;
  if (B.rest > 0) B.rest = Math.max(0, B.rest - dt);
  const near = Math.hypot(P.x - B.x, P.y - B.y);
  B.near = near < 54;
  if (live() && near < 420) tellPlace('span', RADIO.placeHawk.span, 'Hawk');
  if (near < 150 && live() && (B.work > 0 || B.st === 'warn' || B.st === 'rise')) lookTo(SPAN.cx, 30.5 * TILE, 0.4);
  if (B.stay && B.st === 'down' && overBridge()) raiseSpan();
  if (B.st === 'down') {
    const still =
      B.near &&
      (live() || (askBridge() && !B.stay)) &&
      !(B.rest > 0 && live()) &&
      Math.hypot(P.vx || 0, P.vy || 0) < 24 &&
      !P.held;
    B.work = clamp(B.work + (still ? dt / BRIDGE.hold : -dt * 2), 0, 1);
    if (still) workHand(B.x, B.y - 6, 32);
    if (B.work >= 1) {
      B.work = 0;
      if (live()) raiseSpan();
      else {
        B.stay = true;
        B.rest = 0;
        sfx.spanClunk(B.x, B.y);
        bridgeUp();
      } // (by day, as you leave: it goes up once you're over it, for good)
    }
    return;
  }
  B.t += dt;
  tickRiders(B, dt);
  if (B.st === 'warn') {
    if (B.t < BRIDGE.warn) return;
    B.st = 'rise';
    B.t = 0;
    setTiles(B, true);
    clearSpan(B);
    sfx.spanMotor(SPAN.cx, 30.5 * TILE, BRIDGE.rise);
    sfx.spanClunk(SPAN.cx, 30.5 * TILE);
    shake(0.25);
  } else if (B.st === 'rise') {
    const k = clamp(B.t / BRIDGE.rise, 0, 1);
    B.lean = k * k * (3 - 2 * k);
    if (Math.random() < dt * 3) sfx.creak(SPAN.cx, 30.5 * TILE);
    if (k >= 1) {
      B.st = 'open';
      B.t = 0;
      shake(0.12);
      sfx.spanClunk(SPAN.cx, 30.5 * TILE);
      if (B.wet) showStreak(`${B.wet} fell in the river`, 'Nothing can cross while the bridge is up', false);
    }
  } else if (B.st === 'open') {
    if (!B.stay && (B.t > BRIDGE.open || !live())) {
      B.st = 'fall';
      B.t = 0;
      sfx.spanMotor(SPAN.cx, 30.5 * TILE, BRIDGE.fall);
      sfx.spanHorn(SPAN.house[0], SPAN.house[1]);
    }
  } else if (B.st === 'fall') {
    const k = clamp(B.t / BRIDGE.fall, 0, 1);
    B.lean = 1 - k * k * (3 - 2 * k);
    if (Math.random() < dt * 2) sfx.creak(SPAN.cx, 30.5 * TILE);
    if (k >= 1) {
      B.st = 'down';
      B.t = B.lean = 0;
      B.rest = BRIDGE.rest;
      setTiles(B, false);
      sfx.spanClunk(SPAN.cx, 30.5 * TILE);
      shake(0.2);
      dust(SPAN.cx, 28 * TILE, 8, 60, 1, 0.8);
      dust(SPAN.cx, 33 * TILE, 8, 60, 1, 0.8);
    }
  }
}
// what to say over the box: close by, or from anywhere while a horde is out and it could be used on it
export function spanMark() {
  const B = GS.span,
    P = GS.P;
  if (B && P && askBridge() && !B.stay && B.st === 'down')
    return B.near
      ? {
          x: B.x,
          y: B.y - 8,
          col: '#9fe0a8',
          low: true,
          label: B.work > 0.02 ? 'RAISING THE BRIDGE' : 'STAND STILL',
          f: Math.max(0.01, B.work),
        }
      : {
          x: B.x,
          y: B.y - 8,
          col: '#9fe0a8',
          label: 'RAISE THE BRIDGE?',
          on: 'STAND HERE TO RAISE IT · OR WALK ON',
        };
  if (!B || !P || !live()) return null;
  const d = Math.hypot(P.x - B.x, P.y - B.y),
    m = { x: B.x, y: B.y - 8, col: '#9fe0a8', low: true };
  if (B.st === 'warn' || B.st === 'rise') return null;
  if (B.st === 'open' || B.st === 'fall') {
    const left = B.st === 'open' ? BRIDGE.open - B.t : 0;
    return {
      ...m,
      y: SPAN.y0 * TILE - 6,
      x: SPAN.cx,
      col: '#ff9a4a',
      label: left > 0 ? `BRIDGE UP · ${Math.ceil(left)} S` : 'BRIDGE COMES DOWN',
    };
  }
  if (B.rest > 0) return d < 200 ? { ...m, col: '#c8c2b4', label: `BRIDGE READY IN ${Math.ceil(B.rest)} S` } : null;
  if (B.near) return { ...m, label: B.work > 0.02 ? 'RAISING THE BRIDGE' : 'STAND STILL', f: Math.max(0.01, B.work) };
  return d < 330 || callEast() || (GS.horde && GS.horde.spawned && !GS.horde.done)
    ? { ...m, label: 'RAISE THE BRIDGE', on: 'STAND HERE · RAISE THE BRIDGE' }
    : null;
}
// how far down the gates are, 0..1
const gateK = B => {
  if (B.st === 'warn') return clamp(B.t / 1.6, 0, 1);
  if (B.st === 'down') return B.rest > 0 ? clamp(1 - (BRIDGE.rest - B.rest) / 1.8, 0, 1) : 0;
  return 1;
};
const GATE = 46; // how far back from the span they stand
const LEAFS = [{}, {}],
  ARMS = [{}, {}, {}, {}];
// what stands about it, back to front: the two halves of the span, the gates (draw-props.js puts them in the street's order)
export function spanProps(push) {
  const B = GS.span;
  if (!B) return;
  const off = Math.abs(cam.x + viewW / 2 - SPAN.cx) - viewW / 2;
  if (off < SPAN.cx - X0()) push(Y0() - 10, drawLeaves, B); // (under everyone on it; the same whether it's up or down)
  for (const [i, y] of [Y0() + 16, Y1() - 16].entries()) {
    push(y + (i ? 6 : 2), drawGate, [B, X0() - GATE, y, i, 0]);
    push(y + (i ? 6 : 2), drawGate, [B, X1() + GATE, y, i, 1]);
  }
}
// how the two halves stand, told to the ground, which draws the road on them (render/ground.js): the same road it is when
// it's down. What the mesh draws is the rest: rails, girders and the teeth they lock with (fig3d.js onCard)
export function spanLeaf() {
  const B = GS.span;
  if (!B || B.st === 'down' || B.st === 'warn') return [1, 0, 0, 0];
  const th = B.lean * BRIDGE.up;
  return [Math.cos(th), Math.sin(th) * TILT, Math.sin(th), SPAN.cx - X0()];
}
// a turn with each half, side 1 the one hinged on the west bank, -1 the other (its mirror)
const tilt = (B, side) => {
  const th = B.lean * BRIDGE.up,
    c = Math.cos(th),
    s = Math.sin(th);
  return [side * c, 0, -side * s, 0, 1, 0, s, 0, c];
};
function drawLeaves(B) {
  if (GS.SHMODE) return; // (its shadow would be thrown on the road it carries)
  const y = (Y0() + Y1()) / 2;
  drawPick3D(LEAFS[0], 'st_leaf', tilt(B, 1), X0(), y, 0, 2, 2, 1, 9999);
  drawPick3D(LEAFS[1], 'st_leaf', tilt(B, -1), X1(), y, 0, 2, 2, 1, 9999);
}
// its railing, a length of it (world/layouts.js): on the half it's on. The one over the joint is two, one to a half, each
// ending at the joint and lying along the length beside it as far as that goes (a hair lower, or the two would flicker)
const RAILS = new Map();
export function spanRail(d) {
  const B = GS.span,
    L = SPAN.cx - X0(),
    mid = Math.abs(d.x - SPAN.cx) < 1;
  for (const side of mid ? [1, -1] : [d.x < SPAN.cx ? 1 : -1]) {
    const R = B ? tilt(B, side) : [side, 0, 0, 0, 1, 0, 0, 0, 1],
      u = mid ? L - 40 : Math.abs(d.x - (side > 0 ? X0() : X1())),
      h = mid ? -0.08 : 0,
      k = d.x + side + d.y * 1e4;
    if (!RAILS.has(k)) RAILS.set(k, {});
    drawPick3D(
      RAILS.get(k),
      'st_rail',
      R,
      (side > 0 ? X0() : X1()) + R[0] * u,
      d.y + (mid ? -0.08 : 0),
      R[6] * u + h,
      1,
      1,
      GS.gA ?? 1,
      9999
    );
  }
  return true;
}
function drawGate([B, x, y, i, side]) {
  drawStreet3D('armpost', x, y, side ? 0 : Math.PI, 1, 0, 0, 0, 0, 'g' + i + side);
  const down = gateK(B),
    ph = (1 - down) * (Math.PI / 2) * 0.96,
    d = i ? -1 : 1, // (it reaches across the road, away from its own side)
    c = Math.cos(ph),
    s = Math.sin(ph);
  // its own x along the arm, its z up from it, its y across
  drawPick3D(ARMS[i * 2 + side], 'st_arm', [0, d, 0, d * c, 0, -d * s, s, 0, c], x, y + d * 3, 22, 1.35, 1.35, 1, 9999);
  if (GS.SHMODE || B.st === 'down') return;
  const on = Math.floor(GS.time * 3.2) % 2;
  for (const k of [-1, 1]) {
    const hot = k > 0 === !!on ? 1 : 0.08;
    quad(
      R.glow,
      x + (side ? -9 : 9),
      y + k * 7 - 37 * TILT,
      0,
      0.16,
      0.16,
      0,
      0,
      0,
      1,
      3.2 * hot,
      0.35 * hot,
      0.2 * hot,
      0
    );
  }
}
export function spanLights() {
  const B = GS.span;
  if (!B) return;
  const [hx, hy] = SPAN.house;
  addLight(hx, hy + 62, 190, 0.5, 0.36, 0.17); // the stove and a lamp left on in the tender's house
  if (B.st !== 'down')
    for (const x of [X0() - GATE, X1() + GATE])
      for (const [k, y] of [Y0() + 16, Y1() - 16].entries()) {
        const f = Math.floor(GS.time * 3.2 + k) % 2 ? 1 : 0.25;
        addLight(x, y + (k ? -10 : 14), 150, 0.95 * f, 0.12 * f, 0.07 * f);
      }
  else if (live() && !(B.rest > 0)) {
    const f = 0.6 + 0.4 * Math.sin(GS.time * 3);
    addLight(B.x, B.y - 8, 70, 0.2 * f, 0.55 * f, 0.25 * f); // ready: the green lamp on its box
  }
}
// the tender's windows, lit, and the lamp on his box (over the house: decor.js)
export function tenderGlow(x, y) {
  for (let i = -1; i <= 1; i++) {
    const wx = x + i * 27 - 2,
      wy = y + 32 - 33 * TILT;
    quad(R.pixel, wx, wy, 0, 4.9, 1.5, 0.9, 0.7, 0.4, 0.55, 0.9, 0.58, 0.24, 0);
  }
  const B = GS.span;
  if (!B) return;
  const ok = B.st === 'down' && !(B.rest > 0);
  quad(R.glow, x + 34.5, y + 37 - 27 * TILT, 0, 0.09, 0.09, 0, 0, 0, 1, ok ? 0.3 : 2.4, ok ? 2.2 : 0.3, 0.3, 0);
  lineQ(x + 45, y + 38 - 20 * TILT, x + 47, y + 39 - 27 * TILT, 1.2, 0.7, 0.16, 0.1, 1, 0, 0, 0, 0, R.pixel);
}

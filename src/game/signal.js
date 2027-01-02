/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The relay's night at Mill River (the twelfth): Hawk finds you by your signal, and needs it three times. It was the
// generator to stand beside till dawn, with the dead coming from anywhere and the bridge, the heavy gun and the mines
// beside it all but idle. Now it's you who starts it, each time, and the night goes by that:
//  - the Guard left three generators, with fuel for one signal each: by the heavy gun, across the bridge between the
//    minefields, and by the bridge's box. So each signal is somewhere else, with something else to hold it with
//  - stand at the generator and it starts. While it runs the signal goes out, and it's loud: that rush comes, and comes for
//    the generator, past you, unless you're in the way
//  - then it's dry. No more come till you start the next, so there's time to fetch a belt, lay a trap, get the bridge
//    ready; but not for ever: left too long they find you without it, and you start it in the thick of them
//  - and you know where each rush comes from: along the road on your own bank; along the road on the far one; then both
//    at once, half of them over the bridge
//  - one they break is a signal lost: on to the next. He can do with two
// What Hawk got is what the last night gives you back: each signal has the helicopter down sooner (evac.js).
// The generator you're on is the objective's (objectives.js makeObj), its rushes the night's own surges (surges.js).
import { GS } from '../core/gs.js';
import { TAU, clamp, d2, rand } from '../core/util.js';
import { GEN, GK } from '../core/scale.js';
import { MH, MW, TILE, isWall } from '../world/map.js';
import { POST, SPAN } from '../world/layouts.js';
import { dijk, reachPt } from '../world/nav.js';
import { viewH, viewW } from '../render/sprites.js';
import { cam } from './state.js';
import { riverBetween } from './drawbridge.js';
import { workHand } from './hands.js';
import { finishObjective } from './objective-flow.js';
import { genHot } from './objective-update.js';
import { part, sparks } from '../render/effects.js';
import { RADIO, radio } from '../audio/radio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';

export const CALL = {
  n: 3, // signals in all
  ok: 2, // and how many of them he can do with
  run: [22, 26, 30], // how long each generator runs, s: the clock stands while any of them is at it
  hit: 2.5, // what they do to it, against any other generator's (objective-update.js): they all come for it
  quick: 3, // (so much faster with none of them left to hold it from)
  hold: 0.9, // standing still at it, before it starts
  near: 26, // how near: so far out from its side
  calm: 5, // this many left about you or fewer: the quiet before the next
  wait: [40, 40, 40], // how long that lasts before they find you without it
  last: 25, // the last of them dead and a signal still to send: so long to start it, before the sun's up
  rate: [0.85, 0.7, 0.62], // the time between one pack and the next in each rush, against any other night's: the breathers are yours to take here
  cuts: [0.24, 0.58], // where the night is cut in three
  sides: ['w', 'e', 'we'], // where each rush comes from
  at: ['by the heavy gun', 'across the bridge', 'by the bridge house'],
  you: 110, // this near you, they go for you; or if you're less than half as far from them as it is
};
// the three signals, if that's what tonight is
export const callOn = () => (GS.obj && GS.obj.call) || null;
const open = C => C && !GS.obj.done;
export const callRuns = () => !!(open(callOn()) && GS.obj.call.on);
// a new one (objectives.js). i: the generator you're on, n: how many signals he's got; side and far: where the rush that's
// out comes from, and whether its generator is the one across the river
export const newCall = () => {
  GS.RUN.signals = 0;
  const gens = POST.gens.map(([x, y]) => ({ x, y, st: 'full' }));
  return {
    n: 0,
    i: 0,
    gens,
    p: 0,
    on: false,
    work: 0,
    late: false,
    wait: CALL.wait[0],
    side: CALL.sides[0],
    far: false,
  };
};
// the ones you aren't on: still to start, or run dry (draw-props.js, objective-update.js)
export const callGens = () => {
  const C = callOn();
  return C ? C.gens.filter((g, i) => i !== C.i && g.st !== 'gone') : [];
};
// it can be started: nothing more of the last rush to come, or they've found you already
const canStart = (C, SG) => !C.on && C.i < CALL.n && (C.late || !SG || SG.lull > 0 || !GS.queue.length);
export const callRate = () => (callOn() ? CALL.rate[Math.min(callOn().i, CALL.n - 1)] : 1);
export const callReady = () => {
  const C = callOn();
  return open(C) && GS.nightLive && !GS.nightDone && canStart(C, GS.RUN.sg);
};
// which way the next ones come, or the ones now
export const callSides = () => CALL.sides[Math.min(callOn().i, CALL.n - 1)];
// a rush is on its way: to the generator you're on
function rush(C) {
  C.side = callSides();
  C.far = C.gens[C.i].x > SPAN.cx;
}

// the quiet between the rushes (surges.js surgeLull): true when the next one's to come
export function callLull(SG, dt) {
  const C = callOn();
  if (!open(C)) return null; // (broken, or all three sent: the rest of the night comes as any other)
  if (C.go) {
    C.go = false;
    return true;
  }
  if (C.on) return false; // (this one's all out, and the signal still going: the next waits for its own)
  let about = 0;
  for (const e of GS.enemies)
    if (!e.dead && !e.dormant && (e.aw > 0 || e.los || d2(e.x, e.y, GS.P.x, GS.P.y) < (600 * GK) ** 2)) about++;
  if (about <= CALL.calm) C.wait -= dt;
  if (C.wait > 0) return false;
  C.late = true;
  C.wait = CALL.wait[1];
  rush(C);
  showStreak('They found you', 'Start the generator anyway · Hawk still needs the signal', true);
  return true;
}
// where the next of them comes from: out of sight, on the road from that side
export function callSpot(SG) {
  const C = callOn();
  if (!SG || !C) return null;
  const s = C.side,
    west = s.length > 1 ? Math.random() < 0.5 : s === 'w';
  for (let k = 0; k < 40; k++) {
    const x = (west ? rand(3, 9) : C.far ? rand(48, 55) : rand(35, 42)) * TILE,
      y = rand(25, 37) * TILE,
      tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE);
    if (x > cam.x - 24 && x < cam.x + viewW + 24 && y > cam.y - 24 && y < cam.y + viewH + 24) continue;
    if (d2(x, y, GS.P.x, GS.P.y) < 200 ** 2) continue;
    let ok = true;
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) if (isWall(tx + i, ty + j)) ok = false;
    if (ok && (reachPt(x, y) || riverBetween(x, GS.P.x))) return [x, y];
  }
  return null;
}
// whether one of them goes for the generator (objective-update.js objTarget): it's what they hear
export function callTarget(e) {
  const O = GS.obj;
  if (!O.call.on || riverBetween(e.x, O.x)) return null;
  const dp = d2(e.x, e.y, GS.P.x, GS.P.y),
    dg = d2(e.x, e.y, O.x, O.y);
  return dp < CALL.you ** 2 || dp * 4 < dg ? null : O;
}
// the way to it from anywhere, for the ones who can't see it
function wayTo(O) {
  const tx = Math.floor(O.x / TILE),
    ty = Math.floor(O.y / TILE),
    seeds = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!isWall(tx + i, ty + j)) seeds.push((ty + j) * MW + tx + i); // prettier-ignore
  O.flow = O.flow || new Uint16Array(MW * MH);
  dijk(O.flow, seeds, true);
}
function start(O, C) {
  C.on = true;
  C.p = C.work = 0;
  C.beat = C.pip = 0;
  C.wayT = 2;
  wayTo(O);
  sfx.genStart(O.x, O.y);
  sparks(O.x + 6, O.y - 12, [1, 0.8, 0.45], 5, 180);
  const late = C.late;
  C.late = false;
  if (!late) rush(C);
  C.go = !late && !!GS.queue.length; // (and that's the next rush on its way)
  if (!late)
    showStreak(
      `Signal ${C.n + 1} of ${CALL.n}`,
      `They heard it · they come ${C.far || C.side === 'w' ? 'along the road' : 'along the road and over the bridge'}`,
      true
    );
}
function sent(O, C) {
  C.gens[C.i].st = 'dry';
  C.n++;
  GS.RUN.signals = C.n;
  sfx.genStop(O.x, O.y);
  if (!onward(O, C)) return;
  if (C.n === C.i) radio(RADIO.signal[C.n - 1], 'Hawk', 2);
  showStreak(`Signal ${C.n} of ${CALL.n} sent`, `That one is out of fuel · the next is ${CALL.at[C.i]}`);
}
// broken (objective-update.js): that signal's lost
export function callBroke() {
  const O = GS.obj,
    C = O.call;
  C.gens[C.i].st = 'gone';
  if (onward(O, C)) showStreak('They broke the generator', `That signal is lost · the next is ${CALL.at[C.i]}`, true);
}
// to the next of them: false if that was the last, or there's no making it now
function onward(O, C) {
  C.on = false;
  C.p = C.work = 0;
  const left = CALL.n - C.i - 1;
  if (!left || C.n + left < CALL.ok) {
    if (C.gens[C.i].st === 'gone') O.hp = 0;
    finishObjective(callOk(), callWhy());
    return false;
  }
  const g = C.gens[++C.i];
  O.x = g.x;
  O.y = g.y;
  O.hp = O.max;
  O.hitT = -9;
  O.warnT = 0;
  C.at = false;
  C.end = undefined;
  C.wait = CALL.wait[C.i];
  return true;
}
// it's gone, or the sun's up: what he has to go by
export const callOk = () => GS.obj.call.n >= CALL.ok;
export const callWhy = () => `Hawk got ${GS.obj.call.n} of ${CALL.n} signals`;
// the last of them is dead, and the night isn't over while a signal is going out, or for a moment while one could
export function callHold(dt) {
  const C = callOn();
  if (!open(C) || GS.nightDone || !GS.nightLive) return false;
  if (C.on) return true;
  C.end = (C.end ?? CALL.last) - dt;
  return C.end > 0;
}
// you at it, and it running (objective-update.js)
export function tickCallNight(dt) {
  const O = GS.obj,
    C = O.call,
    P = GS.P;
  if (C.on) {
    const left = GS.queue.length || GS.enemies.some(e => !e.dead && e.type !== 'flower' && !e.dormant);
    C.hot = genHot();
    if (!C.hot) C.p += (dt / CALL.run[C.i]) * (left ? 1 : CALL.quick);
    if ((C.wayT -= dt) <= 0) {
      C.wayT = 2; // (doors broken, the bridge up or down: the way changes)
      wayTo(O);
    }
    if ((C.beat -= dt) <= 0) {
      C.beat = 0.1;
      sfx.genRun(O.x, O.y);
      // its exhaust, off the corner of the hood
      part({
        k: 2,
        x: O.x - 9 + rand(-1, 1),
        y: O.y - 13,
        vx: rand(-14, 4),
        vy: rand(-60, -38),
        life: rand(0.9, 1.5),
        max: 1.5,
        size: rand(0.34, 0.5),
        grow: 1.8,
        drag: 1.4,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: [0.74, 0.74, 0.76],
        al: 0.42,
        wind: 1,
      });
    }
    if ((C.pip -= dt) <= 0) {
      C.pip = 1.6;
      sfx.genPips(O.x, O.y, C.hot);
    }
    if (C.p >= 1) sent(O, C);
    return;
  }
  const at = Math.hypot(P.x - O.x, P.y - O.y) < 24 * GEN + (P.cr || P.r) + CALL.near,
    still = at && canStart(C, GS.RUN.sg) && Math.hypot(P.vx || 0, P.vy || 0) < 24 && !P.held && !(P.dashT > 0);
  C.at = at;
  C.work = clamp(C.work + (still ? dt / CALL.hold : -dt * 2), 0, 1);
  if (!still) return;
  workHand(O.x + 8, O.y, 16);
  if (Math.floor(C.work * 3) !== C.tug) {
    C.tug = Math.floor(C.work * 3);
    sfx.genTug(O.x, O.y);
  }
  if (C.work >= 1) start(O, C);
}
// how long till they find you, when it's worth saying
const found = C => (C.late || C.on || C.wait > 15 || !GS.queue.length ? 0 : Math.ceil(Math.max(0, C.wait)));
export function callText() {
  const O = GS.obj,
    C = O.call,
    hp = `generator ${Math.ceil((O.hp / O.max) * 100)}%`,
    w = found(C),
    dawn = C.end !== undefined && !C.on ? Math.ceil(Math.max(0, C.end)) : 0;
  if (C.on && C.hot) return `Signal breaking up · get them off it · ${hp}`; // (54 letters fit);
  if (C.on) return `Signal ${C.n + 1} of ${CALL.n} · ${Math.floor(C.p * 100)}% sent · ${hp}`;
  if (!canStart(C, GS.RUN.sg)) return `${C.n} of ${CALL.n} signals sent · ${hp}`;
  const go = `signal ${C.n + 1} of ${CALL.n}`;
  if (w && !dawn) return `Start the generator, ${go} · they come in ${w} s`;
  return `Start the generator for ${go} · ${dawn ? `dawn in ${dawn} s` : hp}`;
}
// over it, and where the next ones will come from, while there's time to do something about it (ui/markers.js)
export function callMarks() {
  const O = GS.obj,
    C = callOn();
  if (!open(C) || !callReady()) return [];
  const out = [
    {
      x: O.x,
      y: O.y - 10,
      low: true,
      col: '#9fe0a8',
      label: C.work > 0.02 ? 'STARTING' : C.at ? 'STAND STILL' : 'START THE GENERATOR',
      on: 'STAND HERE · START THE GENERATOR',
      ...(C.at ? { f: Math.max(0.01, C.work) } : null),
    },
  ];
  if (C.late || !GS.queue.length) return out;
  const s = callSides();
  // (it said NEXT · ALONG THE ROAD, and that read as where you should go)
  const from = x => out.push({ x: x * TILE, y: 30.5 * TILE, col: '#ff9a6a', label: 'ZOMBIES COME FROM HERE' });
  if (s.includes('w')) from(6);
  if (s.includes('e')) from(O.x > SPAN.cx ? 52 : SPAN.x1 + 2);
  return out;
}
// the bridge is worth a word from anywhere: this rush comes over it, or the next will (drawbridge.js)
export const callEast = () => open(callOn()) && callSides().includes('e') && GS.obj.x < SPAN.cx;

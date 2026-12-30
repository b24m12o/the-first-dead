/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The story, in scenes: the game's own people in the game's own places, a quarter of a minute at most, any key skips
// them (cine.js), and only where nothing is going on anyway.
//  - the opening: before the first night, at the crossroads on Main Street. You're on your knees over the last letter of
//    HELP with a roller. A helicopter comes up the street, its light finds the word, and it stops over it: you're up, back
//    a few steps off your letter, both arms going. It has seen you, and it can't put down; it turns away, and the convoy
//    says when it leaves: fifteen nights. You stay where you are, and others have heard it too
//  - the driver: the dawn you leave the quarry. He was sick at Main Street, and his medicine was behind a chained door
//    (deeds.js). Brought it: he's at work in the garage, welding steel along the truck. Left without it: he's buried
//    beside it, and the one who drives for him now is standing there
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { GARAGE, TILE, WH, WW, houses } from '../world/map.js';
import { solidPt } from '../world/nav.js';
import { R } from '../render/atlas.js';
import { viewH, viewW, zoomK } from '../render/sprites.js';
import { GK } from '../core/scale.js';
import { dust, part, sparks } from '../render/effects.js';
import { cam } from './state.js';
import { CINE, cinePlay, cutTo } from './cine.js';
import { SEARCH, heliVolume, startHeli, stopHeli } from './evac.js';
import { atTask } from './hands.js';
import { callTruck } from './journey.js';
import { onP, theRoller } from './sign.js';
import { RADIO, radio } from '../audio/radio.js';
import { sfx } from '../audio/sfx.js';
import { makeEnemy } from '../actors/enemies.js';
import { updateEnemy } from '../actors/enemy-ai.js';

const ease = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
// the picture comes up out of black, slower than it goes down between places
function fromBlack() {
  const f = $('fade');
  if (!f) return;
  f.style.transition = 'none';
  f.classList.add('on');
  void f.offsetWidth;
  f.style.transition = 'opacity 1.3s ease';
  f.classList.remove('on');
  setTimeout(() => (f.style.transition = ''), 1400);
}

export const openingDue = () => !!GS.RUN.journey && !GS.RUN.practice && !GS.RUN.resumed && !GS.meta.opened;
// seconds: the roller down; the helicopter from, over the sign, turning away and gone; your arms up and down; what the
// convoy has to say, the dead, and yours again
const OPEN = { up: 5.8, heli: [3.2, 8.9, 11.7, 15.2], wave: [7.7, 12.15], say: 10, dead: 13, end: 17.8 },
  // where it stops, from the crossroads: up and to the left, its nose to the word, so that neither it nor you are under it
  HOVER = { x: -104, y: -112, z: 215, a: 1.05 };
// the roller's way, by the second: across the stem and down it (as onP), and how high it's carried. Down one side of the
// stem and back, down the other; loaded again in the lid; and the last of it
const ROLL = [[0, 0.036, 0.6, 0], [0.62, 0.036, 0.78, 0], [1.16, 0.03, 0.57, 0], [1.76, -0.036, 0.8, 0], [2.26, -0.036, 0.62, 0], [2.52, 0.12, 0.68, 1], [2.78, 0.31, 0.75, 0], [3.08, 0.31, 0.82, 0], [3.36, 0.31, 0.75, 0], [3.6, 0.17, 0.74, 1], [3.86, 0.036, 0.74, 0], [4.36, 0.036, 0.9, 0], [4.78, 0.02, 0.72, 0], [5.3, -0.036, 0.9, 0], [5.75, -0.036, 0.79, 0]]; // prettier-ignore
export function openingScene(after) {
  const P = GS.P,
    [px, py] = onP(0, 1),
    rl = theRoller(),
    A = Math.PI / 2 + 0.16, // (the way you face, over it: down the picture, so your hands are in the open)
    f = [Math.cos(A), Math.sin(A)],
    r = [-f[1], f[0]],
    come = []; // who heard it
  [P.x, P.y] = onP(0.25, 0.42);
  P.aimA = P.bodyA = P.moveA = A;
  P.kneel = 1;
  P.walks = true; // (on your own feet in this one: fig3d.js)
  P._slg = 1; // (the gun's away on your back)
  GS.RUN.opened = true; // (the first night's own line on the radio is said here)
  $('hint').classList.remove('show');
  fromBlack();
  // the stem of the P gone over again, down to its foot: wet, and whiter than the
  // coat under it. Laid where the roller's been, as it gets there, a sleeve's width at a time
  const dab = (u, v, s) => {
      const [x, y] = onP(u, v);
      GS.decals.push({ reg: R.painted, x, y, rot: -0.07 + (Math.round(v * 97) % 2) * Math.PI, s, tint: [0.7, 0.68, 0.6, 0.42], emit: [0, 0, 0], life: 900, max: 900 }); // prettier-ignore
    },
    side = [0.55, 0.55], // (how far down each side of it is done)
    lay = (i, v) => {
      for (; side[i] < v - 0.03; side[i] += 0.03) dab(i ? 0.036 : -0.036, side[i] + 0.03, 0.25);
    };
  for (const v of [0.44, 0.47, 0.5, 0.53, 0.93, 0.96]) dab(0, v, 0.34);
  const roll = (t, dt) => {
      if (!rl) return;
      const n = ROLL.length - 1,
        on = t < OPEN.up,
        i = Math.max(
          0,
          ROLL.findIndex((q, k) => k === n || t < ROLL[k + 1][0])
        ),
        a = ROLL[Math.min(i, n - 1)],
        b = ROLL[Math.min(i + 1, n)],
        k = ease(a[0], b[0], t),
        up = lerp(a[3], b[3], k),
        // letting go of it, off your knees
        go = ease(OPEN.up, OPEN.up + 0.35, t),
        rise = ease(OPEN.up + 0.15, OPEN.up + 0.95, t);
      if (on) {
        const u = lerp(a[1], b[1], k),
          v = lerp(a[2], b[2], k);
        [rl.x, rl.y] = onP(u, v);
        if (up < 0.02 && u < 0.05) lay(u > 0 ? 1 : 0, v);
      }
      // its handle toward your shoulder, flatter the further off it is
      const ahead = (rl.x - P.x) * f[0] + (rl.y - P.y) * f[1],
        across = (rl.x - P.x) * r[0] + (rl.y - P.y) * r[1],
        far = clamp((ahead - 6) / 15, 0, 1),
        sh = [P.x + r[0] * 7 + f[0] * (3 + 6 * far), P.y + r[1] * 7 + f[1] * (3 + 6 * far)],
        d = Math.hypot(sh[0] - rl.x, sh[1] - rl.y);
      if (on) rl.a += angDiff(rl.a, Math.atan2(sh[1] - rl.y, sh[0] - rl.x)) * (t > 0.02 ? Math.min(1, dt * 16) : 1);
      rl.lift = on ? clamp(Math.atan2(13, d), 0.3, 0.85) : Math.max(0, rl.lift - dt * 3.2); // (let go of, it drops flat)
      rl.z = on ? 3.2 * up : 0;
      const c = Math.cos(rl.lift),
        ax = [Math.cos(rl.a) * c, Math.sin(rl.a) * c, Math.sin(rl.lift)],
        hand = [rl.x + ax[0] * 7, rl.y + ax[1] * 7, rl.z + 1 + ax[2] * 7];
      if (rise >= 1) return void (P.task = null);
      // your weight goes out over it with each push and comes back with the pull, on the hand you've planted
      atTask(P, {
        R: hand,
        L: [P.x + f[0] * 11 - r[0] * 11, P.y + f[1] * 11 - r[1] * 11, 0.9],
        onR: { k: go > 0.3 ? 'open' : 'bar', b: ax.map(v => -v), a: [f[0] - 0.3 * r[0], f[1] - 0.3 * r[1], -0.3], wa: 0.5 },
        onL: { k: 'flat', b: [r[0], r[1], 0], a: [f[0] - 0.3 * r[0], f[1] - 0.3 * r[1], 0], wa: 0.1 },
        kr: 1 - go,
        kl: 1 - ease(OPEN.up + 0.2, OPEN.up + 0.6, t),
        lean: lerp(0.1, 0.62, far) * (1 - rise),
        side: 0.05 * clamp(across / 12, -1, 1) * (1 - rise),
        turn: (0.12 - 0.34 * far) * (1 - rise),
        look: (0.5 * Math.atan2(across, Math.max(8, ahead)) - 0.12 + 0.34 * far) * (1 - rise),
        nod: 0.75 - 0.6 * ease(OPEN.up - 0.3, OPEN.up + 0.4, t),
        out: 0.5,
      }); // prettier-ignore
      P.task.w = 1;
    },
    // up off it, and back a few steps, your eyes on what's coming: the word's to be read, and you were standing on it
    [ox, oy] = onP(1.02, 0.5),
    stepOff = (t, dt) => {
      const dx = ox - P.x,
        dy = oy - P.y,
        d = Math.hypot(dx, dy),
        v = t > OPEN.up + 0.8 && d > 0.4 ? Math.min(24, 5 * d, 60 * (t - OPEN.up - 0.75)) : 0;
      P.vx = d > 0.01 ? (dx / d) * v : 0;
      P.vy = d > 0.01 ? (dy / d) * v : 0;
      P.x += P.vx * dt;
      P.y += P.vy * dt;
    },
    // both arms up over your head, in till they cross and thrown out wide, over and over: anyone can read that from the
    // air. Each arm goes from the shoulder: the elbow gives as it comes in and is thrown straight going out, the forearm a
    // moment behind the upper arm and the hand behind that. The right's up first and always a little ahead, no two
    // waves are quite alike, and your knees and your weight go with them. As it turns away, harder and quicker; and then
    // they come down, the left first
    wave = t => {
      if (t < OPEN.wave[1] + 1.2) P._slT = GS.time; // (the gun stays on your back till there's something to point it at)
      const [w0, w1] = OPEN.wave,
        A = P._arm,
        s = t - w0;
      if (s < 0 || t > w1 + 1.7) return;
      const c = Math.cos(P.bodyA),
        n = Math.sin(P.bodyA),
        turned = OPEN.heli[2] - 0.3, // (you see it's going)
        beats = q => q * 6.6 + 1.7 * Math.max(0, q + w0 - turned), // (how far on you are: a wave's 2 PI)
        size = b =>
          1 + 0.13 * Math.sin(b * 0.31 + 1) + 0.09 * Math.sin(b * 0.83) + 0.12 * ease(turned, turned + 0.4, t),
        done = ease(w1, w1 + 1.3, t),
        // one arm: how it lies, and so the elbow, the hand, and how the hand's turned
        arm = side => {
          const q = s - (side > 0 ? 0 : 0.1),
            up = ease(side > 0 ? 0 : 0.14, side > 0 ? 0.62 : 0.8, s),
            down = ease(side > 0 ? w1 + 0.4 : w1, side > 0 ? w1 + 1.2 : w1 + 0.85, t),
            k = up * (1 - down),
            going = ease(0.45, 0.95, s) * (1 - ease(w1 - 0.2, w1 + 0.4, t)),
            b = beats(q) - 2.6,
            in_ = o => 0.5 + (0.5 * Math.sin(b - o) + 0.07 * Math.sin(2 * (b - o))) * size(b) * going,
            // out from your side and up, 0 hanging; and the elbow's bend, on over your head
            th = lerp(0.13, lerp(1.72, 2.62, in_(0)), k),
            be = lerp(0.12, lerp(0.16, 1.12, in_(0.55)), k),
            // on the way up or down the forearm's bent forward of you
            fw = 1.15 * Math.sin(Math.PI * up) * (1 - down) + 0.75 * Math.sin(Math.PI * down) + 0.22,
            ahead = 0.24 + (side > 0 ? 0.13 : -0.05) * k,
            flop = 0.42 * going * Math.cos(b - 1.1),
            S = A ? (side > 0 ? A.R : A.L) : [P.x - n * side * 7, P.y + c * side * 7, 34],
            to = (a, f) => {
              const g = Math.cos(f),
                o = side * Math.sin(a) * g,
                h = Math.sin(f);
              return [c * h - n * o, n * h + c * o, -Math.cos(a) * g];
            },
            u = to(th, ahead * Math.min(1, k * 1.5)),
            f = to(th + be, fw * (1 - k) + ahead * k),
            el = S.map((v, i) => v + u[i] * (A ? A.u : 9)),
            at = el.map((v, i) => v + f[i] * (A ? A.f : 8));
          return { at, el, on: { k: k > 0.5 ? 'open' : 'loose', b: [lerp(c, n * side, k), lerp(n, -c * side, k), 0.05], a: to(th + be - flop, 0.1), wa: 0.35 } }; // prettier-ignore
        },
        R = arm(1),
        L = arm(-1),
        on = ease(0.3, 0.9, s) * (1 - ease(w1 - 0.1, w1 + 0.7, t)),
        b = beats(s) - 2.6;
      atTask(P, {
        R: R.at,
        L: L.at,
        elR: R.el,
        elL: L.el,
        onR: R.on,
        onL: L.on,
        kr: ease(0, 0.16, s) * (1 - ease(w1 + 1.05, w1 + 1.35, t)),
        kl: ease(0, 0.16, s) * (1 - ease(w1 + 1.05, w1 + 1.35, t)),
        // (down in your knees as they go out, up tall as they come in; from one foot to the other every other wave)
        dip: on * (0.045 - 0.04 * Math.sin(b - 0.3)) + 0.05 * Math.sin(Math.PI * ease(0, 0.5, s)),
        sway: on * 0.075 * Math.sin(b * 0.5 + 0.4),
        side: -on * 0.075 * Math.sin(b * 0.5 + 0.1),
        turn: on * 0.1 * Math.sin(b * 0.5 - 0.5),
        look: -on * 0.08 * Math.sin(b * 0.5 - 0.5),
        lean: on * (-0.05 - 0.035 * Math.sin(b)) + 0.09 * done,
        nod: -0.3 * ease(0, 0.6, s) * (1 - done) + 0.12 * done * (1 - ease(OPEN.dead, OPEN.dead + 0.4, t)),
        out: 0.5,
      });
      P.task.w = 1;
    },
    look = (a, dt) => {
      P.aimA += angDiff(P.aimA, a) * Math.min(1, dt * 3.5);
      P.bodyA = P.aimA;
    };
  let was = 0,
    lx = WW / 2 - 620,
    ly = WH / 2 + 10;
  // the helicopter: up the street from the west, slowing, its nose swung round to the word; hung there; and away, on the
  // way it was going
  const fly = (t, dt) => {
    const H = GS.flyby,
      [t0, t1, t2, t3] = OPEN.heli,
      far = Math.max(0, 1 - (t - t0) / (t1 - t0)) ** 2.3,
      off = clamp((t - t2) / (t3 - t2), 0, 1) ** 2.2,
      hung = ease(t1 - 1, t1, t) * (1 - ease(t2, t2 + 1, t));
    H.hx = WW / 2 + HOVER.x - 1050 * far + 1050 * off + hung * 5 * Math.sin(t * 1.3);
    H.hy = WH / 2 + HOVER.y + 150 * far - 620 * off + hung * 4 * Math.sin(t * 1.9);
    H.z = HOVER.z + 40 * far + 110 * off + hung * 5 * Math.sin(t * 1.6);
    H.ha = lerp(-0.14, HOVER.a, ease(t1 - 2.4, t1 + 0.3, t)) - (HOVER.a + 0.55) * ease(t2 - 0.4, t2 + 1.9, t);
    // its light: up the road ahead of it, along the word a letter at a time, and on you; then off with it
    const [tx, ty] = t < t1 - 2.3 ? [Math.min(H.hx + 300, WW / 2 - 130), WH / 2 + 8] : t < t1 - 0.4 ? [WW / 2 + lerp(-95, 92, ease(t1 - 2.3, t1 - 0.6, t)), WH / 2 + 4] : t < t2 + 0.3 ? [WW / 2 + 28, WH / 2 + 2] : [H.hx + 170, H.hy - 60]; // prettier-ignore
    lx += (tx - lx) * (1 - Math.exp(-dt * 5));
    ly += (ty - ly) * (1 - Math.exp(-dt * 5));
    const k = 1 - ease(t2 + 0.6, t2 + 2.4, t);
    GS.sceneLit = [[lx, ly, SEARCH.r * GK * (1.3 + 0.55 * hung), 1.9 * k, 1.95 * k, 2.05 * k], [lx, ly, SEARCH.r * GK * (0.7 + 0.4 * hung), 1.1 * k, 1.13 * k, 1.2 * k]]; // prettier-ignore
    // what it blows up off the street, out from under it
    if (Math.random() < dt * 34 * hung) {
      const a = rand(0, 2 * Math.PI),
        r = rand(20, 120);
      part({ k: 2, x: H.hx + 45 + Math.cos(a) * r, y: H.hy + 90 + Math.sin(a) * r * 0.7, vx: Math.cos(a) * rand(160, 330), vy: Math.sin(a) * rand(120, 240), life: rand(0.8, 1.5), max: 1.5, size: rand(0.6, 1.1), grow: 1.5, drag: 1.3, rot: rand(0, 6), vr: rand(-2, 2), c: [0.4, 0.39, 0.36], low: true }); // prettier-ignore
    }
    heliVolume();
    if (t >= t3) {
      stopHeli();
      GS.flyby = GS.sceneLit = null;
    }
  };
  cinePlay({
    x: px + 6,
    y: py - 12,
    whole: true,
    zoom: 2.3,
    key: 'opening',
    name: 'Fifteen nights',
    sub: 'Main Street, Dead Acre',
    reveal: OPEN.dead + 1,
    end: OPEN.end,
    steps: [
      [OPEN.heli[0], () => ((GS.flyby = { hx: -900, hy: 0, z: 255, ha: 0, t: 0, land: 1e9 }), startHeli())],
      [OPEN.say, () => radio(RADIO.n1, null, 2, { cine: true })],
      [
        OPEN.dead,
        () => {
          for (let i = 0; i < 3; i++) {
            const e = makeEnemy('skitter', WW / 2 + [440, 496, 478][i], WH / 2 + [-22, 14, 52][i]);
            if (e.run) {
              e.run = false; // (walkers: one that ran was on you before it was yours to fight)
              e.sp /= 2.5;
            }
            e.aw = 9;
            e.emerge = 1;
            e.face = e.a = Math.PI;
            come.push(e);
          }
          sfx.growl(come[0].x, come[0].y);
        },
      ],
    ],
    onTick: t => {
      const dt = Math.max(0, t - was);
      was = t;
      P.kneel = 1 - ease(OPEN.up + 0.1, OPEN.up + 0.9, t);
      roll(t, dt);
      stepOff(t, dt);
      wave(t);
      const H = GS.flyby;
      if (H) fly(t, dt);
      if (come.length)
        look(Math.atan2(come[0].y - P.y, come[0].x - P.x), dt * ease(OPEN.dead + 0.25, OPEN.dead + 0.8, t));
      else if (H && t > OPEN.up + 0.4) look(Math.atan2(H.hy - 0.35 * H.z - P.y, H.hx + 60 - P.x), dt);
      for (const e of come) updateEnemy(e, dt, P);
      // from over your shoulder, up and out till the whole word can be read, and what's stopped over it; then to what's
      // coming down the street
      const out = ease(OPEN.up - 0.2, OPEN.up + 2.7, t),
        up = ease(OPEN.up + 0.6, OPEN.heli[1], t) * (1 - ease(OPEN.heli[2] + 0.4, OPEN.dead + 1, t)),
        far = ease(OPEN.dead - 0.2, OPEN.dead + 1.6, t) - ease(OPEN.end - 1.3, OPEN.end, t);
      CINE.zoom = lerp(2.3, 1, out) - 0.07 * up + 0.15 * far;
      cam.cine.x = lerp(px + 6, WW / 2 + 12, out) + far * 150;
      cam.cine.y = lerp(py - 12, WH / 2 - 14, out) - 34 * up + far * 20;
    },
    onEnd: () => {
      P.walks = false;
      P.vx = P.vy = 0;
      stopHeli();
      GS.flyby = GS.sceneLit = null;
      lay(0, 0.92);
      lay(1, 0.92);
      if (rl) rl.lift = rl.z = 0;
      P.task = null;
      GS.meta.opened = 1;
      after();
    },
  });
  // (the picture's on you from its first frame: it swung over from where a run starts, as it came up out of black)
  zoomK(CINE.zoom);
  cam.lx = cam.cine.x - P.x;
  cam.ly = cam.cine.y - P.y;
  cam.x = cam.cine.x - viewW / 2;
  cam.y = cam.cine.y - viewH / 2;
  cam.vx = cam.vy = 0;
}

// ---- the driver ----
// his grave, on the free ground beside the garage, there from when you come to the quarry
let grave = null;
export function digGrave() {
  grave = null;
  const G = GARAGE;
  if (!G) return;
  const free = (x, y) => [-26, 0, 26].every(u => [-14, 8].every(v => !solidPt(x + u, y + v)));
  for (const [
    tx,
    ty,
  ] of [[G.x + G.w + 2.3, G.y + G.h - 0.4], [G.x - 2.3, G.y + G.h - 0.4], [G.x + G.w + 2.3, G.y + G.h + 0.8], [G.x - 2.3, G.y + G.h + 0.8], [G.x + G.w + 1, G.y + G.h + 2], [G.x - 1, G.y + G.h + 2]]) // prettier-ignore
    if (free(tx * TILE, ty * TILE)) {
      grave = { kind: 'dug', x: tx * TILE, y: ty * TILE, a: Math.PI / 2 - 0.05, fixed: true };
      GS.decor.push(grave);
      return;
    }
}
// as soon as it's quiet: nobody on you, no card up, nothing being said. If it never is, it's only said
export function driverScene(lived, wait = 0) {
  const line = lived ? RADIO.deed.driverOk : RADIO.deed.driverLost,
    go = () => {
      if (!GS.nightDone || !GS.RUN.moveOut) return;
      const quiet = GS.state === 'play' && !(GS.radioT > 0) && !GS.P.held && !GS.enemies.some(e => !e.dead && d2(e.x, e.y, GS.P.x, GS.P.y) < 420 ** 2); // prettier-ignore
      if (GARAGE && !GARAGE.open && quiet && (lived || grave)) return lived ? weldScene(line) : graveScene(line);
      if (wait > 14 || !GARAGE || GARAGE.open || !(lived || grave)) return radio(line, null, 2, { story: true });
      driverScene(lived, wait + 0.5);
    };
  GS.later.push({ t: wait ? 0.5 : 1.6, fn: go });
}
// a scene somewhere else on the map: through black, there and back
function away(at, C) {
  if (!GS.truck) callTruck(); // (the garage's truck, and who's in there with it)
  const D = GS.truck.driver,
    home = { x: D.x, y: D.y, bodyA: D.bodyA },
    land = cutTo(at);
  let was = 0,
    there = false,
    going = false;
  cinePlay({
    ...C,
    x: GS.P.x,
    y: GS.P.y,
    whole: true,
    steps: [
      [
        CUT,
        () => {
          there = true;
          cam.cine = { x: at[0], y: at[1] };
          GS.ear = cam.cine;
          CINE.zoom = C.zoom;
          land();
        },
      ],
      ...C.steps(D),
    ],
    zoom: 1,
    onTick: t => {
      const dt = Math.max(0, t - was);
      was = t;
      D.aimA = D.bodyA;
      if (there) C.onTick(t - CUT, dt, D);
      if (!going && t > C.end - CUT) {
        going = true;
        $('fade').classList.add('on');
      }
    },
    onEnd: () => {
      C.onEnd(D);
      GS.seeIn = 0;
      GS.sceneLit = null;
      GS.ear = null;
      D.workAt = null;
      Object.assign(D, home, { kneel: 0, bow: 0, _slg: 0 });
      CINE.zoom = 1;
      cutTo(null, true);
    },
  });
}
const CUT = 0.5;
const said = line => {
  // (first, whatever else is waiting to be said)
  radio(line, null, 2, { cine: true });
  GS.radioQ.unshift(GS.radioQ.pop());
};
// (the garage's roof, off or on at once: it's black between)
const roofed = k => houses.forEach(o => o.garage && (o.fade = k));
// two plates on a pair of timbers beside the truck, and him down on a knee over them: the rod in his right hand, and in his
// left the shield he holds before his face while it's struck. A run of it, the shield down to look it over, the rest of
// the seam, and then he sits up off it
const WELD = {
  run: [[-9, 2.6, 0.08, 0.52], [5.1, 7.9, 0.52, 1]], // when the arc's struck, till when, and how far along the seam it goes
  seam: 20,
  end: 11.8,
}; // prettier-ignore
function weldScene(line) {
  const G = GARAGE,
    at = [G.tx + 55, G.ty + 2], // where he is
    A = Math.PI / 2 + 0.06, // facing down the picture: his hands and the seam are in the open
    f = [Math.cos(A), Math.sin(A)],
    r = [-f[1], f[0]],
    // a place from him: ahead, to his right, up
    W = (a, b, z) => [at[0] + f[0] * a + r[0] * b, at[1] + f[1] * a + r[1] * b, z],
    mix = (a, b, k) => [0, 1, 2].map(i => lerp(a[i], b[i], k)),
    [lx, ly] = W(19, -2.5, 0),
    // along the seam, 0 at his left to 1 at his right (he draws it toward him, and so it's in sight behind the rod)
    seam = k => {
      const u = (0.5 - k) * WELD.seam;
      return [lx + Math.cos(A - Math.PI / 2) * u, ly + Math.sin(A - Math.PI / 2) * u, 4.35];
    },
    lap = { kind: 'lap', x: lx, y: ly, a: A - Math.PI / 2, fixed: true, ord: -30 },
    set = { kind: 'weldset', x: G.tx + 38, y: G.ty - 36, a: 1.15, fixed: true, ord: 0 },
    rod = { kind: 'welder', x: 0, y: 0, a: 0, lift: 0.8, z: 5, fixed: true, ord: 1 },
    shield = { kind: 'shield', x: 0, y: 0, a: A, lift: 0.8, z: 20, fixed: true, ord: 8 },
    cable = { kind: 'cable', x: lx, y: ly, pts: [], fixed: true, ord: -28 },
    beads = [],
    gear = [lap, set, cable, rod, shield],
    // the cable's way over the floor, from the set to by his right knee
    way = [[set.x + 5, set.y + 4, 4], [set.x + 8, set.y + 10, 0], [set.x + 1, set.y + 20, 0], [at[0] - 23, at[1] - 9, 0], [at[0] - 25, at[1] + 2, 0]], // prettier-ignore
    laid = [];
  for (let i = 0; i + 1 < way.length; i++)
    for (let u = 0; u < 1; u += 0.125) {
      const q = [way[Math.max(0, i - 1)], way[i], way[i + 1], way[Math.min(way.length - 1, i + 2)]];
      laid.push([0, 1, 2].map(j => Math.max(0, 0.5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * u + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * u * u + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * u * u * u)))); // prettier-ignore
    }
  let next = 0,
    arc = 0;
  const bead = (k, hot) => {
      for (let u; (u = beads.length * 0.042) <= k; ) {
        const [x, y, z] = seam(u),
          b = { kind: 'bead', x, y, z: z - 0.1, a: A - Math.PI / 2, hot, fixed: true, ord: -29 };
        beads.push(b);
        GS.decor.push(b);
      }
    },
    pose = (t, dt, D) => {
      const run = WELD.run.find(q => t >= q[0] && t < q[1]),
        k = run
          ? lerp(run[2], run[3], (t - Math.max(0, run[0])) / (run[1] - Math.max(0, run[0])))
          : t < WELD.run[1][0]
            ? 0.52
            : 1,
        // the shield: down to look, up again, and down for good; the look at it; and sat up off it
        up = 1 - ease(2.95, 3.5, t) * (1 - ease(4.2, 4.75, t)) - ease(8.2, 8.8, t),
        see = ease(3.1, 3.7, t) * (1 - ease(4.1, 4.6, t)) + 0.7 * ease(8.3, 8.8, t) * (1 - ease(9.2, 9.8, t)),
        rest = ease(9, 9.9, t),
        // the rod off the work: lifted clear while he looks, tapped to strike it again
        off = ease(2.6, 2.85, t) * (1 - ease(4.6, 4.95, t)) + ease(7.9, 8.2, t),
        tap = Math.exp(-(((t - 5) / 0.05) ** 2)),
        wv = run ? 1 : 0,
        S = seam(k),
        along = 0.5 - k; // (how far to his left)
      D.x = at[0];
      D.y = at[1];
      D.bodyA = A;
      D.kneel = 1;
      D._slg = 1; // (nothing else in their hands)
      // the rod, leant over the way it's going, its tip worked from side to side across the joint
      const w = 0.35 * Math.sin(t * 17) * wv,
        tip = mix([S[0] + f[0] * w, S[1] + f[1] * w, S[2] + 0.5 + 0.8 * tap], W(15 - 2 * rest, 4, 9 + 2 * rest), off);
      [rod.x, rod.y, rod.z] = tip;
      rod.a = A + lerp(2.25, 2.0, off) + 0.25 * along;
      rod.lift = lerp(0.85, 0.5, off) + 0.02 * Math.sin(t * 5);
      const c = Math.cos(rod.lift),
        ax = [Math.cos(rod.a) * c, Math.sin(rod.a) * c, Math.sin(rod.lift)], // (from its tip to its grip)
        gr = [0, 1, 2].map(i => rod[i ? (i > 1 ? 'z' : 'y') : 'x'] + ax[i] * 8.4);
      // the shield, square before his face and tipped as his head is; or down by his left knee
      const nod = 0.72 - 0.12 * see - 0.35 * rest,
        H = D._head || W(9, 0, 30),
        held = [H[0] + f[0] * 6.4 - r[0] * 0.6, H[1] + f[1] * 6.4 - r[1] * 0.6, H[2] - 3.2],
        low = W(11, -11, 10),
        g = mix(low, held, up),
        out = Math.sin(Math.PI * up) * 2.5;
      shield.x = g[0] - r[0] * out + f[0] * out;
      shield.y = g[1] - r[1] * out + f[1] * out;
      shield.z = g[2];
      shield.a = A - 0.75 * (1 - up);
      shield.lift = lerp(0.3, Math.PI / 2 - nod, up);
      const sc = Math.cos(shield.lift),
        sx = [Math.cos(shield.a) * sc, Math.sin(shield.a) * sc, Math.sin(shield.lift)];
      atTask(D, {
        R: gr,
        L: [shield.x, shield.y, shield.z],
        onR: { k: 'bar', b: ax.map(v => -v), a: [f[0] - 0.4 * r[0], f[1] - 0.4 * r[1], -0.2], wa: 0.5 },
        onL: { k: 'bar', b: sx, a: [f[0] * 0.7 + r[0] * 0.7, f[1] * 0.7 + r[1] * 0.7, 0], wa: 0.4 },
        lean: 0.22 + 0.12 * see - 0.3 * rest + 0.012 * Math.sin(t * 1.9),
        side: -0.06 * along,
        turn: -0.12 * along,
        look: -0.35 * along + see * 0.25 * Math.sin((t - 3.2) * 2.6) + 0.95 * ease(9.9, 10.5, t),
        nod,
        out: 0.45 - 0.35 * off,
      });
      D.task.w = 1;
      if (run || t < 0) bead(k, 1);
      for (const b of beads) b.hot *= Math.exp(-dt * (b.hot > 0.5 ? 1.5 : 0.8));
      // (off the floor by his knee, up to the holder's end)
      const e = [0, 1, 2].map(i => gr[i] + ax[i] * 2.4),
        z0 = way[way.length - 1];
      const c1 = [z0[0] - 1, z0[1] + 11, 0],
        c2 = [e[0] + ax[0] * 1.5 - 3, e[1] + 8, 1]; // (hanging from it, and so round on to the floor)
      cable.pts = laid.concat(Array.from({ length: 13 }, (_, n) => {
        const u = n / 12,
          v = 1 - u;
        return [0, 1, 2].map(i => Math.max(0, v ** 3 * z0[i] + 3 * v * v * u * c1[i] + 3 * v * u * u * c2[i] + u ** 3 * e[i]));
      })); // prettier-ignore
      return { on: !!run || tap > 0.5, tip };
    };
  away([G.tx + 44, G.ty + 14], {
    zoom: 2.3,
    name: 'The driver lived',
    sub: 'You brought him his medicine',
    reveal: 5.2,
    end: WELD.end,
    steps: D => [
      [
        CUT,
        () => {
          GS.decor.push(...gear);
          bead(WELD.run[0][2], 0);
          pose(0, 0, D);
          GS.seeIn = 1;
          roofed(0);
        },
      ],
      [3, () => said(line)],
    ],
    onTick: (t, dt, D) => {
      const { on, tip } = pose(t, dt, D);
      if (t >= next) {
        next = t + rand(0.03, 0.07);
        arc = on ? rand(0.5, 1) : 0;
        if (on) {
          sparks(tip[0], tip[1], [2.6, 1.9, 1], 1, 50, rand(0.3, 2.8), 0.7, 5);
          if (Math.random() < 0.4) dust(tip[0], tip[1] - 4, 1, 9, 0.3, 1.5, [0.42, 0.44, 0.48]); // (its smoke)
          sfx.weld(tip[0], tip[1]);
        }
      }
      rod.arc = arc;
      // (a lamp hung over the bench; and the arc's own light, on all of it)
      GS.sceneLit = [
        [at[0] + 14, at[1] - 26, 190, 0.62, 0.5, 0.34],
        [tip[0], tip[1], 210, 0.75 * arc, 1.05 * arc, 1.7 * arc],
      ];
    },
    onEnd: D => {
      GS.decor = GS.decor.filter(d => !gear.includes(d) && !beads.includes(d));
      D.task = D._head = null;
      GS.sceneLit = null;
      roofed(1);
    },
  });
}
function graveScene(line) {
  const g = grave;
  away([g.x + 6, g.y - 6], {
    zoom: 2,
    name: 'The driver died',
    sub: 'You left without his medicine',
    reveal: 4.6,
    end: 10.5,
    steps: () => [
      [CUT, () => (GS.seeIn = 2)], // (only them, not the garage)
      [2.2, () => said(line)],
    ],
    onTick: (t, dt, D) => {
      D.x = g.x + 5;
      D.y = g.y + 47;
      D.bodyA = -Math.PI / 2 - 0.08;
      D._slg = 1;
      D.bow = 1 - ease(7.4, 8.6, t);
      // (it's barely light yet: enough to see by till the sun's up)
      const dim = 0.34 * (1 - ease(3, 7, t));
      GS.sceneLit = [[g.x, g.y + 14, 210, dim, dim, dim * 1.15]];
      cam.cine.y = g.y - 6 + 10 * ease(0, 9, t);
      CINE.zoom = 2 - 0.25 * ease(0, 9.5, t);
    },
    onEnd: () => {},
  });
}

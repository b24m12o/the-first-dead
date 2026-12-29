/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The story, in scenes: the game's own people in the game's own places, a quarter of a minute at most, any key skips
// them (cine.js), and only where nothing is going on anyway.
//  - the opening: before the first night, at the crossroads on Main Street. You're on your knees over the last letter of
//    HELP with a roller. A helicopter comes over, its light finds the word, and it goes on; but the convoy has seen the
//    sign, and says when it leaves: fifteen nights. And others have heard it too
//  - the driver: the dawn you leave the quarry. He was sick at Main Street, and his medicine was behind a chained door
//    (deeds.js). Brought it: he's at work in the garage, welding steel along the truck. Left without it: he's buried
//    beside it, and the one who drives for him now is standing there
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { GARAGE, TILE, WH, WW, houses } from '../world/map.js';
import { solidPt } from '../world/nav.js';
import { R } from '../render/atlas.js';
import { GK, TILT } from '../core/scale.js';
import { sparks } from '../render/effects.js';
import { cam } from './state.js';
import { CINE, cinePlay, cutTo } from './cine.js';
import { SEARCH, heliVolume, startHeli, stopHeli } from './evac.js';
import { workHand } from './hands.js';
import { callTruck, tellTruck } from './journey.js';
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
// seconds: the roller down, the helicopter from and to, what it has to say, the dead, and yours again
const OPEN = { up: 4.3, heli: [3, 10.6], say: 6.4, dead: 9.8, end: 14.6 };
export function openingScene(after) {
  const P = GS.P,
    [px, py] = onP(0, 1),
    rl = theRoller(),
    come = []; // who heard it
  P.x = px + 11;
  P.y = py + 7;
  P.aimA = P.bodyA = P.moveA = -Math.PI / 2;
  P.kneel = 1;
  P._slg = 1; // (the gun's away on your back)
  GS.RUN.opened = true; // (the first night's own line on the radio is said here)
  $('hint').classList.remove('show');
  fromBlack();
  P._wk = { fr: 1, off: 0, z: 0 }; // (and a hand at it already)
  // the stem of the P gone over again, the foot of it done and the rest coming down to meet it: wet, and whiter than the
  // coat under it
  const dab = v => {
    const [x, y] = onP(0, v);
    GS.decals.push({ reg: R.painted, x, y, rot: -0.07 + (Math.round(v * 97) % 2) * Math.PI, s: 0.34, tint: [0.7, 0.68, 0.6, 0.42], emit: [0, 0, 0], life: 900, max: 900 }); // prettier-ignore
  };
  for (let v = 0.86; v < 0.98; v += 0.03) dab(v);
  let laid = 0;
  const DABS = 13,
    lay = n => {
      for (; laid < n; laid++) dab(0.48 + 0.03 * laid);
    },
    roll = (t, dt) => {
      if (!rl) return;
      const on = t < OPEN.up,
        k = clamp((t - 0.2) / (OPEN.up - 0.9), 0, 1);
      if (on) {
        // up and down, a little nearer you each time
        const v = 0.58 + 0.11 * k + 0.1 * Math.sin(t * 4.6) * (1 - ease(OPEN.up - 0.7, OPEN.up - 0.2, t));
        [rl.x, rl.y] = onP(0.03 * Math.sin(t * 1.7), v);
        rl.a = Math.atan2(P.y - 4 - rl.y, P.x - 7 - rl.x); // (its handle toward your shoulder)
        workHand(rl.x + Math.cos(rl.a) * 6.2, rl.y + Math.sin(rl.a) * 6.2, 4.4);
      }
      rl.lift = lerp(rl.lift, on ? 0.5 : 0, on ? 1 : Math.min(1, dt * 9)); // let go of, it drops flat
      if (rl.lift < 0.01) rl.lift = 0;
      lay(Math.round(k * DABS));
    },
    look = (a, dt) => {
      P.aimA += angDiff(P.aimA, a) * Math.min(1, dt * 3.5);
      P.bodyA = P.aimA;
    };
  let was = 0;
  cinePlay({
    x: px + 6,
    y: py,
    whole: true,
    zoom: 2.3,
    key: 'opening',
    name: 'Fifteen nights',
    sub: 'Main Street, Dead Acre',
    reveal: OPEN.dead + 1,
    end: OPEN.end,
    steps: [
      [OPEN.heli[0], () => ((GS.flyby = { hx: -900, hy: 0, z: 240, ha: 0, t: 0, land: 1e9 }), startHeli())],
      [OPEN.say, () => radio(RADIO.n1, null, 2, { cine: true })],
      [
        OPEN.dead,
        () => {
          for (let i = 0; i < 3; i++) {
            const e = makeEnemy('skitter', WW / 2 + [440, 496, 478][i], WH / 2 + [-22, 14, 52][i]);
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
      const H = GS.flyby;
      if (H) {
        // over the crossroads, west to east: slower over the sign, and on. It can't put down with the dead all round
        const u = clamp((t - OPEN.heli[0]) / (OPEN.heli[1] - OPEN.heli[0]), 0, 1),
          k = u + (0.6 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);
        H.hx = WW / 2 + lerp(-1000, 1100, k);
        H.hy = WH / 2 + lerp(190, -60, k);
        H.ha = Math.atan2(-250, 2100);
        // (its light comes on ahead of it, and stays on the word as it goes over)
        const lit = ease(0.2, 0.42, u) - ease(0.62, 0.9, u);
        const lx = lerp(H.hx + 150, WW / 2 + 12, lit),
          ly = lerp(H.hy - 60, WH / 2 + 6, lit);
        GS.sceneLit = [[lx, ly, SEARCH.r * GK * 1.15, 1.25, 1.28, 1.35], [lx, ly, SEARCH.r * GK * 0.55, 0.6, 0.62, 0.68]]; // prettier-ignore
        heliVolume();
        if (u >= 1) {
          stopHeli();
          GS.flyby = GS.sceneLit = null;
        }
        if (t > OPEN.up + 0.4 && !come.length) look(Math.atan2(H.hy - 84 - P.y, H.hx - P.x), dt);
      }
      if (come.length) look(Math.atan2(come[0].y - P.y, come[0].x - P.x), dt);
      for (const e of come) updateEnemy(e, dt, P);
      // from over your shoulder, up and out till the whole word can be read; then to what's coming down the street
      const out = ease(4.1, 7, t),
        far = ease(OPEN.dead - 0.5, OPEN.dead + 1.5, t) - ease(OPEN.end - 1.3, OPEN.end, t);
      CINE.zoom = lerp(2.3, 1, out) + 0.15 * far;
      cam.cine.x = lerp(px + 6, WW / 2 + 12, out) + far * 150;
      cam.cine.y = lerp(py, WH / 2 - 14, out) + far * 20;
    },
    onEnd: () => {
      stopHeli();
      GS.flyby = GS.sceneLit = null;
      lay(DABS);
      if (rl) rl.lift = 0;
      GS.meta.opened = 1;
      after();
    },
  });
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
  const had = !!GS.truck;
  if (!had) callTruck(false, true); // (the garage's truck, and who's in there with it)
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
      if (!had) tellTruck();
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
function weldScene(line) {
  const G = GARAGE,
    rod = { kind: 'welder', x: 0, y: 0, a: 0, lift: 0, z: 0, fixed: true };
  let next = 0,
    arc = 0;
  away([G.tx + 22, G.ty + 12], {
    zoom: 1.9,
    name: 'The driver lived',
    sub: 'You brought him his medicine',
    reveal: 5.2,
    end: 11.5,
    steps: D => [
      [
        CUT,
        () => {
          GS.decor.push(rod);
          D._wk = { fr: 1, off: 0, z: 0 };
          GS.seeIn = 1;
          roofed(0);
        },
      ],
      [3, () => said(line)],
    ],
    onTick: (t, dt, D) => {
      // down the seam between two plates on the side by you, a run at a time and a look at it between; then a step back
      const T = GS.truck,
        run = t % 2.7,
        on = t < 7.6 && run < 2.1,
        x = T.x + 25,
        y = T.y + 7.5,
        done = ease(7.9, 8.9, t);
      D.x = x + 17 + 9 * done;
      D.y = y + 6 + 3 * done;
      D._slg = 1; // (nothing else in their hands)
      const a = Math.atan2(y - D.y, x - D.x);
      D.bodyA += angDiff(D.bodyA, a) * Math.min(1, dt * 4);
      const back = Math.max(done, on ? 0 : 0.35 * ease(2.1, 2.3, run) * (1 - ease(2.5, 2.7, run)));
      rod.x = lerp(x + 0.8, D.x + Math.cos(a - 0.5) * 21, back);
      rod.y = lerp(y + 0.4, D.y + Math.sin(a - 0.5) * 21, back);
      rod.z = lerp(52 - 6 * Math.min(1, run / 2.1), 20, back);
      rod.a = Math.atan2(D.y - 5 - rod.y, D.x - 3 - rod.x); // (its grip toward them)
      workHand(rod.x + Math.cos(rod.a) * 8.4, rod.y + Math.sin(rod.a) * 8.4, rod.z + 0.8, 0, D);
      if (t >= next) {
        next = t + rand(0.03, 0.07);
        arc = on ? rand(0.5, 1) : 0;
        if (on) {
          sparks(x + 2, y - rod.z * TILT, [2.6, 1.9, 1], 1, 60, rand(-0.4, 1.2), 0.5);
          sfx.weld(x, y);
        }
      }
      rod.arc = arc;
      // (a lamp hung over the bench; and the arc's own light, on all of it)
      GS.sceneLit = [
        [T.x + 74, T.y - 30, 190, 0.62, 0.5, 0.34],
        [x + 8, y + 6, 210, 0.75 * arc, 1.05 * arc, 1.7 * arc],
      ];
    },
    onEnd: () => {
      const i = GS.decor.indexOf(rod);
      if (i >= 0) GS.decor.splice(i, 1);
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

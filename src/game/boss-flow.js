/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { CHIEF, chiefFire, engineOf } from '../actors/chief-moves.js';
import { CINE, cinePlay } from './cine.js';
import { GK } from '../core/scale.js';
import { clawOut } from '../actors/legs.js';
import { CLIP_END, abom3dOn, clipAbom } from '../render/abom.js';
import { placeStage } from './setpieces.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, d2, lerp, rand, randi } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { LAYOUT, MH, MW, TILE, WH, WW, cars, houses, lamps, roofs, trees, ttype } from '../world/map.js';
import { flow, blockPt, inCarPt, los, reachPt } from '../world/nav.js';
import { roofStop } from '../world/roofs.js';
import { viewH, viewW } from '../render/sprites.js';
import { MUS, noise, spat } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { S, cam, dropAmmo, ownGun } from './state.js';
import { showStreak } from '../ui/callouts.js';
import { makeEnemy } from '../actors/enemies.js';
import { banner, lastNight, spawnPoint } from './waves.js';
import { bleed, chips, dent, dust, flashLight, floatText, part, pool, ring, shake, sparks } from '../render/effects.js';
import { dropCrate } from './combat.js';
import { bossDeathSfx } from '../actors/bosses.js';
import { BILE, BLOOD } from '../render/draw-enemies.js';
import { LAMPV } from '../render/decor.js';
import { firePool } from '../world/fire.js';
import { startAlarm } from './noise.js';
import { DISTRICTS, FINAL_NIGHT, INF } from './districts.js';
import { PATIENT, radio, radioCut, tip } from '../audio/radio.js';
import { PRACTICE_SET } from './practice.js';
import { nightCleared } from './night-flow.js';
import { startEvac } from './evac.js';
import { bark, heroSay, nearestUp } from '../audio/barks.js';
import { BOSS_J } from './route.js';
import { endHorde } from './horde.js';
import { boxesFor } from '../actors/plug.js';
import { letLoose, pzHard, throwAt, throwStand } from '../actors/drip.js';
GS.FOGB = 0;
GS.FOGBT = 0;
GS.bossDue = false;
export const BOSS_PRE = {
  abom: 'The streetlights are going out',
  roadkill: 'A car alarm is screaming somewhere',
  grave: 'The bell on the hill is ringing',
  chief: 'Sirens, coming closer',
  pz: 'Something walked out of the hospital',
};
export const BOSS_RADIO = {
  abom: {
    pre: ['Nine, streetlights are dying on your block one by one. Something is down in the wiring.'],
    // (only if you've let it drink one dry, and never again once you've done it: plug.js)
    how: 'Bullets bounce off it, nine. It feeds on the power boxes. When its tail is in one, get behind it and shoot the box.',
    p2: 'Half the grid just flickered on our board. Whatever it is, it is angry now.',
    kill: 'Lights are coming back on our board. Did you just kill that thing, nine?',
    dawn: 'Sun is up. Whatever lived under that street is not getting up again.',
  },
  roadkill: {
    pre: 'Truckers on nine call it Roadkill. It goes for anything that makes noise. Car alarms drive it crazy.',
    p1: 'It tore a road sign out of the ground. Watch the throw.',
    p2: 'Car alarms pull it away from you. Shoot a car, and let it run into the wrecks.',
    kill: 'Route 9 just went quiet. First time in weeks.',
    dawn: 'Dawn on Route 9. Nothing out there chasing alarms anymore.',
  },
  grave: {
    pre: [
      'There was a gravekeeper on Hollow Hill. He put this whole town in the ground, and nobody was left to bury him.',
      'Bullets barely hurt him, nine. Shoot out his lantern and he is blind. Then fire from behind an open grave, and he will walk into it.',
    ],
    p1: 'It is pulling up headstones. Do not stand where it can reach.',
    p2: 'Fog has swallowed the hill. The lantern on its hip is the only light left.',
    kill: 'The bell has stopped. He is in the ground with the rest of them now. The hill is yours, nine.',
    dawn: 'Fog is lifting off Hollow Hill. First quiet morning up there in a long time.',
  },
  chief: {
    pre: [
      'Engine 4 went into a fire the first night and never came back out. Something in turnout gear just walked out of the smoke.',
      'That thing is on fire, nine, and bullets bounce off it. Get the fire hose at the station and put it out. Then shoot.',
    ],
    p1: 'It is calling Engine 4 on the fire channel. The dead on the station floor are getting up, nine. That is its crew.',
    p2: 'It is all burning out there now. Keep moving, nine.',
    kill: 'Engine 4, stand down. Rest easy, Chief.',
    dawn: 'Smoke is still going up from Main Street. The road is open again, nine.', // no count: the Chief is night 8 on the road, 10 elsewhere
  },
  pz: {
    pre: [
      'Nine, the doors of the county hospital just opened.',
      'Whatever started all this walked out of the isolation ward. It is heading your way.',
      'When it breathes in, get behind something. Do not let it scream at you in the open.',
    ],
    p1: 'It is bleeding infection into the street. Do not stand in it.',
    p2: 'The whole town heard that. Hold on, nine. The helicopter is starting up.',
    // (where the scanner is: actors/drip.js)
    magPre:
      'Bullets do nothing, nine. That drip closes every wound. But the stand is steel. Get it close to the scanner and throw the switch.',
    magP2: 'It threw the stand away, nine. Get it between the stand and the scanner. Then throw the switch.',
    kill: 'Patient Zero is down! The helicopter is in the air. Get to the landing zone.',
  },
};
export function bossType() {
  if (GS.RUN.practice && GS.PRACTICE) return GS.PRACTICE.bt; // (the one you picked)
  if (GS.RUN.journey && !GS.RUN.endless) return BOSS_J[GS.wave] || 'abom'; // each where it belongs on the road (route.js)
  return !GS.RUN.endless && GS.wave === FINAL_NIGHT
    ? 'pz'
    : !GS.RUN.endless && GS.wave === 10
      ? 'chief'
      : GS.RUN.district === 'highway'
        ? 'roadkill'
        : GS.RUN.district === 'cemetery'
          ? 'grave'
          : 'abom';
}
export function fmtT(s) {
  s = Math.max(0, Math.round(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function freeAround(x, y, r = 22) {
  return (
    x > 4 * TILE &&
    y > 4 * TILE &&
    x < WW - 4 * TILE &&
    y < WH - 4 * TILE &&
    !blockPt(x, y) &&
    !blockPt(x + r, y) &&
    !blockPt(x - r, y) &&
    !blockPt(x, y + r) &&
    !blockPt(x, y - r)
  );
}
// nothing in the way all along a straight walk, for something this wide (r either side): no car, post, wall or tree
const SHOULDERS = 18, // (a boss on two feet, across the shoulders, and a little over)
  ROOMY = 32,
  TIGHT = 14; // (the least of it: where there's no wider way)
const roomFor = (x, y, r) =>
  freeAround(x, y, r) && [-0.7, 0.7].every(k => !blockPt(x + r * k, y + r * k) && !blockPt(x + r * k, y - r * k)); // (freeAround, and its corners)
function clearWalk(x0, y0, x1, y1, r = SHOULDERS) {
  const d = Math.hypot(x1 - x0, y1 - y0),
    n = Math.max(1, Math.ceil(d / 8));
  for (let i = 0; i <= n; i++) if (!roomFor(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r)) return false;
  return true;
}
// the way for it to walk from (x, y) that's nearest to straight at you: up to len, clear all the way, or null.
// ok(x, y): what else the ground there must be
function wayToYou(x, y, len, r = SHOULDERS, ok = () => true) {
  const a = toYou(x, y);
  for (const k of [1, 0.75, 0.5])
    for (const o of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1, 1.25, -1.25]) {
      const ex = x + Math.cos(a + o) * len * k,
        ey = y + Math.sin(a + o) * len * k;
      if (Math.hypot(ex - GS.P.x, ey - GS.P.y) > 60 && ok(ex, ey) && clearWalk(x, y, ex, ey, r)) return [ex, ey];
    }
  return null;
}
// d0, d1 at the old size of things (core/scale.js)
// (under a roof: inside a roofed building, or under a canopy; nothing comes out there that you could see)
export const roofed = (x, y) =>
  houses.some(
    o =>
      o.roof &&
      !o.open &&
      x > o.x * TILE - 24 &&
      x < (o.x + o.w) * TILE + 24 &&
      y > o.y * TILE - 24 &&
      y < (o.y + o.h) * TILE + 24
  ) || roofs.some(r => Math.abs(x - r.x) < 150 * (r.s || 1) && Math.abs(y - r.y) < 80 * (r.s || 1));
// a spot the scene's camera can look straight at: far enough in from the map's edges that the camera (held inside the
// map) can centre on it, not push it out to the side of the screen
export const framed = (x, y) =>
  x > viewW * FRAME_IN && x < WW - viewW * FRAME_IN && y > viewH * FRAME_IN && y < WH - viewH * FRAME_IN;
const FRAME_IN = 0.36;
// open ground round where a giant stands, and up the screen from it as far as it's drawn (a wall or a tree there would
// be drawn over it): OPEN_W either side, OPEN_UP up the screen, a little below
// (the Abomination wider all round: its legs and blades reach out from it and it climbs about as it comes up: OPEN_ABOM)
const OPEN_W = 70,
  OPEN_UP = 150,
  OPEN_ABOM = [160, 210, 110],
  HOLE_CLEAR = 65; // how far any car must be from the hole it tears in the street: its feet come down that far out
function openUp(x, y, [W, UP, DN] = [OPEN_W, OPEN_UP, 30]) {
  for (let dy = -UP; dy <= DN; dy += 20)
    for (let dx = -W; dx <= W; dx += 20) {
      const t = ttype[Math.floor((y + dy) / TILE) * MW + Math.floor((x + dx) / TILE)];
      if (t === 1 || t === 5) return false;
    }
  return !trees.some(t => Math.abs(t.x - x) < 70 * t.s + W * 0.5 && t.y - y < 60 && y - t.y < UP + 60);
}
const carWithin = (x, y, r) => {
  for (let dy = -r; dy <= r; dy += r / 4)
    for (let dx = -r; dx <= r; dx += r / 4) if (dx * dx + dy * dy <= r * r && inCarPt(x + dx, y + dy)) return true;
  return false;
};
function stageSpot(d0, d1, room) {
  const P = GS.P;
  for (let k = 0; k < 140; k++) {
    const strict = k < 100,
      a = rand(0, TAU),
      r = rand(d0, d1) * GK * (strict ? 1 : rand(0.75, 1));
    if (k < 50 && Math.abs(Math.sin(a)) > 0.55) continue; // the screen is wider than tall: arrive from the side where it can be seen
    const x = P.x + Math.cos(a) * r,
      y = P.y + Math.sin(a) * r;
    if (!freeAround(x, y, 30 * GK) || roofed(x, y) || (k < 120 && !framed(x, y))) continue;
    if (room && carWithin(x, y, HOLE_CLEAR)) continue;
    if (room && k < 135 && !freeAround(x - Math.cos(a) * 34, y - Math.sin(a) * 34, 32)) continue; // (nor a wall where it stands up out of it, a step your way: it was thrown back out of it)
    if (strict && !openUp(x, y, room)) continue; // (room round it for all of it: walls and trees don't cut into it)
    const tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE);
    if (flow && !(flow[ty * MW + tx] < 65535)) continue;
    // in the open and in sight: on the screen as it stands, nothing between you and it, no roof over the way
    if (strict && (Math.abs(x - P.x) > viewW * 0.42 || Math.abs(y - P.y) > viewH * 0.4)) continue;
    if (strict && (!los(P.x, P.y, x, y) || roofStop(P.x, P.y, x, y))) continue;
    return [x, y];
  }
  return spawnPoint(d0, false);
} // close enough to watch it arrive, out in the open where you can see it, on ground it can walk from
function lampOff(L, quiet) {
  if (L.down || L.off) return;
  L.off = GS.time;
  L.on = 0;
  if (!quiet) {
    sparks(L.hx, L.hy - LAMPV(L), [1, 0.9, 0.6], 8, 220);
    sfx.lampPop(L.hx, L.hy);
  }
}
function lampsOff(list, gap, t0 = 0, who) {
  list.forEach((L, i) =>
    GS.later.push({
      t: t0 + i * gap,
      fn: () => {
        if (GS.state === 'play' && !(who && who.dead)) lampOff(L);
      },
    })
  );
  return list.length;
}
function lampsNear(x, y, r, max, far, keep = 0) {
  const d = L => d2(L.bx, L.by, x, y),
    l = lamps
      .filter(L => !L.down && !L.off && d(L) < r * r && d2(L.bx, L.by, GS.P.x, GS.P.y) > keep * keep)
      .sort((a, b) => d(a) - d(b))
      .slice(0, max);
  return far ? l.reverse() : l;
} // the nearest ones; 'far' plays them from the outside in
// Patient Zero's first turn: the power goes. Every light for blocks round goes out, from the nearest outward, and
// only the emergency lights are left: one lamp in two comes back as a dull red pulse (render.js), the hospital's
// fronts too. They stay till it's dead
function pzPowerOut(e) {
  const L = lampsNear(GS.P.x, GS.P.y, PZ_DARK, 60);
  GS.emerg = [];
  noise(1.4, 0.1, 260, 40, 'lowpass');
  L.forEach((l, i) =>
    GS.later.push({
      t: 0.2 + i * 0.05,
      fn: () => {
        if (GS.state !== 'play' || e.dead) return;
        lampOff(l, i % 3 !== 0);
        if (i % 2 === 0) l.emerg = GS.time + 0.6; // (a beat dark, then the red)
      },
    })
  );
  if (LAYOUT === 'hospital')
    for (const x of [18, 29.5, 41]) GS.emerg.push({ x: x * TILE, y: 22.6 * TILE, t: GS.time + 0.8 + L.length * 0.05 }); // over the hospital's doors
  GS.later.push({
    t: 0.6,
    fn: () => GS.state === 'play' && showStreak('The power’s gone', 'Only the emergency lights are left', true),
  });
}
const PZ_DARK = 1700; // (how far round you the power goes)
// Patient Zero's last turn, a scene of its own as its coming on is (the fight holds still): it rears and the monitor
// flatlines, it tears the IV out of itself and hurls the stand away (actors/drip.js), and what was in it comes out: it
// bursts, and it isn't the same shape any more (fig3d.js pz2: hunched, long in the arm, no stand), and it roars. A
// skipped scene still leaves it changed
function pzChange(e) {
  letLoose(e);
  const to = throwAt(e),
    way = Math.atan2(to[1] - e.y, to[0] - e.x),
    away = () => {
      if (e.stand) return;
      throwStand(e, to);
      sfx.poleWhoosh(e.x, e.y);
      bleed(e.x, e.y, 8, Math.cos(way), Math.sin(way), 18, BLOOD, 240); // the line torn out of its arm
    };
  const done = () => {
    if (e.mut) return;
    away();
    e.mut = true;
    e.r *= 1.12;
    e.sp *= 1.12;
    e._ax = null; // (its arms are its own now: fig3d.js)
    for (let i = 0; i < 10; i++) {
      const a = rand(0, TAU);
      bleed(e.x, e.y, 18, Math.cos(a), Math.sin(a), 30, i % 3 ? BILE : BLOOD, 380);
    }
    ring(e.x, e.y, 14, 140, 0.45, [0.5, 1.2, 0.4], 0.8);
    flashLight(e.x, e.y, 380, [0.5, 1.4, 0.4], 0.4);
    dust(e.x, e.y, 10, 90, 1.3, 1.2);
    shake(0.6);
    sfx.retch(e.x, e.y);
    sfx.gib(e.x, e.y);
  };
  const steps = [
    [
      0,
      () => {
        e.st = 'hurl';
        e.hurlT = 0;
        e.hurlA = way;
        e.cine = null;
        sfx.flatline(e.x, e.y);
        return e;
      },
    ],
    [0.5, () => (shake(0.15), sfx.roar(e.x, e.y))],
    [HURL, away],
    [1.45, done],
    [
      1.8,
      () => {
        e.st = 'roar';
        e.stT = e.busyT = 1.6;
        sfx.roar(e.x, e.y, 'pz');
        shake(0.45);
      },
    ],
  ];
  cinePlay({
    x: e.x,
    y: e.y,
    steps,
    reveal: 1.45,
    end: 3.7,
    key: 'pzchange',
    name: bossName(),
    sub: 'It’s changing · nothing human left in it',
    whole: true, // (where the stand goes, and how: seen every time)
    onTick: t => {
      if (e.st !== 'hurl') return;
      e.hurlT = t;
    },
    onEnd: () => {
      done();
      if (GS.mag) showStreak('It threw its stand away', 'Get it between the stand and the scanner', true, () => !e.dead && pzHard(e) && !e.stand.in); // prettier-ignore
    },
  });
}
const HURL = 0.95; // (when it leaves its hand: render/boss-moves.js)
function lampsBack() {
  GS.emerg = [];
  for (const L of lamps) L.emerg = 0;
  let i = 0;
  for (const L of lamps) if (L.bflick) L.broken = L.bflick = false;
  for (const L of lamps)
    if (L.off) {
      const l = L;
      GS.later.push({
        t: i++ * 0.07,
        fn: () => {
          l.off = 0;
          l.on = GS.time;
        },
      });
    }
  GS.FOGBT = 0;
} // the power comes back: every dead light stutters on again
function ringFires(cx, cy, n, r0, r1, life, t0 = 0, steps = null) {
  for (let i = 0, k = 0; i < n * 3 && k < n; i++) {
    const a = rand(0, TAU),
      r = rand(r0, r1),
      x = cx + Math.cos(a) * r,
      y = cy + Math.sin(a) * r;
    if (!freeAround(x, y, 12)) continue;
    const kk = k++;
    const go = () => {
      firePool(x, y, rand(34, 50), life);
      flashLight(x, y, 180, [1.4, 0.7, 0.3], 0.2);
      for (let j = 0; j < 4; j++)
        part({
          k: 10,
          x: x + rand(-14, 14),
          y: y + rand(-14, 14),
          z: 4,
          vz: rand(30, 70),
          vx: rand(-15, 15),
          vy: rand(-15, 15),
          life: 0.7,
          max: 0.7,
          size: rand(0.5, 0.9),
          rot: rand(0, TAU),
          vr: rand(-2, 2),
          drag: 1,
        });
    };
    if (steps) steps.push([t0 + kk * 0.15, go]);
    else
      GS.later.push({
        t: t0 + kk * 0.15,
        fn: () => {
          if (GS.state === 'play') go();
        },
      });
  }
}
function whenPlay(fn) {
  const g = () => {
    if (GS.state === 'play') return fn();
    if (GS.state === 'levelup' || GS.state === 'pause') GS.later.push({ t: 0.1, fn: g });
    else GS.bossDue = false;
  };
  return g;
} // a card or the pause menu on the same tick must not cancel a boss
// the chase night's boss (chase.js): a scene of its own, as every boss has. The camera looks back down the road behind
// the truck; out of the dark beyond the screen it comes running up the road after you, stops short, and roars at the
// truck; then the ride (held still for it) goes on with it on your tail. got(boss) when it's on the road; false if the
// road behind has no room for it
export function chaseEntrance(T, got) {
  const F = [Math.cos(T.a), Math.sin(T.a)],
    back = Math.atan2(-F[1], -F[0]);
  let S = null,
    w = null;
  for (const d of [300, 260, 340, 220, 380])
    for (const o of [0, 40, -40, 80, -80]) {
      if (w) break;
      const x = T.x - F[0] * d - F[1] * o,
        y = T.y - F[1] * d + F[0] * o;
      if (!freeAround(x, y, 30)) continue;
      const cx = (T.x + x) / 2,
        cy = (T.y + y) / 2,
        ww = wayIn(cx, cy, x, y, back, SHOULDERS) || wayIn(cx, cy, x, y, back, TIGHT);
      if (ww) {
        S = [x, y, cx, cy];
        w = ww;
      }
    }
  if (!w) return false;
  const SP = 320 * GK,
    tS = CAM_IN, // (once the camera's there: set off before, it was on the screen as it panned)
    tA = tS + w.len / SP;
  const steps = [[0.15, () => sfx.thump(w.x, w.y)]];
  for (let t = tS + 0.2; t < tA - 0.1; t += 0.36) steps.push([t, () => (sfx.thump(S[0], S[1]), shake(0.06))]);
  steps.push([
    tS,
    () => {
      const e = bossArrive(w.x, w.y, true);
      if (!e) return e;
      const late = Math.min(tA - tS - 0.05, Math.max(0, CINE.t - tS)); // (seen before: the scene starts late)
      e.x = w.x + Math.cos(w.a) * SP * late;
      e.y = w.y + Math.sin(w.a) * SP * late;
      e.st = 'move';
      e.stT = e.busyT = 0;
      walkOut(e, w.a, tA - tS - late, SP, 1.2, null, 0.35, 0.9, true);
      got(e);
      return e;
    },
  ]);
  cinePlay({
    x: S[2],
    y: S[3],
    steps,
    reveal: tA - 0.3,
    end: tA + 1.9,
    key: 'chase',
    name: bossName(),
    sub: 'It heard the engine · keep it off the truck',
    onEnd: () => {
      const e = CINE.boss;
      if (e && !e.dead) {
        e.x = S[0];
        e.y = S[1];
        e.face = e.a = Math.atan2(T.y - e.y, T.x - e.x);
      }
    },
  });
  return true;
}
// Patient Zero in a run that tells the story: by its last night you know who he is (radio.js)
const storyBoss = bt => bt === 'pz' && !GS.RUN.practice && !GS.RUN.endless && GS.wave === FINAL_NIGHT;
const bossSub = bt => (storyBoss(bt) ? 'Daniel Hale · the first one bitten' : SUB[bt] || '');
export function bossEntrance(bt, quick) {
  // nothing just digs up any more: each boss announces itself its own way, and the camera leans toward it
  GS.bossDue = true;
  if (bt === 'abom') boxesFor(); // (power boxes, for it to feed on: plug.js)
  const L = BOSS_RADIO[bt];
  if (L) radioCut(storyBoss(bt) ? [L.pre[0], PATIENT.pre()] : bt === 'pz' && GS.mag ? [L.pre[0], L.magPre] : L.pre); // said now, over whatever was on, so the warning comes before the thing (and through its entrance)
  GS.later.push({ t: quick ? 0.6 : 2.2, fn: whenPlay(() => (ENTRANCE[bt] || ENTRANCE.walk)(bt)) });
}
function gzSecond() {
  if (!GS.RUN.gzDue) return;
  if (GS.state === 'levelup' || GS.state === 'pause') {
    GS.later.push({ t: 0.2, fn: gzSecond });
    return;
  }
  if (GS.state !== 'play' || GS.evac) return;
  GS.RUN.gzDue = false;
  showStreak('Another one', 'A second Patient Zero is coming');
  ENTRANCE.walk('pz'); // (its own scene too: in from out of sight, and it roars)
}
function bossArrive_tip() {
  GS.later.push({
    t: 9,
    fn: () => {
      if (GS.state === 'play' && GS.boss && !GS.boss.dead) tip('boss');
    },
  });
}
export function bossArrive(x, y, walk) {
  GS.bossDue = false;
  if (GS.state !== 'play' && GS.state !== 'cine') return null;
  const cine = GS.state === 'cine';
  bossArrive_tip();
  const e = makeEnemy('queen', x, y);
  GS.nightLive = true;
  if (GS.RUN.practice) GS.RUN.t0 = GS.time; // the practice clock starts when it shows up
  e.a = Math.atan2(GS.P.y - y, GS.P.x - x);
  if (walk) {
    e.emerge = 1;
    e.st = 'roar';
    e.stT = 1.3;
    e.busyT = 1.3;
  } // it walks in and announces itself
  else {
    dust(x, y, 7, 50, 1, 1);
    chips(x, y, 6, null, 4, 140);
    sfx.dig(x, y);
    ring(x, y, 6, 40, 0.4, [0.6, 0.5, 0.4], 0.5);
    dent(x, y, 3, 0.9, 14);
  }
  {
    const bb = $('bossBox').firstElementChild;
    if (bb) bb.textContent = bossName();
  }
  if (!cine) banner(bossName(), GS.RUN.practice ? 'Boss practice' : '', true); // the name (in its entrance, on its card); how to fight it is in the boss bar
  sfx.roar(x, y, e.btype);
  shake(0.3);
  {
    const b = nearestUp(x, y);
    if (!b || Math.random() < 0.5) heroSay('boss', 1.2); // you, or one of your people: whoever speaks first, the other holds their tongue
    if (b) bark(b, 'boss', 1.4);
  }
  if (!GS.enemies.some(o => o !== e && o.type === 'queen' && !o.dead)) {
    MUS.bt = e.btype;
    MUS.pos.boss = 0;
    MUS.bph = 0;
    MUS.phJump = null;
    MUS.sec = null;
  } // its own music, from the top
  if (!cine) cam.peek = { x, y, t: 1.6 };
  if (lastNight(GS.wave) && INF(10) && !GS.RUN.practice && !GS.RUN.gzDone) {
    GS.RUN.gzDone = true;
    GS.RUN.gzDue = true;
    GS.later.push({ t: 20, fn: gzSecond });
  } // Ground Zero: a second one always follows
  return e;
}
// each boss's entrance, staged as a scene (cine.js): [time, fn] steps, the moment it comes out, when the camera goes
// back. Its card: the name, and one line of what the radio knows.
// how long a quick kill of each takes (from the fights' start): inside this, and the crate is richer
const BOSS_PAR = { abom: 110, chief: 150, roadkill: 80, grave: 140, pz: 120 };
const SUB = {
  abom: 'Dead Acre · it lives down in the wiring',
  chief: 'Engine 4 · went into the fire and never came back out',
  roadkill: 'Highway 9 · anything loud, it goes for',
  grave: 'Hollow Hill · he buried the whole town, and nobody buried him',
  pz: 'County Hospital · where it started',
};
// a few steps out into the open (t seconds at sp px/s), then (if roar) it stands and roars. dark: how unlit it starts
// (0 black, 1 lit), coming into the light over lit seconds
// (cine.door: on its way out of a doorway narrower than it is, straight, nothing shoves it: enemy-ai.js)
function walkOut(e, ang, t, sp, roar, fn, dark = 1, lit = 0.8, turn = false) {
  if (!e) return e;
  e.cine = { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t, roar, fn, turn };
  e.rev = dark;
  e.revT = lit;
  return e;
}
const toYou = (x, y) => Math.atan2(GS.P.y - y, GS.P.x - x);
const CAM_IN = 1.25; // (how long the scene's camera takes to get there: a boss off the screen of where it looks is on the screen on the way)
const CAB_DROP = 12; // (how high the Fire Chief steps down from, out of Engine 4's cab)
// (below the screen a giant has to start further out: it's drawn up the screen from its feet, its head and shoulders
// would show over the bottom edge)
const BELOW = 120;
const WALK_TRIES = 40,
  GRAVE_OUT = 110, // (how far out of its crypt's door the Gravekeeper walks before it turns on you)
  PZ_OUT = 150; // (and Patient Zero, out of the hospital's)
// a way on for a boss that comes on foot: from just out of sight of the scene (its camera on cx, cy) in a clear
// straight run to (x, y), coming from about bearing h (from x, y outward), r clear either side of it; its start, heading
// and length, or null
function wayIn(cx, cy, x, y, h, r) {
  const m = 70 * GK;
  for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75]) {
    const a = h + o,
      ca = Math.cos(a),
      sa = Math.sin(a);
    let sx = x,
      sy = y,
      ok = true,
      k = 0;
    // out along it till it's off the screen (its head, drawn up the screen, too), every step clear ground
    for (; k < 1400 * GK; k += 14 * GK) {
      sx = x + ca * k;
      sy = y + sa * k;
      if (!roomFor(sx, sy, r) || roofed(sx, sy)) {
        ok = false;
        break;
      }
      if (Math.abs(sx - cx) > viewW / 2 + m || sy - cy > viewH / 2 + m + BELOW || cy - sy > viewH / 2 + m) break;
    }
    if (!ok || k >= 1400 * GK) continue;
    const tx = Math.floor(sx / TILE),
      ty = Math.floor(sy / TILE);
    if (flow && !(flow[ty * MW + tx] < 65535)) continue;
    return { x: sx, y: sy, a: a + Math.PI, len: k };
  }
  return null;
}
// where Roadkill stands to bring its sign down on a car's roof, coming from bearing h: just clear of the car, its own
// body's width off it (RK_BODY), not stood in its bonnet (a fixed distance from the car's middle was inside a long car
// end-on); null if there's no standing room
const RK_BODY = 30;
// a way on for a boss on foot where there's no straight one (graves, fences, wrecks in the way): from just off the
// screen of a scene looking at (cx, cy), down the flow field (the way the dead come at you, round what's in the way)
// till it's well in the shot, in the open; its points and length, or null
function flowWay(cx, cy) {
  const P = GS.P,
    m = 70 * GK,
    hw = viewW / 2 + m,
    hh = viewH / 2 + m,
    inShot = (x, y) => Math.abs(x - cx) < viewW * 0.3 && Math.abs(y - cy) < viewH * 0.28,
    fl = (tx, ty) => (tx < 0 || ty < 0 || tx >= MW || ty >= MH ? 65535 : flow[ty * MW + tx]);
  if (!flow) return null;
  for (let k = 0; k < 60; k++) {
    const a = Math.atan2(cy - P.y, cx - P.x) + rand(-1.4, 1.4), // (from beyond the scene, away from you, more or less)
      c = Math.cos(a),
      s = Math.sin(a),
      r =
        Math.min(
          Math.abs(c) > 1e-3 ? hw / Math.abs(c) : 1e9,
          Math.abs(s) > 1e-3 ? (hh + (s > 0 ? BELOW : 0)) / Math.abs(s) : 1e9
        ) + 20;
    let tx = Math.floor((cx + c * r) / TILE),
      ty = Math.floor((cy + s * r) / TILE);
    if (!(fl(tx, ty) < 65535)) continue;
    const pts = [[(tx + 0.5) * TILE, (ty + 0.5) * TILE]];
    if (roofed(pts[0][0], pts[0][1])) continue;
    let ok = false;
    for (let i = 0; i < 120; i++) {
      let bx = tx,
        by = ty,
        bf = fl(tx, ty);
      for (let j = -1; j <= 1; j++)
        for (let h = -1; h <= 1; h++)
          if ((j || h) && fl(tx + h, ty + j) < bf && (!h || !j || (fl(tx + h, ty) < 65535 && fl(tx, ty + j) < 65535))) {
            bf = fl(tx + h, ty + j);
            bx = tx + h;
            by = ty + j;
          } // (downhill; not cutting a corner)
      if (bx === tx && by === ty) break;
      tx = bx;
      ty = by;
      const x = (tx + 0.5) * TILE,
        y = (ty + 0.5) * TILE;
      if (roofed(x, y)) break;
      pts.push([x, y]);
      if (inShot(x, y) && freeAround(x, y, 30 * GK) && Math.hypot(x - P.x, y - P.y) > 220 * GK) {
        ok = true;
        break;
      }
    }
    // (tile to tile past a car set at an angle, a corner of it can be in the way)
    for (let i = 1; i < pts.length && ok; i++)
      for (let j = 0; j < 4; j++) {
        const x = lerp(pts[i - 1][0], pts[i][0], j / 4),
          y = lerp(pts[i - 1][1], pts[i][1], j / 4);
        for (const o of [-TIGHT, TIGHT]) if (inCarPt(x + o, y) || inCarPt(x, y + o)) ok = false;
      }
    if (!ok || pts.length < 3) continue;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts, len };
  }
  return null;
}
function rkStop(c, h) {
  const ch = Math.cos(h),
    sh = Math.sin(h);
  for (let d = 24; d <= 150; d += 4)
    if (freeAround(c.x + ch * d, c.y + sh * d, RK_BODY)) return [c.x + ch * (d + 4), c.y + sh * (d + 4)];
  return null;
}
// the Fire Chief's engine: a stopping place in sight, a clear straight run of road up to it (across the screen if it
// can: you see it come), long enough for it to come out of the dark, and a clear way on for him from its cab door
// (cabWay); null if there's none
const CABX = 41, // (the cab doorway's middle, back from the hinge: tools/mesh/vehicles.mjs CAB_DOOR, x 36 to 54)
  CAB_OUT = [22, 48], // out from the engine's middle: in the open doorway, on the step; down and out past the open door
  CAB_WALK = 110; // how far on he comes from there
// out of the cab of an engine stopped at (x, y) heading a: the door on your side, or the other if a car, a wall or a
// post is in the way there, with r clear either side of him. { sd: the side (1 its left), door: where he's down in the street, on: where he walks to }
function cabWay(x, y, a, r) {
  const c = Math.cos(a),
    s = Math.sin(a),
    cabX = x + c * CABX,
    cabY = y + s * CABX,
    yours = (GS.P.x - cabX) * s - (GS.P.y - cabY) * c >= 0 ? 1 : -1;
  for (const sd of [yours, -yours]) {
    const lx = s * sd,
      ly = -c * sd,
      door = [cabX + lx * CAB_OUT[1], cabY + ly * CAB_OUT[1]];
    if (!clearWalk(cabX + lx * CAB_OUT[0], cabY + ly * CAB_OUT[0], ...door, r)) continue;
    // (and clear of the engine he got out of: it isn't one of the street's cars till he's out)
    const on = wayToYou(...door, CAB_WALK, r, (ex, ey) => (ex - x) * lx + (ey - y) * ly >= CAB_OUT[1] - 4);
    if (on) return { sd, door, on };
  }
  return null;
}
function engineRoute(home) {
  const P = GS.P,
    HL = 62,
    HW = 25,
    L = 420 * GK + 260,
    clear = (x, y, a, hl = HL) => {
      const c = Math.cos(a),
        s = Math.sin(a),
        n = Math.ceil((2 * hl) / 12);
      for (let i = 0; i <= n; i++)
        for (let v = -HW; v <= HW; v += 12.5) {
          const u = -hl + (2 * hl * i) / n; // (both ends of it too)
          if (blockPt(x + u * c - v * s, y + u * s + v * c)) return false;
        }
      return true;
    };
  let best = null;
  for (let k = 0; k < 90; k++) {
    // (home: his own station, at the motel: it pulls up outside it, near as it can get)
    const [x, y] = home && k < 60 ? [home[0] + rand(-2, 2) * TILE, home[1] + rand(-2, 2) * TILE] : stageSpot(520, 660);
    if (home && k < 60 && !framed(x, y)) continue;
    if (Math.hypot(x - P.x, y - P.y) < 150 * GK) continue;
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU + rand(-0.15, 0.15),
        c = Math.cos(a),
        s = Math.sin(a);
      if (!clear(x, y, a)) continue;
      let ok = true;
      for (let u = 40; u <= L && ok; u += 40) ok = clear(x - c * u, y - s * u, a, 40); // the road it comes up
      if (!ok) continue;
      const sc = Math.abs(c) + rand(0, 0.25); // (across the screen: the screen is wider than tall)
      // (rather with room about him as he gets out than squeezing down between his engine and a car)
      const wide = cabWay(x, y, a, ROOMY),
        out = wide || cabWay(x, y, a, SHOULDERS),
        v = sc + (wide ? 1 : 0);
      if (out && !(best && v <= best.sc)) best = { x, y, a, L, sc: v, out };
    }
    if (best && best.sc > 1.9) break;
  }
  return best;
}
function engineIn(bt) {
  const R0 = engineRoute(placeStage('chief'));
  if (!R0) return false;
  const { x, y, a, L, out } = R0,
    c = Math.cos(a),
    s = Math.sin(a),
    DRV = 2.0, // driving in
    T = {
      x: x - c * L,
      y: y - s * L,
      a,
      truck: true,
      tint: [0.62, 0.09, 0.06], // engine red, under the soot
      col: '#9e1e12',
      lights: true,
      hp: 520,
      max: 520,
      dead: false,
      fire: 0,
      hasAlarm: false,
      alarmUsed: true,
      rig: false,
      tanker: false,
      engine: true,
    };
  GS.vehIn = [T]; // (drawn while it drives in: it joins the street's cars, solid, when it stops)
  let parked = false,
    smk = 0;
  const steps = [
    [0.1, () => sfx.siren(x, y, 2.4)],
    [DRV - 0.35, () => noise(0.5, 0.07, 1400, 500, 'bandpass')], // the brakes
  ];
  // the cab door on your side of it swings open (the engine's doors are on bones of their own: fig3d.js poseCar), and
  // it is there in the doorway, up on the cab's step, ducking out from under the roof: down onto the street, clear of
  // the door, and it turns on you, dragging the axe. The engine isn't solid till it's out (it joins the street's cars
  // then: a car you stand in shoves you out of it)
  const cabX = x + c * CABX,
    cabY = y + s * CABX,
    { sd, door, on } = out,
    lx = s * sd, // (its left side: s, -c; that door's bone 1)
    ly = -c * sd,
    seat = [cabX + lx * CAB_OUT[0], cabY + ly * CAB_OUT[0]],
    DOOR0 = DRV + 0.2, // the door: opening for 0.4 s
    tR = DRV + 0.45,
    SPC = 62,
    tOut = (CAB_OUT[1] - CAB_OUT[0] + Math.hypot(on[0] - door[0], on[1] - door[1])) / SPC;
  T.door = [0, 0];
  // the cab is full of smoke (the fire on Main): the door lets it out in a thick roll, and it steps out through it
  const puff = (k, big) => {
    const u = rand(18, 34),
      w = rand(-12, 12);
    part({
      k: 2,
      x: cabX + lx * u + c * w,
      y: cabY + ly * u + s * w - rand(0, 50), // (up the screen: as high as a man stands, round him as he comes)
      vx: lx * rand(20, 46) + rand(-8, 8),
      vy: ly * rand(20, 46) + rand(-22, -6),
      life: rand(1.6, 2.6) * k,
      max: 2.6 * k,
      size: big ? rand(1.3, 1.9) : rand(0.8, 1.3),
      grow: 1.6,
      drag: 0.8,
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      c: [0.24, 0.23, 0.22],
    });
  };
  steps.push([
    DOOR0 + 0.08,
    () => {
      for (let i = 0; i < 10; i++) puff(1, true);
    },
  ]);
  let pf = 0;
  steps.push([DRV + 0.2, () => noise(0.14, 0.09, 420, 140, 'lowpass')]); // the cab door
  steps.push([tR + 0.25, () => (sfx.thump(door[0], door[1]), dust(door[0], door[1], 4, 40, 0.8, 0.8))]); // his boots on the street
  let scr = 0;
  const solid = () => {
    if (cars.includes(T)) return;
    GS.vehIn = [];
    cars.push(T); // stopped, and he's out: one of the street's cars now, as solid as any (and as able to burn)
  };
  steps.push([tR + 1.1, solid]);
  steps.push([
    tR,
    () => {
      const e = bossArrive(seat[0], seat[1], true);
      if (!e) return e;
      e.st = 'move';
      walkOut(
        e,
        0,
        tOut + 0.6,
        SPC,
        1.2,
        (e, dt) => {
          e.cabT = (e.cabT || 0) + dt;
          e.z = Math.max(0, CAB_DROP * (1 - e.cabT / 0.4)); // down off the cab's step onto the street
          const sa = e.a + Math.PI * 0.75,
            ax = e.x + Math.cos(sa) * e.r * 1.1,
            ay = e.y + Math.sin(sa) * e.r * 1.1;
          if (Math.random() < dt * 14) sparks(ax, ay, [1, 0.8, 0.45], 3, 140); // the axe head on the concrete
          if ((scr -= dt) <= 0) {
            scr = 0.45;
            sfx.scrape(ax, ay);
          }
        },
        0.5,
        0.9,
        true
      );
      Object.assign(e.cine, { path: [door, on], i: 0, sp: SPC });
      return e;
    },
  ]);
  const place = t => {
    const u = Math.min(1, t / DRV),
      k = 1 - (1 - u) * (1 - u); // braking as it comes
    T.x = x - c * L * (1 - k);
    T.y = y - s * L * (1 - k);
    if (u >= 1 && !parked) {
      parked = true;
      dust(x - c * 50, y - s * 50, 8, 70, 1.2, 1);
      shake(0.1);
    }
  };
  const tick = t => {
    place(t);
    const u = clamp((t - DOOR0) / 0.4, 0, 1);
    T.door[sd > 0 ? 0 : 1] = u * (2 - u); // swung out, slowing to a stop
    if (t > DOOR0 && t < tR + 0.9 && (pf -= 1 / 60) <= 0) {
      pf = 0.09;
      puff(0.8, false);
    } // still rolling out of the doorway as it comes
    const on = Math.floor(t * 6) % 2,
      fx = T.x + c * 40,
      fy = T.y + s * 40;
    flashLight(fx + (on ? s : -s) * 16, fy - (on ? c : -c) * 16, 260, [1.6, 0.12, 0.06], 0.09); // its lights, strobing red
    if (parked && (smk -= 1 / 60) <= 0) {
      smk = 0.12;
      part({
        k: 2,
        x: T.x + rand(-30, 30),
        y: T.y + rand(-14, 14),
        vx: rand(-8, 8),
        vy: rand(-26, -12),
        life: rand(1.8, 2.6),
        max: 2.6,
        size: rand(0.8, 1.3),
        grow: 1.8,
        drag: 0.6,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: [0.2, 0.19, 0.19],
      }); // smoke off it: the crew that rode it never came back
    }
  };
  cinePlay({
    x: (x + door[0]) / 2,
    y: (y + door[1]) / 2,
    steps,
    reveal: tR + 0.3,
    end: tR + tOut + 2,
    key: bt,
    name: bossName(),
    sub: bossSub(bt),
    onTick: tick,
    onEnd: () => {
      place(99);
      solid();
      const e = CINE.boss;
      if (e && !e.dead && Math.hypot(e.x - on[0], e.y - on[1]) > 40) {
        e.x = on[0];
        e.y = on[1];
      } // (skipped: he's out and clear of it)
    },
  });
  return true;
}
function stage(bt, x, y, steps, reveal, end) {
  cinePlay({ x, y, steps, reveal, end, key: bt, name: bossName(), sub: bossSub(bt) });
}
const ENTRANCE = {
  walk(bt) {
    // it comes on foot: in from out of sight, out of the dark, across the open to where you can see it, and roars.
    // Never just there: spots are tried till one has a clear way in from off the screen (WALK_TRIES)
    let x, y, w;
    for (let i = 0; i < WALK_TRIES && !w; i++) {
      [x, y] = stageSpot(520, 680);
      w = wayIn(x, y, x, y, Math.atan2(y - GS.P.y, x - GS.P.x), i < WALK_TRIES * 0.75 ? SHOULDERS : TIGHT);
    }
    if (!w) {
      // no straight way in anywhere: it comes the way the dead come at you, round what's in the way
      const f = flowWay(x, y);
      if (f) {
        const SP = 150 * GK,
          tA = 0.5 + f.len / SP,
          [ex, ey] = f.pts[f.pts.length - 1];
        stage(
          bt,
          (x + ex) / 2,
          (y + ey) / 2,
          [
            [
              0.5,
              () => {
                const e = bossArrive(f.pts[0][0], f.pts[0][1], true);
                if (!e) return e;
                e.st = 'move';
                walkOut(e, 0, f.len / SP + 3, SP, 1.3, null, 0.35, 1, true);
                Object.assign(e.cine, { path: f.pts, i: 1, sp: SP });
                return e;
              },
            ],
          ],
          tA - 0.6,
          tA + 2.2
        );
        return;
      }
      stage(
        bt,
        x,
        y,
        [
          [
            0.9,
            () => {
              const e = bossArrive(x, y, false); // (no way in from off the screen anywhere: it claws up out of the ground)
              CINE.dug = bt !== 'grave'; // (entrances.test.mjs: never, in practice; but the Gravekeeper, up out of a grave, is at home)
              if (e) {
                e.rev = 0.3;
                e.revT = 1.2;
              }
              return e;
            },
          ],
        ],
        0.9,
        3.6
      );
      return;
    }
    const SP = 170 * GK,
      tS = CAM_IN,
      tA = tS + w.len / SP;
    stage(
      bt,
      x,
      y,
      [
        [
          tS,
          () => {
            const e = bossArrive(w.x, w.y, true);
            if (!e) return e;
            const late = Math.min(tA - tS - 0.05, Math.max(0, CINE.t - tS)); // (seen before: the scene starts late)
            e.x = w.x + Math.cos(w.a) * SP * late;
            e.y = w.y + Math.sin(w.a) * SP * late;
            e.st = 'move';
            return walkOut(e, w.a, tA - tS - late, SP, 1.3, null, 0.35, 1);
          },
        ],
      ],
      tA - 0.6,
      tA + 2.2
    );
  },
  abom3d(bt) {
    // in 3D (abom.js): the lights round where it will surface die one after another, then it climbs out of the
    // street: the asphalt splits, its blades come up out of the hole and stab into the street beyond the rim, its head
    // breaks the surface, it hauls itself up on them, its legs come over the rim one by one and grip, it stands, its
    // tail slides out after it, it roars. The clip poses it; at the end (played out or skipped) the fight takes it over
    // where the clip left it
    const [x, y] = stageSpot(500, 640, OPEN_ABOM),
      steps = [],
      L = lampsNear(x, y, 430, 5),
      t0 = 0.5,
      yaw = Math.atan2(GS.P.y - y, GS.P.x - x),
      C = clipAbom(x, y, yaw);
    L.forEach((l, i) => steps.push([t0 + i * 0.15, () => lampOff(l)]));
    const tS = t0 + L.length * 0.15 + 0.2;
    steps.push([tS + 0.25, () => sfx.chitter(x, y, 0.9)]);
    let e = null,
      last = 0;
    const fx = {
      crack: k => {
        dent(x + rand(-6, 6), y + rand(-6, 6), 0.8 + 2.6 * k, 0.35 + 0.45 * k, 120);
        dust(x + rand(-40, 40), y + rand(-40, 40), 1 + ((k * 4) | 0), 40 + 40 * k, 1, 1, [0.28, 0.27, 0.25]);
        chips(x, y, 2 + ((k * 6) | 0), null, 4, 80 + 120 * k);
        shake(0.04 + 0.2 * k);
        if (Math.round(k * 5) % 2 === 0) sfx.rumble(x, y);
      },
      burst: () => {
        e = bossArrive(x, y, false);
        if (e) {
          e.emerge = 1;
          e.clip3d = C;
          e.a = e.face = yaw;
          if (GS.state === 'cine') CINE.boss = e;
        }
        dent(x, y, 3.6, 0.95, 200);
        for (let i = 0; i < 16; i++) {
          const a = rand(0, TAU),
            sp = rand(90, 280);
          part({
            k: 3,
            x: x + Math.cos(a) * 30,
            y: y + Math.sin(a) * 30,
            z: 6,
            vz: rand(140, 300),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 1.8,
            max: 1.8,
            size: rand(0.7, 1.4),
            rot: rand(0, TAU),
            vr: rand(-6, 6),
            drag: 1.6,
            c: [0.2, 0.2, 0.22],
          });
        } // slabs of the street, thrown up and falling back
        chips(x, y, 16, null, 4, 300);
        dust(x, y, 10, 100, 1.4, 1.3, [0.24, 0.23, 0.21]);
        shake(0.5);
      },
      stab: p => {
        chips(p[0], p[1], 10, null, 4, 200);
        sparks(p[0], p[1], [1, 0.85, 0.5], 8, 220);
        dent(p[0], p[1], 0.7, 0.8, 120);
        sfx.crunch(p[0], p[1]);
        shake(0.3);
      },
      grip: p => {
        chips(p[0], p[1], 7, null, 4, 150);
        dust(p[0], p[1], 3, 40, 0.9, 0.9, [0.3, 0.28, 0.26]);
        dent(p[0], p[1], 0.5, 0.6, 120);
        sfx.crunch(p[0], p[1]);
        shake(0.14);
      },
      step: p => {
        dust(p[0], p[1], 3, 40, 0.9, 0.8, [0.3, 0.28, 0.26]);
        shake(0.07);
      },
      haul: () => {
        dust(x, y, 8, 90, 1.3, 1.2, [0.26, 0.25, 0.23]);
        chips(x, y, 8, null, 4, 160);
        sfx.rumble(x, y);
        shake(0.2);
      },
      roar: () => {
        if (e) sfx.roar(e.x, e.y, 'abom');
        shake(0.45);
      },
    };
    const at = t => {
      const tc = Math.min(CLIP_END, t - tS);
      if (tc < 0) return;
      const pose = C.pose(tc);
      C.events(last, tc, pose, fx);
      last = tc;
      if (e && !e.dead) {
        e.pose3 = pose;
        e.p3F = GS.time;
        e.x = pose.P[0];
        e.y = pose.P[1];
      }
    };
    cinePlay({
      x,
      y,
      steps,
      reveal: tS + 2.6,
      end: tS + 5.4,
      key: bt,
      name: bossName(),
      sub: bossSub(bt),
      onTick: at,
      onEnd: () => {
        at(tS + CLIP_END); // skipped: on to the end of it
        if (!e) return;
        const pose = C.pose(CLIP_END);
        e.clip3d = null;
        e.pose3 = null;
        e.p3 = null;
        e.x = pose.P[0];
        e.y = pose.P[1];
        e.a = e.face = yaw;
        e.t0 = GS.time;
        if (e.legs)
          e.legs.forEach((Lg, i) => {
            Lg.fx = pose.legs[i].p[0];
            Lg.fy = pose.legs[i].p[1];
            Lg.t = 1;
            Lg.out = undefined;
          }); // its feet where the clip planted them
      },
    });
  },
  abom(bt) {
    if (abom3dOn()) return ENTRANCE.abom3d(bt);
    // the lights round where it will surface die one after another, the street shakes and splits, it clicks, and it
    // tears up out of the asphalt
    const [x, y] = stageSpot(500, 640, OPEN_ABOM),
      steps = [],
      L = lampsNear(x, y, 430, 5),
      t0 = 0.8;
    L.forEach((l, i) => steps.push([t0 + i * 0.22, () => lampOff(l)]));
    const tB = t0 + L.length * 0.22 + 0.2;
    steps.push([tB + 0.3, () => sfx.chitter(x, y, 0.9)]);
    for (let k = 0; k < 7; k++)
      steps.push([
        tB + k * 0.19,
        () => {
          const f = (k + 1) / 7;
          shake(0.04 + 0.22 * f);
          dust(x + rand(-24, 24), y + rand(-24, 24), 1 + (k >> 1), 36 + 34 * f, 0.8, 0.9, [0.3, 0.28, 0.26]);
          chips(x, y, 1 + k, null, 4, 60 + 30 * k);
          dent(x + rand(-6, 6), y + rand(-6, 6), 0.5 + 0.5 * f, 0.22 * f, 14);
          if (!(k % 2)) sfx.rumble(x, y);
        },
      ]);
    const tR = tB + 1.35;
    steps.push([
      tR,
      () => {
        const e = bossArrive(x, y, false);
        if (e) {
          e.rev = 0;
          e.revT = 2.2;
          e.emRate = 0.42; // slowly: it hauls itself up on its legs
          if (e.legs)
            clawOut(e, 0.3, (gx, gy) => {
              chips(gx, gy, 6, null, 4, 140);
              dust(gx, gy, 3, 40, 0.9, 0.9, [0.3, 0.28, 0.26]);
              dent(gx, gy, 0.6, 0.6, 60);
              sfx.crunch(gx, gy);
              shake(0.12);
            }); // a leg at a time over the rim, each one digging into the asphalt
        } // it comes up out of the dark of the hole, under the dust, into the light
        dent(x, y, 3.4, 0.95, 90); // the crater stays
        for (let i = 0; i < 14; i++) {
          const a = rand(0, TAU),
            s = rand(90, 260);
          part({
            k: 3,
            x: x + Math.cos(a) * 20,
            y: y + Math.sin(a) * 20,
            z: 6,
            vz: rand(120, 260),
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s,
            life: 1.8,
            max: 1.8,
            size: rand(0.7, 1.3),
            rot: rand(0, TAU),
            vr: rand(-6, 6),
            drag: 1.6,
            c: [0.2, 0.2, 0.22],
          });
        } // slabs of the street, thrown up and falling back
        chips(x, y, 16, null, 4, 300);
        dust(x, y, 14, 110, 1.6, 1.6, [0.24, 0.23, 0.21]);
        ring(x, y, 10, 90, 0.5, [0.55, 0.5, 0.45], 0.6);
        shake(0.55);
        return e;
      },
    ]);
    stage(bt, x, y, steps, tR, tR + 3.2);
  },
  roadkill(bt) {
    // it goes for anything loud: a car alarm starts screaming down the road; heavy feet, getting nearer, out of the
    // dark beyond the lamps; it comes running into the light at the car, its sign up, and brings it down on the roof
    // (the alarm dies mid-wail), then turns to you and roars
    const dd = c => Math.hypot(c.x - GS.P.x, c.y - GS.P.y);
    let car = null,
      run = null;
    for (const c of cars
      .filter(c => !c.dead && !c.burnt && dd(c) > 300 * GK && dd(c) < 820 * GK && framed(c.x, c.y))
      .sort((a, b) => Math.abs(dd(a) - 520 * GK) - Math.abs(dd(b) - 520 * GK))) {
      const a = Math.atan2(c.y - GS.P.y, c.x - GS.P.x); // (it comes from beyond the car, away from you)
      for (const o of [0, 0.6, -0.6, 1.2, -1.2]) {
        const h = a + o,
          st = rkStop(c, h); // where it stops: the car just within its sign's reach
        if (!st) continue;
        const [sx, sy] = st;
        const w = wayIn(c.x, c.y, sx, sy, h, SHOULDERS) || wayIn(c.x, c.y, sx, sy, h, TIGHT);
        if (w) {
          run = { ...w, stop: [sx, sy] };
          break;
        }
      }
      if (run) {
        car = c;
        break;
      }
    }
    if (!car) return ENTRANCE.walk(bt);
    const SP = 320 * GK, // (running)
      tS = CAM_IN, // it sets off, out of sight
      tA = tS + run.len / SP, // there
      tH = tA + 0.5, // the sign comes down
      tT = tA + 1.15, // it turns on you
      hx = run.stop[0],
      hy = run.stop[1];
    let e = null,
      hit = false;
    const steps = [[0.25, () => startAlarm(car)]],
      foot = k => [run.x + (hx - run.x) * k, run.y + (hy - run.y) * k];
    for (let t = tS + 0.15, k = 0; t < tA - 0.1; t += 0.36, k++) {
      const f = (t - tS) / (tA - tS);
      steps.push([t, () => (sfx.thump(...foot(f)), shake(0.04 + 0.1 * f))]); // its feet on the road, nearer and nearer
    }
    steps.push([
      tS,
      () => {
        e = bossArrive(run.x, run.y, true);
        if (!e) return e;
        const late = Math.max(0, CINE.t - tS), // (seen before: the scene starts late, so it's further on)
          [fx, fy] = foot(Math.min(1, late / (tA - tS)));
        e.x = fx;
        e.y = fy;
        e.st = 'move';
        e.stT = e.busyT = 0;
        e.cine = { vx: Math.cos(run.a) * SP, vy: Math.sin(run.a) * SP, t: Math.max(0.01, tA - tS - late), roar: 0 };
        e.vx = e.tvx = e.cine.vx; // (already running when it comes into sight)
        e.vy = e.tvy = e.cine.vy;
        e.face = e.a = run.a;
        e.rev = 0.35; // (out of the dark)
        e.revT = 0.9;
        return e;
      },
    ]);
    steps.push([
      tA,
      () => {
        if (!e) return;
        e.smashT = GS.time - Math.max(0, CINE.t - tA); // the sign up over its head
        e.cine = null;
        e.tvx = e.tvy = e.vx = e.vy = 0; // (planted)
        e.x = hx;
        e.y = hy;
        e.face = e.a = Math.atan2(car.y - hy, car.x - hx);
      },
    ]);
    const smash = () => {
      if (hit) return;
      hit = true;
      const px = car.x + (hx - car.x) * 0.15,
        py = car.y + (hy - car.y) * 0.15;
      car.alarm = 0;
      car.hasAlarm = false;
      car.hp = Math.min(car.hp, car.max * 0.45);
      car.crush = 1; // (the roof stove in)
      car.jva = (car.jva || 0) + rand(-0.35, 0.35);
      car.flash = 0.15;
      sparks(px, py, [1, 0.9, 0.6], 18, 320);
      for (let i = 0; i < 18; i++) {
        const a = rand(0, TAU),
          s = rand(60, 220);
        part({
          k: 3,
          x: px,
          y: py,
          z: 16,
          vz: rand(60, 180),
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 1.4,
          max: 1.4,
          size: rand(0.25, 0.5),
          rot: rand(0, TAU),
          vr: rand(-14, 14),
          drag: 2.5,
          c: [0.75, 0.85, 0.9],
        });
      } // the glass
      dust(px, py, 8, 60, 1.1, 1, [0.26, 0.25, 0.24]);
      sfx.signClang(px, py);
      sfx.crunch(px, py);
      sfx.shatter();
      shake(0.55);
    };
    steps.push([tH, smash]);
    steps.push([
      tT,
      () => {
        if (!e) return;
        e.face = e.a = toYou(e.x, e.y);
        e.st = 'roar';
        e.stT = e.busyT = 1.3;
        sfx.roar(e.x, e.y, bt);
        shake(0.35);
      },
    ]); // and turns to you
    cinePlay({
      x: car.x + (hx - car.x) * 0.3,
      y: car.y + (hy - car.y) * 0.3,
      steps,
      reveal: tA - 0.35,
      end: tT + 1.7,
      key: bt,
      name: bossName(),
      sub: bossSub(bt),
      onEnd: () => {
        smash(); // (skipped: it's done, the car's stove in)
        if (!e || e.dead) return;
        e.x = hx;
        e.y = hy;
        e.cine = null;
        e.smashT = null;
        e.face = e.a = toYou(hx, hy);
      },
    });
  },
  grave(bt) {
    // fog rolls up the hill, the bell tolls three times, a crypt door grinds open, its lantern swings out of the
    // dark, and it walks out into the open
    // A crypt's one door is the gap in the middle of its south wall (map.js): it comes out of that, out of the dark
    // inside, straight down the steps and on out far enough that the crypt doesn't hide it (GRAVE_OUT px), then turns on
    // you. The scene looks at where it ends up
    let best = null,
      bs = 1e9;
    for (const o of houses)
      if (o.style === 'crypt') {
        const x = (o.x + (o.w >> 1) + 0.5) * TILE,
          y = (o.y + o.h - 0.5) * TILE, // (in the doorway)
          ey = y + GRAVE_OUT;
        if (!freeAround(x, ey, 22 * GK) || !freeAround(x, (o.y + o.h) * TILE + 20, 14 * GK)) continue;
        const d = Math.hypot(x - GS.P.x, ey - GS.P.y);
        if (d < 300 * GK || d > 950 * GK || !reachPt(x, ey) || !framed(x, ey)) continue;
        const sc = Math.abs(d - 600 * GK);
        if (sc < bs) {
          bs = sc;
          best = [x, y];
        }
      }
    if (!best) return ENTRANCE.walk(bt); // (no crypt near enough: it comes on foot)
    const [x, y] = best,
      steps = [[0, () => (GS.FOGBT = Math.max(GS.FOGBT, 0.75))]];
    for (let i = 0; i < 3; i++) steps.push([0.3 + i * 0.7, () => sfx.bell(x, y)]);
    steps.push([2.2, () => sfx.creak(x, y)]);
    steps.push([2.25, () => dust(x, y, 8, 50, 1, 1)]);
    for (let i = 0; i < 4; i++)
      steps.push([2.5 + i * 0.12, () => flashLight(x, y, 120 + i * 30, [1.2, 0.8, 0.4], 0.35)]); // the lantern, swinging out
    const tR = 2.95,
      tW = GRAVE_OUT / 55;
    steps.push([
      tR,
      () => {
        dust(x, y + TILE * 0.6, 10, 70, 1.2, 1);
        const e = walkOut(bossArrive(x, y, true), Math.PI / 2, tW, 55, 1.3, null, 0, 1.4, true); // out of the dark of the crypt
        if (e) e.cine.door = true;
        return e;
      },
    ]);
    stage(bt, x, y + GRAVE_OUT * 0.75, steps, tR + 0.6, tR + tW + 2);
    CINE.via = 'crypt'; // (entrances.test.mjs: out of which door)
  },
  chief(bt) {
    // away from its station: it comes in its fire engine, siren going and its lights strobing red down the street; the
    // engine brakes, the cab door bangs open and it climbs down and comes for you, the axe dragging (engineIn)
    if (engineIn(bt)) return; // always in Engine 4, the station at the motel too
    if (!placeStage('chief')) return ENTRANCE.walk(bt); // (no road for the engine: on foot)
    // at the Starlite (or with no road for an engine): a siren winds up, the street catches fire in a ring, its radio
    // crackles, and it walks out through the flames dragging its axe on the concrete
    const [x, y] = placeStage('chief'), // at the Starlite, out of the burnt fire station
      to = wayToYou(x, y, 168) || [x, y + 1], // (nothing in his way; boxed in, he stands where he is)
      steps = [[0.2, () => sfx.siren(x, y, 2)]];
    ringFires(x, y, 7, 60, 100, 18, 0.5, steps);
    steps.push([1.5, () => sfx.radio(x, y)]);
    const tR = 2.1;
    let scr = 0;
    steps.push([
      tR,
      () => {
        sfx.breath(x, y, true);
        for (let i = 0; i < 10; i++)
          part({
            k: 2,
            x: x + rand(-30, 30),
            y: y + rand(-30, 30),
            vx: rand(-20, 20),
            vy: rand(-30, -10),
            life: rand(1.6, 2.4),
            max: 2.4,
            size: rand(0.8, 1.3),
            grow: 1.8,
            drag: 0.6,
            rot: rand(0, TAU),
            vr: rand(-1, 1),
            c: [0.2, 0.19, 0.19],
          }); // out of the smoke
        return walkOut(
          bossArrive(x, y, true),
          Math.atan2(to[1] - y, to[0] - x),
          Math.hypot(to[0] - x, to[1] - y) / 70,
          70,
          1.2,
          (e, dt) => {
            const s = e.a + Math.PI * 0.75,
              ax = e.x + Math.cos(s) * e.r * 1.1,
              ay = e.y + Math.sin(s) * e.r * 1.1;
            if (Math.random() < dt * 14) sparks(ax, ay, [1, 0.8, 0.45], 3, 140); // the axe head on the concrete
            if ((scr -= dt) <= 0) {
              scr = 0.45;
              sfx.scrape(ax, ay);
            }
          },
          0.2,
          1.3
        );
      },
    ]);
    stage(bt, x, y, steps, tR, tR + 3.9);
  },
  pz(bt) {
    // the lights round the hospital go out from the outside in, you hear it breathing, then the front doors burst
    // and it comes out running
    if (!placeStage('pz')) return ENTRANCE.walk(bt); // (away from the hospital: it comes on foot)
    const [x, y] = placeStage('pz'), // at County Hospital, out of its front door
      steps = [],
      L = lampsNear(x, y, 900, 7, true);
    L.forEach((l, i) => steps.push([0.7 + i * 0.25, () => lampOff(l)]));
    const tR = 0.9 + L.length * 0.25 + 0.6;
    steps.push([tR - 0.7, () => sfx.breath(x, y, true)]);
    steps.push([
      tR,
      () => {
        sfx.doorBreak(x, y);
        sfx.shatter();
        chips(x, y, 12, null, 3, 260);
        dust(x, y, 12, 90, 1.3, 1.1);
        shake(0.45);
        return walkOut(bossArrive(x, y, true), Math.PI / 2, PZ_OUT / 150, 150, 1.4, null, 0, 0.5, true); // out of the dark of the doorway, straight out between the ambulances, and round on you
      },
    ]);
    stage(bt, x, y + PZ_OUT * 0.6, steps, tR, tR + 2.7);
  },
};

export function arenaPhase(e, ph, skip) {
  if (!skip && !GS.RUN.practice) for (let i = 0; i < 2; i++) dropAmmo(e.x, e.y, 1.5, 120);
  if (!skip && !GS.RUN.practice && GS.RUN.burstN) {
    const n = GS.RUN.burstN + (ph === 2 ? 2 : 0),
      lot = [];
    for (let i = 0; i < n; i++) lot.push(i % 4 === 3 ? 'mini' : 'skitter');
    if (ph === 2 && GS.wave >= 8) lot.push('beetle'); // and at its last turn, one brute
    GS.queue.unshift(...lot);
    GS.burstT = 2.5;
  } // its company comes when it turns, in one lot, rather than all through the fight // each boss changes the place it fights in when it gets hurt (a burst through two phases plays both)
  const bt = e.btype,
    L = BOSS_RADIO[bt];
  if (L && !skip && ph === 2 && bt === 'pz' && GS.mag) radio(L.magP2, null, 2);
  const say = L && (ph === 1 ? L.p1 : L.p2);
  if (say && !skip) radio(say, null, 2);
  if (bt === 'abom') {
    if (ph === 1) lampsOff(lampsNear(e.x, e.y, 650, 6), 0.18, 0, e);
    else {
      for (const l of lamps)
        if (!l.down && !l.off && !l.lantern && !l.broken && Math.random() < 0.6) l.broken = l.bflick = true;
      sfx.lampPop(GS.P.x, GS.P.y);
    }
  } // it feeds on the grid: first the block goes dark, then the lights all over town start to stutter
  else if (bt === 'roadkill') {
    const dd = c => d2(c.x, c.y, GS.P.x, GS.P.y),
      pool2 = cars.filter(
        c =>
          !c.dead &&
          !c.fire &&
          !c.burnt &&
          !(c.hasAlarm && !c.alarmUsed) &&
          !c.road &&
          dd(c) > (260 * GK) ** 2 &&
          dd(c) < (900 * GK) ** 2
      );
    for (let i = 0; i < (ph === 1 ? 1 : 3) && pool2.length; i++) {
      const c = pool2.splice(randi(0, pool2.length - 1), 1)[0];
      GS.later.push({
        t: 0.4 + i * 0.6,
        fn: () => {
          if (GS.state === 'play' && !c.dead) {
            c.fire = 1;
            flashLight(c.x, c.y, 260, [1.5, 0.7, 0.3], 0.3);
            dust(c.x, c.y, 6, 60, 1, 1);
            noise(0.7, 0.08, 900, 200, 'lowpass', 0, spat(c.x, c.y));
          }
        },
      });
    }
  } // Route 9 starts burning: the wrecks catch, one, then three more (not one with an alarm in it still: that's for it)
  else if (bt === 'grave') {
    if (ph === 1) {
      GS.FOGBT = 1;
      sfx.bell(e.x, e.y);
    } else lampsOff(lampsNear(GS.P.x, GS.P.y, 1400, 16, true, 240), 0.08, 0, e);
  } // the fog thickens, then every light on the hill goes out but its lantern
  else if (bt === 'chief') {
    const T = engineOf();
    if (ph === 1 && T && !T.fire) {
      T.fire = 1;
      T.burnK = CHIEF.engineBurn;
      flashLight(T.x, T.y, 320, [1.6, 0.7, 0.3], 0.35);
      sfx.flareLight(T.x, T.y);
      floatText(T.x, T.y - 50, 'His fire truck is burning', '#ffb070', 15);
    } // his engine catches: it burns for half a minute, the blaze spreads off it, and then it goes up
    const n = ph === 1 ? 3 : 5;
    for (let k = 0, i = 0; k < n && i < 40; i++) {
      const a = rand(0, TAU),
        r = rand(260, 420) * GK,
        x = GS.P.x + Math.cos(a) * r,
        y = GS.P.y + Math.sin(a) * r;
      if (!freeAround(x, y, 12)) continue;
      const kk = k++;
      GS.later.push({ t: 0.3 + kk * 0.25, fn: () => GS.state === 'play' && chiefFire(x, y, rand(...CHIEF.blazeLife)) });
    }
    if (ph === 2) sfx.siren(e.x, e.y, 1);
  } // the fire spreads down the block, and goes on spreading (chief-moves.js)
  else if (bt === 'pz') {
    if (ph === 1) pzPowerOut(e);
    else {
      pzChange(e);
      sfx.siren(GS.P.x - 900, GS.P.y, 3, true);
      for (let i = 0; i < 20; i++) noise(0.08, 0.035, 220, 80, 'lowpass', 1.5 + i * 0.12);
    }
  } // the dark follows it; then the town siren, and far off, rotors
}
function recordBoss(bt, secs) {
  const pr = GS.RUN.practice;
  GS.meta.trophies = GS.meta.trophies || {};
  const t = (GS.meta.trophies[bt] = GS.meta.trophies[bt] || {}),
    k = pr ? 'pbest' : 'best',
    nb = !(t[k] <= secs);
  if (nb) t[k] = secs;
  if (!pr) {
    t.n = (t.n || 0) + 1;
    (GS.RUN.bossLog = GS.RUN.bossLog || []).push({ bt, secs, nb, first: t.n === 1 });
  }
  saveMeta();
  return { nb, first: !pr && t.n === 1 };
}
export function bossLogHtml() {
  const l = GS.RUN.bossLog || [];
  if (!l.length) return '';
  return (
    '<div class="blog">' +
    l
      .map(
        b =>
          `${(PRACTICE_SET.find(o => o.bt === b.bt) || { name: '' }).name} down in <b>${fmtT(b.secs)}</b>${b.first ? ' · first kill' : b.nb ? ' · best time' : ''}`
      )
      .join('<br>') +
    '</div>'
  );
}
// Patient Zero was a man called Daniel Hale, and every one of the dead has it from him. When he goes down they stop, all of
// them, wherever they are, and turn to where he lies with their heads hanging; his sister says goodbye; and then they come
// apart, and go. The camera goes to him for it. Skipped, or seen before, it's only shorter
function danielRests(e) {
  GS.hushAt = [e.x, e.y];
  GS.P.inv = Math.max(GS.P.inv, 4);
  const bow = k => {
      for (const z of GS.enemies) {
        if (z.dead || !(z.hush > 0)) continue;
        if (z._hu === undefined) z._hu = z.hunch || 0;
        const want = Math.atan2(e.y - z.y, e.x - z.x);
        z.a += angDiff(z.a, want) * 0.06;
        z.hl = z.a;
        z.hunch = z._hu + (1.15 - z._hu) * k;
        z.vx = z.vy = 0;
      }
    },
    go = () => {
      let n = 0;
      for (const z of GS.enemies)
        if (z.hush > 0) {
          z.hush = 0;
          if (z._hu !== undefined) z.hunch = z._hu;
          z._hu = undefined;
          if (!z.dead) n++;
          z.rout = rand(4.5, 6.5);
        }
      if (n) showStreak('They stop', 'Without him the dead leave you alone');
    };
  GS.later.push({
    t: 2.5,
    fn: () => {
      if (GS.state !== 'play') return go();
      cinePlay({
        x: e.x,
        y: e.y,
        steps: [
          [
            0.9,
            () => {
              radioCut([PATIENT.kill(), BOSS_RADIO.pz.kill].filter(Boolean)); // (over whatever was on)
            },
          ],
        ],
        reveal: 1.2,
        end: 6.4,
        key: 'pzrests',
        name: 'Daniel Hale',
        sub: 'The first one bitten · the last one down',
        onTick: t => bow(clamp(t / 1.6, 0, 1)),
        onEnd: go,
      });
    },
  });
}
export function bossDown(e, alone) {
  // the kill is a checkpoint: the horde breaks, the lights come back, the convoy drops a crate
  if (alone && GS.RUN.gzDue) {
    alone = false;
    GS.bossDue = true;
    GS.later.push({ t: 2.5, fn: gzSecond });
  } // Ground Zero: killed the first one early, so the second comes now
  const bt = e.btype,
    secs = GS.time - (e.t0 || GS.time),
    tr = recordBoss(bt, Math.round(secs)),
    nm = bossName();
  bossDeathSfx(e);
  if (alone && (GS.RUN.practice || (lastNight(GS.wave) && !GS.RUN.endless)))
    MUS.cutT =
      GS.time +
      (GS.RUN.practice
        ? 99
        : storyBoss(bt)
          ? 60 // (Daniel's: till the rotors come)
          : 4.8) /* any other night the win ending rings straight into the quiet; on the last night the silence holds until the evac fight starts */; // the band stops dead with it
  // the kill is graded: quick (inside its par) and clean (it cost you under a quarter of your health). Its crate holds
  // 3 picks for both, 2 for either, 1 otherwise
  const fast = secs <= (BOSS_PAR[bt] || 90),
    clean = (e.took || 0) < S.maxHp * 0.25,
    picks = fast && clean ? 3 : fast || clean ? 2 : 1,
    grade = fast && clean ? 'Flawless' : clean ? 'Clean kill' : fast ? 'Quick kill' : '';
  GS.RUN.bossPicks = picks;
  if (!GS.RUN.practice) {
    const sc = GS.wave <= 5 ? 40 : GS.wave <= 10 ? 80 : 150;
    GS.runSeeds += sc;
    GS.RUN.lvHold = GS.time + 1.1; // the cards wait until the kill has landed
    banner(
      `${nm} is dead`,
      `${grade ? grade + ' · ' : ''}${fmtT(secs)} · ${picks} ${picks > 1 ? 'picks' : 'pick'} in its crate${tr.first ? ' · first kill' : tr.nb ? ' · best time' : ''}`,
      false
    );
    GS.RUN.bossDawn = (BOSS_RADIO[bt] || {}).dawn;
  } else GS.RUN.pBest = tr.nb;
  if (!alone) return; // Ground Zero: the other one is still up
  GS.bossDue = false;
  GS.RUN.bossFell = GS.wave; // (radio.js tellPlace: nothing more about what the place has to fight it with)
  GS.later.push({
    t: 0.9,
    fn: () => {
      if (GS.state === 'play') lampsBack();
    },
  });
  const rests = storyBoss(bt) && !GS.RUN.practice;
  if (rests) danielRests(e);
  else {
    const L = BOSS_RADIO[bt];
    if (L)
      GS.later.push({
        t: 1.4,
        fn: () => {
          const bye = storyBoss(bt) && PATIENT.kill();
          if (bye) radio(bye[1], bye[0], 2);
          radio(L.kill, null, 2);
        },
      });
  }
  if (GS.RUN.practice) return;
  GS.queue.length = 0;
  let n = 0;
  for (const z of GS.enemies)
    if (z.type === 'egg' && !z.dead) {
      z.dead = true;
      bleed(z.x, z.y, 10, 0, 0, 10, BILE, 160);
      pool(z.x, z.y, 0.6, BILE, 30);
    }
  for (const z of GS.enemies)
    if (!z.dead && z !== e && z.type !== 'queen' && z.type !== 'flower' && z.type !== 'egg') {
      if (rests) z.hush = 99;
      else z.rout = rand(4.5, 6.5);
      z.lure = null;
      n++;
    }
  if (n && !rests) GS.later.push({ t: 2.3, fn: () => showStreak('They run away', 'The rest have no leader now') });
  if (GS.horde && !GS.horde.done && !GS.horde.finale && !GS.enemies.some(z => z.type === 'queen' && !z.dead && z !== e))
    endHorde(); // the horde it raised dies with it: what is left of it scatters, and whatever had not risen yet never does
  GS.later.push({
    t: 2.6,
    fn: () => {
      if (GS.state !== 'play') return;
      if (GS.P && GS.P.ride) return void ((GS.RUN.chaseLoot = GS.RUN.chaseLoot || {}).picks = picks); // (on the truck: its crate comes at the next place)
      const cr = dropCrate(
        undefined,
        undefined,
        undefined,
        `The boss’s crate · ammo and ${picks} free gear ${picks > 1 ? 'cards' : 'card'}`
      );
      if (cr) cr.bossPicks = picks;
    },
  });
  {
    const rw =
      (bt === 'chief' || GS.wave >= 10) && !GS.P.owned.includes('launcher')
        ? 'launcher'
        : !ownGun('auto')
          ? 'auto'
          : null;
    if (rw)
      GS.later.push({
        t: 3.4,
        fn: () => {
          if (GS.state === 'play' && GS.P && GS.P.ride) (GS.RUN.chaseLoot = GS.RUN.chaseLoot || {}).rw = rw;
          else if (GS.state === 'play') dropCrate(rw);
        },
      });
  } // the auto shotgun for your first boss, the grenade launcher for the Fire Chief
  if (lastNight(GS.wave) && !GS.RUN.endless)
    GS.later.push({
      t: rests ? 7.4 : 5, // after the boss's ending has rung out
      fn: () => {
        if (GS.state === 'play' && !GS.evac) {
          MUS.cutT = Math.min(MUS.cutT || 0, GS.time);
          nightCleared();
          startEvac();
        }
      },
    }); // the last one down: the helicopter comes now, not after the stragglers
}
export function bossName() {
  const t = GS.boss && GS.boss.btype ? GS.boss.btype : bossType();
  return t === 'pz'
    ? 'Patient Zero'
    : t === 'chief'
      ? 'Fire Chief'
      : t === 'roadkill'
        ? DISTRICTS.highway.boss
        : t === 'grave'
          ? DISTRICTS.cemetery.boss
          : DISTRICTS.town.boss;
}
/* ---------- first-run training: night 1 opens with a short drill, one control at a time ---------- */

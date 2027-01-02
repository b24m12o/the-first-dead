/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How the Gravekeeper is beaten: he's buried. He put the whole town in the ground and nobody ever did it for him, and
// there's that much of the hill caked on him that bullets do next to nothing. So:
//  - get him into an open grave: blind, he walks into one; under the ground, he can be led across one (grave-pits.js)
//  - its headstone has come loose under his weight. Shoot it, shove it or blow it over (game/headstones.js) and it comes
//    down across his back and bears him into the edge of the grave
//  - under it he can be hurt, by a third of all he has at the most; and he's no less dangerous for it. He drags himself
//    out to whichever side you've left open, heave by heave: stand there and he has to try another, and lose some of what
//    he'd gained. But that's within reach of him. The spade comes round flat along the grass, his hand goes for your feet and
//    holds you there for the spade, and further off it's a spadeful of earth in your eyes. Right behind the stone is the
//    one place he can't get at you, and nowhere to stop him from
//  - out far enough, or hurt enough, he gets his arms under him and throws it off, and that grave's gone. He rings for
//    more of them to open (sinkGrave)
//  - the last of him goes while he's under a stone: he slides down, his coffin is dragged in after him by its chain, the
//    earth comes in over them both and the stone lies down on top. He's never killed on his feet
// The stone's the same one all through: where it stood, going over, across his back, and thrown off or lying on him.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { angDiff, clamp, lerp, rand } from '../core/util.js';
import { MW, TILE, grid, ttype } from '../world/map.js';
import { sfx } from '../audio/sfx.js';
import { radarTile } from '../ui/radar.js';
import { showStreak } from '../ui/callouts.js';
import { chips, dent, dust, shake } from '../render/effects.js';
import { stoneAt } from '../render/decor.js';
import { drawPick3D, tipped } from '../render/fig3d.js';
import { drawEnemy } from '../render/draw-enemies.js';
import { letGo } from '../world/dropped.js';
import { freeAround } from '../game/boss-flow.js';
import { hurtPlayer } from '../game/combat.js';
import { bossWarn, earthFlung, slabHit } from './bosses.js';
import { knows, learnt, rated } from './fightback.js';
import { GRAVE_PIT, shutGrave } from './grave-pits.js';

// hard, pit: what gets through to him on his feet, and down in a grave with nothing on him; least: he can't be brought
// lower than this (of all he has) but under a stone; takes: the most he can lose each time he's under one; crush: what the
// stone takes as it lands; rate: how fast he can be hurt there (fightback.js rated); crawl: how long he takes to drag himself out, by phase, with nobody in
// his way (s), hold: and the longest he's under it; block: this near him, and this much either side of where he's going (radians),
// you're in his way, sick: for how long before he tries another, lost: and how much of it he loses by that; spade, grab: how far
// those reach, earth: and that; gap: between two of them, by phase; grip: how long he has hold of you before the spade; spent: with less of him left than
// this he can't shift it, and he's there till he's finished; off: how long he takes to throw it off, and at when
// (of that) it leaves his back, r: who's that near then is knocked down; high: how tall a stone reaches his back
// from where it stood (a lower one slides in over the crumbling edge), rest: how far over it lies on him (0 up, 1 flat); lies: how
// deep he is in the grave, bent over its edge under that;
// deep: how far he goes down at the last; blind: how long he can't see, his eyes full of earth, once he's out (s): the next
// grave's there to be used, lantern or no lantern
export const BURY = {
  hard: 0.1,
  pit: 0.25,
  least: 0.03,
  takes: 0.34,
  crush: 0.05,
  rate: [0.05, 0.032, 0.06, 0.25],
  crawl: [3.8, 3.5, 3.2],
  hold: [15, 14, 13],
  block: 118,
  wide: 1,
  sick: 0.5,
  lost: 0.3,
  spade: 76,
  grab: 56,
  earth: 190,
  gap: [1.5, 1.25, 1],
  grip: 1.15,
  spent: 0.1,
  off: 1.1,
  when: 0.62,
  r: 62,
  high: 62,
  rest: 0.7,
  lies: -31,
  deep: -150,
  blind: 7,
};
const EARTH = [0.3, 0.23, 0.16];
// the headstone a grave was dug for
export const headOf = p => p.tiles[0] - MW;
const inIt = (e, p) => !e.dead && e.pit === p && (e.st === 'pit' || e.st === 'buried');
// he's fought this way wherever there are graves
export const graveHard = e => e.btype === 'grave' && !!GS.pits && GS.pits.length > 0 && e.st !== 'buried';
// how much can be taken off him just now
export const graveTakes = e =>
  e.btype !== 'grave' || !GS.pits || !GS.pits.length
    ? Infinity
    : e.st !== 'buried'
      ? Math.max(0, e.hp - e.maxHp * BURY.least)
      : (e.ph || 0) >= 2
        ? Infinity
        : Math.max(0, e.hp - (e.buHp - e.maxHp * BURY.takes));

// ---- the stone ----
// the grave it would fall on him in (game/headstones.js, as it starts to go)
export const pitOf = i => (GS.pits || []).find(p => headOf(p) === i && !p.filled) || null;
export const heldIn = p => !!GS.boss && inIt(GS.boss, p);
// it's on its way: he's not out of there before it lands. He turns from it
export function stoneComes(e) {
  e.stT = Math.max(e.stT, GRAVE_PIT.out + 0.7);
  e.ducks = true;
  sfx.grunt(e.x, e.y, true);
}
// how far it slides in, going over (u: 0 to 1, how far along that is)
export const slideOf = (g, u) => Math.max(0, BURY.high - HIGH[g.k] * g.s) * u ** 1.6;
export const tallOf = g => HIGH[g.k] * g.s;
const HIGH = [38, 64, 36, 37, 80, 65, 17, 19]; // (how tall each of them is: tools/mesh/graves.mjs)
// and it's on him
export function stoneOn(e, p, s) {
  e.st = 'buried';
  e.ducks = false;
  e.buT = e.offT = 0;
  e.buHp = e.hp;
  e.busyT = 9;
  e.stunT = e.recT = 0;
  e.push = 0;
  e.lant = e.lampK = 0; // (and his lantern: lantern.js)
  e.burn = e.burnV = 0; // (borne down into the earth: it puts him out)
  p.stone = { k: s.g.k, s: s.g.s, a: s.g.a, x: s.g.x, y: s.g.y + slideOf(s.g, 1), over: BURY.rest, E: { still: true } };
  const x = p.x,
    y = p.y - 8;
  dust(x, y, 18, 130, 1.5, 1.1, EARTH);
  chips(x, y, 16, [0.62, 0.6, 0.56], 4, 330);
  chips(x, p.y + 30, 8, [0.36, 0.28, 0.2], 4, 240);
  sfx.logDown(x, y, 1);
  sfx.crunch(x, y);
  sfx.roar(x, y, 'grave');
  shake(0.5);
  GS.hitstop = Math.max(GS.hitstop || 0, 0.07);
  if (!e.slabGone) slabHit(e, 1e9, x, y); // (the one on his back, broken under it)
  e.hp -= Math.min(e.maxHp * BURY.crush, graveTakes(e), e.hp - 1);
  e.flash = 0.08;
  if (!knows('grave'))
    showStreak('He is under the stone', 'Shoot him now · he gets out on the side you leave open', true);
  learnt('grave');
  e.bury = { t: 0, lost: 0, side: away(e, p), out: 0, cov: 0, next: 0.9, n: 0, hit: null, x0: p.stone.x };
}
// the way out for him: to the left, to the right or straight ahead, whichever's furthest from you
const SIDES = [0, Math.PI / 2, Math.PI];
const you = p => Math.atan2(GS.P.y - p.y, GS.P.x - p.x);
const away = (e, p) => SIDES.slice().sort((a, b) => Math.abs(angDiff(b, you(p))) - Math.abs(angDiff(a, you(p))))[0];
export const buriedTakes = (e, dmg) => (e.bury ? rated(e, e.bury, dmg, BURY.rate) : dmg);
// what he does to you from under there, by how far off you are
const BLOWS = {
  // round flat along the ground, all the way across in front of him
  spade: {
    wind: 0.55,
    after: 0.35,
    go: (e, F) => {
      sfx.crunch(e.x, e.y);
      if (nearYou(e) < BURY.spade && Math.abs(angDiff(F.hit.a, youAt(e))) < 1.25)
        hurtPlayer(e.dmg * 0.7, e.x, e.y, 'the Gravekeeper');
    },
  },
  // his hand out after your feet
  grab: {
    wind: 0.5,
    after: 0.3,
    go: (e, F) => {
      const P = GS.P,
        d = nearYou(e);
      sfx.dig(e.x + Math.cos(F.hit.a) * 40, e.y + Math.sin(F.hit.a) * 40);
      dust(e.x + Math.cos(F.hit.a) * 44, e.y + Math.sin(F.hit.a) * 44, 4, 50, 1, 0.7, EARTH);
      if (
        d > BURY.grab + 6 ||
        P.dashT > 0 ||
        P.inv > 0 ||
        P.held ||
        P.ride ||
        Math.abs(angDiff(F.hit.a, youAt(e))) > 0.6
      )
        return;
      P.held = e;
      e.grip = 1;
      F.hit.has = BURY.grip;
      hurtPlayer(4 * (1 + 0.04 * GS.wave), e.x, e.y, 'the Gravekeeper');
      sfx.grunt(e.x, e.y, true);
      shake(0.15);
    },
  },
  earth: { wind: 0.55, after: 0.55, go: (e, F) => earthFlung(e, F.hit.a, 0.3) },
};
const nearYou = e => (GS.state === 'play' ? Math.hypot(GS.P.x - e.x, GS.P.y - e.y) : 1e9),
  youAt = e => Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
function strike(e, F, ph) {
  const d = nearYou(e),
    a = youAt(e);
  F.next = F.t + 0.25;
  if (d > BURY.earth || Math.abs(angDiff(Math.PI / 2, a)) > 1.9) return; // (too far; or behind the stone)
  const k = d < BURY.grab && F.n % 2 ? 'grab' : d < BURY.spade ? 'spade' : 'earth';
  F.n++;
  F.hit = { k, a, t: 0, done: false, has: 0 };
  F.next = F.t + BURY.gap[ph] * (k === 'earth' ? 1.7 : 1) + BLOWS[k].wind;
  if (k === 'spade') e.clawW = e.clawT = 0.85;
  sfx.grunt(e.x, e.y);
}
function blow(e, F, dt) {
  const H = F.hit,
    B = BLOWS[H.k],
    P = GS.P;
  H.t += dt;
  if (!H.done && H.t < B.wind - 0.2) H.a += clamp(angDiff(H.a, youAt(e)), -2.5 * dt, 2.5 * dt); // (he's settled on where, by the last of it)
  if (!H.done && H.t >= B.wind) {
    H.done = true;
    B.go(e, F);
  }
  if (H.has > 0) {
    // he has you by the ankle: in toward him, and the spade comes up
    if (P.held !== e) H.has = 0;
    else {
      H.a = youAt(e);
      const d = nearYou(e) || 1;
      if (d > 38) (P.vx += ((e.x - P.x) / d) * 260 * dt), (P.vy += ((e.y - P.y) / d) * 260 * dt);
      if ((H.has -= dt) <= 0) {
        P.held = null;
        hurtPlayer(e.dmg * 0.8, e.x, e.y, 'the Gravekeeper');
        sfx.crunch(e.x, e.y);
        shake(0.25);
      }
    }
    H.t = B.wind;
  } else if (H.t > B.wind + B.after) F.hit = null;
}
// under it: he heaves at it, again and again, and it gives a little each time; then he has his arms under him
export function tickBuried(e, dt, ph) {
  const p = e.pit,
    S = p.stone;
  e.buT += dt;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  const spent = e.hp < e.maxHp * BURY.spent,
    F = e.bury;
  F.t += dt;
  if (F.hit) blow(e, F, dt);
  else if (!e.offT && GS.state === 'play') {
    const way = Math.abs(angDiff(F.side, you(p))),
      inWay = nearYou(e) < BURY.block && way < BURY.wide;
    F.cov = Math.max(0, F.cov + (inWay ? dt : -dt));
    if (F.cov > BURY.sick) {
      // you're in his way: he'll try another
      F.cov = 0;
      F.side = away(e, p);
      F.out = Math.max(0, F.out - BURY.lost);
      sfx.grunt(e.x, e.y, true);
    }
    if (!inWay) F.out += (dt / BURY.crawl[ph]) * (0.4 + 1.2 * Math.max(0, Math.sin(e.buT * 5.2)));
    if (spent) F.out = Math.min(F.out, 0.5);
    if (F.t > F.next) strike(e, F, ph);
  }
  // he lies toward where he's going, or what he's hitting
  F.turn =
    (F.turn || 0) +
    (clamp(angDiff(Math.PI / 2, F.hit ? F.hit.a : F.side), -1, 1) * (F.hit ? 1 : 0.75) - (F.turn || 0)) *
      Math.min(1, dt * (F.hit ? 11 : 6));
  e.face = Math.PI / 2 + F.turn;
  if (!e.offT && !spent && (F.out >= 1 || e.buT >= BURY.hold[ph] || graveTakes(e) <= 0) && e.buT > 0.8 && !F.hit) {
    e.offT = 1e-6;
    bossWarn({ x: p.x, y: p.y, r: BURY.r / GK, dur: BURY.off * BURY.when, k: 'rock' });
    sfx.roar(e.x, e.y, 'grave');
    sfx.scrape(e.x, e.y);
  }
  const go = 15 * Math.min(1, F.out); // (hauled that far over the edge)
  e.x += (p.x + Math.cos(F.side) * go - e.x) * Math.min(1, dt * 9);
  e.y += (p.y + GRAVE_PIT.stand + Math.max(0, Math.sin(F.side)) * go - e.y) * Math.min(1, dt * 9);
  if (S) S.x += (F.x0 + (e.x - p.x) * 0.7 - S.x) * Math.min(1, dt * 9);
  const sq = Math.sin(e.buT * 3.6);
  let to = sq > 0 ? sq ** 3 : 0;
  if (e.offT) {
    e.offT += dt;
    to = 1 + 2.6 * clamp(e.offT / (BURY.off * BURY.when), 0, 1) ** 2;
  }
  e.push += (to - e.push) * Math.min(1, dt * 14);
  const k = clamp(e.buT * 5, 0, 1); // (driven down by it, and up again a little onto the edge)
  e.z =
    lerp(GRAVE_PIT.sink, BURY.lies, k * k * (3 - 2 * k)) -
    9 * Math.exp(-(((e.buT - 0.06) / 0.05) ** 2)) +
    2 * clamp(e.push, 0, 1);
  if (S) S.over = BURY.rest + 0.05 * Math.exp(-e.buT * 9) * Math.cos(e.buT * 30) - 0.06 * e.push - 0.035 * Math.max(0, e.push - 1) ** 2; // prettier-ignore
  if (Math.random() < dt * (4 + 14 * e.push)) dust(p.x + rand(-18, 18), p.y + rand(-34, 38), 1, 40, 1, 0.7, EARTH);
  if (Math.random() < dt * 2) sfx.dig(p.x, p.y + 30);
  if (S && e.offT > BURY.off * BURY.when) throwOff(e, p, S);
  if (e.offT < BURY.off) return;
  // and out of it, as out of any (grave-pits.js)
  e.st = 'pit';
  e.bury = null;
  e.stT = e.busyT = GRAVE_PIT.out;
  e.push = 0;
}
function throwOff(e, p, S) {
  const [o, R] = stoneAtRest(S),
    way = [rand(-26, 26), -60, 60, -95, 95].find(v => freeAround(p.x + v, p.y - TILE - 90, 30)) ?? 0, // (up past where it stood, clear of any fence there)
    d = letGo('st_grave' + S.k, R, o, S.s, [way, -74, 96], [2.6, rand(-0.5, 0.5), rand(-0.6, 0.6)]);
  if (d) d.E.still = true;
  p.stone = null;
  e.dirt = true; // (and out of there with his eyes full of earth: grave-pits.js tickPit)
  dust(p.x, p.y - 10, 16, 150, 1.4, 1, EARTH);
  chips(p.x, p.y - 10, 12, EARTH, 4, 300);
  sfx.thump(p.x, p.y);
  shake(0.45);
  const P = GS.P,
    dx = P.x - p.x,
    dy = P.y - p.y,
    L = Math.hypot(dx, dy) || 1;
  if (GS.state === 'play' && L < BURY.r && P.inv <= 0) {
    hurtPlayer(e.dmg * 0.7, p.x, p.y, 'the Gravekeeper');
    P.vx += (dx / L) * 420 * GK;
    P.vy += (dy / L) * 420 * GK;
  }
}
const stoneAtRest = S => [[S.x, S.y, 0], tipped(S.over, Math.PI / 2, S.a)];

// ---- the last of him ----
// killed under it (game/combat.js killEnemy): the one on the street's taken away, and he goes on down, just as he was
export function layToRest(e) {
  const p = e.pit;
  e.keep = 0;
  e.dying = 99;
  if (GS.P.held === e) GS.P.held = null;
  const t = {
    ...e,
    dead: false,
    dying: undefined,
    st: 'tomb',
    under: true,
    dv: {},
    bare: true, // (nothing in his hands: it has all been let go of)
    slabGone: true,
    lant: 0,
  };
  GS.tomb = { e: t, p, t: 0, z0: e.z, shut: false };
  p.fill = 0;
}
const TOMB = { sink: [0.25, 1.9], shut: [1.5, 3], lie: [1.7, 2.35] }; // (when he goes down, the earth comes in, and the stone lies down)
const along = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
export function tickTomb(dt) {
  const T = GS.tomb;
  if (!T || T.done) return;
  const { e, p } = T,
    S = p.stone,
    t0 = T.t;
  T.t += dt;
  const go = along(T.t, TOMB.sink);
  e.tombT = T.t;
  e.push = Math.max(0, e.push - dt * 3);
  e.z = lerp(T.z0, BURY.deep, go * go);
  e.y = lerp(e.y, p.y, dt * 3);
  p.fill = along(T.t, TOMB.shut);
  if (Math.random() < dt * 26 * (1 - p.fill * 0.6))
    dust(p.x + rand(-20, 20), p.y + rand(-38, 38), 1, 34, 1.1, 0.8, EARTH);
  if (Math.floor(t0 * 4) !== Math.floor(T.t * 4) && T.t < 2.6) {
    chips(p.x + rand(-16, 16), p.y + rand(-34, 34), 3, EARTH, 4, 70);
    sfx.dig(p.x, p.y);
  }
  if (S) {
    const k = along(T.t, TOMB.lie);
    // (it lies down on the fresh earth, along the middle of the grave)
    S.over = lerp(BURY.rest, FLAT, k ** 2.4);
    S.y = lerp(S.y0 ?? (S.y0 = S.y), p.y - 2 - (HIGH[S.k] * S.s) / 2, k);
    S.z = 1.2 * Math.sin(k * Math.PI);
    if (k >= 1 && !T.shut) {
      T.shut = true;
      (GS.lying = GS.lying || []).push({ stone: true, m: 'grave' + S.k, x: S.x, y: S.y, a: S.a, fa: Math.PI / 2, s: S.s, id: 'tomb' }); // prettier-ignore
      p.stone = null;
      dust(p.x, p.y, 20, 120, 1.5, 1.1, EARTH);
      sfx.logDown(p.x, p.y, 1);
      sfx.thump(p.x, p.y);
      sfx.bell(p.x, p.y);
      shake(0.3);
    }
  }
  if (T.t > TOMB.shut[1]) {
    T.done = true;
    shutGrave(p);
  }
}
const FLAT = 0.94; // (as the rest of them that have gone over lie: draw-props.js drawLying)

// ---- a new one ----
// the ground falls in, a stretch of it at a time, where the town's old coffins have rotted through
// t: how long that takes (s); far: how far from you (px, life size), and else: with none there
export const SINK = { t: 1.1, far: [130, 560], else: [90, 1500] };
export function tickSinking(dt) {
  for (const p of GS.pits || []) {
    if (!p.sinks) continue;
    p.sinks -= dt;
    p.fill = clamp(p.sinks / SINK.t, 0, 1);
    if (Math.random() < dt * 34) dust(p.x + rand(-18, 18), p.y + rand(-38, 38), 1, 44, 1, 0.8, EARTH);
    if (Math.random() < dt * 12) chips(p.x + rand(-16, 16), p.y + rand(-34, 34), 2, EARTH, 4, 90);
    // whoever's on it is off it
    for (const o of [GS.P, ...GS.buddies, ...GS.enemies]) {
      if (!o || o.dead || o.type === 'queen') continue;
      const dx = o.x - p.x,
        out = TILE / 2 + 9 - Math.abs(dx);
      if (out > 0 && Math.abs(o.y - p.y) < TILE + 8) o.x += Math.sign(dx || 1) * Math.min(out, dt * 110);
    }
    if (p.sinks <= 0) {
      p.sinks = p.fill = 0;
      p.open();
    }
  }
}

// ---- drawn ----
export function tombProps(push) {
  const T = GS.tomb;
  if (T && !T.done) push(T.e.y + 240, drawEnemy, T.e);
  for (const p of GS.pits || []) if (p.stone) push(p.y + 241, drawStoneOn, p);
}
function drawStoneOn(p) {
  const S = p.stone,
    E = S.E;
  E.eye = (GS.tomb && GS.tomb.p === p ? GS.tomb.e : GS.boss || p).y; // (in one depth with him)
  const [o, R] = stoneAtRest(S);
  drawPick3D(E, 'st_grave' + S.k, R, o[0], o[1], S.z || 0, S.s, S.s, 1, 9999);
}
// (its tile's free from the moment it's down)
export function stoneUp(i) {
  grid[i] = 0;
  ttype[i] = 0;
  GS.flowTile = -1;
  radarTile(i);
  const g = stoneAt(i);
  dent(g.x, g.y, 1, 0.9, 120);
}

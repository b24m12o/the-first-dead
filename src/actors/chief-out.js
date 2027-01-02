/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Fire Chief, put out (game/hose.js). He can be hurt now, and he knows it. He doesn't kneel for it: he comes at you
// with the axe, the same few blows in the same order, and then he looks round for a fire. Anything that burns will do: one
// of his own on the road, a car, his engine, the drums in the station. He goes to it, bends, puts his arm in it, and he's
// alight again. So shoot him on his way there and he turns on you instead; stand in it, and you've the axe to deal with;
// and what you put out with the hose beforehand he hasn't got to go to. With nothing burning in reach he has to strike a
// flare on himself, and that takes him a good while to get round to (chief-moves.js chiefBurn). At the last he can't any
// more, and only comes at you
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { clamp, rand } from '../core/util.js';
import { cars, fires } from '../world/map.js';
import { blockPt } from '../world/nav.js';
import { freeAround } from '../game/boss-flow.js';
import { flashLight, sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { bossAct, chiefChop, chiefRush, interruptBoss } from './bosses.js';
import { CHIEF, carBetween, chiefRelight, openWay } from './chief-moves.js';
import { rated } from './fightback.js';

// stagger: how long he reels as he goes out; rate: how fast he can be hurt (fightback.js rated); run: what he does, over
// and over, by phase; pace: how fast he comes at you with the axe (px/s: you're a little faster), rush: for how long at the most, cuts: how
// many times he swings, cut: how hard (of his full blow: he has the use of it often); breath: how long he stops for, with no fire to go to. wind: how long he's braced before he comes, charge: from how far off at the most (px). go: how fast he makes for
// one, far: from how far off, turn: how much has to come off him on the way (of all he has) for him to turn on you, reel: how
// long that stops him; dip: how long he's bent over it
export const OUT = {
  stagger: 0.7,
  rate: [0.04, 0.032, 0.06, 0.25],
  run: [
    ['rush', 'axe', 'rush', 'fire'],
    ['rush', 'chop', 'rush', 'axe', 'fire'],
    ['rush', 'rush', 'chop', 'axe', 'rush', 'fire'],
  ],
  pace: [112, 122, 130],
  rush: 2.6,
  cuts: 2,
  cut: 0.75,
  wind: [0.55, 0.5, 0.45],
  charge: 330,
  breath: [1.8, 1.5, 1.2],
  go: 112,
  far: 430,
  turn: 0.05,
  reel: 0.5,
  dip: 1.2,
};
export const outTakes = (e, dmg) => rated(e, e.fury, dmg, OUT.rate);
export const startFury = e =>
  (e.fury = { t: 0, lost: 0, i: 0, rush: 0, cuts: 0, was: false, to: null, at: 0, look: 0 });
// (near his end there's no lighting him again)
export const spent = e => e.ph >= 2 && e.hp < e.maxHp * CHIEF.spent;

// ---------- what's burning ----------
// { x, y, stop: how near he has to be to it, on(): it still burns }
function burning(e) {
  const L = [];
  for (const f of GS.firePools) {
    const d = Math.hypot(f.x - e.x, f.y - e.y);
    if (f.life > d / OUT.go + 2)
      L.push({ x: f.x, y: f.y, stop: blockPt(f.x, f.y) ? f.r + e.r + 6 : f.r * 0.4 + 16, on: () => f.life > 0.3 });
  }
  for (const f of fires) if (!f.tip && !(f.out > 0)) L.push({ x: f.x, y: f.y, stop: e.r + 16, on: () => !(f.out > 0) });
  for (const c of cars)
    if (c.fire && !c.dead) L.push({ x: c.x, y: c.y, stop: e.r + (c.truck ? 36 : 28), on: () => c.fire && !c.dead });
  return L;
}
// one he can walk straight to, the nearest
function nearFire(e) {
  let best = null,
    bd = OUT.far;
  for (const f of burning(e)) {
    const d = Math.hypot(f.x - e.x, f.y - e.y);
    if (d >= bd) continue;
    let ok = true;
    for (let s = 12; s < d - f.stop && ok; s += 10)
      ok = freeAround(e.x + ((f.x - e.x) * s) / d, e.y + ((f.y - e.y) * s) / d, e.r * 0.7);
    if (ok) (best = f), (bd = d);
  }
  return best;
}

// ---------- what he does ----------
// every frame he's out (queen.js)
export function furyTick(e, dt) {
  const F = e.fury;
  if (!F) return;
  F.t += dt;
  if (F.to && e.stunT > 0) return void turned(e); // (thrown off it by something else)
  if (!F.to || F.to.on()) return void (F.to && F.lost - F.at > OUT.turn && turned(e));
  F.to = null; // (it has gone out on him)
  if (e.st === 'act' && e.act === 'kindle') {
    interruptBoss(e);
    e.st = 'move';
    e.busyT = 0.3;
    sfx.hiss(e.x, e.y);
  }
}
// shot off his way to it, or off the fire itself: he reels, and it's you he wants
function turned(e) {
  interruptBoss(e);
  e.fury.to = null;
  e.st = 'move';
  e.stunT = Math.max(e.stunT, OUT.reel);
  e.busyT = e.stunT + 0.1;
  e.fury.i = e.fury.i - (e.fury.i % OUT.run[e.ph].length); // (from the top)
  sfx.grunt(e.x, e.y, true);
}
// what next (bosses.js bossChief)
export function furyNext(e, dist, dt, ph) {
  const F = e.fury;
  if (F.to) return;
  if (F.rush > 0) {
    // on his way to you with the axe, or swinging it (queen.js closeSwing)
    F.rush -= dt;
    if (e.clawT > 0 && !F.was) F.cuts++;
    F.was = e.clawT > 0;
    if (F.was) F.rush = Math.max(F.rush, 0.1);
    else if (F.cuts >= OUT.cuts) F.rush = 0;
    return;
  }
  const R = OUT.run[ph],
    k = R[F.i++ % R.length];
  if (k === 'fire') {
    const f = spent(e) ? null : nearFire(e);
    if (f) {
      F.to = f;
      F.at = F.lost;
      sfx.breath(e.x, e.y, true);
    } else {
      e.recT = OUT.breath[ph];
      e.busyT = e.recT + 0.1;
    }
  } else if (k === 'rush' && e.los && dist > 130 * GK && dist < OUT.charge && !carBetween(e, dist)) {
    const a = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
    e.lnN = 0;
    chiefRush(e, OUT.wind[ph], Math.max(60, openWay(e, a, dist + 40)));
  } else if (k === 'chop' && dist < 330 * GK) chiefChop(e, OUT.wind[ph] + 0.05);
  else {
    F.rush = OUT.rush;
    F.cuts = 0;
    F.was = false;
  }
}
// how he goes, when he's nothing else to do: at you, or to the fire (queen.js). (way: round a building, or through its wall)
export function furyPace(e, ux, uy, dist, ph, way) {
  const F = e.fury;
  if (F.to) {
    const dx = F.to.x - e.x,
      dy = F.to.y - e.y,
      d = Math.hypot(dx, dy) || 1;
    if (d < F.to.stop + 4 && !(e.clawT > 0)) return kindle(e, Math.atan2(dy, dx));
    const v = e.clawT > 0 ? 40 : OUT.go;
    e.tvx = (dx / d) * v;
    e.tvy = (dy / d) * v;
    if (!(dist < 180 * GK)) e.face = Math.atan2(dy, dx); // (you in reach of the axe: he looks at you)
    return;
  }
  if (way) return;
  const v = e.recT > 0 ? 0 : e.clawT > 0 ? 40 : dist < 80 * GK ? -40 : dist < 110 * GK ? 0 : OUT.pace[ph];
  e.tvx = ux * v;
  e.tvy = uy * v;
}
// there: down over it, his arm in it, and it runs up his sleeve
function kindle(e, a) {
  bossAct(
    e,
    'kindle',
    OUT.dip,
    () => {
      if (!e.fury || !e.fury.to) return;
      chiefRelight(e);
      if (!(GS.meta.tips ??= {}).chiefFire)
        (GS.meta.tips.chiefFire = 1), showStreak('He lit himself again', 'Shoot him when he goes to a fire', true);
    },
    {
      face: a,
      busy: 0.1,
      tick: () => {
        e.vx *= 0.7;
        e.vy *= 0.7;
        if (Math.random() < 0.25) sparks(e.x + Math.cos(a) * 20 + rand(-8, 8), e.y + Math.sin(a) * 20 - 8, [1, 0.6, 0.25], 2, 130); // prettier-ignore
        if (Math.random() < 0.12)
          flashLight(e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18, 150, [1.3, 0.65, 0.25], 0.15);
      },
    }
  );
  sfx.flareLight(e.x, e.y);
}
// how far it has caught on him, as he's bent there (chief-moves.js chiefBurn: his flames)
export const catching = e =>
  e.st === 'act' && e.act === 'kindle' ? clamp((OUT.dip - e.stT - 0.35) / 0.8, 0, 1) * 0.7 : 0;

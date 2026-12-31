/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Rolling at the last moment. Whatever has thrown itself at you goes where you were, and what it threw itself with goes on
// without you: a walker's lunge ends on its face, a riot cop's shove leaves its shield down, a brute that charged stands
// there and shakes its head, and a giant is a good second longer getting itself back, and feels what you do to it in that
// time. You have your breath back sooner too. Rolling early gets you out of the way, as ever, and nothing more.
// Only what has begun counts: a lunge in the air, a charge under way, a blow about to land. And it has to come through the
// place you rolled from (it was going to get you) and miss you.
import { d2 } from '../core/util.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { sfx } from '../audio/sfx.js';
import { dust, floatText } from '../render/effects.js';
import { saveMeta } from '../core/settings.js';
import { ticker } from '../ui/callouts.js';
import { tripOver } from './combat.js';
import { S } from './state.js';

export const NICK = {
  for: 0.45, // seconds from the start of the roll that a blow can still be for where you stood
  sure: 0.08, // (and it's certain it missed)
  brute: 1.25, // what each of them loses by it: seconds
  cop: 1.3,
  dog: 0.75,
  giant: 0.7, // (on top of the rest it would have had)
  more: 1.35, // what your rounds do to a giant in that time
  again: 0.35, // the roll is ready again in this much of its time
};
// a roll, or a hop back, has begun (abilities.js)
export function nickFrom(p) {
  p.nick = { x: p.x, y: p.y, t: 0, hits: null };
}
export const THROWN = { leap: 1, charge: 1, bash: 1, rush: 1, sprint: 1 };
const inWay = (w, x, y, r) => {
  const c = w.follow || w;
  if (!w.lane) return d2(c.x, c.y, x, y) < (w.r + r) ** 2;
  const dx = x - w.x,
    dy = y - w.y,
    s = Math.sin(w.a),
    k = Math.cos(w.a),
    al = dx * k + dy * s;
  return al > 0 && al < w.len && Math.abs(dy * k - dx * s) < w.w / 2 + r;
};
const swung = w => w.owner && w.owner.type === 'queen' && w.k !== 'rock' && w.k !== 'bile' && (w.lane || w.r > 90 * GK);
// this one threw itself through there, or at you as you rolled (enemy-ai.js)
export function nickBy(e) {
  const n = GS.P.nick;
  if (!n || e.dead || e.slip || (n.hits && n.hits.some(h => h.e === e))) return;
  (n.hits = n.hits || []).push({ e, t: 0 });
}
// a giant comes down out of the air (projectiles.js bossSlam)
export function nickLand(e, r) {
  const n = GS.P.nick;
  if (n && n.t < NICK.for && d2(e.x, e.y, n.x, n.y) < r * r) nickBy(e);
}
// every tick (core/update.js), before the warnings that have run out are cleared
export function nickTick(dt) {
  const p = GS.P,
    n = p.nick;
  for (const e of GS.enemies) if (e.slip) slipped(e, dt);
  if (!n) return;
  n.t += dt;
  if (n.t < NICK.for) {
    for (const e of GS.enemies) {
      if (THROWN[e.st]) e.flung = GS.time;
      // (the lunge itself is over in a fifth of a second: what it carries through with counts)
      else if (!(GS.time - (e.flung ?? -9) < 0.3)) continue;
      if (!(e.z > 14) && !(e.down > 0) && d2(e.x, e.y, n.x, n.y) < (e.r + p.r) ** 2) nickBy(e);
    }
    for (const w of GS.warns) if (w.t >= w.dur && swung(w) && inWay(w, n.x, n.y, p.r * 0.3)) nickBy(w.owner);
  }
  for (const h of n.hits || []) if ((h.t += dt) >= NICK.sure && !h.did) (h.did = true), missed(h.e, p);
  if (n.t > NICK.for + NICK.sure) p.nick = null;
}
// it went through where you were, and you weren't there
function missed(e, p) {
  if (e.dead) return;
  const big = e.type === 'queen' || e.type === 'beetle';
  if (e.type === 'queen') e.slip = NICK.giant + 2.5;
  else if (e.type === 'beetle') {
    e.st = 'stun';
    e.stT = NICK.brute;
    e.kx += e.lx * 230 * GK; // (all that weight takes it on a few steps)
    e.ky += e.ly * 230 * GK;
    dust(e.x, e.y, 7, 70, 1.1, 0.8);
    sfx.grunt(e.x, e.y);
  } else if (e.shield) {
    e.st = 'move';
    e.stT = NICK.cop + 1;
    e.stag = Math.max(e.stag || 0, NICK.cop);
    e.wbT = 0.6;
  } else if (e.type === 'hound') e.stag = Math.max(e.stag || 0, NICK.dog);
  else if (!tripOver(e, Math.atan2(e.ly, e.lx))) return;
  // (and not before he's on his feet again: thrown out of the middle of a roll, he'd be upside down)
  p.dashCd = Math.min(p.dashCd, Math.max(S.dashCd * NICK.again, p.tumble || 0, (p.dashT || 0) + 0.12));
  GS.slowmo = Math.max(GS.slowmo, big ? 0.26 : 0.12); // (a held breath, no more)
  sfx.nick(big);
  floatText(e.x, e.y - 34, 'Off balance', '#cfd6d9', 13);
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.nicks = (GS.RUN.metrics.nicks || 0) + 1;
  const m = GS.meta;
  if (!m || !GS.RUN || GS.RUN.practice || (m.tips && m.tips.t_nick)) return;
  m.tips = m.tips || {};
  m.tips.t_nick = true;
  saveMeta();
  ticker('You rolled at the last moment: it’s off balance. Hit it now.');
}
// a giant sags as soon as what it was doing is done, and is that much longer over it
function slipped(e, dt) {
  e.slip -= dt;
  if (e.dead || e.slip <= 0) e.slip = 0;
  else if (e.st === 'move' && !e.slipOn) {
    e.slipOn = true;
    e.recT = Math.max(e.recT || 0, 0.5) + NICK.giant;
    e.slip = e.recT;
  }
  if (!e.slip) e.slipOn = false;
}
export const nickHurt = e => (e.slipOn ? NICK.more : 1);

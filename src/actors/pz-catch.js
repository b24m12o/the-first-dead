/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Patient Zero, held by the magnet (drip.js), isn't done with you. The magnet is pulling at everything steel in the car park:
// stretchers, carts, drip stands, one after another, and they come by within reach of him. He takes each out of the air
// as it passes and throws it at you. It lies where it came down till the magnet has it again, and comes back the way
// it went: through you, if you're standing there. Come close, and he strikes at you with that hand instead.
// It's the same stretcher all through: on the road, in the air, in his hand, and back on the road (game/magnet.js M.loose)
import { GS } from '../core/gs.js';
import { angDiff, clamp, lerp, rand } from '../core/util.js';
import { sfx } from '../audio/sfx.js';
import { chips, dust, shake, sparks } from '../render/effects.js';
import { GK } from '../core/scale.js';
import { hurtPlayer } from '../game/combat.js';
import { bossWarn } from './bosses.js';
import { aheadOf } from './queen.js';

// gap: between one thrown and the next coming, by phase; keep: how many of them the magnet leaves for him as it starts;
// rattle: how long one shakes where it lies before it goes; v: how fast it comes; has: how long he has hold of it, over his
// shoulder, before he throws; air: how long it's in the air, and so much more a px; dmg: what it does as it comes down (of his
// blow), and r: how near; by: what it does on its way in to him; swat: how near you come before he strikes, how long that takes, and
// how often
export const CATCH = {
  gap: [1.5, 1.15, 0.9],
  keep: 5,
  rattle: 0.35,
  v: [120, 620],
  has: 0.62,
  air: [0.3, 1 / 620],
  dmg: 0.6,
  r: 30,
  by: 13,
  swat: { near: 62, wind: 0.5, every: 1.5 },
};
// the nearest of it's left for him when the magnet starts
export function keepSome(e) {
  const M = GS.mag;
  for (const o of M.loose) o.keep = false;
  M.loose
    .filter(o => !o.stuck)
    .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
    .slice(0, CATCH.keep)
    .forEach(o => (o.keep = true));
}
// where his free hand is (as he was drawn last: render/fig3d.js), or would be
const handOf = e => {
  const h = e._lh;
  return h && GS.time - h.t < 0.1 ? h.p : [e.x + Math.cos(e.a - 1.9) * 16, e.y + Math.sin(e.a - 1.9) * 16, 42];
};
// every frame he's held or nailed (drip.js). D.hand: where that hand's wanted, in arm's lengths from its shoulder, and how much
export function tickCatch(e, dt, ph) {
  const D = e.drip,
    H = (D.hand = D.hand || { to: [0, 0, 0], k: 0 }),
    P = GS.P,
    C = D.cat,
    you = Math.atan2(P.y - e.y, P.x - e.x),
    near = GS.state === 'play' ? Math.hypot(P.x - e.x, P.y - e.y) : 1e9,
    put = (to, k, sp = 12) => {
      const u = Math.min(1, dt * sp);
      H.to = H.to.map((v, i) => v + (to[i] - v) * (H.k < 0.05 ? 1 : u));
      H.k += (k - H.k) * Math.min(1, dt * 10);
    };
  if (D.swat) {
    // drawn back, and round at you
    const S = D.swat,
      w = CATCH.swat.wind;
    S.t += dt;
    if (S.t < w - 0.15) S.a += clamp(angDiff(S.a, you), -4 * dt, 4 * dt);
    const u = clamp((S.t - (w - 0.14)) / 0.2, 0, 1),
      a = S.a + lerp(1.5, -0.7, u);
    put([Math.cos(a) * 0.95, Math.sin(a) * 0.95, lerp(0.35, -0.45, u)], 1, S.t < w - 0.14 ? 9 : 40);
    if (!S.hit && S.t >= w) {
      S.hit = true;
      sfx.crunch(e.x + Math.cos(S.a) * 30, e.y + Math.sin(S.a) * 30);
      if (near < CATCH.swat.near + 8 && Math.abs(angDiff(S.a, you)) < 0.9 && P.inv <= 0) {
        hurtPlayer(e.dmg * 0.7, e.x, e.y);
        P.vx += Math.cos(S.a) * 420 * GK;
        P.vy += Math.sin(S.a) * 420 * GK;
        shake(0.2);
      }
    }
    if (S.t > w + 0.3) D.swat = null;
    return;
  }
  if (C) return holding(e, D, C, dt, ph, put);
  put([0, 0, 0], 0);
  D.next = (D.next ?? 0.5) - dt;
  D.swT = Math.max(0, (D.swT || 0) - dt);
  if (near < CATCH.swat.near && !(D.swT > 0)) {
    D.swT = CATCH.swat.every;
    D.swat = { t: 0, a: you, hit: false };
    sfx.grunt(e.x, e.y, true);
    return;
  }
  if (D.next > 0 || GS.state !== 'play') return;
  // the next of them: whichever would come by you on its way, sooner than not
  const L = GS.mag.loose.filter(o => o.keep && !o.toss && !o.v && !o.stuck && !o.fall);
  if (!L.length) return void (D.next = 0.4);
  const cost = o => {
    const a = Math.atan2(e.y - o.y, e.x - o.x),
      dx = P.x - o.x,
      dy = P.y - o.y,
      al = dx * Math.cos(a) + dy * Math.sin(a),
      off = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
    return Math.hypot(o.x - e.x, o.y - e.y) - (al > 30 && off < 40 ? 200 : 0) + rand(0, 60);
  };
  const o = L.sort((a, b) => (a.c = cost(a)) - (b.c = cost(b)))[0];
  D.cat = { o, t: 0, p: 'rattle', x: o.x, y: o.y, v: CATCH.v[0], hit: false };
  sfx.signClang(o.x, o.y);
}
function holding(e, D, C, dt, ph, put) {
  const o = C.o,
    P = GS.P,
    h = handOf(e);
  C.t += dt;
  const to = Math.atan2(o.y - e.y, o.x - e.x),
    d = Math.hypot(h[0] - o.x, h[1] - o.y);
  if (C.p === 'rattle') {
    // it stirs where it lies, scraping round
    o.x = C.x + rand(-0.8, 0.8);
    o.y = C.y + rand(-0.8, 0.8);
    if (Math.random() < dt * 20) sparks(o.x, o.y, [1, 0.85, 0.5], 2, 120);
    put([Math.cos(to) * 0.8, Math.sin(to) * 0.8, 0.1], 0.8);
    if (C.t > CATCH.rattle) (C.p = 'comes'), (C.t = 0);
    return;
  }
  if (C.p === 'comes') {
    // to his hand, slow to start
    C.v = Math.min(CATCH.v[1], C.v + 900 * dt);
    const go = Math.min(d, C.v * dt);
    if (d > 0.1) (o.x += ((h[0] - o.x) / d) * go), (o.y += ((h[1] - o.y) / d) * go);
    o.z += (lerp(h[2] - 10, 16, clamp((d - 20) / 120, 0, 1)) - o.z) * Math.min(1, dt * 9);
    o.roll += dt * 4 * (o.i % 2 ? 1 : -1);
    o.tl = Math.min(0.55, (o.tl || 0) + dt * 1.2);
    if (o.m === 'ivpole') o.a += dt * 5;
    if (Math.random() < 0.4 && o.z < 24) dust(o.x, o.y, 1, 30, 0.8, 0.5);
    if (!C.hit && GS.state === 'play' && Math.hypot(P.x - o.x, P.y - o.y) < 15 && !(P.dashT > 0)) {
      C.hit = true;
      if (hurtPlayer(CATCH.by * (1 + 0.04 * GS.wave), o.x, o.y, 'the scanner’s magnet')) {
        P.vx += Math.cos(to + Math.PI) * 130;
        P.vy += Math.sin(to + Math.PI) * 130;
      }
    }
    put([Math.cos(to) * 0.95, Math.sin(to) * 0.95, 0.25], 1);
    if (d > 9 && C.t < 2.5) return;
    C.p = 'has';
    C.t = 0;
    C.off = [o.x - h[0], o.y - h[1], o.z - h[2]];
    sfx.signClang(o.x, o.y);
    sfx.grunt(e.x, e.y, true);
    sparks(o.x, o.y - 18, [1, 0.9, 0.7], 8, 220);
    return;
  }
  // in his hand: back over his shoulder with it, and over, at where you'll be
  const u = C.t / CATCH.has;
  if (u < 0.6 || C.a === undefined) C.a = Math.atan2(P.y - e.y, P.x - e.x);
  const fw = clamp((u - 0.78) / 0.22, 0, 1) ** 1.5,
    ca = Math.cos(C.a),
    sa = Math.sin(C.a);
  put([lerp(-0.5, 0.95, fw) * ca, lerp(-0.5, 0.95, fw) * sa, lerp(0.8, 0.35, fw)], 1, fw > 0 ? 45 : 11);
  const k = Math.exp(-C.t * 9);
  o.x = h[0] + C.off[0] * k;
  o.y = h[1] + C.off[1] * k;
  o.z = h[2] + C.off[2] * k - 6 * (1 - k);
  if (!C.warned && u > 0.45) {
    // (where it'll come down: from then it's settled)
    const D0 = Math.hypot(P.x - e.x, P.y - e.y),
      air = CATCH.air[0] + D0 * CATCH.air[1];
    C.to = aheadOf(air * 0.9 + 0.3, ph ? 0 : 16);
    C.a = Math.atan2(C.to[1] - e.y, C.to[0] - e.x);
    C.air = CATCH.air[0] + Math.hypot(C.to[0] - e.x, C.to[1] - e.y) * CATCH.air[1];
    C.warned = true;
    bossWarn({ x: C.to[0], y: C.to[1], r: CATCH.r / GK, dur: CATCH.has * (1 - u) + C.air, k: 'rock' });
  }
  if (u < 1) return;
  o.toss = { t: 0, dur: C.air, x0: o.x, y0: o.y, z0: o.z, x1: C.to[0], y1: C.to[1], e, s: o.i % 2 ? 1 : -1 };
  D.cat = null;
  D.next = CATCH.gap[ph];
  sfx.poleWhoosh(e.x, e.y);
  sfx.grunt(e.x, e.y, true);
}
// let go of, whatever it was he had (he's off the magnet, or dead): it drops there
export function dropCatch(D) {
  if (!D) return;
  const C = D.cat;
  if (D.hand) D.hand.k = 0;
  D.cat = D.swat = null;
  if (C && (C.p === 'has' || C.p === 'comes'))
    C.o.toss = { t: 0, dur: 0.35, x0: C.o.x, y0: C.o.y, z0: C.o.z, x1: C.o.x + rand(-14, 14), y1: C.o.y + rand(6, 18), s: 1, soft: true }; // prettier-ignore
}
// in the air, and down (game/magnet.js, every frame)
export function tickToss(o, dt) {
  const T = o.toss,
    P = GS.P;
  T.t += dt;
  const u = Math.min(1, T.t / T.dur);
  if (!T.down) {
    const up = T.soft ? 0 : 20 + Math.hypot(T.x1 - T.x0, T.y1 - T.y0) * 0.1;
    o.x = lerp(T.x0, T.x1, u);
    o.y = lerp(T.y0, T.y1, u);
    o.z = T.z0 * (1 - u * u) + up * 4 * u * (1 - u) * 0.5;
    o.roll += dt * 9 * T.s * (T.soft ? 0.3 : 1);
    o.tl = lerp(o.tl || 0, 1, Math.min(1, dt * 4));
    if (o.m === 'ivpole') o.a += dt * 13 * T.s * (T.soft ? 0.2 : 1);
    if (u < 1) return;
    T.down = true;
    T.t = 0;
    o.z = 0;
    sfx.signClang(o.x, o.y);
    dust(o.x, o.y, T.soft ? 3 : 9, 80, 1.1, 0.9);
    if (T.soft) return;
    sfx.crunch(o.x, o.y);
    sparks(o.x, o.y, [1, 0.9, 0.7], 14, 280);
    chips(o.x, o.y, 5, [0.55, 0.58, 0.62], 3, 220);
    shake(0.25);
    const dx = P.x - o.x,
      dy = P.y - o.y,
      d = Math.hypot(dx, dy) || 1;
    if (GS.state === 'play' && d < CATCH.r + 4 && !(P.dashT > 0) && hurtPlayer(T.e.dmg * CATCH.dmg, o.x, o.y)) {
      P.vx += (dx / d) * 380 * GK;
      P.vy += (dy / d) * 380 * GK;
    }
    T.vx = ((T.x1 - T.x0) / T.dur) * 0.28;
    T.vy = ((T.y1 - T.y0) / T.dur) * 0.28;
    return;
  }
  // and on along the road a little, on its side
  const f = Math.exp(-5 * dt);
  T.vx = (T.vx || 0) * f;
  T.vy = (T.vy || 0) * f;
  o.x += T.vx * dt;
  o.y += T.vy * dt;
  o.roll += Math.hypot(T.vx, T.vy) * 0.01 * T.s * dt * 6;
  o.tl = lerp(o.tl, 1, Math.min(1, dt * 10));
  if (T.t > 0.5) {
    o.toss = null;
    o.v = 0;
    o.keep = true;
  }
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Killed. You go down as recorded (render/fig3d.js), and the dead round you come in and go down on their knees over you,
// the way they do over anyone (actors/feeding.js), while the view leans in and the street goes quiet. Then the end of
// the run. Any key or a click goes straight to it. (The street froze the moment you died, the dead with their arms out
// at nothing, and the end screen was up before you had hit the ground)
import { GS } from '../core/gs.js';
import { strideLen } from '../core/scale.js';
import { angDiff, clamp, damp, rand } from '../core/util.js';
import { blockPt, los } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { viewH, viewW, zoomK } from '../render/sprites.js';
import { cam } from './state.js';

export const LAST = {
  up: 3300, // ms from the blow to the end screen
  skip: 450, // ms before a key can cut it short (the one you were holding)
  come: 0.55, // s till they close in: you're going down
  near: 260, // how far off one still comes to you
  zoom: 0.3, // how much nearer the view leans
};
// where they kneel, in from your body's middle toward your head and out to a side: at your chest, your hips, your head
const SEATS = [
  [13, 15],
  [12, -15],
  [-5, 15],
  [-6, -15],
  [33, 3],
];
// (runners too: they've stopped running)
const canKneelNow = e =>
  e.type === 'skitter' &&
  !e.dead &&
  !e.crawl &&
  !e.half &&
  !e.shield &&
  !(e.down > 0) &&
  !(e.cold > 0) &&
  e.emerge >= 1;
let D = null,
  open = null;
export function goDown(show) {
  const P = GS.P;
  open = show;
  D = { t: 0, at: performance.now(), x: cam.x + viewW / 2, y: cam.y + viewH / 2, seats: null };
  for (const e of GS.enemies) {
    e.aw = 0; // (there's nothing left to reach for)
    e.lunge = 0;
  }
  P.eaten = 0;
  setTimeout(endNow, LAST.up);
}
// the end screen: when it's time, or sooner if you'd rather
export function endNow() {
  const f = open;
  open = D = null;
  if (f) f();
}
export const cutShort = () => !!open && !!D && performance.now() - D.at > LAST.skip && (endNow(), true);
function takeSeats() {
  const P = GS.P,
    a = P.bodyA || 0,
    c = Math.cos(a),
    s = Math.sin(a),
    seats = SEATS.map(([u, v]) => [P.x - c * u - s * v, P.y - s * u + c * v, u]).filter(q => !blockPt(q[0], q[1]));
  const about = GS.enemies
    .filter(e => canKneelNow(e) && Math.hypot(e.x - P.x, e.y - P.y) < LAST.near && los(e.x, e.y, P.x, P.y))
    .sort((p, q) => Math.hypot(p.x - P.x, p.y - P.y) - Math.hypot(q.x - P.x, q.y - P.y));
  // (each to the place nearest it: sent to the far side, they walked through one another)
  for (const e of about) {
    if (!seats.length) break;
    seats.sort((p, q) => Math.hypot(p[0] - e.x, p[1] - e.y) - Math.hypot(q[0] - e.x, q[1] - e.y));
    const [x, y, u] = seats.shift(),
      hx = P.x - c * clamp(u, -4, 24),
      hy = P.y - s * clamp(u, -4, 24);
    e.feed = { b: P, x, y, a: Math.atan2(hy - y, hx - x), st: 'go', t: 0 };
  }
}
export function tickDown(dt) {
  if (!D) return;
  D.t += dt;
  const P = GS.P,
    k = clamp((D.t - 0.2) / 2.6, 0, 1),
    lean = k * k * (3 - 2 * k),
    a = P.bodyA || 0;
  zoomK(1 + LAST.zoom * lean);
  D.x += (P.x - Math.cos(a) * 10 - D.x) * damp(1.6, dt);
  D.y += (P.y - Math.sin(a) * 10 - 8 - D.y) * damp(1.6, dt);
  cam.x = D.x - viewW / 2;
  cam.y = D.y - viewH / 2;
  if (!D.seats && D.t > LAST.come) {
    D.seats = true;
    takeSeats();
  }
  for (const e of GS.enemies) {
    if (e.dead || e.type === 'queen' || e.fly) continue;
    const f = e.feed && e.feed.b === P ? e.feed : null;
    let tx = 0,
      ty = 0;
    if (f && f.st === 'go') {
      const dx = f.x - e.x,
        dy = f.y - e.y,
        d = Math.hypot(dx, dy) || 1,
        sp = Math.min(44, 12 + d * 1.6);
      if (d < 3.5) {
        f.st = 'eat';
        f.t = 0;
        e.feedA = f.a;
        sfx.feed(e.x, e.y);
      } else {
        tx = (dx / d) * sp;
        ty = (dy / d) * sp;
      }
    } else if (f) {
      f.t += dt;
      const g = damp(5, dt);
      e.x += (f.x - e.x) * g;
      e.y += (f.y - e.y) * g;
      e.a += angDiff(e.a, f.a) * g;
      if (Math.random() < dt * 0.9) sfx.feed(e.x + rand(-4, 4), e.y);
    }
    const g = damp(tx || ty ? 6 : 4, dt);
    e.vx = (e.vx || 0) + (tx - (e.vx || 0)) * g;
    e.vy = (e.vy || 0) + (ty - (e.vy || 0)) * g;
    const v = Math.hypot(e.vx, e.vy);
    if (!(f && f.st === 'eat')) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (v > 8 && f) e.a += angDiff(e.a, Math.atan2(e.vy, e.vx)) * damp(5, dt);
    }
    e.stride = (e.stride || 0) + (v * dt) / strideLen(e);
  }
}

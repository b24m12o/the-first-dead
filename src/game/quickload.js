/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The timed reload. Press the reload key a second time as the ring round your sights (ui/crosshair.js) meets its bright
// notch, and the hand that has the new magazine drives it home: the rest of the reload goes more than twice as fast.
// Miss it and he fumbles it, a third of a second lost. Leave it alone and it's the reload it always was. A gun loaded a
// round at a time has its notch on the second round, and the rest of them go in quicker.
// The gun in his hands goes by how far along the reload is (render/fig3d.js reloadHand), so a quicker one is the same
// movement done faster; the change of pace is eased, never a jump.
import { clamp, damp, lerp } from '../core/util.js';
import { GS } from '../core/gs.js';
import { keyText } from '../core/binds.js';
import { sfx } from '../audio/sfx.js';
import { ticker } from '../ui/callouts.js';
import { saveMeta } from '../core/settings.js';
import { GUNS } from './arsenal.js';
import { S, magSize } from './state.js';
import { boonOn, BOON } from './boons.js';

export const QUICK = {
  at: 0.42, // how far along the notch starts: the new magazine on its way up from the vest
  one: 0.3, // (or, of a single round's time)
  wide: 0.24, // seconds it's open for, however quick your reloads have become
  min: 0.1,
  max: 0.3, // (of the whole)
  fast: 2.3,
  fastOne: 1.8,
  slip: 0.36, // seconds the fumble lasts
};
// how fast it goes by itself: your upgrades, a nurse's injector
export const loadPace = () => S.reloadK * (boonOn('adren') ? BOON.reload : 1);
// a reload begins
export function quickStart(p) {
  const G = GUNS[p.gun],
    one = !!G.perShell,
    left = Math.min(magSize(p.gun) - p.mag[p.gun], G.ammo ? p.ammo[G.ammo] : 99),
    w = clamp((QUICK.wide * loadPace()) / p.reloadMax, QUICK.min, one ? 0.6 : QUICK.max),
    a = one ? QUICK.one : QUICK.at;
  p.pace = 1;
  // (i: which round it's on. st: 0 still to come, 1 hit, -1 missed)
  p.quick = one && left < 3 ? null : { a, b: a + w, i: p.mag[p.gun] + (one ? 1 : 0), one, st: 0, t: 0 };
  teach();
}
// told once, the third time you reload with something about
function teach() {
  const m = GS.meta,
    r = GS.RUN;
  if (!m || !r || r.tut || r.practice || GS.state !== 'play' || !r.metrics || r.metrics.reloads < 3) return;
  if (GS.boss && !GS.boss.dead) return;
  m.tips = m.tips || {};
  if (m.tips.t_quick) return;
  m.tips.t_quick = true;
  saveMeta();
  ticker(keyText('Press R again as the ring meets its bright notch, and the rest of the reload goes twice as fast.'));
}
const along = p => clamp(1 - p.reload / (p.reloadMax || 1), 0, 1);
// the key, pressed while it's going on
export function quickPress(p) {
  const q = p.quick;
  if (!q || q.st || !(p.reload > 0)) return;
  const f = along(p),
    d = q.one ? p.mag[p.gun] - q.i : 0;
  if (d < 0 || d > 0 || f < q.a - 0.24) return; // (the same press that began it, bounced)
  const hit = f >= q.a - 0.012 && f <= q.b + 0.012;
  if (!hit && f > q.b + 0.15) return; // (long gone by: nothing in his hand to fumble)
  q.st = hit ? 1 : -1;
  q.t = 0;
  if (hit) {
    sfx.quickHit();
    if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.quick = (GS.RUN.metrics.quick || 0) + 1;
  } else sfx.quickMiss();
}
// how fast it's going now (core/update.js)
export function quickPace(p, dt) {
  const q = p.quick;
  let to = 1;
  if (q && q.st) {
    q.t += dt;
    to = q.st > 0 ? (q.one ? QUICK.fastOne : QUICK.fast) : q.t < QUICK.slip ? 0.12 : 1;
  }
  return (p.pace = lerp(p.pace ?? 1, to, damp(26, dt)));
}

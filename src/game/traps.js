/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Traps: a belt of them beside your gun, for any night, not only the horde's. Pick one on the Q wheel (or switch with
// the switch key) and the trap key uses it:
//  · Land mine: thrown to the cursor. It arms a moment after it lands and blows when the dead step near it.
//  · Fuel can: off your hip and set down in front of you. Shoot it (or let a blast or a fire reach it) and it bursts into a wide pool
//    of burning fuel.
//  · Noise maker: an old alarm clock, thrown. For ten seconds it pulls every zombie within earshot to it, and a horde
//    from right across the map. Only the ones already on you stay on you; and your gunfire, a blast or a hit sends the
//    ones that hear it at you again: it bunches them up for one big blast, or buys you quiet time.
//  · Car rig: a charge for a parked car. Pick it like the others, stand by a car and the trap key rigs it; the next
//    hit blows it half again as wide. It only ever rigs when it is the trap you hold.
// You carry three of each at most. They come in supply crates, and the dawn before a horde brings a full kit.
import { roofStop } from '../world/roofs.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, clamp, d2, damp, lerp, rand } from '../core/util.js';
import { cars } from '../world/map.js';
import { blockPt, carHalf, query } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { noise } from '../audio/audio.js';
import { floatText, sparks } from '../render/effects.js';
import { explode } from './combat.js';
import { workHand } from './hands.js';
import { carTop } from '../render/fig3d.js';
import { S, cam } from './state.js';
import { startFlare } from './gadgets.js';
import { kn } from '../core/binds.js';
import { saveMeta } from '../core/settings.js';
import { mouse } from '../core/input.js';
import { ZOOM } from '../render/sprites.js';
import { THROW_AT, flyK, inHand, thrown } from '../render/draw-player.js';
import { iconURL } from '../ui/icons.js';
import { radarBox } from '../ui/hud.js';

export const TRAP = {
  mine: { name: 'Land mine', short: 'Mine', desc: 'Thrown. Blows when they step near it.' },
  drum: { name: 'Fuel can', short: 'Fuel can', desc: 'Set down. Shoot it for a wide pool of fire.' },
  noise: { name: 'Noise maker', short: 'Noise maker', desc: 'Thrown. Pulls them to it for 10 s, a horde too.' },
  rig: { name: 'Car rig', short: 'Car rig', desc: 'Stand by a parked car. The next hit blows it big.' },
};
export const TRAP_ORDER = ['mine', 'drum', 'noise', 'rig']; // what the wheel and the switch key cycle through
export const TRAP_MAX = { mine: 3, drum: 3, noise: 3, rig: 2 };
GS.lmines = [];
GS.tthrows = [];
GS.putting = null;
export function resetTraps() {
  GS.putting = null;
  GS.lmines = [];
  GS.tthrows = [];
}
let pill = '';
export const have = () => {
  const t = (GS.RUN && GS.RUN.traps) || {};
  if (t.board !== undefined) {
    delete t.board; // a run saved when you could still carry boards
    if (GS.RUN.trapSel === 'board') GS.RUN.trapSel = TRAP_ORDER.find(k => t[k] > 0);
  }
  return t;
};
export const anyTraps = () => TRAP_ORDER.some(t => have()[t] > 0);
export function giveTraps(kit) {
  GS.RUN.traps = { ...have() };
  for (const [t, n] of Object.entries(kit)) {
    const had = GS.RUN.traps[t] || 0;
    GS.RUN.traps[t] = Math.max(had, Math.min(TRAP_MAX[t] || 3, had + n)); // (more than you could carry of them already: addTraps)
  }
  if (!(have()[GS.RUN.trapSel] > 0)) GS.RUN.trapSel = TRAP_ORDER.find(t => have()[t] > 0);
  if (kitNew(kit).length) trapKitShow(kit); // the first ever of a kind, however it came: what it is and the keys
}
// so many more of one, however many you had: the quarry's charges, carried off (deeds.js)
export function addTraps(t, n) {
  GS.RUN.traps = { ...have() };
  GS.RUN.traps[t] = (GS.RUN.traps[t] || 0) + n;
  if (!(have()[GS.RUN.trapSel] > 0)) GS.RUN.trapSel = t;
}
export function selectTrap(t) {
  if (!(have()[t] > 0)) return false;
  GS.RUN.trapSel = t;
  sfx.swap();
  floatText(GS.P.x, GS.P.y - 44, `${TRAP[t].name} ready · ${kn('trap')}`, '#e8c46a', 13);
  return true;
}
export function cycleTrap() {
  if (GS.state !== 'play' || !GS.P) return;
  const i = TRAP_ORDER.indexOf(GS.RUN.trapSel);
  for (let k = 1; k <= TRAP_ORDER.length; k++) {
    const t = TRAP_ORDER[(i + k) % TRAP_ORDER.length];
    if (have()[t] > 0) {
      if (t !== GS.RUN.trapSel) selectTrap(t);
      return;
    }
  }
}
// the nearest intact car you are standing beside (not one already burning, and not the fuel tanker: it needs no help)
export function carNear() {
  if (!GS.P) return null;
  let best = null,
    bd = (95 * GK) ** 2;
  for (const c of cars)
    if (!c.dead && !c.burnt && !c.rig && !c.fire && !c.tanker) {
      const d = d2(c.x, c.y, GS.P.x, GS.P.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
  return best;
}
function throwTo(kind, maxD) {
  const P = GS.P,
    cx = cam.x + mouse.x / ZOOM,
    cy = cam.y + mouse.y / ZOOM,
    a = Math.atan2(cy - P.y, cx - P.x),
    d = clamp(Math.hypot(cx - P.x, cy - P.y), 40 * GK, maxD * GK);
  let tx = P.x + Math.cos(a) * d,
    ty = P.y + Math.sin(a) * d;
  for (let k = 0; k < 8 && blockPt(tx, ty); k++) {
    tx -= Math.cos(a) * 24 * GK;
    ty -= Math.sin(a) * 24 * GK;
  } // short of a wall, never inside it
  {
    const st = roofStop(P.x, P.y, tx, ty);
    if (st) {
      [tx, ty] = st;
      floatText(P.x, P.y - 44, 'The roof is in the way', '#cfd6d9', 13);
    }
  } // and not through a roof (roofs.js)
  thrown(P, a);
  GS.tthrows.push({
    kind,
    x0: P.x,
    y0: P.y,
    x: P.x,
    y: P.y,
    tx,
    ty,
    t: -THROW_AT,
    dur: clamp(d / (560 * GK), 0.22, 0.55),
    z: 0,
    spin: rand(0, TAU),
  });
  sfx.swap();
}
// the trap key: uses the trap you hold, and nothing else (the car rig only rigs when it is the one picked)
export function trapDown() {
  if (GS.state !== 'play' || !GS.P || GS.P.hp <= 0) return;
  useTrap();
}
// what's set down by hand: a can of fuel off his hip and onto the road, a charge onto a car. His free hand goes to it
// and brings it round (hands.js), and it's in that hand till it's down (it used to be there from nowhere, at once).
// Anything that takes his hands before that, a shot, a roll, and it goes down where it is
const PUT = { t: 0.55, grab: 0.36 };
export const CAN = { k: 0.8, grip: 15.7 }; // (how big, and how high its handle is: pickups.mjs)
// the nearest place on a car's body to him, in the car's own frame, a hand's breadth in from its edge
function nearOn(c, P) {
  const s = Math.sin(c.a),
    o = Math.cos(c.a),
    dx = P.x - c.x,
    dy = P.y - c.y,
    [hl, hw] = carHalf(c);
  return [clamp(dx * o + dy * s, 8 - hl, hl - 8), clamp(dy * o - dx * s, 7 - hw, hw - 7)];
}
function put(kind, car = null) {
  const P = GS.P;
  GS.putting = { kind, t: 0, car, at: car && nearOn(car, P) };
  GS.RUN.traps[kind]--;
  GS.RUN.kitLit = false;
  kitHide();
  sfx.swap();
}
function putAt(g, P) {
  // where it goes: ahead of him, a little to his free hand's side; or that place on the car
  if (g.car) {
    const c = g.car,
      [u, v] = g.at;
    return [
      c.x + u * Math.cos(c.a) - v * Math.sin(c.a),
      c.y + u * Math.sin(c.a) + v * Math.cos(c.a),
      (carTop(c, u, v) || 14) + 2,
    ];
  }
  // (walking on that way, further out to that side: in front of his feet it stopped him dead)
  const a = P.bodyA ?? P.aimA,
    c = Math.cos(a),
    s = Math.sin(a),
    w = g.walk || 0,
    f = 16 - 7 * w,
    o = 4 + 11 * w;
  return [P.x + c * f + s * o, P.y + s * f - c * o, CAN.grip * CAN.k];
}
function tickPut(dt) {
  const g = GS.putting,
    P = GS.P;
  if (!g) return;
  g.t += dt;
  const took = P.dashT > 0 || P.hp <= 0 || GS.time - (P.lastShotT ?? -9) < 0.05 || GS.time - (P.throwT ?? -9) < 0.05,
    a = P.bodyA ?? P.aimA,
    c = Math.cos(a),
    s = Math.sin(a);
  g.walk = lerp(g.walk || 0, clamp((P.vx * c + P.vy * s) / 90, 0, 1), damp(14, dt));
  const k = clamp((g.t / PUT.t - PUT.grab) / (1 - PUT.grab), 0, 1),
    e = k * k * (3 - 2 * k),
    T = putAt(g, P),
    H = [P.x - c * 3 + s * 9, P.y - s * 3 - c * 9, 17], // (at his hip)
    w = Math.sin(e * Math.PI) * 5; // (round wide of his knee)
  workHand(
    lerp(H[0], T[0], e) + s * w,
    lerp(H[1], T[1], e) - c * w,
    lerp(H[2], T[2], g.car ? Math.min(1, e * 2.2) : e) + (g.car ? w : 0)
  ); // (up over the side of the car first)
  g.held = k > 0;
  if (g.t < PUT.t && !took) return;
  GS.putting = null;
  if (g.car) {
    const q = g.car;
    q.rig = true;
    q.rigAt = g.at;
    q.hp = Math.min(q.hp, 1);
    q.hasAlarm = false;
    sfx.ting();
    return floatText(q.x, q.y - 40, 'Rigged · one hit and it goes', '#ff8a6a', 14);
  }
  const h = P._put,
    near = h && g.held && Math.hypot(h[0] - T[0], h[1] - T[1]) < 26 && !blockPt(h[0], h[1]);
  GS.barrels.push({
    x: near ? h[0] : T[0],
    y: near ? h[1] : T[1],
    z: near ? Math.max(0, h[2] - CAN.grip * CAN.k) : 0,
    yaw: a,
    r: 12,
    hp: 20,
    dead: false,
    gas: true,
  });
  noise(0.12, 0.06, 700, 220, 'lowpass'); // (a full can on the road)
  floatText(P.x, P.y - 44, 'Fuel can down · shoot it when they come', '#e8c46a', 13);
}
function useTrap() {
  const P = GS.P;
  if (GS.putting) return; // (his hand's full)
  let t = GS.RUN.trapSel;
  if (!(have()[t] > 0)) t = GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0);
  if (!t) {
    floatText(P.x, P.y - 44, 'No traps · supply crates carry them', '#cfd6d9', 13);
    return;
  }
  if (t === 'rig') {
    const c = carNear();
    if (!c) return floatText(P.x, P.y - 44, 'Stand by a parked car to rig it', '#cfd6d9', 13);
    put('rig', c);
    if (!(have().rig > 0)) GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0) || t;
    return;
  } else if (t === 'mine') throwTo('mine', 330);
  else if (t === 'noise') throwTo('noise', 420);
  else if (t === 'drum') {
    const [x, y] = putAt({}, P);
    if (blockPt(x, y)) return floatText(P.x, P.y - 44, 'No room for the can there', '#cfd6d9', 13);
    put('drum');
    if (!(have()[t] > 0)) GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0) || t;
    return;
  }
  GS.RUN.traps[t]--;
  GS.RUN.kitLit = false;
  kitHide();
  if (!(have()[t] > 0)) GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0) || t;
}
export function tickTraps(dt) {
  if (!GS.P) return;
  tickPut(dt);
  for (const g of GS.tthrows) {
    if (inHand(g, GS.P, dt)) continue;
    g.t += dt;
    const k = Math.min(1, g.t / g.dur);
    g.x = g.x0 + (g.tx - g.x0) * flyK(k);
    g.y = g.y0 + (g.ty - g.y0) * flyK(k);
    g.z = Math.sin(k * Math.PI) * (22 + g.dur * 80) * GK + (g.z0 || 0) * (1 - k);
    g.spin += dt * 12;
    if (k >= 1) {
      g.done = true;
      sfx.ting();
      if (g.kind === 'mine') GS.lmines.push({ x: g.tx, y: g.ty, arm: 0.6 });
      else startFlare(g.tx, g.ty, true);
    }
  }
  GS.tthrows = GS.tthrows.filter(g => !g.done);
  for (const b of GS.barrels) if (b.z > 0) b.z = Math.max(0, b.z - (b.vz = (b.vz || 0) + 420 * dt) * dt);
  for (const m of GS.lmines) {
    m.arm -= dt;
    if (m.arm > 0 || m.done) continue;
    query(m.x, m.y, 70 * GK, e => {
      if (!m.done && !e.dead && e.emerge >= 1 && !e.fly && d2(m.x, m.y, e.x, e.y) < (40 * GK + e.r * 0.5) ** 2)
        m.done = true;
    });
    if (m.done) {
      sparks(m.x, m.y, [1, 0.8, 0.45], 18, 600);
      GS.trapBlast = true;
      explode(m.x, m.y, 125, (85 + 15 * GS.wave) * (0.5 + 0.5 * S.dmg), false);
      GS.trapBlast = false;
    }
  }
  GS.lmines = GS.lmines.filter(m => !m.done);
  if (GS.kitT > 0) {
    GS.kitT -= dt;
    if (GS.kitT <= 0 || (GS.nightLive && !GS.nightDone)) kitHide();
  } // the kit panel goes after a while, or as the night starts
  if (GS.RUN && GS.RUN.kitLit && GS.nightLive && !GS.nightDone) GS.RUN.kitLit = false;
  trapPill();
  if (GS.kitT > 0) placeKit(); // (after the belt's own line under the gun, which makes the plate taller)
}
// the car the rig would go on: only while the rig is the trap you hold
export const rigTarget = () =>
  GS.state === 'play' && GS.RUN && GS.RUN.trapSel === 'rig' && have().rig > 0 ? carNear() : null;
// the belt, under the gun: the trap you hold, how many, and the key
function trapPill() {
  const el = $('trapPill');
  if (!el) return;
  const on = GS.state === 'play' && anyTraps(),
    sel = GS.RUN && GS.RUN.trapSel;
  let h = '';
  if (on) {
    if (sel && have()[sel] > 0) {
      const tail =
        sel === 'rig' && !rigTarget()
          ? `<span class="tk">find a parked car</span>`
          : `<span class="tk">${kn('trap')}</span>`;
      h = `<img alt="" src="${iconURL(sel)}"><span>${TRAP[sel].short} ×${have()[sel]}</span>${tail}`;
    } else h = `<span class="tk">Traps · ${kn('wheel')} wheel</span>`;
  }
  if (h !== pill) {
    pill = h;
    el.innerHTML = h;
    el.hidden = !on;
  }
  el.classList.toggle('lit', !!(on && GS.RUN && GS.RUN.kitLit)); // a new kit: the belt glows till the first one is set
}
// the kit's panel sits over the plate it's about (your gun and the belt under it), however tall that has grown; with no
// room left between it and the map, beside it
function placeKit() {
  const el = $('kitPanel'),
    g = $('gunPlate').getBoundingClientRect(),
    z = +getComputedStyle(el).zoom || 1,
    w = el.offsetWidth * z,
    h = el.offsetHeight * z,
    R = radarBox(),
    over = g.top - 10 - h > R.y0 + R.S0 + 12;
  el.style.left = (over ? g.right - w : g.left - 12 - w) / z + 'px';
  el.style.top = Math.max(12, over ? g.top - 10 - h : g.bottom - h) / z + 'px';
}
// the kinds in it you've never been shown. (t_traps: played before this was kept by kind, and has seen them all)
function kitNew(kit) {
  const m = (GS.meta.tips = GS.meta.tips || {});
  return m.t_traps ? [] : TRAP_ORDER.filter(t => kit[t] > 0 && !m['trap_' + t]);
}
// a kit comes. What's new to you in it is shown once, ever: a panel of what it is and the keys, till you've set one,
// closed it, or a few seconds have gone. What you know already is only counted out over your head (tell: when nothing
// else on the screen says it), and the belt lit until you set the first
export function trapKitShow(kit, tell = false) {
  const el = $('kitPanel'),
    fresh = kitNew(kit);
  if (GS.RUN) GS.RUN.kitLit = true;
  if (!fresh.length) {
    if (tell)
      TRAP_ORDER.filter(t => kit[t] > 0).forEach((t, i) =>
        GS.later.push({
          t: 0.1 + i * 0.3,
          fn: () => floatText(GS.P.x, GS.P.y - 44 - i * 4, `+${kit[t]} ${TRAP[t].short.toLowerCase()}`, '#e8c46a', 15),
        })
      );
    return;
  }
  if (!el) return;
  for (const t of fresh) GS.meta.tips['trap_' + t] = 1;
  saveMeta();
  const rows = fresh
    .map(
      t =>
        `<li><img alt="" src="${iconURL(t)}"><b>${kit[t]}×</b><span>${TRAP[t].name}<small>${TRAP[t].desc}</small></span></li>`
    )
    .join('');
  el.innerHTML = `<button type="button" aria-label="Close">✕</button><h4>${fresh.length > 1 ? 'Trap kit' : 'New trap'}</h4><ul>${rows}</ul><p><kbd>${kn('wheel')}</kbd> wheel to pick · <kbd>${kn('trap')}</kbd> to set · <kbd>${kn('trapNext')}</kbd> next</p>`;
  el.querySelector('button').onclick = kitHide;
  el.hidden = false;
  placeKit();
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
  GS.kitT = 10;
}
// away with it: true if it was up
export function kitHide() {
  if (!GS.kitT) return false;
  GS.kitT = 0;
  $('kitPanel').classList.remove('in');
  return true;
}

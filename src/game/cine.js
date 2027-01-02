/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A boss's entrance, staged: the fight holds still (nothing walks, nothing hurts you), black bars come in, the camera
// goes over to where it will come from, the place does what it does before it comes (the lights die, the bell, the
// siren), it comes out, its name, and the camera comes back to you. The first time it's the whole thing; after that
// only the moment it comes out. Any key, click or button skips it.
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { cam } from './state.js';
import { viewH, viewW } from '../render/sprites.js';
import { radioTick } from '../audio/radio.js';
import { physTick } from '../world/physics.js';
import { updateEnemy } from '../actors/enemy-ai.js';
import { saveMeta } from '../core/settings.js';

const CINE_FOLLOW = 0.5;
export const CINE = { t: 0, end: 0, steps: [], boss: null, card: null, cardAt: 0, prev: 'play', zoom: 1 };

function el() {
  let c = $('cineCard');
  if (c) return c;
  const bars = document.createElement('div');
  bars.id = 'cineBars';
  bars.innerHTML = '<i></i><i></i>';
  document.body.appendChild(bars);
  c = document.createElement('div');
  c.id = 'cineCard';
  c.innerHTML = '<b></b><span></span>';
  document.body.appendChild(c);
  return c;
}

// x, y: where the camera looks; steps: [time, fn] (a step's fn may return the boss); reveal: when it comes out;
// end: when the camera goes back; name/sub: its card; key: what marks it seen
// whole: a scene of the story (story-scenes.js), not a boss: always all of it; zoom: how close in it starts
export function cinePlay({ x, y, steps, reveal, end, name, sub, key, onTick = null, onEnd = null, whole, zoom = 1 }) {
  const seen = !whole && !!(GS.meta.bossSeen && GS.meta.bossSeen[key]);
  CINE.steps = steps.slice().sort((a, b) => a[0] - b[0]);
  CINE.t = seen ? Math.max(0, reveal - 0.45) : 0; // seen before: straight to the moment it comes out
  CINE.end = seen ? reveal + 1.5 : end;
  CINE.cardAt = reveal + (seen ? 0.15 : 0.55);
  CINE.rev = reveal;
  CINE.via = null;
  CINE.sx = x;
  CINE.sy = y;
  CINE.boss = null;
  CINE.ex = CINE.ey = null;
  CINE.onTick = onTick; // every frame of it (a clip that poses the boss)
  CINE.onEnd = onEnd; // when it's over, played out or skipped
  CINE.age = 0;
  CINE.card = { name, sub };
  CINE.prev = GS.state;
  CINE.key = key;
  CINE.zoom = zoom;
  GS.state = 'cine';
  padWas = padDown();
  cam.cine = { x, y };
  const c = el();
  c.classList.remove('show');
  c.firstChild.textContent = name;
  c.lastChild.textContent = sub || '';
  document.body.classList.add('cine');
  while (CINE.steps.length && CINE.steps[0][0] <= CINE.t) run(CINE.steps.shift()); // what had already happened
  if (CINE.onTick) CINE.onTick(CINE.t);
  GS.P.inv = Math.max(GS.P.inv, 1);
}
function run(s) {
  const r = s[1]();
  if (r && r.type === 'queen') CINE.boss = r;
}
export function cineTick(dt) {
  radioTick(dt);
  GS.time += dt; // the place breathes on (fires, lamps, the way they sway where they stand): only nobody moves
  CINE.t += dt;
  CINE.age += dt;
  while (CINE.steps.length && CINE.steps[0][0] <= CINE.t) run(CINE.steps.shift());
  physTick(dt);
  if (CINE.onTick) CINE.onTick(CINE.t);
  const e = CINE.boss;
  if (e && !e.dead) updateEnemy(e, dt, GS.P);
  if (CINE.ex !== null && cam.cine)
    (cam.cine.x = CINE.ex), (cam.cine.y = CINE.ey); // (a scene that says where to look)
  else if (e && !e.dead && CINE.t >= CINE.rev && cam.cine) {
    cam.cine.x = CINE.sx + (e.x - CINE.sx) * CINE_FOLLOW;
    cam.cine.y = CINE.sy + (e.y - CINE.sy) * CINE_FOLLOW;
  } // out, the eye goes with it a way as it walks on, so it doesn't walk out of the shot
  if (CINE.card && CINE.t >= CINE.cardAt) {
    el().classList.add('show');
    CINE.card = null;
  }
  GS.P.inv = Math.max(GS.P.inv, 0.6);
  if (CINE.t >= CINE.end) cineEnd();
}
// how close in the picture is: a scene says (CINE.zoom), and once it's over, or skipped, it eases back out
export function cineZoom(dt) {
  if (GS.state !== 'cine' && CINE.zoom !== 1) {
    CINE.zoom += (1 - CINE.zoom) * Math.min(1, dt * 5);
    if (Math.abs(CINE.zoom - 1) < 0.002) CINE.zoom = 1;
  }
  return CINE.zoom;
}
// from one place to another through black, as between two shots: down (or black at once: now), over, and up again.
// at, if there is somewhere: where the picture is next, else on you
export function cutTo(at = null, now = false) {
  const f = $('fade'),
    go = () => {
      cam.lx = at ? at[0] - GS.P.x : 0;
      cam.ly = at ? at[1] - GS.P.y : 0;
      cam.x = GS.P.x + cam.lx - viewW / 2;
      cam.y = GS.P.y + cam.ly - viewH / 2;
      cam.vx = cam.vy = 0;
      if (f) f.classList.remove('on');
    };
  if (!now || !f) return f && f.classList.add('on'), go;
  f.style.transition = 'none';
  f.classList.add('on');
  void f.offsetWidth;
  f.style.transition = '';
  go();
}
export function cineSkip() {
  if (GS.state !== 'cine') return;
  while (CINE.steps.length) run(CINE.steps.shift());
  cineEnd();
}
function cineEnd() {
  if (GS.state !== 'cine') return;
  if (CINE.onEnd) CINE.onEnd();
  CINE.onTick = CINE.onEnd = null;
  GS.state = CINE.prev === 'cine' ? 'play' : CINE.prev || 'play';
  cam.cine = null;
  if (CINE.boss) {
    CINE.boss.cine = null;
    CINE.boss.z = 0; // (skipped as he stepped down out of Engine 4, he stayed that high off the road for the whole fight, and
    // what's off the ground goes over cars and fences)
    CINE.boss.t0 = GS.time; // its clock (and its par) starts when the fight does
    CINE.boss.emerge = Math.max(CINE.boss.emerge, 0.6);
    CINE.boss.rev = Math.max(CINE.boss.rev ?? 1, 0.7);
  }
  GS.meta.bossSeen = GS.meta.bossSeen || {};
  if (!GS.meta.bossSeen[CINE.key]) {
    GS.meta.bossSeen[CINE.key] = 1;
    saveMeta();
  }
  document.body.classList.remove('cine');
  const c = $('cineCard');
  if (c) setTimeout(() => c.classList.remove('show'), 900); // the name stays a moment as the camera comes back
  GS.P.inv = Math.max(GS.P.inv, 0.6);
}

// any key, click or pad button skips; it doesn't reach the game (no shot fired, no pause opened)
let padWas = false;
function skipKey(ev) {
  if (GS.state !== 'cine' || ev.repeat || CINE.age < 0.3) return; // a key held from before (moving) doesn't skip it
  ev.preventDefault();
  ev.stopImmediatePropagation();
  cineSkip();
}
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', skipKey, true);
  window.addEventListener('mousedown', skipKey, true);
}
function padDown() {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p) for (const b of p.buttons) if (b.pressed) return true;
  return false;
}
export function cinePad() {
  if (GS.state !== 'cine') return;
  const down = padDown();
  if (down && !padWas && CINE.age >= 0.3) cineSkip(); // a button held from before (the trigger) doesn't skip it
  padWas = down;
}

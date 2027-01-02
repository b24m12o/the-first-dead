/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Skipping a scene, the same way for every one of them (cine.js): hold the mouse button and a ring in the lower bar
// fills; let go before it's full and it runs empty again, and the scene plays on. Space, Enter and Escape held do the
// same, and A on a gamepad. One press, which is what you do when a boss comes out in the middle of a fight, only
// brings up the ring and what it's for. What's pressed here doesn't reach the game (no shot fired, no pause opened).
import { GS } from '../core/gs.js';
import { padOn } from '../core/binds.js';
import { mouse } from '../core/input.js';

export const SKIP = { hold: 0.9, back: 0.25, show: 2.2, early: 0.3 }; // seconds: held for it; to run empty; on the screen after a press; what's pressed sooner is for the fight
const KEYS = ['Space', 'Enter', 'NumpadEnter', 'Escape'],
  MOVE = /^(Key[WASD]|Arrow\w+|Shift\w+)$/; // (in a fight these are always being pressed)
let held = null, // what's holding it: 'm0', a key's code, 'pad'
  eat = null, // a key that has done it, until it's let go: its repeats aren't for the game
  k = 0, // how full
  showT = 0,
  age = 0,
  story = false,
  box = null,
  ring = null,
  face = '';

function el() {
  if (box) return box;
  box = document.createElement('div');
  box.id = 'cineSkip';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML =
    '<span>Hold to skip</span><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle class="k" cx="20" cy="20" r="17" pathLength="100"/>' +
    '<g class="m"><rect x="14.5" y="11" width="11" height="18" rx="5.5"/><path d="M20 11v7.5h-5.5v-2A5.5 5.5 0 0 1 20 11z"/></g><text x="20" y="25">A</text></svg>';
  document.body.appendChild(box);
  ring = box.querySelector('.k');
  return box;
}
// a scene begins (whole: one of the story's)
export function skipStart(whole) {
  held = null;
  k = showT = age = 0;
  story = !!whole;
  padWas = padDown();
  el().classList.remove('show');
}
// and it's over: with the trigger held as it plays out, you're firing
export function skipEnd() {
  if (held === 'm0' && GS.state === 'play') mouse.down = true;
  held = null;
  k = showT = 0;
  if (box) box.classList.remove('show');
}
// each frame of it: true once it's been held long enough
export function skipTick(dt) {
  age += dt;
  k = Math.max(0, Math.min(1, k + (held ? dt / SKIP.hold : -dt / SKIP.back)));
  showT = held || k > 0 ? SKIP.show : showT - dt;
  const on = showT > 0;
  if (on || box) el().classList.toggle('show', on);
  if (on) {
    const f = padOn() ? 'pad' : '';
    if (f !== face) box.className = (face = f) + ' show';
    ring.style.strokeDashoffset = (100 * (1 - k)).toFixed(1);
  }
  if (k < 1) return false;
  eat = held;
  held = null;
  return true;
}
const press = by => {
  showT = SKIP.show;
  if (by) held = by;
};
function onKey(ev) {
  if (ev.repeat) {
    if (ev.code === eat || ev.code === held) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
    return;
  }
  if (GS.state !== 'cine' || age < SKIP.early) return;
  if (KEYS.includes(ev.code)) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    press(held || ev.code);
  } else if (story || !MOVE.test(ev.code)) press(null);
}
function onMouse(ev) {
  if (GS.state !== 'cine' || age < SKIP.early) return;
  ev.preventDefault();
  ev.stopImmediatePropagation();
  press(held || 'm' + ev.button);
}
const off = by => {
  if (eat === by) eat = null;
  if (held === by) held = null;
};
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
  window.addEventListener('keyup', ev => off(ev.code), true);
  window.addEventListener('mouseup', ev => off('m' + ev.button), true);
  window.addEventListener('blur', () => (held = eat = null));
}

// the gamepad has to be asked: once a frame of the scene
let padWas = 0;
function padDown() {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  let n = 0;
  for (const p of pads) if (p) for (const [i, b] of p.buttons.entries()) if (b.pressed) n |= 1 << i;
  return n;
}
export function skipPad() {
  const now = padDown(),
    fresh = now & ~padWas; // (a button held from before, the trigger, isn't for this)
  padWas = now;
  if (held === 'pad' && !(now & 1)) held = null;
  if (fresh && age >= SKIP.early) press(fresh & 1 ? held || 'pad' : null);
}

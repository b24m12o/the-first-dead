/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Holding up in a house. A room with one door was the safest place in the game: they came through it one at a time,
// into your fire, for as long as you liked. Now they don't all wait their turn at the door. Stay in there and the ones
// that can't get near it go to the windows, beat on the glass till it gives, and come in over the sill. You hear it
// first, and see it cracking; each one that comes in lands on its face and takes a moment to get up. So a house still
// holds them up, for a while, and then it's time to have somewhere else to be.
// They're theirs alone: you come and go by the door.
import { GS } from '../core/gs.js';
import { rand } from '../core/util.js';
import { MH, MW, TILE, houses } from '../world/map.js';
import { solidPt } from '../world/nav.js';
import { WINAT } from '../render/blocks.js';
import { bossOn } from '../audio/radio.js';
import { canIdle } from '../actors/idle.js';
import { overSill } from '../actors/sill.js';
import { showStreak } from '../ui/callouts.js';

export const WINDOWS = {
  hold: 7, // seconds in one house before they think of its windows
  forget: 4, // and out of it before they give them up
  near: 230, // one this near a window goes to it
  each: 2, // how many at one window
  gap: 1.5, // seconds between one coming in and the next, at a window
  crowd: 5, // fewer than this about, and they all come by the door
  beat: [0.35, 0.8],
};
let H = null, // the house you're in
  wins = [], // and the windows of it they can use
  said = false,
  t = 0,
  out = 0,
  tick = 0;
const inside = (h, p) =>
  p.x > (h.x + 0.6) * TILE &&
  p.x < (h.x + h.w - 0.6) * TILE &&
  p.y > (h.y + 0.6) * TILE &&
  p.y < (h.y + h.h - 0.6) * TILE;
// the windows of h they can use: on the street side, with floor behind them to land on
const winsOf = h =>
  [...WINAT.values()].filter(w => {
    const tx = w.i % MW,
      ty = Math.floor(w.i / MW);
    if (ty !== h.y + h.h - 1 || tx <= h.x || tx >= h.x + h.w - 1 || w.crowd || w.fire || ty + 1 >= MH) return false;
    const x = (tx + 0.5) * TILE;
    return !solidPt(x, (ty - 0.5) * TILE) && !solidPt(x, (ty + 1.35) * TILE);
  });
const face = w => (Math.floor(w.i / MW) + 1) * TILE;
export function tickWindows(dt) {
  const P = GS.P;
  if (!P || (tick -= dt) > 0) return;
  const step = 0.25;
  tick = step;
  const h =
    GS.nightLive &&
    !GS.nightDone &&
    !P.ride &&
    !(GS.RUN && GS.RUN.tut) &&
    !GS.inside &&
    !(GS.obj && GS.obj.type === 'siege')
      ? houses.find(o => o.roof && !o.big && !o.garage && !o.open && inside(o, P))
      : null;
  if (h !== H) {
    if (!h && (out += step) < WINDOWS.forget) return;
    for (const e of GS.enemies) if (e.idle && e.idle.in) e.idle = null;
    H = h;
    wins = h ? winsOf(h) : [];
    said = false;
    t = out = 0;
    return;
  }
  out = 0;
  if (!H) return;
  if ((t += step) < WINDOWS.hold) return;
  const about = GS.enemies.filter(
    e =>
      !e.dead &&
      e.aw > 0 &&
      !e.sill &&
      !(e.down > 0) &&
      canIdle(e) &&
      e.type === 'skitter' &&
      !e.shield &&
      !inside(h, e)
  );
  if (about.length < WINDOWS.crowd) return;
  for (const w of wins) {
    const y = face(w),
      at = about.filter(e => e.idle && e.idle.w === w && e.idle.in);
    for (let k = at.length; k < WINDOWS.each; k++) {
      // the nearest one free on that side of the house
      let best = null,
        bd = WINDOWS.near ** 2;
      for (const e of about) {
        if (e.idle && e.idle.in) continue;
        const d = (e.x - w.x) ** 2 + (e.y - y - 14) ** 2;
        if (d < bd && e.y > y - 4) {
          bd = d;
          best = e;
        }
      }
      if (!best) break;
      best.idle = {
        k: 'glass',
        in: true,
        t: 0,
        dur: 14,
        x: w.x + (k ? 9 : -9) + rand(-2, 2),
        y: y + 11,
        w,
        a: -Math.PI / 2,
        beatT: rand(0.2, 0.6),
      };
      if (!said && !bossOn()) {
        said = true;
        showStreak(
          'They’re at the windows',
          'The glass won’t hold them for long · shoot them through it, or get out by the door',
          true
        );
      }
    }
  }
}
// the glass gone: it's one's turn to come in (idle.js)
export function comeIn(e) {
  const w = e.idle.w;
  if (GS.time < (w.next || 0) || !H) return;
  w.next = GS.time + WINDOWS.gap;
  overSill(e, w.x + rand(-4, 4), face(w), 0, face(w) - TILE - 15);
}

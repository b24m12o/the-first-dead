/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What goes into Mill River. A body lands with a splash, turns over once in the current and is carried a little way down
// before it goes under; blood hangs in the water, thins out and is gone. (Both lay on the water as if it were a floor.)
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, clamp, keepIf, rand } from '../core/util.js';
import { sfx } from '../audio/sfx.js';
import { R } from '../render/atlas.js';
import { bloodOf, part, ring } from '../render/effects.js';
import { quad } from '../render/sprites.js';
import { inRiver } from './layouts.js';

export const DRIFT = {
  v: 20, // how fast the current takes things down, px/s
  float: 1.6, // a body lies on the water so long, s, and is under so long after that
  sink: 2.6,
  deep: 24, // how far down is gone
  most: 70, // stains at once
};
GS.riverRed = [];
// blood in the water: how wide, how thick
export function riverStain(x, y, r, col, a = 0.5) {
  if (GS.riverRed.length >= DRIFT.most) GS.riverRed.shift();
  const life = rand(4, 6.5);
  GS.riverRed.push({
    x,
    y,
    r,
    a,
    c: [col[0] * 0.62, col[1] * 0.5, col[2] * 0.5],
    rot: rand(-0.4, 0.4),
    life,
    max: life,
  });
}
function plunge(e) {
  const k = e.big || e.type === 'beetle' ? 1.7 : 1;
  sfx.plunge(e.x, e.y);
  ring(e.x, e.y, 6, 46 * k, 0.8, [0.4, 0.5, 0.54], 0.5);
  ring(e.x, e.y, 3, 26 * k, 0.55, [0.55, 0.65, 0.68], 0.6);
  for (let i = 0; i < 12 * k; i++) {
    const a = rand(0, TAU),
      v = rand(20, 90);
    part({
      k: 11,
      x: e.x + Math.cos(a) * 8,
      y: e.y + Math.sin(a) * 8,
      z: 2,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      vz: rand(70, 190),
      life: 0.7,
      max: 0.7,
      size: rand(0.08, 0.16),
      drag: 1.2,
    });
  }
}
export function tickRiver(dt) {
  for (const e of GS.corpses) {
    if (e.wetT === undefined) {
      if (e.z > 1 || e.fly || e.type === 'queen' || !inRiver(e.x, e.y, 5)) continue;
      e.wetT = 0;
      e.noBake = e.pooled = true;
      e.burn = 0;
      e.keep = 1e3;
      e.rw = rand(-0.9, 0.9);
      plunge(e);
    }
    e.wetT += dt;
    const t = clamp((e.wetT - DRIFT.float) / DRIFT.sink, 0, 1);
    e.rvx *= Math.exp(-3 * dt);
    e.rvy *= Math.exp(-3 * dt);
    if (inRiver(e.x, e.y + 12, 5)) e.y += DRIFT.v * GK * Math.min(1, e.wetT) * dt;
    e.wade = 3.5 + 1.2 * Math.sin(e.wetT * 2.3) + (DRIFT.deep - 3.5) * t * t; // (bobbing, then down)
    if (t < 0.7 && (e.wetB = (e.wetB || 0) - dt) <= 0) {
      e.wetB = 0.32;
      riverStain(e.x + rand(-6, 6), e.y + rand(-6, 6), rand(11, 19), bloodOf(e), 0.34);
    }
    if (t >= 1) {
      e.keep = 0;
      e.dying = 99;
    }
  }
  // (what flew off somebody, a case, a chip of stone: carried a moment, and under)
  for (const q of GS.parts)
    if ((q.k === 9 || q.k === 3 || q.k === 4 || q.k === 7) && !(q.z > 0.5) && !(q.vz > 20) && inRiver(q.x, q.y, 4)) {
      q.life = Math.min(q.life, 0.8);
      q.y += DRIFT.v * GK * dt;
    }
  for (const q of GS.riverRed) {
    q.life -= dt;
    q.r += dt * 5;
    if (inRiver(q.x, q.y + q.r * 0.5, 4)) q.y += DRIFT.v * GK * dt;
  }
  if (dt > 0) keepIf(GS.riverRed, q => q.life > 0);
}
export function drawRiverRed() {
  const G = R.puff0;
  for (const q of GS.riverRed) {
    const u = q.life / q.max,
      al = q.a * Math.min(1, (1 - u) * 8) * Math.min(1, u * 1.6);
    quad(G, q.x, q.y, q.rot, (q.r * 2) / G.w, (q.r * 3.2) / G.h, q.c[0], q.c[1], q.c[2], al, 0, 0, 0, 0);
  }
}

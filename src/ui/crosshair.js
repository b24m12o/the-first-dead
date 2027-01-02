/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { TAU, angDiff, clamp } from '../core/util.js';
import { TS } from '../core/settings.js';
import { ui } from '../render/gl.js';
import { ZOOM } from '../render/sprites.js';
import { S, magSize, standing } from '../game/state.js';
import { GUNS } from '../game/arsenal.js';
import { HMG } from '../game/guardpost.js';
import { QUICK } from '../game/quickload.js';
import { mouse } from '../core/input.js';
import { HITMK, aimedAt, aimedThing } from '../actors/player-weapons.js';
export const CH_COLS = {
  white: '#f2efe6',
  amber: '#ffc04a',
  red: '#ff5a4a',
  green: '#9be07a',
  lime: '#9be07a',
  cyan: '#f2efe6',
  pink: '#ff5a4a',
};
let chHot = 0;
export function drawCrosshair() {
  const ch = GS.meta.ch,
    col = CH_COLS[ch.col] || CH_COLS.lime,
    k = ch.size * 0.72,
    mx = mouse.x,
    my = mouse.y;
  // is a creature under the cursor? (as the shots will take it: player-weapons.js)
  const gx = GS.camX + mx / ZOOM,
    gy = GS.camY + my / ZOOM,
    foe = !!aimedAt(gx, gy),
    hot = foe || ((GS.nightLive || GS.pool) && aimedThing(gx, gy)); // (or something a shot sets off: amber)
  chHot += ((hot ? 1 : 0) - chHot) * 0.35;
  const c2 = foe ? '#ffffff' : hot ? '#ffb347' : col,
    sp =
      (11 + Math.max(0, GS.P.fireCd) * 22 + GS.P.recoil * 0.9 + (GS.P.heat || 0) * 9) *
        k *
        (GS.P.gun === 'rifle' && (standing(GS.P) || S.evo.marks) ? 0.6 : 1) -
      chHot * 3 * k; /* a braced rifle: the gap closes */
  paintCH(ui, mx, my, k, c2, sp, chHot, true);
  // on a heavy gun, still coming round to it (guardpost.js swing): a small ring where its barrel points now, as far out
  const K = GS.P.hmg;
  if (K && K.k >= 1) {
    const ox = K.x - Math.cos(K.a) * HMG.back,
      oy = K.y - Math.sin(K.a) * HMG.back,
      d = Math.hypot(gx - ox, gy - oy),
      off = Math.abs(angDiff(K.a, Math.atan2(gy - oy, gx - ox))) * Math.min(1, d / 60),
      a = clamp((off - 0.05) / 0.12, 0, 1);
    if (a > 0) {
      const x = (ox + Math.cos(K.a) * d - GS.camX) * ZOOM,
        y = (oy + Math.sin(K.a) * d - GS.camY) * ZOOM;
      ui.save();
      for (const [c, w] of [
        ['rgba(10,12,16,0.8)', 4.2],
        [col, 1.8],
      ]) {
        ui.globalAlpha = 0.85 * a;
        ui.strokeStyle = c;
        ui.lineWidth = w * Math.max(0.7, k);
        ui.beginPath();
        ui.arc(x, y, 6 * k, 0, TAU);
        ui.stroke();
      }
      ui.restore();
    }
  }
  // a round of yours landed: four short ticks on the diagonals, out past the ring, there and gone (a kill: further
  // out, longer, red)
  const age = GS.time - HITMK.t,
    life = HITMK.kill ? 0.22 : 0.12;
  if (age >= 0 && age < life) {
    const f = 1 - age / life,
      r0 = (HITMK.kill ? 21 : 18) * k + (1 - f) * 3 * k, // (outside the ring: over one of them its own ticks are on the diagonals too)
      r1 = r0 + (HITMK.kill ? 9 : 7) * k;
    ui.save();
    ui.lineCap = 'round';
    for (const [w, c, a] of [
      [3.6 * k, 'rgba(20,24,29,0.6)', 1],
      [1.7 * k, HITMK.kill ? '#ff4a3a' : '#ffffff', 1],
    ]) {
      ui.strokeStyle = c;
      ui.lineWidth = w;
      ui.globalAlpha = Math.min(1, f * 1.6) * a;
      ui.beginPath();
      for (let i = 0; i < 4; i++) {
        const q = Math.PI / 4 + (i * Math.PI) / 2,
          cx = Math.cos(q),
          cy = Math.sin(q);
        ui.moveTo(mx + cx * r0, my + cy * r0);
        ui.lineTo(mx + cx * r1, my + cy * r1);
      }
      ui.stroke();
    }
    ui.restore();
  }
}
export function paintCH(ui, mx, my, k, c2, sp, chHot, game) {
  const R0 = 15 * k;
  ui.save();
  ui.lineCap = 'round';
  // soft dark backdrop so it reads on any background
  ui.fillStyle = 'rgba(20,24,29,0.28)';
  ui.beginPath();
  ui.arc(mx, my, R0 + 7 * k, 0, TAU);
  ui.fill();
  const draw = (stroke, lw) => {
    ui.strokeStyle = stroke;
    ui.lineWidth = lw;
    ui.beginPath();
    ui.arc(mx, my, R0, 0, TAU);
    ui.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + (chHot * Math.PI) / 4;
      ui.beginPath();
      ui.moveTo(mx + Math.cos(a) * sp, my + Math.sin(a) * sp);
      ui.lineTo(mx + Math.cos(a) * (sp + 10 * k), my + Math.sin(a) * (sp + 10 * k));
      ui.stroke();
    }
  };
  draw('rgba(10,12,16,0.95)', 4.6 * Math.max(0.7, k));
  draw(c2, 2.1 * Math.max(0.7, k));
  ui.fillStyle = 'rgba(10,12,16,0.95)';
  ui.beginPath();
  ui.arc(mx, my, 4 * k, 0, TAU);
  ui.fill();
  ui.fillStyle = c2;
  ui.beginPath();
  ui.arc(mx, my, 2.4 * k, 0, TAU);
  ui.fill();
  ui.restore();
  if (!game || GS.P.ride || (GS.evac && GS.evac.ride)) return; // on a mounted gun: no reload bar, no ammo count
  if (GS.P.reload > 0) {
    reloadRing(ui, mx, my, k);
  } else if (GS.P.mag && GS.P.mag[GS.P.gun] <= Math.ceil(magSize(GS.P.gun) * 0.2)) {
    ui.save();
    ui.font = `600 ${11 * TS()}px JetBrains Mono, monospace`;
    ui.textAlign = 'center';
    const lt = GS.P.mag[GS.P.gun] ? `${GS.P.mag[GS.P.gun]} LEFT · R` : 'EMPTY';
    ui.lineWidth = 3;
    ui.strokeStyle = 'rgba(14,16,20,0.9)';
    ui.strokeText(lt, mx, my + 38 * k);
    ui.fillStyle = GS.P.mag[GS.P.gun] ? '#ffd08a' : '#ff6a5a';
    ui.fillText(lt, mx, my + 38 * k);
    ui.restore();
  }
}
// a reload, round the sights, where you're looking: filling clockwise from the top. A gun loaded a round at a time has
// a piece of the ring for each it holds, filled as they go in
function reloadRing(ui, x, y, k) {
  const p = GS.P,
    f = clamp(1 - p.reload / (p.reloadMax || 1), 0, 1),
    one = GUNS[p.gun].perShell,
    n = one ? magSize(p.gun) : 1,
    got = one ? p.mag[p.gun] + f : f,
    r = 25 * k,
    gap = n > 1 ? Math.min(0.16, 1.2 / n) : 0,
    w = 3.6 * Math.max(0.8, k);
  ui.save();
  ui.lineCap = 'butt';
  const ring = (col, lw, upTo) => {
    ui.strokeStyle = col;
    ui.lineWidth = lw;
    for (let i = 0; i < n; i++) {
      const q = clamp(upTo - i, 0, 1);
      if (q <= 0) break;
      const a = -Math.PI / 2 + (i / n) * TAU + gap / 2;
      ui.beginPath();
      ui.arc(x, y, r, a, a + (TAU / n - gap) * q);
      ui.stroke();
    }
  };
  ring('rgba(10,12,16,0.72)', w + 3, n);
  ring('rgba(226,232,220,0.2)', w, n);
  // the notch that makes the rest of it quicker if you press again there (quickload.js): bright and a little wider
  // than the ring, on its line. Hit, all that's left to fill goes pale; missed, it goes a dull red, and what's filled shivers with the fumble
  const q = p.quick,
    m = q && q.st < 0 ? clamp(1 - q.t / QUICK.slip, 0, 1) : 0;
  if (q && (!q.one || p.mag[p.gun] <= q.i || q.st > 0)) {
    const at = u => -Math.PI / 2 + (((q.one ? q.i : 0) + u) / n) * TAU + (gap / 2) * (1 - 2 * u),
      hit = q.st > 0 ? Math.max(0, 1 - q.t / 0.3) : 0,
      arc = (col, lw) => {
        ui.strokeStyle = col;
        ui.lineWidth = lw;
        ui.beginPath();
        ui.arc(x, y, r + 3 * hit * k, at(q.a), at(q.b));
        ui.stroke();
      };
    arc('rgba(10,12,16,0.85)', w + 6 * k);
    arc(q.st < 0 ? '#7d3a30' : q.st > 0 ? `rgba(255,255,255,${0.55 + 0.45 * hit})` : '#f4f7ee', w + 3 * k);
  }
  if (m) ui.translate(Math.sin(q.t * 70) * 1.6 * m * k, 0);
  ring(q && q.st > 0 ? '#fff0c8' : m ? '#e0907a' : '#ffd08a', w, got);
  ui.restore();
}

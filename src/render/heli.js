/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The evac helicopter drawn: its body (tools/mesh/heli.mjs, hollow, both its side doors open), the blades turning over it,
// and whoever is about it or in it. Down on the ground, or nearly, it's one thing in depth with everyone by it: you can
// stand in front of it, behind it, under its tail, and step in under its roof. Higher up it's over the roofs and trees.
import { GS } from '../core/gs.js';
import { angDiff, clamp } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { R } from './atlas.js';
import { lineQ, quad, setH } from './sprites.js';
import { drawPick3D, figClear, figFlush, pick3dOn } from './fig3d.js';

const MID = 24, // (it leans about the middle of its cabin, not its wheels)
  HUB = 79, // how high its rotor turns,
  DISC = 158, // how far it reaches
  FIN = [-187, 5.4, 80]; // and where the little one on its tail is
// how low it has to be for the street's own order to hold for it (draw-props.js), over everything above that
export const HELI_LOW = 60;
// how high it's drawn: a third of its height up the screen, so that it isn't lost off the top of it on its way round
const upOf = e => (e.z * 0.35) / Math.max(0.2, TILT);
const scaleOf = e => 1 + e.z / 900;
// In the air it leans as a helicopter flies: into its turns (BANK per radian a second of turn), nose down as it
// gathers speed and up as it slows (PITCH per px/s/s), each eased; on the ground it sits level
const HB = { bank: 0.5, maxB: 0.38, pitch: 0.0016, maxP: 0.16, ease: 3 };
const BODY = { id: 15500 },
  TAILR = [0, 1, 2].map(i => ({ id: 15501 + i }));
function lean(e) {
  const L = e._lean || (e._lean = { t: GS.time, ha: e.ha ?? 2.4, x: e.hx, y: e.hy, v: 0, b: 0, p: 0 }),
    dt = GS.time - L.t;
  if (dt <= 0 || dt > 0.25) {
    L.t = GS.time;
    return L;
  } // (once a frame; a pause resets it)
  const turn = angDiff(L.ha, e.ha ?? 2.4) / dt,
    v = Math.hypot(e.hx - L.x, e.hy - L.y) / dt,
    acc = (v - L.v) / dt,
    air = clamp(e.z / 60, 0, 1),
    k = 1 - Math.exp(-HB.ease * dt);
  L.b += (clamp(-turn * HB.bank * clamp(v / 120, 0, 1), -HB.maxB, HB.maxB) * air - L.b) * k;
  L.p += (clamp(acc * HB.pitch + v * 0.0006, -HB.maxP, HB.maxP) * air - L.p) * k;
  Object.assign(L, { t: GS.time, ha: e.ha ?? 2.4, x: e.hx, y: e.hy, v });
  return L;
}
// which way it's turned: yaw · pitch · roll, row by row
export function heliTurn(e) {
  const a = e.ha ?? 2.4,
    c = Math.cos(a),
    s = Math.sin(a),
    L = lean(e),
    cb = Math.cos(L.b),
    sb = Math.sin(L.b),
    cp = Math.cos(L.p),
    sp = Math.sin(L.p),
    P = [cp, sp * sb, sp * cb, 0, cb, -sb, -sp, cp * sb, cp * cb];
  return [c * P[0] - s * P[3], c * P[1] - s * P[4], c * P[2] - s * P[5], s * P[0] + c * P[3], s * P[1] + c * P[4], s * P[2] + c * P[5], P[6], P[7], P[8]]; // prettier-ignore
}
// where a place on it is out in the world: u toward its nose from the mast, v out to its right-hand side, w up from its wheels
export function heliAt(e, u, v, w, M = heliTurn(e)) {
  const S = scaleOf(e),
    h = w - MID;
  return [
    e.hx + (M[0] * u + M[1] * v + M[2] * h) * S,
    e.hy + (M[3] * u + M[4] * v + M[5] * h) * S,
    upOf(e) + (M[6] * u + M[7] * v + M[8] * h + MID) * S,
  ];
}
// the one depth it has with whoever is by it or aboard (fig3d.js: eyeY): off the ground, as if it still stood there
const eyeOf = e => e.hy + Math.max(0, upOf(e) - 40) / Math.max(0.2, TILT);
// near enough to it to be in front of it or behind it
export const byHeli = (e, o) => e.z < HELI_LOW && Math.abs(o.x - e.hx) < 225 && o.y > e.hy - 46 && o.y < e.hy + 62;
export const withHeli = (e, o) => void (o._eye = e ? eyeOf(e) : undefined);

export function drawHeli(e) {
  const S = scaleOf(e);
  if (pick3dOn('heli')) {
    const M = heliTurn(e),
      eye = eyeOf(e);
    BODY.eye = eye;
    drawPick3D(BODY, 'heli', M, e.hx, e.hy, upOf(e) + MID * S, 2 * S, 2 * S, 1, 99, [0, 0, MID / 2]); // (made at half size)
    if (pick3dOn('helitail')) {
      // (three of it a frame, each a little further round and thinner than the last: a blur, as the eye has it)
      const [x, y, z] = heliAt(e, ...FIN, M),
        a = GS.time * 41;
      for (let i = 0; i < (GS.SHMODE ? 1 : 3); i++) {
        const c = Math.cos(a - i * 0.2),
          s = Math.sin(a - i * 0.2),
          T = TAILR[i];
        T.eye = eye;
        drawPick3D(T, 'helitail', [0, 1, 2].flatMap(r => [M[r * 3] * c + M[r * 3 + 2] * s, M[r * 3 + 1], -M[r * 3] * s + M[r * 3 + 2] * c]), x, y, z, S, S, 0.6 - i * 0.17, 99); // prettier-ignore
      }
    }
    figFlush();
    return;
  }
  const hk = e.t >= e.land ? 0.8 : 1.4;
  quad(R.heli, e.hx, e.hy - e.z * 0.35, e.ha ?? 2.4, S, S, 1, 1, 1, 1, hk, hk, hk, 0);
}
export function heliRotor(e) {
  // the disc of its four main blades (paint/survivors.js), on its mast
  const S = scaleOf(e),
    [cx, gy, z] = heliAt(e, 0, 0, HUB),
    cy = gy - z * TILT,
    k = (DISC * S) / 64;
  setH(z);
  if (GS.SHMODE) return quad(R.rotor, cx, gy, GS.time * 24, k, k, 1, 1, 1, 0.8, 0, 0, 0, 0);
  quad(R.rotor, cx, cy, GS.time * 24, k, k, 1, 1, 1, 1, 0, 0, 0, 0);
  for (let b = 0; b < 2; b++) {
    // the grips by the hub, slow enough at that reach to see
    const a = GS.time * 24 + 0.62 + (b * Math.PI) / 2,
      c = Math.cos(a) * 15 * S,
      s = Math.sin(a) * 15 * S;
    lineQ(cx - c, cy - s, cx + c, cy + s, 3.4 * S, 0.1, 0.105, 0.09, 0.85, 0, 0, 0, 0, R.pixel);
  }
}
// it and everyone about it, in one depth: near, what's queued of whoever is by it ([{ f, a }]); who's in it comes with them
export function drawHeliWith(e, near) {
  figFlush();
  figClear();
  drawHeli(e);
  for (const q of near) q.f(q.a);
  figFlush();
  figClear();
}
// who's in it, or getting in (evac.js: e.cab; and you, in the last scene)
export const inHeli = e => {
  const o = e.cab ? e.cab.filter(b => !b.hid) : [];
  if (GS.P && GS.P.ride === 'heli' && !GS.P.hid) o.push(GS.P);
  return o;
};

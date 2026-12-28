/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The siege house's boards (game/siege.js), as planks: three across each gap and one slantwise over them, nailed to a
// post at either side. Pounded on, the next to go drops at one end and hangs by its other nails; torn off, it falls
// into the house and lies there; and nailed back, it's that same plank that comes up off the floor. The door's lie
// beside it till you're in and it's shut. When it's over they're all pushed out, and stay where they fell. (They
// were three flat strips that went out one by one.)
import { GS } from '../core/gs.js';
import { TILE, isWall } from './map.js';
import { hull, place, step } from './dropped.js';
import { drawPick3D } from '../render/fig3d.js';
import { boardShake } from '../game/boards.js';
import { dust } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';

const TIMBER = {
    p: [-22, 22].flatMap(x => [-1.1, 1.1].flatMap(y => [-4.7, 4.7].map(z => [x, y, z]))),
    mu: 0.75,
    stop: (x, y) => isWall(Math.floor(x / TILE), Math.floor(y / TILE)),
  },
  TICK = 1 / 120,
  // each: how high, how far out past the posts, its slant, which plank
  NAILED = [
    [11, 3.3, 0.03, 0],
    [25, 3.4, -0.05, 1],
    [39.5, 3.3, 0.04, 2],
    [25, 5.8, 0.5, 1],
  ],
  PUT_UP = 0.42; // s, from the floor back to its nails
const out3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const setOf = b => (b.x / TILE) * 5 + (b.y / TILE) * 3;
// where plank i of a gap is while it's up: { R, o }
function nailed(b, i, sag = 0) {
  const [h, off, tilt, m] = NAILED[i],
    v = (setOf(b) + i) | 0,
    way = i === 3 ? (v % 2 ? 1 : -1) : v % 2 ? 1 : -1,
    t = tilt * way + sag * way,
    al = [Math.abs(b.ny), Math.abs(b.nx), 0], // along the gap
    c = Math.cos(t),
    s = Math.sin(t),
    X = [al[0] * c, al[1] * c, s],
    Z = [-al[0] * s, -al[1] * s, c],
    Y = out3(Z, X),
    // it turns about the nails that still hold it
    pin = sag ? -17 * way : 0,
    t0 = tilt * way,
    px = pin * Math.cos(t0) - pin * c,
    pz = pin * Math.sin(t0) - pin * s,
    j = boardShake(b, 1) * (0.5 + 0.3 * i);
  return {
    n: 'st_plank' + ((m + (v % 3) + 3) % 3),
    R: [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]],
    o: [b.x + b.nx * (off + j) + al[0] * px, b.y + b.ny * (off + j) + al[1] * px, h + pz],
  };
}
// it lets go of its nails. to: which way it's knocked, 1 out, -1 in
function tornOff(b, p, i, to) {
  const { n, R, o } = nailed(b, i, p.sag),
    d = hull(n, TIMBER, R, o, 1),
    lean = (((i * 7 + setOf(b)) % 5) - 2) * 3;
  d.P.forEach((q, k) => {
    const v = to * (34 + q[2] * 1.5) + TIMBER.p[k][0] * 0.05 * lean;
    d.Q[k][0] = q[0] - b.nx * v * TICK;
    d.Q[k][1] = q[1] - b.ny * v * TICK;
    d.Q[k][2] = q[2] - 20 * TICK;
  });
  p.d = d;
  p.up = 0;
  p.sag = 0;
}
function falling(p, dt) {
  const d = p.d;
  d.acc = Math.min(d.acc + dt, 0.05);
  let fast = 0;
  while (d.acc >= TICK) {
    d.acc -= TICK;
    const [w, f] = step(d);
    fast = f;
    if (w > 45 && GS.time - (d.fell ?? -9) > 0.15) {
      d.fell = GS.time;
      sfx.plankDown(d.x, d.y, Math.min(1, w / 180));
      dust(d.x, d.y, 2, 34, 0.9, 0.5);
    }
  }
  place(d);
  d.t += dt;
  d.slow = fast < 6 ? (d.slow || 0) + dt : 0;
  if (d.slow > 0.25 || d.t > 5) d.still = true;
}
// up off the floor to its nails: every corner of it from where it lay to where it goes
function rising(b, p, i, dt) {
  p.up = Math.min(1, p.up + dt / PUT_UP);
  const d = p.d,
    { R, o } = nailed(b, i),
    k = p.up * p.up * (3 - 2 * p.up);
  d.P = p.from.map((q, c) => {
    const l = TIMBER.p[c];
    return [0, 1, 2].map(e => q[e] + (o[e] + R[e * 3] * l[0] + R[e * 3 + 1] * l[1] + R[e * 3 + 2] * l[2] - q[e]) * k);
  });
  place(d);
  if (p.up >= 1) p.d = null;
}
// the night's boards, as it's planned: the door's own lie beside it
export function boardUp(bars) {
  GS.planks = (GS.planks || []).filter(q => !bars.some(b => b.x === q.x && b.y === q.y));
  for (const b of bars) {
    b.pl = NAILED.map(() => ({ sag: 0, sagV: 0, up: 0, d: null }));
    if (b.door)
      b.pl.forEach((p, i) => {
        tornOff(b, p, i, -1);
        for (let k = 0; k < 400; k++) step(p.d);
        place(p.d);
        p.d.still = true;
      });
    GS.planks.push(b);
  }
}
export function planksTick(dt) {
  for (const b of GS.planks || []) {
    const o = GS.obj,
      on = o && o.bars && !o.done && o.bars.includes(b),
      f = b.hp / b.max,
      want = !on || b.broken || (b.door && !o.sealed) ? 0 : Math.ceil(f * 4 - 1e-6);
    b.pl.forEach((p, i) => {
      if (i < want) {
        if (p.d && !p.from) (p.from = p.d.P.map(q => [...q])), (p.up = 0); // picked up
        if (p.d) return rising(b, p, i, dt);
        p.from = null;
        // the next to go: down at one end, more the less there's left in it
        const left = f * 4 - i,
          to = left < 0.55 ? (i === 3 ? 0.3 : 0.2) + 0.2 * (0.55 - left) : 0,
          t = Math.min(dt, 0.033);
        p.sagV += ((to - p.sag) * 190 - p.sagV * 9) * t;
        p.sag += p.sagV * t;
        if (!to && Math.abs(p.sag) < 0.002 && Math.abs(p.sagV) < 0.02) p.sag = p.sagV = 0;
        return;
      }
      if (p.from && p.d) {
        // (dropped halfway up)
        p.d.Q = p.d.P.map(q => [...q]);
        p.d.still = false;
        p.d.t = p.d.slow = 0;
      }
      p.from = null;
      if (!p.d) tornOff(b, p, i, on || (o && o.type === 'siege' && !o.done) ? -1 : 1);
      if (!p.d.still) falling(p, dt);
    });
  }
}
const POST_R = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function drawPosts(b) {
  const E = (b.plE ??= Array.from({ length: 6 }, () => ({ still: true })));
  for (const s of [-1, 1])
    drawPick3D(E[s < 0 ? 4 : 5], 'st_plankpost', POST_R, b.x + b.ny * s * 17.4, b.y + b.nx * s * 17.4, 0, 1, 1, 1, 99);
  b.pl.forEach((p, i) => {
    if (p.d) return;
    const { n, R, o } = nailed(b, i, p.sag);
    drawPick3D(E[i], n, R, o[0], o[1], o[2], 1, 1, 1, 99);
  });
}

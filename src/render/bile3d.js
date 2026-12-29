/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Bile in the air (tools/mesh/bile.mjs): what's spat goes over in lumps with strings behind them, tumbling a little and
// drawn out by its own speed; what the Abomination hoses is one stream, whole where it leaves its tail and coming apart
// into strings and drops as the sweep spreads it. (Its gouts flew side by side, each a smooth green olive)
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { drawPick3D } from './fig3d.js';
import { hsh } from './blocks.js';
import { R } from './atlas.js';
import { quad } from './sprites.js';

const HOSE_TOP = 26; // how high a hosed gout starts, coming down over all its way
// one piece of it: at x, y, z up; going way a, dipping by dip; l long and w thick, each times its own size; rolled over by ro
function bilePiece(E, n, x, y, z, a, dip, l, w, ro) {
  const c = Math.cos(a),
    s = Math.sin(a),
    C = Math.cos(dip),
    S = Math.sin(dip),
    q = Math.cos(ro),
    t = Math.sin(ro),
    // along its way, across it and up from it; then rolled about its way
    X = [c * C, s * C, -S],
    Y = [-s, c, 0],
    Z = [c * S, s * S, C];
  drawPick3D(
    E,
    'st_' + n,
    [0, 1, 2].flatMap(i => [X[i] * l, (Y[i] * q + Z[i] * t) * w, (Z[i] * q - Y[i] * t) * w]),
    x,
    y,
    z,
    1,
    1,
    1,
    99
  );
}
const bileLift = b => {
  const t = clamp(1 - b.life / (b.l0 ??= b.life), 0, 1);
  // (thrown: up out of its mouth, over, and down; hosed: down from where the tail holds it)
  return b.fly
    ? [34 * (1 - t) + Math.sin(t * Math.PI) * (6 + b.fly * 16), (t - 0.35) * 0.9]
    : b.hose
      ? [HOSE_TOP * (1 - t ** 1.6) + 2, 0.12 + t * 0.35]
      : [6, 0];
};
export function drawBile(b, last) {
  const a = Math.atan2(b.vy, b.vx),
    [z, dip] = bileLift(b),
    E = (b.E3 ??= [{ still: true }, { still: true }, { still: true }, { still: true }]),
    h = (b.hs ??= Math.random()),
    // (what's thrown was drawn up the screen by its height already; what's hosed starts from where its mouth is seen)
    y = b.hose ? b.y + z * 0.45 * 0.55 : b.y;
  quad(R.blob, b.x, y + 1, a, 0.4, 0.15, 0, 0, 0, 0.42 * (1 - z / 90), 0, 0, 0, 0);
  if (b.hose) {
    const w = 0.85 + 0.4 * h,
      near = last && last.life > 0 && last.hose,
      lz = near ? bileLift(last)[0] : 0,
      dx = near ? last.x - b.x : 0,
      dy = near ? last.y + lz * 0.45 * 0.55 - y : 0,
      d = Math.hypot(dx, dy),
      k = near ? 1 - d / 34 : -1;
    // (it lies along the stream, not along its own way: the tail swings as it hoses, and set along its own way each gout
    // stuck out of the stream like a stair)
    if (d > 3 && k > -0.4) b.lay = Math.atan2(dy, dx);
    bilePiece(
      E[0],
      h < 0.5 ? 'gob0' : 'gob1',
      b.x,
      y,
      z,
      (b.lay ?? a) + 0.12 * Math.sin(b.life * 17 + h * 9),
      dip,
      1.05 + 0.4 * h,
      w,
      h * 6 + b.life * 5
    );
    // the stream between this gout and the one before it: closed up near the tail, then strings, then a drop or two
    if (d > 3 && k > -0.4)
      for (let i = 1; i < 4; i++) {
        const f = i / 4 + (hsh(i, h * 99) - 0.5) * 0.12,
          m = clamp(k + 0.35 - Math.abs(f - 0.5) * 0.5, 0.18, 1);
        if (k < 0 && i === 2) continue;
        bilePiece(
          E[i],
          k > 0.35 ? 'gob1' : 'gobdrop',
          b.x + dx * f,
          y + dy * f,
          z + (lz - z) * f - 2 * (1 - k) * Math.sin(f * 3.1),
          Math.atan2(dy, dx),
          0,
          k > 0.35 ? d / 26 + 0.25 : 1.1,
          m * (k > 0.35 ? 0.75 : 0.95),
          h * 6 + i
        );
      }
    return;
  }
  const s = b.r / 2.4,
    out = clamp((GS.time - (b.t0 ??= GS.time)) / 0.16, 0.25, 1); // (its tail draws out as it goes)
  bilePiece(
    E[0],
    h < 0.5 ? 'gob0' : 'gob1',
    b.x,
    y,
    z,
    a,
    dip,
    s * (0.55 + 0.55 * out),
    s * (1.15 - 0.2 * out),
    h * 6 + b.life * 7
  );
  const c = Math.cos(a),
    n = Math.sin(a);
  for (let i = 1; i < 3; i++) {
    const back = (7 + i * 5) * s * out,
      side = Math.sin(b.life * 14 + i * 2.4 + h * 6) * 1.8 * s;
    bilePiece(
      E[i],
      'gobdrop',
      b.x - c * back - n * side,
      y - n * back + c * side,
      Math.max(1, z + dip * back - i),
      a,
      dip,
      s * 0.8,
      s * (0.75 - i * 0.18),
      i + b.life * 9
    );
  }
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A wooden floor with the roof long gone off it: boards nailed down across the joists, every one its own shade, worn and
// greyed; and where it has given way, a hole through several of them, their ends snapped off ragged, with the joists and
// the earth in the dark below. The ends of the boards meet over a joist, as they have to.
import { dice } from './stains.js';

const B = 6.4, // a board's width
  J = 34; // from one joist to the next

// the holes: each a run of neighbouring boards gone, the middle ones furthest. { j0, n, at (x), w }
function breaks(d, w, h) {
  const rows = Math.floor(h / B),
    out = [];
  for (let k = Math.max(1, Math.round((w * h) / 32000)); k--; ) {
    const n = 2 + Math.floor(d() * 2.4);
    out.push({ j0: Math.floor(3 + d() * (rows - n - 6)), n, at: 30 + d() * (w - 60), w: 18 + d() * 28 });
  }
  return out;
}
// what's gone of row j: [from, to] for each hole that crosses it
const gaps = (d, H, j) =>
  H.filter(q => j >= q.j0 && j < q.j0 + q.n).map(q => {
    const u = (j - q.j0 + 0.5) / q.n,
      half = q.w * (0.35 + 0.65 * Math.sin(u * Math.PI)) * 0.5;
    return [q.at - half - d() * 9, q.at + half + d() * 9];
  });
// a length of board from p to q, either end snapped off if it stops at a hole
function board(a, d, p, q, y, br0, br1, tone) {
  const [r, g, b] = tone,
    y0 = y + 0.35,
    y1 = y + B - 0.35,
    end = (x, s, br) => {
      // (its splinters, along the grain)
      if (!br) return [[x, y0], [x, y1]]; // prettier-ignore
      const o = [];
      for (const k of [0, 0.2 + d() * 0.2, 0.5 + d() * 0.3, 1])
        o.push([x + s * (d() * d() * 9 - 2), y0 + (y1 - y0) * k]);
      return o;
    },
    L = end(p, -1, br0),
    R = end(q, 1, br1);
  a.beginPath();
  for (const [k, c] of [...L.reverse(), ...R].entries()) k ? a.lineTo(c[0], c[1]) : a.moveTo(c[0], c[1]);
  a.closePath();
  a.fillStyle = `rgb(${r},${g},${b})`;
  a.fill();
  const l = q - p;
  if (l < 4) return;
  // the grain, and the edge the light catches
  for (let k = 0; k < 4; k++) {
    a.fillStyle = d() < 0.6 ? 'rgba(26,20,15,0.2)' : 'rgba(176,162,140,0.1)';
    const at = p + d() * l * 0.7;
    a.fillRect(at, y0 + 0.4 + d() * (B - 2), Math.min(q - at, 8 + d() * l * 0.5), 0.5);
  }
  a.fillStyle = 'rgba(190,176,152,0.13)';
  a.fillRect(p, y0, l, 0.6);
  a.fillStyle = 'rgba(12,9,7,0.28)';
  a.fillRect(p, y1 - 0.7, l, 0.7);
  if (d() < 0.12) {
    // (a knot)
    a.fillStyle = 'rgba(28,18,12,0.5)';
    a.beginPath();
    a.ellipse(p + d() * l, y + B / 2, 1.8, 1, 0, 0, 7);
    a.fill();
  }
}
export function paintBoards(a, x, y, w, h, seed) {
  const d = dice(seed, 7),
    H = breaks(d, w, h),
    joist = Math.floor(d() * J);
  // what's under it all: earth, and the joists across it
  a.fillStyle = '#17130f';
  a.fillRect(x, y, w, h);
  for (let k = 0; k < (w * h) / 60; k++) {
    a.fillStyle = d() < 0.5 ? 'rgba(66,54,42,0.32)' : 'rgba(4,3,3,0.4)';
    a.fillRect(x + d() * w, y + d() * h, 1 + d() * 4, 1 + d() * 3);
  }
  for (let q = joist - J; q < w; q += J) {
    a.fillStyle = 'rgba(0,0,0,0.55)';
    a.fillRect(x + q + 4, y, 4, h);
    a.fillStyle = '#4a3c2e';
    a.fillRect(x + q - 3, y, 7, h);
    a.fillStyle = 'rgba(150,128,98,0.25)';
    a.fillRect(x + q - 3, y, 1, h);
  }
  // the dark of a hole's near edges, thrown on what's below
  for (let j = 0; j * B < h; j++) {
    const G = gaps(d, H, j),
      ry = y + j * B,
      top = H.some(q => q.j0 === j);
    for (const [g0, g1] of G) {
      const s = a.createLinearGradient(x + g0, 0, x + g0 + 16, 0);
      s.addColorStop(0, 'rgba(0,0,0,0.75)');
      s.addColorStop(1, 'rgba(0,0,0,0)');
      a.fillStyle = s;
      a.fillRect(x + g0 - 8, ry, 24, B);
      if (top) {
        a.fillStyle = 'rgba(0,0,0,0.55)';
        a.fillRect(x + g0 - 6, ry, g1 - g0 + 12, B * 0.8);
      }
    }
    // (between two boards: dirt trodden into the crack, not the dark)
    const seam = (from, to, G, ry) => {
      a.fillStyle = '#33291f';
      for (const [g0, g1] of G) {
        if (g1 <= from || g0 >= to) continue;
        if (g0 > from) a.fillRect(x + from, ry, g0 - from, B);
        from = g1;
      }
      if (from < to) a.fillRect(x + from, ry, to - from, B);
    };
    // the row's boards, from joist to joist, two to four spans each
    for (let p = joist - J * (1 + Math.floor(d() * 4)); p < w; ) {
      const e = p + J * (2 + Math.floor(d() * 3)),
        v = (d() - 0.5) * 24,
        grey = d() * 0.5,
        tone = [92 + v, 78 + v * 0.95 + grey * 6, 61 + v * 0.85 + grey * 16].map(Math.round);
      let from = p + 0.5,
        cut = false;
      seam(from, e, G, ry);
      for (const [g0, g1] of G) {
        if (g1 <= from || g0 >= e - 0.5) continue;
        if (g0 > from) board(a, d, x + from, x + g0, ry, cut, true, tone);
        from = g1;
        cut = true;
      }
      if (from < e - 1) board(a, d, x + from, x + e - 0.5, ry, cut, false, tone);
      a.fillStyle = 'rgba(18,14,11,0.75)'; // nailed at every joist
      for (let n = p; n <= e; n += J)
        if (!G.some(([g0, g1]) => n > g0 - 3 && n < g1 + 3))
          for (const o of [1.7, B - 2.5]) a.fillRect(x + n + (n === p ? 2 : n >= e ? -2.6 : 0), ry + o, 0.9, 0.9);
      p = e;
    }
  }
  // the pieces that broke off, by the holes
  for (const q of H)
    for (let k = 2 + Math.floor(d() * 3); k--; ) {
      a.save();
      a.translate(x + q.at + (d() - 0.5) * (q.w + 70), y + (q.j0 + d() * q.n) * B + (d() - 0.5) * 46);
      a.rotate(d() * 6.3);
      a.fillStyle = 'rgba(0,0,0,0.4)';
      a.fillRect(-9, -1.4, 20, 5);
      const l = 7 + d() * 9;
      board(a, d, -l, l, -B / 2, true, d() < 0.6, [98, 83, 65]);
      a.restore();
    }
}

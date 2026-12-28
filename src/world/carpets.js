/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's on the floor of a house: a woven rug, lying a little askew where it was walked on last, its fringe at either
// end, trodden thin down the middle; and the motel rooms' carpet, wall to wall, worn from the door to the bed and
// come away from the boards where the wet got under it. (A rug was a rectangle drawn in outline on the boards.)
import { dice } from './stains.js';

const DYES = [
  ['#6e2f28', '#c2a672', '#27344a', '#8f4a35'], // red, with a cream and a blue
  ['#2f4654', '#b9a883', '#7a3a2c', '#46626c'],
  ['#4c5238', '#c0ab78', '#6b3326', '#6a7048'],
];
export function paintRug(a, x, y, w, h, seed) {
  const d = dice(seed, 23),
    [field, cream, dark, mid] = DYES[Math.abs(seed * 5 + (seed >> 3)) % DYES.length],
    W = w / 2,
    H = h / 2,
    band = (i, t, col) => {
      a.strokeStyle = col;
      a.lineWidth = t;
      a.strokeRect(i - W, i - H, w - 2 * i, h - 2 * i);
    };
  a.save();
  a.translate(x + W, y + H);
  a.rotate((((seed * 37) % 11) / 10 - 0.5) * 0.24);
  // its shade on the boards round it, and the fringe
  for (const [g, al] of [
    [2.6, 0.18],
    [1.4, 0.3],
  ]) {
    a.fillStyle = `rgba(8,6,5,${al})`;
    a.fillRect(-W - g, -H - g + 0.8, w + 2 * g, h + 2 * g);
  }
  a.lineWidth = 0.7;
  for (const s of [-1, 1])
    for (let v = -H + 0.6; v < H; v += 1.5) {
      if (d() < 0.12) continue;
      a.strokeStyle = d() < 0.5 ? '#9c8f74' : '#7f745d';
      a.beginPath();
      a.moveTo(s * W, v);
      a.lineTo(s * (W + 2.6 + d() * 1.8), v + (d() - 0.5) * 2.4);
      a.stroke();
    }
  a.fillStyle = field;
  a.fillRect(-W, -H, w, h);
  band(1.2, 2.4, dark);
  band(3.2, 1, cream);
  band(6.4, 4.6, mid);
  band(9.6, 1, cream);
  // along the border, a row of small lozenges; in the field, three big ones, each inside the last
  const gem = (cx, cy, rx, ry, col) => {
    a.fillStyle = col;
    a.beginPath();
    a.moveTo(cx - rx, cy);
    a.lineTo(cx, cy - ry);
    a.lineTo(cx + rx, cy);
    a.lineTo(cx, cy + ry);
    a.fill();
  };
  for (let u = 10 - W; u <= W - 10; u += (w - 20) / Math.round((w - 20) / 7))
    for (const s of [-1, 1]) gem(u, s * (H - 6.4), 2, 1.5, cream);
  for (let v = 10 - H; v <= H - 10; v += (h - 20) / Math.round((h - 20) / 7))
    for (const s of [-1, 1]) gem(s * (W - 6.4), v, 1.5, 2, cream);
  const n = Math.max(1, Math.round((w - 24) / 26)),
    st = (w - 24) / n;
  for (let i = 0; i < n; i++) {
    const cx = 12 - W + st * (i + 0.5),
      R = Math.min(H - 12, st * 0.62);
    gem(cx, 0, st * 0.48, R, dark);
    gem(cx, 0, st * 0.38, R * 0.78, cream);
    gem(cx, 0, st * 0.32, R * 0.66, mid);
    gem(cx, 0, st * 0.14, R * 0.3, dark);
  }
  yarn(a, -W, -H, w, h, d);
  // trodden thin along the middle, to the warp
  for (let k = 0; k < w * 2.2; k++) {
    a.fillStyle = `rgba(150,136,108,${0.08 + d() * 0.16})`;
    a.fillRect(-W + d() * w, (d() + d() - 1) * H * 0.62, 1 + d() * 3.4, 0.8);
  }
  // one corner turned back on itself: the backing, and its shade
  const s = d() < 0.5 ? -1 : 1,
    c = 7 + d() * 6;
  a.beginPath();
  a.moveTo(s * W, H - c);
  a.lineTo(s * (W - c), H);
  a.lineTo(s * (W - c * 0.94), H - c * 0.94);
  a.fillStyle = '#7d705a';
  a.fill();
  a.beginPath();
  a.moveTo(s * (W + 0.6), H - c);
  a.lineTo(s * (W - c), H + 0.6);
  a.lineTo(s * (W + 0.6), H + 0.6);
  a.fillStyle = '#2b231c';
  a.fill();
  a.restore();
}
// the threads, and years of dirt in them
function yarn(a, x, y, w, h, d) {
  for (let v = 0; v < h; v += 1.1) {
    a.fillStyle = `rgba(0,0,0,${0.05 + d() * 0.13})`;
    a.fillRect(x, y + v, w, 0.5);
  }
  for (let k = (w * h) / 9; k-- > 0; ) {
    a.fillStyle = d() < 0.6 ? 'rgba(14,10,8,0.17)' : 'rgba(210,196,166,0.1)';
    a.fillRect(x + d() * w, y + d() * h, 0.6 + d() * 1.5, 0.6 + d());
  }
}
const CARPETS = ['#5c3b33', '#3e4b45', '#5a4b35', '#3f4356'];
// a room's: its door in the near wall, its bed at the back
export function paintCarpet(a, x, y, w, h, seed) {
  const d = dice(seed, 41),
    base = CARPETS[(seed >> 2) % CARPETS.length],
    at = (u, v, r, al, col) => {
      const g = a.createRadialGradient(u, v, 0, u, v, r);
      g.addColorStop(0, `rgba(${col},${al})`);
      g.addColorStop(0.6, `rgba(${col},${al * 0.45})`);
      g.addColorStop(1, `rgba(${col},0)`);
      a.fillStyle = g;
      a.fillRect(u - r, v - r, 2 * r, 2 * r);
    };
  a.save();
  a.beginPath();
  // (torn back along one wall, the boards bare under it)
  const s = (seed >> 3) & 1,
    m = y + h * (0.42 + d() * 0.3);
  a.moveTo(x, y);
  a.lineTo(x + w, y);
  a.lineTo(x + w, y + h);
  a.lineTo(x, y + h);
  a.closePath();
  const N = 11,
    len = 46 + d() * 24;
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1,
      deep = (1 - u * u) * (26 + d() * 9) + 16;
    a[i ? 'lineTo' : 'moveTo'](s ? x + w - deep : x + deep, m + u * len);
  }
  a.lineTo(s ? x + w + 4 : x - 4, m + len);
  a.lineTo(s ? x + w + 4 : x - 4, m - len);
  a.closePath();
  a.shadowColor = 'rgba(0,0,0,0.8)';
  a.shadowBlur = 5;
  a.fillStyle = base;
  a.fill('evenodd');
  a.shadowBlur = 0;
  a.clip('evenodd');
  // a motel's pattern: small, and meant to hide things
  for (let j = 0; j * 9 < h; j++)
    for (let i = 0; i * 9 < w; i++) {
      const cx = x + i * 9 + (j % 2 ? 4.5 : 0),
        cy = y + j * 9;
      a.fillStyle = 'rgba(196,170,120,0.34)';
      a.fillRect(cx - 1.3, cy - 0.4, 2.6, 0.8);
      a.fillRect(cx - 0.4, cy - 1.3, 0.8, 2.6);
      a.fillStyle = 'rgba(12,10,12,0.3)';
      a.fillRect(cx + 3.6, cy + 3.6, 1.8, 1.8);
    }
  yarn(a, x, y, w, h, d);
  for (let i = 0; i < 9; i++)
    at(x + w * (0.5 + (d() - 0.5) * 0.16), y + h * (0.96 - i * 0.075), 20 + d() * 9, 0.2, '150,136,112'); // the way in, worn
  for (let i = 0; i < 4; i++) at(x + d() * w, y + d() * h, 14 + d() * 22, 0.34, '18,13,10');
  a.restore();
}

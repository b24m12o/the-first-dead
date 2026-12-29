/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's on the floor of a house: a woven rug, lying a little askew where it was walked on last, its fringe at either
// end, trodden thin down the middle; and the motel rooms' carpet, wall to wall, worn from the door to the bed and
// come away from the boards where the wet got under it. (A rug was a rectangle drawn in outline on the boards.)
import { TAU } from '../core/util.js';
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
  // As they were knotted: a vine winding along the border with a flower in each bend; small flowers sown over the field; a
  // lobed medallion in the middle with a drop hung at either end, and a quarter of it in each corner. (Three big lozenges
  // one inside another, it was the back of a playing card)
  const flower = (cx, cy, r, petal, eye) => {
    a.fillStyle = petal;
    for (let k = 0; k < 5; k++) {
      const g = (k / 5) * TAU + cx;
      a.beginPath();
      a.arc(cx + Math.cos(g) * r * 0.62, cy + Math.sin(g) * r * 0.62, r * 0.46, 0, TAU);
      a.fill();
    }
    a.fillStyle = eye;
    a.beginPath();
    a.arc(cx, cy, r * 0.42, 0, TAU);
    a.fill();
  };
  const lobed = (cx, cy, rx, ry, n, col, t) => {
    a.beginPath();
    for (let k = 0; k <= 96; k++) {
      const g = (k / 96) * TAU,
        q = 0.86 + 0.14 * Math.abs(Math.sin((g * n) / 2));
      a[k ? 'lineTo' : 'moveTo'](cx + Math.cos(g) * rx * q, cy + Math.sin(g) * ry * q);
    }
    a.closePath();
    a[t ? 'strokeStyle' : 'fillStyle'] = col;
    a.lineWidth = t || 1;
    t ? a.stroke() : a.fill();
  };
  // (one side of the border, its vine and its flowers: along u, at v)
  const side = (L, put) => {
    const n = Math.max(2, Math.round((L - 14) / 11)),
      st = (L - 14) / n;
    a.strokeStyle = dark;
    a.lineWidth = 0.8;
    a.beginPath();
    for (let u = 0; u <= L - 14; u += 1)
      a[u ? 'lineTo' : 'moveTo'](...put(u + 7 - L / 2, Math.sin((u / st) * Math.PI) * 1.5));
    a.stroke();
    for (let i = 0; i < n; i++)
      flower(
        ...put(7 - L / 2 + st * (i + 0.5), (i % 2 ? 1 : -1) * -0.7),
        2,
        i % 2 ? cream : field,
        i % 2 ? dark : cream
      );
  };
  for (const s of [-1, 1]) {
    side(w, (u, v) => [u, s * (H - 6.4) + v]);
    side(h, (u, v) => [s * (W - 6.4) + v, u]);
  }
  const iw = W - 10.5,
    ih = H - 10.5; // (the field, half its size)
  a.save();
  a.beginPath();
  a.rect(-iw, -ih, iw * 2, ih * 2);
  a.clip();
  for (let j = -Math.ceil(ih / 7); j <= ih / 7; j++)
    for (let i = -Math.ceil(iw / 9); i <= iw / 9; i++)
      flower((i + (j & 1) / 2) * 9, j * 7, 1.5, (i + j) & 1 ? mid : cream, dark);
  const mr = Math.min(iw * 0.6, ih * 1.15),
    mh = ih * 0.74;
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    lobed(i * iw, j * ih, mr * 0.62, mh * 0.7, 12, dark);
    lobed(i * iw, j * ih, mr * 0.56, mh * 0.63, 12, cream, 0.8);
    lobed(i * iw, j * ih, mr * 0.36, mh * 0.4, 8, mid);
  } // prettier-ignore
  for (const s of [-1, 1]) {
    lobed(s * mr * 1.16, 0, mr * 0.2, mh * 0.2, 6, dark);
    lobed(s * mr * 1.16, 0, mr * 0.12, mh * 0.12, 6, cream);
  }
  lobed(0, 0, mr, mh, 16, dark);
  lobed(0, 0, mr * 0.93, mh * 0.92, 16, cream, 0.9);
  lobed(0, 0, mr * 0.78, mh * 0.77, 16, mid);
  for (let k = 0; k < 10; k++)
    flower(Math.cos((k / 10) * TAU) * mr * 0.56, Math.sin((k / 10) * TAU) * mh * 0.55, 1.9, cream, field);
  lobed(0, 0, mr * 0.38, mh * 0.38, 8, field);
  lobed(0, 0, mr * 0.33, mh * 0.33, 8, cream, 0.7);
  flower(0, 0, Math.min(mr, mh) * 0.2, cream, dark);
  a.restore();
  // the sun's had one side of it, and something was spilled on it once
  {
    const g = a.createLinearGradient(-W, 0, W, 0),
      s = d() < 0.5;
    g.addColorStop(s ? 0 : 1, 'rgba(190,176,146,0.26)');
    g.addColorStop(s ? 0.6 : 0.4, 'rgba(190,176,146,0)');
    a.fillStyle = g;
    a.fillRect(-W, -H, w, h);
    const sx = (d() - 0.5) * w * 0.7,
      sy = (d() - 0.5) * h * 0.6,
      sr = 7 + d() * 7,
      q = a.createRadialGradient(sx, sy, 0, sx, sy, sr);
    q.addColorStop(0, 'rgba(24,17,12,0.34)');
    q.addColorStop(0.82, 'rgba(24,17,12,0.42)');
    q.addColorStop(1, 'rgba(24,17,12,0)');
    a.fillStyle = q;
    a.save();
    a.beginPath();
    a.rect(-W, -H, w, h);
    a.clip();
    a.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    a.restore();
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

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The town as the people who left it left it. What they sprayed on the street on their way out, a few words to whoever
// came after, different in every place; and at St. Mary's, what the children dropped on the school's front walk when
// the buses came for them (the buses got out: the radio says so). Painted into the ground when a place is built.
import { TAU, pick, rand, randi } from '../core/util.js';

export const MARKS = {
  main: ['WE WENT NORTH', 'TURN BACK', 'BUSES TO ST MARYS', 'SOS'],
  clinic: ['EVAC POINT', 'ALL KIDS ON BUS 3', 'WAIT HERE', 'PICK UP HERE 6AM'],
  gas: ['NO GAS', 'RT 9 CLOSED', 'ARMY WENT NORTH', 'DONT STOP'],
  motel: ['3 ALIVE ROOM 12', 'HONK IF ALIVE', 'NOT THIS WAY'],
  quarry: ['CONVOY LEFT', 'WAIT FOR US', 'NOT IN THE PIT'],
  bridge: ['BRIDGE HOLDS', 'THEY SWIM', 'CROSS BY DAY'],
  hill: ['DONT GO UP', 'THEY RISE AT NIGHT', 'PRAY'],
  hospital: ['FULL GO EAST', 'HELIPAD THIS WAY', 'GOD HELP US'],
};
// and at the checkpoint on the road out, where it goes: the convoy's own hand, in white, big enough to read from a cab
export const ROAD_TO = {
  main: 'ST MARYS',
  clinic: 'RT 9 GAS',
  gas: 'MOTEL',
  motel: 'QUARRY',
  quarry: 'MILL RIVER',
  bridge: 'HOLLOW HILL',
  hill: 'HOSPITAL',
};
const WORN = '#b3ac9b'; // (its white, driven over since)
const INK = ['#b23a2c', '#ded6c2', '#1c1c1e', '#cf7a2a']; // red, white, black and orange cans
// How a hand with a can writes a letter: its strokes, on a grid 4 wide and 6 high (a run of more than four points is a
// curve through them). In a printer's heavy capitals, one laid on the other, it was a sticker on the road
// prettier-ignore
const HAND = {
  A: [[0, 6, 2.1, 0, 4, 6], [0.8, 3.9, 3.4, 3.8]],
  B: [[0.3, 6, 0.3, 0], [0.3, 0.1, 2.4, 0, 3.3, 1.2, 2.6, 2.6, 0.5, 2.9], [0.5, 2.9, 3, 3, 3.9, 4.4, 2.8, 5.9, 0.3, 6]],
  C: [[3.9, 1, 2.6, 0, 0.8, 0.8, 0.1, 3, 0.8, 5.3, 2.5, 6.1, 4, 5.1]],
  D: [[0.4, 6, 0.4, 0], [0.2, 0, 2.6, 0.2, 4, 2.6, 3.2, 5.2, 0.4, 6]],
  E: [[3.7, 0.1, 0.3, 0, 0.2, 6, 3.9, 5.9], [0.3, 3, 3, 2.9]],
  F: [[3.8, 0, 0.3, 0.1, 0.2, 6.2], [0.3, 3, 3, 2.9]],
  G: [[3.9, 1, 2.6, 0, 0.8, 0.8, 0.1, 3, 0.8, 5.3, 2.4, 6.1, 3.9, 5.2, 4, 3.5], [4.2, 3.4, 2.4, 3.4]],
  H: [[0.2, 0, 0.3, 6], [3.8, 0, 3.8, 6.1], [0.2, 3.1, 3.8, 2.9]],
  I: [[1, 0, 1.1, 6]],
  J: [[3.4, 0, 3.5, 2.5, 3.3, 5, 2, 6.1, 0.6, 5.6, 0.2, 4.4]],
  K: [[0.3, 0, 0.3, 6.1], [3.8, 0, 0.4, 3.5], [1.4, 2.7, 4, 6.1]],
  L: [[0.3, 0, 0.3, 6, 3.8, 5.9]],
  M: [[0, 6.1, 0.4, 0, 2.2, 3.8], [2.2, 3.8, 4.1, 0, 4.5, 6.1]],
  N: [[0.2, 6.1, 0.3, 0, 3.7, 6], [3.7, 6, 3.8, -0.1]],
  O: [[2.2, 0, 0.6, 0.9, 0, 3.1, 0.7, 5.3, 2.2, 6, 3.7, 5.1, 4.1, 2.9, 3.4, 0.7, 1.9, 0]],
  P: [[0.3, 6.2, 0.3, 0], [0.1, 0.1, 2.6, 0, 3.8, 1.5, 2.8, 3.2, 0.3, 3.4]],
  Q: [[2.2, 0, 0.6, 0.9, 0, 3.1, 0.7, 5.3, 2.2, 6, 3.7, 5.1, 4.1, 2.9, 3.4, 0.7, 1.9, 0], [2.5, 4.4, 4.2, 6.5]],
  R: [[0.3, 6.1, 0.3, 0], [0.1, 0.1, 2.6, 0, 3.7, 1.5, 2.7, 3, 0.4, 3.2], [1.6, 3.2, 4, 6.1]],
  S: [[3.7, 0.9, 2.3, -0.1, 0.6, 0.7, 0.6, 2.2, 2.2, 3, 3.7, 4, 3.5, 5.5, 1.9, 6.1, 0.1, 5.2]],
  T: [[-0.1, 0.1, 4.1, 0], [2, 0, 2.1, 6.2]],
  U: [[0.2, 0, 0.2, 2.6, 0.5, 5.1, 2, 6.1, 3.5, 5.1, 3.8, 2.6, 3.8, 0]],
  V: [[0, 0, 2, 6.1, 4, 0]],
  W: [[0, 0, 1.2, 6.1, 2.4, 2], [2.4, 2, 3.6, 6.1, 4.9, 0]],
  X: [[0.1, 0, 3.9, 6.1], [3.9, 0, 0, 6.1]],
  Y: [[0, 0, 2, 3.1, 4, 0], [2, 3.1, 1.9, 6.2]],
  Z: [[0.1, 0.1, 3.8, 0, 0.1, 6, 4, 5.9]],
  0: [[2, 0, 0.6, 1, 0.2, 3.1, 0.7, 5.3, 2, 6, 3.4, 5.1, 3.8, 2.9, 3.2, 0.7, 1.8, 0]],
  1: [[0.4, 1.3, 1.7, 0, 1.7, 6.1]],
  2: [[0.3, 1.3, 1.4, 0, 3.2, 0.4, 3.4, 2.1, 1.8, 4.2, 0.1, 6], [0.1, 6, 4, 5.9]],
  3: [[0.3, 0.6, 2, -0.1, 3.5, 1, 2.9, 2.5, 1.4, 2.9], [1.4, 2.9, 3.3, 3.2, 3.9, 4.7, 2.5, 6.1, 0.1, 5.4]],
  4: [[2.9, 6.1, 2.9, 0, 0, 4, 4.1, 3.9]],
  5: [[3.6, 0, 0.6, 0.1, 0.4, 2.7], [0.4, 2.7, 2.4, 2.3, 3.8, 3.6, 3.3, 5.4, 1.7, 6.1, 0.1, 5.4]],
  6: [[3.2, 0, 1.2, 1.4, 0.2, 3.8, 0.9, 5.7, 2.6, 6, 3.7, 4.6, 2.8, 3.1, 1.2, 3.2, 0.4, 4.2]],
  7: [[0.1, 0.1, 3.9, 0, 1.4, 6.1]],
  8: [[2, 2.9, 0.5, 1.9, 0.9, 0.3, 2.2, -0.1, 3.4, 0.9, 2.9, 2.3, 1, 3.5, 0.2, 4.9, 1.4, 6.1, 3.2, 5.8, 3.7, 4.4, 2, 2.9]],
  '>': [[0, 3.1, 7, 2.8, 14, 3], [10.2, -0.3, 14, 3, 10, 6.3]], // (an arrow)
  9: [[3.5, 1.9, 2.3, 3.2, 0.6, 2.7, 0.4, 0.9, 1.9, -0.1, 3.4, 0.7, 3.5, 2.4, 3, 6.1]],
};
const wideOf = ch =>
  ch === '>' ? 14 : ch === ' ' ? 2.6 : ch === 'I' || ch === '1' ? 2 : ch === 'M' || ch === 'W' ? 4.8 : 4;
// one message, sprayed by hand: the line soft at its edges, a fatter spot where the can started, thin where the hand ran
// quick, a haze of overspray and specks round it
export function spray(a, sc, x, y, txt, rot, col, size) {
  const u = size * 0.135,
    gap = u * 1.45,
    w = [...txt].reduce((n, ch) => n + wideOf(ch) * u + gap, -gap);
  a.save();
  a.translate(x, y);
  a.rotate(rot);
  a.fillStyle = a.strokeStyle = a.shadowColor = col;
  a.lineCap = a.lineJoin = 'round';
  let x0 = -w / 2,
    rise = 0;
  for (const ch of txt) {
    rise = rise * 0.6 + rand(-0.5, 0.5) * u; // (the line of it wanders: written walking backwards)
    const k = rand(0.92, 1.1),
      r = rand(-0.06, 0.06),
      q = p => [p[0] + rand(-0.13, 0.13), p[1] + rand(-0.13, 0.13)];
    a.save();
    a.translate(x0, rise);
    a.rotate(r);
    a.scale(u * k, u * k);
    a.translate(0, -3);
    for (const st of HAND[ch] || []) {
      const P = [];
      for (let i = 0; i < st.length; i += 2) P.push(q([st[i], st[i + 1]]));
      const path = () => {
        a.beginPath();
        a.moveTo(...P[0]);
        if (P.length < 5) for (const p of P.slice(1)) a.lineTo(...p);
        else {
          for (let i = 1; i < P.length - 2; i++)
            a.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
          a.quadraticCurveTo(...P[P.length - 2], ...P[P.length - 1]);
        }
        a.stroke();
      };
      a.shadowBlur = size * 0.2 * sc;
      a.globalAlpha = 0.2;
      a.lineWidth = 1.35;
      path();
      a.shadowBlur = size * 0.05 * sc;
      a.globalAlpha = rand(0.62, 0.78);
      a.lineWidth = rand(0.88, 1.1);
      path();
      a.shadowBlur = 0;
      a.globalAlpha = 0.45;
      a.beginPath();
      a.arc(...P[0], rand(0.55, 0.75), 0, TAU);
      a.fill();
    }
    a.restore();
    x0 += wideOf(ch) * u + gap * rand(0.8, 1.2);
  }
  for (let i = 0; i < w * 0.7; i++) {
    a.globalAlpha = rand(0.12, 0.38);
    a.fillRect(rand(-w / 2 - 8, w / 2 + 8), rand(-size * 0.75, size * 0.75), rand(0.6, 1.7), rand(0.6, 1.7));
  }
  a.restore();
}
// the messages for place id, each on open street or pavement, apart from each other: where they went, for the tests
export function paintMarks(a, { id, sc, ROAD, at, MW, MH, TILE, isWall, avoid }) {
  const words = MARKS[id],
    placed = [];
  if (!words) return placed;
  const open = (tx, ty, w, h) => {
    for (let y = ty; y < ty + h; y++)
      for (let x = tx; x < tx + w; x++) if (!ROAD[at(x, y)] || isWall(x, y)) return false;
    return true;
  };
  for (const txt of words) {
    const size = rand(22, 30),
      wT = Math.ceil((txt.length * size * 0.74) / TILE) + 1,
      hT = 2;
    for (let t = 0; t < 600; t++) {
      const tx = randi(3, MW - 4 - wT),
        ty = randi(3, MH - 3 - hT);
      if (!open(tx, ty, wT, hT)) continue;
      const x = (tx + wT / 2) * TILE,
        y = (ty + hT / 2) * TILE;
      if (placed.some(p => Math.hypot(p.x - x, p.y - y) < 300) || (avoid && avoid(x, y))) continue;
      spray(a, sc, x, y, txt, rand(-0.16, 0.16), pick(INK), size);
      placed.push({ x, y, txt });
      break;
    }
  }
  if (id === 'main') {
    // at the diner's door, by whoever chained it (game/moments.js)
    const [x, y] = [19 * TILE, 28.45 * TILE];
    spray(a, sc, x, y, 'DONT OPEN', rand(-0.04, 0.04), INK[0], 25);
    placed.push({ x, y, txt: 'DONT OPEN' });
  }
  return placed;
}
// where the road goes, in the lane that runs to the checkpoint (x: its line, y: the road's middle): the name over the
// centre line, the arrow under it
export function paintRoadTo(a, { id, sc, x, y }) {
  const txt = ROAD_TO[id];
  if (!txt) return null;
  const size = 32,
    w = [...txt].reduce((n, ch) => n + (wideOf(ch) + 1.45) * size * 0.135, 0);
  spray(a, sc, x - 60 - w / 2, y - 30, txt, rand(-0.02, 0.02), WORN, size);
  spray(a, sc, x - 60 - 46, y + 29, '>', rand(-0.03, 0.03), WORN, 42);
  return { x: x - 60 - w / 2, y: y - 30, w, txt };
}
// what was dropped on a school's front walk, from (x0, y0) to (x1, y1) in px: loose pages, painted on it; and backpacks,
// a shoe, a lunchbox, a book, which are things that lie on it and are kicked about (tools/mesh/school.mjs; map.js sets
// them out). Gives where each is, and what
const CLOTHS = [
    [0.7, 0.2, 0.19],
    [0.17, 0.33, 0.59],
    [0.87, 0.67, 0.16],
    [0.24, 0.51, 0.31],
    [0.51, 0.24, 0.55],
    [0.82, 0.36, 0.5],
  ],
  COLS = {
    satch0: CLOTHS,
    satch1: CLOTHS,
    kshoe: [
      [0.85, 0.4, 0.38],
      [0.45, 0.6, 0.85],
      [0.95, 0.93, 0.88],
    ],
    lunchbox: [
      [0.72, 0.23, 0.21],
      [0.23, 0.48, 0.35],
      [0.29, 0.35, 0.69],
    ],
    sbook: [
      [0.95, 0.72, 0.6],
      [0.7, 0.85, 0.95],
      [0.9, 0.9, 0.7],
    ],
  };
export function paintSchool(a, x0, y0, x1, y1) {
  const out = [];
  for (let i = 0; i < 20; i++) {
    const x = rand(x0, x1),
      y = rand(y0, y1),
      r = rand(0, TAU),
      k = pick(['satch0', 'satch0', 'satch1', 'page', 'page', 'page', 'kshoe', 'lunchbox', 'sbook']);
    if (k !== 'page') {
      if (out.some(o => o.col && Math.hypot(o.x - x, o.y - y) < 26)) continue;
      const wear = rand(0.62, 0.88);
      out.push({ x, y, k, a: r, col: pick(COLS[k]).map(v => v * wear) });
      continue;
    }
    a.save();
    a.translate(x, y);
    a.rotate(r);
    a.fillStyle = `rgba(226,222,208,${rand(0.55, 0.8)})`;
    a.fillRect(-4.5, -6, 9, 12);
    a.strokeStyle = 'rgba(90,110,150,0.35)';
    a.lineWidth = 0.5;
    for (let l = -3.5; l < 5; l += 1.8) {
      a.beginPath();
      a.moveTo(-3.5, l);
      a.lineTo(3.5, l);
      a.stroke();
    }
    if (Math.random() < 0.5) {
      a.strokeStyle = `rgba(${pick(['200,60,50', '60,120,200', '230,170,40'])},0.6)`;
      a.lineWidth = 0.9;
      a.beginPath();
      a.arc(rand(-1, 1), rand(-2, 2), rand(1.5, 2.6), 0, TAU);
      a.stroke(); // a drawing on it
    }
    a.restore();
    out.push({ x, y, k });
  }
  return out;
}

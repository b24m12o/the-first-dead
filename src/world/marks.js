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
const INK = ['#b23a2c', '#ded6c2', '#1c1c1e', '#cf7a2a']; // red, white, black and orange cans
// one message, sprayed by hand: a soft edge of overspray, a second pass that doesn't quite line up, specks round it
export function spray(a, sc, x, y, txt, rot, col, size) {
  a.save();
  a.translate(x, y);
  a.rotate(rot);
  a.font = `900 ${size}px Kanit, Impact, sans-serif`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  a.fillStyle = col;
  a.shadowColor = col;
  // (a gap between words is wider than the font's own: the letters wander, and it read as one word)
  const gap = size * 0.2,
    w = a.measureText(txt).width + gap * (txt.split(' ').length - 1);
  let x0 = -w / 2;
  for (const ch of txt) {
    const cw = a.measureText(ch).width,
      dy = rand(-1.6, 1.6),
      r = rand(-0.07, 0.07),
      k = rand(0.9, 1.08); // each letter by hand: a little off its line, its own tilt and size
    a.save();
    a.translate(x0 + cw / 2, dy);
    a.rotate(r);
    a.scale(k, k);
    a.shadowBlur = size * 0.16 * sc;
    a.globalAlpha = rand(0.36, 0.48);
    a.fillText(ch, 0, 0);
    a.shadowBlur = 0;
    a.globalAlpha = 0.24;
    a.fillText(ch, rand(-1.2, 1.2), rand(-1.2, 1.2));
    a.restore();
    x0 += cw * rand(0.98, 1.06) + (ch === ' ' ? gap : 0);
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
      wT = Math.ceil((txt.length * size * 0.66) / TILE) + 1,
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

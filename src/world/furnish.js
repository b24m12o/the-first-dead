/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's inside the places you can walk into: the shops' shelves and counters, the laundromat's machines, a bed in each
// of the motel's rooms, the school's tables, the chapel's pews. (The two hospitals' wards are layouts.js's own.) Waist
// high to the game, as the beds are: nobody walks through it, but shots and sight go over it. Set out by hand so that
// every doorway, the way between and every open square stay reachable, and clear of the diner's front windows, where the
// ones shut in there stand (game/moments.js). The models: tools/mesh/rooms.mjs; drawn by render/decor.js.
import { TILE } from './map.js';

export const ROOM = { props: [], loose: [] };
const NORTH = Math.PI, // (a front faces south as it's modelled)
  WEST = Math.PI / 2,
  BACK = -12; // set back against the wall behind it, px
// [model, x, y, which way it's turned, squares long, px back from the middle of its square]
// (v: 0 groceries, 1 tools; every other one with different things left on it)
const shelves = (v, y, ...xs) => xs.map((x, i) => ['shelf' + (v + (i % 2) * 2), x, y, 0, 1, BACK]);
const till = (x, y, a = 0) => ['till', x, y, a, 2];
const files = (y, ...xs) => xs.map(x => ['files', x, y, 0, 1, BACK]);
const tables = (...at) => at.map(([x, y]) => ['table', x, y, 0, 1]);
const SETS = {
  main: [
    // the pharmacy
    ...shelves(0, 23, 4, 5, 6, 7, 8),
    till(4, 25),
    // the diner
    till(18, 23),
    ...tables([16, 24], [21, 22], [21, 24]),
    // the laundromat
    ...[23, 24, 25, 26].map(x => ['washer', x, 23, 0, 1, -8]),
    ['table', 26, 25, 0, 1],
    // the hardware store
    ...shelves(1, 22, 34, 35, 36, 37, 38),
    ...shelves(1, 24, 34, 35),
    till(37, 24),
    // the barber's
    till(41, 23),
    ['wseats', 43, 25, WEST, 1, -8],
    // the bank
    till(51, 23),
    till(54, 23),
  ],
  clinic: [
    ...files(9, 23, 24, 31, 32),
    ['wdesk', 24, 11, 0, 2],
    ['wdesk', 30, 11, 0, 2],
    // the classrooms, and the benches down the side of the gym
    ...tables([23, 38], [26, 38], [23, 40], [26, 40]),
    ...tables([29, 38], [33, 38], [29, 40], [33, 40]),
    ...tables([35, 37], [38, 37], [35, 40], [38, 40]),
    ['pew', 50, 38, WEST, 2],
    ['pew', 50, 41, WEST, 2],
  ],
  gas: [
    ...shelves(0, 17, 28, 29, 30, 31, 32, 33),
    till(29, 19),
    // the workshop: the car he never finished (layouts.js), its engine out
    ...shelves(1, 39, 42, 43),
    ['chest', 44, 39, 0, 1, BACK],
    ['wbench', 47, 39, 0, 2, BACK],
    ['hoist', 43, 41, 0, 1],
  ],
  motel: [
    ...Array.from({ length: 8 }, (_, i) => ['mbed', (i % 2 ? 11 : 9) + i * 4, 10, WEST, 1]), // (its head to the back wall)
    ...Array.from({ length: 8 }, (_, i) => ['dresser', (i % 2 ? 9 : 11) + i * 4, 10, 0, 1, BACK]),
    till(43, 12),
    ['vend', 41, 10, 0, 1, BACK],
    ['wseats', 45, 14, WEST, 1, -8],
    // the fire station's tools, down its east wall
    ['chest', 41, 39, WEST, 1, BACK],
    ['shelf1', 41, 41, WEST, 1, BACK],
    ['shelf3', 41, 42, WEST, 1, BACK],
  ],
  quarry: [
    ...files(11, 11, 12),
    ...shelves(1, 11, 14, 15, 16),
    ['table', 11, 13, 0, 1],
    // the equipment shed
    ...shelves(1, 11, 35, 36, 37, 43, 44),
    ['wbench', 39, 11, 0, 2, BACK],
    ['chest', 41, 11, 0, 1, BACK],
    ['hoist', 43, 14, 0, 1],
  ],
  bridge: [...shelves(0, 19, 43, 44, 45, 46), till(45, 21)],
  hill: [38, 40].flatMap(y => [
    ['pew', 39, y, NORTH, 2],
    ['pew', 43, y, NORTH, 2],
  ]),
  // the annex: where County ate
  hospital: [['vend', 44, 38, 0, 1, BACK], till(42, 39), ...tables([36, 40], [36, 42], [39, 42], [42, 42], [44, 42])],
};
// the loose ones, that anybody can knock about (world/chairs.js): [c a chair, b a blue one, s a stool, x, y in squares,
// which way it's turned, 1 if it's over already]
const E = -WEST,
  N = NORTH;
const LOOSE = {
  main: [
    ...[['s', 5.1, 24.45], ['b', 8.5, 25.6, WEST]], // prettier-ignore
    ...[['s', 18.25, 24.3], ['s', 18.95, 24.36], ['s', 19.7, 24.26], ['c', 17.4, 22.6, 0.7, 1]], // prettier-ignore
    ...[['c', 24.6, 25.4, E], ['c', 23.6, 26.4, N - 0.2], ['c', 24.4, 24.7, 1.1, 1], ['s', 37.9, 23.45]], // prettier-ignore
    ...[['c', 41.5, 24.7, N], ['c', 40.7, 24.5, 2.4, 1]], // prettier-ignore
    ...[['s', 52, 22.45], ['s', 55, 22.5], ['b', 51.4, 25.7, E + 0.2], ['b', 55.5, 25.3, WEST], ['b', 53.4, 25.9, 0.5, 1]], // prettier-ignore
  ],
  clinic: [
    ...[['b', 25, 10.35], ['b', 31, 10.4, 0.3], ['b', 23.5, 13.4, E], ['b', 23.5, 14.2, E + 0.15], ['b', 32.4, 13.7, WEST], ['b', 28.6, 13.4, 1.9, 1]], // prettier-ignore
    ...[['c', 25.4, 37.45, 0.1], ['c', 27.5, 39.4, WEST - 0.3], ['c', 25.3, 41.3, 0.8, 1]], // prettier-ignore
    ...[['c', 31.4, 38.4, WEST], ['c', 31.6, 40.2, 0.2], ['c', 30.8, 41.2, 2.6, 1]], // prettier-ignore
    ...[['c', 37.4, 39.2, N], ['c', 39.4, 41.5, WEST + 0.4], ['c', 36.4, 38.6, 1.4, 1]], // prettier-ignore
  ],
  gas: [['s', 30, 18.45], ['s', 45.5, 41.3], ['s', 43.2, 42.4]], // prettier-ignore
  motel: [
    ...Array.from({ length: 8 }, (_, i) => ['c', i * 4 + (i % 2 ? 9.6 : 11.4), 11.7 + ((i * 5) % 4) * 0.4, (i % 2 ? E : WEST) + ((i * 7) % 5) * 0.15, i % 3 === 1 ? 1 : 0]), // prettier-ignore
    ...[['s', 44, 11.45], ['c', 41.7, 14.4, 0.4, 1]], // prettier-ignore
  ],
  quarry: [['c', 13, 15.2, 1.2, 1], ['c', 12.7, 13.4, WEST], ['c', 36.2, 13.6, 0.4], ['s', 41.5, 14.4]], // prettier-ignore
  bridge: [['s', 46, 20.5], ['c', 43, 21.6, 2, 1]], // prettier-ignore
  hospital: [
    ...[['s', 43, 38.45], ['b', 37.75, 40.5, WEST], ['b', 37.8, 42.4, WEST + 0.3], ['b', 40.7, 41.6, 0.2]], // prettier-ignore
    ...[['b', 41.4, 43.4, N], ['b', 43.6, 41.4, 0.1], ['b', 38.7, 40.5, 0.9, 1], ['b', 39.7, 39.6, 2.8, 1]], // prettier-ignore
  ],
};
export function furnish(k, id) {
  ROOM.props = [];
  ROOM.loose = [];
  for (const [kind, x, y, a, n, back = 0] of SETS[id] || []) {
    const side = a === WEST,
      sq = Array.from({ length: n }, (_, i) => (side ? [x, y + i] : [x + i, y]));
    if (sq.some(([tx, ty]) => !k.free(tx, ty))) continue; // (a wall that fell, or something of tonight's is there)
    if (side && back === BACK && sq.some(([tx, ty]) => k.free(tx + 1, ty))) continue; // (no wall left behind it: that's a way in)
    for (const [tx, ty] of sq) k.set(tx, ty, 11);
    ROOM.props.push({
      kind,
      x: (x + (side ? 0.5 : n / 2)) * TILE - Math.sin(a) * back,
      y: (y + (side ? n / 2 : 0.5)) * TILE + Math.cos(a) * back,
      a,
    });
  }
  for (const [kind, x, y, a = 0, over = 0] of LOOSE[id] || [])
    if (k.free(Math.floor(x), Math.floor(y)))
      ROOM.loose.push({
        n: { c: 'st_chair0', b: 'st_chair1', s: 'st_stool' }[kind],
        x: x * TILE,
        y: y * TILE,
        a,
        over,
      });
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The loose chairs (src/world/chairs.js): there at every place with rooms, on the floor and out of the walls, and at rest
// until something touches one; run into, one moves off and neither holds you up nor leaves the room; a blast knocks them
// over; and they come to rest again, in one piece.
import { openGame, check } from './lib/harness.mjs';

export const name =
  'Loose chairs: skid when you run into them, never hold you up, go over in a blast, take the legs from under one you kick them at, and come to rest';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; const out = { n: {}, bad: [] };
    const len = c => Math.hypot(...[0, 1, 2].map(i => c.P[0][i] - c.P[8][i]));
    for (const s of STOPS) {
      if (out.n[s.id] !== undefined) continue;
      Object.assign(GS.RUN, { journey: true, layout: s.id, district: s.map, stop: STOPS.indexOf(s) }); newRun();
      out.n[s.id] = GS.chairs.length;
      for (const c of GS.chairs) {
        const low = Math.min(...c.P.map(p => p[2]));
        if (!c.still || low < 0 || low > 1.5 || solidPt(c.x, c.y)) out.bad.push([s.id, c.x | 0, c.y | 0, low]);
      }
    }
    Object.assign(GS.RUN, { journey: true, layout: 'main', district: 'town', stop: 0 }); newRun(); GS.state = 'play';
    const P = GS.P, h = houses.find(o => o.shop === 'bank'), go = n => { for (let i = 0; i < n; i++) { GS.nightDone = true; GS.queue = []; GS.interT = 999; GS.enemies.length = 0; P.hp = 100; if (GS.state !== 'play') GS.state = 'play'; update(1 / 60); tickWorld(1 / 60); } };
    const x = (h.x + 4) * TILE, y = (h.y + 4.4) * TILE;
    const run = with1 => { setChairs(with1 ? [{ n: 'st_chair0', x, y, a: 1 }] : []); P.x = x - 60; P.y = y; P.vx = P.vy = 0; keys.clear(); keys.add('d'); go(55); keys.clear(); return P.x; };
    const free = run(false), past = run(true), c = GS.chairs[0], L = len(c);
    out.ran = [free - x, past - x]; out.moved = Math.hypot(c.x - x, c.y - y); go(120); out.rest = c.still; 
    setChairs([0, 1, 2, 3].map(i => ({ n: i % 2 ? 'st_stool' : 'st_chair1', x: x + (i % 2) * 40, y: y + (i >> 1) * 30 - 15, a: i })));
    const L0 = GS.chairs.map(len); P.x = (h.x + 1.5) * TILE; P.y = (h.y + 5.5) * TILE; explode(x + 18, y, 110, 40, false); go(20); out.flew = GS.chairs.filter(c => !c.still).length; go(300);
    out.over = GS.chairs.filter(c => Math.max(...c.P.map(p => p[2])) < 21 || c.n === 'st_stool').length; out.still = GS.chairs.every(c => c.still);
    out.whole = Math.max(...GS.chairs.map((c, i) => Math.abs(len(c) - L0[i]))); out.in = GS.chairs.every(c => c.x > h.x * TILE && c.x < (h.x + h.w) * TILE && c.y > h.y * TILE && c.y < (h.y + h.h) * TILE);
    // kicked at one of them, it takes its legs; at one behind you, it stays where it is
    setChairs([{ n: 'st_chair1', x: x - 30, y, a: 0 }, { n: 'st_chair0', x: x - 85, y, a: 0 }]); P.x = x - 55; P.y = y; P.vx = P.vy = 0; P.aimA = 0;
    GS.enemies.length = 0; const e = makeEnemy('skitter', x + 45, y); e.emerge = 1; e.hp = 500; e.sp = 0;
    P.kickA = 0; P.kickPend = 1; landShove(); P.kickPend = 0; let felled = false; for (let i = 0; i < 60; i++) { GS.nightDone = true; GS.queue = []; GS.interT = 999; P.hp = 100; GS.state = 'play'; update(1 / 60); tickWorld(1 / 60); felled = felled || e.down > 0; }
    out.felled = felled; out.back = Math.abs(GS.chairs[1].x - (x - 85)); out.hurt = 500 - e.hp;
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(
    ['main', 'clinic', 'gas', 'motel', 'quarry', 'bridge', 'hospital'].every(k => o.n[k] >= 2),
    'a place without its chairs: ' + s
  );
  check(!o.bad.length, 'not standing right: ' + JSON.stringify(o.bad));
  check(o.moved > 8, 'run into, it did not move: ' + s);
  check(Math.abs(o.ran[0] - o.ran[1]) < 2, 'it held you up: ' + s);
  check(o.rest && o.still, 'they never come to rest: ' + s);
  check(o.flew === 4 && o.whole < 1 && o.in, 'blown up: ' + s);
  check(o.felled && o.hurt > 0 && o.hurt < 40 && o.back < 3, 'kicked at one of the dead: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${Object.values(o.n).join(' ')} chairs, moved ${o.moved.toFixed(0)}`;
}

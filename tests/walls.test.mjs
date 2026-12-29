/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's drawn as solid is solid. The quarry's rock face stands all the way round the pit however the place comes out: the
// garage used to be set down against its west side half the time, its plot cleared of rubble and eleven tiles of the wall
// with it, the rock still drawn there. You and the dead walk and roll at it, from both sides, and stay on your own; the
// truck doesn't take it for rubble either. No tree stands where the map has none, at any place. And the counters in the
// bait shop stop you: they were taken for the river's water, which only its banks hold you out of.
import { openGame, check } from './lib/harness.mjs';

export const name = "walls: the quarry's rock, every tree and the bait shop's counters stop you";
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god(); bakeMap = () => {};
    const lay = id => { const q = STOPS.findIndex(s => s.id === id); Object.assign(GS.RUN, { journey: true, hm: false, layout: id, district: STOPS[q].map, stop: q }); generateMap(); };
    const out = { gaps: 0, shut: 0, trees: {}, through: [], tried: 0, counter: [], stale: 0, near: 1e9 };
    // one body going (dx, dy) from (x, y) for a second: where it ends up. The longest step the game ever takes (main.js)
    const push = (x, y, dx, dy, v, r) => { const o = { x, y, vx: 0, vy: 0, kx: 0, ky: 0, r }; for (let i = 0; i < 60; i++) { o.vx = dx * v; o.vy = dy * v; o.x += o.vx / 60; o.y += o.vy / 60; collide(o); } return o; };
    for (let n = 0; n < 40; n++) {
      lay('quarry'); if (!GARAGE) out.shut++;
      for (let x = 8; x <= 52; x++) if ((x < 28 || x > 32) && !grid[36 * MW + x]) out.gaps++;
      for (let y = 37; y <= 56; y++) for (const x of [8, 52]) if (!grid[y * MW + x]) out.gaps++;
      if (n > 3) continue;
      for (const [v, r] of [[S.speed, GS.P.r], [DASH.sp, GS.P.r], [225 * GK, 14 * GK]])
        for (let y = 37.3; y < 56.5; y += 0.35) for (const X of [8, 52]) for (const d of [-1, 1]) { const x = (X + 0.5 - d) * TILE; if (solidPt(x, y * TILE)) continue; out.tried++; const e = push(x, y * TILE, d, 0, v, r); if (y < 56) out.near = Math.min(out.near, Math.abs(e.x - (X + 0.5) * TILE) - 20 - r); if ((e.x - (X + 0.5) * TILE) * d > 0 && e.y > 36.5 * TILE && e.y < 57 * TILE) out.through.push([X, +y.toFixed(1), d]); }
    }
    for (const s of STOPS) { let bad = 0; for (let n = 0; n < 8; n++) { lay(s.id); if (s.id !== 'quarry' && s.id !== 'bridge' && PIT.tiles.size) out.stale++;
      for (const t of trees) if (t.tx > 1 && t.ty > 1 && t.tx < MW - 2 && t.ty < MH - 2 && !grid[t.ty * MW + t.tx]) bad++; } out.trees[s.id] = bad; }
    lay('bridge'); { const h = houses.find(q => q.x === 41 && q.y === 18), at = []; for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) if (ttype[y * MW + x] === 11) at.push([x, y]);
      for (const [x, y] of at) { const c = { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, vx: 0, vy: 0, r: GS.P.r }; collide(c); out.counter.push(grid[Math.floor(c.y / TILE) * MW + Math.floor(c.x / TILE)] === 0); }
      const [l] = riverAt(10.5), w = { x: l * TILE + 30, y: 10.5 * TILE, vx: 0, vy: 0, r: GS.P.r }; collide(w); out.bank = Math.round(l * TILE - w.x); }
    return out; })()`);
  await pg.close();
  const s = JSON.stringify(o);
  check(o.gaps === 0, `no gap in the pit's wall in 40 quarries: ${s}`);
  check(o.shut === 0, `the garage still finds its place in all of them: ${s}`);
  check(o.tried > 500 && !o.through.length, `nobody gets through the pit's sides: ${s}`);
  check(o.near > -0.5, `you stop at the face of it, not half into it between two round posts: ${s}`);
  check(
    Object.values(o.trees).every(n => n === 0),
    `every tree that's drawn stands on the map: ${s}`
  );
  check(o.stale === 0, `the quarry's rock is forgotten at the next place: ${s}`);
  check(o.counter.length >= 3 && o.counter.every(Boolean), `the bait shop's counters are solid: ${s}`);
  check(o.bank >= 0 && o.bank < 12, `and the river still holds you at its bank: ${s}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `40 quarries whole; ${o.tried} walks and rolls at the pit's sides, none through; ${o.counter.length} tiles of counter`;
}

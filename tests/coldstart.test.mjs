/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Leaving Hollow Hill (journey.js coldStart): that truck has fuel and a cold engine. No cans to look for; the door goes
// up as you get there, the driver gets in and cranks, each try brings the dead, who go for the truck; he stops while any
// of them are at it or you've gone off, goes on after, and at the last try it starts and pulls out
import { openGame, check } from './lib/harness.mjs';

export const name = 'cold start: the driver cranks the last truck while you keep the dead off it';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god(); const o = {};
    GS.RUN.stop = STOPS.findIndex(s => s.cold); const st = STOPS[GS.RUN.stop]; GS.RUN.layout = st.id; GS.RUN.district = st.map; newRun(); GS.state = 'play'; GS.wave = st.to; GS.nightDone = true; GS.nightLive = false; GS.queue = []; GS.RUN.moveOut = 'truck'; GS.interT = 0;
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { if (GS.state !== 'play') { GS.state = 'play'; } P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); } }, clear = () => { for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; };
    callTruck(); const T = GS.truck, G = T.garage, door = [(G.x + G.w / 2) * TILE, (G.y + G.h) * TILE + 30], at = (x, y) => { P.x = x; P.y = y; P.vx = P.vy = 0; };
    o.start = { cans: T.cans.length, dry: T.dry, cold: !!T.cold, open: !!G.open, way: wayOut().label };
    at(...door); fr(2); o.open = { open: G.open, way: wayOut().label, says: T.driver.say && T.driver.say.txt };
    for (let i = 0; i < 600 && !(T.cold && T.cold.st === 'crank'); i++) { at(door[0] + 70, door[1] + 10); clear(); fr(1); }
    o.in = T.driver.in; const n0 = GS.enemies.length; o.came = n0;
    { let i = 0; const e = GS.enemies[0]; for (; i < 40; i++) { at(door[0] + 200, door[1] + 60); fr(1); } o.lured = GS.enemies.filter(q => q.lure && q.lure.truck).length; }
    clear(); const e = makeEnemy('skitter', T.x, T.y + 66); e.emerge = 1; const k0 = T.cold.n; let on = 0; for (let i = 0; i < 300; i++) { at(door[0] + 200, door[1] + 90); e.x = T.x; e.y = T.y + 66; e.hp = 99; for (const q of [...GS.enemies]) if (q !== e) q.dead = true; fr(1); on += T.cold.held ? 1 : 0; } o.held = { k0, k1: T.cold.n, on };
    e.dead = true; clear(); for (let i = 0; i < 300; i++) { at(door[0] + 60, door[1] + (door[1] > WH / 2 ? -700 : 700)); clear(); fr(1); } o.away = { k: T.cold.n, away: T.cold.away };
    let s = 0; for (; s < 60 * 70 && T.cold; s++) { at(door[0] + 90, door[1] + 10); clear(); fr(1); } o.secs = s / 60; o.started = !T.cold;
    for (let i = 0; i < 600 && !T.parked; i++) { at(door[0] + 90, door[1] + 10); clear(); fr(1); } o.parked = !!T.parked; o.way = wayOut() && wayOut().label;
    o.inside = 0; for (const d of [100, 130, 160]) { at(door[0], door[1] - 30 + d); for (let i = 0; i < 60; i++) { at(P.x, P.y); clear(); fr(1); updateCamera(1 / 60); } for (let i = 0; i < 300; i++) { const [x, y] = freeSpot(480, 760, true); if (x > G.x * TILE && x < (G.x + G.w) * TILE && y > G.y * TILE && y < (G.y + G.h) * TILE) o.inside++; } }
    return JSON.stringify(o); })()`)
  );
  check(
    !o.start.cans && !o.start.dry && o.start.cold && !o.start.open && o.start.way === 'GARAGE',
    `no fuel to look for, only the garage: ${JSON.stringify(o.start)}`
  );
  check(
    o.open.open && o.open.way === 'TRUCK' && /cold/.test(o.open.says || ''),
    `the door goes up and he tells you: ${JSON.stringify(o.open)}`
  );
  check(o.inside === 0, `you hold the door and ${o.inside} of 900 come from inside, behind the truck`);
  check(
    o.in && o.came >= 2 && o.lured >= 1,
    `he's in the cab, and a try brings the dead to the truck: ${JSON.stringify([o.in, o.came, o.lured])}`
  );
  check(o.held.k1 === o.held.k0 && o.held.on > 250, `he stops while they're on it: ${JSON.stringify(o.held)}`);
  check(o.away.k === o.held.k1 && o.away.away, `and while you're gone: ${JSON.stringify(o.away)}`);
  check(o.started && o.secs > 20 && o.secs < 45, `then it starts: ${o.secs} s`);
  check(o.parked && o.way === 'CLIMB IN', `and pulls out for you: ${JSON.stringify([o.parked, o.way])}`);
  check(!errs.length, 'page errors: ' + errs.slice(0, 2).join(' | '));
  return `starts after ${o.secs.toFixed(0)} s of quiet`;
}

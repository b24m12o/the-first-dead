/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Mill River and the morning. Whoever falls in the river floats, goes down and is gone, and nothing lies on the water: no
// blood, no body painted in; the same on the bank or the bridge stays. The supply drop's parachute stays where it lies.
// And when the night's won the sun comes up, and stays up with one of the dead still about.
import { openGame, check } from './lib/harness.mjs';

export const name = 'river: bodies go under, nothing lies on the water; the sun rises and stays';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const pr = STOPS[stopAt(11)]; GS.RUN.journey = true; GS.RUN.stop = stopAt(11); GS.RUN.layout = pr.id; GS.RUN.district = pr.map; newRun(); GS.wave = 11; GS.state = 'play';
    const out = {}, P = GS.P, y = (SPAN.y0 - 6) * TILE, [l, r] = riverAt(y / TILE), mid = ((l + r) / 2) * TILE;
    P.x = r * TILE + 90; P.y = y;
    const go = (s, f = () => {}) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.queue = []; f(); update(1 / 60); f(); tickWorld(1 / 60); } };
    const night = () => { GS.nightLive = true; GS.nightDone = false; GS.horde = null; GS.enemies = GS.enemies.filter(e => e.mine); };
    out.where = [inRiver(mid, y), inRiver(r * TILE + 20, y), inRiver(SPAN.cx, ((SPAN.y0 + SPAN.y1) / 2) * TILE)];
    const far = makeEnemy('skitter', 200, 200); far.mine = true; far.emerge = 1; GS.enemies.push(far); // (somebody's still about: it's night)
    go(0.2, night);
    const mk = (x, y) => { const e = makeEnemy('skitter', x, y); e.mine = true; e.emerge = 1; e.hp = 1; GS.enemies.push(e); killEnemy(e, 1); return e; };
    const wet = mk(mid, y), bank = mk(r * TILE + 60, y + 90);
    go(1, night); const y1 = wet.y; go(0.8, night); out.float = [GS.corpses.includes(wet), wet.wade > 0, wet.y > y1, !!wet.noBake]; // (from where its fall left it)
    out.red = GS.riverRed.length;
    decal(R.splat0, mid, y, 0.4, [0.4, 0.03, 0.03, 1], [0, 0, 0]); go(0.1, night);
    out.marks = GS.decals.filter(d => inRiver(d.x, d.y, 4)).length;
    go(3.4, night); out.gone = !GS.corpses.includes(wet); out.bank = GS.corpses.includes(bank) && !bank.wade;
    go(8, night); out.clear = GS.riverRed.length;
    // the morning
    out.night = NIGHT.day; GS.enemies.length = 0; GS.ev = null; let n = 0;
    const dawn = () => { GS.nightDone = true; GS.nightLive = true; GS.interT = 30; if (n++ === 300) GS.enemies.push(far); };
    go(12, dawn); out.day = NIGHT.day; out.lamps = NIGHT.lamps;
    return JSON.stringify(out);
  })()`)
  );
  check(o.where[0] && !o.where[1] && !o.where[2], 'the river is where the water is, and not on the bridge');
  check(o.float.every(Boolean), 'a body floats, is carried down, and is never painted in: ' + o.float);
  check(o.red > 0 && o.marks === 0, 'its blood is in the water, none on it: ' + o.red + ', ' + o.marks);
  check(o.gone && o.bank, 'then it goes under; one on the bank lies there: ' + [o.gone, o.bank]);
  check(o.clear === 0, 'and the water clears: ' + o.clear);
  check(
    o.night < 0.05 && o.day > 0.9 && o.lamps < 0.3,
    'the sun is up twelve seconds on, the lamps out: ' + [o.night, o.day, o.lamps]
  );
  check(!errs.length, 'no errors: ' + errs.slice(0, 2).join(' | '));
  await pg.close();
}

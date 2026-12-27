/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// County Hospital's scanner (src/game/magnet.js). Stand at its panel and it pulls in whoever wears or carries steel, holds
// Patient Zero there by his drip stand, throws what lies about the car park through the dead, and draws you in if you're
// close. The rest of the dead and the changed Patient Zero it leaves alone, but the stand he threw down goes through him.
// It lets go, cools, and can be used again. There's a way round it, and to it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'hospital: the scanner’s magnet pulls in steel, Patient Zero with it';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const out = {};
    Object.assign(GS.RUN, { journey: true, hm: false, layout: 'hospital', district: 'cemetery', stop: STOPS.findIndex(s => s.id === 'hospital') });
    newRun(); GS.state = 'play'; GS.wave = 15; GS.nightLive = true; GS.nightDone = false; GS.enemies.length = GS.buddies.length = GS.crates.length = 0; GS.queue = Array(60).fill('skitter'); GS.spawnT = 1e9; GS.RUN.told = {}; S.maxHp = GS.P.hp = 1000;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { GS.spawnT = 1e9; if (GS.state === 'cine') cineSkip(); each && each(); update(1 / 60); } };
    const at = (x, y) => () => { GS.P.x = x; GS.P.y = y; GS.P.vx = GS.P.vy = 0; GS.P.hp = 1000; };
    const mk = (x, y, t = 'skitter') => { const e = makeEnemy(t, x, y); e.emerge = 1; e.aw = 0; return e; };
    const M = GS.mag, [bx, by] = SCAN.box, box = at(bx, by), from = e => Math.hypot(e.x - SCAN.x, e.y - SCAN.y);
    out.has = !!M && M.loose.length;
    GS.flowTile = -1; buildFlow(bx, by); const fl = (x, y) => flow[Math.floor(y / TILE) * MW + Math.floor(x / TILE)] < 65535;
    out.way = [!solidPt(bx, by), fl(SCAN.x, SCAN.y - 50), fl(SCAN.x, SCAN.y + 60), fl(29.5 * TILE, 23.4 * TILE)];
    go(1.2, () => { GS.P.x = bx; GS.P.y = by; GS.P.vx = 90; }); out.pass = M.st; out.told = !!GS.RUN.told.mag; go(0.1, at(bx + 300, by + 200)); out.mark = (magMark() || {}).label;
    // a riot cop, a walker, and Patient Zero, each well inside its reach
    GS.enemies.length = 0; const cop = mk(SCAN.x + 200, SCAN.y + 90), man = mk(SCAN.x + 60, SCAN.y + 260); makeShield(cop); cop.hp = cop.maxHp = 1e5; man.hp = man.maxHp = 1e5;
    const q = makeEnemy('queen', SCAN.x + 240, SCAN.y + 40); q.btype = 'pz'; q.emerge = 1; q.mut = false; GS.boss = q; const q0 = from(q), c0 = from(cop), hp0 = q.hp;
    out.steel = [steel(cop), steel(man), steel(q)];
    let t = 0; while (M.st === 'up' && t < 3) { t += 1 / 60; go(1 / 60, box); } out.t = t; go(3.2, box);
    out.boss = [q0, from(q), q.stunT > 0, hp0 - q.hp]; out.cop = [c0, from(cop), !!cop.shield]; out.stuck = M.loose.filter(o => o.stuck).length; out.man = [man.mag || 0];
    let n = 0; while (M.st === 'on' && n < 600) { n++; go(1 / 60, box); } go(1.5, box); out.off = [M.st, M.loose.filter(o => o.stuck).length, q.stunT > 0, M.rest > 5];
    go(MAG.rest + 0.2, at(bx + 420, by + 500)); out.again = M.st;
    // changed, it's nothing to hold him by; but the stand he threw down, coming in past him, is
    GS.enemies.length = 0; const z = makeEnemy('queen', SCAN.x + 170, SCAN.y + 60); z.btype = 'pz'; z.emerge = 1; z.mut = true; z.ph = 2; GS.boss = z; z.hp = z.maxHp * 0.3; const z1 = z.hp; M.loose.length = 0; GS.lying = [{ m: 'ivpole', x: SCAN.x + 330, y: SCAN.y + 116, a: 0 }];
    const hold = () => { box(); z.x = SCAN.x + 170; z.y = SCAN.y + 60; }; while (M.st === 'up') go(1 / 60, hold); out.took = M.loose.length === 1 && !GS.lying.length; go(2.4, hold); out.pole = [steel(z), (z1 - z.hp) / z.maxHp]; go(6, hold);
    // you, beside it; and you, in the way of a stretcher
    GS.enemies.length = 0; GS.boss = null; go(MAG.rest + 0.2, at(bx + 420, by + 500)); M.st = 'on'; M.t = 0; M.k = 1; GS.P.x = SCAN.x + 90; GS.P.y = SCAN.y + 70; const y0 = from(GS.P); go(1, () => { GS.P.vx = GS.P.vy = 0; M.k = 1; }); out.you = [y0, from(GS.P)];
    M.loose.push({ m: 'gurney', x: SCAN.x + 300, y: SCAN.y + 100, z: 0, a: 0, roll: 0, tilt: 0, v: 0, hit: [], i: 0 }); M.st = 'on'; M.t = 1; M.k = 1; GS.P.inv = 0; const h0 = (GS.P.hp = 1000); go(1.6, () => { GS.pickups.length = 0; GS.P.x = SCAN.x + 150; GS.P.y = SCAN.y + 50; GS.P.vx = GS.P.vy = 0; }); out.hit = h0 - GS.P.hp;
    return JSON.stringify(out);
  })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.has >= 5 && o.way.every(Boolean), `the scanner, loose steel about it, and a way to it and round it: ${s}`);
  check(
    o.pass === 'up' && o.told && o.mark === 'SCANNER' && o.t < 1.6,
    `walking by does nothing, standing there does: ${s}`
  );
  check(o.steel[0] && !o.steel[1] && o.steel[2] && !o.man[0], `only who has steel on them: ${s}`);
  check(
    o.boss[1] < 100 && o.boss[1] < o.boss[0] - 80 && o.boss[2] && o.boss[3] > 0,
    `Patient Zero should be hauled in and held: ${s}`
  );
  check(o.cop[1] < 70 && !o.cop[2], `a riot cop is dragged to it and loses the shield: ${s}`);
  check(
    o.stuck >= 4 && o.off[0] === 'rest' && !o.off[1] && !o.off[2] && o.off[3] && o.again === 'up',
    `it lets go, cools and is ready again: ${s}`
  );
  check(
    o.took && !o.pole[0] && o.pole[1] > 0.03 && o.pole[1] < 0.12,
    `the stand he threw down goes back through him: ${s}`
  );
  check(
    o.you[1] < o.you[0] - 20 && o.hit >= 10 && o.hit <= 40,
    `it draws you in, and a stretcher in your way hurts: ${s}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `Patient Zero from ${o.boss[0] | 0} px to ${o.boss[1] | 0}, ${o.stuck} things on it; you ${o.you[0] | 0} to ${o.you[1] | 0} px; his own stand ${(o.pole[1] * 100).toFixed(1)}% of his health`;
}

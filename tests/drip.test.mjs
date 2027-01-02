/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How Patient Zero is beaten at County Hospital (src/actors/drip.js): on his feet his drip closes every wound. The switch
// of the scanner waits till it would catch him, and says why. Thrown, his steel stand has him dragged to it and held, and
// then he can be hurt, a third of him at most, till he wrenches loose. At his last he throws that same stand away; with him
// between it and the scanner the switch sends it through him and nails him there, and there he can be killed. Anywhere
// without the scanner he's fought as he always was.
import { openGame, check } from './lib/harness.mjs';

export const name = 'pz: his steel stand, and the scanner';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { pz: 1 }; GS.meta.trophies = { pz: { n: 1 } }; startPractice('pz');
    const out = { place: GS.RUN.layout, mag: !!GS.mag };
    const M = GS.mag, [bx, by] = SCAN.box; let q = null, you = null;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.P.hp = S.maxHp; each && each(); if (you) { GS.P.x = you[0]; GS.P.y = you[1]; GS.P.vx = GS.P.vy = 0; } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const till = (f, s, each) => { let t = 0; while (!f() && t < s) { go(1 / 60, each); t += 1 / 60; } return f() ? +t.toFixed(2) : -1; };
    till(() => GS.boss && GS.boss.emerge >= 1 && GS.state === 'play', 40, () => GS.state === 'cine' && cineSkip()); q = GS.boss; if (!q) return JSON.stringify({ err: 'no Patient Zero' });
    const shoot = k => { const h = q.hp; hurtEnemy(q, q.maxHp * k, false, 1, 0, 0, 'bolt', q.x, q.y); return +((h - q.hp) / q.maxHp).toFixed(3); };
    const put = (x, y) => () => { q.x = x; q.y = y; q.z = 0; q.st = 'move'; q.scrT = q.swT = q.spT = q.k2T = q.pnT = 9; q.swingCd = GS.time + 9; };
    const from = () => Math.round(Math.hypot(q.x - SCAN.x, q.y - SCAN.y)), pose = () => { const h = held3D(q); return !!h && h.some(k => k.n === 'ivpole'); };
    // on his feet; and with him too far off, the switch waits
    out.hard = shoot(0.05); you = [bx, by]; go(2, put(SCAN.x + 420, SCAN.y + 60)); out.far = [M.st, (magMark() || {}).label];
    // near: caught, dragged, held
    const near = put(SCAN.x + 190, SCAN.y + 120); near(); out.caught = till(() => q.st === 'hauled', 3); const d0 = from(); out.held = till(() => q.st === 'held', 5); out.pull = [d0, from()];
    go(0.3); out.soft = shoot(0.02); for (let i = 0; i < 20; i++) shoot(0.05); out.third = [+(q.hp / q.maxHp).toFixed(2), q.st];
    out.free = till(() => q.st === 'roar' || q.st === 'move', 5); out.rest = [M.st, +M.rest.toFixed(1)];
    // never below his last third but there; and what he does then: the same stand, thrown
    you = null; GS.P.x = bx; GS.P.y = by + 120; q.hp = q.maxHp * 0.64; q.ph = 1; for (let i = 0; i < 60; i++) shoot(0.5); out.least = +(q.hp / q.maxHp).toFixed(3); q.hp = q.maxHp * 0.32;
    out.hurl = till(() => q.st === 'hurl', 8); out.gone = till(() => q.mut, 8); till(() => GS.state === 'play', 8); go(2);
    const d = q.stand && q.stand.d; out.stand = !!d && [GS.dropped.includes(d), d.keep, Math.round(Math.hypot(d.x - SCAN.x, d.y - SCAN.y)), !solidPt(d.x, d.y)];
    // not between the two: it waits. Between them: through him, and nailed
    M.rest = 0; M.st = 'up'; M.work = 0; you = [bx, by]; const dx = SCAN.x - d.x, dy = SCAN.y - d.y, l = Math.hypot(dx, dy);
    go(2, put(d.x + dx * 0.5 + (dy / l) * 130, d.y + dy * 0.5 - (dx / l) * 130)); out.off = [M.st, (magMark() || {}).label, standMarks().length, ((q.dryT = 99), standMarks().length)];
    const on = put(d.x + dx * 0.45, d.y + dy * 0.45); out.hears = till(() => q.st === 'hears', 3, on); const h1 = q.hp; out.through = till(() => q.st === 'run', 4); out.same = q.stand.d === d && q.stand.in; out.spear = +((h1 - q.hp) / q.maxHp).toFixed(3);
    out.nailed = till(() => q.st === 'nailed', 4); out.at = from(); go(0.3); q.hp = q.maxHp * 0.05; go(9); out.spent = q.st; shoot(0.2); go(0.2); out.dead = !!q.dead;
    return JSON.stringify(out);
  })()`)
  );
  // somewhere else: no scanner, and he's hurt as anyone is
  const e = JSON.parse(
    await ev(
      String.raw`(() => { GS.mag = null; const q = makeEnemy('queen', GS.P.x + 200, GS.P.y); q.btype = 'pz'; q.emerge = 1; const h = q.hp; hurtEnemy(q, q.maxHp * 0.05, false, 1, 0, 0, 'bolt', q.x, q.y); return JSON.stringify([pzHard(q), (h - q.hp) / q.maxHp, gate()]); })()`
    )
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(!o.err && o.place === 'hospital' && o.mag, `his practice fight is at the hospital: ${s}`);
  check(o.hard > 0 && o.hard < 0.01, `on his feet his drip closes his wounds: ${s}`);
  check(o.far[0] === 'up' && /CLOSER/.test(o.far[1]), `too far off, the switch waits and says so: ${s}`);
  check(o.caught > 0.3 && o.caught < 1.5 && o.held > 0 && o.pull[1] < o.pull[0] - 60, `dragged to it and held: ${s}`);
  check(o.soft > 0.03, `held, his wounds stay open: ${s}`);
  check(o.third[0] > 0.6 && o.third[0] < 0.7, `a third of him at the most each time: ${s}`);
  check(o.free > 0 && o.rest[0] === 'rest', `he wrenches loose and it cools: ${s}`);
  check(o.least >= 0.029, `he can't be shot dead on his feet: ${s}`);
  check(
    o.hurl >= 0 && o.gone > 0 && o.stand[0] && o.stand[1] && o.stand[3],
    `at his last he throws the stand away: ${s}`
  );
  check(o.stand[2] > 90 && o.stand[2] < 420, `it lies near enough to the scanner: ${s}`);
  check(
    o.off[0] === 'up' && /BETWEEN/.test(o.off[1]) && o.off[2] === 0 && o.off[3] === 1, // (marked only for one who's getting nowhere)
    `it waits till he's between the two: ${s}`
  );
  check(o.hears > 0 && o.through > 0 && o.same && o.spear > 0.03 && o.spear < 0.1, `that stand goes through him: ${s}`);
  check(o.nailed > 0 && o.at < 130 && o.spent === 'nailed' && o.dead, `nailed there, and there he dies: ${s}`);
  check(!e[0] && e[1] > 0.03 && e[2] === null, `without the scanner he's fought as before: ${JSON.stringify(e)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `caught in ${o.caught} s, ${o.pull[0]} px to ${o.pull[1]}; a third of him, ${o.third[0]} left; the stand thrown ${o.stand[2]} px off, back through him, ${o.spear * 100}%`;
}

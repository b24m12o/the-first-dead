/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// One boss's own fight, again and again, by the test players (playtest.mjs SKILLS): with what you'd have by that night
// (game/practice.js), on its own or with its night's crowd; lost, they try again, knowing what they know (--tries). How
// long it took, what it cost, and how far the lost ones got.
//   node tools/sim/boss.mjs pz --runs 6 --skill new,okay,good [--crowd] [--secs 300] [--tries 4] [--setup JS] [--par 4] [--seed 1] [--log]
// --film DIR takes a picture of it every --every'th frame (3), and what the boss was doing in DIR/states.txt
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, browser, openGame, testPage } from '../../tests/lib/harness.mjs';
import { SKILLS, bot } from './playtest.mjs';
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const BT = process.argv[2],
  RUNS = +arg('runs', 4),
  SKILL = arg('skill', 'new,okay,good').split(','),
  SEED = +arg('seed', 1),
  SECS = +arg('secs', 300),
  PAR = +arg('par', 4),
  TRIES = +arg('tries', 4),
  SETUP = arg('setup', ''), // (run once he's coming: "GS.mag = null")
  FILM = arg('film', ''),
  WHEN = arg('when', 'true'), // (and only while this is so)
  EVERY = +arg('every', 3),
  LOG = process.argv.includes('--log'),
  CROWD = process.argv.includes('--crowd');
const TRY = `(async () => {
  const o = { log: [], uses: 0, open: 0, by: {} }; let q = null, t0 = 0, st = '', lost = 0, hp = GS.P.hp;
  for (let i = 0; i < ${SECS + 60} * 60; i++) {
    if (i % 1800 === 1799) await new Promise(r => setTimeout(r, 0));
    if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); }
    if (GS.state === 'cine' && i % 30 === 0 && !${!!FILM}) cineSkip();
    if (GS.state === 'play') __bot2();
    update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60);
    if (${!!FILM} && GS.boss && i % ${EVERY} === 0 && (${WHEN})) { if (GS.state === 'play') updateHud(); document.body.dataset.st = GS.state; render(); await window.__shot(GS.boss.st + ' ' + GS.state); }
    if (GS.boss && !q) { q = GS.boss; t0 = GS.time; }
    if (GS.P) { if (GS.P.hp < hp) { lost += hp - GS.P.hp; const k = String(GS.P.lastBy) + '/' + (q ? q.st : '-'); o.by[k] = Math.round((o.by[k] || 0) + ((hp - GS.P.hp) / S.maxHp) * 100); } hp = GS.P.hp; }
    const sn = q && (q.fury ? 'out' + (q.fury.to ? ':fire' : '') + (q.stunT > 0 ? ':reel' : q.clawT > 0 ? ':swing' : q.recT > 0 ? ':rec' : '') + ':' : '') + (q.st === 'act' ? q.act : q.st) + (q.bury && q.bury.hit ? ':' + q.bury.hit.k + (q.bury.hit.has > 0 ? ':has' : '') : '');
    if (sn && sn !== o.sn) { o.sn = sn; st = q.st; if (${LOG}) o.log.push((GS.time - t0).toFixed(1) + ' ' + sn + ' ' + (q.hp / q.maxHp).toFixed(2)); if (st === 'held' || st === 'nailed') o.uses++; }
    if (q && (st === 'held' || st === 'nailed')) o.open += 1 / 60;
    if (q && ((q.dead && (!${!!FILM} || (o.end = (o.end || 0) + 1) > 300)) || GS.state === 'over' || GS.state === 'dying' || GS.P.hp <= 0 || GS.time - t0 > ${SECS})) break;
  }
  if (!q) return { none: GS.state };
  return { ...o, open: Math.round(o.open), won: !!q.dead, t: Math.round(GS.time - t0), hp: +(q.hp / q.maxHp).toFixed(2), cost: Math.round((lost / S.maxHp) * 100), at: GS.state, slips: (window.__slips || []).slice(0, 2) };
})()`;
async function one(b, skill, seed) {
  b.seed = seed;
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: !!FILM });
  try {
    await pg.setViewportSize({ width: 1280, height: 720 });
    await ev(`(() => { initAudio(); GS.meta.tutDone = true; GS.meta.hero = ${JSON.stringify(['ranger', 'breacher', 'grenadier'][seed % 3])};
      window.__player = ${JSON.stringify(SKILLS[skill])};
      window.__go = () => { startPractice('${BT}');
        if (${CROWD}) { GS.PRACTICE = null; GS.later.length = 0; GS.bossDue = false; Object.assign(GS.RUN, { journey: true, stop: STOPS.findIndex(s => s.id === GS.RUN.layout) }); GS.wave--; GS.enemies.length = 0; startWave(); }
        ${SETUP}; }; __go(); return 1; })()`);
    await ev(bot() + ';window.__skills = true; window.__retry = () => 0; 0');
    await ev(readFileSync(join(ROOT, 'tools/sim/players.js'), 'utf8'));
    if (FILM) {
      mkdirSync(FILM, { recursive: true });
      let n = 0;
      await pg.exposeFunction('__shot', async st => {
        await pg.screenshot({ path: join(FILM, `f${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
        appendFileSync(join(FILM, 'states.txt'), `${n++} ${st}\n`);
      });
    }
    const L = [];
    for (let n = 0; n < TRIES && !L.at(-1)?.won; n++) {
      if (n) await ev('GS.state = "menu"; __go(); 1');
      L.push(await ev(TRY));
      if (L.at(-1).none) break;
    }
    const o = { ...L.at(-1), lost: L.filter(r => !r.won).map(r => r.hp) };
    return { skill, seed, ...o, errs: errs.slice(0, 2) };
  } finally {
    await pg.close();
  }
}
await testPage();
const todo = [];
for (let i = 0; i < RUNS; i++) for (const s of SKILL) todo.push([s, SEED + i]);
const all = [];
await Promise.all(
  Array.from({ length: Math.min(PAR, todo.length) }, async () => {
    const b = await browser();
    for (let j; (j = todo.shift()); ) {
      const r = await one(b, ...j).catch(e => ({ skill: j[0], seed: j[1], errs: [String(e).slice(0, 400)] }));
      all.push(r);
      console.log(`${r.skill} ${r.seed}: ${r.none ? 'never came ' + r.none : r.won ? 'won' : 'lost at ' + r.hp} in ${r.t} s, hurt ${r.cost}%, before that lost at ${r.lost?.join(' ') || '-'}, caught ${r.uses} times (${r.open} s)${r.errs.length ? ' ERR ' + r.errs : ''}${r.slips?.length ? ' SLIP ' + r.slips : ''}${LOG ? '\n  hurt by / while it did: ' + JSON.stringify(r.by) + '\n  ' + r.log.join(' | ') : ''}`); // prettier-ignore
    }
    await b.close();
  })
);
for (const s of SKILL) {
  const L = all.filter(r => r.skill === s && r.t),
    W = L.filter(r => r.won);
  console.log(`${s}: won ${W.length} of ${L.length}, after ${(L.reduce((a, r) => a + r.lost.length, 0) / (L.length || 1)).toFixed(1)} tries lost; ${Math.round(W.reduce((a, r) => a + r.t, 0) / (W.length || 1))} s on average, hurt ${Math.round(L.reduce((a, r) => a + r.cost, 0) / (L.length || 1))}%`); // prettier-ignore
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Test players: the bot plays the fifteen nights again and again as somebody new to it, somebody who's played a while and
// somebody good (players.js), dying as they would and trying the night again from its dawn. What happens is written down
// (notes.js), a line of JSON for each run. Apart from the game: nothing of it is in the build.
//   node tools/sim/playtest.mjs --runs 8 --skill new,okay,good --out /tmp/sim/play.jsonl
//   node tools/sim/findings.mjs /tmp/sim/play.jsonl
// --seed N the first run's seed (a run plays out the same from the same seed), --par N how many at once, --until N stop
// after that night, --verbose each night as it ends, --most N tries at a night before it's seen through without dying (6), --setup "GS.meta..."
import { appendFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { browser, openGame, testPage, ROOT } from '../../tests/lib/harness.mjs';
import { RUN } from '../../tests/campaign.test.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const RUNS = +arg('runs', 4),
  SKILL = arg('skill', 'new,okay,good').split(','),
  SEED = +arg('seed', 1),
  PAR = +arg('par', 4),
  UNTIL = +arg('until', 99),
  MOST = +arg('most', 6),
  OUT = arg('out', '/tmp/sim/play.jsonl'),
  SETUP = arg('setup', ''),
  KEEP = arg('keep', ''), // and the dawns of each run, in this folder, a file for each
  FROM = +arg('from', 1), // start at this night, from the dawns in --saves (look.mjs --save writes them; or a --keep folder: each skill from its own)
  AT = FROM > 1 ? arg('saves', '') : '',
  DIR = AT && statSync(AT).isDirectory() ? readdirSync(AT).sort() : null,
  dawns = (skill, seed) => {
    const L = DIR && DIR.filter(f => f.startsWith(skill + '-'));
    return JSON.parse(readFileSync(L ? join(AT, L[seed % L.length]) : AT, 'utf8'));
  };
mkdirSync(dirname(OUT), { recursive: true });

// distances in the game's units (20 to the metre), times in seconds
//  react: before you shoot at what has just come into sight · lag: how far behind a moving one the mouse is · aim: how far
//  off it lands · kite: how near they get before you back off · hold: how long the feet keep to a way once chosen
//  see, heed: how long before a blow's warning is taken in, and how many are · roll, shove, skill: how often you think of them
//  learn: how long in front of a boss before you do what he needs done · mash: between kicks at hands that hold you
//  stand, panic: how often you stand and shoot when you ought to back off, and how near they get before you do
//  jobs: how often you go about the night's job at all
export const SKILLS = {
  new: { react: 0.55, lag: 0.22, aim: 10, kite: 95, hold: 0.35, see: 0.45, heed: 0.5, roll: 0.3, shove: 0.2, skill: 0.25, learn: 60, mash: 0.4, stand: 0.5, panic: 34, jobs: 0.75, prefer: 'random', deeds: 'none' }, // prettier-ignore
  okay: { react: 0.36, lag: 0.13, aim: 6, kite: 140, hold: 0.18, see: 0.32, heed: 0.8, roll: 0.65, shove: 0.55, skill: 0.6, learn: 25, mash: 0.25, stand: 0.3, panic: 50, jobs: 1, prefer: 'dmg,hull', deeds: 'all' }, // prettier-ignore
  good: { react: 0.24, lag: 0.06, aim: 3, kite: 190, hold: 0.08, see: 0.22, heed: 0.97, roll: 0.95, shove: 0.9, skill: 0.95, learn: 8, mash: 0.16, stand: 0.1, panic: 70, jobs: 1, prefer: 'dmg,rate,hull,regen,multi,pierce,speed', deeds: 'all' }, // prettier-ignore
};
Object.assign(SKILLS.new, { to: SKILLS.okay, far: 0.7, mins: 45 }); // (and gets better at it as they go)
const swap = (s, a, b) => {
  if (!s.includes(a)) throw new Error('the campaign run or the bot changed; update tools/sim/playtest.mjs: ' + a);
  return s.replace(a, () => b);
};
export const play = k => {
  let s = RUN.replace('%s', 'false').replace('%s', JSON.stringify(k.prefer));
  // a breath for the page now and then: in one go, the sounds and the old maps of a whole run pile up till memory's out
  s = swap(s, '(()=>{', '(async () => { const rest = window.__rest; let steps = 0;');
  s = swap(s, "if (GS.state === 'levelup')", "if (++steps % 1800 === 0) await rest(); if (GS.state === 'levelup')");
  s = swap(s, 'GS.evac) || deedGoal()', 'GS.evac) || window.__jobGoal() || deedGoal()');
  s = swap(s, 'cap = 3600', 'cap = 5 * 3600');
  s = swap(s, "GS.state !== 'over' &&", "(GS.state !== 'over' || window.__retry()) &&");
  s = swap(s, 'if (GS.wave !== curW) {', 'if (GS.wave !== curW || window.__fresh) { window.__fresh = 0;');
  s = swap(s, 'trail: N.trail }; break; }', 'trail: N.trail }; if (!window.__stalled(N)) break; continue; }');
  return s;
};
export const bot = () => {
  let s = readFileSync(join(ROOT, 'tests/bot/bot.js'), 'utf8');
  s = swap(s, 'if (d < 260) {', 'if (d < window.__player.kite) {');
  return swap(s, '((260 - d) / 260)', '((window.__player.kite - d) / window.__player.kite)');
};
const js = f => readFileSync(join(ROOT, 'tools/sim', f), 'utf8');
const HEROES = ['ranger', 'breacher', 'grenadier'];

async function one(b, skill, seed) {
  const k = SKILLS[skill],
    hero = HEROES[seed % 3],
    t0 = Date.now();
  b.seed = seed;
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  if (process.argv.includes('--verbose')) pg.on('console', m => m.text().startsWith('night ') && console.log(`  ${skill} ${seed} at ${Math.round((Date.now() - t0) / 1000)} s: ${m.text()}`)); // prettier-ignore
  try {
    await pg.setViewportSize({ width: 1280, height: 720 });
    await ev(js('notes.js'));
    await ev(
      `(() => { initAudio(); GS.meta.chal = Object.assign(GS.meta.chal || {}, { night10: true, evac1: true }); GS.meta.tutDone = ${skill !== 'new'}; GS.meta.district = 'town'; GS.meta.hero = ${JSON.stringify(hero)}; window.__most = ${MOST}; window.__player = ${JSON.stringify(k)}; window.__deeds = ${JSON.stringify(k.deeds)}; ${SETUP}; begin(false); return 1; })()`
    );
    await ev(bot() + ';0');
    await ev('window.__skills = true; 1');
    await ev(js('players.js'));
    if (FROM > 1) await ev(`store.set('rr_run', ${JSON.stringify(dawns(skill, seed)[FROM - 1])}); GS.state = 'menu'; menuInit(); continueRun(); 1`); // prettier-ignore
    if (KEEP) await ev(`window.__saves = {}; { const s0 = saveRun; saveRun = function () { const r = s0.apply(this, arguments); if (GS.nightDone) __saves[GS.wave] = JSON.stringify(runData()); return r; }; } 1`); // prettier-ignore
    if (UNTIL < 99) await ev(`window.__hook = () => (GS.wave > ${UNTIL} ? 'stop' : 0); 1`);
    let r = {},
      broke = '';
    try {
      r = JSON.parse(await ev(play(k)));
    } catch (e) {
      broke = String(e).slice(0, 600); // (something threw: what was played up to there is still worth having)
    }
    const notes = JSON.parse(await ev('window.__notesDone()')),
      brk = broke || (await ev('window.__brk || null')),
      slips = JSON.parse(await ev('JSON.stringify(window.__slips || [])'));
    const line = { skill, seed, hero, end: r.end || 'broke', wave: r.wave ?? notes.tries.at(-1)?.w, T: r.T ?? 0, brk, slips, errs: errs.slice(0, 3), wall: Math.round((Date.now() - t0) / 1000), ...notes }; // prettier-ignore
    appendFileSync(OUT, JSON.stringify(line) + '\n');
    if (KEEP) writeFileSync(join(KEEP, `${skill}-${seed}.json`), await ev('JSON.stringify(window.__saves)'));
    return line;
  } finally {
    await pg.close();
  }
}

if (process.argv[1].endsWith('playtest.mjs')) {
  await testPage();
  if (KEEP) mkdirSync(KEEP, { recursive: true });
  const todo = [],
    t0 = Date.now();
  for (let i = 0; i < RUNS; i++) for (const s of SKILL) todo.push([s, SEED + i]);
  const of = todo.length;
  await Promise.all(
    Array.from({ length: Math.min(PAR, of) }, async () => {
      const b = await browser();
      for (let j; (j = todo.shift()); )
        try {
          const l = await one(b, ...j);
          console.log(
            `${l.skill} ${l.seed} ${l.hero}: ${l.end} n${l.wave}, lost ${l.deaths.map(d => d.w).join(' ') || 'none'}, stalls ${l.stalls.length}, ${Math.round(l.T / 60)} min played in ${l.wall} s${l.brk ? ' brk ' + l.brk : ''}${l.errs.length ? ' ERR ' + l.errs[0].slice(0, 200) : ''}`
          );
        } catch (e) {
          console.log(`${j.join(' ')} failed: ${String(e).slice(0, 400)}`);
        }
      await b.close();
    })
  );
  console.log(`${of} runs in ${Math.round((Date.now() - t0) / 1000)} s -> ${OUT}`);
}

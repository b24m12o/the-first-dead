/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Pictures of a first time through, for someone who has never seen the game to look at and say what they don't understand:
// a test player who is new to it (playtest.mjs) plays, the game is drawn, and the screen is kept whenever it says
// something it hasn't said before, and at times between. Apart from the game: nothing of it is in the build.
//   node tools/sim/look.mjs --from 1 --to 4 --out /tmp/sim/look   (nights; several at once, a few nights each, is quicker)
// It starts at the night before `from` from a save (--saves FILE, which an earlier whole run writes with --save FILE)
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser, openGame, testPage, ROOT } from '../../tests/lib/harness.mjs';
import { SKILLS, bot, play } from './playtest.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const FROM = +arg('from', 1),
  TO = +arg('to', 15),
  OUT = arg('out', '/tmp/sim/look'),
  SAVES = arg('saves', ''), // dawns to start from
  SAVE = arg('save', ''), // only play, drawing nothing, and keep every dawn
  SEED = +arg('seed', 1),
  MOST = +arg('most', 3),
  EACH = +arg('each', 14); // (so many pictures of a night at the most)
mkdirSync(OUT, { recursive: true });
await testPage();
const js = f => readFileSync(join(ROOT, 'tools/sim', f), 'utf8');
const b = await browser();
b.seed = SEED;
const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: !SAVE });
await pg.setViewportSize({ width: 1280, height: 720 });
const list = [];
await pg.exposeFunction('__keep', async (w, at, why) => {
  await pg.waitForTimeout(350); // (what comes up, comes up in a third of a second)
  const f = `n${String(w).padStart(2, '0')}-${String(list.filter(q => q.w === w).length + 1).padStart(2, '0')}.jpg`;
  await pg.screenshot({ path: join(OUT, f), type: 'jpeg', quality: 82 });
  list.push({ f, w, at, why });
});
const saves = SAVES && existsSync(SAVES) ? JSON.parse(readFileSync(SAVES, 'utf8')) : {};
await ev(js('notes.js'));
// (the lines at the bottom edge go by the clock on the wall, and the run goes faster than that: by the game's, or they
// stay up long after they're so)
await ev(`(() => {
  const t0 = Date.now(), on = new Set();
  let id = 5e6;
  Date.now = () => t0 + __clock() * 1000;
  const ci = window.clearInterval.bind(window);
  window.setInterval = (f, ms) => { const me = ++id, go = () => { if (on.has(me)) { f(); setTimeout(go, ms); } }; on.add(me); setTimeout(go, ms); return me; };
  window.clearInterval = i => { if (!on.delete(i)) ci(i); };
  return 1; })()`);
await ev(
  `(() => { initAudio(); GS.meta.tutDone = false; GS.meta.stats = {}; GS.meta.tips = {}; GS.meta.hero = 'ranger'; window.__most = ${MOST}; window.__player = ${JSON.stringify(SKILLS.new)}; window.__deeds = 'all'; begin(false); return 1; })()`
);
await ev(bot() + ';0');
await ev('window.__skills = true; 1');
await ev(js('players.js'));
if (FROM > 1) {
  if (!saves[FROM - 1]) throw new Error(`no dawn before night ${FROM} in ${SAVES}`);
  await ev(`store.set('rr_run', ${JSON.stringify(saves[FROM - 1])}); GS.state = 'menu'; menuInit(); continueRun(); 1`);
}
await ev(
  `window.__saves = {}; { const s0 = saveRun; saveRun = function () { const r = s0.apply(this, arguments); if (GS.nightDone) __saves[GS.wave] = JSON.stringify(runData()); return r; }; } 1`
);
// (asked every step of the run, playtest.mjs) a picture of it now?
await ev(`(() => {
  const SAID = ['banner', 'streak', 'radio', 'ticker', 'hint'], said = new Set(), due = [];
  let last = -99, n = {}, w0 = -1, marks = '';
  window.__look = async () => {
    if (!GS.P || GS.state === 'over') return;
    const T = GS.time, w = GS.wave + (GS.nightDone ? 0.5 : 0);
    if (T < last) last = -99;
    if (w !== w0) { w0 = w; n[w] = n[w] || 0; }
    for (const id of SAID) { const el = $(id); if (!el || !el.classList.contains('show')) continue; const t = el.textContent.trim(); if (t && !said.has(t)) { said.add(t); due.push([T + 0.7, id + ': ' + t]); } }
    if (GS.state === 'levelup') { const k = 'cards ' + GS.pickSource; if (!said.has(k)) { said.add(k); document.body.dataset.st = GS.state; render(); await __keep(w, +T.toFixed(1), k); } return; }
    if (GS.state !== 'play') return;
    const m = GS.nightDone ? (wayOut() || {}).label || '' : GS.obj ? GS.obj.type + (GS.obj.state || '') : '';
    if (m && m !== marks) { marks = m; due.push([T + 1, 'to do: ' + m]); }
    while (due.length && due[0][0] < T - 3) due.shift();
    const go = due.length && due[0][0] <= T ? due.shift()[1] : T - last > 22 ? 'nothing new' : '';
    if (!go || T - last < 2.5 || n[w] >= ${EACH}) { if (go && n[w] < ${EACH}) due.unshift([T + 0.5, go]); return; }
    last = T; n[w]++; document.body.dataset.st = GS.state; if (GS.state === 'play') updateHud(); render(); await __keep(GS.wave + (GS.nightDone ? 0.5 : 0), +T.toFixed(1), go);
  };
  return 1; })()`);
let s = play(SKILLS.new);
if (!SAVE)
  s = s.replace(
    'if (++steps % 1800 === 0) await rest();',
    'if (++steps % 1800 === 0) await rest(); await window.__look();'
  );
await ev(
  `window.__hook = () => (GS.wave > ${TO} || (GS.wave === ${TO} && GS.nightDone && GS.interT < 3 && !GS.RUN.moveOut) ? 'stop' : 0); 1`
);
let said = '';
try {
  await ev(s);
} catch (e) {
  said = String(e).slice(0, 800);
}
if (SAVE) writeFileSync(SAVE, await ev('JSON.stringify(window.__saves)'));
else writeFileSync(join(OUT, `list-${FROM}.json`), JSON.stringify(list, null, 1));
console.log(
  `${list.length} pictures, to night ${await ev('GS.wave')}${said ? ' BROKE ' + said : ''}${errs.length ? ' ERR ' + errs[0] : ''}`
);
await b.close();

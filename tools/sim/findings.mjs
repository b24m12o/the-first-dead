/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the test players' runs say (playtest.mjs writes them): night by night how many tries each kind of player needs and
// what gets them, where nothing happens, where they walk on the spot, what never ended.
//   node tools/sim/findings.mjs /tmp/sim/play.jsonl [--night 7] (one night's deaths, one by one)
import { readFileSync } from 'node:fs';
const file = process.argv[2],
  at = process.argv.indexOf('--night'),
  ONE = at > 0 ? +process.argv[at + 1] : 0;
const R = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)); // prettier-ignore
const SK = ['new', 'okay', 'good'].filter(s => R.some(r => r.skill === s)),
  N = Array.from({ length: 15 }, (_, i) => i + 1);
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0),
  med = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0),
  pad = (s, n) => String(s).padStart(n),
  top = (o, n = 3) =>
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ');
const count = a => a.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {});

if (ONE) {
  for (const r of R)
    for (const d of r.deaths.filter(d => d.w === ONE))
      console.log(
        `${r.skill} ${r.seed} ${d.when}${d.goal ? ' (' + d.goal + ')' : ''} try ${d.no} at ${d.t}s ${d.place} ${d.at}: ${d.by}; health 4 s before ${d.hp4}, 1.5 s before ${d.hp1}; ${d.near} on them, ${d.about} on screen ${d.big.join(' ')}; ways ${d.way}${d.held ? ' HELD' : ''}${d.reload ? ' reloading' : ''} ${d.gun} ammo ${d.ammo} ${d.boss ? JSON.stringify(d.boss) : ''} ${d.obj}\n     ${d.last.map(h => h.join(' ')).join(' | ')} | last of it: ${(d.fatal || []).join(' ')}`
      );
  process.exit(0);
}

for (const s of SK) {
  const P = R.filter(r => r.skill === s);
  console.log(`\n== ${s}: ${P.length} runs, ${P.filter(r => r.end === 'won').length} got out, ${avg(P.map(r => r.T / 60)).toFixed(0)} min played, ${avg(P.map(r => r.deaths.length)).toFixed(1)} deaths a run ==`); // prettier-ignore
  console.log('night  n  lost-first-try  tries  worst  secs  damage  calm  last-two  ammo-left  dry  killed by');
  for (const w of N) {
    const T = P.flatMap(r => r.tries.filter(t => t.w === w && !t.carried && t.end !== 'left').map(t => ({ ...t, run: r.seed }))), // prettier-ignore
      runs = P.filter(r => r.tries.some(t => t.w === w && t.end !== 'left')),
      won = P.flatMap(r => r.tries.filter(t => t.w === w && t.end === 'cleared')),
      D = P.flatMap(r => r.deaths.filter(d => d.w === w)),
      dn = D.filter(d => d.when !== 'night' && d.when !== 'evac').length,
      first = T.filter(t => t.no === 1),
      most = runs.map(r => 1 + r.deaths.filter(d => d.w === w && d.when === 'night').length);
    if (!runs.length) continue;
    console.log(
      `${pad(w, 5)} ${pad(runs.length, 2)}  ${pad(Math.round((100 * first.filter(t => t.end === 'died').length) / Math.max(1, first.length)), 12)}%  ${pad(avg(most).toFixed(1), 5)}  ${pad(Math.max(...most), 5)}  ${pad(Math.round(med(won.map(t => t.t))), 4)}  ${pad(avg(T.map(t => t.dmg)).toFixed(2), 6)}  ${pad(Math.round(avg(won.map(t => t.calm))), 4)}  ${pad(Math.round(avg(won.map(t => t.few))), 8)}  ${pad(Math.round(100 * avg(won.map(t => t.ammo1))) + '%', 9)}  ${pad(Math.round(avg(T.map(t => t.dry))), 3)}  ${top(count(D.filter(d => d.when === 'night' || d.when === 'evac').map(d => d.by + (d.boss && d.boss.st ? ` (${d.boss.st})` : ''))), 4)}${dn ? `  · and ${dn} at dawn: ${top(count(D.filter(d => d.when !== 'night' && d.when !== 'evac').map(d => `${d.by} [${d.when} ${d.goal}]`)))}` : ''}`
    );
  }
}
const all = (k, f = () => true) => R.flatMap(r => r[k].filter(f).map(x => ({ ...x, skill: r.skill, seed: r.seed })));
console.log('\nsudden deaths (over 60% of their health gone in the last 1.5 s):');
for (const [k, n] of Object.entries(count(all('deaths', d => d.hp1 >= 0.6).map(d => `night ${d.w} ${d.by} / ${d.fatal ? `${d.fatal[0]} ${d.fatal[1]}` : d.last.slice(-1).map(h => h[2])}`))).sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${n}  ${k}`); // prettier-ignore

console.log('\nnothing on the screen for 5 s and more, by night and by what was going on:');
{
  const o = {};
  for (const q of all('quiet')) {
    const why = q.obj === 'training' ? 'training' : q.boss ? 'a boss about' : q.evac ? 'evac' : q.queue ? (q.lull ? 'between rushes' : q.rest ? "the director's breather" : 'more to come') : q.left <= 3 ? `last ${q.left || 'none'}` : 'the rest far off'; // prettier-ignore
    const k = `night ${pad(q.w, 2)} ${q.place} · ${why}${q.obj && q.obj !== 'training' ? ' · ' + q.obj : ''}`;
    (o[k] = o[k] || []).push(q.s);
  }
  for (const [k, v] of Object.entries(o).sort((a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0)).slice(0, 40)) console.log(`  ${k}: ${v.length} times, ${med(v).toFixed(0)} s (longest ${Math.max(...v).toFixed(0)})`); // prettier-ignore
}
console.log('\nmornings (median seconds in all, and of it with none of them about):');
for (const w of N) {
  const D = all('dawns', d => d.w === w);
  if (D.length) console.log(`  after night ${pad(w, 2)} ${D[0].place.padEnd(8)} ${pad(Math.round(med(D.map(d => d.s))), 4)} s (longest ${Math.round(Math.max(...D.map(d => d.s)))}), quiet ${Math.round(med(D.map(d => Object.values(d.calm).reduce((a, b) => a + b, 0))))} s · ${[...new Set(D.flatMap(d => Object.keys(d.line)))].map(k => `${k} ${Math.round(avg(D.map(d => d.line[k] || 0)))}`).join(', ')}`); // prettier-ignore
}
const shutIn = all('snags', q => (q.ways ?? 16) <= 3);
console.log(`\nshut in (three ways out of sixteen or fewer): ${shutIn.length ? '' : 'never'}`);
for (const q of shutIn) console.log(`  ${q.skill} ${q.seed} night ${q.w}${q.dawn ? ' dawn' : ''} ${q.place} ${q.x},${q.y}: ${q.s} s, ${q.ways} ways, ${q.near} on them`); // prettier-ignore
console.log(
  '\nwalked on the spot, by place (within 40 units of each other; mostly the bot making straight for something):'
);
{
  const C = [];
  for (const q of all('snags')) {
    const c = C.find(c => c.place === q.place && Math.hypot(c.x - q.x, c.y - q.y) < 40);
    if (c) c.q.push(q);
    else C.push({ place: q.place, x: q.x, y: q.y, q: [q] });
  }
  for (const c of C.sort((a, b) => b.q.length - a.q.length).slice(0, 25)) console.log(`  ${c.place} ${c.x},${c.y}: ${c.q.length} times, ${med(c.q.map(q => q.s)).toFixed(0)} s (longest ${Math.max(...c.q.map(q => q.s))}) ${top(count(c.q.map(q => `n${q.w}${q.dawn ? ' dawn ' + q.goal : ''}${q.near ? ' crowded' : ''}`)))}`); // prettier-ignore
}
console.log('\nnever ended:');
for (const s of all('stalls')) console.log(`  ${s.skill} ${s.seed} night ${s.w}${s.dawn ? ' dawn' : ''} ${s.place} at ${s.at}: could walk off ${s.ways.far.filter(f => f > 30).length} of 16 ways; left ${s.left.join('; ') || 'none'}; cars ${JSON.stringify(s.ways.cars)}; by it ${s.ways.things.join(', ')}; W ${JSON.stringify(JSON.parse(s.why.length < 4000 ? s.why : '{}').W ?? '')}`); // prettier-ignore
console.log('\njobs:');
{
  const o = {};
  for (const t of all('tries', t => t.obj && t.end === 'cleared')) (o[`night ${pad(t.w, 2)} ${t.obj}`] ??= []).push([t.skill, t.objOk]); // prettier-ignore
  for (const [k, v] of Object.entries(o).sort()) console.log(`  ${k}: ${SK.map(s => { const q = v.filter(x => x[0] === s); return `${s} ${q.filter(x => x[1]).length}/${q.length}`; }).join(', ')}`); // prettier-ignore
}
const errs = R.filter(r => r.errs.length || r.brk);
console.log(`\nerrors: ${errs.length ? errs.map(r => `${r.skill} ${r.seed}: ${r.brk || ''} ${r.errs.join(' | ')}`).join('\n  ') : 'none'}`); // prettier-ignore

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Fire Chief at the burnt station. Burning, bullets do next to nothing to him; put out with the hose he can be
// hurt, but no more than about a third of him each time, and then he's alight again: so it takes the hose three times at the
// least. Nearly dead, he stays out. His crew lie on the station's floor, and get up from there when he calls them, a
// few at a time, till there are none left. And once he's dead nobody tells you about the hose.
import { openGame, check } from './lib/harness.mjs';

export const name = 'The Fire Chief: burning, hosed down, alight again; his crew';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = {}; startPractice('chief'); __god();
    const out = { layout: GS.RUN.layout }, P = GS.P;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'cine') cineSkip(); if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.queue = []; if (each && each(i) === false) return; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    go(20, () => !GS.boss || GS.state === 'cine'); go(1);
    const E = GS.boss, crew = GS.crew.slice(); out.crew = crew.length;
    // (kept out of the way: only his own state is looked at)
    const far = () => { P.x = E.x + 500; P.y = 1250; E.stunT = 0; if (E.st !== 'roar') { E.st = 'move'; E.busyT = 0; } };
    const hit = d => { const a = E.hp; hurtEnemy(E, d, false, 1, 0, 1, 'bolt', E.x, E.y); return (a - E.hp) / E.maxHp; };
    out.burning = hit(E.maxHp * 0.5);
    // the hose, as often as it takes: all you can hit him with each time he's out
    out.cyc = [];
    for (let n = 0; n < 6 && !E.dead && E.dying === undefined; n++) {
      go(4, () => E.st === 'roar'); 
      let t = 0; go(5, () => { far(); douse(E, 1 / 60); t += 1 / 60; return !chiefOut(E); });
      const at = E.hp / E.maxHp; let took = 0, back = 0;
      go(24, i => { far(); if (E.dead || E.dying !== undefined || !chiefOut(E)) return false; took += hit(E.maxHp * 0.02); back = i / 60; });
      out.cyc.push([+t.toFixed(1), +at.toFixed(2), +took.toFixed(2), +back.toFixed(1)]);
    }
    out.dead = !!E.dead || E.dying !== undefined;
    // nobody on the radio about the hose, now
    GS.RUN.told = {}; const seen = []; go(20, () => { P.x = GS.hose.nx; P.y = GS.hose.ny; const r = document.getElementById('radio'); if (r) seen.push(r.textContent); }); out.said = [...new Set(seen)].filter(s => /fire hose at the burned/.test(s)).length;
    // another: he calls, and they get up from where they lay
    GS.meta.bossSeen = {}; startPractice('chief'); go(20, () => !GS.boss || GS.state === 'cine');
    const Q = GS.boss, L = GS.crew.slice(), was = new Map(L.map(e => [e, [e.x, e.y]])); let snap = 0, up = [];
    const step = n => { GS.enemies = GS.enemies.filter(e => e === Q || was.has(e)); out['call' + n] = crewCall(n); go(5, () => { P.x = 1430; P.y = 1300; Q.stunT = 9; for (const e of L) if (GS.enemies.includes(e) && !up.includes(e)) { up.push(e); snap = Math.max(snap, Math.hypot(e.x - was.get(e)[0], e.y - was.get(e)[1])); if (!(e.down > 0)) snap = 99; } }); };
    // put out, he's to be shot: the hose at your feet stays there; alight, you've got it as you go by
    const at = s => { const P = GS.P; let n = 0; go(s, () => { Q.stunT = Q.summonT = 9; Q.hp = Q.maxHp; if (!GS.hose.on) { P.x = GS.hose.nx; P.y = GS.hose.ny; } P.lastShotT = -9; if (GS.hose.on) n = 1; }); return n; };
    GS.enemies = [Q]; Q.x = GS.hose.nx + 60; Q.y = GS.hose.ny - 300; if (GS.hose.on) { P.hose.drop = true; go(0.1); }
    Q.out = false; out.had = at(1.5); putOut(Q, 1); out.let = !GS.hose.on; out.left = at(3); Q.out = false; out.grab = at(1.5); if (GS.hose.on) { P.hose.drop = true; go(0.1); }
    step(3); out.up3 = up.length; step(20); out.upAll = up.length === L.length && !GS.crew.length; out.none = crewCall(3); out.snap = +snap.toFixed(1); out.stood = up.filter(e => !(e.down > 0)).length;
    return JSON.stringify(out);
  })()`)
  );
  console.log(JSON.stringify(o));
  check(o.layout === 'motel', 'he is fought at the burnt station', o.layout);
  check(o.burning < 0.05, 'burning, he takes next to nothing', o.burning);
  check(
    o.cyc.every(c => c[2] < 0.38),
    'out, he loses about a third at most',
    JSON.stringify(o.cyc)
  );
  check(o.dead && o.cyc.length >= 3 && o.cyc.length <= 4, 'three times or so and he’s dead', o.cyc.length);
  check(
    !o.left && o.grab,
    'the hose is left lying while he’s out, and yours again when he burns',
    `${o.left} ${o.grab}`
  );
  check(o.had && o.let, 'his fire out, you let go of the hose by yourself', `${o.had} ${o.let}`);
  check(!o.said, 'nobody explains the hose once he’s dead', o.said);
  check(o.crew >= 6, 'his crew lie in the station', o.crew);
  check(o.up3 === 3 && o.upAll && !o.none, 'he calls and they get up, till there are none', JSON.stringify(o));
  check(o.snap < 3 && o.stood > 0, 'from where they lay', `${o.snap} ${o.stood}`);
  check(!errs.length, 'no errors', errs.join(' | ').slice(0, 300));
  await pg.close();
}

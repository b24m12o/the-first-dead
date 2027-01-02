/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The last landing and the way out, with two of your people: nobody gets in before it's on the ground, nothing is fired
// from it, in the air or down; they go in by its door, one at a time, and can't be walked through it; and then the last
// scene, watched or skipped: you in last, off it goes, the sun comes up, and the run ends won, its last line said once.
import { openGame, check } from './lib/harness.mjs';

export const name = 'evac: nobody aboard before it is down, nothing fired from it, and away';
const fr = `update(1/60); tickWorld(1/60); updateCamera(1/60); if (GS.state==='levelup') { GS.state='play'; $('levelup').hidden=true; } GS.P.hp = S.maxHp;`;
export async function run(b) {
  // a hot landing zone: coming down into a crowd the pilot pulls up and goes round, twice at most, then lands anyway
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const h = await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
      GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = 15; GS.nightLive = true; GS.nightDone = false; for (let i = 0; i < 30; i++) { ${fr} }
      startEvac(); GS.horde = null; const e = GS.evac; e.land = 10; const o = { gas: [], zUp: 0 };
      for (let i = 0; i < 60 * 70 && !e.down; i++) {
        GS.P.x = e.x - 200 * GK; GS.P.y = e.y; GS.queue = [];
        GS.enemies = GS.enemies.filter(z => z.lz);
        if (GS.enemies.length < HOT.n + 3) { const z = makeEnemy('skitter', e.x + rand(-40, 40) * GK, e.y + rand(-40, 40) * GK); z.emerge = 1; z.lz = [z.x, z.y]; z.hp = z.max = 1e6; }
        for (const z of GS.enemies) [z.x, z.y] = z.lz; // (held where they stand, in the ring)
        const n0 = e.ga?.n || 0;
        ${fr}
        if ((e.ga?.n || 0) > n0) o.gas.push(+e.t.toFixed(1));
        if (e.ga && e.t > e.ga.t + 4.5 && e.t < e.ga.t + 5) o.zUp = Math.max(o.zUp, e.z);
      }
      return Object.assign(o, { down: !!e.down, t: +e.t.toFixed(1) }); })()`);
    await pg.close();
    check(h.gas.length === 2, `wave-offs into a crowded landing zone: ${h.gas.length} (at ${h.gas.join(', ')} s)`);
    check(h.zUp > 180, `after waving off it didn't climb back out (${Math.round(h.zUp)} up 4.5 s on)`);
    check(h.down && h.t < 60, `it never set down after its two go-arounds (${h.t} s)`);
    check(!errs.length, 'page errors: ' + errs.join(' | '));
  }
  const out = [];
  for (const skip of [0, 1.3]) {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const o = await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const u = UP.find(u => u.id === 'buddy'); u.apply(); u.apply();
    GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = 15; GS.nightLive = true; GS.nightDone = false; for (let i = 0; i < 60; i++) { ${fr} }
    startEvac(); GS.horde = null; const e = GS.evac, o = { early: 0, shots: 0, two: 0, inside: 0 }; e.land = 14;
    const h0 = hurtEnemy; hurtEnemy = function (z, n, c, x, y, k, by) { if (by === 'gunner') o.shots++; return h0.apply(this, arguments); };
    // (getting in, as they're drawn: hips, head, hands and boots from one step to the next, and what the boots and the seat are on)
    o.jump = [0, '']; o.on = {}; const at0 = new Map();
    const limbs = () => { for (const q of [...(e.cab || []), GS.P]) { if (!q._lad || e.z > 0 || ${skip}) continue;
      fig3dFrame(); drawHero3D(q); const C = rowCopy(q); if (!C) continue;
      const at = b => [0, 1, 2].map(i => { const k = b * 12 + i * 4, r = C.rest[b]; return C.row[k] * r[0] + C.row[k + 1] * r[1] + C.row[k + 2] * r[2] + C.row[k + 3]; }), now = { hips: at(0), head: at(5), right: at(9), left: at(13), rightBoot: at(16), leftBoot: at(20) }, was = at0.get(q);
      if (was) for (const k in now) { const d = Math.hypot(...now[k].map((v, i) => v - was[k][i])); if (d > o.jump[0]) o.jump = [+d.toFixed(2), (q === GS.P ? 'your ' : 'their ') + k + ' at ' + (q.cabT || o.t || 0).toFixed(2)]; }
      at0.set(q, now);
      if (q !== GS.P) { if (q.cabT > 0.42 && q.cabT < 0.5) o.on.step = now.leftBoot[2]; if (q.cabT > 0.92 && q.cabT < 0.98) o.on.floor = now.rightBoot[2]; if (q.cabT >= q._bd.end) o.on.bench = now.hips[2]; } } };
    for (const q of GS.buddies) { q.x = e.x + 40 * GK; q.y = e.y + 130 * GK; } // (your people are at the landing zone with you: it's getting in that's under test, not their run to it)
    const z = makeEnemy('skitter', e.x + 220, e.y); z.emerge = 1; z.hp = z.max = 1e6; z.lz = [z.x, z.y]; // (one to shoot at, held where it stands)
    for (let i = 0; i < 60 * 40 && !e.ride; i++) {
      if (e.down) [GS.P.x, GS.P.y] = doorAt(e); else { GS.P.x = e.x; GS.P.y = e.y + 60; }
      GS.P.inv = 9; GS.enemies = GS.enemies.filter(q => q === z); [z.x, z.y] = z.lz; GS.queue = []; ${fr} limbs();
      if (!e.down && GS.RUN.aboard.length) o.early++;
      if ((e.cab || []).filter(b => b.cabT < 1).length > 1) o.two++;
      if (e.down) for (const q of GS.buddies) if (Math.abs(q.x - e.hx - 22) < 70 && Math.abs(q.y - e.hy) < 26) o.inside++;
      if (e.down && o.downZ === undefined) { o.downZ = e.z; o.ha = Math.abs(Math.sin(e.ha)); }
      if (GS.RUN.aboard.length === 1 && o.first === undefined) o.first = +(e.t - e.land).toFixed(2); }
    if (!e.ride) return { err: 'never took off' };
    Object.assign(o, { aboard: GS.RUN.aboard.length, top: 0, t: 0, back: 0, far: 0, scene: GS.state, lift: 0 });
    ticker('The scanner', 'a magnet'); // (the last thing the fight had to say)
    o.said = 0; const line = storyEnd()[1];
    let d0 = 0;
    for (let i = 0; i < 60 * 40 && GS.state === 'cine'; i++) { if (${skip} && o.t > ${skip}) { cineSkip(); break; } ${fr} limbs(); o.t += 1 / 60; if (GS.state !== 'cine') break; o.top = Math.max(o.top, e.z); const d = e.hx - e.x; if (d < d0 - 1) o.back++; d0 = Math.max(d0, d); o.lift = Math.max(o.lift, GS.P._lift || 0);
      if (GS.radioCur && GS.radioCur.t === line) o.said = 1; }
    return Object.assign(o, { state: GS.state, off: Math.round(d0), sun: GS.sunUp, hurt: GS.P.hp < S.maxHp, txt: $('wCrew').textContent, bars: document.body.classList.contains('cine'), tip: $('ticker').classList.contains('show') });
  })()`);
    await pg.close();
    const at = skip ? `skipped ${skip} s in: ` : '';
    check(!o.err, at + o.err);
    check(
      !o.early && o.downZ === 0,
      `somebody was aboard before it was down (${o.early} frames; down at ${o.downZ} up)`
    );
    check(o.ha < 0.03, `it should stand with its door to you: ${o.ha} off`);
    check(!o.two && !o.inside, `two at the door at once (${o.two} frames), or through its side (${o.inside})`);
    check(
      o.aboard === 2 && o.first >= 0,
      `both your people should be in: ${o.aboard}, the first ${o.first} s after it was down`
    );
    check(!o.shots, `the helicopter fired ${o.shots} rounds`);
    check(o.scene === 'cine' && o.state === 'won', `${at}the last scene was ${o.scene}, and it ended in ${o.state}`);
    check(!o.bars && !o.tip && (skip || o.sun === 1) && !o.hurt, `${at}what it left: ${JSON.stringify(o)}`);
    if (!skip) {
      check(
        o.jump[0] > 0.5 && o.jump[0] < 4.6,
        `getting in, nobody's hands or boots should jump: ${o.jump.join(' px, ')}`
      );
      check(
        Math.abs(o.on.step - 11.7) < 1.5 && Math.abs(o.on.floor - 16.4) < 1.5 && Math.abs(o.on.bench - 28.6) < 2,
        `a boot on the step, one on its floor, and down on the bench: ${JSON.stringify(o.on)}`
      );
      check(
        o.top > 150 && o.off > 400 && !o.back && o.t > 14 && o.t < 24,
        `it should lift off and go: ${JSON.stringify(o)}`
      );
      check(o.said && o.lift > 100, `you go up with it, and the radio has its say: ${JSON.stringify(o)}`);
    }
    check(/brought 2 people out/.test(o.txt) && !/door gun/i.test(o.txt), 'what the end screen says: ' + o.txt);
    check(!errs.length, 'page errors: ' + errs.join(' | '));
    out.push(o);
  }
  const [o] = out;
  return `the first in ${o.first} s after it was down, away in ${Math.round(o.t)} s, ${o.off} off`;
}

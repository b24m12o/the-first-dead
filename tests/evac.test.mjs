/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The last landing and the way out, with two of your people: nobody gets in before it's on the ground, nothing is fired
// from it, in the air or down, and with everybody aboard it goes, straight off, and the run ends won.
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
        if (GS.enemies.length < 12) { const z = makeEnemy('skitter', e.x + rand(-40, 40) * GK, e.y + rand(-40, 40) * GK); z.emerge = 1; z.lz = [z.x, z.y]; z.hp = z.max = 1e6; }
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
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const u = UP.find(u => u.id === 'buddy'); u.apply(); u.apply();
    GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = 15; GS.nightLive = true; GS.nightDone = false; for (let i = 0; i < 60; i++) { ${fr} }
    startEvac(); GS.horde = null; const e = GS.evac, o = { early: 0, shots: 0, by: [] }; e.land = 14;
    const h0 = hurtEnemy; hurtEnemy = function (z, n, c, x, y, k, by) { if (by === 'gunner') o.shots++; return h0.apply(this, arguments); };
    for (const q of GS.buddies) { q.x = e.x + 40 * GK; q.y = e.y + 30 * GK; } // (your people are at the landing zone with you: it's getting in that's under test, not their run to it)
    const z = makeEnemy('skitter', e.x + 220, e.y); z.emerge = 1; z.hp = z.max = 1e6; z.lz = [z.x, z.y]; // (one to shoot at, held where it stands)
    for (let i = 0; i < 60 * 40 && !e.ride; i++) { GS.P.x = e.x; GS.P.y = e.y; GS.P.inv = 9; GS.enemies = GS.enemies.filter(q => q === z); [z.x, z.y] = z.lz; GS.queue = []; ${fr}
      if (!e.down && GS.RUN.aboard.length) o.early++;
      if (e.down && o.downZ === undefined) o.downZ = e.z;
      if (GS.RUN.aboard.length === 1 && o.first === undefined) o.first = +(e.t - e.land).toFixed(2); }
    if (!e.ride) return { err: 'never took off' };
    Object.assign(o, { aboard: GS.RUN.aboard.length, top: 0, t: 0, back: 0 });
    let d0 = 0;
    mouse.down = true;
    for (let i = 0; i < 60 * 40 && GS.state === 'play'; i++) { GS.enemies = GS.enemies.filter(q => q === z); ${fr} o.t += 1 / 60; o.top = Math.max(o.top, e.z); const d = Math.hypot(e.hx - e.x, e.hy - e.y); if (d < d0 - 0.01) o.back++; d0 = d; }
    mouse.down = false;
    return Object.assign(o, { state: GS.state, off: Math.round(d0), txt: $('wCrew').textContent });
  })()`);
  await pg.close();
  check(!o.err, o.err);
  check(!o.early && o.downZ === 0, `somebody was aboard before it was down (${o.early} frames; down at ${o.downZ} up)`);
  check(
    o.aboard === 2 && o.first >= 0,
    `both your people should be in: ${o.aboard}, the first ${o.first} s after it was down`
  );
  check(!o.shots, `the helicopter fired ${o.shots} rounds`);
  check(o.state === 'won', `it ended in ${o.state}`);
  check(o.top > 200 && o.off > 400 && !o.back && o.t < 25, `it should lift off and go: ${JSON.stringify(o)}`);
  check(/brought 2 people out/.test(o.txt) && !/door gun/i.test(o.txt), 'what the end screen says: ' + o.txt);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `the first in ${o.first} s after it was down, away in ${Math.round(o.t)} s, ${o.off} off`;
}

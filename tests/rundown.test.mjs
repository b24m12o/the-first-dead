/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How Roadkill is beaten. On the run for the bridge (game/rundown.js): bullets do next to nothing and never kill it. Three
// times it gets in front and the truck stops; the parked car there, shot, screams; it goes into it head first and is
// stuck; the driver backs up and runs it over, a third of it each time, and the last time it's dead. Left standing, it
// works the truck over. On foot (actors/stuck.js): it's hurt while its head's in a car, by a third at the most each time.
import { openGame, check } from './lib/harness.mjs';

export const name = 'rundown: a car alarm, its antlers in the car, and the truck over it, three times';
export async function run(b) {
  const ride = async () => {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const o = await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
      const q = STOPS.findIndex(s => s.chase);
      GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); GS.luOpenT = 0;
      const fr = () => { GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
      GS.queue = []; GS.enemies.length = 0; GS.wave = STOPS[q].to; GS.nightLive = true; GS.nightDone = false; nightCleared();
      for (let i = 0; i < 180; i++) { GS.enemies.length = 0; fr(); }
      GS.truck = null; callTruck(true);
      const T = GS.truck; for (let i = 0; i < 180; i++) { GS.enemies.length = 0; fr(); }
      { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; }
      for (let i = 0; i < 480 && !GS.P.ride; i++) fr();
      const C = GS.RUN.chase, r = T.ride; if (!C) return { err: 'no chase' };
      if (r.block) r.block.hp = 0;
      for (let i = 0; i < 900 && !(GS.boss && GS.boss.chase); i++) fr();
      const B = GS.boss, o = { n: C.stands.length, runs: [], hpT: [] }; if (!B) return { err: 'it never came' };
      // how it came on: through the car parked for it, which is on its roof and alight, and it's stood looking at the truck
      if (GS.gate) { const c = GS.gate.car; o.gate = [+(c.roll || 0).toFixed(1), c.fire, Math.round(Math.hypot(c.x - T.x, c.y - T.y)), +Math.abs(angDiff(B.a, Math.atan2(T.y - B.y, T.x - B.x))).toFixed(1)]; }
      const hit = d => { const hp = B.hp; hurtEnemy(B, d, false, 0, 0, 0, 'bolt', B.x, B.y); return hp - B.hp; };
      o.bullet = hit(1000) / 1000; for (let i = 0; i < 200; i++) hit(20000); o.shot = B.hp / B.maxHp; o.alive = !B.dead;
      const only = C.stands.map(k => k.car);
      // a round at the car strikes it from wherever it comes, whichever way it's parked
      { const c = only[0], X = [c.x, c.y, c.a], held = c.held; c.held = true; c.hasAlarm = false; o.wide = 0;
        for (let k = 0; k < 60; k++) { c.x = X[0] + (k % 7) * 5; c.y = X[1] + (k % 5) * 6; c.a = k * 0.37; seatCar(c); c.holes = [];
          const a = k * 1.3, P = [c.x + Math.cos(a) * 70, c.y + Math.sin(a) * 70]; let x = P[0], y = P[1]; if (solidPt(x, y)) continue;
          for (let g = 0; g < 40 && !solidPt(x, y); g++) { x -= Math.cos(a) * 7; y -= Math.sin(a) * 7; }
          if (!inCarPt(x, y, 1) || carHere(x, y, 1) !== c) continue;
          impact(x + Math.cos(a) * 6, y + Math.sin(a) * 6, { vx: -Math.cos(a) * 500, vy: -Math.sin(a) * 500, dmg: 1 }); if (!c.holes.length) o.wide++; }
        [c.x, c.y, c.a] = X; c.held = held; c.holes = []; seatCar(c); }
      for (let n = 0; n < o.n; n++) {
        const K = C.stands[n], c = K.car, g = { };
        for (let i = 0; i < 60 * 25 && !C.hold; i++) { T.hp = T.max; fr(); }
        g.held = C.hold; g.mark = baitMark() === c; g.live = only.filter(k => k.hasAlarm).length;
        // the first time, nobody shoots the car: it comes to the front, and the truck pays for it
        if (!n) { T.hp = T.max; const s0 = r.s; for (let i = 0; i < 60 * 9; i++) fr(); o.left = T.hp / T.max; o.stands = C.hold && Math.abs(r.s - s0) < 30; }
        for (let i = 0; i < 3; i++) damageCar(c, 60); // (rounds into it: the alarm, and it's not blown up by them)
        g.alarm = c.alarm > 0; g.whole = !c.dead && !c.fire;
        const st = new Set(); let back = 1e9, s1 = r.s;
        for (let i = 0; i < 60 * 14 && !K.done; i++) { T.hp = T.max; fr(); st.add(B.st); back = Math.min(back, r.s - s1); }
        g.st = [...st].join(); g.back = back; g.over = K.done; g.hp = B.dead ? 0 : B.hp / B.maxHp; g.dead = B.dead;
        let roll = 0, up = 0; for (let i = 0; i < 60 * 5 && (B.tum || C.body); i++) { T.hp = T.max; if (B.tum) { roll = Math.max(roll, B.tum.roll); up = Math.max(up, B.tum.z); } fr(); if (B.dead && !C.body) break; }
        g.roll = roll; g.up = up; g.after = B.st; o.runs.push(g);
      }
      o.riding = GS.P.ride; o.dead = B.dead; o.done = !!C.done; const s2 = r.s; for (let i = 0; i < 60; i++) fr(); o.rolls = r.s - s2 > 20 || r.out;
      return o; })()`);
    await pg.close();
    return { o, errs };
  };
  const foot = async () => {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const o = await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { roadkill: 1 }; startPractice('roadkill'); __god();
      const P = GS.P, o = {}, st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); P.hp = S.maxHp; } };
      for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
      const q = GS.boss; for (let i = 0; i < 600 && (q.emerge < 1 || q.st !== 'move'); i++) st(1);
      const hit = d => { const hp = q.hp; hurtEnemy(q, d, false, 0, 0, 0, 'bolt', q.x, q.y); return hp - q.hp; };
      const car = cars.filter(c => baitCar(c) && !c.police && Math.hypot(c.x - P.x, c.y - P.y) < 500).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0];
      if (!car) return { err: 'no car near' };
      q.sign = true; o.free = hit(100) / 100;
      // one screams: it goes for it, and is stuck in the first it meets
      startAlarm(car); q.baitT = 0; let t = 0; for (; t < 60 * 15 && q.st !== 'stuck'; t++) { q.tailT = 9; q.busyT = Math.min(q.busyT, 3); st(1); }
      o.stuck = q.st === 'stuck'; if (!o.stuck) return o;
      const c = q.hook.car, hp0 = q.hp; o.in = Math.round(Math.hypot(c.x - q.x, c.y - q.y));
      o.open = hit(100) / 100; for (let i = 0; i < 50; i++) hit(5000); o.took = (hp0 - q.hp) / q.maxHp; o.alive = !q.dead;
      for (let i = 0; i < 20; i++) damageCar(c, 500); o.whole = !c.dead;
      for (t = 0; t < 60 * 8 && q.st === 'stuck'; t++) st(1); o.outT = t / 60; o.fire = !!c.fire; o.spent = !baitCar(c); o.again = hit(100) / 100;
      // the last third of it can go in one
      q.hp = q.maxHp * 0.3; q.ph = 2; const d = cars.find(k => baitCar(k)); if (d) { q.st = 'move'; q.x = d.x - 60; q.y = d.y; stickIn(q, d, 3, false); for (let i = 0; i < 50; i++) hit(5000); o.dead = q.dead; }
      return o; })()`);
    await pg.close();
    return { o, errs };
  };
  const [R, F] = await Promise.all([ride(), foot()]),
    { o } = R,
    f = F.o,
    s = JSON.stringify(o),
    fs = JSON.stringify(f);
  check(!o.err, o.err);
  check(o.n >= 2, `cars by the road to run it down by: ${s}`);
  check(
    !o.gate || (o.gate[0] === 3.1 && o.gate[1] && o.gate[2] > 90 && o.gate[3] < 0.5),
    `it came on through the parked car, which is on its roof, burning, clear of the truck, and it faces you: ${s}`
  );
  check(o.bullet < 0.1 && o.alive && o.shot > (o.n - 1) / o.n, `bullets do next to nothing to it on the road: ${s}`);
  check(o.wide === 0, `a round at a car parked at an angle should strike it: ${o.wide} of 60 didn't`);
  check(o.stands && o.left < 0.95, `left standing there it works the truck over: ${s}`);
  for (const g of o.runs) {
    check(g.held && g.mark && g.live === 1, `it stands in the road, and the one car is marked: ${s}`);
    check(g.alarm && g.whole, `shot, the car screams and stays whole: ${s}`);
    check(/hook/.test(g.st) && /stuck/.test(g.st) && g.back < -50 && g.over, `it's stuck in it, he backs up and runs it over: ${s}`); // prettier-ignore
    check(g.roll > 3 && g.up > 15, `thrown, over and over: ${s}`);
  }
  check(
    o.runs.every((g, i) => Math.abs(g.hp - (o.n - 1 - i) / o.n) < 0.02),
    `an even share of it each time: ${s}`
  );
  check(o.runs.slice(0, -1).every(g => !g.dead) && o.dead && o.done && o.riding === 'truck' && o.rolls, `dead at the last, and on to the bridge: ${s}`); // prettier-ignore
  check(!f.err, f.err);
  check(f.free < 0.2 && f.stuck, `on foot, hard until it's in a car: ${fs}`);
  check(f.open > f.free * 4 && f.took > 0.25 && f.took < 0.36 && f.alive, `then open, for a third of it: ${fs}`);
  check(f.whole && f.outT < 7 && f.fire && f.spent && f.again < 0.2, `out again, the car alight, and hard once more: ${fs}`); // prettier-ignore
  check(f.dead, `the last of it goes while it's in one: ${fs}`);
  check(!R.errs.length && !F.errs.length, [...R.errs, ...F.errs].join('; '));
  return `${o.n} times over; truck ${Math.round(o.left * 100)}% after 9 s of it left standing; on foot ${Math.round(f.took * 100)}% a time`;
}

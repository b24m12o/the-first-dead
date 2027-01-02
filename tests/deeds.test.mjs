/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What you do on the way, and what comes of it (game/deeds.js): each of the five done, and each left, at the dawn it's
// asked; that it's in the save; and that the nights after answer it. On several layouts of each place, since the streets
// are laid out afresh: the way in, the thing itself and the way on must be somewhere you can walk to.
import { openGame, check } from './lib/harness.mjs';

export const name = 'deeds: five choices on the road, and what comes of them';
// the dawn after night w at stop id, a run of its own
const setup = (id, w, deeds = '{}') => `initAudio(); GS.meta.tutDone = true; begin(false); __god(); GS.RUN.tut = null;
  { const q = STOPS.findIndex(s => s.id === '${id}'); GS.RUN.stop = q; GS.RUN.layout = '${id}'; GS.RUN.district = STOPS[q].map; GS.RUN.deeds = ${deeds}; newRun(); placeArrival(); }
  GS.state = 'play'; GS.enemies.length = 0; GS.queue = ['skitter']; GS.spawnT = 1e9; GS.wave = ${w}; GS.nightLive = true; GS.nightDone = false;
  const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } update(1/60); tickWorld(1/60); GS.P.hp = S.maxHp; } };
  const at = (x, y, n = 1) => { for (let i = 0; i < n; i++) { GS.P.x = x; GS.P.y = y; GS.P.vx = GS.P.vy = 0; fr(1); } };
  const dawn = () => { GS.nightDone = false; nightCleared(); GS.nightLive = false; };
  const kill = () => { for (const e of GS.enemies) if (e !== (GS.deed && GS.deed.clerk)) e.dead = true; };
  const marks = () => markerList().map(m => m.label), said = l => GS.radioQ.some(q => q.t === l) || !!(GS.radioCur && GS.radioCur.t === l);`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const go = async code => JSON.parse(await ev(`(() => { const o = {}; ${code} return JSON.stringify(o); })()`));

  // Main Street: chained till it's asked for; then a few rounds, an alarm, the ones inside, and the cooler
  for (let k = 0; k < 3; k++) {
    const r =
      await go(`${setup('main', 2)} const E = GS.deed; o.has = !!E && E.k === 'shop'; if (!o.has) return JSON.stringify(o);
      at(P.x, P.y, 5); o.sealed = !!grid[Math.floor(E.door.y / TILE) * MW + Math.floor(E.door.x / TILE)];
      const tx = Math.floor(E.door.x / TILE), ty = Math.floor(E.door.y / TILE); deedShot(tx, ty, { dmg: 99 }); o.byNight = E.st;
      dawn(); fr(5); o.asked = GS.RUN.deeds.insulin; o.said = said(RADIO.deed.insulin); o.first = ((GS.radioT > 0 && GS.radioCur) || GS.radioQ[0] || {}).t === RADIO.deed.insulin; o.mark = marks().includes('PHARMACY');
      o.can = reachPt(E.door.x, E.door.y + TILE); const n0 = GS.enemies.length;
      for (let i = 0; i < 9 && E.st === 'shut'; i++) deedShot(tx, ty, { dmg: 16 }); at(E.door.x, E.door.y + 60, 3);
      o.st = E.st; o.open = !grid[ty * MW + tx]; o.inside = GS.enemies.filter(e => e.y < E.door.y && e.y > E.h.y * TILE).length; o.rung = !!E.rung;
      o.way = !solidPt(E.item.x, E.item.y); o.mark2 = marks().includes('INSULIN'); at(E.item.x, E.item.y, 4); o.got = GS.RUN.deeds.insulin; fr(60 * 13); o.came = GS.enemies.length - n0;
      o.save = JSON.parse(localStorage.getItem('rr_run')).RUN.deeds.insulin; o.steel = deedSteel(); o.road = roadSoFar().map(q => q[1]);
      GS.RUN.moveOut = 'foot'; deedsLeave(); o.after = GS.RUN.deeds.insulin;`);
    check(r.has && r.sealed && r.byNight === 'shut', `the pharmacy should be chained shut: ${JSON.stringify(r)}`);
    check(
      r.asked === 'asked' && r.said && r.first && r.mark && r.can,
      `the dawn asks for it, and says where: ${JSON.stringify(r)}`
    );
    check(r.st === 'open' && r.open && r.inside >= 3 && r.rung && r.way, `the chain, the alarm, the dead inside: ${JSON.stringify(r)}`); // prettier-ignore
    check(r.mark2 && r.got === 'got' && r.save === 'got' && r.after === 'got' && r.came >= 10, `picked up, and kept: ${JSON.stringify(r)}`); // prettier-ignore
    check(r.steel > 1.2 && r.road.length === 1, `and the truck is the stronger for it: ${JSON.stringify(r)}`);
  }
  const left =
    await go(`${setup('main', 2)} dawn(); fr(5); deedsLeave(); o.st = GS.RUN.deeds.insulin; o.steel = deedSteel(); o.road = roadSoFar().map(q => q[1]); GS.wave = 9;
    { const q = 4; GS.RUN.stop = q; GS.RUN.layout = 'quarry'; GS.RUN.district = STOPS[q].map; newRun(); GS.state = 'play'; GS.wave = 9; GS.nightLive = true; dawn(); GS.enemies.length = 0; fr(60 * 8); } o.lost = said(RADIO.deed.driverLost); o.ok = said(RADIO.deed.driverOk);`);
  check(left.st === 'left' && left.steel === 1 && left.lost && !left.ok, `left, he dies: ${JSON.stringify(left)}`);
  // closed and come back to at that dawn: it's still asked, the chain still on
  const back = await go(
    `${setup('main', 2)} dawn(); fr(3); const d = JSON.parse(localStorage.getItem('rr_run')); GS.RUN = { ...d.RUN, resumed: true }; newRun(); restoreRun(d); GS.state = 'play'; resumeDawn(); fr(3); o.ask = !!(GS.deed && GS.deed.ask); o.st = GS.deed && GS.deed.st; o.mark = marks().includes('PHARMACY'); o.deed = GS.RUN.deeds.insulin;`
  );
  check(
    back.ask && back.st === 'shut' && back.mark && back.deed === 'asked',
    `on a Continue it is asked again: ${JSON.stringify(back)}`
  );
  const win = await go(`${setup('main', 1)} const E = GS.deed, w = E.wins[0]; o.wins = E.wins.length; at((E.h.x + 2) * TILE, (E.h.y + 2.5) * TILE, 10); o.st = E.st; o.open = !E.door.locked && !grid[Math.floor(E.door.y / TILE) * MW + Math.floor(E.door.x / TILE)];`); // prettier-ignore
  check(win.st === 'open' && win.open, `in through a window at night, the door is no trap: ${JSON.stringify(win)}`);

  // the fuel truck: two cans, each with its few dead; and fewer to find at the quarry
  for (let k = 0; k < 3; k++) {
    const r =
      await go(`${setup('gas', 6)} const c = tanker(); o.has = !!c; if (!c) return JSON.stringify(o); let s = null;
      for (let r = 30; r <= DEED.canNear && !s; r += 6) for (let a = 0; a < 6.28 && !s; a += 0.3) { const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; if (standable(x, y, P.r) && reachPt(x, y)) s = [x, y]; }
      o.spot = !!s; if (!s) return JSON.stringify(o); at(...s, 30); o.mark = marks().find(l => /CAN/.test(l)); o.t = 0; while (!(GS.RUN.deeds.cans >= 2) && o.t < 60 * 20) { at(...s, 1); o.t++; } o.cans = GS.RUN.deeds.cans; o.dead = GS.enemies.length;
      at(...s, 60 * 6); o.more = GS.RUN.deeds.cans; o.whole = !c.dead;`);
    check(r.has && r.spot && r.cans === 2 && r.more === 2 && r.dead >= 5 && r.whole, `two cans from the fuel truck: ${JSON.stringify(r)}`); // prettier-ignore
  }
  const q = await go(`${setup('quarry', 9, '{ cans: 2, insulin: "got" }')} dawn(); GS.enemies.length = 0; fr(60 * 8); o.ok = said(RADIO.deed.driverOk); fr(60 * 8); const T = GS.truck; o.garage = !!(T && T.garage); o.fuel = T.fuel; o.left = truckCans().length; o.back = P.cans; o.rigs = GS.RUN.traps && GS.RUN.traps.rig; o.charges = GS.RUN.deeds.charges; o.shots = GS.RUN.shots;
    giveTraps({ rig: 1 }); o.kept = GS.RUN.traps.rig; startChase({}); const t2 = { hp: 1 }; startChase(t2); o.hp = t2.hp / CHASE.hp;`); // prettier-ignore
  check(q.ok && q.fuel === 2 && q.left === 1 && q.back === 2, `two cans are two fewer to find: ${JSON.stringify(q)}`);
  check(q.rigs >= 3 && q.charges === 3 && q.shots === 3 && q.kept === q.rigs, `the charges come with you: ${JSON.stringify(q)}`); // prettier-ignore
  check(q.hp > 1.3, `and the truck has its steel: ${JSON.stringify(q)}`);

  // the Starlite: the clerk, the key, the door; or nobody comes
  for (let k = 0; k < 3; k++) {
    const r =
      await go(`${setup('motel', 8)} dawn(); fr(30); const E = GS.deed; o.has = !!E && E.k === 'knock'; if (!o.has) return JSON.stringify(o);
      o.clerk = !E.clerk.dead && reachPt(E.clerk.x, E.clerk.y); o.marks = marks(); o.shut = !!grid[Math.floor(E.door.y / TILE) * MW + Math.floor(E.door.x / TILE)];
      fr(60 * 14); o.drawn = GS.enemies.filter(e => e.lure === E.lure).length; o.hp = Math.round(E.hp); o.near = GS.enemies.filter(e => Math.hypot(e.x - E.door.x, e.y - E.door.y) < 100).length;
      at(E.door.x, E.door.y + 40, 20); o.noKey = E.st; kill(); E.clerk.dead = true; fr(3); o.key = !!E.key; at(E.key.x, E.key.y, 3); o.got = E.key.got; const n = GS.buddies.length, hp = S.maxHp;
      at(E.door.x, E.door.y + 40, 3); o.st = E.st; o.joined = GS.buddies.length - n; o.nm = GS.RUN.deeds.knock.who.nm; o.with = GS.buddies.some(b => b.nm === o.nm); o.hp15 = S.maxHp - hp; fr(30); o.open = !grid[Math.floor(E.door.y / TILE) * MW + Math.floor(E.door.x / TILE)];`);
    check(r.has && r.clerk && r.shut && r.marks.includes('KNOCKING'), `someone is knocking: ${JSON.stringify(r)}`);
    check(r.drawn >= 6 && r.hp < 100 && r.hp > 25 && r.noKey === 'shut', `and the dead go to it: ${JSON.stringify(r)}`);
    check(r.key && r.got && r.st === 'open' && r.joined === 1 && r.with && r.hp15 === 15 && r.open, `let out, they join you: ${JSON.stringify(r)}`); // prettier-ignore
  }
  // with the team full, whoever's in the room comes out of it and walks off, and only then does the radio have them
  const full = await go(`${setup('motel', 8)} while (GS.buddies.length < 3) { const s = Object.assign(makeSurvivor(GS.P.x, GS.P.y), { a: 0, cd: 0, aim: 0, look: 1, tint: [1, 1, 1] }); budSetup(s, { nm: 'B' + GS.buddies.length, tr: 'cop' }); GS.buddies.push(s); }
    dawn(); fr(30); const E = GS.deed, p = knocker(); o.room = !!p && Math.hypot(p.x - E.door.x, p.y - E.door.y) < 90 && p.y < E.door.y; kill(); E.clerk.dead = true; fr(3); at(E.key.x, E.key.y, 3); cam.x = E.door.x - viewW / 2; cam.y = E.door.y - viewH / 2; at(E.door.x, E.door.y + 40, 3); o.st = E.st; o.same = knocker() === p; o.n = GS.buddies.length;
    let w = [p.x, p.y], t = 0; o.step = 0; while (knocker() && t++ < 60 * 40) { kill(); at(E.door.x - 60, E.door.y + 60, 1); cam.x = E.door.x - viewW / 2; cam.y = E.door.y - viewH / 2; o.step = Math.max(o.step, Math.hypot(p.x - w[0], p.y - w[1])); w = [p.x, p.y]; } o.gone = !knocker(); o.far = Math.round(Math.hypot(p.x - E.door.x, p.y - E.door.y)); o.t = Math.round(t / 60);`); // prettier-ignore
  check(full.room && full.st === 'open' && full.same && full.n === 3 && full.step < 8 && full.gone && full.far > 150, `a full team: they walk off by themselves: ${JSON.stringify(full)}`); // prettier-ignore
  const no = await go(`${setup('motel', 8)} dawn(); fr(5); const E = GS.deed, nm = E.who.nm; let t = 0; while (E.st === 'shut' && t++ < 60 * 150) at(40 * TILE, 27 * TILE, 1); o.t = Math.round(t / 60); o.st = E.st; o.lost = (GS.RUN.lost || []).includes(nm); o.turned = (GS.RUN.turned || []).filter(q => q.nm === nm).map(q => q.at); deedsLeave(); o.once = GS.RUN.lost.filter(n => n === nm).length; o.road = roadSoFar().map(q => q[1]);`); // prettier-ignore
  check(no.st === 'broken' && no.t >= 25 && no.lost && no.turned[0] === 'The Starlite Motel' && no.once === 1, `nobody came, and they turn: ${JSON.stringify(no)}`); // prettier-ignore
  const go2 = await go(
    `${setup('motel', 8)} dawn(); fr(5); const nm = GS.deed.who.nm; deedsLeave(); o.st = GS.RUN.deeds.knock.st; o.turned = (GS.RUN.turned || []).some(q => q.nm === nm);`
  );
  check(go2.st === 'lost' && go2.turned, `walked away from, the same: ${JSON.stringify(go2)}`);

  // the bridge: up behind you and staying up; or down, and a crate for it
  const up =
    await go(`${setup('bridge', 12)} GS.span.rest = 30; dawn(); fr(200); const B = GS.span; o.asked = GS.RUN.deeds.bridge; o.road = roadOutLive(); o.mark = marks().find(l => /RAISE/.test(l)); o.can = reachPt(B.x, B.y + 26);
    at(B.x, B.y + 26, 100); o.stay = !!B.stay; o.deed = GS.RUN.deeds.bridge; o.st0 = B.st; at((SPAN.x1 + 6) * TILE, 30.5 * TILE, 60 * 8); o.st = B.st; o.open = spanOpen(); at((SPAN.x1 + 6) * TILE, 30.5 * TILE, 60 * 25); o.later = B.st; o.strays = GS.enemies.filter(e => e.x > SPAN.cx).length; o.out = reachPt(GS.roadOut.x, GS.roadOut.y); deedsLeave(); o.kept = GS.RUN.deeds.bridge; o.fewer = deedFewer();
    GS.wave = 13; const len = n => { let s = 0; for (let i = 0; i < 40; i++) s += buildWave(14).length; return s / 40; }; const a = len(); GS.RUN.deeds.bridge = 'down'; o.k = a / len();`);
  check(up.asked === 'asked' && up.road && up.mark && up.can && up.stay && up.deed === 'up' && up.st0 === 'down', `the box asks at the dawn: ${JSON.stringify(up)}`); // prettier-ignore
  check(up.st === 'open' && up.later === 'open' && up.open && up.out && up.kept === 'up', `it goes up once you're over, for good: ${JSON.stringify(up)}`); // prettier-ignore
  check(up.k > 0.65 && up.k < 0.85, `fewer on the hill: ${JSON.stringify(up)}`);
  const down = await go(`${setup('bridge', 12)} dawn(); fr(30); deedsLeave(); o.st = GS.RUN.deeds.bridge; const d = GS.RUN.deeds; { GS.RUN.stop = 7; GS.RUN.layout = 'hospital'; GS.RUN.district = STOPS[7].map; newRun(); GS.state = 'play'; GS.wave = 14; GS.nightDone = true; GS.nightLive = false; GS.interT = 60; deedsArrive(); }
    fr(60 * 9 + 30); const c = GS.crates.find(c => c.gift); o.crate = !!c; if (c) { for (let i = 0; i < 60 * 20 && !c.open; i++) at(c.x, c.y, 1); o.open = c.open; } fr(3); o.gift = d.gift; o.end = GS.RUN.deeds === d;`); // prettier-ignore
  check(down.st === 'down' && down.crate && down.open && down.gift === 1, `down, they leave you something: ${JSON.stringify(down)}`); // prettier-ignore

  // not in Horde Mode, nor in a practice
  const hm = await go(
    `${setup('main', 2)} GS.RUN.hm = true; newRun(); o.none = GS.deed === null; o.cans = deedCans(); o.road = roadSoFar().length;`
  );
  check(hm.none && !hm.cans && !hm.road, `only on the road: ${JSON.stringify(hm)}`);
  await pg.close();
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return 'the medicine, the fuel, the knocking, the bridge and the charges, done and left';
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Every place has a road out of it at each end (world/edge.js): no wall across it, a checkpoint with a gap wide enough
// for the truck, the road painted on past it. The truck leaves through the gap and the barricades go with it; on foot
// you push them round and walk out (game/passage.js). And nothing stands across the way in or out
import { openGame, check } from './lib/harness.mjs';

export const name = 'edge: the road runs on out of every place, and the truck leaves by it';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; GS.meta.bossSeen = { ...GS.meta.bossSeen, 'at-quarry': 1, 'at-hospital': 1 }; __god(); const out = { places: [] };
    const wait = () => { GS.luOpenT = 0; };
    for (let q = 0; q < STOPS.length; q++) {
      if (q) { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait(); }
      const p = { id: STOPS[q].id }; out.places.push(p);
      for (const side of ['w', 'e']) {
        const m = roadMouth(side); if (!m) { p[side] = 'no road'; continue; }
        const x = side === 'w' ? 80 : WW - 80, D = GS.decor.filter(d => d.edge === side && Math.abs(d.y - m.c) < 170);
        // the gap: nothing but the barricades within a truck's half width of the road's middle
        const jam = D.filter(d => d.kind === 'jersey' && Math.abs(d.y - m.c) < 24 + 26);
        p[side] = [D.filter(d => d.kind === 'horse').length, jam.length, D.every(d => Number.isFinite(d.x) && Math.abs(d.x - x) < 60), !!ROAD[Math.floor(m.c / TILE) * MW + (side === 'w' ? 0 : MW - 1)]];
      }
    }
    // the truck, out through it
    GS.queue = []; GS.enemies.length = 0; GS.wave = 7; const P = GS.P;
    const q = STOPS.findIndex(s => s.id === 'clinic'); GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait(); GS.queue = []; GS.enemies.length = 0; GS.nightLive = false; GS.nightDone = true; GS.interT = 999;
    const fr = () => { P2().hp = S.maxHp; GS.enemies.length = 0; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); }, P2 = () => GS.P;
    fr(); callTruck(); const T = GS.truck; T.dry = false; T.crank = 0.05; let k = 0; while (!T.parked && k++ < 900) fr();
    const w = wayOut(); GS.P.x = w.x; GS.P.y = w.y; k = 0; while (!T.ride && k++ < 900) fr();
    const side = T.ride.path.pts ? 0 : 0; void side; k = 0; let last = 0; const m = [roadMouth('w'), roadMouth('e')];
    while (GS.state === 'play' && k++ < 60 * 90) { fr(); last = [T.x, T.y]; }
    const e = last[0] > WW / 2 ? 'e' : 'w', M = roadMouth(e);
    out.truck = { state: GS.state, x: Math.round(e === 'e' ? WW - last[0] : last[0]), off: Math.round(Math.abs(last[1] - M.c)), gone: GS.decor.filter(d => d.kind === 'horse' && d.edge === e && d.gone).length }; void m;
    travelStep(); wait();
    // on foot, out of every place you walk from: up the road with your people, and from the gap on it's done for you. The
    // barricades pushed round, all of you through, the place gone; and in at the next one's west side the same way, on open ground
    out.foot = [];
    for (let q = 0; q < STOPS.length; q++) {
      if (STOPS[q].leave !== 'foot') continue;
      if (q) { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); } else { GS.RUN.stop = 0; GS.RUN.layout = 'main'; GS.RUN.district = STOPS[0].map; newRun(); GS.state = 'play'; placeArrival(); }
      wait(); GS.queue = []; GS.later.length = 0; GS.nightLive = false; GS.nightDone = true; GS.interT = 999; GS.RUN.moveOut = 'foot'; GS.wave = STOPS[q].to;
      const o = { id: STOPS[q].id }, m = roadMouth('e'); out.foot.push(o);
      for (let i = 0; i < 300 && passing(); i++) fr();
      GS.buddies = ['Priya', 'Dale'].map(nm => { const s = Object.assign(makeSurvivor(P2().x, P2().y), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm, tr: PEOPLE8[nm].tr }); return s; });
      o.txt = ROAD_TO_AT && ROAD_TO_AT.txt; o.clear = [-40, 0, 40].every(v => [30, 90, 150, 210].every(u => !blockPt(WW - 80 - u, m.c + v)));
      markRoadOut(); o.reach = !solidPt(GS.roadOut.x, GS.roadOut.y); GS.P.x = WW - 200; GS.P.y = m.c + 30; GS.buddies.forEach((b, i) => { b.x = WW - 230 - i * 20; b.y = m.c; });
      keys.add('d'); let t = 0, began = -1, last = null; for (; t < 600 && GS.state === 'play'; t++) { fr(); if (began < 0 && passing()) began = t; if (GS.state === 'play') last = [WW - GS.P.x, ...GS.buddies.map(b => WW - b.x)].map(Math.round); } keys.clear();
      o.took = +((t - began) / 60).toFixed(2); o.end = GS.state; o.last = last;
      o.gap = Math.round(Math.min(...GS.decor.filter(d => d.kind === 'horse' && d.edge === 'e' && Math.abs(d.c - m.c) < 90).map(d => Math.min(...[-1, 1].map(k => Math.abs(d.y + k * 21 * Math.sin(d.a) - m.c))))));
      GS.buddies = []; travelStep(); wait(); GS.queue = []; const x0 = GS.P.x; let n = 0; for (; n < 400 && passing(); n++) fr();
      o.in = [Math.round(x0), Math.round(GS.P.x), +(n / 60).toFixed(2), solidPt(GS.P.x, GS.P.y), GS.P.busy];
    }
    return JSON.stringify(out);
  })()`)
  );
  for (const p of o.places)
    for (const s of ['w', 'e'])
      check(
        Array.isArray(p[s]) && p[s][0] === 2 && p[s][1] === 0 && p[s][2] && p[s][3],
        `${p.id}, ${s === 'w' ? 'west' : 'east'}: a checkpoint with a way through, the road on past it (${JSON.stringify(p[s])})`
      );
  check(o.truck.x < 40 && o.truck.off < 26, `the truck leaves down the road (${JSON.stringify(o.truck)})`);
  check(o.truck.gone === 2, `through the barricades (${o.truck.gone})`);
  check(o.foot.length === 4, `four places are left on foot (${o.foot.length})`);
  for (const f of o.foot) {
    check(f.txt && f.clear && f.reach, `${f.id}: where the road goes written on it, and nothing in the way: ${JSON.stringify(f)}`); // prettier-ignore
    check(f.end === 'travel' && f.took > 1 && f.took < 2.6, `${f.id}: from the gap you walk on out, a second or two of it: ${JSON.stringify(f)}`); // prettier-ignore
    check(f.last.every(v => v < 80) && f.gap > 24, `${f.id}: all of you through, the barricades pushed clear: ${JSON.stringify(f)}`); // prettier-ignore
    check(f.in[0] < 80 && f.in[1] > 100 && f.in[2] < 3 && !f.in[3] && !f.in[4], `${f.id}: and in at the next place: ${JSON.stringify(f)}`); // prettier-ignore
  }
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.places.length} places, a road out at both ends; the truck out at ${o.truck.x} px from the end, ${o.truck.off} px off its middle`;
}

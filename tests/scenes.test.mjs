/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The story's scenes (game/story-scenes.js): each plays by itself and gives the game back as it should be, watched to
// the end or skipped at any moment; the opening comes once; and what the driver's scene shows is there after it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'story: the opening, and what came of the driver';
const kit = `const fr = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } zoomK(cineZoom(1/60)); update(1/60); tickWorld(1/60); updateCamera(1/60); GS.P.hp = S.maxHp; } };
  const said = l => GS.radioQ.some(q => q.t === l) || !!(GS.radioCur && GS.radioCur.t === l);
  // (the hands, and what's in them, from one step to the next: a move, never a jump)
  let was = null, jump = [0, ''], wave = [0, ''], over = 0, wrist = null;
  const hands = () => { const at = {}, T = CINE.t;
    for (const d of GS.decor) if (['roller', 'welder', 'shield'].includes(d.kind)) at[d.kind] = [d.x, d.y, d.z];
    for (const p of [GS.P, GS.truck && GS.truck.driver]) if (p && p.task && (p.task.kr || p.task.kl)) { at[(p.npc ? 'driver' : 'your') + ' right'] = [...p.task.R]; at[(p.npc ? 'driver' : 'your') + ' left'] = [...p.task.L]; }
    if (was) for (const k in at) if (was[k]) { const d = Math.hypot(...at[k].map((v, i) => v - was[k][i])); if (d > jump[0]) jump = [+d.toFixed(2), k + ' at ' + T.toFixed(2)]; }
    was = at; };
  // (waving, a recorded move: his hands as he's drawn, how far they go in a step and for how long they're both over his shoulders)
  const waving = () => { const P = GS.P, T = CINE.t; if (T < 7.2 || T > 13.2) return;
    fig3dFrame(); drawHero3D(P); const C = rowCopy(P); if (!C) return;
    const at = b => [0, 1, 2].map(i => { const o = b * 12 + i * 4, r = C.rest[b]; return C.row[o] * r[0] + C.row[o + 1] * r[1] + C.row[o + 2] * r[2] + C.row[o + 3]; });
    const w = [9, 13].map(at); if (w[0][2] > at(7)[2] && w[1][2] > at(11)[2]) over++;
    if (wrist) w.forEach((h, i) => { const d = Math.hypot(...h.map((v, j) => v - wrist[i][j])); if (d > wave[0]) wave = [+d.toFixed(2), T.toFixed(2)]; });
    wrist = w; };
  const clean = () => ({ st: GS.state, fly: !!GS.flyby, lit: !!GS.sceneLit, ear: !!GS.ear, see: GS.seeIn || 0, cam: !!cam.cine, cine: document.body.classList.contains('cine'), black: $('fade').classList.contains('on') });`;
const back = c => c.st === 'play' && !c.fly && !c.lit && !c.ear && !c.see && !c.cam && !c.cine && !c.black;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const go = async code => JSON.parse(await ev(`(() => { const o = {}; ${kit} ${code} return JSON.stringify(o); })()`));

  // the opening: watched (0), or skipped at one moment or another
  for (const at of [0, 0.5, 4.5, 7, 11]) {
    const r =
      await go(`initAudio(); GS.meta.tutDone = true; GS.meta.opened = 0; GS.radioCur = null; begin(false); const P = GS.P;
      o.on = GS.state; o.kneel = P.kneel; if (${at}) { fr(${Math.round(at * 60)}); o.mid = GS.state; cineSkip(); } else { let n = 0; const x = P.x, y = P.y; o.fast = o.far = o.hung = o.up = 0; while (GS.state === 'cine' && n < 60 * 30) { fr(1); hands(); waving(); n++; o.fast = Math.max(o.fast, Math.hypot(P.vx, P.vy)); o.far = Math.max(o.far, Math.hypot(P.x - x, P.y - y)); const H = GS.flyby; if (H && Math.hypot(H.hx - WW / 2, H.hy - WH / 2) < 190) o.hung++; } o.took = n / 60; o.jump = jump; o.up = over; o.wave = wave; }
      o.c = clean(); o.dead = GS.enemies.length; o.near = Math.min(...GS.enemies.map(e => Math.hypot(e.x - P.x, e.y - P.y))); fr(130); o.knee = P.kneel || 0; o.zoom = CINE.zoom; o.said = said(RADIO.n1); o.roller = theRoller().lift;
      o.free = !solidPt(P.x, P.y); GS.radioQ.length = 0; GS.radioCur = null; GS.enemies.length = 0; startWave(); o.twice = said(RADIO.n1); begin(false); o.again = GS.state;`);
    const w = `${at ? 'skipped at ' + at + ' s' : 'watched'}: ${JSON.stringify(r)}`;
    check(r.on === 'cine' && r.kneel === 1, `a first run opens on you at the sign, ${w}`);
    check(at ? r.mid === 'cine' : r.took > 10 && r.took < 20, `a quarter of a minute, ${w}`);
    check(
      back(r.c) && r.knee === 0 && r.zoom === 1 && r.roller === 0 && r.free,
      `and it's yours, nothing left over, ${w}`
    );
    check(at || (r.jump[0] > 0.3 && r.jump[0] < 2.5), `your hands and the roller go smoothly, ${w}`);
    check(
      at || (r.fast < 30 && r.far < 45 && r.hung > 120 && r.up > 90),
      `it stops over the sign and you signal to it, and you never go after it, ${w}`
    );
    check(at || (r.wave[0] > 0.5 && r.wave[0] < 3.2), `your arms go up, wave and come down with no jump, ${w}`);
    check(r.dead === 3 && r.near > 130, `the first of them are on their way, not on you, ${w}`);
    check(r.said && !r.twice, `what the convoy said is said, and once, ${w}`);
    check(r.again === 'play', `the next run starts without it, ${w}`);
  }

  // the driver: he lived, or he's buried by the garage; on a few layouts of the quarry
  for (const [did, at] of [
    ['got', 0],
    ['left', 0],
    ['got', 0.2],
    ['got', 3],
    ['left', 0.2],
    ['left', 5],
  ]) {
    const r =
      await go(`initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; { const q = STOPS.findIndex(s => s.id === 'quarry'); Object.assign(GS.RUN, { stop: q, layout: 'quarry', district: STOPS[q].map, deeds: { insulin: '${did}' } }); newRun(); placeArrival(); }
      GS.state = 'play'; GS.enemies.length = 0; GS.queue = []; GS.wave = 9; GS.nightLive = true; GS.nightDone = false; GS.radioCur = null; const P = GS.P, x = P.x, y = P.y;
      const g = GS.decor.filter(d => d.kind === 'dug'); o.graves = g.length; o.dry = g.every(d => !solidPt(d.x, d.y)); nightCleared(); GS.nightLive = false;
      let n = 0; while (GS.state !== 'cine' && n < 60 * 14) { GS.enemies.length = 0; fr(1); n++; } o.on = GS.state; o.wait = n / 60; o.steel = !!GS.truck.steel;
      const D = GS.truck.driver, spot = driverSpot(GS.truck); if (${at}) { fr(${Math.round(at * 60)}); cineSkip(); } else { n = 0; while (GS.state === 'cine' && n < 60 * 30) { fr(1); hands(); n++; } o.took = n / 60; o.jump = jump; }
      o.c = clean(); o.home = Math.hypot(D.x - spot[0], D.y - spot[1]); o.rod = GS.decor.some(d => ['welder', 'lap', 'shield', 'weldset', 'bead', 'cable'].includes(d.kind)) || !!D.task; o.still = Math.hypot(P.x - x, P.y - y); fr(60 * 8); o.said = said(RADIO.deed.${did === 'got' ? 'driverOk' : 'driverLost'}); o.st = GS.state; o.shut = !GARAGE.open; o.cans = truckCans().length;`);
    const w = `${did}, ${at ? 'skipped at ' + at + ' s' : 'watched'}: ${JSON.stringify(r)}`;
    check(r.on === 'cine' && (at || (r.took > 8 && r.took < 20)), `the dawn shows it, ${w}`);
    check(
      did === 'got' ? r.steel && r.graves === 0 : !r.steel && r.graves === 1 && r.dry,
      `steel on the truck, or a grave, ${w}`
    );
    check(
      back(r.c) && r.home < 1 && !r.rod && r.st === 'play' && r.shut && r.cans > 0,
      `and then it's as it was, ${w}`
    );
    check(at || did === 'left' || (r.jump[0] > 0.3 && r.jump[0] < 2.5), `the hands and tools go smoothly, ${w}`);
    check(r.said, `said with it, ${w}`);
  }
  check(!errs.length, errs.join('\n'));
  await pg.close();
}

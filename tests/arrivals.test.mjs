/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Coming to the quarry and to County Hospital (game/arrivals.js): the scene plays once, watched or skipped at any point
// of it, and leaves nothing of itself behind; the quarry's people are all in their trucks by its end, and those can't
// be blown up with them inside; and with the scene seen, or anywhere without one, you walk in as ever.
import { openGame, check } from './lib/harness.mjs';

export const name = 'arrivals: the scenes at the quarry and the hospital, watched and skipped';
export const parts = ['quarry', 'hospital', 'plain'];
// on the road from the place before it, until you're standing there, with two of your people
const coming = (
  id,
  seen
) => `(() => { initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; window.setTimeout = (f, m) => (m < 100 && f(), 0);
  if (${!!seen}) (GS.meta.bossSeen ||= {})['at-${id}'] = 1;
  const to = STOPS.findIndex(s => s.id === '${id}'), A = STOPS[to - 1]; Object.assign(GS.RUN, { stop: to - 1, layout: A.id, district: A.map, haleOk: 1, deeds: {} }); newRun(); placeArrival();
  GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = A.to; GS.nightDone = true; GS.radioQ.length = 0;
  for (let i = 0; i < 2; i++) { const s = makeSurvivor(0, 0); budSetup(s, rollBud()); GS.buddies.push(s); } GS.rsCap = GS.RS_MAX; resize(); leaveStop('foot', true);
  window.fr = () => { GS.P.inv = 9; GS.queue = []; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
  for (let i = 0; i < 900 && !(GS.RUN.stop === to && (GS.state === 'cine' || GS.state === 'play')); i++) fr();
  return 1; })()`;
// what the scene could have left behind
const left = `({ state: GS.state, folk: GS.folk.length, pz: GS.enemies.filter(e => e.btype === 'pz').length, boss: !!GS.boss, seeIn: GS.seeIn || 0, ward: GS.wardK ?? 1,
  ear: !!GS.ear, cam: !!cam.cine, bars: document.body.classList.contains('cine'), walks: !!GS.P.walks, task: !!GS.P.task, lights: cars.filter(c => c.convoy && c.lights).length,
  cab: cars.filter(c => c.convoy && (c.door || c.getting || c.inCab)).length, stuck: [GS.P, ...GS.buddies].filter(o => solidPt(o.x, o.y)).length, way: GS.buddies.filter(o => o.way).length,
  calm: GS.interT > 5, fade: !!$('fade').classList.contains('on') })`;
const clean = (o, at) => {
  const { state, calm, ...rest } = o;
  check(state === 'play' && calm, `${at}: it ended in ${state}, the morning ${calm ? 'on' : 'over'}`);
  const bad = Object.entries({ ...rest, ward: rest.ward === 1 ? 0 : 1 }).filter(([, v]) => v);
  check(!bad.length, `${at}: left behind by the scene: ${bad.map(([k, v]) => k + ' ' + v).join(', ')}`);
};

export async function run(b, part) {
  if (part === 'plain') {
    // seen before, and a place without a scene (you're still in the gate then, walking in)
    for (const [id, seen] of [
      ['quarry', 1],
      ['motel', 0],
    ]) {
      const { pg, errs, ev } = await openGame(b, { noFrames: true });
      await ev(coming(id, seen));
      clean({ ...(await ev(left)), stuck: 0 }, `${id}, ${seen ? 'seen before' : 'which has no scene'}`);
      await pg.close();
      check(!errs.length, 'page errors: ' + errs.join(' | '));
    }
    return;
  }
  const long = { quarry: 9.8, hospital: 9.7 }[part];
  for (const skip of [0, 0.6, 3, 5.5, 7.2]) {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    await ev(coming(part));
    const o =
      await ev(`(() => { const o = { st: GS.state, key: CINE.key, t: 0, folk: GS.folk.length, in: 0, pz: 0, turned: 0, said: 0 };
      for (let i = 0; i < 60 * 20 && GS.state === 'cine'; i++) {
        if (${skip} && o.t > ${skip}) { cineSkip(); break; }
        fr(); o.t += 1 / 60;
        if (GS.radioCur && GS.radioCur.t === ARRIVE[GS.RUN.stop][1]) o.said = 1;
        if (GS.state === 'cine' && o.folk && !GS.folk.length) o.in ||= +o.t.toFixed(1);
        const e = GS.enemies.find(e => e.btype === 'pz'); if (e) { o.pz = Math.max(o.pz, +o.t.toFixed(1)); if (e.a > 0) o.turned = 1; }
      }
      for (let i = 0; i < 3; i++) fr();
      return o; })()`);
    const at = `${part}, ${skip ? `skipped ${skip} s in` : 'watched'}`;
    check(o.st === 'cine' && o.key === 'at-' + part, `${at}: coming there is ${o.st} (${o.key})`);
    clean(await ev(left), at);
    if (!skip) {
      check(Math.abs(o.t - long) < 0.3, `${at}: it runs ${o.t.toFixed(1)} s, not ${long}`);
      check(o.said, `${at}: the line for the place wasn't said`);
      if (part === 'quarry') {
        check(o.folk === 6 && o.in && o.in < long - 1.2, `${at}: ${o.folk} people, all in the trucks at ${o.in} s`);
        const c = await ev(
          `(() => { const c = cars.find(c => c.convoy); damageCar(c, 1e6); return [c.hp, !!c.burnt, c.dead]; })()`
        );
        check(!c[1] && !c[2], `the convoy's truck, with its people in it, can be wrecked (${c.join(', ')})`);
      } else check(o.pz && o.turned && o.pz < long - 2, `${at}: he was there until ${o.pz} s, turned: ${o.turned}`);
    }
    await pg.close();
    check(!errs.length, `${at}: page errors: ` + errs.join(' | '));
  }
}

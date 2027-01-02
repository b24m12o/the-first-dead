/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The convoy's jobs: on its own two dawns (Hale, the relay) there's no menu, the radio gives you the night and it's
// set; on the other job dawns you pick: hold the generator (the quarry's ramp: rampjob.js), rescue someone, or lie low. No fuel run. And the team grows
// down the road (objectives.js teamRoom): one with you at first, a second from the third night, a third from Hale's.
import { openGame, check } from './lib/harness.mjs';

export const name = "jobs: the convoy's favours just happen, the other job dawns offer a hold, rescue or lie low";
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const at = (w, v) => { GS.state = 'play'; $('levelup').hidden = true; GS.RUN.voice = v; GS.wave = w - 1; GS.RUN.job = null; GS.RUN.jobPend = true; GS.radioQ = []; openJobs();
      return { state: GS.state, job: GS.RUN.job && GS.RUN.job.t, pend: GS.RUN.jobPend, picks: GS.state === 'levelup' ? GS.picks.map(p => p.job) : [], said: GS.radioQ.map(r => r.t), voiced: GS.radioQ.every(r => GS.VOX.some(x => x[1] === r.t)) }; };
    const [nHale, nRelay, n1, n9] = GS.RUN.jobN; // (the favours first: route.js JOBS_J)
    const r = { hale: at(nHale, 'Reyes'), relay: at(nRelay, 'Hawk'), first: at(n1, 'Reyes'), third: at(n9, 'Reyes') };
    // and the hale night itself: she's the rescue, with her name
    GS.state = 'play'; $('levelup').hidden = true; GS.wave = nHale - 1; GS.RUN.job = null; GS.RUN.jobPend = true; openJobs();
    GS.wave = nHale; GS.queue = ['skitter']; nightSetup(); r.obj = GS.obj && { type: GS.obj.type, job: GS.obj.job, nm: GS.obj.s && GS.obj.s.bud && GS.obj.s.bud.nm };
    // the team grows down the road: when a Backup card can come up, by the night just fought and how many are with you
    const nm = ['Priya', 'Wes', 'Lou'], team = n => { GS.buddies = nm.slice(0, n).map(q => { const s = Object.assign(makeSurvivor(...spotNear(GS.P)), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm: q, tr: PEOPLE8[q].tr }); return s; }); LV.buddy = n; };
    const card = (w, n, job) => { GS.obj = null; GS.RUN.job = job ? { t: job } : null; GS.wave = w; team(n); return +upgradePool().some(u => u.id === 'buddy'); };
    r.cards = [card(1, 0), card(1, 1), card(2, 1), card(3, 1), card(3, 2), card(nHale - 1, 2), card(nHale, 2), card(nHale, 3), card(8, 2), card(8, 2, 'rescue')].join('');
    // one put off with Later doesn't come back once somebody has taken the place
    GS.wave = 3; team(1); GS.RUN.job = null; GS.heldPicks = [UP.find(u => u.id === 'buddy'), UP.find(u => u.id === 'hull')]; team(2); GS.state = 'play'; offerUpgrades('level'); r.held = GS.picks.some(u => u.id === 'buddy'); GS.state = 'play'; $('levelup').hidden = true;
    // a house held before Hale's night: nobody stays when there are two with you; on a later one, somebody does
    const house = (w, n) => { GS.wave = w; team(n); GS.obj = { type: 'siege', inside: 3, n0: 3, civ: [0, 1, 2].map(() => makeSurvivor(...spotNear(GS.P))) }; finishObjective(true); return GS.buddies.length; };
    r.house = [house(5, 1), house(5, 2), house(8, 2)].join();
    GS.RUN.journey = false; r.horde = card(1, 2);
    return r;
  })()`);
  await pg.close();
  for (const k of ['hale', 'relay'])
    check(
      o[k].state === 'play' && o[k].job === k && !o[k].pend && o[k].said.length && o[k].voiced,
      `${k}: no menu, the night is set and said: ${JSON.stringify(o[k])}`
    );
  for (const k of ['first', 'third'])
    check(
      o[k].state === 'levelup' &&
        o[k].picks.slice().sort().join() === (k === 'third' ? 'low,ramp,rescue' : 'gen,low,rescue'), // (the quarry's: game/rampjob.js)
      `${k} job dawn: a hold, rescue or lie low: ${JSON.stringify(o[k])}`
    );
  check(
    o.obj && o.obj.job === 'hale' && o.obj.type === 'rescue' && o.obj.nm === 'Dr. Hale',
    `Hale's night: she's the one to bring in: ${JSON.stringify(o.obj)}`
  );
  check(o.cards === '1001001010', `one with you at first, a second from night 3, a third from Hale's: ${o.cards}`);
  check(!o.held && o.house === '2,2,3' && o.horde === 1, `no place, nobody more: ${JSON.stringify(o)}`);
  check(!errs.length, errs.join('; '));
  return `favours set by radio; job dawns offer ${o.first.picks.join(', ')}`;
}

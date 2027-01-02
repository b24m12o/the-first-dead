/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The quarry's job (game/rampjob.js): the dawn before offers it in the generator's place, most of them come by the ramp,
// what's under the rock is counted, enough of them is the job done with the charges left still yours, three blasts
// without is the job lost, and a pit with fewer in it sends fewer at dawn.
import { openGame, check } from './lib/harness.mjs';

export const name = 'the quarry’s job: bury them on the ramp with three blasts';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'quarry'), out = {};
    // the offer: here, and nowhere else; and not with a charge gone
    const offer = (w, shots) => { GS.RUN.jobN = [7, 12, 3, 9]; GS.RUN.shots = shots; GS.wave = w; GS.state = 'play'; GS.RUN.jobPend = true; GS.buddies.length = 0; openJobs(); const r = GS.picks.map(p => p.job); GS.state = 'play'; GS.picks = []; return r; };
    out.offer = [offer(8, 0), offer(2, 0), offer(8, 1)]; GS.RUN.shots = 0;
    GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); GS.luOpenT = 0;
    let at = null;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; const P = GS.P; P.hp = S.maxHp; if (at) { [P.x, P.y] = at; P.vx = P.vy = 0; } if (each && each(i) === false) return; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const night = () => { GS.enemies.length = 0; GS.buddies.length = 0; GS.nightDone = false; GS.wave = 8; GS.RUN.shots = 0; GS.RUN.buried = 0; faceReset(); GS.RUN.job = { t: 'ramp', rw: 'scrap' }; GS.RUN.nextSig = null; GS.boss = null; startWave(); return GS.obj; };
    const box = [SHOT.box[0] + 4, SHOT.box[1] + 24], off = [SHOT.box[0] + 30, SHOT.box[1] - 90];
    const fill = n => { GS.enemies.length = 0; for (let i = 0; i < n; i++) { const e = makeEnemy('skitter', SHOT.x - 90 + (i % 10) * 20, SHOT.y - 40 + Math.floor(i / 10) * 24); e.emerge = 1; e.hp = e.maxHp = 1; } };
    let O = night(), F = GS.face;
    out.set = [O.type, O.need, objText(), !!GS.RUN.sg && !GS.RUN.sg.pair];
    // they come, and by the ramp
    at = off; const seen = new Set(), n = [0, 0]; go(9, () => { for (const e of GS.enemies) if (!seen.has(e)) { seen.add(e); if (e.lurk || e.type === 'flower') continue; n[e.y > 32.5 * TILE && e.x > 24 * TILE && e.x < 37 * TILE ? 0 : 1]++; } }); out.way = n; out.on = rampOn(); out.sign = (faceMark() || {}).on;
    GS.queue.length = 0; GS.queue.push(...Array(90).fill('skitter')); const hold = () => { GS.spawnT = 99; };
    // too few on it: the box waits, and says how many
    fill(3); at = box; go(1, i => { hold(); fill(3); }); out.few = [F.used, (faceMark() || {}).label];
    fill(30); go(1.2, hold); out.one = [F.used, O.got, O.done]; at = off; GS.enemies.length = 0; go(FACE.rest + 0.5, () => { hold(); GS.enemies.length = 0; });
    fill(90); at = box; go(1.2, hold); out.two = [F.used, O.got, O.done, O.failed, GS.RUN.buried, rampLeft()]; out.cans = fuelFewer();
    // three, and not enough
    O = night(); F = GS.face; for (let k = 0; k < 3; k++) { at = off; GS.enemies.length = 0; go(k ? FACE.rest + 0.5 : 0.1, () => { hold(); GS.enemies.length = 0; }); fill(12); at = box; go(1.2, hold); } at = off; go(2, hold); out.lost = [F.used, O.got, O.done, O.failed, fuelFewer()];
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.offer[0].includes('ramp') && !o.offer[0].includes('gen') && o.offer[1].includes('gen') && !o.offer[1].includes('ramp') && o.offer[2].includes('gen'), 'the offer: ' + s); // prettier-ignore
  check(o.set[0] === 'ramp' && /^Buried 0 of/.test(o.set[2]) && o.set[3], 'the night is the job: ' + s);
  check(
    o.way[0] > 12 && o.way[0] > o.way[1] * 1.5 && /ON THE RAMP/.test(o.sign),
    'most of them come by the ramp: ' + s
  );
  check(!o.few[0] && o.few[1] === 'WAIT · 3 ON THE RAMP', 'the box waits for more: ' + s);
  check(o.one[0] === 1 && o.one[1] >= 10 && !o.one[2], 'what is under it counts: ' + s);
  check(o.two[0] === 2 && o.two[2] && !o.two[3] && o.two[4] >= o.set[1] && o.two[5] === 1 && o.cans < 1, 'enough, and a charge left over: ' + s); // prettier-ignore
  check(o.lost[0] === 3 && o.lost[2] && o.lost[3] && o.lost[4] === 1, 'three blasts and not enough: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.way[0]} by the ramp, ${o.way[1]} not; ${o.one[1]} then ${o.two[1]} under the rock`;
}

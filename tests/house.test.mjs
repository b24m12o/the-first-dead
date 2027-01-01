/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The siege night's people: each at a window, nailing what's battered and shooting what comes; what they've got in there
// is yours; going in brings no more of the dead; left to it they die, fall where they stood and get up; held, they walk
// off at dawn. And the last of the night, lost between you and the house, is brought round.
import { openGame, check } from './lib/harness.mjs';

export const name = 'house: the siege’s people hold their windows, die and get up, or walk off';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; GS.RUN.jobN = []; GS.buddies.length = 0;
    GS.wave = 6; GS.RUN.nextSig = { w: 7, s: 'siege' };
    const P = GS.P, out = {};
    startWave();
    const O = GS.obj;
    if (!O || O.type !== 'siege') return { err: 'no siege: ' + (O && O.type) };
    const fr = (n, live = true) => { for (let i = 0; i < n; i++) { if (live) P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } },
      bare = () => { GS.queue = []; GS.enemies.length = 0; };
    out.keep = GS.pickups.filter(k => k.keep).map(k => k.k).sort().join();
    // in by the door: as many of the dead as if you'd stayed out
    const d = O.bars.find(q => q.door); O.finale = true;
    const q0 = GS.queue.length; GS.spawnT = 99;
    P.x = d.x - d.nx * 60; P.y = d.y - d.ny * 60; fr(1);
    out.sealed = !!O.sealed; out.more = GS.queue.length - q0;
    bare();
    // one held far off keeps the night going
    const keep = makeEnemy('skitter', P.x > WW / 2 ? 4 * TILE : WW - 4 * TILE, P.y > WH / 2 ? 4 * TILE : WH - 4 * TILE), kx = keep.x, ky = keep.y;
    const hold = n => { for (let i = 0; i < n; i++) { keep.hp = keep.maxHp = 1e6; keep.dmg = 0; keep.sg = false; keep.x = kx; keep.y = ky; keep.roundT = GS.time; keep.hunt = true; fr(1); } };
    hold(60 * 5);
    out.at = O.civ.map(s => Math.round(Math.min(...O.bars.map(q => Math.hypot(q.x - s.x, q.y - s.y)))));
    out.apart = new Set(O.civ.map(s => s.win)).size;
    // a battered board: they put it back themselves, slower than you
    P.x = O.cx; P.y = O.cy;
    const bar = O.bars[0]; bar.hp = bar.max * 0.3; hold(60 * 2); out.slow = bar.hp / bar.max; hold(60 * 12); out.nailed = bar.hp / bar.max;
    // one at a board: shot, and it's not you doing it
    const z = makeEnemy('skitter', bar.x + bar.nx * 60, bar.y + bar.ny * 60); z.emerge = 1; z.sg = true; z.hp = z.maxHp = 5000; z.aw = 9;
    hold(60 * 4); out.shot = Math.round(5000 - z.hp); z.dead = true; GS.enemies = GS.enemies.filter(e => e !== z);
    // one of them dies: they lie there, and get up as one of the dead
    const n0 = O.civ.length, s = O.civ[O.civ.length - 1]; s.hp = 0; fr(1);
    out.lies = GS.fallen.includes(s) && O.civ.length === n0 - 1;
    hold(60 * 16);
    out.rose = GS.enemies.filter(e => e.was).length + '/' + GS.fallen.includes(s);
    GS.enemies = GS.enemies.filter(e => e === keep);
    // the last of the night, going for the house and getting nowhere: brought round
    keep.sg = true; keep.hunt = false; keep.roundT = undefined; out.round = -1;
    for (let i = 0; i < 60 * 15; i++) { if (keep.roundT === undefined) { keep.x = kx; keep.y = ky; } fr(1); if (keep.roundT !== undefined && out.round < 0) out.round = +(i / 60).toFixed(1); }
    // the night over: one stays, the others walk off, nobody gone while you can see them
    const left = O.civ.length; keep.dead = true; bare(); fr(5);
    out.done = O.done && !O.failed; out.off = O.off.length + GS.buddies.length === left;
    let was = O.off.slice(); out.popped = 0; out.jump = 0;
    for (let i = 0; i < 60 * 40 && O.off.length && GS.nightDone; i++) { const at = was.map(q => [q, q.x, q.y]); GS.interT = 9; fr(1);
      for (const [q, x, y] of at) { if (!O.off.includes(q) && Math.abs(q.x - cam.x - viewW / 2) < viewW / 2 && Math.abs(q.y - cam.y - viewH / 2) < viewH / 2) out.popped++; out.jump = Math.max(out.jump, Math.hypot(q.x - x, q.y - y)); } was = O.off.slice(); }
    out.gone = O.off.length;
    return out;
  })()`);
  await pg.close();
  check(!o.err, o.err);
  check(o.keep === 'ammo,ammo,hp', `what they have in there: ${o.keep}`);
  check(o.sealed && o.more === 0, `going in should bring no more of them: ${o.more}`);
  check(
    o.at.every(d => d < 50),
    `each of them at a window: ${o.at}`
  );
  check(o.apart === 4, `a window each: ${o.apart}`);
  check(o.slow < 0.7 && o.nailed > 0.9, `they nail a board back, in their own time: ${o.slow}, then ${o.nailed}`);
  check(o.shot > 20, `they shoot what's at a window: ${o.shot}`);
  check(o.lies, 'one of them dead should lie there');
  check(o.rose === '1/false', `and get up: ${o.rose}`);
  check(o.round >= 0 && o.round < 8, `the last one, stuck on its way to the house, brought round after ${o.round} s`);
  check(o.done && o.off, 'held: one stays and the rest go');
  check(!o.popped && !o.gone, `they walk off out of sight: ${o.popped} vanished, ${o.gone} never went`);
  check(o.jump < 4, `and never jump: ${o.jump}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `windows ${o.at}, board back to ${o.nailed.toFixed(2)}, straggler round in ${o.round} s`;
}

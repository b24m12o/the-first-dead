/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The trap kit before a horde is never slipped into your pack: it parachutes in where you can see it with a word on the
// radio, the dawn waits on it, and opening it puts the traps in your belt with a panel of what came and the keys, the
// belt lit until you set the first one. A fuel can set down, standing or on the move, never shoves you: you go on as you were.
import { openGame, check } from './lib/harness.mjs';

export const name = 'trap kit: dropped in a crate, opened into your belt with a panel and a lit belt';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; __god();
    const hn = Object.keys(HORDE_J).map(Number).sort((a, b) => a - b)[0];
    GS.wave = hn - 1; GS.state = 'play'; GS.nightLive = true; GS.nightDone = false;
    for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.queue.length = 0; GS.crates.length = 0;
    GS.RUN.traps = {}; GS.radioQ.length = 0;
    nightCleared();
    const fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.P.hp = S.maxHp; } };
    const out = { hn, sig: GS.RUN.nextSig && GS.RUN.nextSig.s };
    fr(60 * 1.2); out.early = anyTraps();
    fr(60 * 5);
    const c = GS.crates.find(c => c.trapKit);
    out.crate = !!c; out.radio = GS.radioQ.some(q => /Kit coming down/.test(q.t)) || (GS.radioCur && /Kit coming down/.test(GS.radioCur.t || ''));
    out.before = anyTraps(); out.busy = dawnBusy();
    if (c) { for (let i = 0; i < 600 && !(c.z === 0 && !c.vz); i++) fr(1); GS.P.x = c.x; GS.P.y = c.y; fr(30); }
    out.open = !!(c && c.open); out.after = Object.assign({}, GS.RUN.traps);
    const kp = $('kitPanel'); out.panel = !kp.hidden && kp.classList.contains('in'); out.rows = kp.querySelectorAll('li').length;
    out.lit = $('trapPill').classList.contains('lit');
    GS.RUN.trapSel = 'mine'; trapDown(); fr(5); out.litAfter = $('trapPill').classList.contains('lit');
    // the next kit of the same: only counted into your belt, no panel. Something new in it: that alone is explained; closed by hand
    out.gone = !GS.kitT; trapKitShow({ mine: 2, drum: 1 }); out.again = GS.kitT > 0; delete GS.meta.tips.trap_rig;
    trapKitShow({ mine: 1, rig: 1 }); out.fresh = kp.querySelectorAll('li').length; kp.querySelector('button').click(); out.shut = !GS.kitT && !kp.classList.contains('in');
    delete GS.meta.tips.trap_rig; trapKitShow({ rig: 1 }); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); out.esc = !GS.kitT && GS.state === 'play';
    const x0 = GS.P.x, y0 = GS.P.y; out.cans = [];
    for (const k of ['', 'w', 's', 'a', 'd']) { // (how unevenly you moved while you put one down, at worst, from one frame to the next, px)
      GS.barrels = []; GS.opened = []; GS.P.x = x0; GS.P.y = y0; keys.clear(); if (k) keys.add(k); GS.enemies.length = 0; fr(20);
      GS.RUN.traps = { drum: 1 }; GS.RUN.trapSel = 'drum'; trapDown(); let was = null, far = 0;
      for (let i = 0; i < 60; i++) { const x = GS.P.x, y = GS.P.y; fr(1); const d = Math.hypot(GS.P.x - x, GS.P.y - y); if (was !== null) far = Math.max(far, d - was); was = d; }
      out.cans.push([GS.barrels.filter(q => q.gas).length, +far.toFixed(2)]); }
    keys.clear();
    return out;
  })()`);
  await pg.close();
  check(o.sig === 'horde', `the night after ${o.hn - 1} should be a horde: ${o.sig}`);
  check(!o.early && !o.before, 'the kit should not be in your belt before you open it');
  check(o.crate && o.busy, `a kit crate should come down, and the dawn wait on it: ${o.crate}, ${o.busy}`);
  check(o.radio, 'the radio should say it is coming down');
  check(o.open && o.after.mine >= 2, `opening it should fill the belt: ${JSON.stringify(o.after)}`);
  check(
    o.panel && o.rows === Object.keys(o.after).length,
    `the panel should show what came: ${o.panel}, ${o.rows} rows`
  );
  check(o.lit && !o.litAfter, `the belt should glow until the first trap is set: ${o.lit} → ${o.litAfter}`);
  check(o.gone, 'setting a trap should put the panel away');
  check(!o.again, 'a kit of what you know already should not be explained again');
  check(o.fresh === 1 && o.shut, `only the new one explained, and ✕ closes it: ${o.fresh}, ${o.shut}`);
  check(o.esc, 'Escape should close the panel, not pause the game');
  check(
    o.cans.every(([n, far]) => n === 1 && far < 1.5),
    `a can set down should not shove you (standing, up, down, left, right): ${JSON.stringify(o.cans)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `night ${o.hn - 1}'s dawn: a crate, the radio, ${o.rows} rows on the panel, the belt lit till the first mine`;
}

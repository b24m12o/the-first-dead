/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The timed reload (game/quickload.js): pressed again on the notch the rest goes quicker, pressed off it a moment's
// lost, left alone it takes what it always did; the hand never jumps; and the rounds come out right each way.
import { openGame, check } from './lib/harness.mjs';

export const name = 'timed reload: hit, missed and left alone';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; GS.dir = null;
    const P = GS.P, out = {}; GS.wave = 3; startWave(); GS.enemies.length = 0; GS.queue.length = 0; GS.nightDone = true;
    giveGun('rifle'); giveGun('shotgun');
    // press: how far along (and on which round) it's pressed again; null, never
    const load = (g, press, on = 0) => {
      equip(g, true); P.swap = 0; P.mag[g] = 0; P.ammo[GUNS[g].ammo] = 60; reloadKey();
      let n = 0, hit = press === null, last = 0, leap = 0;
      while (P.reload > 0 && n < 900) {
        const u = 1 - P.reload / P.reloadMax;
        if (u > last) leap = Math.max(leap, u - last);
        last = u;
        if (!hit && P.mag[g] === on && u >= press) { hit = true; reloadKey(); reloadKey(); }
        update(1 / 60); tickWorld(1 / 60); P.hp = 100; n++;
      }
      return { n, mag: P.mag[g], left: P.ammo[GUNS[g].ammo], st: P.quick ? P.quick.st : null, leap: +leap.toFixed(3) };
    };
    out.none = load('rifle', null); out.hit = load('rifle', 0.46); out.miss = load('rifle', 0.25); out.late = load('rifle', 0.62); out.bounce = load('rifle', 0.02);
    out.sNone = load('shotgun', null); out.sHit = load('shotgun', 0.4, 1); out.sMiss = load('shotgun', 0.95, 0);
    // however quick the reloads have become there's a notch, and it can be hit
    S.reloadK = 3; load('rifle', null); out.quick = P.quick.b - P.quick.a; S.reloadK = 1;
    return out;
  })()`);
  await pg.close();
  const { none, hit, miss, late, bounce, sNone, sHit, sMiss } = o;
  check(hit.st === 1 && hit.n < none.n * 0.8, `on the notch: ${hit.n} ticks, left alone ${none.n}`);
  check(miss.st === -1 && miss.n > none.n + 12 && miss.n < none.n + 30, `off it: ${miss.n} ticks, alone ${none.n}`);
  check(late.st === -1, 'just after the notch counted as on it');
  check(bounce.st === 0 && bounce.n === none.n, 'the press that began it, bounced, counted');
  check(hit.leap < 0.03, `the hand leapt: ${hit.leap} of the reload in a tick`);
  for (const [k, r] of Object.entries({ none, hit, miss, sNone, sHit, sMiss }))
    check(r.mag > 0 && r.mag + r.left === 60, `${k}: ${r.mag} in the gun and ${r.left} left of 60`);
  check(sHit.st === 1 && sHit.n < sNone.n * 0.75, `shells, on the notch: ${sHit.n} ticks, alone ${sNone.n}`);
  check(sMiss.st === -1 || sMiss.st === 0, 'shells, off the notch');
  check(o.quick >= 0.1 && o.quick <= 0.31, `the notch on a fast reload is ${o.quick} of it`);
  check(!errs.length, errs.join('; '));
  return `rifle ${none.n} ticks, ${hit.n} on the notch, ${miss.n} off it; shotgun ${sNone.n}, ${sHit.n}`;
}

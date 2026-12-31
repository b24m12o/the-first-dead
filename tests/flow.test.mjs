/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Small things about the flow of a night: the weapon wheel opens even with only a pistol; a round through a
// streetlamp's bulb passes it by (the lamps can't be damaged), the lamp still lit; a breather between
// surges doesn't wait on a few unaware ones wandering far off; and every morning lasts the same 20 s, then the night starts by itself (Enter: sooner), with one line at
// the top saying what the night came to, and nothing else up there.
import { openGame, check } from './lib/harness.mjs';

export const name =
  'flow: the wheel with a pistol, a bulb lets the round by, a night starts by itself after 20 s of morning';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; GS.dir = null;
    const P = GS.P, out = {};
    const fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } P.hp = S.maxHp; P.inv = 9; } };
    // the wheel, a pistol and nothing else
    P.owned = ['pistol']; equip('pistol', true); for (const k in TRAP) GS.RUN.traps && (GS.RUN.traps[k] = 0);
    WHEEL.held = 'kbm'; WHEEL.downT = performance.now() - 400; wheelTick(); out.wheel = WHEEL.open; WHEEL.held = null; WHEEL.open = false;
    // a round through a bulb, a zombie on the ground just past it
    GS.wave = 3; startWave(); for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.queue.length = 0;
    // a lamp with open ground either side of its bulb along some line, so nothing but the bulb is in the round's way
    let L = null, ux = 1, uy = 0;
    for (const l of lamps) {
      if (l.down || l.shot || l.lantern || L) continue;
      const [bx, by] = bulbAt(l);
      for (let k = 0; k < 16 && !L; k++) {
        const a = (k / 16) * TAU, cx = Math.cos(a), cy = Math.sin(a);
        let ok = true; for (let s = -70; s <= 60 && ok; s += 5) if (solidPt(bx + cx * s, by + cy * s)) ok = false;
        if (ok) { L = l; ux = cx; uy = cy; }
      }
    }
    if (L) {
      const [bx, by] = bulbAt(L), zx = bx + ux * 50, zy = by + uy * 50, z = makeEnemy('skitter', zx, zy); z.emerge = 1; z.hp = z.maxHp = 500; z.dmg = 0; z.aw = 0;
      GS.pbullets.push({ x: bx - ux * 60, y: by - uy * 60, sx: bx - ux * 60, sy: by - uy * 60, mz: 0, vx: ux * 1400, vy: uy * 1400, life: 0.3, dmg: 20, pierce: 3, crit: 0, fall: 1, ap: 0, gun: 'rifle', bounce: 0, hits: [], kb: 1 });
      for (let i = 0; i < 20; i++) { z.x = zx; z.y = zy; fr(1); }
      out.lamp = { shot: !!L.shot, zHp: Math.round(z.hp) };
      z.dead = true;
    }
    // a breather between surges, four unaware ones far off: the next surge doesn't wait the breather out
    GS.wave = 2; GS.RUN.nextSig = null; GS.horde = null; startWave(); for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0;
    const SG = GS.RUN.sg;
    if (SG) {
      SG.i = 1; SG.lull = 18; SG.quiet = 0; const n0 = SG.n;
      const far = [];
      for (let i = 0; i < 4; i++) { const e = makeEnemy('skitter', P.x > WW / 2 ? 4 * TILE + i * 30 : WW - 4 * TILE - i * 30, P.y > WH / 2 ? 4 * TILE : WH - 4 * TILE); e.emerge = 1; e.aw = 0; e.dmg = 0; e.hp = e.maxHp = 1e6; far.push([e, e.x, e.y]); }
      let t = 0; for (; t < 60 * 20 && SG.lull > 0; t++) { for (const [e, x, y] of far) { e.x = x; e.y = y; e.aw = 0; e.vx = e.vy = 0; } fr(1); }
      out.lull = +(t / 60).toFixed(1);
      for (const [e] of far) e.dead = true;
    }
    // a kill lands: a hair of stop on any, a real beat on an elite
    GS.hitstop = 0; GS.killStopT = -9; const k1 = makeEnemy('skitter', P.x + 80, P.y); k1.emerge = 1; GS.HITB = { gun: 'pistol' }; killEnemy(k1, 999, 'bolt'); out.stopAny = +GS.hitstop.toFixed(3);
    GS.hitstop = 0; GS.killStopT = -9; const k2 = makeEnemy('skitter', P.x + 80, P.y); k2.emerge = 1; makeElite(k2); killEnemy(k2, 1e6, 'bolt'); out.stopElite = +GS.hitstop.toFixed(3); GS.hitstop = 0;
    // a morning: 20 s of it, whatever came down, then the night by itself; and Enter for the one who is ready sooner
    GS.enemies.length = 0; GS.queue.length = 0; GS.obj = null; GS.RUN.sg = null; GS.crates.length = 0; GS.boonDrops = [];
    GS.wave = 3; GS.nightLive = true; GS.nightDone = false; GS.radioPh = 'night'; GS.horde = null; GS.nightHit = false; hideCallouts(); GS.streakQ.length = 0; GS.xp = 0;
    const top = [], plate = [], see = (a, id, el) => { const t = el.textContent.replace(/\\s+/g, ' ').trim(); if (t && a[a.length - 1] !== t) a.push(t); };
    nightCleared();
    GS.radioQ.length = 0; GS.radioT = -1; let i = 0; for (; i < 60 * 40 && GS.wave === 3; i++) { fr(1); if (i % 6 || GS.state !== 'play' || !GS.nightDone || GS.wave !== 3) continue; updateHud(); for (const id of ['banner', 'streak']) if ($(id).classList.contains('show')) see(top, id, $(id)); see(plate, 'plate', $('dawnLine').hidden ? $('waveSub') : $('dawnLine')); }
    out.top = top; out.plate = plate; out.length = +(i / 60).toFixed(1);
    GS.enemies.length = 0; GS.queue.length = 0; GS.horde = null; GS.obj = null; GS.RUN.sg = null; GS.RUN.moveOut = false; GS.wave = 3; GS.nightLive = true; GS.nightDone = false; nightCleared(); fr(60 * 5); out.early = GS.wave;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })); fr(60); out.night = GS.wave;
    return out;
  })()`);
  await pg.close();
  check(o.wheel, 'the weapon wheel would not open with only a pistol');
  check(
    o.lamp && !o.lamp.shot,
    'a round through a bulb should pass it by, the lamp still lit: ' + JSON.stringify(o.lamp)
  );
  check(o.lull !== undefined && o.lull < 8, `a breather with four far-off unaware ones lasted ${o.lull} s (of 18)`);
  check(
    o.length >= 19 && o.length <= 21 && o.early === 3,
    `a morning should last 20 s and end by itself: ${o.length} s, and night ${o.early} still 5 s into another`
  );
  check(o.night === 4, `Enter should start the night within a second: night ${o.night}`);
  check(
    o.top.length === 1 && /^Night 3 survived/.test(o.top[0]),
    `one line at the top in the morning: ${JSON.stringify(o.top)}`
  );
  check(
    o.plate.length === 1 && /^Night 4 starts soon/.test(o.plate[0]) && !/\d+ ?s\b| in \d/.test(o.plate[0]),
    `under the night's name one line that stays, and no countdown: ${JSON.stringify(o.plate)}`
  );
  check(o.stopAny > 0 && o.stopElite >= 0.07, `the stop on a kill: ${o.stopAny} s, on an elite ${o.stopElite} s`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `wheel with a pistol; the bulb lets the round by (the lamp stays lit); a breather ends in ${o.lull} s with only far-off ones; the morning: "${o.top[0]}", then "${o.plate[0]}", night after ${o.length} s`;
}

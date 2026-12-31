/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Night 4's horde comes to you, wherever on the map you are: in off the edge, a short walk while you see which way it
// is, then all of it at a run and close together. It used to come in at the far end of the map and walk, its label
// standing at the bottom of the screen with nothing under it, and arrive in a thin line over most of a minute. Nor does
// half of it turn off round a building when the street is full, nor are any of them put down beside you while it walks in.
import { openGame, check } from './lib/harness.mjs';

export const name = 'horde: it comes to you, soon and all together, wherever you are';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    GS.RUN.journey = true; GS.RUN.layout = 'clinic'; GS.RUN.stop = STOPS.findIndex(s => s.id === 'clinic'); GS.RUN.district = STOPS[GS.RUN.stop].map;
    const out = [];
    // on the streets at the top, the middle and the bottom of St. Mary's
    for (const [tx, ty] of [[30, 6], [30, 25], [30, 56]]) {
      newRun(); GS.state = 'play';
      const P = GS.P, r = { at: [tx, ty], put: 0 }, x0 = (tx + 0.5) * TILE, y0 = (ty + 0.5) * TILE, dt = 1 / 30;
      const go = () => { if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } P.x = x0; P.y = y0; P.vx = P.vy = 0; P.inv = 9; P.hp = S.maxHp; P.held = null; update(dt); tickWorld(dt); updateCamera(dt); };
      for (let i = 0; i < 20; i++) go();
      GS.wave = 3; GS.RUN.nextSig = { w: 4, s: 'horde' }; startWave(); GS.queue = [];
      r.n = GS.horde && GS.horde.n;
      let t = 0; const was = new Map();
      for (let i = 0; i < 30 * 90 && r.half === undefined; i++) {
        go(); const H = GS.horde; if (!H || H.startT > 0) continue;
        t += dt;
        let near = 0;
        for (const e of GS.enemies) if (e.horde && !e.dead) {
          const q = was.get(e); if (q && !H.alert && Math.hypot(e.x - q[0], e.y - q[1]) > 60 && Math.hypot(e.x - P.x, e.y - P.y) < 400) r.put++;
          was.set(e, [e.x, e.y]);
          if (Math.hypot(e.x - P.x, e.y - P.y) < 260) near++;
        }
        if (H.alert && r.alert === undefined) r.alert = Math.round(t);
        if (near >= 5 && r.first === undefined) r.first = Math.round(t);
        if (near >= H.n / 2) r.half = Math.round(t);
      }
      endHorde(); for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; out.push(r);
    }
    return out; })()`);
  await pg.close();
  for (const r of o) {
    const s = JSON.stringify(r);
    check(r.n === 200, `night 4 should bring the horde: ${s}`);
    check(r.alert <= 17, `it should come for you soon after it is called out: ${s}`);
    check(!r.put, `none of it should be put down beside you while it walks in: ${s}`);
    check(r.first <= 35 && r.half <= 35, `it should reach you soon, and most of it together: ${s}`);
  }
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return o.map(r => `after you at ${r.alert} s, by you ${r.first} s, half of it ${r.half} s`).join('; ');
}

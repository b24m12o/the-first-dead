/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Rolling at the last moment (game/closecall.js): whatever had thrown itself at you is left off balance and your roll is
// ready again sooner; rolled early, or not at all, nothing of the kind.
import { openGame, check } from './lib/harness.mjs';

export const name = 'last-moment roll: what lunged at you is off balance';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; GS.dir = null;
    const out = {}; GS.wave = 3; startWave(); GS.queue.length = 0; GS.nightDone = true;
    const P0 = [GS.P.x, GS.P.y];
    // when: the state it is in when you roll, straight across its way; null, never
    const go1 = (kind, make, when, wait = 0) => {
      const P = GS.P; GS.enemies.length = 0; [P.x, P.y] = P0; P.vx = P.vy = 0; P.hp = 100; P.inv = 0; P.dashCd = 0; P.dashT = 0; P.nick = null;
      const n0 = GS.RUN.metrics.nicks || 0;
      const e = makeEnemy(kind, P.x + 70, P.y); e.emerge = 1; e.aw = 9; make(e);
      let rolled = false, stag = 0, down = 0, stun = 0, cd = null, was = 0;
      for (let i = 0; i < 150; i++) {
        if (when && !rolled && e.st === when && was++ >= wait) { rolled = true; keys.KeyS = true; tryDash(); keys.KeyS = false; }
        update(1 / 60); tickWorld(1 / 60); GS.state = 'play';
        if (rolled && cd === null && (GS.RUN.metrics.nicks || 0) > n0) cd = P.dashCd;
        stag = Math.max(stag, e.stag || 0); down = Math.max(down, e.down || 0); stun += e.st === 'stun';
        if (P.hp < 100 && !rolled) break;
      }
      return { n: (GS.RUN.metrics.nicks || 0) - n0, rolled, stag, down, stun, cd };
    };
    const sk = e => { e.x -= 44; e.st = 'crouch'; e.stT = 0.3; };
    out.walker = go1('skitter', sk, 'leap'); out.early = go1('skitter', e => { e.x -= 20; e.st = 'move'; e.stT = 2; }, 'move'); out.none = go1('skitter', sk, null);
    out.brute = go1('beetle', e => { e.x += 60; e.st = 'rear'; e.stT = 0.2; }, 'charge', 8);
    out.full = S.dashCd;
    // a giant's blow, marked on the ground: from inside it, from outside it, and too early
    const boss = (dx, lead) => {
      const P = GS.P; GS.enemies.length = 0; [P.x, P.y] = P0; P.vx = P.vy = 0; P.hp = 100; P.inv = 0; P.dashCd = 0; P.nick = null;
      const e = makeEnemy('queen', P.x + 60, P.y); e.emerge = 1; e.btype = 'abom'; e.st = 'move'; const n0 = GS.RUN.metrics.nicks || 0;
      GS.warns.push({ t: 0, dur: 0.6, k: 'slam', owner: e, x: P.x + dx, y: P.y, r: 60 });
      nickFrom(P);
      P.nick.t = 0; GS.warns[GS.warns.length - 1].t = 0.6 - lead; P.inv = 9;
      for (let i = 0; i < 60; i++) { update(1 / 60); GS.state = 'play'; }
      GS.warns.length = 0; P.inv = 0;
      return (GS.RUN.metrics.nicks || 0) - n0;
    };
    out.bIn = boss(20, 0.2); out.bOut = boss(140, 0.2); out.bEarly = boss(20, 0.58);
    return out;
  })()`);
  await pg.close();
  const { walker, early, none, brute, full } = o;
  check(walker.n === 1 && walker.down > 0.3, `a lunge rolled out of: ${JSON.stringify(walker)}`);
  check(walker.cd <= full * 0.36, `the roll is ready again in ${walker.cd}`);
  check(early.rolled && early.n === 0, `rolled well before it lunged: ${JSON.stringify(early)}`);
  check(none.n === 0, 'never rolled, and it counted');
  check(brute.n === 1 && brute.stun > 45 && brute.stun < 100, `a charge rolled out of: ${JSON.stringify(brute)}`);
  check(
    o.bIn === 1 && o.bOut === 0 && o.bEarly === 0,
    `a giant's blow: ${o.bIn} in it, ${o.bOut} out of it, ${o.bEarly} too early`
  );
  check(!errs.length, errs.join('; '));
  return `a walker falls, a brute stands ${brute.stun} ticks; the roll back in ${walker.cd.toFixed(2)} of ${full} s`;
}

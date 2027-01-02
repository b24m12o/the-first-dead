/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The bridge's railings are solid (src/world/nav.js): where they run on over the bank you, the dead and your people
// walked through them. You stop at one walking or rolling, and can still walk to the bridge's box and round its ends. A
// crowd of 150, half of it on the far side, comes round the ends to you, or gets its hands on you over it, and none of it is pushed through, and a survivor
// left on the other side of one comes round it too. Shots and sight still go over.
import { openGame, check } from './lib/harness.mjs';

export const name = "railing: nobody walks through the bridge's railings, and a crowd finds its way round them";
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'bridge'); GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); GS.luOpenT = 0; GS.wave = 11; GS.horde = null;
    const P = GS.P, R = SPAN.rails, out = { drawn: 0, you: 0, tried: 0, crowd: [], box: 0 };
    const crossed = (x0, y0, x1, y1) => R.some(([y, a, c]) => y0 < y !== y1 < y && (x => x > a && x < c)(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)));
    const fr = () => { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.queue = []; P.hp = S.maxHp; P.held = null; update(1 / 60); tickWorld(1 / 60); };
    // solid from end to end of what's drawn
    for (const d of GS.decor) if (d.kind === 'rail' && !R.some(([y, a, c]) => Math.abs(y - d.y) < 1 && d.x - 39 > a - 2 && d.x + 39 < c + 2)) out.drawn++;
    // you, straight at them from both sides, at a walk and as fast as a roll
    for (const [y, a, c] of R) for (let x = a + 6; x < c - 6; x += 9) for (const s of [-1, 1]) for (const v of [S.speed, DASH.sp]) { const o = { x, y: y + s * 22, vx: 0, vy: 0, r: P.r }; if (blockPt(o.x, o.y)) continue; collide(o); if (Math.abs(o.x - x) > 1 || (o.y - y) * s < 9) continue; out.tried++;
      for (let i = 0; i < 30; i++) { o.vy = -s * v; o.vx = 0; const x0 = o.x, y0 = o.y; o.y += o.vy / 60; collide(o); if (crossed(x0, y0, o.x, o.y)) { out.you++; break; } } }
    buildFlow(SPAN.cx, 30 * TILE); out.box = reachPt(GS.span.x, GS.span.y) && !blockPt(GS.span.x, GS.span.y);
    out.sees = [10, 20, 30, 40, 50, 60].some(d => los(R[0][1] + d, R[0][0] - 20, R[0][1] + d, R[0][0] + 20));
    // a crowd, you on the road by a railing's end and then on the bank against one
    const bank = (() => { for (const [y, x0, x1] of R) for (const [e, d] of [[x0, 1], [x1, -1]]) for (let k = 40; k > 3; k -= 3) { const s = y === R[0][0] ? -1 : 1, X = e + d * k, Y = y + s * 13; if (!blockPt(X, Y) && !inRiver(X, Y, -4) && reachPt(X, Y)) return [X, Y]; } return null; })();
    out.bank = bank;
    for (const [px, py] of [[R[0][1] + 45, R[0][0] + 40], bank || [R[0][1] - 10, R[0][0] - 13]]) {
      GS.enemies.length = 0; P.x = px; P.y = py; GS.flowTile = -1; buildFlow(px, py); const E = [];
      for (let k = 0; E.length < 150 && k < 9000; k++) { const a = Math.random() * TAU, d = 120 + Math.random() * 300, x = px + Math.cos(a) * d, y = py + Math.sin(a) * d; if (blockPt(x, y) || !reachPt(x, y) || R.some(q => Math.abs(y - q[0]) < 14)) continue; const e = makeEnemy(k % 9 ? 'skitter' : 'hound', x, y); if (!GS.enemies.includes(e)) GS.enemies.push(e); e.emerge = 1; e.aw = 99; E.push(e); }
      const far = E.filter(e => railAcross(e.x, e.y, px, py)), was = E.map(e => [e.x, e.y]), got = new Set(); let through = 0;
      for (let f = 0; f < 60 * 14; f++) { P.x = px; P.y = py; P.vx = P.vy = 0; fr(); E.forEach((e, i) => { if (e.dead) return; const [x, y] = was[i]; if (crossed(x, y, e.x, e.y)) through++; was[i] = [e.x, e.y]; if (!railAcross(e.x, e.y, px, py) || Math.hypot(e.x - px, e.y - py) < 34) got.add(e); }); }
      // (the Guard's mines take some of them: those aren't counted)
      // (whoever's left is queueing at the end of it, behind the ones already on you: with those gone, they come)
      const left = far.filter(e => !got.has(e) && !e.dead); GS.enemies = left.slice();
      for (let f = 0; f < 60 * 25 && left.some(e => !e.dead && !got.has(e)); f++) { P.x = px; P.y = py; P.vx = P.vy = 0; fr(); for (const e of left) if (!railAcross(e.x, e.y, px, py) || Math.hypot(e.x - px, e.y - py) < 34) got.add(e); }
      const stuck = left.filter(e => !e.dead && !got.has(e) && R.some(([y, a, c]) => Math.abs(e.y - y) < 40 && e.x > a - 30 && e.x < c + 30)).length; // (one that wandered off and was sent round again is still walking)
      out.crowd.push([E.length, through, far.filter(e => got.has(e) || !e.dead).length, far.filter(e => got.has(e)).length, stuck]); }
    // you over the river and up the bank: they come along the deck, not to and fro round the end of it
    { GS.enemies.length = 0; const at = [792, 182], E = []; P.x = at[0]; P.y = at[1]; GS.flowTile = -1; buildFlow(...at);
      for (let k = 0; k < 14; k++) { const e = makeEnemy('skitter', 1322 + (k % 5) * 9, 1046 + Math.floor(k / 5) * 9); if (!GS.enemies.includes(e)) GS.enemies.push(e); e.emerge = 1; e.hunt = true; E.push(e); }
      for (let f = 0; f < 60 * 14; f++) { P.x = at[0]; P.y = at[1]; P.vx = P.vy = 0; for (const e of E) e.noProg = e.offN = 0; GS.blankT = GS.dryT = 0; fr(); } // (on their own feet: not brought round)
      out.over = [E.length, E.filter(e => e.dead || (e.x < SPAN.cx && e.roundT == null)).length]; }
    // one of your people, over it from you
    GS.enemies.length = 0; if (bank) { P.x = bank[0]; P.y = bank[1]; const s = Object.assign(makeSurvivor(P.x, P.y), { a: 0, cd: 0, aim: 0, look: 0, tint: [1, 1, 1] }); budSetup(s, rollBud()); GS.buddies = [s]; if (s) { [s.x, s.y] = bank; P.x = bank[0]; P.y = bank[1] + (bank[1] < 30 * TILE ? 48 : -48); let t = 0, x = s.x, y = s.y; out.friend = 'round'; while (railAcross(s.x, s.y, P.x, P.y) && t++ < 600) { x = s.x; y = s.y; P.vx = P.vy = 0; GS.enemies.length = 0; fr(); if (Math.hypot(s.x - x, s.y - y) < 30 && crossed(x, y, s.x, s.y)) out.friend = 'through'; } out.took = +(t / 60).toFixed(1); } }
    return out; })()`);
  await pg.close();
  const s = JSON.stringify(o);
  check(o.drawn === 0, `solid for all of the length that's drawn: ${s}`);
  check(o.tried > 100 && o.you === 0, `you can't walk or roll through one: ${s}`);
  check(o.box && o.sees, `the box can be walked to, and you see over the railing: ${s}`);
  for (const [n, through, far, got, stuck] of o.crowd) {
    check(n > 100 && far > 5, `a crowd on both sides of it: ${s}`);
    check(through === 0, `none of the crowd goes through it: ${s}`);
    check(got > far * 0.7, `the ones on the far side come round it, or reach you over it: ${s}`);
    check(stuck === 0, `and the rest once there's room, none left stood against it: ${s}`);
  }
  check(o.over[1] > o.over[0] * 0.8, `with you over the river, they cross the bridge: ${s}`);
  check(!o.bank || (o.friend === 'round' && o.took < 6), `your own people come round it: ${s}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.tried} tries at them; of a crowd, ${o.crowd.map(c => `${c[3]} of ${c[2]}`).join(' and ')} came round`;
}

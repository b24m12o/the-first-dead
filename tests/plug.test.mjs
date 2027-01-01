/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination's own fight (actors/plug.js): bullets do little to its plates, and the power boxes stand up to yours
// till its tail is in one. It goes to one by itself, stays between you and it but comes round slowly; the box blown with
// its tail in it throws it on its back, where a third of it goes at the most, and it's up on its hands again. Left at a
// box it drinks it dry and has a little back. The last of it goes on its back, and with no box left its plates are only
// plates. One body all through: nothing of it jumps from one frame to the next.
import { openGame, check } from './lib/harness.mjs';

export const name = 'plug: the Abomination at the power boxes';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 200 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.abom')); i++)
    await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { abom: 1 }; startPractice('abom'); __god();
    const P = GS.P, out = {}, jumps = [];
    let B = null, was = '', far = 0, see = true;
    const bones = e => { const J = []; abomBones(abomPose(e), FIG.models.abom.rest, FIG.models.abom.ends, (b, R, at) => J.push([...at])); return J; };
    const st = (n, f) => { for (let i = 0; i < n; i++) {
      if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip();
      if (f) f(GS.boss);
      update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); const q = GS.boss; P.hp = S.maxHp; GS.queue = []; for (const e of GS.enemies) if (e !== q && e.type !== 'egg') e.dead = true;
      if (q && see && q.emerge >= 1 && GS.state === 'play') { const now = bones(q), k = abomK(q); // (how far a bone goes in a frame, beside its body)
        if (B) for (let j = 0; j < now.length; j++) { const d = Math.hypot(now[j][0] - B[j][0], now[j][1] - B[j][1], now[j][2] - B[j][2]) / k; if (d > far) { far = d; out.farAt = was + ' to ' + q.st + ', bone ' + j; } if (d > 30) jumps.push(was + ' to ' + q.st + ' bone ' + j + ': ' + d.toFixed(1)); }
        B = now; was = q.st; } } };
    for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
    const q = GS.boss; if (!q || q.btype !== 'abom') return { err: 'no Abomination: ' + (q && q.btype) };
    for (let i = 0; i < 600 && (q.emerge < 1 || q.st !== 'move'); i++) st(1);
    const live = () => crystals.filter(c => c.alive && c.hue !== 2), hit = d => { const h = q.hp; hurtEnemy(q, d, false, 1, 0, 0, 'bolt', q.x, q.y); return h - q.hp; },
      stay = e => { e.leapT = e.vlT = e.lobT = e.tailT = e.chargeT = e.k2T = 99; };
    out.boxes = live().length;
    out.plate = hit(100);
    { const c = live()[0]; hitCrystal(c, 9999, 1, 0); out.kept = c.alive; }
    // it goes to one by itself
    const feed = s => { let t = 0; for (; t < 60 * s && !(q.st === 'drink' && q.plug.on); t++) st(1, stay); return q.st === 'drink' ? +(t / 60).toFixed(1) : -1; };
    out.fed = feed(25);
    if (out.fed < 0) return { ...out, err: 'it never fed: ' + q.st };
    // you to one side of it: it comes round, but not as fast as you can
    { const c = q.plug.c, th0 = q.plug.th; P.x = c.x + Math.cos(th0 + 1.5) * 110; P.y = c.y + Math.sin(th0 + 1.5) * 110; const X = P.x, Y = P.y; st(60, e => { stay(e); P.x = X; P.y = Y; });
      out.turned = Math.abs(angDiff(th0, q.plug.th)); out.mark = plugMark() && plugMark().label; out.by = Math.round(Math.hypot(q.x - c.x, q.y - c.y)); out.atBox = hit(100);
      out.tail = Math.round(Math.hypot(bones(q)[28][0] - c.x, bones(q)[28][1] - c.y)); 
      // its box, blown
      hitCrystal(c, 9999, 1, 0); out.blown = !c.alive; out.fried = q.st; }
    for (let i = 0; i < 200 && q.st !== 'belly'; i++) st(1, stay);
    out.belly = q.st; st(20, stay); out.soft = hit(50);
    { const h0 = q.hp; q.ph = 0; for (let i = 0; i < 400 && q.st === 'belly'; i++) { hit(400); st(1, stay); } out.took = 1 - q.hp / q.maxHp; out.up = q.st; out.more = hit(400); }
    for (let i = 0; i < 300 && q.st !== 'move'; i++) st(1, stay);
    out.after = q.st; out.plate2 = hit(100);
    // left at a box: dry, and some of its strength back
    out.fed2 = feed(30);
    { const c = q.plug && q.plug.c, h = q.hp; for (let i = 0; i < 60 * 16 && q.st === 'drink'; i++) st(1, e => { stay(e); P.x = c.x + 300; P.y = c.y; }); out.dry = c && !c.alive; out.back = (q.hp - h) / q.maxHp; }
    // nearly done: a round won't finish it off its back, but on it will
    q.hp = q.maxHp * 0.2; st(5, stay); out.fed3 = feed(30);
    if (q.plug) hitCrystal(q.plug.c, 9999, 1, 0);
    for (let i = 0; i < 200 && q.st !== 'belly'; i++) { hit(9999); st(1, stay); }
    out.alive = !q.dead; hit(9999); hit(9999); out.dead = q.dead; out.onBack = !!q.fry; st(60);
    const d = GS.enemies.includes(q) || q.dying !== undefined; out.fx = d;
    out.far = +far.toFixed(1); out.jumps = jumps.slice(0, 8);
    // no box left anywhere: ordinary armour
    { const e = { type: 'queen', btype: 'abom', st: 'move' }; out.hard = abomHard(e); for (const c of live()) c.alive = false; out.none = abomHard(e); }
    return out; })()`);
  await pg.close();
  check(!o.err, o.err + ' ' + JSON.stringify(o));
  const all = JSON.stringify(o);
  check(o.boxes >= 8, `the streets by St. Mary's should have power boxes enough: ${o.boxes}`);
  check(o.plate > 0 && o.plate < 20 && o.atBox < 20, 'bullets should do little to its plates: ' + all);
  check(o.kept, 'a box should stand till its tail is in it');
  check(o.fed < 22, `it should go and feed by itself: ${o.fed} s`);
  check(o.turned > 0.1 && o.turned < 0.5, `it should come round slowly: ${o.turned} in a second`);
  check(/SHOOT/.test(o.mark) && o.by > 50 && o.by < 85 && o.tail < 14, 'its tail should be in the box marked: ' + all);
  check(o.blown && o.fried === 'fried' && o.belly === 'belly', 'the box blown should throw it on its back: ' + all);
  check(o.soft > o.plate * 5, `its belly should be soft: ${o.soft} for 50, ${o.plate} for 100 on its back`);
  check(o.took < 0.42 && o.up === 'right' && !o.more, 'a third of it at the most, each time it is over: ' + all);
  check(o.after === 'move' && o.plate2 < 20, 'it should be on its hands again, its plates with it: ' + all);
  check(o.dry && o.back > 0.02 && o.back < 0.15, 'a box drunk dry should give it a little back: ' + all);
  check(o.alive && o.dead && o.onBack, 'the last of it should go on its back: ' + all);
  check(!o.jumps.length, `nothing of it should jump from one frame to the next: ${o.jumps.join(' | ')}`);
  check(o.hard && !o.none, 'with no box left its plates should be only plates: ' + all);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `fed after ${o.fed} s, thrown over, ${Math.round(o.took * 100)}% gone in one; no bone moves over ${o.far} in a frame (${o.farAt})`;
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination's own fight (actors/plug.js, abom-moves.js): bullets do little to its plates, and the power boxes stand
// up to yours till its tail is in one. It goes to one by itself, stays between you and it but comes round slowly; the box
// blown with its tail in it throws it over, and it's up again at once, split open: hurt wherever it's hit, and coming
// straight at you, never lying still to be shot. A third of it goes at the most before its plates knit; the last of it
// goes as it comes for you. Shot down the throat as it heaves, it chokes. Left at a box it drinks it dry and has a little
// back, and only then are you told how, once. With no box left its plates are only plates. One body all through: nothing
// of it jumps from one frame to the next.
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
      stay = e => { e.moveT = 99; }, near = (d, a = 0.4) => { P.x = q.x + Math.cos(q.a + a) * d; P.y = q.y + Math.sin(q.a + a) * d; };
    let told = 0; { const r0 = radio; radio = function (l) { if (l === BOSS_RADIO.abom.how) told++; return r0.apply(this, arguments); }; }
    GS.meta.tips = {}; GS.meta.trophies = {};
    out.boxes = live().length;
    out.plate = hit(100);
    { const c = live()[0]; hitCrystal(c, 9999, 1, 0); out.kept = c.alive; }
    // its throat, as it heaves: bare, and it chokes on enough of it
    q.ph = 0; q.a = q.face; ABOM_MOVES.spit.go(q, 0); const throat = d => { const h = q.hp; hurtEnemy(q, d, false, 1, 0, 0, 'bolt', q.x + Math.cos(q.a) * 20, q.y + Math.sin(q.a) * 20); return h - q.hp; };
    st(10, stay); out.throat = throat(100); throat(q.maxHp * 0.03); st(2, stay); out.choked = q.stunT > 0 && q.st === 'move'; st(120, stay); q.hp = q.maxHp;
    // it goes to one by itself
    const feed = s => { let t = 0; for (; t < 60 * s && !(q.st === 'drink' && q.plug.on); t++) st(1, stay); return q.st === 'drink' ? +(t / 60).toFixed(1) : -1; };
    out.fed = feed(25);
    if (out.fed < 0) return { ...out, err: 'it never fed: ' + q.st };
    // you to one side of it: it comes round, but not as fast as you can
    { const c = q.plug.c, th0 = q.plug.th; P.x = c.x + Math.cos(th0 + 1.5) * 110; P.y = c.y + Math.sin(th0 + 1.5) * 110; const X = P.x, Y = P.y; st(60, e => { stay(e); P.x = X; P.y = Y; });
      out.turned = Math.abs(angDiff(th0, q.plug.th)); out.mark = plugMark(); out.by = Math.round(Math.hypot(q.x - c.x, q.y - c.y)); out.atBox = hit(100);
      out.tail = Math.round(Math.hypot(bones(q)[28][0] - c.x, bones(q)[28][1] - c.y)); }
    // left at it: dry, some of its strength back, and now you're told; the next one's marked
    { q.hp = q.maxHp * 0.8; const c = q.plug.c, h = q.hp; for (let i = 0; i < 60 * 20 && q.st === 'drink'; i++) st(1, e => { stay(e); P.x = c.x + 300; P.y = c.y; }); out.dry = !c.alive; out.back = (q.hp - h) / q.maxHp; out.told = told; }
    out.fed2 = feed(30); out.mark2 = plugMark() && plugMark().label;
    { const c = q.plug.c; hitCrystal(c, 9999, 1, 0); out.blown = !c.alive; out.fried = q.st; out.known = abomKnown(); }
    const stages = [], over = () => { let t = 0; while (t < 400 && !q.live) { if (stages[stages.length - 1] !== q.st) stages.push(q.st); hit(400); st(1, stay); t++; } return t / 60; };
    q.hp = q.maxHp; out.down = over(); out.stages = stages.join(' '); out.held = q.hp / q.maxHp;
    // split open: it's hurt, and it comes for you and strikes, by itself
    out.soft = hit(50); let hurt = 0, apart = 0, still = 0; { const h0 = hurtPlayer; hurtPlayer = function () { if (!arguments[4]) hurt++; /* (not its bumping into you) */ return h0.apply(this, arguments); }; near(200);
      for (let i = 0; i < 60 * 9 && q.live; i++) { const X = P.x, Y = P.y; st(1); P.x = X; P.y = Y; P.vx = P.vy = 0; apart = Math.hypot(q.x - X, q.y - Y); if (q.recT > 0 || q.stunT > 0) still++; } hurtPlayer = h0; }
    out.hurt = hurt; out.apart = Math.round(apart); out.still = +(still / 540).toFixed(2); out.live1 = !!q.live;
    { const h0 = q.hp; let t = 0; for (; t < 60 * 20 && q.live; t++) { hit(400); st(1); } out.took = (h0 - q.hp) / q.maxHp; out.left = q.hp / q.maxHp; out.tookT = +(t / 60).toFixed(1); }
    st(120, stay); out.plate2 = hit(100);
    // held on to long enough, its plates knit by themselves
    q.hp = q.maxHp; q.ph = 0; splitOpen(q); { const h = q.hp; for (let i = 0; i < 6; i++) hit(300); out.burst = (h - q.hp) / q.maxHp; } q.live.t = 99; q.st = 'move'; q.act = null; st(4, stay); out.shut = !q.live;
    // nearly done: nothing finishes it through its plates, but split open it goes, as it comes at you
    q.hp = q.maxHp * 0.2; st(150, stay); hit(99999); out.alive = !q.dead; out.fed3 = feed(30);
    if (q.plug) hitCrystal(q.plug.c, 9999, 1, 0);
    over(); out.up = !q.dead && !!q.live; for (let i = 0; i < 60 * 15 && !q.dead; i++) { hit(9999); st(1); } out.dead = q.dead; st(60);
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
  check(
    !o.mark && o.by > 50 && o.by < 85 && o.tail < 14,
    'its tail should be in the box, and nothing said of it yet: ' + all
  );
  check(o.throat > o.plate * 5 && o.choked, 'shot down the throat as it heaves, it should choke: ' + all);
  check(o.dry && o.back > 0.02 && o.back < 0.2, 'a box drunk dry should give it a little back: ' + all);
  check(
    o.told === 1 && /SHOOT/.test(o.mark2) && o.known,
    'let it drink one dry and you should be told how, once: ' + all
  );
  check(
    o.blown && o.fried === 'fried' && /fried belly right/.test(o.stages),
    'the box blown should throw it over: ' + all
  );
  check(o.down < 2.8 && o.held > 0.66, `it shouldn't lie there to be shot: ${o.down} s, ${o.held} left of it`);
  check(o.soft > o.plate * 2, `split open it should be hurt: ${o.soft} for 50, ${o.plate} for 100 on its plates`);
  check(o.hurt >= 2 && o.apart < 90 && o.still < 0.5, 'and it should come for you, and strike: ' + all);
  check(o.live1 && o.took < 0.4 && o.left > 0.6, 'a third of it at the most: ' + all);
  check(o.burst < 0.25, `nor all of that at once, whatever the gun: ${o.burst}`);
  check(o.plate2 < 20 && o.shut, 'then its plates should knit: ' + all);
  check(o.alive && o.up && o.dead, 'the last of it should go as it comes at you: ' + all);
  check(!o.jumps.length, `nothing of it should jump from one frame to the next: ${o.jumps.join(' | ')}`);
  check(o.hard && !o.none, 'with no box left its plates should be only plates: ' + all);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `fed after ${o.fed} s, up again ${o.down.toFixed(1)} s after the box went, ${o.hurt} blows at you in 9 s; no bone moves over ${o.far} in a frame (${o.farAt})`;
}

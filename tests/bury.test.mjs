/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How the Gravekeeper is beaten (actors/bury.js): bullets do next to nothing to him on his feet, and never finish him.
// Down in an open grave, its headstone is shot over onto him; under it he can be hurt, by a third of what he has at the
// most; he throws it off, and that grave's gone; he rings, and another falls in. He's killed under a stone, and goes
// into the ground with his coffin, the stone over him.
import { openGame, check } from './lib/harness.mjs';

export const name = 'bury: hard on his feet, hurt under a headstone, and buried by one';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  for (let i = 0; i < 200 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { grave: 1 }; startPractice('grave'); __god();
    const P = GS.P, out = { took: [] };
    const st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); P.hp = S.maxHp; } };
    for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
    const q = GS.boss; for (let i = 0; i < 600 && (q.emerge < 1 || q.st !== 'move'); i++) st(1);
    out.pits = GS.pits.length;
    const quiet = () => { q.mortT = q.hkT = q.k2T = q.tailT = q.dvT = 99; q.burn = 0; GS.queue = []; for (const e of GS.enemies) if (e !== q) e.dead = true; };
    const hit = d => { const hp = q.hp; hurtEnemy(q, d, false, 0, 0, 0, 'bolt', q.x, q.y + 20); return hp - q.hp; };
    const open = () => GS.pits.filter(p => !p.filled).length;
    const into = p => { P.x = p.x + TILE * 1.6; P.y = p.y + TILE * 2.4; q.st = 'move'; q.busyT = q.recT = q.stunT = 0; q.x = p.x + 3; q.y = p.y - 20; q.blindT = 9; makeNoise(p.x, p.y + 200, 900, true); for (let i = 0; i < 240 && q.st !== 'pit'; i++) { st(1); quiet(); } q.blindT = 0; st(20); return q.st; };
    // (your own rounds, the crosshair on the stone, from across the grave with him in the way, from the fastest gun: they went into him, or past it in a frame, and it never fell)
    const topple = p => { const g = stoneAt(headOf(p)); let t = 0; P.gun = 'hunter'; for (; t < 300 && q.st === 'pit' && !q.ducks; t++) { P.x = p.x + 10; P.y = p.y + TILE * 2.4; P.mag.hunter = 6; updateCamera(9); mouse.x = (g.x - cam.x) * ZOOM; mouse.y = (g.y - 10 - cam.y) * ZOOM; mouse.down = t > 20; q.swingCd = GS.time + 9; st(1); quiet(); } mouse.down = false; out.felled = Math.max(out.felled || 0, t); for (let i = 0; i < 150 && q.st === 'pit'; i++) { st(1); quiet(); } return q.st; };
    // on his feet: a tenth of it gets through, and it never kills
    quiet(); q.hkT = q.mortT = 99; q.face = q.a = Math.atan2(P.y - q.y, P.x - q.x);
    out.foot = hit(1000) / 1000;
    for (let i = 0; i < 400; i++) hit(20000);
    out.footLeft = q.hp / q.maxHp; out.footDead = q.dead; q.hp = q.maxHp; q.ph = 0;
    // no headstone on him: down in a grave he's hurt a little, and not killed either
    let p = GS.pits.find(p => !p.filled); out.in = into(p);
    for (let i = 0; i < 200; i++) hit(20000);
    out.pitLeft = q.hp / q.maxHp; q.hp = q.maxHp; q.ph = 0;
    out.loose = GS.shook.has(headOf(p));
    // and it over on him: now, as hard as you like, a third of him and no more, and he throws it off
    out.under = topple(p); out.stone = !!p.stone; out.headFree = grid[headOf(p)] === 0;
    render(); out.gl = gl.getError();
    const hp0 = q.buHp; out.buried = hit(300) / 300; for (let i = 0; i < 100; i++) hit(20000);
    out.took1 = (hp0 - q.hp) / q.maxHp; out.alive = !q.dead;
    let t = 0; for (; t < 60 * 12 && (q.st === 'buried' || q.st === 'pit'); t++) { st(1); quiet(); q.knT = 99; }
    out.offT = +(t / 60).toFixed(1); out.after = q.st; out.gone = p.filled && !p.stone; out.eyes = q.blindT; out.z = q.z; out.thrown = (GS.lying || []).filter(l => String(l.m).startsWith('grave')).length + (GS.dropped || []).length;
    // he rings when there are few left, and the ground falls in
    for (const g of GS.pits) if (!g.filled && open() > 1) shutGrave(g);
    { const n = GS.pits.length; P.x = p.x + 60; P.y = p.y + 60; const s = sinkGrave(); out.sank = GS.pits.length - n; st(90); out.newSolid = !!s && !s.sinks && s.tiles.every(i => grid[i] === 1); }
    // the last of him: under one
    q.hp = q.maxHp * 0.2; q.ph = 2; p = GS.pits.find(p => !p.filled); out.in2 = into(p); out.under2 = topple(p);
    for (let i = 0; i < 100 && !q.dead; i++) hit(20000);
    out.dead = q.dead; out.tomb = !!GS.tomb; out.street = GS.corpses.includes(q);
    let d = 1e9; for (const k of GS.pickups) d = Math.min(d, Math.abs(k.x - p.x)); out.lootOut = d > TILE / 2;
    render(); out.gl2 = gl.getError();
    st(60 * 4); out.laid = GS.tomb && GS.tomb.done; out.shut = p.filled && !p.stone && p.tiles.every(i => grid[i] === 0); out.over = (GS.lying || []).some(l => l.id === 'tomb');
    return out; })()`);
  await pg.close();
  const s = JSON.stringify(o);
  check(
    o.felled < 150,
    `aimed at from across the grave, the headstone should fall in a few rounds: ${o.felled} frames`
  );
  check(o.foot > 0 && o.foot < 0.2, `on his feet bullets should do next to nothing: ${o.foot} of each`);
  check(!o.footDead && o.footLeft > 0.02, `he should never be killed on his feet: ${o.footLeft} left`);
  check(o.in === 'pit' && o.loose, 'blind, he should fall in, and its headstone come loose: ' + s);
  check(o.pitLeft > 0.02, `nor down in a grave with nothing on him: ${o.pitLeft} left`);
  check(o.under === 'buried' && o.stone && o.headFree, 'its headstone should come down on him: ' + s);
  check(o.buried > o.foot * 4, `under it he should be hurt: ${o.buried} against ${o.foot} on his feet`);
  check(o.alive && o.took1 > 0.25 && o.took1 < 0.36, `a third of him and no more, each time: ${o.took1}`);
  check(
    o.after === 'move' && o.gone && o.z === 0,
    'he should throw it off and climb out, and that grave be gone: ' + s
  );
  check(o.eyes > 4, `and come out of it blind, his eyes full of earth: ${o.eyes} s`);
  check(o.sank === 1 && o.newSolid, 'another grave should fall in, and be one: ' + s);
  check(o.under2 === 'buried' && o.dead && o.tomb && !o.street, 'he should be killed under a stone, and go down: ' + s);
  check(o.lootOut, 'what he had on him should be beside the grave, not in it');
  check(o.laid && o.shut && o.over, 'the earth should close over him and the stone lie on it: ' + s);
  check(!o.gl && !o.gl2, `it should draw cleanly: ${o.gl}, ${o.gl2}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${Math.round(o.foot * 100)}% gets through on his feet, ${Math.round(o.buried * 100)}% under a stone; ${Math.round(o.took1 * 100)}% of him a burial; off after ${o.offT} s; killed under one and laid to rest`;
}

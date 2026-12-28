/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination comes after you into a shop through its roof: the ceiling sheds plaster first, then there's a hole in
// it and boards on the floor, and it goes out by the same hole. In the open it breaks nothing. And while a boss is on
// you the radio doesn't explain what the place has to offer, not even a line that was already waiting: that keeps.
import { openGame, check } from './lib/harness.mjs';

export const name = 'roofbreak: a boss leaping into a shop breaks its roof; place hints wait till it is dead';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null;
    const at = STOPS[stopAt(5)], out = {};
    GS.RUN.journey = true; GS.RUN.stop = stopAt(5); GS.RUN.layout = at.id; GS.RUN.district = at.map; newRun();
    GS.state = 'play'; GS.wave = 5; GS.nightLive = true;
    const P = GS.P, step = () => { GS.spawnT = 1e9; GS.queue = ['skitter']; P.hp = S.maxHp; P.inv = 9; update(1 / 60); tickWorld(1 / 60); };
    const shop = houses.find(h => h.roof && !h.open && h.style === 'store' && h.w >= 7 && h.h >= 7);
    if (!shop) return { err: 'no shop' };
    let spot = null, street = null;
    for (let j = 2; j < shop.h - 2 && !spot; j++) for (let i = 2; i < shop.w - 2 && !spot; i++) { const x = (shop.x + i + 0.5) * TILE, y = (shop.y + j + 0.5) * TILE; if (!solidPt(x, y)) spot = [x, y]; }
    for (let r = 6; r < 16 && !street; r++) for (let a = 0; a < 6.28 && !street; a += 0.3) { const x = spot[0] + Math.cos(a) * r * TILE, y = spot[1] + Math.sin(a) * r * TILE; if (x > 240 && y > 240 && x < WW - 240 && y < WH - 240 && !solidPt(x, y) && !roofOver(x, y)) street = [x, y]; }
    [P.x, P.y] = spot; GS.enemies.length = 0;
    const e = makeEnemy('queen', ...street); e.btype = 'abom'; e.emerge = 1; GS.boss = e; if (!GS.enemies.includes(e)) GS.enemies.push(e);
    step();
    // (as it leaps of itself: bossAbom)
    const leap = (x, y) => { e.stunT = 0; e.st = 'crouch'; e.stT = 0.3; e.ldur = 0.8; e.busyT = 3; e.tx = x; e.ty = y; e.lc = 9; let n = 0, shed = 0;
      while ((e.st === 'crouch' || e.st === 'leap') && n++ < 200) { const k = GS.parts.length; step(); if (e.st === 'leap' && GS.parts.length > k) shed++; } return shed; };
    // a line about the place, waiting to be said as it comes up
    GS.radioQ = [{ t: RADIO.place.bell || RADIO.place.oxy, who: 'Reyes', pri: 2, at: GS.time, ph: 'night', place: 'oxy' }]; GS.radioT = -1; GS.radioCur = null; $('hint').classList.remove('show'); GS.RUN.told = { oxy: 1 };
    radioTick(0.1); out.said = !!GS.radioCur; out.owed = !GS.RUN.told.oxy; out.now = tellPlace('oxy', RADIO.place.oxy);
    out.shed = leap(...spot); out.holes = (shop.holes || []).length; out.boards = GS.dropped.filter(d => d.n === 'st_joist').length;
    out.under = shop.holes && Math.hypot(shop.holes[0].x - spot[0], shop.holes[0].y - spot[1]);
    leap(...street); out.again = shop.holes.length; out.all = houses.reduce((n, h) => n + (h.holes || []).length, 0);
    out.street = [Math.abs(e.x - street[0]) < 60, !roofOver(e.x, e.y)];
    e.dead = true; GS.boss = null; GS.radioQ = []; out.after = tellPlace('oxy', RADIO.place.oxy);
    return out; })()`);
  check(!o.err, o.err);
  check(!o.said && o.owed && !o.now, `with the boss on you the place hint should wait: ${JSON.stringify(o)}`);
  check(o.after, 'with it dead, the hint should come');
  check(o.shed > 5, `the ceiling should shed plaster before it gives: ${o.shed}`);
  check(
    o.holes === 1 && o.under < 80 && o.boards > 3,
    `it should leave a hole over where it landed: ${JSON.stringify(o)}`
  );
  check(o.again === 1 && o.all === 1, `out by the same hole, and none in the street: ${JSON.stringify(o)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `plaster for ${o.shed} frames, one hole ${Math.round(o.under)} from where it landed, ${o.boards} boards down; the hint waited`;
}

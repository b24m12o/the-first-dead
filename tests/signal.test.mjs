/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The three signals at Mill River (game/signal.js): nobody comes till you start the generator; each rush comes from the
// side you've been told, and for the generator; the signal stands while they're at it; left too long, they find you
// without it; and what Hawk got counts on the last night, all three, two, or none.
import { openGame, check } from './lib/harness.mjs';

export const name = 'the signals at the bridge: you start each rush, and it comes from the side you were told';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'bridge'), out = {};
    GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); GS.luOpenT = 0;
    const put = (x, y) => { const P = GS.P; P.x = x; P.y = y; P.vx = P.vy = 0; };
    let at = null;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.P.hp = S.maxHp; if (at) put(...at); if (each && each(i) === false) return; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const night = () => { GS.enemies.length = 0; GS.buddies.length = 0; GS.nightDone = false; GS.wave = 11; GS.RUN.voice = 'Hawk'; GS.RUN.job = { t: 'relay', rw: 'scrap' }; GS.RUN.nextSig = null; GS.boss = null; startWave(); return GS.obj; };
    const live = () => GS.enemies.filter(e => !e.dead && e.type !== 'flower'), clear = () => { GS.enemies.length = 0; };
    // (one pinned under a car isn't of the rush: it was lying there)
    const seen = new Set(), from = { w: 0, e: 0 }, watch = () => { for (const e of GS.enemies) if (!seen.has(e)) { seen.add(e); if (e.pin || e.lurk) continue; from[e.x < SPAN.cx ? 'w' : 'e']++; } }, count = () => { const r = [from.w, from.e]; from.w = from.e = 0; return r; };
    let O = night(), C = O.call;
    out.set = [!!C, GS.RUN.sg.cuts.length, O.title];
    // the night waits for you
    at = [O.x - 70, O.y - 120]; go(8); out.before = [live().length, C.on];
    at = [O.x - 30, O.y + 3]; go(0.5); out.half = C.on; go(0.8); out.on = C.on; out.said = callText();
    // the first rush: from the road on your own bank, and for the generator, not you
    at = [O.x + 300, O.y - 250]; go(9, watch); out.first = count();
    out.goes = live().filter(e => !e.kind && !e.big && objTarget(e) === O).length; out.hunt = live().filter(e => !e.kind && !e.big).length;
    // one of them at it: the clock stands, and it suffers
    clear(); GS.queue = GS.queue.slice(0, GS.RUN.sg.m - GS.RUN.sg.cuts[0]); GS.RUN.sg.i = 1; GS.RUN.sg.lull = 25; go(0.2);
    const z = makeEnemy('skitter', O.x - 20, O.y); z.emerge = 1; z.hp = z.maxHp = 1e6; go(1); const p0 = C.p, h0 = O.hp; go(2); out.stands = [C.p - p0, h0 - O.hp, /breaking up/.test(callText())];
    clear(); const p1 = C.p; go(3); out.runs = C.p > p1; go(20, () => C.n < 1);
    out.sent = [C.n, C.on, GS.RUN.signals]; out.more = live().length;
    // it cools first
    at = [O.x - 30, O.y + 3]; go(4); out.cool = C.on; clear(); go(6.5); out.again = C.on; seen.clear(); count();
    at = [O.x - 30, O.y + 60]; go(7, watch); out.second = count(); out.mark = spanMark() && /BRIDGE/.test(spanMark().label);
    // left alone too long: they come without it, and it can still be started
    O = night(); C = O.call; seen.clear(); count(); at = [O.x - 70, O.y - 120]; go(CALL.wait[0] + 4, watch); out.late = [C.late, C.on, live().length > 0]; at = [O.x - 30, O.y + 3]; go(1.3); out.lateOn = [C.on, C.late];
    // broken: with two of them through it still did what it was for, with one it didn't
    const broke = n => { const O = night(); O.call.n = n; GS.RUN.signals = n; O.hp = 0; at = null; go(0.1); return [O.done, O.failed, GS.RUN.relayOk]; };
    out.two = broke(2); out.one = broke(1);
    GS.ev = null;
    out.land = [0, 1, 2, 3].map(n => { GS.RUN.signals = n; GS.RUN.relayOk = n >= 2; GS.evac = null; GS.horde = null; startEvac(); const l = GS.evac.land; GS.evac = null; GS.horde = null; return l; });
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.set[0] && o.set[1] === 2, 'the night is the three signals: ' + s);
  check(o.before[0] === 0 && !o.before[1], 'nobody comes before you start it: ' + s);
  check(!o.half && o.on, 'stood at for a moment, it starts: ' + s);
  check(o.first[0] > 5 && !o.first[1], 'the first rush, from your own bank: ' + s);
  check(o.hunt > 3 && o.goes > o.hunt * 0.8, 'they come for the generator: ' + s);
  check(o.stands[0] === 0 && o.stands[1] > 0 && o.stands[2] && o.runs, 'the signal stands while they are at it: ' + s);
  check(o.sent[0] === 1 && !o.sent[1] && o.sent[2] === 1 && !o.more, 'sent, it stops, and no more come: ' + s);
  check(!o.cool && o.again, 'it cools before it starts again: ' + s);
  check(o.second[1] > 3 && !o.second[0] && o.mark, 'the second rush, over the bridge: ' + s);
  check(o.late[0] && !o.late[1] && o.late[2] && o.lateOn[0] && !o.lateOn[1], 'left too long, they find you: ' + s);
  check(o.two[0] && !o.two[1] && o.two[2] && o.one[1] && o.one[2] === false, 'two signals will do, one won’t: ' + s);
  check(o.land.join() === '54,49,45,40', 'each signal brings him down sooner: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `rushes from ${o.first} then ${o.second} (west, east); lands after ${o.land.join(', ')} s`;
}

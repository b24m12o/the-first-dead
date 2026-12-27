/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Things that piled up or outstayed their use. A dozen ammo boxes dropped in one spot end up as a few fuller ones, with
// not a round lost, and different kinds stay apart. What was said about a boss's fight goes when the boss does. In the
// hospital the emergency lights are on inside, with its roof off, and don't light the top of the roof from below.
import { openGame, check } from './lib/harness.mjs';

export const name = 'tidy: boxes in a heap become a few, boss lines go with the boss, the hospital has its lights';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(async () => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null;
    const at = STOPS[stopAt(15)], out = {};
    GS.RUN.journey = true; GS.RUN.stop = stopAt(15); GS.RUN.layout = at.id; GS.RUN.district = at.map; newRun();
    GS.state = 'play'; GS.wave = 15; GS.nightLive = true; GS.nightDone = false;
    const P = GS.P, st = n => { for (let i = 0; i < n; i++) { GS.enemies.length = 0; GS.spawnT = 1e9; GS.queue = ['skitter']; P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); } };
    // a heap: well away from you, out in the open
    let c = null;
    for (let k = 0; k < 4000 && !c; k++) { const x = rand(300, WW - 300), y = rand(300, WH - 300); if (d2(x, y, P.x, P.y) > 700 ** 2 && [0, 1, 2, 3, 4, 5, 6, 7].every(a => !solidPt(x + Math.cos(a) * 60, y + Math.sin(a) * 60))) c = [x, y]; }
    GS.pickups = [];
    for (let k = 0; k < 14; k++) GS.pickups.push({ k: 'ammo', at: k % 7 ? 'rifle' : 'shell', v: 1, x: c[0] + rand(-20, 20), y: c[1] + rand(-20, 20), vx: 0, vy: 0, t: 0 });
    st(120);
    const sum = t => GS.pickups.filter(p => p.at === t).reduce((n, p) => n + p.v, 0);
    out.n = GS.pickups.length; out.rifle = sum('rifle'); out.shell = sum('shell'); out.most = Math.max(...GS.pickups.map(p => p.v));
    // a full box and room for one box's worth: you take that, and the rest stays
    P.owned = ['pistol', 'rifle']; GS.pickups = [{ k: 'ammo', at: 'rifle', v: 3, x: P.x, y: P.y, vx: 0, vy: 0, t: 1, put: true }];
    const box = Math.round(AMMO_BOX.rifle * 1.5); P.ammo.rifle = ammoMax('rifle') - box; S.scav = 0; st(20);
    out.took = P.ammo.rifle === ammoMax('rifle'); out.left = GS.pickups[0] && GS.pickups[0].v; GS.pickups = [];
    // a line about the fight, and the boss dies under it
    const q = makeEnemy('queen', c[0], c[1]); q.emerge = 1; GS.boss = q;
    ticker('It is stunned', 'Shoot now');
    const up = (w = 'stunned') => $('ticker').classList.contains('show') && $('ticker').textContent.includes(w), wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(500); out.during = up();
    q.dead = true; GS.boss = null; await wait(900); out.after = up();
    ticker('Doors', 'They close behind you'); await wait(500); out.other = up('Doors') || up('ammo');
    // the lights
    out.spots = WARD.spots.length;
    out.in = WARD.spots.every(l => houses.some(h => h.roof && l.x > h.x * TILE && l.x < (h.x + h.w) * TILE && l.y > h.y * TILE && l.y < (h.y + h.h) * TILE));
    const lit = f => { for (const h of houses) h.fade = f; GS.ln = 0; GS.camX = 12 * TILE; GS.camY = 8 * TILE; wardLights(); return GS.ln; };
    out.off = lit(1); out.on = lit(0.12); GS.ln = 0;
    return out; })()`);
  check(
    o.n <= 7 && o.rifle === 12 && o.shell === 2 && o.most <= 3,
    `fourteen boxes should come to a few, nothing lost: ${JSON.stringify(o)}`
  );
  check(o.took && Math.abs(o.left - 2) < 0.1, `what doesn't fit should stay in the box: ${JSON.stringify(o)}`);
  check(o.during && !o.after && o.other, `the boss's line goes with it, other lines don't: ${JSON.stringify(o)}`);
  check(o.spots >= 6 && o.in && !o.off && o.on >= 6, `emergency lights, inside only: ${JSON.stringify(o)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `14 boxes became ${o.n}; the boss's line went with it; ${o.spots} emergency lights`;
}

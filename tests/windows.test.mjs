/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Holding up in a house (game/windows.js): after a while the dead go to its windows, break them and come in over the
// sills; not at once, not when there are only a few, and never once you've gone. A window lets a round through both
// ways. The diner's own come out through theirs. And down to the pistol for long enough, somebody drops a box.
import { openGame, check } from './lib/harness.mjs';

export const name = 'windows: in at a house, out of the diner, rounds through the glass; ammo when you have none';
const setup = w => `initAudio(); GS.meta.tutDone = true; begin(false); __god(); GS.RUN.journey = true;
  const q = STOPS.findIndex(s => s.id === 'main'); GS.RUN.stop = q; GS.RUN.layout = 'main'; GS.RUN.district = STOPS[q].map; newRun(); GS.RUN.tut = null;
  GS.state = 'play'; GS.wave = ${w}; GS.nightDone = false; startWave(); GS.ev = null; GS.obj = null; GS.horde = null; GS.buddies.length = 0;
  const L = houses.filter(h => h.roof && !h.big && !h.garage && !h.open && h.shop !== 'diner').map(h => [h, [...WINAT.values()].filter(w => { const tx = w.i % MW, ty = Math.floor(w.i / MW); return ty === h.y + h.h - 1 && tx > h.x && tx < h.x + h.w - 1 && !solidPt((tx + .5) * TILE, (ty - .5) * TILE) && !solidPt((tx + .5) * TILE, (ty + 1.35) * TILE); })]).sort((a, b) => b[1].length - a[1].length);
  const [h, ws] = L[0], P = GS.P; let hx = 0, hy = 0; for (let j = 1; j < h.h - 2 && !hx; j++) for (let i = 1; i < h.w - 1; i++) if (!solidPt((h.x + i + .5) * TILE, (h.y + j + .5) * TILE)) { hx = (h.x + i + .5) * TILE; hy = (h.y + j + .5) * TILE; break; }
  const run = (s, x, y, each) => { for (let i = 0; i < s * 60; i++) { P.x = x; P.y = y; P.vx = P.vy = 0; GS.spawnT = 1e9; GS.queue = GS.queue.length ? GS.queue : ['skitter']; mouse.down = false; update(1/60); tickWorld(1/60); P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (each) each(); } };
  const crowd = n => { GS.enemies.length = 0; let k = 0; for (let t = 0; t < 900 && k < n; t++) { const x = (h.x + Math.random() * h.w) * TILE, y = (h.y + h.h + 0.8 + Math.random() * 2) * TILE; if (solidPt(x, y)) continue; const e = makeEnemy('skitter', x, y); e.emerge = 1; e.aw = 99; e.run = false; e.kind = e.trait = null; e.shield = null; e.crawl = e.half = false; e.hp = e.maxHp = 1e6; k++; } return k; };`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.hero')); i++)
    await pg.waitForTimeout(500);
  const a =
    await ev(`(() => { const o = {}; ${setup(3)} o.wins = ws.length; o.n = crowd(34); // (more than can all be in by the door before they think of the windows)
    o.dark = [...WINAT.values()].filter(w => w.dark).length;
    run(5, hx, hy); o.early = GS.enemies.filter(e => e.idle && e.idle.in).length;
    let at = 0, sill = 0, bad = 0; const seen = new Set();
    run(16, hx, hy, () => { for (const e of GS.enemies) { if (e.idle && e.idle.in) at++; if (e.sill) { sill++; seen.add(e); if (Math.abs(e.sill.tip) > 1.6 || !isFinite(e.y)) bad++; } } });
    o.at = at; o.sill = seen.size; o.bad = bad; o.broke = ws.filter(w => w.broke).length;
    o.in = [...seen].filter(e => !e.sill && !e.dead && e.y < (h.y + h.h - 1) * TILE + 2 && e.y > h.y * TILE).length; o.stuck = [...seen].filter(e => !e.sill && solidPt(e.x, e.y)).length;
    run(6, hx, (h.y + h.h + 5) * TILE); o.after = GS.enemies.filter(e => e.idle && e.idle.in).length;
    return o; })()`);
  check(a.wins >= 2 && a.dark >= 5, `a shop with windows, and dark ones about the town: ${JSON.stringify(a)}`);
  check(a.early === 0, `they come by the door at first: ${a.early} at the windows in five seconds`);
  check(a.at > 0 && a.broke >= 1 && a.sill >= 2, `they go to the windows, break them and come in: ${JSON.stringify(a)}`); // prettier-ignore
  check(a.in >= 1 && a.bad === 0 && a.stuck === 0, `in over the sill, on to the floor: ${JSON.stringify(a)}`);
  check(a.after === 0, `you gone, they leave the windows be: ${a.after} still at them`);
  const f = await ev(`(() => { const o = {}; ${setup(3)} crowd(3); let at = 0; run(12, hx, hy, () => { at += GS.enemies.filter(e => e.idle && e.idle.in).length; }); o.few = at; return o; })()`); // prettier-ignore
  check(f.few === 0, `only a few of them come by the door: ${f.few}`);
  // a round in at a window, then one out again: the glass goes, and it hits what's on the other side
  const s =
    await ev(`(() => { const o = {}; ${setup(3)} GS.enemies.length = 0; const w = ws[0], y1 = (h.y + h.h) * TILE;
    const shot = (from, to) => { GS.enemies.length = 0; const e = makeEnemy('skitter', w.x, to); e.emerge = 1; e.kind = e.trait = null; e.shield = null; e.hp = e.maxHp = 500; e.dormant = false; const hp = e.hp;
      P.owned = ['rifle', 'pistol']; P.gun = 'rifle'; P.mag.rifle = 30; for (let i = 0; i < 50 && e.hp === hp; i++) { P.x = w.x; P.y = from; P.vx = P.vy = 0; e.x = w.x; e.y = to; e.vx = e.vy = 0; cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2; GS.camX = cam.x; GS.camY = cam.y; mouse.seen = true; mouse.x = (w.x - cam.x) * ZOOM; mouse.y = (to - cam.y) * ZOOM; mouse.down = true; update(1/60); tickWorld(1/60); P.hp = S.maxHp; } mouse.down = false; return e.hp < hp; };
    o.whole = !w.broke; o.in = shot(y1 + 60, y1 - TILE - 30); o.broke = !!w.broke; o.out = shot(y1 - TILE - 30, y1 + 50); return o; })()`);
  check(s.whole && s.in && s.broke && s.out, `a window lets a round through, and breaks: ${JSON.stringify(s)}`);
  const d = await ev(`(() => { const o = {}; ${setup(2)} GS.enemies.length = 0; const D = GS.diner, crowd0 = D.wins.flatMap(w => w.crowd); let sill = new Set(); const x = D.x, y = D.y + 160;
    D.press = 1.2; run(4, x, y, () => { for (const e of GS.enemies) if (e.sill) sill.add(e); }); o.sill = sill.size; o.same = [...sill].every(e => crowd0.includes(e)); o.out = [...sill].filter(e => e.y > D.y).length; o.left = [...sill].filter(e => e.sill).length; o.ids = new Set(GS.enemies).size === GS.enemies.length; return o; })()`); // prettier-ignore
  check(d.sill >= 2 && d.same && d.out === d.sill && d.left === 0 && d.ids, `the ones you saw in the diner come out through its windows: ${JSON.stringify(d)}`); // prettier-ignore
  const m = await ev(`(() => { const o = {}; ${setup(9)} P.owned = ['pistol', 'rifle']; P.gun = 'pistol'; P.mag.rifle = 0; for (const k in P.ammo) P.ammo[k] = 0;
    const r0 = Math.random, x = P.x, y = P.y, kill = () => { const e = makeEnemy('skitter', x + 90, y); e.emerge = 1; e.elite = false; e.trait = e.kind = null; killEnemy(e, 1, 'gun'); }, boxes = () => GS.pickups.filter(k => k.k === 'ammo').length; GS.pickups.length = 0;
    Math.random = () => 0.97; try { kill(); o.first = boxes(); GS.time += 4; kill(); o.soon = boxes(); GS.time += 7; kill(); o.box = boxes(); GS.time += 20; kill(); kill(); o.again = boxes(); GS.pickups.length = 0; P.ammo[GUNS.rifle.ammo] = 30; kill(); GS.time += 20; kill(); o.fed = boxes(); } finally { Math.random = r0; } return o; })()`); // prettier-ignore
  check(m.first === 0 && m.soon === 0 && m.box === 1 && m.again === 1 && m.fed === 0, `out of rounds for long enough, one box: ${JSON.stringify(m)}`); // prettier-ignore
  // and you, rolling at one: out through it, and in; not from across the room, nor along the wall
  const v = await ev(`(() => { const o = {}; ${setup(3)} GS.enemies.length = 0;
    const flat = o.flat = [], J = (e, b) => { const q = e._r3 * FIG.tw * 4 + b * 12, v = FIG.models.hero.rest[b], D = DATA; return [0, 1, 2].map(i => D[q + i * 4] * v[0] + D[q + i * 4 + 1] * v[1] + D[q + i * 4 + 2] * v[2] + D[q + i * 4 + 3]); };
    const roll = (w, y, dx, dy) => { P.x = w.x; P.y = y; P.vx = P.vy = 0; P.vault = null; P.dashT = P.dashCd = 0; P.bodyA = P.aimA = Math.atan2(dy, dx); tryDash(); const went = !!P.vault; let up = 0;
      for (let i = 0; i < 50; i++) { GS.spawnT = 1e9; GS.enemies.length = 0; mouse.down = false; update(1/60); tickWorld(1/60); if (P.vault) up++;
        // (in the air: stretched out flat, head first, not turned over in the opening or sat on the wall)
        const fly = P.vault && P.vault.t < P.vault.fly * 0.72 && P.vault.t > P.vault.fly * 0.4; fig3dFrame(); drawRanger(P);
        if (fly) { const hd = J(P, 5), hip = J(P, 0), ft = J(P, 16); flat.push([(hd[1] - hip[1]) * dy, (hip[1] - ft[1]) * dy, hd[2] - hip[2]].map(Math.round)); } queue.length = qRow.length = 0; } return { went, y: P.y, up, clear: !solidPt(P.x, P.y) && !P.vault }; };
    const y1 = (h.y + h.h) * TILE, w = ws.find(w => !lamps.some(L => Math.hypot(L.bx - w.x, L.by - y1) < 50) && standable(w.x, y1 + P.r + 4, P.r));
    o.free = ws.filter(w => standable(w.x, y1 + P.r + 4, P.r)).length; o.y1 = y1; o.whole = !w.broke; o.far = roll(w, y1 - TILE - 60, 0, 1).went; o.along = roll(w, y1 - TILE - 16, 1, 0).went; o.out = roll(w, y1 - TILE - 26, 0, 1); o.broke = !!w.broke; o.in = roll(w, y1 + 26, 0, -1); return o; })()`); // prettier-ignore
  check(v.whole && !v.far && !v.along && v.out.went && v.out.clear && v.out.y > v.y1 && v.broke && v.in.went && v.in.clear && v.in.y < v.y1 - 40, `rolled at, a window is a way through: ${JSON.stringify(v)}`); // prettier-ignore
  check(v.flat.length > 8 && v.flat.every(([a, b, z]) => a > 5 && b > 10 && Math.abs(z) < 12), `through it head first and flat, legs behind: ${JSON.stringify(v.flat)}`); // prettier-ignore
  check(!errs.length, errs.slice(0, 3).join(' | '));
  await pg.close();
  return `${a.dark} dark windows; ${a.sill} in at ${a.broke} of ${a.wins} windows; ${d.sill} out of the diner's`;
}

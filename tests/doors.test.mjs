/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Doors: every house still standing has one in each doorway. It opens for you and shuts behind you; the dead are
// held at it until they break it down; it can't shut on one of them standing in it; and once broken it stays broken. Rounds
// go through it, and enough of them bring it down.
import { openGame, check } from './lib/harness.mjs';

export const name = 'doors: open for you, shut behind you, and the dead have to break them down';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    const out = {};
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    // the motel: its rooms always stand whole (Dead Acre's own houses are ruins, and a town of them can have no door at all)
    GS.RUN.journey = true; GS.RUN.layout = 'motel'; GS.RUN.district = 'highway'; GS.RUN.stop = STOPS.findIndex(s => s.id === 'motel');
    newRun(); GS.state = 'play';
    const quiet = () => { GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.nightLive = false; GS.interT = 999; GS.obj = null; };
    quiet();
    const P = GS.P;
    const fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
    const wallAt = (x, y) => !!grid[Math.floor(y / TILE) * MW + Math.floor(x / TILE)];
    fr(2);
    out.n = GS.doors.length;
    // every door sits in a gap: open ground under it, wall at both ends, open on both sides
    out.bad = GS.doors.filter(d => {
      const ax = -d.ny, ay = d.nx, h = (d.w * TILE) / 2 + 8;
      return wallAt(d.x, d.y) || !wallAt(d.x + ax * h, d.y + ay * h) || !wallAt(d.x - ax * h, d.y - ay * h) || wallAt(d.x + d.nx * TILE, d.y + d.ny * TILE) || wallAt(d.x - d.nx * TILE, d.y - d.ny * TILE);
    }).length;
    // one with room inside and out
    const d = GS.doors.find(d => d.w === 1 && [60, 100].every(k => !wallAt(d.x - d.nx * k, d.y - d.ny * k)) && [60, 100, 140].every(k => !wallAt(d.x + d.nx * k, d.y + d.ny * k))) || GS.doors[0];
    if (!d) return out;
    const side = e => (e.x - d.x) * d.nx + (e.y - d.y) * d.ny; // + outside, - inside
    // it opens for you and shuts behind you
    P.x = d.x + d.nx * 30; P.y = d.y + d.ny * 30; P.vx = P.vy = 0; fr(30);
    out.opened = d.open;
    P.x = d.x - d.nx * 100; P.y = d.y - d.ny * 100; fr(40);
    out.shut = d.open;
    // one of them outside: held until it breaks the door down, then in
    GS.nightLive = true;
    const w = makeEnemy('skitter', d.x + d.nx * 110, d.y + d.ny * 110); w.emerge = 1; w.aw = 99; w.hp = w.maxHp = 9999; w.run = false; GS.enemies.push(w);
    let held = 0, brokeAt = -1, inAt = -1, minSide = 1e9;
    for (let i = 0; i < 60 * 20 && inAt < 0; i++) {
      fr(1); w.aw = 99;
      if (Math.abs(side(w)) < 40 && side(w) > 0 && !d.broken) held++;
      minSide = Math.min(minSide, d.broken ? 1e9 : side(w));
      if (d.broken && brokeAt < 0) brokeAt = i / 60;
      if (side(w) < -12) inAt = i / 60;
    }
    out.held = held / 60; out.brokeAt = brokeAt; out.inAt = inAt; out.minSide = minSide === 1e9 ? null : Math.round(minSide);
    out.staysBroken = (fr(60), d.broken);
    out.still = !(d.hitT > 0); // and still: nothing left of it shakes (it once kept shaking for good)
    // its leaf: the same one, off its hinges and flat on the floor inside, away from the one that broke it, in one piece
    fr(120); const f = d.fell && d.fell[0];
    out.leaf = f && { n: d.fell.length, still: f.still, top: Math.max(...f.P.map(p => p[2])), side: side(f), off: Math.hypot(f.x - d.x, f.y - d.y), long: Math.hypot(...[0, 1, 2].map(i => f.P[0][i] - f.P[1][i])) };
    w.dead = true; GS.enemies.length = 0;
    // it can't shut on one of them standing in it
    const d2_ = GS.doors.find(q => q !== d && !q.broken && q.w === 1 && !wallAt(q.x - q.nx * 100, q.y - q.ny * 100) && !wallAt(q.x + q.nx * 40, q.y + q.ny * 40));
    if (d2_) {
      P.x = d2_.x + d2_.nx * 30; P.y = d2_.y + d2_.ny * 30; fr(30);
      const z = makeEnemy('skitter', d2_.x, d2_.y); z.emerge = 1; z.aw = 0; z.sp = 0; z.hp = z.maxHp = 9999; z.dmg = 0; GS.enemies.push(z);
      P.x = d2_.x - d2_.nx * 100; P.y = d2_.y - d2_.ny * 100;
      for (let i = 0; i < 60; i++) { fr(1); z.x = d2_.x; z.y = d2_.y; }
      out.jammed = d2_.open;
      z.dead = true; GS.enemies.length = 0; fr(40);
      out.unjammed = d2_.open;
    }
    // shot at: the rounds go through and hit what's behind, each leaves its hole, and in the end it's down, away from you
    const q = GS.doors.find(q => q !== d && q !== d2_ && !q.broken && !q.locked && q.w === 1 && q.side === 2 && [60, 100, 130].every(k => !wallAt(q.x, q.y + k)));
    if (q) {
      const s = (out.shot = { rounds: 0 });
      P.x = q.x; P.y = q.y + 120; fr(60);
      const z = makeEnemy('skitter', q.x, q.y - 34); z.emerge = 1; z.aw = 0; z.hp = z.maxHp = 9999; z.dmg = 0;
      const hold = () => { z.x = q.x; z.y = q.y - 34; z.vx = z.vy = 0; };
      const shoot = () => GS.pbullets.push({ x: P.x, y: P.y - 6, sx: P.x, sy: P.y - 6, vx: 0, vy: -470, h: 28, life: 0.6, dmg: 15, pierce: 0, bounce: 0, hits: [], gun: 'pistol', kb: 1 });
      for (; s.rounds < 40 && !q.broken; s.rounds++) {
        hold(); shoot();
        for (let i = 0; i < 24; i++) { fr(1); hold(); }
        if (!s.rounds) { s.hp1 = q.hp; s.hurt = 9999 - z.hp; s.holes1 = q.holes[0].length; }
      }
      s.holes = q.holes[0].length; z.dead = true; GS.enemies.length = 0; fr(150);
      const f = q.fell[0];
      s.leaf = { still: f.still, y: f.y - q.y, holes: f.E.holes && f.E.holes.length };
    }
    // your people hold their fire at one behind a shut door, and not once it's open
    const g = GS.doors.find(q => !q.broken && !q.locked && q.w === 1 && q.side === 2 && [60, 100, 130].every(k => !wallAt(q.x, q.y + k)));
    if (g) {
      P.x = g.x + 60; P.y = g.y + 130;
      const s = makeSurvivor(g.x, g.y + 80), z = makeEnemy('skitter', g.x, g.y - 40);
      z.emerge = 1; z.aw = 0; z.hp = z.maxHp = 9999; g.open = 0; GS.time += 0.1;
      const looks = () => { s.tgt = null; buddyShoot(s, 1 / 60, 1); return s.tgt === z; };
      fr(1); z.x = g.x; z.y = g.y - 40;
      g.open = 0; out.crewShut = looks(); g.open = 1; out.crewOpen = looks();
      GS.enemies.length = 0;
    }
    // a new place: new doors, all whole
    GS.RUN.journey = true; GS.RUN.layout = 'clinic'; GS.RUN.district = 'town'; GS.RUN.stop = STOPS.findIndex(s => s.id === 'clinic');
    newRun(); out.motel = [GS.doors.length, GS.doors.filter(q => q.broken).length];
    return out;
  })()`);
  await pg.close();
  check(
    o.n >= 3 && o.bad === 0,
    `the motel should have doors, each in a proper doorway: ${o.n} doors, ${o.bad} misplaced`
  );
  check(o.opened > 0.9 && o.shut === 0, `a door should open for you and shut behind you: ${o.opened} then ${o.shut}`);
  check(
    o.held >= 1.5 && o.brokeAt > 0 && o.inAt > o.brokeAt && (o.minSide === null || o.minSide > 0),
    `the dead should be held at a door until they break it: held ${o.held.toFixed(1)} s, broke at ${o.brokeAt.toFixed?.(1)}, in at ${o.inAt.toFixed?.(1)}, nearest it got while the door stood ${o.minSide}`
  );
  check(o.staysBroken, 'a broken door should stay broken');
  check(o.still, 'a broken door should be still, not keep shaking');
  const l = o.leaf;
  check(
    l && l.n === 1 && l.still && l.top < 6 && l.side < -5 && l.off < 80 && Math.abs(l.long - 52.4) < 1,
    'its leaf should be lying whole on the floor inside: ' + JSON.stringify(l)
  );
  check(
    o.jammed === undefined || (o.jammed > 0.9 && o.unjammed === 0),
    `a door should not shut on one standing in it, and shut once it is clear: ${o.jammed} then ${o.unjammed}`
  );
  const s = o.shot;
  check(
    s && s.hp1 < 45 && s.hp1 > 35 && s.hurt > 5 && s.hurt < 15 * 1.8 && s.holes1 === 1,
    'a round should go through a door, leave a hole, take a little off it and hit the one behind: ' + JSON.stringify(s)
  );
  check(
    s.rounds >= 9 &&
      s.rounds <= 15 &&
      s.holes === s.rounds &&
      s.leaf.still &&
      s.leaf.y < -5 &&
      s.leaf.holes === s.holes,
    'about a magazine from the pistol should have it down, away from you, its holes still in it: ' + JSON.stringify(s)
  );
  check(
    !o.crewShut && o.crewOpen,
    `your people should not fire at one behind a shut door: ${o.crewShut}, open ${o.crewOpen}`
  );
  check(o.motel[0] >= 3 && o.motel[1] === 0, `a new place should have its own doors, all whole: ${o.motel}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.n} doors at the motel; one walker held ${o.held.toFixed(1)} s, through at ${o.inAt.toFixed(1)} s`;
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's own fight: the open graves. The sexton dug three for the morning's burials, each below its
// headstone with the spoil heaped beside it. You can't cross one and the dead go round them, but rounds fly over.
// Seeing, the Gravekeeper knows his hill and steps round them. Once his lantern is smashed he's blind and walks
// straight at the last gunshot he heard, so shoot from across an open grave and he walks into it. He's stuck in it
// to the chest until he hauls himself out, and it's then that its headstone can be brought down on him, which is how he's
// beaten (bury.js). The sides cave in behind him, and that grave is filled.
// And while he can see, there's no keeping him at arm's length: it's his hill. Kept off long enough he drives his spade in,
// goes down into the ground where he stands and hunts you under it, by your footsteps, faster than you can run. The turf
// heaves along his way, and cracks under you before he's out of it: get off it, and then he's yours for a moment. He's no
// quick turner under there, and he can't see: lead him across an open grave and he breaks out into it, stuck (delve).
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, angDiff, clamp, rand } from '../core/util.js';
import { MH, MW, ROAD, TILE, grassCells, grid, ttype } from '../world/map.js';
import { reachPt } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { knows, needsHelp } from './fightback.js';
import { chips, decal, dent, dust, shake } from '../render/effects.js';
import { radarTile } from '../ui/radar.js';
import { viewH, viewW } from '../render/sprites.js';
import { bossWarn, interruptBoss } from './bosses.js';
import { hurtPlayer } from '../game/combat.js';
import { freeAround, roofed } from '../game/boss-flow.js';
import { R } from '../render/atlas.js';
import { stoneAt } from '../render/decor.js';
import { thr } from '../audio/audio.js';
import { BURY, SINK, graveHard, headOf } from './bury.js';
import { lanternAt } from './lantern.js';

// n: graves dug; near: how far from you they're dug (px, life size); hold: how long he's stuck in one (by phase);
// out: how long he takes to haul himself out; sink: how far down he stands in it (his figure's units: waist-deep);
// stand: where in it, toward its headstone; drop: how long he takes to go down into it from its edge (s);
// reach: his spade's, from down there (px)
// by: no further from you than this, or another falls in (px)
// wide: blind, he walks into one whose middle is this near his way (px)
// tall: the stones that are a match for him, the crosses and the obelisks; bad: the ones too low to bury anyone under, or
// with something lying by them that would be left (tools/mesh/graves.mjs)
export const GRAVE_PIT = {
  n: 3,
  near: [170, 720],
  gap: 4,
  hold: [6.2, 5.8, 5.4],
  out: 0.9,
  sink: -42,
  stand: -10,
  drop: 0.2,
  reach: 72,
  by: 560,
  wide: 46,
  tall: [1, 4, 5],
  bad: [6, 7],
};

export function resetPits() {
  for (const p of GS.pits || []) {
    if (!p.filled && !p.sinks) openTiles(p, false);
    for (const [i, g] of p.turf || []) grassCells[i].push(g);
  }
  GS.pits = [];
  GS.tomb = null;
}
function openTiles(p, solid) {
  for (const i of p.tiles) {
    grid[i] = solid ? 1 : 0;
    ttype[i] = solid ? 11 : 0; // (11: like the river: you can't cross it, but shots and sight go over it)
    radarTile(i);
  }
  GS.flowTile = -1;
}
// (the grass that grew where it's dug, and where the spoil's heaped: gone with the turf)
function cutTurf(p) {
  p.turf = [];
  for (let y = p.ty - 1; y <= p.ty + 2; y++)
    for (let x = p.tx - 1; x <= p.tx + 1; x++) {
      const i = y * MW + x;
      grassCells[i] = grassCells[i].filter(g => {
        const keep = g.x < p.x - 23 || g.x > p.x + TILE * 0.9 + 14 || g.y < p.y - 40 || g.y > p.y + 46;
        if (!keep) p.turf.push([i, g]);
        return keep;
      });
    }
}
const freeT = (x, y) => x > 2 && y > 2 && x < MW - 3 && y < MH - 3 && !grid[y * MW + x] && !ROAD[y * MW + x];
// (a crypt right below it would stand up over it, as would one of the tall stones at its foot, or a tree)
const hidden = (tx, ty) => {
  const at = (x, k) => (grid[(ty + k) * MW + x] ? ttype[(ty + k) * MW + x] : 0);
  for (let d = -1; d <= 1; d++) {
    const t = at(tx + d, 3);
    if (t && t !== 8 && t !== 5) return true;
    if (d === 0 && t === 8 && GRAVE_PIT.tall.includes(stoneAt((ty + 3) * MW + tx).k)) return true;
    for (let k = 4; k <= 6; k++) if (at(tx + d, k) === 1) return true;
  }
  return false;
};
// where there's room for one, below its headstone: one tile wide, two long. From near to far of (cx, cy); sunk: one that
// falls in by itself, so you may see it happen
function plots(cx, cy, near, sunk) {
  const spots = [];
  for (let ty = 3; ty < MH - 5; ty++)
    for (let tx = 3; tx < MW - 4; tx++) {
      if (ttype[ty * MW + tx] !== 8) continue; // a headstone
      const a = ty + 1,
        b = ty + 2,
        g = stoneAt(ty * MW + tx);
      if (
        !freeT(tx, a) ||
        !freeT(tx, b) ||
        !freeT(tx - 1, a) ||
        !freeT(tx - 1, b) ||
        !freeT(tx + 1, a) ||
        !freeT(tx + 1, b)
      )
        continue; // (the ground either side free: a way round it, and the spoil heaped on the right)
      if (hidden(tx, ty) || GRAVE_PIT.bad.includes(g.k) || (sunk && g.kerb)) continue; // (a kerb round it would be left standing on nothing)
      const x = (tx + 0.5) * TILE,
        y = (ty + 2) * TILE,
        d = Math.hypot(x - cx, y - cy);
      if (d < near[0] || d > near[1]) continue;
      if (GS.pits.some(p => Math.abs(p.tx - tx) < GRAVE_PIT.gap && Math.abs(p.ty - a) < GRAVE_PIT.gap + 1)) continue;
      if (!reachPt(x - TILE, y) || !reachPt(x + TILE, y)) continue;
      // dug already, out of sight: not where you're looking (or as near it as there's ground for)
      const seen =
        Math.abs(x - GS.camX - viewW / 2) < viewW / 2 + 40 && Math.abs(y - GS.camY - viewH / 2) < viewH / 2 + 60;
      spots.push({
        tx,
        ty: a,
        x,
        y,
        d: d + rand(0, 120) + (seen && !sunk ? 600 : 0) + (GRAVE_PIT.tall.includes(g.k) ? 0 : 260),
      });
    }
  return spots.sort((p, q) => p.d - q.d);
}
const pitAt = s => ({
  tx: s.tx,
  ty: s.ty,
  x: s.x,
  y: s.y,
  tiles: [s.ty * MW + s.tx, (s.ty + 1) * MW + s.tx],
  filled: false,
  held: 0,
  fill: 0,
});
// three graves dug round where you stand as his night falls
export function digPits(cx = GS.P.x, cy = GS.P.y) {
  resetPits();
  for (const s of plots(cx, cy, GRAVE_PIT.near)) {
    if (GS.pits.length >= GRAVE_PIT.n) break;
    if (GS.pits.some(p => Math.abs(p.tx - s.tx) < GRAVE_PIT.gap && Math.abs(p.ty - s.ty) < GRAVE_PIT.gap + 1)) continue;
    const p = pitAt(s);
    stoneAt((s.ty - 1) * MW + s.tx).kerb = false; // (dug up with it)
    openTiles(p, true);
    cutTurf(p);
    GS.pits.push(p);
  }
  return GS.pits.length;
}
// how many there are for him to go into
export const openPits = () => (GS.pits || []).filter(p => !p.filled).length;
const pitsOpen = () => (GS.pits || []).filter(p => !p.filled && !p.sinks);
// the one to use: the nearest to you that he can still go into; and with him after you blind, or under the ground, the one
// you can soonest have between you (kept to, unless another's a good deal better)
export function pitUse() {
  const e = GS.boss,
    P = GS.P,
    hunts = e && !e.dead && (e.blindT > 0 || e.st === 'delve'),
    cost = p => {
      if (!hunts) return Math.hypot(p.x - P.x, p.y - P.y);
      const dx = p.x - e.x,
        dy = p.y - e.y,
        l = Math.hypot(dx, dy) || 1;
      return Math.hypot(p.x + (dx / l) * 80 - P.x, p.y + (dy / l) * 80 - P.y) + l * 0.3 - (GS.pitPick === p ? 90 : 0);
    };
  let b = null,
    bd = 1e9;
  for (const p of pitsOpen()) {
    const d = cost(p);
    if (d < bd) {
      bd = d;
      b = p;
    }
  }
  return (GS.pitPick = b);
}
// one of them within reach of you: about a screen off
export const pitNear = () => pitsOpen().some(p => Math.hypot(p.x - GS.P.x, p.y - GS.P.y) < GRAVE_PIT.by);
// is it across his way to (tx, ty), or near enough?
function onLine(p, e, tx, ty) {
  const dx = tx - e.x,
    dy = ty - e.y,
    l = Math.hypot(dx, dy) || 1,
    along = ((p.x - e.x) * dx + (p.y - e.y) * dy) / l,
    off = Math.abs((p.x - e.x) * dy - (p.y - e.y) * dx) / l;
  return along > 0 && along < l && off < GRAVE_PIT.wide;
}
// blind, on his way to a shot he heard: a grave that's all but across it, and it's that he walks into
export function pitOnWay(e, tx, ty) {
  const p = pitsOpen()
    .filter(q => onLine(q, e, tx, ty))
    .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
  return p ? [p.x, p.y] : [tx, ty];
}
// what to do next, on the thing itself: his lantern; then the grave to put between you, and when to fire; then its
// headstone; then him. Only for one who has never done it, and is getting nowhere (fightback.js)
export function pitMarks() {
  const e = GS.boss,
    HOT = '#ffcf3a';
  if (GS.state !== 'play' || !e || e.dead || e.btype !== 'grave' || e.emerge < 1 || !GS.pits.length || !needsHelp(e))
    return [];
  if (e.st === 'buried') return e.offT ? [] : [{ x: e.x, y: e.y - 18, col: HOT, label: 'NOW SHOOT HIM', ring: 34 }];
  if (e.st === 'pit') {
    const g = stoneAt(headOf(e.pit));
    return e.ducks ? [] : [{ x: g.x, y: g.y - 12, col: HOT, label: 'SHOOT THE HEADSTONE', ring: 24 }];
  }
  if (!graveHard(e)) return [];
  const p = pitUse(),
    plain = p && { x: p.x, y: p.y, low: true, col: '#d8c08a', label: 'OPEN GRAVE' };
  if (e.st === 'delve') return p ? [{ ...plain, col: HOT, label: 'LEAD HIM ACROSS THIS GRAVE', ring: 42 }] : [];
  if (e.blindT > 0)
    return p
      ? [
          {
            ...plain,
            col: HOT,
            ring: 42,
            label: onLine(p, e, GS.P.x, GS.P.y) ? 'NOW FIRE · HE WALKS INTO IT' : 'GET THIS GRAVE BETWEEN YOU AND HIM',
          },
        ]
      : [];
  const m = plain ? [plain] : [];
  if (e.lant) {
    const [x, y] = lanternAt(e);
    if (Math.abs(x - GS.camX - viewW / 2) < viewW / 2 && Math.abs(y - GS.camY - viewH / 2) < viewH / 2)
      m.push({ x, y, col: HOT, label: 'SHOOT HIS LANTERN', ring: 13 });
  }
  return m;
}
// another falls in, near you (he rings for them: bosses.js bossGrave; how it goes: bury.js tickSinking)
export function sinkGrave() {
  const P = GS.P,
    s = plots(P.x, P.y, SINK.far, true)[0] || plots(P.x, P.y, SINK.else, true)[0];
  if (!s) return null;
  const p = pitAt(s);
  p.fill = 1;
  p.sinks = SINK.t;
  p.sunk = true;
  p.open = () => openTiles(p, true);
  cutTurf(p);
  GS.pits.push(p);
  return p;
}
// down an open grave, or still on the turf (or on the earth that's filled it)? (world/tick.js: what's thrown about)
export const inGrave = (x, y) =>
  GS.pits.some(p => !p.filled && (p.fill || 0) < 0.6 && Math.abs(x - p.x) < 17 && Math.abs(y - p.y) < 36);
// how far a point is from an open grave's edge (0 inside it)
function edgeD(p, x, y) {
  const dx = Math.max(0, Math.abs(x - p.x) - TILE / 2),
    dy = Math.max(0, Math.abs(y - p.y) - TILE);
  return Math.hypot(dx, dy);
}
// each frame of the Gravekeeper's on his feet: seeing, he goes round an open grave; blind, he goes in. True: he fell
export function pitStep(e, ph) {
  if (!GS.pits || !GS.pits.length || e.emerge < 1) return false;
  for (const p of GS.pits) {
    if (p.filled || p.sinks) continue;
    const d = edgeD(p, e.x, e.y);
    if (e.blindT > 0) {
      if (d < 6 * GK) {
        fallIn(e, p, ph);
        return true;
      }
      continue;
    }
    const keep = e.r * 0.45 + 8 * GK;
    if (d < keep) {
      // shouldered out to the edge, the way round it
      const ex = clamp(e.x, p.x - TILE / 2, p.x + TILE / 2),
        ey = clamp(e.y, p.y - TILE, p.y + TILE),
        ox = e.x - ex,
        oy = e.y - ey,
        L = Math.hypot(ox, oy) || 1;
      e.x = ex + (ox / L) * keep;
      e.y = ey + (oy / L) * keep;
    }
  }
  return false;
}
function fallIn(e, p, ph) {
  interruptBoss(e);
  e.st = 'pit';
  e.stT = GRAVE_PIT.hold[ph] ?? GRAVE_PIT.hold[0];
  e.busyT = e.stT;
  e.pit = p;
  e.pitZ = 0;
  e.ducks = false;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  p.held++;
  openTiles(p, false); // (he fills it: the ground there is his till he's out)
  if (ttype[headOf(p)] === 8) (GS.shook = GS.shook || new Map()).set(headOf(p), GS.time); // (its headstone rocks, and only just stands: headstones.js)
  dust(p.x, p.y, 14, 90, 1.4, 1);
  chips(p.x, p.y, 10, [0.36, 0.28, 0.2], 4, 260);
  sfx.thump(p.x, p.y);
  sfx.dig(p.x, p.y);
  sfx.roar(p.x, p.y);
  shake(0.4);
  GS.hitstop = Math.max(GS.hitstop || 0, 0.05);
  if (!knows('grave')) showStreak('He is in the grave', 'Shoot its headstone down on him', true);
}
const behind = p => GS.P.y < p.y - TILE - 10 && Math.abs(GS.P.x - p.x) < TILE;
export function shutGrave(p) {
  p.filled = true;
  openTiles(p, false);
}
// down in it: he claws at the sides, the spade thrown up over the edge, and hauls himself out
export function tickPit(e, dt) {
  const p = e.pit;
  e.stT -= dt;
  const k = Math.min(1, dt / GRAVE_PIT.drop) * 1.6;
  e.x += (p.x - e.x) * Math.min(1, k);
  e.y += (p.y + GRAVE_PIT.stand - e.y) * Math.min(1, k);
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  e.face = e.ducks ? Math.PI / 2 : Math.atan2(GS.P.y - e.y, GS.P.x - e.x); // (the stone coming down on him: he turns from it)
  const up = e.stT < GRAVE_PIT.out ? 1 - e.stT / GRAVE_PIT.out : 0;
  e.pitZ = (e.pitZ > 1 ? Math.max(1, e.pitZ - dt * 6) : Math.min(1, (e.pitZ || 0) + dt * 6)) * (1 - up);
  e.z = GRAVE_PIT.sink * e.pitZ;
  p.fill = up; // (the sides come in under him as he climbs: render/ground.js)
  if (Math.random() < dt * 5) dust(p.x + rand(-16, 16), p.y + rand(-30, 30), 1, 40, 1, 0.7);
  if (Math.random() < dt * 1.5) sfx.dig(p.x, p.y);
  // he swings at whoever comes near: all but from behind his headstone
  const P = GS.P,
    d = Math.hypot(P.x - e.x, P.y - e.y);
  if (!e.ducks && !up && d < GRAVE_PIT.reach && !behind(p) && e.clawT <= 0 && GS.time > (e.swingCd || 0)) {
    e.clawW = e.clawT = 0.85;
    e.swingCd = GS.time + 1.5;
    const tok = (e.atk = (e.atk || 0) + 1);
    sfx.grunt(e.x, e.y);
    GS.later.push({
      t: 0.55,
      fn: () => {
        if (e.dead || e.atk !== tok || e.st !== 'pit' || e.ducks || GS.state !== 'play') return;
        sfx.crunch(e.x, e.y);
        if (Math.hypot(P.x - e.x, P.y - e.y) < GRAVE_PIT.reach && !behind(p)) hurtPlayer(e.dmg * 0.7, e.x, e.y);
      },
    });
  }
  if (e.stT <= 0) {
    e.z = 0;
    e.pit = null;
    shutGrave(p);
    e.st = 'move';
    e.recT = 0.5;
    e.busyT = 0;
    dust(p.x, p.y, 12, 80, 1.3, 1);
    chips(p.x, p.y, 8, [0.36, 0.28, 0.2], 4, 220);
    sfx.roar(p.x, p.y);
    shake(0.3);
    if (e.dirt) {
      e.dirt = false;
      e.blindT = Math.max(e.blindT || 0, BURY.blind);
      e.hx2 = GS.P.x;
      e.hy2 = GS.P.y;
      if (!knows('grave')) showStreak('His light is out', 'He is blind, and walks at the sound of your gun');
    }
  }
}

// ---- under the hill ----
// far: how far off he has to be (px, life size) and for how long (s) before he goes under; every: by phase; down: going
// under. Under there he hunts you by your feet: run: his pace while he's a way off, near: by you (px a second, faster
// than you run), within: what "by you" is; turn: how sharply he can come round, a way off and by you (radians a second: he
// overruns you if you cut across him); max: how long he keeps it up. at: this near your feet the ground cracks, up: how
// long till he's out of it, lead: how far on along your way it cracks (s), r: what he throws off it. rest: how long he's
// open after; sly: hurt, he only comes up if you're still over him: off it too soon and he's after you again, this many
// times, by phase, before he comes up whatever you do (so it's the last moment to roll, not the first). again: how many
// more times, by phase, he goes straight back under if you've got clear of him (past clear). falls: this near an open
// grave's edge its side gives way, and he's in it (px)
export const DELVE = {
  far: 330,
  wait: 1.6,
  every: [7, 6.5, 6],
  down: 0.55,
  run: 330,
  near: 165,
  within: 130,
  turn: [5, 2.6],
  max: 5,
  at: 30,
  up: 0.8,
  lead: 0.35,
  r: 60,
  rest: 1.1,
  again: [1, 1, 2],
  sly: [0, 1, 2],
  clear: 200,
  deep: -118,
  falls: 12,
};
const EARTH = [0.3, 0.23, 0.16];
// ground he can come up through: open, clear of the walls and the stones, and somewhere you could walk to
const soft = (x, y) => freeAround(x, y, 18) && reachPt(x, y) && !roofed(x, y);
// kept off long enough: is this the moment? (bosses.js bossGrave)
export function delveStart(e, dist, dt, ph) {
  e.dvT = (e.dvT ?? 5) - dt;
  e.dvF = dist > DELVE.far * GK ? (e.dvF || 0) + dt : 0;
  if (e.blindT > 0) return false;
  const again = e.dvN > 0 && dist > DELVE.clear * GK;
  if (e.recT > 0 || (!again && (e.dvT > 0 || e.dvF < DELVE.wait))) return false;
  e.dvN = again ? e.dvN - 1 : DELVE.again[ph];
  e.dvT = DELVE.every[ph];
  e.dvF = 0;
  interruptBoss(e);
  e.st = 'delve';
  e.dv = {
    x: e.x,
    y: e.y,
    ok: [e.x, e.y], // (the last place he passed that he could come up through)
    a: Math.atan2(GS.P.y - e.y, GS.P.x - e.x),
    t: 0,
    k: 0,
    n: 0,
    sly: DELVE.sly[ph],
    up: null,
  };
  e.busyT = 9;
  e.mound = (e.mound || []).filter(h => heaveK(e, h) > 0.01);
  e.moundD ??= 0;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  sfx.dig(e.x, e.y);
  sfx.grunt(e.x, e.y, true);
  if (GS.RUN && !GS.RUN.delveTold && !knows('grave')) {
    GS.RUN.delveTold = true;
    showStreak('He is under the ground', 'Get off the ground that cracks · or lead him across an open grave', true);
  }
  return true;
}
// the ground breaking up over him as he goes, a stretch of it at a time (drawn: render/draw-props.js): up at once, then
// down again behind him, onto the furrow of loose earth it leaves, which was under it from the start
const HEAVE = { step: 11, up: 0.13, stand: 42, sink: 80, settle: 0.8 };
function breakUp(e, D) {
  const x = D.x + rand(-2.5, 2.5),
    y = D.y + rand(-2.5, 2.5),
    stony = ROAD[Math.floor(y / TILE) * MW + Math.floor(x / TILE)] > 0;
  e.mound.push({
    x,
    y,
    a: rand(0, TAU),
    s: rand(0.88, 1.14),
    t: GS.time,
    d: e.moundD,
    m: 'heave' + ((stony ? 2 : 0) + (++D.n % 2)),
  });
  if (e.mound.length > 24) e.mound.shift();
  const f = decal(R['furrow' + (D.n % 2)], x, y, rand(1.05, 1.25), [1, 1, 1, 0.95], [0, 0, 0], 70);
  f.rot = D.a + rand(-0.2, 0.2) + (D.n % 4 > 1 ? Math.PI : 0);
}
// how high a stretch of it stands now, 0 to 1
export function heaveK(e, h) {
  const up = clamp((GS.time - h.t) / HEAVE.up, 0, 1),
    back = clamp((e.moundD - h.d - HEAVE.stand) / HEAVE.sink, 0, 1),
    set = h.go === undefined ? 0 : clamp((GS.time - h.go) / HEAVE.settle, 0, 1);
  return up * (2 - up) * (1 - back * back * (3 - 2 * back)) * (1 - set * set * (3 - 2 * set));
}
// he's out of it: what still stands sinks where it is
const heaveDown = e => (e.mound || []).forEach(h => (h.go ??= GS.time));
// where the ground cracks: a little on along your way, or the nearest to it he can come up through
function crackAt(D) {
  const P = GS.P,
    x = P.x + P.vx * DELVE.lead,
    y = P.y + P.vy * DELVE.lead;
  if (soft(x, y)) return [x, y];
  for (let r = 16; r <= 64; r += 16)
    for (let k = 0; k < 8; k++) {
      const a = D.a + Math.PI + (k * Math.PI) / 4,
        x1 = P.x + Math.cos(a) * r,
        y1 = P.y + Math.sin(a) * r;
      if (soft(x1, y1)) return [x1, y1];
    }
  return null;
}
// each frame of it (queen.js): down, after you, and up
export function tickDelve(e, dt, ph) {
  const D = e.dv,
    P = GS.P;
  D.t += dt;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  e.unw = null;
  e.under = D.t > DELVE.down * 0.7 && !(D.up && D.t > D.up - 0.12);
  if (D.t < DELVE.down) {
    // the hole he goes down by, and the ground dragged open from it to where his coffin lay
    if (!D.dug && D.t > DELVE.down * 0.45) {
      D.dug = true;
      dent(e.x, e.y, 1.5, 0.95, 120);
      const T = e._tow && e._tow.p,
        c = T && T[T.length - 1],
        d = c ? Math.hypot(c[0] - e.x, c[1] - e.y) : 0;
      for (let k = 14; k < d; k += 12) {
        const f = decal(
          R['furrow' + (k % 2)],
          e.x + ((c[0] - e.x) * k) / d,
          e.y + ((c[1] - e.y) * k) / d,
          rand(1, 1.2),
          [1, 1, 1, 0.95],
          [0, 0, 0],
          70
        );
        f.rot = Math.atan2(c[1] - e.y, c[0] - e.x);
        dust(f.x, f.y, 2, 30, 0.8, 0.7, EARTH);
      }
    }
    e.z = DELVE.deep * (D.t / DELVE.down) ** 2;
    if (Math.random() < dt * 40) dust(e.x + rand(-18, 18), e.y + rand(-6, 14), 1, 60, 1.1, 0.9, EARTH);
    if (Math.random() < dt * 14) chips(e.x, e.y, 2, [0.36, 0.28, 0.2], 4, 240);
  } else if (!D.up) {
    // after your feet: fast from a way off, then no quicker to turn than a thing that size can be
    const dx = P.x - D.x,
      dy = P.y - D.y,
      d = Math.hypot(dx, dy),
      by = d < DELVE.within,
      sp = by ? DELVE.near : DELVE.run,
      w = DELVE.turn[by ? 1 : 0] * dt;
    D.a += clamp(angDiff(D.a, Math.atan2(dy, dx)), -w, w);
    D.x = clamp(D.x + Math.cos(D.a) * sp * dt, 4 * TILE, (MW - 4) * TILE);
    D.y = clamp(D.y + Math.sin(D.a) * sp * dt, 4 * TILE, (MH - 4) * TILE);
    if (soft(D.x, D.y)) D.ok = [D.x, D.y];
    e.z = DELVE.deep;
    // the turf over him
    D.k += sp * dt;
    e.moundD += sp * dt;
    while (D.k > HEAVE.step) {
      D.k -= HEAVE.step;
      const x = D.x + rand(-5, 5),
        y = D.y + rand(-5, 5);
      breakUp(e, D);
      if (D.n % 3 === 0) dust(x, y, 1, 30, 0.7, 0.7, EARTH);
      chips(x, y, 1, EARTH, 3, 130);
    }
    if (thr('delve', 150)) sfx.scrape(D.x, D.y);
    // he can't see under there: an open grave across his way, and he breaks out into it
    const pit = (GS.pits || []).find(p => !p.filled && !p.sinks && edgeD(p, D.x, D.y) < DELVE.falls);
    if (pit) {
      heaveDown(e);
      e.dv = null;
      e.under = false;
      e.dvN = 0;
      fallIn(e, pit, ph);
      // up through the floor of it, from as deep as he was
      e.x = clamp(D.x, pit.x - 6, pit.x + 6);
      e.y = clamp(D.y, pit.y - 20, pit.y + 12);
      e.pitZ = DELVE.deep / GRAVE_PIT.sink;
      e._ax = null;
      return;
    }
    const late = D.t > DELVE.down + DELVE.max,
      at = d < DELVE.at || late ? (late ? D.ok : crackAt(D)) : null;
    if (at) {
      [D.x, D.y] = at;
      D.up = D.t + DELVE.up;
      bossWarn({ x: D.x, y: D.y, r: DELVE.r / GK, dur: DELVE.up - 0.2, k: 'dead' });
      sfx.bell(D.x, D.y);
      sfx.dig(D.x, D.y);
    }
  } else if (D.sly > 0 && D.t >= D.up - 0.32 && !D.set && Math.hypot(P.x - D.x, P.y - D.y) > DELVE.r) {
    // you were off it too soon: after you again
    D.sly--;
    D.up = null;
    D.a = Math.atan2(P.y - D.y, P.x - D.x);
    sfx.grunt(D.x, D.y);
  } else {
    if (D.t >= D.up - 0.32) D.set = true;
    const u = clamp((D.t - (D.up - 0.32)) / 0.32, 0, 1);
    if (!u && Math.random() < dt * 40) dust(D.x + rand(-24, 24), D.y + rand(-18, 18), 1, 40, 0.9, 0.7, EARTH);
    e.z = DELVE.deep * (1 - u) ** 2;
    e.face = Math.atan2(P.y - e.y, P.x - e.x);
    if (u > 0.35 && !D.hit) {
      D.hit = true;
      heaveDown(e);
      dent(D.x, D.y, 1.7, 0.95, 120);
      dust(D.x, D.y, 16, 130, 1.5, 1.1, EARTH);
      chips(D.x, D.y, 18, [0.36, 0.28, 0.2], 5, 380);
      sfx.thump(D.x, D.y);
      sfx.roar(D.x, D.y, 'grave');
      shake(0.45);
      const dx = P.x - D.x,
        dy = P.y - D.y,
        d = Math.hypot(dx, dy) || 1;
      if (GS.state === 'play' && d < DELVE.r && P.inv <= 0) {
        hurtPlayer(e.dmg * 0.6, D.x, D.y, 'the Gravekeeper');
        P.vx += (dx / d) * 420 * GK;
        P.vy += (dy / d) * 420 * GK;
      }
    }
    if (D.t >= D.up) {
      e.z = 0;
      e.dv = null;
      e.under = false;
      e.st = 'move';
      e.recT = DELVE.rest;
      e.busyT = 0;
      // straight into it from there, before you've your roll back: a spadeful in your eyes, wide, then the hook
      e.tailT = 0;
      e.hkT = Math.min(e.hkT ?? 3, 0.8);
      e.mortT = Math.max(e.mortT, 1.2);
      e.k2T = Math.max(e.k2T ?? 7, 1.5);
      e.knT = Math.max(e.knT ?? 4, 3);
      e._ax = null; // (his joints from here, not swept over from where he went down)
    }
  }
  if (e.dv) {
    e.x = D.x;
    e.y = D.y;
  }
}

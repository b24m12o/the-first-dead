/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The people in the siege house (siege.js), and yours once you're in there with them: each takes a window, and goes to
// where it's worst. They fire out through the gap, hammer a battered board back while nothing is at it, and step back
// from one that has climbed in. Every window has somebody as far as they go round; two go to one that's giving.
// (The survivors stood about the floor with their pistols and hardly ever had a line out through a gap.)
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { angDiff, clamp, d2, damp, lerp } from '../core/util.js';
import { S } from './state.js';
import { NAIL, fixBoard } from './boards.js';
import { blockPt, collide, dijk } from '../world/nav.js';
import { budLook, buddyShoot } from '../actors/backups.js';
import { MH, MW, TILE } from '../world/map.js';

const CREW = {
  stand: 33, // how far inside its board one of them stands
  side: 17, // and how far along from the middle of it, where there are two
  near: 150, // the dead this near a board are coming for it
  every: 0.5, // seconds between one look round and the next
  nail: 0.2, // how fast they nail, against you
  clear: 62, // nothing this near the board while one of them has a hammer in hand
};
const up = s => s.hp > 0 && !(s.down > 0) && !(s.upT > 0);
// where the n-th of them at a board stands
function spotAt(b, n) {
  const v = n ? CREW.side * (n % 2 ? 1 : -1) : 0;
  return [b.x - b.nx * CREW.stand - b.ny * v, b.y - b.ny * CREW.stand + b.nx * v];
}
// how much each board wants somebody: how battered it is, whether it's being beaten on, and how many are coming for it
function needs(o) {
  for (const b of o.bars) b.press = 0;
  for (const e of GS.enemies) {
    if (e.dead || e.fly || !(e.emerge >= 1)) continue;
    for (const b of o.bars)
      if ((e.x - b.x) * b.nx + (e.y - b.y) * b.ny > -12 && d2(e.x, e.y, b.x, b.y) < CREW.near ** 2) b.press++;
  }
  for (const b of o.bars)
    b.need = (b.broken ? 2.2 : 1.2 * (1 - b.hp / b.max)) + (b.hitT > 0 ? 0.9 : 0) + Math.min(1.6, b.press * 0.3);
}
// who goes where: the survivors first, then yours round them. One stays where they are unless it's clearly worse elsewhere
function share(o) {
  needs(o);
  const all = [...o.civ.filter(up), ...(o.sealed ? GS.buddies.filter(s => up(s) && s.tr !== 'medic') : [])],
    n = new Map(o.bars.map(b => [b, 0]));
  for (const s of all) {
    let best = null,
      bs = -1e9;
    for (const b of o.bars) {
      const k = n.get(b),
        v = b.need - (k ? 1.9 * k : 0) + (s.win === b ? 0.9 : 0) - Math.hypot(s.x - b.x, s.y - b.y) / 420;
      if (v > bs) {
        bs = v;
        best = b;
      }
    }
    s.win = best;
    s.winN = n.get(best);
    n.set(best, s.winN + 1);
  }
}
// yours, as a job (actors/posts.js): the windows they've been given
export function siegePosts(yours) {
  const o = GS.obj;
  if (!o || o.type !== 'siege' || !o.sealed || o.done) return null;
  const L = yours.filter(s => s.win && o.bars.includes(s.win));
  if (!L.length) return null;
  return {
    key: 'house' + L.map(s => `${s.id}:${o.bars.indexOf(s.win)}${s.winN}`).join(),
    spots: () =>
      L.map(s => {
        const [x, y] = spotAt(s.win, s.winN);
        return { k: 'post', x, y, face: Math.atan2(s.win.ny, s.win.nx), who: s };
      }),
  };
}
// one that has got in, too near them to stand there
function tooNear(o, s) {
  let bd = 46 ** 2,
    at = null;
  for (const e of GS.enemies) {
    if (!e.sgIn || e.dead || e.down > 0) continue;
    const d = d2(e.x, e.y, s.x, s.y);
    if (d < bd) {
      bd = d;
      at = e;
    }
  }
  return at;
}
// one of them on the move: to x, y, and how far off it they are
function walk(s, x, y, v, dt, others) {
  const dx = x - s.x,
    dy = y - s.y,
    d = Math.hypot(dx, dy),
    ox = s.x,
    oy = s.y,
    w = d > 3 ? Math.min(v, d * 6) : 0,
    k = damp(9, dt);
  s.cvx = lerp(s.cvx || 0, d > 0.01 ? (dx / d) * w : 0, k);
  s.cvy = lerp(s.cvy || 0, d > 0.01 ? (dy / d) * w : 0, k);
  s.x += s.cvx * dt;
  s.y += s.cvy * dt;
  for (const q of others) {
    if (q === s || q.gone) continue;
    const ex = s.x - q.x,
      ey = s.y - q.y,
      l = Math.hypot(ex, ey) || 1,
      m = 16;
    if (l < m) {
      const k = Math.min((m - l) * 0.4, 80 * dt); // (eased apart, never knocked)
      s.x += (ex / l) * k;
      s.y += (ey / l) * k;
    }
  } // (round each other, and round you)
  collide(s);
  const spd = Math.hypot(s.x - ox, s.y - oy) / Math.max(dt, 1e-4);
  if (spd > 20 * GK) s.moveA += angDiff(s.moveA, Math.atan2(s.y - oy, s.x - ox)) * damp(10, dt);
  s.strideAmp = lerp(s.strideAmp, Math.min(1, spd / (250 * GK)), damp(10, dt));
  s.stride += (spd * dt) / (76 * GK);
  return spd;
}
const turnTo = (s, a, dt) => {
  s.aim += angDiff(s.aim, a) * damp(9, dt);
};
export function tickCrew(o, dt) {
  const P = GS.P;
  o.shareT = (o.shareT || 0) - dt;
  if (o.shareT <= 0) {
    o.shareT = CREW.every;
    share(o);
  }
  const all = [...o.civ, ...GS.buddies, ...(P ? [P] : [])];
  for (const s of o.civ) {
    s.recoil = Math.max(0, (s.recoil || 0) - dt * 40 * GK);
    const b = s.win,
      e = tooNear(o, s);
    if (!b) continue;
    let [x, y] = spotAt(b, s.winN);
    if (e) {
      // (backing off from it, along the wall if that's all there is, the gun still on it)
      const l = Math.hypot(s.x - e.x, s.y - e.y) || 1;
      x = clamp(s.x + ((s.x - e.x) / l) * 40, o.x0 + 9, o.x1 - 9);
      y = clamp(s.y + ((s.y - e.y) / l) * 40, o.y0 + 9, o.y1 - 9);
    }
    const spd = walk(s, x, y, S.speed * (e || b.need > 1.5 ? 0.9 : 0.6), dt, all),
      there = d2(s.x, s.y, x, y) < 14 ** 2;
    // the hammer, while there's nothing at it: the worst of it first, and it isn't put down for a board half nailed
    const hurt = b.broken || b.hp < b.max * (s.nailing ? 0.98 : 0.7),
      busy = GS.enemies.some(
        q => !q.dead && q.emerge >= 1 && !q.fly && d2(q.x, q.y, b.x, b.y) < CREW.clear ** 2 && !(q.down > 0)
      );
    s.nailing = there && !e && !s.winN && hurt && !busy && fixBoard(b, s, NAIL.rate * CREW.nail, dt);
    if (s.nailing) {
      s.tgt = null;
      turnTo(s, Math.atan2(b.y - s.y, b.x - s.x), dt);
    } else {
      buddyShoot(s, dt, 1);
      if (!s.tgt && there)
        turnTo(s, Math.atan2(b.ny, b.nx) + Math.sin(GS.time * 0.5 + s.ph) * 0.5, dt); // (eyes on their window)
      else budLook(s, P || s, dt, spd);
    }
    s.aimA = s.aim;
    s.bodyA += angDiff(s.bodyA, s.aim) * damp(8, dt);
  }
}
// ---- it's over, and you held it: they go out by the door and off to the convoy, on their own feet
export function crewLeaves(o) {
  o.off = o.civ;
  const d = o.bars.find(b => b.door) || o.bars[0],
    far = (x, y) => Math.hypot(x - o.cx, y - o.cy);
  // (where they can walk to: the siege house keeps that itself)
  let from = o.core && o.core.flow,
    best = null;
  if (!from) dijk((from = new Uint16Array(MW * MH)), [Math.floor(d.y / TILE) * MW + Math.floor(d.x / TILE)], false);
  for (let ty = 4; ty < MH - 4; ty += 2)
    for (let tx = 4; tx < MW - 4; tx += 2) {
      const x = (tx + 0.5) * TILE,
        y = (ty + 0.5) * TILE,
        v = from[ty * MW + tx];
      if (v >= 65535 || blockPt(x, y)) continue;
      const q = Math.abs(far(x, y) - 900) - ((x - d.x) * d.nx + (y - d.y) * d.ny) * 0.4;
      if (!best || q < best.q) best = { q, i: ty * MW + tx };
    }
  if (!best) return void (o.off = []);
  o.offFlow = new Uint16Array(MW * MH);
  dijk(o.offFlow, [best.i], false);
  o.off.forEach((s, i) => {
    s.goT = 1.2 + i * 0.7;
    s.win = null;
  });
}
const N8 = [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [x, y])).filter(([x, y]) => x || y);
export function tickLeaving(o, dt, seen) {
  for (const s of o.off.slice()) {
    s.recoil = Math.max(0, (s.recoil || 0) - dt * 40 * GK);
    s.hurt = Math.max(0, (s.hurt || 0) - dt);
    s.goT -= dt;
    const tx = Math.floor(s.x / TILE),
      ty = Math.floor(s.y / TILE),
      F = o.offFlow,
      free = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && F[y * MW + x] < 65535;
    let to = null;
    if (s.goT <= 0) {
      let bv = F[ty * MW + tx];
      for (const [i, j] of N8) {
        if (!free(tx + i, ty + j) || (i && j && !(free(tx + i, ty) && free(tx, ty + j)))) continue;
        const v = F[(ty + j) * MW + tx + i];
        if (v < bv) {
          bv = v;
          to = [(tx + i + 0.5) * TILE, (ty + j + 0.5) * TILE];
        }
      }
    }
    // (on to the next step before they've quite made this one: no stop at each)
    const l = to && (Math.hypot(to[0] - s.x, to[1] - s.y) || 1);
    walk(s, to ? s.x + ((to[0] - s.x) / l) * 60 : s.x, to ? s.y + ((to[1] - s.y) / l) * 60 : s.y, S.speed * 0.55, dt, [
      ...o.off,
      ...GS.buddies,
      GS.P,
    ]);
    turnTo(s, s.goT <= 0 ? s.moveA : s.aim, dt);
    s.aimA = s.aim;
    s.bodyA += angDiff(s.bodyA, s.aim) * damp(8, dt);
    if (s.goT < 0 && !seen(s.x, s.y)) o.off.splice(o.off.indexOf(s), 1); // (out of sight: on their way)
  }
}

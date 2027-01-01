/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Siege: a night signature. Survivors are holed up in one of the ruined houses, every gap in its walls boarded over,
// and tonight the dead come for them. Your place is in there with them: one boarded gap is the door, and you (only you)
// can climb in through it. They have ammo and a medkit on the floor, and a gun at each window (siege-crew.js). Once
// you're inside they bar it behind you, and you hold the house from within till dawn: shoot over the walls, and stand
// still beside a battered board to nail it back. Every zombie comes for the house; one that breaks a board climbs
// through and goes for the survivors. Anyone left at dawn pays you, and one joins your backup.
// Stay out, and as many of the dead come: most of them for the house, which doesn't hold long without you. Anyone who
// dies in there gets up, as your own do (actors/turned.js), and with the house gone they all come for you. (Going in used
// to bring half as many again, and a night spent in the street was the easier one, often with the house still standing.)
import { boardUp } from '../world/planks.js';
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { d2, pick, rand } from '../core/util.js';
import { MH, MW, TILE, grid, houses } from '../world/map.js';
import { dijk, flow } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { budKey, playR } from '../audio/audio.js';
import { bleed, floatText, pool, shake } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { swipeAt } from '../actors/enemy-ai.js';
import { dressAs, makeSurvivor, rollBud } from '../actors/backups.js';
import { teamRoom } from './objectives.js';
import { finishObjective } from './objective-flow.js';
import { BAR_R, boardAt, tickBoards } from './boards.js';
import { crewLeaves, tickCrew, tickLeaving } from './siege-crew.js';
import { markStray } from '../actors/turned.js';
import { spawnRing } from './waves.js';
import { blow } from '../render/draw-player.js';
import { BLOOD } from '../render/draw-enemies.js';
import { viewH, viewW } from '../render/sprites.js';
import { cam } from './state.js';
import { bark } from '../audio/barks.js';

const isWallT = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || !!grid[ty * MW + tx];
// the gaps in a ruined house's walls, and the floor inside
function houseShape(h) {
  const gaps = [],
    floor = [];
  for (let k = 0; k < h.w; k++)
    for (const [ty, side] of [
      [h.y, 0],
      [h.y + h.h - 1, 2],
    ])
      if (!isWallT(h.x + k, ty)) gaps.push([h.x + k, ty, side]);
  for (let j = 1; j < h.h - 1; j++)
    for (const [tx, side] of [
      [h.x, 3],
      [h.x + h.w - 1, 1],
    ])
      if (!isWallT(tx, h.y + j)) gaps.push([tx, h.y + j, side]);
  for (let j = 1; j < h.h - 1; j++)
    for (let k = 1; k < h.w - 1; k++) if (!isWallT(h.x + k, h.y + j)) floor.push([h.x + k, h.y + j]);
  return { gaps, floor };
}
// a house fit to hold: an open ruin (no roof, not burning, not the gas station), with a few gaps to board, room inside, and a street to it
export function siegeHouse() {
  if (!houses || !GS.P) return null;
  let best = null;
  for (const h of houses) {
    if (h.style || h.roof || h.burning) continue; // a roofless ruin: you can see in, and fight over the walls
    const { gaps, floor } = houseShape(h);
    if (gaps.length < 3 || gaps.length > 9 || floor.length < 4) continue;
    if (!gaps.some(([tx, ty]) => flow[ty * MW + tx] < 65535)) continue;
    const cx = (h.x + h.w / 2) * TILE,
      cy = (h.y + h.h / 2) * TILE,
      d = Math.hypot(cx - GS.P.x, cy - GS.P.y),
      score = (h.big ? -1e6 : 0) + Math.abs(d - 650) - floor.length * 90; // the big ruin, built for it // the biggest there is (room to step back from a spore cloud), not across the map
    if (!best || score < best.score) best = { h, gaps, floor, cx, cy, score };
  }
  return best;
}
export function planSiege() {
  const S0 = siegeHouse();
  if (!S0) return false;
  const { h, gaps, floor, cx, cy } = S0,
    max = 300 + 25 * GS.wave,
    N = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
  const bars = gaps.map(([tx, ty, side]) => ({
    x: (tx + 0.5) * TILE,
    y: (ty + 0.5) * TILE,
    side,
    nx: N[side][0],
    ny: N[side][1],
    hp: max,
    max,
    broken: false,
    hitT: 0,
  }));
  {
    let door = null,
      bd = 1e9;
    for (const b of bars) {
      const v = flow[Math.floor((b.y + b.ny * TILE) / TILE) * MW + Math.floor((b.x + b.nx * TILE) / TILE)];
      if (v < bd) {
        bd = v;
        door = b;
      }
    }
    (door || bars[0]).door = true;
  } // the door: the gap you can reach soonest
  boardUp(bars);
  const spots = floor.slice().sort(() => Math.random() - 0.5),
    civ = [];
  for (let i = 0; i < Math.min(4, spots.length); i++) {
    const [tx, ty] = spots[i],
      s = makeSurvivor((tx + 0.5) * TILE + rand(-8, 8), (ty + 0.5) * TILE + rand(-8, 8));
    s.gun = 'pistol';
    s.hp = s.max = 95 + 8 * GS.wave;
    s.aim = s.aimA = s.bodyA;
    s.ph = rand(0, 9);
    s.dk = CIV.dmg;
    s.far = CIV.sees;
    civ.push(s);
  }
  if (civ.length && GS.buddies.length < teamRoom()) {
    civ[0].bud = rollBud(); // who'll stay with you, if they live: themselves from the start
    dressAs(civ[0], civ[0].bud);
    civ[0].nm = civ[0].bud.nm; // (with a voice of their own)
    civ[0].tr = '';
  }
  const fl = new Uint16Array(MW * MH);
  dijk(
    fl,
    floor.map(([tx, ty]) => ty * MW + tx),
    false
  ); // the way in, from anywhere: through whichever gap is nearest, boarded or not
  GS.obj = {
    type: 'siege',
    h,
    cx,
    cy,
    bars,
    civ,
    n0: civ.length,
    inside: civ.length,
    core: { x: cx, y: cy, flow: fl },
    x0: (h.x + 1) * TILE,
    y0: (h.y + 1) * TILE,
    x1: (h.x + h.w - 1) * TILE,
    y1: (h.y + h.h - 1) * TILE,
  };
  // no spores tonight, and one in six of the spitters: a cloud, or a floor full of bile, in a boarded room is a death trap
  let spit = 0;
  GS.queue = GS.queue.map(t => (t === 'spore' || (t === 'hopper' && spit++ % 6) ? 'skitter' : t));
  GS.queue.push(...Array(Math.round(GS.queue.length * 0.62) + 6).fill('skitter')); // more of them tonight: they have a house to get into
  // what they've got in there, by the lantern: seen over the wall, and yours once you're in
  for (const [k, v, x, y] of [
    ['hp', 50, -16, 6],
    ['ammo', 1.5, 12, -6],
    ['ammo', 1.5, 18, 12],
  ])
    GS.pickups.push({ k, v, x: cx + x, y: cy + y, vx: 0, vy: 0, t: 0, keep: true, put: true });
  GS.later.push({
    t: 2.5,
    fn: () =>
      GS.obj &&
      GS.obj.type === 'siege' &&
      showStreak(
        `${civ.length} people are trapped in a house`,
        'They have ammo and a medkit · get in before the boards break',
        true
      ),
  });
  return true;
}
// the survivors' pistols: how hard, against one of yours, and how far they shoot from a window
const CIV = { dmg: 0.4, sees: 560 },
  // how hard the dead beat on the boards: while you're still on your way, a quarter as hard, so there's time to get there
  POUND = { out: 0.17, in: 0.7 },
  LAST = () => 14 + 2 * Math.min(8, GS.wave); // and how many come at the end, all at once
// where the next of them comes up: in a rush, all from the one side of the house; with you still out in the street, two
// in three round the house and not round you
export function siegeSpot() {
  const o = GS.obj;
  if (!o || o.type !== 'siege' || o.done) return null;
  if (!o.sealed) return Math.random() < 0.6 ? spawnRing(620, 980, null, 0, { x: o.cx, y: o.cy }) : null;
  return o.rushT > 0 && o.side && !o.finale ? spawnRing(560, 860, Math.atan2(o.side.ny, o.side.nx), 0.45) : null;
}
const inHouse = (o, x, y) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1;
// who goes for the house: most of the night's dead, unless you are right in front of them
export function siegeTarget(e) {
  const o = GS.obj;
  if (e.fly || e.horde) return null;
  if (o.sealed)
    e.sg = true; // you are in there with them: the whole night comes for the house
  else if (e.sg === undefined)
    e.sg = GS.P && d2(e.x, e.y, o.cx, o.cy) < d2(e.x, e.y, GS.P.x, GS.P.y) ? true : Math.random() < 0.4; // (the nearer of you)
  if (!e.sg) return null;
  const P = GS.P;
  if (P && e.los && d2(e.x, e.y, P.x, P.y) < (150 * GK) ** 2) return null; // you, close and in sight, come first
  if (o.finale && !e._fr) {
    e._fr = true;
    if (!e.run && Math.random() < 0.7) {
      e.run = true;
      e.sp *= 1.6;
    }
  } // the last of the night: they come running
  if (!o.finale && d2(e.x, e.y, o.cx, o.cy) > (2400 * GK) ** 2) return null; // (at the end, from wherever they are)
  if (e.sgIn && inHouse(o, e.x, e.y) && o.civ.length) {
    let best = o.civ[0],
      bd = 1e12;
    for (const s of o.civ) {
      const dd = d2(e.x, e.y, s.x, s.y);
      if (dd < bd) {
        bd = dd;
        best = s;
      }
    }
    return best;
  } // through the gap: straight for the nearest of them
  return o.core;
}
// how fast the night's dead arrive while you hold the house: a rush (a crowd at once), else a steady quick stream
export const siegeK = () => {
  const o = GS.obj;
  if (o && o.type === 'siege' && o.lost && !GS.nightDone) return 0.5; // (nothing left to hold them up)
  if (!o || o.type !== 'siege' || o.done || !o.sealed) return 1;
  return o.rushT > 0 ? 0.12 : 0.5;
};
export function tickSiege(dt) {
  const o = GS.obj;
  if (!o || o.type !== 'siege') return;
  for (const s of o.civ) {
    s.hurt = Math.max(0, (s.hurt || 0) - dt);
    s.hitT = Math.max(0, (s.hitT || 0) - dt);
  } // the flash of a hit fades, night or day
  if (o.done) return;
  const P = GS.P;
  if (!o.sealed) callOut(o, dt);
  if (!o.sealed && P && inHouse(o, P.x, P.y)) {
    o.sealed = true;
    o.rushT = 6;
    o.nextRush = 16;
    o.side = pick(o.bars);
    sfx.dig(P.x, P.y);
    showStreak(
      'The door is shut',
      'They hold the windows with you · shoot over the walls · stand still by a broken board to fix it',
      true
    );
  } // you're in: they bar the door behind you, and nobody leaves till dawn
  if (o.sealed) {
    o.rushT = Math.max(0, (o.rushT || 0) - dt);
    o.nextRush -= dt;
    if (o.nextRush <= 0 && GS.queue.length) {
      o.nextRush = 18;
      o.rushT = 4;
      // the next side round: whoever has that window sees them first
      const L = o.bars.filter(b => !o.side || b.side !== o.side.side),
        b = (o.side = pick(L.length ? L : o.bars)),
        s = o.civ.find(q => q.win === b);
      o.warnT = GS.time + 4; // (markers.js: over that window, or which way it is)
      if (!s || !s.nm || !bark(s, 'contact')) sfx.groan(b.x + b.nx * 260, b.y + b.ny * 260);
    } // every so often they come in a rush, and all at one side: that's the window to be at
  }
  // the end of the night: when it's down to its last few, everything left out there comes at the house at once, a horde
  // from every side, running (not a long wait at a window for the last stragglers to wander in); in there with them or not
  if (!o.finale && GS.nightLive && !GS.nightDone && !GS.queue.length) {
    let alive = 0;
    for (const e of GS.enemies) if (!e.dead && !e.fly) alive++;
    if (alive <= 10) {
      o.finale = true;
      GS.queue.push(...Array(LAST()).fill('skitter'));
      o.rushT = 8;
      showStreak('The last attack', 'All that are left come at once · keep them out', true);
      for (let k = 0; k < 3; k++) sfx.groan(o.cx + rand(-360, 360), o.cy + rand(-360, 360));
      shake(0.15);
    }
  }
  // the boards: the dead pound on them, and you nail them back
  for (const b of o.bars) {
    if (P && (o.sealed || (!b.broken && !b.door))) {
      const rr = BAR_R + (P.r || 14),
        dd = d2(P.x, P.y, b.x, b.y);
      if (dd < rr * rr) {
        if (o.sealed) {
          const dx = P.x - b.x,
            dy = P.y - b.y,
            al = dx * b.nx + dy * b.ny,
            px = dx - al * b.nx,
            py = dy - al * b.ny,
            pl = Math.hypot(px, py);
          if (pl < rr) {
            const inn = -Math.sqrt(rr * rr - pl * pl);
            if (al > inn) {
              P.x = b.x + px + b.nx * inn;
              P.y = b.y + py + b.ny * inn;
            }
          }
        } // barred in: a board only ever pushes you back inside, never out of the house; and one that's broken is a hole the
        // dead climb in by, not a way out (you stepped out through it, nailed it up behind you and were locked out)
        else if (dd > 0.01) {
          const d = Math.sqrt(dd);
          P.x += ((P.x - b.x) / d) * (rr - d);
          P.y += ((P.y - b.y) / d) * (rr - d);
        }
      }
    } // you can't get through the boards either: only by the door, and only until it's barred
  }
  tickBoards(o.bars, dt, {
    nail: true,
    heavy: true, // (a brute goes through one in no time)
    rate: o.sealed ? POUND.in : POUND.out,
    pound: e => e.sg,
    onBreak: b => {
      if (!o.brokeSaid) {
        o.brokeSaid = true;
        showStreak('A board is broken', 'Stand still beside it to fix it · shoot what climbs in', true);
      } else floatText(b.x, b.y - 30, 'Board broken', '#ff9a6a', 13);
    },
  }); // the dead pound on them, and you nail them back (boards.js)
  // inside: the ones that get onto the floor go for the survivors, and it takes them a few seconds each
  for (const e of GS.enemies) {
    if (e.dead || e.fly || !inHouse(o, e.x, e.y)) continue;
    if (!(e.emerge >= 1) && !e.sgIn) {
      const b = pick(o.bars);
      e.x = b.x + b.nx * TILE;
      e.y = b.y + b.ny * TILE; // the clear step outside a window (kept free when the map was made)
      continue;
    } // it came up out of the floor of the house itself: it surfaces outside instead
    if (!e.sgIn) {
      e.sgIn = true;
      if (!o.inSaid) {
        o.inSaid = true;
        showStreak('One got in', 'Kill it before it reaches the survivors', true);
      }
    }
    for (const s of o.civ) {
      if (d2(e.x, e.y, s.x, s.y) > (e.r + s.r + 8) ** 2 || !(e.dmg > 0)) continue;
      s.hp -= e.dmg * dt * 0.6;
      swipeAt(e, s, false);
      if (!(s.hitT > 0)) {
        s.hitT = 0.45;
        s.hurt = 0.1;
        blow(s, e.x, e.y, 12);
        bleed(s.x, s.y, 16, s.x - e.x, s.y - e.y, 4, BLOOD, 180);
      } // a flash and a knock for each blow, not a steady glare
      break;
    }
  }
  for (const s of o.civ.slice())
    if (s.hp <= 0) {
      o.civ.splice(o.civ.indexOf(s), 1);
      o.inside = o.civ.length;
      markStray(s); // (they fall where they stood; and they'll get up)
      bleed(s.x, s.y, 16, 0, 0, 16, BLOOD, 260, 1.1);
      pool(s.x, s.y, 1.1, BLOOD);
      sfx.fallen(s.x, s.y, !!(s.wear && s.wear.fem));
      shake(0.08);
      floatText(s.x, s.y - 34, o.inside ? `One is dead · ${o.inside} left` : 'The last one is dead', '#ff6a5a', 16);
      if (!o.inside) {
        o.lost = true;
        if (!o.finale) for (let i = 0; i < LAST(); i++) GS.queue.push(i % 3 ? 'skitter' : 'runpack'); // (what was still to come for them comes for you, a good part of it running)
        GS.RUN.sg = null; // (and no more breathers tonight: surges.js)
        finishObjective(false, 'Everyone in the house is dead');
        return;
      }
    }
  tickCrew(o, dt); // the ones inside, each at a window, and yours with them
}
// with you still out there: somebody shouts for help now and then, louder the worse it gets, from where they are
function callOut(o, dt) {
  o.callT = (o.callT ?? 5) - dt;
  if (o.callT > 0 || !o.civ.length) return;
  const bad = o.bars.some(b => b.broken);
  o.callT = bad ? rand(3, 4.5) : rand(6, 9);
  const s = pick(o.civ);
  playR(budKey(s, 'Help'), bad ? 0.34 : 0.26, s.x, s.y, 1);
}
// over (objective-update.js, every frame till the next place): whoever came through it goes off to the convoy
export function tickAfter(dt) {
  const o = GS.obj;
  if (!o || o.type !== 'siege' || !o.done) return;
  if (!o.freed) {
    o.freed = true;
    for (const k of GS.pickups)
      if (k.keep) {
        k.keep = false;
        k.t = 0;
      } // (what they had, left on the floor: as anything else lying there)
    o.off = [];
    if (o.civ.length) crewLeaves(o);
    o.civ = [];
  }
  if (!houses.includes(o.h)) o.off = []; // (the place left behind)
  if (o.off.length)
    tickLeaving(
      o,
      dt,
      (x, y) => Math.abs(x - cam.x - viewW / 2) < viewW / 2 + 30 && Math.abs(y - cam.y - viewH / 2) < viewH / 2 + 50
    );
}
// the prompt, by a board that needs you
export function siegePrompt() {
  const o = GS.obj,
    N = o && o.type === 'siege' && !o.done && boardAt(o.bars);
  if (!N) return null;
  const { b, jam } = N;
  return {
    b,
    jam,
    label: jam ? 'Kill the one in the gap first' : b.fix > 0 ? 'Fixing the board' : 'Stand still to fix the board',
    f: b.fix > 0 ? b.hp / b.max : 0,
  };
}
export const siegeText = o =>
  o.sealed
    ? `Hold the house · ${o.inside} inside · ${o.bars.filter(b => !b.broken).length} / ${o.bars.length} boards hold`
    : `Get inside the house · ${o.inside} alive · ${o.bars.filter(b => !b.broken).length} / ${o.bars.length} boards hold`;

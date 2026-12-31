/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Engine 4's crew. They ran their hose out to the hydrant the first night (hose.js), went into the burning station across
// from the Starlite, and never came out. They lie on its floor in their gear from the moment you walk up. When the Fire Chief calls
// Engine 4 on his radio (actors/bosses.js bossChief) they answer: a few at a time they get up off that floor, from just
// how they were lying, their alarms going, and come out through the engine doors. There are only so many of them. Once
// they're all up he goes on calling, and nobody answers.
import { GS } from '../core/gs.js';
import { TAU, rand, randi } from '../core/util.js';
import { HOSE } from '../world/layouts.js';
import { blockPt } from '../world/nav.js';
import { makeEnemy } from '../actors/enemies.js';
import { DOWN_T, downAt } from '../render/draw-bodies.js';
import { sfx } from '../audio/sfx.js';

// where they lie, in px: down the hall's three bays, behind and between the engines
const BEDS = [
  [1262, 1552],
  [1446, 1562],
  [1628, 1560],
  [1270, 1668],
  [1428, 1650],
  [1462, 1728],
  [1636, 1662],
  [1604, 1752],
  [1420, 1800],
];
GS.crew = [];

// a new map (run.js)
export function crewReset() {
  GS.crew = [];
  if (!HOSE.on || GS.RUN.hm) return; // (no bosses in Horde Mode, so nobody to call them)
  for (const [bx, by] of BEDS) {
    const x = bx + rand(-8, 8),
      y = by + rand(-8, 8);
    if (blockPt(x, y)) continue;
    const e = makeEnemy('skitter', x, y);
    GS.enemies.splice(GS.enemies.indexOf(e), 1); // (not one of the dead yet: nothing sees it, and nothing waits on it)
    e.v = e.hv = 5;
    e.fireproof = true;
    e.run = false;
    e.kind = e.trait = undefined;
    e.lurk = 'lie';
    e.emerge = 1;
    e.dT = DOWN_T * rand(0.95, 1.25);
    e.down = downAt(e, 0.9);
    e.fallA = rand(0, TAU);
    e.sup = Math.random() < 0.6;
    e.splay = rand(0.2, 1);
    e.apose = randi(0, 3);
    e.lyG = 1;
    e.aw = 0;
    GS.crew.push(e);
  }
}
// he calls: up to n of them get up, the nearest to you first. How many did
export function crewCall(n) {
  const P = GS.P,
    L = GS.crew.sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, n);
  L.forEach((e, i) =>
    GS.later.push({
      t: 1 + i * 0.7,
      fn: () => {
        if (GS.state !== 'play' || !GS.boss || GS.boss.dead || !GS.crew.includes(e)) return;
        GS.crew.splice(GS.crew.indexOf(e), 1);
        GS.enemies.push(e);
        e.lurk = null;
        e.aw = 9;
        e.hunt = true;
        e.down = Math.min(e.down, downAt(e, 0.95));
        sfx.pass(e.x, e.y, 2);
        sfx.groan(e.x, e.y);
      },
    })
  );
  return L.length;
}

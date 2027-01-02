/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's lantern: what he sees by. A few rounds into it put it out, and he's blind till he has it lit again: he
// walks at the sound of your gun, and into an open grave that's between you (grave-pits.js). Then he stops, a hand to
// his hip, and lights it, and it's to be shot out again. It's the one lantern all through, on his belt, burning or dark:
// while it burns he sees, and while it's dark he doesn't.
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { GK, TILT } from '../core/scale.js';
import { thr, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { flashLight, part, shake, sparks } from '../render/effects.js';
import { R } from '../render/atlas.js';
import { quad } from '../render/sprites.js';
import { firePool, ignite } from '../world/fire.js';
import { toWorld } from './projectiles.js';
import { bossAct, interruptBoss } from './bosses.js';
import { openPits } from './grave-pits.js';
import { knows } from './fightback.js';

// takes: how much it takes to put it out; near: how close to it a round has to pass, as you see it (px); blind: how long
// he's without it (s); light: how long he takes to light it; strike: when in that the flame first catches
export const LANT = { takes: 320, near: 12, blind: 11, light: 1.3, strike: 0.75 };

// where it hangs on the screen (the camera's tilt and all), and where on the ground that is
const lanternFoot = e => toWorld(e, -4, -39, e.sc || 1);
export function lanternAt(e) {
  const at = e._lp && e._lp.at;
  if (at && GS.time - e._lp.t < 0.3) return [at[0], at[1] - (at[2] - 9) * TILT];
  const [x, y] = lanternFoot(e);
  return [x, y - 40 * TILT];
}
// one of your rounds has hit him: did it go by the lantern? (kx, ky: the way it was going)
export function lanternShot(e, dmg, kx, ky) {
  if (!e.lant || e.pit || e.dv) return false;
  const [lx, ly] = lanternAt(e),
    [gx, gy] = lanternFoot(e),
    hp = e.hitP || [gx, e.y, 0],
    l = Math.hypot(kx, ky) || 1;
  if (((gx - e.x) * kx + (gy - e.y) * ky) / l > 17) return false; // (round the far side of him)
  if (Math.abs((lx - hp[0]) * ky - (ly - (hp[1] - hp[2] * GK)) * kx) / l > LANT.near) return false;
  e.lantHits = (e.lantHits || 0) + dmg;
  e.lampK = 0.35; // (it gutters)
  if (e._lp) {
    e._lp.vx -= (kx / l) * 5;
    e._lp.vy -= (ky / l) * 5;
  }
  sparks(lx, ly, [1, 0.8, 0.4], 5, 170);
  if (thr('lanttink', 70)) tone(rand(2600, 3200), 0.06, 'sine', 0.03, 0.98);
  if (e.lantHits >= LANT.takes) breakLantern(e);
  return true;
}
export function breakLantern(e) {
  const [lx, ly] = lanternAt(e);
  e.lant = 0;
  e.lampK = 0;
  e.lantHits = 0;
  if (!e.lampN) {
    // the first time, its glass and some of the oil with it: he stands in flames a moment
    const [gx, gy] = lanternFoot(e);
    firePool(gx, gy, 56, 3.2);
    ignite(e, 3);
  }
  e.lampN = (e.lampN || 0) + 1;
  if (e.st !== 'pit' && e.st !== 'buried') {
    interruptBoss(e);
    e.st = 'move';
    e.stunT = Math.max(e.stunT || 0, 1.2);
  }
  e.blindT = LANT.blind;
  e.hx2 = GS.P.x;
  e.hy2 = GS.P.y;
  for (let i = 0; i < 10; i++)
    part({
      k: 3,
      x: lx,
      y: ly,
      z: 0,
      vz: rand(40, 140),
      vx: rand(-80, 80),
      vy: rand(-80, 80),
      life: 1.4,
      max: 1.4,
      size: rand(0.25, 0.45),
      rot: rand(0, TAU),
      vr: rand(-12, 12),
      drag: 2,
      c: [0.9, 0.8, 0.5],
    });
  flashLight(lx, ly, 260, [1.6, 0.8, 0.3], 0.3);
  sfx.shatter();
  sfx.roar(e.x, e.y);
  shake(0.3);
  if (!knows('grave'))
    showStreak(
      'His light is out',
      openPits() ? 'He is blind, and walks at the sound of your gun' : 'He hunts by sound now'
    );
}
// each frame: the flame comes up and goes down; dark, and no longer blind with it, he sees to it
export function tickLantern(e, dt) {
  const on = e.lant ? 1 : 0;
  e.lampK = on ? Math.min(1, (e.lampK ?? 1) + dt * 2.2) : e.act === 'relight' && e.st === 'act' ? e.lampK || 0 : 0;
  if (on || e.blindT > 0 || e.st !== 'move' || e.stunT > 0 || e.recT > 0 || e.emerge < 1) return;
  bossAct(
    e,
    'relight',
    LANT.light,
    () => {
      e.lant = 1;
      e.lantHits = 0;
      const [x, y] = lanternAt(e);
      flashLight(x, y, 200, [1.3, 0.75, 0.3], 0.25);
      if (!knows('grave')) showStreak('His lantern is lit', 'He sees you again · shoot it out');
    },
    {
      busy: 0.5,
      tick: () => {
        // (a spark, another, and it takes)
        const u = 1 - e.stT / LANT.light;
        if (u > 0.3 && thr('lampstrike', 260)) {
          const [x, y] = lanternAt(e);
          sparks(x, y, [1, 0.8, 0.4], 3, 90);
          tone(rand(2200, 2600), 0.03, 'square', 0.012, 0.7);
        }
        e.lampK =
          u < LANT.strike ? (u > 0.3 && Math.sin(GS.time * 31) > 0.9 ? 0.3 : 0) : clamp((u - LANT.strike) * 3, 0, 0.8);
      },
    }
  );
}
// the flame in it, seen from above through the smoked glass: a small warm glow on the lamp itself (render.js, the glow pass)
export function lanternGlow() {
  const e = GS.boss;
  if (!e || e.btype !== 'grave' || e.dead || !(e.lampK > 0) || e.under || e.emerge < 1) return;
  const [x, y] = lanternAt(e),
    k = e.lampK * (0.9 + 0.1 * Math.sin(GS.time * 13));
  quad(R.glow, x, y, 0, 0.3, 0.3, 0, 0, 0, 1, 1.5 * k, 0.85 * k, 0.28 * k, 0);
  quad(R.glow, x, y, 0, 0.1, 0.1, 0, 0, 0, 1, 2.6 * k, 1.9 * k, 0.9 * k, 0);
}

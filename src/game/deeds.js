/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What you did on the way, and what came of it. Five things on the road that you can do or leave, each of them one
// short thing at a place where there's fighting to do anyway, and each with its answer nights later:
//  - Main Street, the second dawn: their driver needs insulin, and it's in the pharmacy. The door's chained, and the shop
//    has an alarm. He lives, and puts steel on the truck you ride out of the quarry in; or he doesn't (chase.js)
//  - the gas station, any time: that fuel truck is full. Two cans filled from it are two you don't have to find at the
//    quarry (journey.js). Every can brings a few of them, and it can still be blown up after
//  - the Starlite, the dawn you leave it: someone's knocking on a wall. The night clerk has the key; the dead are at the
//    door. They go with you; or they're one more who gets up again, and comes to the hospital (actors/turned.js)
//  - Mill River, the dawn you leave it: the bridge left down for the convoy, or up behind you. Up, fewer of the dead
//    follow you up the hill (waves.js, objectives.js). Down, the trucks cross, and leave you something at the hospital
//  - the quarry: the charges you didn't set off come with you, for the cars (quarryshot.js, traps.js)
// None of it has to be done, and nothing is waited for. GS.RUN.deeds: what was done; it lives in the save with the run,
// and the pause and end screens tell it back (roadSoFar). GS.deed: what's going on with it on this map
import { GS } from '../core/gs.js';
import { clamp, d2, pick, rand } from '../core/util.js';
import { LAYOUT, TILE, WH, WW, houses } from '../world/map.js';
import { SPAN } from '../world/layouts.js';
import { tanker } from '../world/fuel.js';
import { blockPt, reachPt, solidPt } from '../world/nav.js';
import { breakWindow } from '../world/wear.js';
import { WINAT } from '../render/blocks.js';
import { S, cam } from './state.js';
import { viewH, viewW } from '../render/sprites.js';
import { floatText, sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { showStreak } from '../ui/callouts.js';
import { makeEnemy } from '../actors/enemies.js';
import { TRAITS, anyoneLeft, budSetup, freeSpot, makeSurvivor, rollBud } from '../actors/backups.js';
import { markFallen } from '../actors/turned.js';
import { doorDown } from './doors.js';
import { crewLeaves, tickLeaving } from './siege-crew.js';
import { pullField, startFlare } from './gadgets.js';
import { workHand } from './hands.js';
import { makeNoise } from './noise.js';
import { FACE, takeCharges } from './quarryshot.js';
import { digGrave, driverScene } from './story-scenes.js';
import { addTraps } from './traps.js';
import { UP } from './upgrades.js';
import { dropCrate } from './combat.js';
import { saveRun } from './save.js';

export const DEED = {
  lock: 60, // what the chain on the pharmacy's door takes: four rounds of the pistol
  shutIn: 5, // how many are in there
  can: 4.2, // seconds beside the fuel truck for each can
  cans: 2, // and how many there are to fill
  canNear: 84,
  canDead: 3, // how many each brings
  steel: 1.35, // what the driver's steel makes of the truck
  knock: { hp: 100, each: 0.42, reach: 92, first: 6, more: 3, gap: 6.5, most: 21 }, // the motel's door: what each of the dead at it takes off it a second, and how they come
  fewer: 0.75, // the bridge up: so much of what would have come up the hill
};
GS.deed = null;
let gift = null; // the convoy's crate, till you've had it
const on = () => !!(GS.RUN && GS.RUN.journey && !GS.RUN.hm && !GS.RUN.practice && !GS.RUN.tut);
const D = () => (GS.RUN.deeds = GS.RUN.deeds || {});
const did = () => (GS.RUN && GS.RUN.deeds) || {};
const leaving = () => GS.nightDone && !!GS.RUN.moveOut;
const inHouse = (h, p) =>
  p.x > h.x * TILE && p.x < (h.x + h.w) * TILE && p.y > h.y * TILE && p.y < (h.y + h.h - 1) * TILE;
const doorOf = h =>
  GS.doors.find(
    b => b.side === 2 && b.x > h.x * TILE && b.x < (h.x + h.w) * TILE && Math.abs(b.y - (h.y + h.h - 0.5) * TILE) < 2
  );
const winsOf = h =>
  [...WINAT.values()].filter(w => w.x > h.x * TILE && w.x < (h.x + h.w) * TILE && w.y > h.y * TILE && w.y < (h.y + h.h + 1.5) * TILE); // prettier-ignore
const still = P => Math.hypot(P.vx || 0, P.vy || 0) < 24 && !P.held && P.hp > 0 && !P.ride;

// ---- what came of it, for the rest of the game ----
export const deedSteel = () => (did().insulin === 'got' ? DEED.steel : 1);
export const deedCans = () => Math.min(DEED.cans, did().cans || 0);
export const deedFewer = () => (did().bridge === 'up' ? DEED.fewer : 1);

// a new map (run.js, once its doors are hung)
export function deedsReset() {
  GS.deed = gift = null;
  if (!on()) return;
  const h = LAYOUT === 'main' && houses.find(o => o.shop === 'pharmacy'),
    door = h && doorOf(h);
  if (door && (did().insulin || 'asked') === 'asked') {
    // shut since the first morning. (The dead can get in there by a window; you can't)
    door.locked = door.chained = true;
    door.key = 'shop';
    GS.deed = { k: 'shop', h, door, wins: winsOf(h), hp: DEED.lock, st: 'shut' };
  }
  if (LAYOUT === 'gas') GS.deed = { k: 'fuel', t: 0 };
  if (LAYOUT === 'quarry' && did().insulin && did().insulin !== 'got') digGrave();
}
// a dawn: what there is to do before you go, or word of what you did (night-flow.js, legDawn; and again on a Continue)
export function deedsDawn() {
  if (!on()) return;
  const w = GS.wave,
    // what's asked of you, ahead of the story, and only while it's still to be done (the pharmacy was explained with the
    // medicine in your hand, the bridge with the bridge behind you)
    ask = (line, still, a, b, who = 'Reyes', at = 0) => {
      const ok = () => leaving() && still();
      radio(line, who, 3, { story: true, at, ok });
      GS.later.push({ t: 1.5, fn: () => ok() && GS.state === 'play' && showStreak(a, b, true, ok) });
    };
  if (LAYOUT === 'main' && GS.deed && w === 2) {
    if (!did().insulin) D().insulin = 'asked';
    GS.deed.ask = true;
    GS.deed.item = { x: 0, y: 0, t: 0, mdl: 'insulin' };
    [GS.deed.item.x, GS.deed.item.y] = inmost(GS.deed.h, GS.deed.door);
    ask(
      RADIO.deed.insulin,
      () => GS.deed && GS.deed.k === 'shop' && GS.deed.st === 'shut',
      'The convoy’s driver is sick',
      'His medicine is in the pharmacy · shoot the chain off the door, or leave without it'
    );
  }
  if (LAYOUT === 'motel' && w === 8) knockDawn(ask);
  if (LAYOUT === 'quarry' && w === 9) {
    if (did().insulin) driverScene(did().insulin === 'got'); // (shown, and said with it)
    if (did().charges === undefined) takeCharged();
  }
  if (LAYOUT === 'bridge' && w === 12) {
    if (did().bridge === 'up') {
      if (GS.span) GS.span.stay = true; // (a Continue: it goes up again once you're over it)
      return;
    }
    D().bridge = 'asked';
    ask(
      RADIO.deed.bridge,
      () => did().bridge === 'asked' && GS.P.x < SPAN.x1 * TILE,
      'Raise the bridge or leave it?',
      'Raised: fewer dead follow you · left down: the convoy can cross',
      'Hawk',
      1
    );
  }
}
// you've come to a new place (night-flow.js arrive; resumeDawn, for what you hadn't picked up yet)
export function deedsArrive(again = false) {
  if (!on()) return;
  // (on a Continue as well, till there's a can filled: the truck was marked and nothing said why)
  if (LAYOUT === 'gas' && (!again || !did().cans)) GS.later.push({ t: 1.5, fn: () => radio(RADIO.deed.fuel, 'Reyes', 2, { story: true }) }); // prettier-ignore
  if (LAYOUT === 'hospital' && did().bridge === 'down' && !did().gift) {
    if (!again) GS.later.push({ t: 1.5, fn: () => radio(RADIO.deed.gift, 'Reyes', 2, { story: true }) });
    GS.later.push({
      t: 9,
      fn: () => {
        if (GS.state !== 'play' || GS.wave !== 14) return;
        const c = dropCrate(null, null, null, 'You left the bridge down for them · ammo and a free gear card', null, 'From the convoy'); // prettier-ignore
        if (c) gift = Object.assign(c, { bossPicks: 1, dawn: true, gift: true });
      },
    });
  }
}
// on your way out of a place (night-flow.js leaveStop): what you left undone stays that way
export function deedsLeave() {
  if (!on()) return;
  const d = did();
  if (d.insulin === 'asked' && LAYOUT === 'main') d.insulin = 'left';
  if (d.bridge === 'asked' && LAYOUT === 'bridge') d.bridge = 'down';
  if (d.knock && d.knock.st === 'asked' && LAYOUT === 'motel') lostIt();
}

// ---- the pharmacy ----
// the free floor of a room furthest from its door
function inmost(h, door) {
  let best = [(h.x + h.w / 2) * TILE, (h.y + 2.5) * TILE],
    bd = -1;
  for (let ty = h.y + 1; ty < h.y + h.h - 1; ty++)
    for (let tx = h.x + 1; tx < h.x + h.w - 1; tx++) {
      const x = (tx + 0.5) * TILE,
        y = (ty + 0.5) * TILE,
        d = d2(x, y, door.x, door.y);
      if (d > bd && !blockPt(x, y) && !solidPt(x, y)) {
        bd = d;
        best = [x, y];
      }
    }
  return best;
}
// a round in its door (combat.js impact): true if that's where it went
export function deedShot(tx, ty, b) {
  const E = GS.deed;
  if (!E || E.k !== 'shop' || E.st !== 'shut' || ty !== E.h.y + E.h.h - 1) return false;
  if (Math.abs((tx + 0.5) * TILE - E.door.x) > (E.door.w * TILE) / 2) return false;
  sparks(E.door.x + rand(-5, 5), E.door.y - 6, [1, 0.8, 0.45], 6, 260);
  sfx.ting();
  E.door.hitT = 0.3;
  E.door.chainT = GS.time;
  if (b.small) return true;
  if (!E.ask) {
    if (GS.time - (E.saidT ?? -9) > 4) floatText(E.door.x, E.door.y - 36, 'Chained shut · nothing you need in there yet', '#ffd08a', 14); // prettier-ignore
    E.saidT = GS.time;
    return true;
  }
  if ((E.hp -= b.dmg) <= 0) {
    sfx.chainOff(E.door.x, E.door.y);
    openShop(true);
  }
  return true;
}
// open, one way or another. loud: the chain shot off, or its glass broken; the ones shut in there come out
function openShop(loud) {
  const E = GS.deed;
  E.st = 'open';
  E.door.locked = false;
  if (!loud || !E.ask) return;
  E.door.broken = true;
  E.door.hp = 0;
  doorDown(E.door);
  alarm(E);
  let n = 0;
  for (let k = 0; k < 40 && n < DEED.shutIn; k++) {
    const x = (E.h.x + rand(1.4, E.h.w - 1.4)) * TILE,
      y = (E.h.y + rand(1.4, E.h.h - 1.6)) * TILE;
    if (solidPt(x, y) || blockPt(x, y) || (GS.P && d2(x, y, GS.P.x, GS.P.y) < 45 ** 2)) continue;
    const e = makeEnemy('skitter', x, y);
    e.emerge = 1;
    e.aw = 9;
    if (n++ % 3 === 1) {
      e.run = true;
      e.sp *= 1.5;
    }
  }
}
function alarm(E) {
  if (E.rung) return;
  E.rung = true;
  startFlare(E.door.x, E.door.y + 34, true, true);
  showStreak('The shop alarm', 'Everything on the street heard that · get the medicine and go', true);
  for (const t of [1.5, 6, 11])
    GS.later.push({ t, fn: () => GS.nightDone && GS.state === 'play' && knot(4, 560, 900, true) });
}
// n of them from out of sight. ahead: from up the street, between you and the road out, if there's a place for them there
function knot(n, d0, d1, ahead = false) {
  let [x, y] = freeSpot(d0, d1, true);
  for (let k = 0; ahead && k < 5; k++) {
    const q = freeSpot(d0, d1, true);
    if (q[0] > x) [x, y] = q;
  }
  for (let i = 0; i < n; i++) {
    const r = Math.random(),
      e = makeEnemy(r < 0.15 ? 'hound' : r < 0.3 && GS.wave > 3 ? 'mini' : 'skitter', x + rand(-26, 26), y + rand(-26, 26)); // prettier-ignore
    e.emerge = 1;
    e.aw = 8;
  }
}
function tickShop(E, dt) {
  const P = GS.P;
  if (E.st === 'shut' && (inHouse(E.h, P) || (E.ask && E.wins.some(w => w.broke)))) openShop(!!E.ask);
  const I = E.item;
  if (!I || I.got) return;
  I.t += dt;
  if (d2(P.x, P.y, I.x, I.y) > 26 ** 2 || P.hp <= 0) return;
  I.got = true;
  alarm(E);
  D().insulin = 'got';
  sfx.ammo();
  floatText(I.x, I.y - 30, 'Insulin', '#ffd08a', 16);
  showStreak('You have the medicine', 'The driver will live · now walk east to the road out', true);
  radio(RADIO.deed.insulinOk, 'Reyes', 2, { story: true });
  saveRun();
}

// ---- the fuel truck at the gas station ----
const fuelLeft = () => {
  const c = GS.deed && GS.deed.k === 'fuel' && tanker();
  return c && !c.dead && !c.burnt && !c.fire && (did().cans || 0) < DEED.cans ? c : null;
};
function tickCans(E, dt) {
  const P = GS.P,
    c = fuelLeft();
  E.on = false;
  if (!c || d2(P.x, P.y, c.x, c.y) > DEED.canNear ** 2 || !still(P)) return;
  E.on = true;
  E.t += dt;
  // (at the taps on the side of it he's on)
  const ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    u = clamp((P.x - c.x) * ca + (P.y - c.y) * sa, -40, 20),
    v = -(P.x - c.x) * sa + (P.y - c.y) * ca < 0 ? -20 : 20;
  workHand(c.x + u * ca - v * sa, c.y + u * sa + v * ca, 18);
  sfx.pour(c.x, c.y, 0.8);
  if (E.t < DEED.can) return;
  E.t = 0;
  const n = (D().cans = (did().cans || 0) + 1);
  sfx.ammo();
  makeNoise(P.x, P.y, 700); // (the clank of it)
  knot(DEED.canDead, 460, 720);
  floatText(P.x, P.y - 44, `Fuel can ${n} / ${DEED.cans}`, '#ffd08a', 16);
  // (what it's for, said at the first as well: a can filled was a can filled, and nobody knew why)
  if (n >= DEED.cans) showStreak('Two cans of fuel', 'The truck out of the quarry needs three · now you only have one to find there', true); // prettier-ignore
  else showStreak('A can of fuel', 'The truck out of the quarry needs three · that is one less to find there', true); // prettier-ignore
}

// ---- the knocking ----
const roomNo = i => `room ${i + 1}`;
function knockDawn(ask) {
  const K = did().knock;
  if (K && K.st !== 'asked') return;
  if (!anyoneLeft()) return;
  const P = GS.P,
    fit = houses
      .filter(h => h.y === 9 && h.w === 5 && h.h === 6)
      .sort((a, b) => a.x - b.x)
      .map((h, i) => ({ h, i, door: doorOf(h) }))
      .filter(
        q =>
          q.door &&
          !q.door.broken &&
          !inHouse(q.h, P) &&
          !winsOf(q.h).some(w => w.broke) &&
          !GS.enemies.some(e => !e.dead && inHouse(q.h, e))
      ),
    R =
      (K && fit.find(q => q.i === K.i)) || pick(fit.filter(q => d2(q.door.x, q.door.y, P.x, P.y) > 200 ** 2)) || fit[0];
  if (!R) return;
  const who = (K && K.who) || rollBud();
  D().knock = { st: 'asked', i: R.i, who };
  const o = houses.find(h => h.x === 40 && h.y === 9 && h.style === 'store'),
    // (in there from the start, by the door they're knocking beside)
    p = makeSurvivor(R.door.x, R.door.y - 30);
  budSetup(p, who);
  p.aim = p.aimA = p.bodyA = Math.PI / 2;
  R.door.locked = R.door.inside = true;
  R.door.key = 'master';
  R.door.hp = R.door.max = 1e9; // (what's left of it is kept here: tickKnock)
  GS.deed = {
    k: 'knock',
    h: R.h,
    i: R.i,
    door: R.door,
    wins: winsOf(R.h),
    who,
    p,
    hp: DEED.knock.hp,
    st: 'shut',
    t: 0,
    n: 0,
    nextT: 0.5,
    lure: { ...pullField(R.door.x, R.door.y + TILE), alarm: 1e9, flare: true, noise: true, t0: GS.time },
  };
  // the night clerk: in the office still, unless you're standing in it
  const [cx, cy] = o && !inHouse(o, P) ? inmost(o, doorOf(o) || { x: 0, y: 0 }) : freeSpot(300, 500, true),
    e = makeEnemy('skitter', cx, cy);
  e.emerge = 1;
  e.run = false;
  e.aw = 0;
  e.hp = e.maxHp *= 2.2;
  GS.deed.clerk = e;
  ask(
    RADIO.inMotel,
    () => GS.deed && GS.deed.k === 'knock' && GS.deed.st === 'shut',
    `Someone is alive in ${roomNo(R.i)}`,
    'The night clerk has the key · kill him, and get to the door before the dead break it'
  );
}
// where the dead that hear the knocking come from: out of sight, not far from that door
function toDoor(E, n) {
  let at = null;
  for (let k = 0; k < 60 && !at; k++) {
    const a = rand(0, Math.PI), // (from the front of the row: behind it is only the trees)
      r = rand(260, 520),
      x = E.door.x + Math.cos(a) * r,
      y = E.door.y + Math.sin(a) * r;
    if (x < 5 * TILE || y < 5 * TILE || x > WW - 5 * TILE || y > WH - 5 * TILE || blockPt(x, y) || !reachPt(x, y))
      continue;
    if (k < 45 && Math.abs(x - cam.x - viewW / 2) < viewW / 2 + 40 && Math.abs(y - cam.y - viewH / 2) < viewH / 2 + 40)
      continue;
    at = [x, y];
  }
  if (!at) at = freeSpot(380, 620, true);
  for (let i = 0; i < n; i++) {
    const e = makeEnemy(Math.random() < 0.85 ? 'skitter' : 'mini', at[0] + rand(-24, 24), at[1] + rand(-24, 24));
    e.emerge = 1;
    e.aw = 0;
    e.lure = E.lure;
    E.n++;
  }
}
function tickKnock(E, dt) {
  const P = GS.P,
    K = DEED.knock;
  if (E.key && !E.key.got) {
    E.key.t += dt;
    if (d2(P.x, P.y, E.key.x, E.key.y) < 30 ** 2 && P.hp > 0) {
      E.key.got = true;
      sfx.ammo();
      floatText(P.x, P.y - 44, `The master key · ${roomNo(E.i)}`, '#ffd08a', 16);
    }
  }
  if (!E.key && (E.clerk.dead || !GS.enemies.includes(E.clerk))) {
    const c = E.clerk,
      [x, y] = reachPt(c.x, c.y) && !blockPt(c.x, c.y) ? [c.x, c.y] : [P.x, P.y + 20];
    E.key = { x, y, t: 0, mdl: 'key' };
  }
  if (E.off) tickOff(E, dt);
  if (E.st !== 'shut') return;
  E.t += dt;
  if ((E.nextT -= dt) <= 0 && E.n < K.most) {
    toDoor(E, E.n ? K.more : K.first);
    E.nextT = K.gap;
  }
  // three, and three, on the wall by the door
  const beat = E.t % 3.4,
    n = beat < 0.75 ? Math.floor(beat / 0.25) : beat > 1.3 && beat < 2.05 ? 3 + Math.floor((beat - 1.3) / 0.25) : -1;
  if (n >= 0 && n !== E.beat) {
    sfx.thump(E.door.x, E.door.y);
    if (n === 0 && d2(P.x, P.y, E.door.x, E.door.y) < 420 ** 2)
      floatText(E.door.x, E.door.y - 40, 'Knock, knock, knock', '#bff4ff', 13);
  }
  E.beat = n;
  let at = 0;
  for (const e of GS.enemies)
    if (!e.dead && e.lure === E.lure && d2(e.x, e.y, E.door.x, E.door.y + 20) < K.reach ** 2) at++;
  if (at) {
    E.hp -= at * K.each * dt;
    if ((E.thT = (E.thT || 0) - dt) <= 0) {
      E.thT = rand(0.25, 0.7);
      E.door.hitT = 0.3;
      E.door.knT = GS.time;
      sfx.dig(E.door.x, E.door.y);
    }
  }
  if (E.key && E.key.got && P.hp > 0 && d2(P.x, P.y, E.door.x, E.door.y) < 58 ** 2) return void openRoom(E);
  if (E.hp <= 0 || E.wins.some(w => w.broke)) {
    E.st = 'broken';
    E.lure.alarm = 0;
    E.door.locked = false;
    E.door.broken = true;
    doorDown(E.door);
    for (const w of E.wins) if (!w.broke) breakWindow(w.i, false);
    lostIt(E.p);
    showStreak(`${E.who.nm} is dead`, 'The dead got in first', true);
    radio(RADIO.inMotelLost, 'Reyes', 2, { story: true });
    saveRun();
  }
}
function openRoom(E) {
  E.st = 'open';
  E.lure.alarm = 0;
  E.door.locked = false;
  E.door.hp = E.door.max = 45;
  const full = GS.buddies.length >= 3;
  D().knock = { st: full ? 'convoy' : 'with', i: E.i, who: E.who };
  S.maxHp += 15;
  GS.P.hp = Math.min(S.maxHp, GS.P.hp + 40);
  if (full) {
    GS.runSeeds += 15;
    showStreak(`${E.who.nm} is safe`, 'Your team is full, so they go to the convoy · +15 max health', true);
    E.off = [E.p]; // (out by the door and away to the convoy, and on the trucks once they've gone: tickOff)
  } else {
    const was = E.p;
    E.p = null;
    GS.RUN.nextBud = E.who;
    UP.find(u => u.id === 'buddy').apply();
    const b = GS.buddies[GS.buddies.length - 1];
    Object.assign(b, { x: was.x, y: was.y, look: was.look, tint: was.tint, aim: was.aim }); // (the one who was in there)
    b.bodyA = b.aimA = was.bodyA;
    floatText(E.door.x, E.door.y - 46, `${b.nm}, ${TRAITS[b.tr].name.toLowerCase()} · +15 max health`, '#8ef0b8', 15);
    radio(RADIO.inMotelDone, 'Reyes', 2, { story: true });
  }
  saveRun();
}
// your team's full: they come out past you and walk off to the convoy on their own feet, and the radio has them then
function tickOff(E, dt) {
  if (!E.offFlow) {
    if (blockPt(E.door.x, E.door.y)) return; // (the door's not open yet)
    crewLeaves(Object.assign(E, { civ: [E.p], bars: [{ door: true, x: E.door.x, y: E.door.y, nx: 0, ny: 1 }], cx: E.door.x, cy: E.door.y })); // prettier-ignore
  }
  tickLeaving(
    E,
    dt,
    (x, y) => Math.abs(x - cam.x - viewW / 2) < viewW / 2 + 30 && Math.abs(y - cam.y - viewH / 2) < viewH / 2 + 50
  );
  if (E.off.length) return;
  E.off = E.p = null;
  radio(RADIO.okFull.rescue, 'Reyes', 2, { story: true });
}
// whoever is in the room, or on their way from it (draw-props.js, doors.js)
export const knocker = () => (GS.deed && GS.deed.k === 'knock' && GS.deed.p) || null;
// nobody came for them: they'll get up again. (in: the one in there, who lies where the dead got to them)
function lostIt(inn) {
  const K = did().knock,
    s = inn || makeSurvivor(0, 0);
  if (!inn) budSetup(s, K.who);
  else {
    Object.assign(s, { gone: true, hp: 0, strideAmp: 0, fellT: GS.time, fellW: GS.wave });
    GS.fallen = [...(GS.fallen || []), s].slice(-6);
    GS.deed.p = null;
  }
  D().knock = { ...K, st: 'lost' };
  (GS.RUN.lost = GS.RUN.lost || []).push(K.who.nm);
  markFallen(s, !inn);
}

// ---- the quarry's charges, and the bridge ----
function takeCharged() {
  const n = Math.max(0, FACE.shots - (GS.RUN.shots || 0));
  D().charges = n;
  if (!n) return;
  takeCharges();
  addTraps('rig', n);
  GS.later.push({
    t: 9,
    fn: () =>
      GS.state === 'play' &&
      showStreak(`${n} quarry charge${n > 1 ? 's' : ''}`, `You did not use ${n > 1 ? 'them' : 'it'} here · put ${n > 1 ? 'them' : 'it'} on parked cars, as car rigs`, true), // prettier-ignore
  });
}
// the dawn you leave Mill River: whether the box on the tender's house still has the question to answer (drawbridge.js)
export const askBridge = () => on() && LAYOUT === 'bridge' && leaving() && did().bridge === 'asked' && !!GS.span;
export function bridgeUp() {
  D().bridge = 'up';
  showStreak('The bridge will go up behind you', 'Cross it, and walk east · nothing can follow you', true);
  saveRun();
}
export const overBridge = () => GS.P.x > SPAN.x1 * TILE + 60 && !GS.buddies.some(b => !(b.down > 0) && b.x < SPAN.cx && d2(b.x, b.y, GS.P.x, GS.P.y) < 500 ** 2); // prettier-ignore

export function tickDeeds(dt) {
  const E = GS.deed;
  if (gift && gift.open) {
    D().gift = 1;
    gift = null;
  }
  if (!E || !GS.P || GS.state !== 'play') return;
  if (E.k === 'shop') tickShop(E, dt);
  else if (E.k === 'fuel') tickCans(E, dt);
  else if (E.k === 'knock') tickKnock(E, dt);
}
// what the aim settles on (player-weapons.js)
export function deedAims(look) {
  const E = GS.deed;
  if (E && E.k === 'shop' && E.ask && E.st === 'shut') look(E.door.x, E.h.y * TILE + E.h.h * TILE, 34, 50);
}
// lying there to be picked up (draw-props.js)
export function deedPicks() {
  const E = GS.deed;
  if (!E) return [];
  const k = E.k === 'shop' ? E.item : E.key;
  // (in the shop: seen once you're in there, or its door is down)
  return k && !k.got && (E.k !== 'shop' || inHouse(E.h, GS.P)) ? [k] : [];
}
// what to say over them, and where (ui/markers.js)
export function deedMarks() {
  const E = GS.deed,
    P = GS.P,
    m = [];
  if (!E || !P) return m;
  if (E.k === 'shop' && E.ask && E.item && !E.item.got) {
    if (E.st === 'shut')
      m.push({ x: E.door.x, y: E.door.y + 48, col: '#ffd08a', low: true, label: 'PHARMACY', on: 'SHOOT THE CHAIN', bar: 'SHOOT THE CHAIN', f: 1 - E.hp / DEED.lock }); // prettier-ignore
    else m.push({ x: E.item.x, y: E.item.y, col: '#ffd08a', label: 'INSULIN', low: true });
  }
  if (E.k === 'fuel') {
    const c = fuelLeft();
    if (c && !(GS.boss && !GS.boss.dead)) {
      const near = d2(P.x, P.y, c.x, c.y) < 330 ** 2;
      if (near || GS.nightDone)
        m.push({
          x: c.x,
          y: c.y - 10,
          col: '#ffd08a',
          low: near,
          label: E.on ? `FUEL FOR THE QUARRY TRUCK · CAN ${(did().cans || 0) + 1} / ${DEED.cans}` : near ? 'STAND STILL · FUEL FOR THE QUARRY TRUCK' : 'FUEL TRUCK',
          f: E.t / DEED.can,
        }); // prettier-ignore
    }
  }
  if (E.k === 'knock' && E.st === 'shut') {
    if (!E.key) m.push({ x: E.clerk.x, y: E.clerk.y, col: '#ffd08a', label: 'NIGHT CLERK · HAS THE KEY' });
    else if (!E.key.got) m.push({ x: E.key.x, y: E.key.y, col: '#ffd08a', label: 'MASTER KEY', low: true });
    const key = E.key && E.key.got,
      weak = E.hp < DEED.knock.hp * 0.4;
    m.push({
      x: E.door.x,
      y: E.door.y + 30,
      col: weak ? '#ff7a5a' : '#bff4ff',
      label: weak ? 'THE DOOR IS BREAKING' : 'KNOCKING',
      bar: key ? 'WALK TO THE DOOR' : weak ? 'THE DOOR IS BREAKING · GET THE KEY' : 'YOU NEED THE KEY',
      f: clamp(E.hp / DEED.knock.hp, 0.01, 1),
    });
  }
  return m;
}
// the road so far, told back: [where, what you did and what came of it] (ui/screens.js, ui/summary.js)
export function roadSoFar() {
  if (!on()) return [];
  const d = did(),
    R = GS.RUN,
    out = [],
    past = w => GS.wave >= w,
    // (two things at one place: one line)
    add = (at, t) => {
      const q = out.find(o => o[0] === at);
      if (q) q[1] += ' ' + t;
      else out.push([at, t]);
    };
  if (d.insulin === 'got')
    add('Main Street', past(9) ? 'You got the insulin. The driver lived, and put steel on your truck.' : 'You got the insulin. The convoy’s driver will live.'); // prettier-ignore
  else if (d.insulin === 'left') add('Main Street', 'You left without the insulin. The convoy’s driver died.');
  if (d.cans) add('Route 9 gas station', `You filled ${d.cans === 1 ? 'a can' : 'two cans'} of fuel for the truck at the quarry.`); // prettier-ignore
  if (R.haleOk) add('Route 9 gas station', 'You kept Dr. Hale alive.');
  else if ((R.jobN || [])[0] && past(R.jobN[0] + 1)) add('Route 9 gas station', 'You lost Dr. Hale.');
  if (d.knock && d.knock.st !== 'asked')
    add('The Starlite Motel', d.knock.st === 'lost' ? `Nobody opened ${roomNo(d.knock.i)} in time. ${d.knock.who.nm} died in there.` : `You got ${d.knock.who.nm} out of ${roomNo(d.knock.i)}.`); // prettier-ignore
  if (d.charges) add('The quarry', `You took ${d.charges === 1 ? 'the last charge' : d.charges + ' charges'} with you.`); // prettier-ignore
  if (R.relayOk) add('Mill River bridge', 'You gave the pilot a signal to find you by.');
  if (d.bridge === 'up') add('Mill River bridge', 'You raised the bridge behind you. The convoy lost its trucks.');
  else if (d.bridge === 'down') add('Mill River bridge', past(13) ? 'You left the bridge down. The convoy got across.' : 'You left the bridge down for the convoy.'); // prettier-ignore
  return out;
}

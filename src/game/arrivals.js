/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Coming to a new place, as a scene: only where there is something there the story has been on its way to, and only the
// first time. It comes up out of the black between two places, which is there anyway, plays in one shot, and leaves you
// standing where there's something to do, past the walk in; and it can be skipped (skip.js).
//  - the quarry: the convoy. Eight nights of Reyes on the radio, and here they are, down in the pit round a fire with
//    their trucks drawn up about it. You come to the edge above them and she lifts an arm to you. Then they're into the
//    trucks and the lamps go out, one truck after the other: that's how they sit out a night, and why nobody is to be
//    seen down there when you go and look
//  - County Hospital: him. You were told last night who the first patient was, and that he's still in there. From the
//    stretcher he got off, along his bare feet and the wheel of his drip to the doors and in: he's standing in the lobby
//    with his back to you. The lamp fails, and he has turned round; it fails again, and there's nobody there. What he
//    does about you is for tonight (boss-flow.js ENTRANCE.pz)
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { angDiff, clamp, damp, lerp } from '../core/util.js';
import { opt } from '../core/settings.js';
import { TILE, cars, fires, houses } from '../world/map.js';
import { solidPt } from '../world/nav.js';
import { viewH, viewW, zoomK } from '../render/sprites.js';
import { makeSurvivor } from '../actors/backups.js';
import { makeEnemy } from '../actors/enemies.js';
import { ARRIVE, radio } from '../audio/radio.js';
import { sfx } from '../audio/sfx.js';
import { CINE, cinePlay } from './cine.js';
import { fromBlack } from './story-scenes.js';
import { atTask } from './hands.js';
import { CAB, cabTick, getIn, journeyOn } from './journey.js';
import { cam } from './state.js';
import { clearPass } from './passage.js';

GS.folk = []; // (who else is in the scene: render/draw-props.js)
const ease = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const ARRIVAL = { quarry: convoyScene, hospital: danielScene };
// the scene for coming to this place, if it has one you haven't seen: over, or skipped, then() is the rest of arriving
export function arrivalScene(id, stop, then) {
  const seen = GS.meta.bossSeen || {}; // (cine.js keeps it)
  return !!ARRIVAL[id] && !seen['at-' + id] && journeyOn() && !!ARRIVAL[id](then, ARRIVE[stop]);
}

// ---- on their feet, where the scene wants them ----
const face = (o, a, dt, k = 7) => {
  const at = o === GS.P ? o.aimA : (o.aim ?? o.bodyA);
  o.aimA = at + angDiff(at, a) * damp(k, dt);
  if (o !== GS.P) o.aim = o.aimA;
  o.bodyA += angDiff(o.bodyA, o.aimA) * damp(9, dt);
};
// along way, a list of points, at v; they look where they're going. True once they're there
function walkOn(o, way, v, dt) {
  const q = way[0];
  if (!q) return (o.vx = o.vy = 0), true;
  const dx = q[0] - o.x,
    dy = q[1] - o.y,
    d = Math.hypot(dx, dy),
    last = way.length < 2,
    want = last ? Math.min(v, d * 5 + 6) : v; // (slowing to a stand)
  if (d < (last ? 1.2 : 7)) {
    way.shift();
    return walkOn(o, way, v, dt);
  }
  const k = damp(7, dt);
  o.pace = lerp(o.pace || 0, want, k);
  const st = Math.min(d, o.pace * dt);
  o.x += (dx / d) * st;
  o.y += (dy / d) * st;
  o.vx = (dx / d) * o.pace;
  o.vy = (dy / d) * o.pace;
  o.moveA = Math.atan2(dy, dx);
  face(o, o.moveA, dt);
  return false;
}
// the picture on x, y from its first frame, out of the black
function openOn(x, y) {
  zoomK(CINE.zoom);
  cam.lx = x - GS.P.x;
  cam.ly = y - GS.P.y;
  cam.x = x - viewW / 2;
  cam.y = y - viewH / 2;
  cam.vx = cam.vy = 0;
  $('hint').classList.remove('show');
  fromBlack();
}
// a clear way for you to (x, y), from about `from` off: where it starts; and the nearest free ground to there first
function wayIn(x, y, from, angles) {
  const ok = (x, y) => [-9, 9].every(u => [-9, 9].every(v => !solidPt(x + u, y + v)));
  for (const du of [0, -40, 40, -80, 80, -120, 120])
    if (ok(x + du, y))
      for (const a of angles) {
        const c = Math.cos(a),
          s = Math.sin(a);
        let d = 0;
        while (d < from && ok(x + du + c * (d + 10), y + s * (d + 10))) d += 10;
        if (d > from * 0.6) return [[x + du, y], [x + du + c * d, y + s * d]]; // prettier-ignore
      }
  return [
    [x, y],
    [x, y],
  ];
}

// you and your people, coming up to where you'll be standing: [set down where you start, each frame of it, and there]
function comeUp(x, y, from, angles, side = [-34, 36, -66], back = [20, 26, 34]) {
  const P = GS.P,
    [end, start] = wayIn(x, y, from, angles),
    yours = [end.slice()],
    at = (i, n) => [n[0] + side[i % 3], n[1] - back[i % 3]];
  clearPass();
  Object.assign(P, { x: start[0], y: start[1], vx: 0, vy: 0, walks: true, pace: 0 });
  P.aimA = P.bodyA = P.moveA = Math.atan2(end[1] - start[1], end[0] - start[0]);
  GS.buddies.forEach((b, i) => {
    [b.x, b.y] = at(i, start);
    b.way = [at(i, end)];
    b.pace = 0;
    b.slot = null;
  });
  return {
    end,
    // look: what each of you faces once there
    tick(dt, look) {
      if (walkOn(P, yours, 96, dt)) face(P, Math.atan2(look[1] - P.y, look[0] - P.x), dt, 5);
      GS.buddies.forEach((b, i) => {
        if (walkOn(b, b.way, 90, dt)) face(b, Math.atan2(look[1] - b.y, look[0] - b.x + [-30, 20, 0][i % 3]), dt, 4);
      });
    },
    done() {
      Object.assign(P, { walks: false, vx: 0, vy: 0, x: end[0], y: end[1], task: null });
      GS.buddies.forEach((b, i) => {
        if (b.way.length) [b.x, b.y] = at(i, end);
        b.way = null;
        b.vx = b.vy = 0;
      });
    },
  };
}

// ---- the quarry ----
// who's on the trucks, in what they had on when they left: nobody you've met. The first is Corporal Reyes, in what's left
// of her uniform
const REYES = { fem: true, sk: [0.6, 0.43, 0.32], sh: [0.3, 0.33, 0.21], pa: [0.29, 0.31, 0.2], ha: [0.23, 0.25, 0.16], sl: 2, pat: 5, hat: 7 + 16 * 7, kits: ['cap'] }, // prettier-ignore
  CONVOY = [
    { civ: true, sk: [0.8, 0.62, 0.52], sh: [0.34, 0.3, 0.27], pa: [0.22, 0.21, 0.2], ha: [0.6, 0.59, 0.57], sl: 2, pat: 0, kits: [] }, // prettier-ignore
    { civ: true, fem: true, sk: [0.45, 0.31, 0.22], sh: [0.5, 0.27, 0.2], pa: [0.2, 0.22, 0.28], ha: [0.08, 0.06, 0.05], sl: 2, pat: 0, kits: ['bun'] }, // prettier-ignore
    { civ: true, sk: [0.76, 0.56, 0.44], sh: [0.22, 0.29, 0.38], pa: [0.3, 0.27, 0.22], ha: [0.26, 0.2, 0.16], sl: 2, pat: 1, hat: 7 + 16, kits: ['beanie'] }, // prettier-ignore
    { civ: true, fem: true, sk: [0.84, 0.68, 0.57], sh: [0.42, 0.43, 0.34], pa: [0.26, 0.24, 0.3], ha: [0.42, 0.27, 0.15], sl: 2, pat: 0, kits: ['long'] }, // prettier-ignore
    { civ: true, sk: [0.5, 0.35, 0.26], sh: [0.4, 0.36, 0.22], pa: [0.16, 0.18, 0.22], ha: [0.1, 0.09, 0.09], sl: 1.7, pat: 0, kits: [] }, // prettier-ignore
  ];
// seconds: you come to the edge; the line; she lifts her arm, and you yours; into the trucks; she goes too; each truck's
// lamps out; and yours again
const PIT_T = { you: 1.5, say: 0.9, arm: [1.5, 4.7], back: [3.5, 5.4], in: 4.9, she: 6.3, dark: [8, 8.5], end: 9.8 };
function convoyScene(then, [, line]) {
  const P = GS.P,
    f = fires.find(q => q.tx === 20 && q.ty === 39),
    T = cars.filter(c => c.convoy);
  if (!f || T.length < 3) return false;
  const [A, B] = T,
    door = (c, sd, out = CAB.out + 6) => {
      const ca = Math.cos(c.a),
        sa = Math.sin(c.a);
      return [c.x + CAB.u * ca - sd * out * sa, c.y + CAB.u * sa + sd * out * ca];
    },
    nose = (c, sd) => {
      const ca = Math.cos(c.a),
        sa = Math.sin(c.a);
      return [c.x + 82 * ca - sd * 22 * sa, c.y + 82 * sa + sd * 22 * ca];
    },
    // [round the fire: where, how far off it; the truck, its side; a word late]
    spots = [
      [-2.5, 31, A, -1, 0.1],
      [-1.75, 29, B, 1, 0.5],
      [-0.85, 31, B, 1, 0],
      [3.0, 27, A, -1, 0.45],
      [0.25, 30, B, -1, 0.2],
    ],
    dress = (x, y, a, wear) => {
      const s = makeSurvivor(x, y);
      Object.assign(s, { wear, id: GS.nid++, aim: a, aimA: a, bodyA: a, moveA: a, _slg: 1, unarmed: !!wear.civ });
      GS.folk.push(s);
      return s;
    },
    R = dress(f.x - 72, f.y + 26, -0.3, REYES),
    civ = spots.map(([a, d, c, sd, late], i) => {
      const s = dress(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, a + Math.PI, CONVOY[i]);
      s.kneel = i === 3 ? 1 : 0;
      return Object.assign(s, { seat: [c, sd], late, way: [door(c, sd)] });
    });
  civ[4].way.unshift(nose(B, -1)); // (round the front of it, to its far door)
  for (const i of [0, 3]) civ[i].way.unshift([R.x + 2, R.y - 46]); // (round her, not through her)
  Object.assign(R, { seat: [A, 1], late: PIT_T.she - PIT_T.in, way: [nose(A, 1), door(A, 1)] });
  const all = [R, ...civ],
    come = comeUp(f.x - 46, 35.35 * TILE, 170, [-2.3, -2, -1.6, -2.6, -1.2, 3], undefined, [8, 11, 20]),
    end = come.end;
  GS.barrels = GS.barrels.filter(b => Math.hypot(b.x - f.x, b.y - f.y) > 130); // (nobody lights a fire by one)
  for (const c of T) c.door = [0, 0];
  A.lights = B.lights = 1;
  let was = 0;
  // a body's own frame: so far ahead of them, to their right, and up
  const on = (o, a, b, z) => {
      const c = Math.cos(o.bodyA),
        s = Math.sin(o.bodyA);
      return [o.x + c * a - s * b, o.y + s * a + c * b, z];
    },
    // an arm up over the head, and across and back
    wave = (o, k, t, more) => {
      const s = Math.sin(t * 5.6);
      atTask(o, {
        R: on(o, lerp(5, 1, k), lerp(9, 11 + 4 * s, k), lerp(17, 44 - 0.8 * Math.abs(s), k)),
        onR: { k: 'open', b: [0, 0, 1], a: [Math.cos(o.bodyA), Math.sin(o.bodyA), 0], wa: 0.3 },
        kr: Math.min(1, k * 1.6),
        kl: 0,
        side: -0.05 * k,
        ...more,
      });
    },
    folk = (t, dt) => {
      for (const [i, s] of civ.entries()) {
        s._slT = GS.time; // (nothing in their hands)
        if (s.getIn || s.in) continue;
        const go = t > PIT_T.in + s.late;
        if (s.kneel) s.kneel = clamp(s.kneel - (go || t > PIT_T.in - 0.5 ? dt * 2.4 : 0), 0, 1);
        if (go) {
          const [c, sd] = s.seat,
            q = (c.getting || []).some(o => o.getIn.sd === sd);
          // (one in the door: the next waits a step off)
          if (q && s.way.length < 2 && Math.hypot(s.x - s.way[0][0], s.y - s.way[0][1]) < 24)
            face(s, Math.atan2(c.y - s.y, c.x - s.x), dt); // prettier-ignore
          else if (walkOn(s, s.way, 92, dt)) getIn(c, s, sd);
          continue;
        }
        // their hands out to it; and, as she calls up to you, a look up to the edge
        const up = ease(2 + i * 0.22, 2.6 + i * 0.22, t) * (i === 3 ? 0 : 1),
          to = Math.atan2(f.y - s.y, f.x - s.x),
          rim = Math.atan2(P.y - s.y, P.x - s.x);
        face(s, to + angDiff(to, rim) * up * 0.6, dt, 4);
        const k = s.kneel > 0.5,
          w = 0.6 * Math.sin(t * 1.7 + i * 2),
          ba = Math.cos(to),
          bb = Math.sin(to),
          h = (k ? 15 : 22) + 0.5 * Math.sin(t * 1.3 + i),
          p = v => [s.x + ba * (13 + w) - bb * v, s.y + bb * (13 + w) + ba * v, h];
        atTask(s, {
          R: p(4),
          L: p(-4),
          onR: { k: 'open', b: [ba, bb, 0], a: [0, 0, -1], wa: 0.3 },
          onL: { k: 'open', b: [ba, bb, 0], a: [0, 0, -1], wa: 0.3 },
          kr: 1 - up,
          kl: 1 - up * 0.3,
          lean: 0.12 * (1 - up),
          nod: 0.25 - 0.5 * up,
          look: angDiff(s.bodyA, rim) * up * 0.6,
        });
      }
      // she has the handset up; round to the edge, and an arm to you; then to them: in, all of you
      if (!R.getIn && !R.in) {
        R._slT = GS.time;
        if (t > PIT_T.she) {
          if (walkOn(R, R.way, 92, dt)) getIn(A, R, 1);
        } else {
          const rim = Math.atan2(P.y - R.y, P.x - R.x),
            them = Math.atan2(f.y - R.y, f.x - R.x),
            k = ease(PIT_T.arm[0], PIT_T.arm[0] + 0.5, t) * (1 - ease(PIT_T.arm[1] - 0.5, PIT_T.arm[1], t)),
            call = ease(PIT_T.in - 0.1, PIT_T.in + 0.3, t) * (1 - ease(PIT_T.she - 0.4, PIT_T.she, t));
          face(R, t < 0.9 ? them : t < PIT_T.in - 0.2 ? rim : them + 0.3, dt, 5);
          const c = Math.cos(R.bodyA),
            s = Math.sin(R.bodyA),
            sw = Math.sin((t - PIT_T.in) * 6.5);
          wave(R, k, t, {
            kr: Math.max(Math.min(1, k * 1.6), call),
            ...(call > 0 ? { R: on(R, lerp(6, 15, call) + 3 * sw * call, 8 - 7 * sw * call, 25 + 3 * sw * call) } : {}),
            L: on(R, 5.6, -3.4, 30.2),
            onL: { k: 'bar', b: [0, 0, 1], a: [-s, c, 0], wa: 0.3 },
            kl: 1 - ease(PIT_T.she - 0.5, PIT_T.she, t),
            nod: -0.22 * k + 0.08,
          });
        }
      }
      for (const c of T) cabTick(c, dt);
      for (const o of all) if (o.seat && o.getIn === null) o.in = true; // (sat down in it)
      GS.folk = all.filter(o => !o.in);
    },
    you = (t, dt) => {
      if (t < PIT_T.you) return;
      come.tick(dt, R.in ? [f.x, f.y] : [f.x - 50, R.y]);
      const k = ease(PIT_T.back[0], PIT_T.back[0] + 0.5, t) * (1 - ease(PIT_T.back[1] - 0.5, PIT_T.back[1], t));
      if (t > PIT_T.back[0] - 0.7 && t < PIT_T.back[1]) P._slT = GS.time; // (the gun on your back for it)
      if (k > 0) wave(P, k, t + 0.4, { nod: 0.2 });
    },
    x0 = f.x - 20,
    y0 = f.y + 14;
  cinePlay({
    x: x0,
    y: y0,
    whole: true,
    zoom: 2,
    key: 'at-quarry',
    name: 'The quarry',
    sub: 'The convoy, and everyone on it',
    reveal: PIT_T.end - 1.5, // (once they're gone from sight)
    end: PIT_T.end,
    steps: [
      [PIT_T.say, () => radio(line, 'Reyes', 2, { cine: true, story: true })],
      [PIT_T.dark[0], () => (B.lights = 0)],
      [PIT_T.dark[1], () => (A.lights = 0)],
    ],
    onTick: t => {
      const dt = Math.max(0, t - was);
      was = t;
      folk(t, dt);
      you(t, dt);
      const out = ease(1.1, 3.9, t),
        home = ease(PIT_T.end - 1.9, PIT_T.end, t);
      CINE.zoom = lerp(lerp(2, 0.76, out), 1, home);
      cam.cine.x = lerp(lerp(x0, f.x - 8, out), end[0], home);
      cam.cine.y = lerp(lerp(y0, f.y - 42, out), end[1], home);
      GS.ear = cam.cine;
    },
    onEnd: () => {
      GS.folk = [];
      GS.ear = null;
      A.lights = B.lights = 0;
      for (const c of T) {
        c.door = null;
        c.getting = c.inCab = null;
      }
      come.done();
      then();
    },
  });
  openOn(x0, y0);
  return true;
}

// ---- County Hospital ----
// seconds: into the lobby; the lamp fails, and he's turned; fails again, and he's gone; out to you; what Hawk has to say
const WARD_T = { in: 3.5, dark: [4.9, 6.6], lit: [5.6, 7.15], out: 7.5, say: 7.7, end: 9.5 };
// how bright it is, so long after it catches again: it takes, drops back once, and burns (one even rise with Reduce
// flashes on)
const struck = u =>
  u < 0 ? 1 : opt.flash ? ease(0, 0.4, u) : u < 0.05 ? 0.6 : u < 0.14 ? 0.25 : lerp(0.25, 1, ease(0.14, 0.26, u));
function danielScene(then, [who, line]) {
  const hall = houses.find(o => o.style === 'store' && o.x === 24 && o.y === 12);
  if (!hall) return false;
  const at = (x, y) => [x * TILE, y * TILE],
    him = at(29.35, 16.9),
    // the way the picture goes: the stretcher, his feet, in at the doors, to him
    via = [at(26.9, 26.6), at(28.5, 26.3), at(29.15, 23.4), at(29.35, 16.65)],
    come = comeUp(28.5 * TILE, 28.75 * TILE, 170, [2.6, 2.3, 0.6, 2.9, 0.3, 1.6], [-32, 34, -60], [-22, -28, -34]),
    e = makeEnemy('queen', ...him);
  // (him as he'll be tonight, and nothing of a boss about it yet: no name over the screen, no music)
  Object.assign(e, { btype: 'pz', giant: true, legs: null, sc: 1.12, emerge: 1, rev: 1, a: -Math.PI / 2, face: -Math.PI / 2 }); // prettier-ignore
  GS.boss = null;
  $('bossBox').hidden = true;
  const gone = () => {
    const i = GS.enemies.indexOf(e);
    if (i >= 0) GS.enemies.splice(i, 1);
  };
  let was = 0,
    beep = 1.3;
  cinePlay({
    x: via[0][0],
    y: via[0][1],
    whole: true,
    zoom: 2.3,
    key: 'at-hospital',
    name: 'County Hospital',
    sub: 'Where it began',
    reveal: WARD_T.out + 0.8, // (the picture back outside, past the sign on its front)
    end: WARD_T.end,
    steps: [
      [1.9, () => (GS.seeIn = hall)],
      [4.1, () => sfx.breath(...him, true)],
      [WARD_T.dark[0], () => sfx.lampPop(him[0], him[1] - 120)],
      [WARD_T.dark[0] + 0.06, () => (e.a = e.face = Math.PI / 2)],
      [WARD_T.dark[1], () => sfx.lampPop(him[0], him[1] - 120)],
      [WARD_T.dark[1], gone],
      [WARD_T.say, () => radio(line, who, 2, { cine: true, story: true })],
    ],
    onTick: t => {
      const dt = Math.max(0, t - was);
      was = t;
      // his heart, still on its monitor
      if (t > beep && t < WARD_T.dark[1]) {
        beep = t + (t > WARD_T.lit[0] - 0.1 ? 0.42 : 0.95);
        sfx.monitor(...him);
      }
      const off = t >= WARD_T.dark[0] && t < WARD_T.lit[0] ? 0 : t >= WARD_T.dark[1] && t < WARD_T.lit[1] ? 1 : -1;
      GS.wardK = off >= 0 ? -0.06 * off : struck(t - WARD_T.lit[t >= WARD_T.lit[1] ? 1 : 0]);
      if (t > WARD_T.out - 0.5) come.tick(dt, [hall.x * TILE + 210, him[1]]);
      const k = ease(0.7, WARD_T.in, t) * 3,
        i = Math.min(2, Math.floor(k)),
        home = ease(WARD_T.out, WARD_T.end, t),
        v = [0, 1].map(j => lerp(lerp(via[i][j], via[i + 1][j], k - i), come.end[j], home));
      CINE.zoom = lerp(lerp(2.3, 2.1, ease(0.7, WARD_T.in, t)), 1, home);
      cam.cine.x = v[0];
      cam.cine.y = v[1];
      GS.ear = cam.cine;
    },
    onEnd: () => {
      gone();
      GS.seeIn = 0;
      GS.ear = null;
      GS.wardK = 1;
      come.done();
      then();
    },
  });
  openOn(...via[0]);
  return true;
}

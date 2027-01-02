/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Into the helicopter, and away. Down on its wheels, your people go in by its side door one at a time: up on the step, in
// under the roof, down on a knee inside. Then the last scene: you go in last, one of them gives you a hand up, it lifts off
// as the dead get to it, and it goes off east, where the sun is coming up for the first time. They're left standing
// in the light. A quarter of a minute or so, as long as the radio has something to say; it can be skipped (skip.js)
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, lerp, rand } from '../core/util.js';
import { WH, WW, lamps } from '../world/map.js';
import { buildFlow, rebuildHash } from '../world/nav.js';
import { MUS, noise } from '../audio/audio.js';
import { radio, storyEnd } from '../audio/radio.js';
import { part, shake } from '../render/effects.js';
import { heliAt } from '../render/heli.js';
import { viewH, viewW } from '../render/sprites.js';
import { updateEnemy } from '../actors/enemy-ai.js';
import { releaseGrab } from './combat.js';
import { CINE, cinePlay } from './cine.js';
import { atTask } from './hands.js';
import { cam } from './state.js';
import { heliVolume } from './evac.js';

const ease = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
// the way in, in its own measure (u toward the nose from the mast, v out of its right-hand side, toward you, w up): the
// foot of the door, the step under it, its floor; and the places inside, the last of them the one by the door with a hand
// free. You have the doorway
const DOOR = { u: 5, v: 44, step: 31, sill: 17, up: 9.2, floor: 14.8, t: 1.5 },
  SEATS = [
    [-13, 20, 1.35],
    [20, 9, 1.75],
    [-15, 0, 1.5],
    [10, -9, 1.6],
  ],
  YOURS = [7, 22, 1.5];
export const doorAt = e => heliAt(e, DOOR.u, DOOR.v, 0);
// put where he is in it: u, v, how high over its wheels, which way he faces from its heading
function put(e, o, u, v, w, face, dt) {
  const [x, y, z] = heliAt(e, u, v, w);
  o.x = x;
  o.y = y;
  o._lift = Math.max(0, z);
  const a = (e.ha || 0) + face;
  o.bodyA += angDiff(o.bodyA, a) * (dt ? 1 - Math.exp(-9 * dt) : 1);
  o.aim = o.aimA = o.moveA = o.bodyA;
  o.vx = o.vy = 0;
}
// k of the way in (0 at the foot of the door, 1 in his place): a foot on the step, the other on its floor, ducking in
// under the roof, across to his place and down on a knee (past 1, he comes up out of the stoop he went in with)
function wayIn(e, o, q, [su, sv, sa], dt) {
  const k = Math.min(1, q),
    bent = ease(0.3, 0.5, q) * (1 - ease(1, 1.2, q)),
    go = ease(0.62, 1, k),
    v = lerp(lerp(DOOR.v, DOOR.step, ease(0, 0.3, k)), DOOR.sill, ease(0.34, 0.66, k));
  put(
    e,
    o,
    lerp(DOOR.u, su, go),
    lerp(v, sv, go),
    DOOR.up * ease(0.1, 0.32, k) + (DOOR.floor - DOOR.up) * ease(0.4, 0.62, k),
    lerp(-Math.PI / 2, sa > 0 && k > 0.62 ? sa : -Math.PI / 2, ease(0.62, 0.9, k)),
    dt
  );
  o.low = ease(0.8, 1, k);
  if (bent > 0) atTask(o, { kr: 0, kl: 0, lean: 0.75 * bent, dip: 0.34 * bent, nod: -0.25 * bent });
  return bent;
}
// one of your people goes in, if the door is free (actors/backups.js budBoard: at the foot of it); out of the fight
export function climbIn(e, s) {
  e.cab = e.cab || [];
  if (e.cab.some(o => o.cabT < DOOR.t * 0.72)) return false;
  const after = GS.buddies.filter(b => b !== s && !(b.down > 0)).length;
  s.seat = SEATS.slice(Math.min(after, SEATS.length - 1)).concat(SEATS).find(q => !e.cab.some(o => o.seat === q)); // prettier-ignore
  s.hid = !s.seat; // (more of them than there are places to be seen in: in under the roof)
  s.cabT = 0;
  s.task = s.slot = s.say = null;
  e.cab.push(s);
  return true;
}
export function cabIn(e, dt) {
  for (const o of e.cab || []) {
    const was = o.cabT;
    o.cabT = Math.min(DOOR.t * 1.5, was + dt);
    if (was < 0.2 && o.cabT >= 0.2) noise(0.05, 0.1, 240, 90, 'lowpass'); // a boot on the step
    if (was < 0.75 && o.cabT >= 0.75) noise(0.07, 0.12, 180, 70, 'lowpass');
    wayIn(e, o, o.cabT / DOOR.t, o.seat || SEATS[2], dt);
  }
}
export const gettingIn = e => (e.cab || []).some(o => o.cabT < DOOR.t);

// ---- the last scene ----
// seconds: you're at the foot of the door; in it; it lifts; the line; nose down and away; gone; and the least it lasts
const END = { foot: 0.75, in: 2.75, lift: 3.3, say: 4.2, go: 7.6, gone: 13.2, end: 16.4, dawn: [2.9, 11] };
export function endScene(e, done) {
  const P = GS.P,
    x0 = P.x,
    y0 = P.y,
    a0 = P.aimA,
    eye = [cam.x + viewW / 2, cam.y + viewH / 2],
    hand = (e.cab || []).find(o => o.seat === SEATS[0]),
    names = (GS.RUN.aboard || []).map(b => b.nm).filter(Boolean),
    X = e.hx,
    Y = e.hy,
    [line, who] = (([w, l]) => [l, w])(storyEnd());
  let was = 0,
    vel = 0,
    talk = false,
    dark = false,
    lampsOut = false;
  e.ride = { said: false };
  e.hold = 2.5;
  P.ride = 'heli';
  P.walks = true;
  P.reload = 0;
  P.hid = false;
  if (P.held) releaseGrab(0);
  GS.radioQ.length = 0;
  $('hint').classList.remove('show'); // (the radio waits for it)
  for (const b of GS.buddies) b.say = null;
  // the helicopter: up off the lawn, slow and then not, hung there a breath, then nose down and off over the trees
  const fly = (t, dt) => {
      const up = ease(END.lift, END.lift + 4.8, t),
        go = Math.max(0, t - END.go);
      e.z = 128 * up * (0.35 + 0.65 * up) + 5 * go * go;
      vel = Math.min(430, 27 * go * go);
      e.ha += angDiff(e.ha, -0.3 * ease(END.go - 1.6, END.go + 2.4, t)) * (1 - Math.exp(-2.4 * dt));
      const sway = up * (1 - ease(END.go, END.go + 1.5, t));
      e.hx += Math.cos(e.ha) * vel * dt + sway * Math.cos(t * 1.1) * 3 * dt;
      e.hy += Math.sin(e.ha) * vel * dt + sway * Math.sin(t * 1.5) * 4 * dt;
      // its light goes along under it, and out as the day comes
      e.slx += (e.hx + 60 - e.slx) * (1 - Math.exp(-4 * dt));
      e.sly += (e.hy + 40 - e.sly) * (1 - Math.exp(-4 * dt));
      if (e.z < 170 && Math.random() < dt * 46 * (1 - e.z / 190)) {
        const a = rand(0, TAU),
          r = rand(50, 150);
        part({ k: 2, x: e.hx + Math.cos(a) * r, y: e.hy + 12 + Math.sin(a) * r * 0.8, vx: Math.cos(a) * rand(130, 270), vy: Math.sin(a) * rand(110, 220), life: rand(0.8, 1.5), max: 1.5, size: rand(0.5, 1), grow: 1.6, drag: 1.5, rot: rand(0, TAU), vr: rand(-2, 2), c: [0.42, 0.41, 0.37], low: true }); // prettier-ignore
      }
    },
    // you: to the foot of the door, and up, a hand in one of theirs; then down in the doorway, looking back at it all
    you = (t, dt) => {
      P._slT = GS.time; // (the gun on your back: both hands for it)
      P._slg = Math.min(1, (P._slg || 0) + dt * 4);
      if (t < END.foot) {
        const k = ease(0, END.foot, t),
          [fx, fy] = doorAt(e);
        P.x = lerp(x0, fx, k);
        P.y = lerp(y0, fy, k);
        P.aimA = a0 + angDiff(a0, e.ha - Math.PI / 2) * k;
        P.bodyA = P.moveA = P.aimA;
        return;
      }
      const k = (t - END.foot) / (END.in - END.foot),
        bent = wayIn(e, P, k, YOURS, dt);
      const reach = ease(0.02, 0.16, k) * (1 - ease(0.56, 0.72, k));
      if (reach > 0) {
        const [hx, hy, hz] = heliAt(
            e,
            hand ? -3 : 24,
            lerp(31, 20, ease(0.25, 0.6, k)),
            lerp(36, 44, ease(0.3, 0.6, k))
          ),
          [rx, ry, rz] = heliAt(e, 25, lerp(31, 27, ease(0.25, 0.6, k)), 42), // (and the other on the door's frame)
          n = [0, -1, 0];
        atTask(P, {
          L: [hx, hy, hz - P._lift],
          R: [rx, ry, rz - P._lift],
          onL: { k: 'bar', b: [1, 0, 0.3], a: n, wa: 0.5 },
          onR: { k: 'bar', b: [0, 0, 1], a: n, wa: 0.5 },
          kl: hand ? reach : 0,
          kr: reach,
          lean: Math.max(0.25 * reach, 0.75 * bent),
          dip: 0.34 * bent,
          nod: -0.1,
        });
        if (hand)
          atTask(hand, {
            R: [hx, hy, hz - hand._lift + 1],
            onR: { k: 'bar', b: [1, 0, 0.3], a: [0, 1, 0], wa: 0.5 },
            kr: reach,
            kl: 0,
            lean: 0.45 * reach,
            turn: -0.25 * reach,
            look: -0.2,
            nod: 0.3,
          });
      }
    },
    // the dead: kept off it by the wash while it stands there; then in under it, reaching; and when it's gone, after it,
    // the way the sound went
    ghost = Object.create(P),
    dead = (t, dt) => {
      const [fx, fy] = doorAt(e),
        off = t > END.go + 1.4;
      ghost.x = off ? WW - 60 : X;
      ghost.y = off ? clamp(Y - 120, 80, WH - 80) : Y;
      const to = t < END.lift + 0.4 ? P : ghost,
        [gx, gy] = [ghost.x, ghost.y];
      buildFlow(clamp(ghost.x, 40, WW - 40), ghost.y);
      rebuildHash();
      for (const z of GS.enemies.slice()) {
        if (z.dead) continue;
        // (each at a place of its own under it, not all at the one; and after it, spread out as they came)
        const a = z.id * 2.4,
          r = off ? 260 : 26 + ((z.id * 37) % 70);
        ghost.x = gx + (off ? 0 : Math.cos(a) * r);
        ghost.y = gy + Math.sin(a) * r;
        updateEnemy(z, dt * (off ? 0.45 : 1), to);
        const dx = z.x - fx,
          dy = z.y - fy,
          d = Math.hypot(dx, dy) || 1,
          keep = (54 + 9 * Math.sin(t * 2.6 + z.id)) * (1 - ease(END.lift + 0.3, END.lift + 1.8, t)); // (blown back a step, and on again)
        if (d < keep) {
          const m = Math.min(keep - d, 150 * dt);
          z.x += (dx / d) * m;
          z.y += (dy / d) * m;
        }
      }
    };
  cinePlay({
    x: eye[0],
    y: eye[1],
    whole: true,
    zoom: 1,
    key: 'ending',
    name: 'The last morning',
    sub: names.length
      ? `You got out with ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' : ''}${names[names.length - 1]}`
      : 'You got out',
    reveal: END.gone - 2.4,
    end: 60,
    steps: [
      [
        END.lift,
        () => {
          MUS.ride = MUS.jump = true; // the band jumps to its ride-out run at the next bar: the chorus and the solos
          shake(0.1);
        },
      ],
      [
        END.say,
        () => {
          talk = true;
          e.ride.said = true;
          GS.radioT = Math.min(GS.radioT, -0.8);
          radio(line, who, 2, { cine: true });
        },
      ],
    ],
    onTick: t => {
      const dt = Math.max(0, t - was);
      was = t;
      fly(t, dt);
      cabIn(e, dt);
      you(t, dt);
      dead(t, dt);
      if (t > END.dawn[0]) GS.ev = null; // (whatever the night was: it's over)
      if (!lampsOut && GS.sunUp > 0.55) {
        lampsOut = true;
        for (const L of lamps) if (!L.off) L.off = GS.time + rand(0, 1.6); // (the street lamps, as they do by day)
      }
      GS.sunUp = clamp((t - END.dawn[0]) / (END.dawn[1] - END.dawn[0]), 0, 1);
      // in on the door; then up and out, as it goes up; and on the lawn when it's gone
      const inK = ease(0, 1.3, t),
        out = ease(END.lift + 0.2, END.go - 0.4, t),
        on = ease(END.go, END.gone, t);
      CINE.zoom = lerp(lerp(1, 1.9, inK), 1, out);
      const cx = lerp(lerp(eye[0], X + 8, inK), X, out) + 30 * on,
        cy = lerp(lerp(eye[1], Y + 12, inK), Y - 26, out) + 14 * on;
      cam.cine.x = cx;
      cam.cine.y = cy;
      cam.lx = cx - P.x; // (the picture goes its own way, whatever you ride off in)
      cam.ly = cy - P.y;
      GS.ear = { x: cx, y: cy };
      heliVolume();
      // as long as there's something being said
      if (talk && GS.radioT > 0 && GS.radioCur && GS.radioCur.t === line) CINE.end = Math.max(END.end, t + GS.radioT);
      else if (t > END.say + 1.5) CINE.end = Math.max(END.end, Math.min(CINE.end, t + 0.6));
      if (!dark && t > CINE.end - 0.6 && t > END.say + 2) {
        dark = true;
        $('fade').classList.add('on');
      }
    },
    onEnd: () => {
      P._lift = P.low = 0;
      P.task = null;
      P.hid = true; // (away, with the rest of them)
      e.cab = [];
      e.hx = WW + 2000;
      e.z = 300;
      GS.ear = null;
      $('fade').classList.add('on'); // (till the end screen's up: evac.js)
      if (GS.sunUp > 0.9) GS.sunUp = 1;
      else setTimeout(() => GS.state === 'won' && (GS.sunUp = 1), 500); // (skipped: it's day when the picture's back, not with a jump)
      CINE.prev = 'won';
      done();
    },
  });
}

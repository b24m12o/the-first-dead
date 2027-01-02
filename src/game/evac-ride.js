/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Into the helicopter, and away. Down on its wheels, your people go in by its side door one at a time and sit down on its
// bench (boarding.js). Then the last scene: you go in last, one of them gives you a hand up, you sit down in the doorway,
// it lifts off as the dead get to it, and it goes off east, where the sun is coming up for the first time. They're left standing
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
import { DOOR, PLACES, board, boardAt, boarding } from '../render/boarding.js';
import { viewH, viewW } from '../render/sprites.js';
import { updateEnemy } from '../actors/enemy-ai.js';
import { releaseGrab } from './combat.js';
import { CINE, cinePlay } from './cine.js';
import { cam } from './state.js';
import { heliVolume } from './evac.js';

const ease = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
export const doorAt = e => heliAt(e, DOOR.u, DOOR.v, 0);
// how he stands as he starts up it, on the helicopter: his feet where they were last put down (fig3d.js _flk)
function standing(e, o) {
  const a = e.ha || 0,
    c = Math.cos(a),
    s = Math.sin(a),
    on = (x, y, z) => [(x - e.hx) * c + (y - e.hy) * s, (y - e.hy) * c - (x - e.hx) * s, z],
    face = angDiff(a, o.bodyA),
    hip = on(o.x, o.y, 0);
  return {
    hip: [hip[0], hip[1]],
    a: face,
    feet: [1, 0].map(i => {
      const L = o._flk && o._flk[i],
        q = i ? -3.6 : 3.6; // (none drawn yet: under him)
      return L && Math.hypot(L.lx - o.x, L.ly - o.y) < 26
        ? on(L.lx, L.ly, L.lz)
        : [hip[0] - Math.sin(face) * q, hip[1] + Math.cos(face) * q, 2.4];
    }),
  };
}
// (t: or will be, soon enough to get ready)
export const doorFree = (e, t = DOOR.in) => !(e.cab || []).some(o => o.cabT < t);
// one of your people goes in, if the door is free (actors/backups.js budBoard: at the foot of it); out of the fight
export function climbIn(e, s) {
  e.cab = e.cab || [];
  if (!doorFree(e)) return false;
  const after = GS.buddies.filter(b => b !== s && !(b.down > 0)).length,
    free = PLACES.filter(v => !e.cab.some(o => o.seat === v)); // (by the door the last)
  s.seat = PLACES.slice(Math.min(after, PLACES.length - 1)).find(v => free.includes(v)) ?? free[free.length - 1];
  s.hid = s.seat === undefined; // (more of them than there are places: in under the roof)
  s.cabT = 0;
  s._bd = boarding(standing(e, s), s.seat ?? PLACES[3]);
  s.task = s.slot = s.say = s.tgt = null;
  e.cab.push(s);
  return true;
}
// (give: how far the one by the door is reaching you a hand, and to where)
export function cabIn(e, dt, give = 0, hand = null) {
  for (const o of e.cab || []) {
    const was = o.cabT;
    o.cabT = Math.min(o._bd.end, was + dt);
    if (was < 0.34 && o.cabT >= 0.34) noise(0.05, 0.1, 240, 90, 'lowpass'); // a boot on the step
    if (was < 0.88 && o.cabT >= 0.88) noise(0.07, 0.12, 180, 70, 'lowpass');
    board(e, o, boardAt(o._bd, o.cabT, o.seat === PLACES[0] ? give : 0, hand));
  }
}
export const gettingIn = e => (e.cab || []).some(o => o.cabT < o._bd.end);

// ---- the last scene ----
// seconds: you're at the foot of the door; in it; it lifts; the line; nose down and away; gone; and the least it lasts
const END = { foot: 0.75, in: 3.25, lift: 3.6, say: 4.3, go: 7.6, gone: 13.2, end: 16.4, dawn: [2.9, 11] };
export function endScene(e, done) {
  const P = GS.P,
    x0 = P.x,
    y0 = P.y,
    a0 = P.aimA,
    eye = [cam.x + viewW / 2, cam.y + viewH / 2],
    mate = (e.cab || []).find(o => o.seat === PLACES[0]),
    names = (GS.RUN.aboard || []).map(b => b.nm).filter(Boolean),
    X = e.hx,
    Y = e.hy,
    [line, who] = (([w, l]) => [l, w])(storyEnd());
  let was = 0,
    vel = 0,
    up = null,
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
        // (a step or two, as you'd walk it)
        const k = ease(0, END.foot + 0.1, t),
          [fx, fy] = doorAt(e),
          x = P.x,
          y = P.y;
        P.x = lerp(x0, fx, k);
        P.y = lerp(y0, fy, k);
        P.vx = dt > 0 ? (P.x - x) / dt : 0;
        P.vy = dt > 0 ? (P.y - y) / dt : 0;
        P.aimA = a0 + angDiff(a0, e.ha - Math.PI / 2) * ease(0, END.foot, t);
        P.bodyA = P.moveA = P.aimA;
        return;
      }
      up = up || boarding(standing(e, P));
      const s = t - END.foot,
        was = s - dt;
      if (was < 0.34 && s >= 0.34) noise(0.05, 0.1, 240, 90, 'lowpass');
      if (was < 0.88 && s >= 0.88) noise(0.07, 0.12, 180, 70, 'lowpass');
      board(e, P, boardAt(up, s, 0, hand(t), mate ? taken(t) : 0));
    },
    // the hand up: where it is, how far he's reaching it out, and how much of yours is in it
    hand = t => {
      const k = ease(END.foot + 0.3, END.foot + 0.95, t);
      return [lerp(1.5, -0.5, k), lerp(30.5, 20, k), lerp(36, 42, k)];
    },
    given = t => ease(END.foot - 0.5, END.foot + 0.1, t) * (1 - ease(END.foot + 1.05, END.foot + 1.5, t)),
    taken = t => ease(END.foot + 0.04, END.foot + 0.3, t) * (1 - ease(END.foot + 0.88, END.foot + 1.22, t)),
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
      cabIn(e, dt, mate ? given(t) : 0, hand(t));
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
      P._lift = 0;
      P._lad = null;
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

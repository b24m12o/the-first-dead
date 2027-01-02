/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { clearSave } from './save.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, d2, damp, lerp, pick, rand, randi } from '../core/util.js';
import { saveMeta, store } from '../core/settings.js';
import { DIFF } from '../core/profile.js';
import { MW, TILE, lamps } from '../world/map.js';
import { AC, MUS, duck, noise, noiseBuf, sfxBus, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { viewW } from '../render/sprites.js';
import { rec } from './state.js';
import { makeEnemy } from '../actors/enemies.js';
import { banner, spawnPoint } from './waves.js';
import { dust, part, shake } from '../render/effects.js';
import { PK } from '../ui/hangar.js';
import { renderRunReport } from '../ui/screens.js';
import { hideCallouts } from '../ui/callouts.js';
import { renderSummary } from '../ui/summary.js';
import { WINDX } from '../world/physics.js';
import { DISTRICTS, INFECTION } from './districts.js';
import { PAY, bump, chalRunSummary, checkChal, statMax } from './challenges.js';
import { freeSpot } from '../actors/backups.js';
import { RADIO, radio, radioVoice, storyEnd } from '../audio/radio.js';
import { bossLogHtml } from './boss-flow.js';
import { planHorde } from './horde.js';
import { flow, solidPt } from '../world/nav.js';
import { cabIn, doorAt, endScene, gettingIn } from './evac-ride.js';
import { lvBank } from './upgrades.js';
export function startEvac() {
  const lz = GS.RUN.lz,
    lzOk = lz && !solidPt(lz[0], lz[1]) && flow[Math.floor(lz[1] / TILE) * MW + Math.floor(lz[0] / TILE)] < 65535,
    [x, y] = lzOk ? lz : freeSpot(420, 700); // the landing zone the convoy named at dawn
  if (!GS.RUN.practice) planHorde(true);
  GS.evac = {
    x,
    y,
    t: 0,
    land: GS.RUN.signals
      ? 54 - Math.round((14 / 3) * GS.RUN.signals)
      : GS.RUN.relayOk === true
        ? 40
        : GS.RUN.relayOk === false
          ? 54
          : 46, // (long enough for all who are coming to get there: at half a minute most were still on the road as you flew)
    hold: 0,
    spawnT: 1.5,
    hx: x + 900,
    hy: y - 700,
    z: 300,
    ha: 2.48,
    said: 0,
    th0: Math.atan2(-700, 900),
  };
  for (const L of lamps) {
    if (L.bflick) L.broken = L.bflick = false;
    if (L.off) {
      L.off = 0;
      L.on = GS.time;
    }
  }
  GS.FOGBT = 0;
  banner('The helicopter is coming', 'Stay near the landing zone and keep the dead out of the ring', false);
  sfx.roar();
  startHeli();
  radio(RADIO.evac);
  if (GS.RUN.relayOk !== undefined)
    radio(
      GS.RUN.relayOk
        ? 'Hawk here. Relay is strong, I am coming straight in on your signal.'
        : 'Hawk here. No relay, I am flying blind. Give me time, nine.',
      'Hawk'
    );
}
export const BOARD = 95; // how near the foot of its door you have to be to get in
const EVAC_ORB = 340,
  EVAC_IN = 6,
  EVAC_DOWN = 7,
  SQUARE = { t: 4.8, k: 1.6, max: 1.1 }; // coming down, from so long before it's on its wheels, it swings its nose round to the east: its door is to you then, and it's the way it goes
// a hot landing zone: the pilot won't set down into a crowd. Coming down, with HOT.n of the dead in the ring, the
// chopper pulls up and goes round again (a lap: HOT.lap s more), climbing back out over HOT.up s; twice at most, then
// it lands on whatever is in it. The searchlight (SEARCH) is the pilot's: it sweeps the ground round the landing zone
export const HOT = { r: 190, n: 20, max: 2, lap: 13, up: 4 };
export const SEARCH = { r: 150, slew: 2.2, aim: 5 };
export const lzCrowd = e => {
  let n = 0;
  for (const z of GS.enemies)
    if (
      !z.dead &&
      z.dying === undefined &&
      z.type !== 'queen' &&
      z.emerge >= 1 &&
      d2(z.x, z.y, e.x, e.y) < (HOT.r * GK) ** 2
    )
      n++;
  return n;
};
export function updateEvac(dt) {
  const e = GS.evac;
  e.t += dt;
  if (e.ride) return; // (you're in it: evac-ride.js has it from here)
  // the flight: in from the edge of the map, a slow orbit over the landing zone, then a spiral down onto the smoke
  const px = e.hx,
    py = e.hy,
    wOrb = 0.32,
    th = e.th0 + Math.max(0, e.t - EVAC_IN) * wOrb,
    tDown = e.land - EVAC_DOWN;
  if (e.t < EVAC_IN) {
    const k = e.t / EVAC_IN,
      kk = 1 - (1 - k) ** 2,
      ox = e.x + Math.cos(e.th0) * EVAC_ORB,
      oy = e.y + Math.sin(e.th0) * EVAC_ORB;
    e.hx = lerp(e.x + 900, ox, kk);
    e.hy = lerp(e.y - 700, oy, kk);
    e.z = lerp(300, 240, kk);
  } else if (e.t < tDown) {
    e.hx = e.x + Math.cos(th) * EVAC_ORB;
    e.hy = e.y + Math.sin(th) * EVAC_ORB;
    e.z = 240 + Math.sin(e.t * 0.7) * 8;
  } else {
    const k = Math.min(1, (e.t - tDown) / EVAC_DOWN),
      kk = k * k * (3 - 2 * k),
      r = EVAC_ORB * (1 - kk);
    e.hx = e.x + Math.cos(th) * r;
    e.hy = e.y + Math.sin(th) * r;
    e.z = 240 * (1 - kk);
  }
  if (e.ga) {
    const k = clamp((e.t - e.ga.t) / HOT.up, 0, 1),
      kk = k * k * (3 - 2 * k),
      r = lerp(e.ga.r, Math.hypot(e.hx - e.x, e.hy - e.y), kk);
    e.hx = e.x + Math.cos(th) * r;
    e.hy = e.y + Math.sin(th) * r;
    e.z = lerp(e.ga.z, e.z, kk);
  } // pulling up and out of a hot landing zone, back to the orbit
  if (
    GS.state === 'play' &&
    e.t > tDown &&
    e.t < e.land - 1 &&
    e.z > 30 &&
    (e.ga?.n || 0) < HOT.max &&
    !GS.RUN.practice
  ) {
    e.crowd = lzCrowd(e);
    if (e.crowd >= HOT.n) {
      const n = (e.ga?.n || 0) + 1;
      e.ga = { t: e.t, r: Math.hypot(e.hx - e.x, e.hy - e.y), z: e.z, n };
      e.land += HOT.lap + (e.t - tDown); // (the descent starts over, a lap on)
      e.said = 1; // (and it says it's coming in again when it does)
      radio(n === 1 ? RADIO.evacHot : RADIO.evacHot2, 'Hawk');
      banner('It can’t land', 'Too many dead in the ring · kill them before it tries again', false);
      sfx.roar();
    }
  } else e.crowd = e.t > tDown - 6 && e.t < e.land ? lzCrowd(e) : 0; // (counted from a little before it comes in, for the ring's label)
  {
    const tx = e.x + Math.cos(e.t * 0.55) * 150 + Math.cos(e.t * 1.3) * 40,
      ty = e.y + Math.sin(e.t * 0.8) * 110,
      k = SEARCH.slew;
    if (e.slx === undefined) {
      e.slx = tx;
      e.sly = ty;
    }
    e.slx += (tx - e.slx) * damp(k, dt);
    e.sly += (ty - e.sly) * damp(k, dt);
  } // the searchlight
  if (e.t > e.land - SQUARE.t) e.ha += clamp(angDiff(e.ha, 0) * SQUARE.k, -SQUARE.max, SQUARE.max) * dt;
  else {
    const mx = e.hx - px,
      my = e.hy - py;
    if (mx * mx + my * my > 0.01) e.ha += angDiff(e.ha, Math.atan2(my, mx)) * damp(3, dt);
  }
  if (e.z < 140 && Math.random() < dt * 30 * (1 - e.z / 140)) {
    const a = rand(0, TAU),
      r = rand(30, 90);
    part({
      k: 2,
      x: e.x + Math.cos(a) * r,
      y: e.y + Math.sin(a) * r,
      vx: Math.cos(a) * rand(120, 220),
      vy: Math.sin(a) * rand(120, 220),
      life: rand(0.8, 1.4),
      max: 1.4,
      size: rand(0.6, 1),
      grow: 1.6,
      drag: 1.6,
      rot: rand(0, TAU),
      vr: rand(-2, 2),
      c: [0.42, 0.42, 0.4],
    });
  } // rotor wash
  if (e.t < e.land && Math.random() < dt * 9)
    part({
      k: 2,
      x: e.x + 80 * GK,
      y: e.y,
      vx: WINDX * 1.6 + rand(-8, 8),
      vy: rand(-26, -12),
      life: rand(2, 3.2),
      max: 3.2,
      size: rand(0.6, 1),
      grow: 2,
      drag: 0.5,
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      c: [0.6, 0.27, 0.25],
      wind: 1,
    }); // the flare's red smoke marks the landing zone
  if (GS.state !== 'play') return;
  // radio and pressure: the rotors are the loudest thing in the county
  if (e.said < 2 && e.t > e.land - EVAC_DOWN) {
    e.said = 2;
    radio(RADIO.evacDown, 'Hawk'); // (the one landing it)
    banner('It is landing', 'Keep the dead out of the ring', false);
  }
  e.spawnT -= GS.horde && GS.horde.finale && !GS.horde.done ? dt * 0.25 : dt; // the horde is the pressure now; only a few stragglers besides
  if (e.spawnT <= 0 && GS.enemies.length < 70) {
    const k = clamp(e.t / e.land, 0, 1);
    e.spawnT = lerp(0.8, 0.3, k);
    const pool =
      k < 0.33
        ? ['skitter', 'skitter', 'skitter', 'hound']
        : k < 0.66
          ? ['skitter', 'skitter', 'hound', 'mini', 'beetle']
          : ['skitter', 'skitter', 'hound', 'hound', 'mini', 'beetle', 'beetle'];
    const t = pick(pool),
      [sx, sy] = spawnPoint(380, false),
      n = t === 'skitter' ? randi(1, 2 + Math.round(k * 2)) : 1;
    for (let i = 0; i < n; i++) {
      const z = makeEnemy(t, sx + rand(-14, 14) * GK, sy + rand(-14, 14) * GK);
      if (t === 'skitter' && Math.random() < 0.4 + k * 0.3) {
        z.run = true;
        z.sp *= 2.05;
      }
    }
    dust(sx, sy, 5, 50, 1, 1);
  }
  if (e.t >= e.land) {
    if (!e.down) {
      e.down = true;
      banner('It has landed', 'Get in the helicopter', false);
      shake(0.15);
    }
    cabIn(e, dt);
    const [dx, dy] = doorAt(e),
      pd = d2(GS.P.x, GS.P.y, dx, dy);
    if (pd < (BOARD * GK) ** 2) {
      e.hold += dt;
      e.outT = 0;
      const late = GS.buddies.find(b => !(b.down > 0) && d2(b.x, b.y, e.x, e.y) < (500 * GK) ** 2);
      const wait = e.hold >= 2.4 && (gettingIn(e) || (late && (e.waitT = (e.waitT || 0) + dt) < 10)); // the pilot holds for a teammate on the way
      if (wait) e.hold = 2.4;
      e.waiting = wait && late ? late.nm : null;
      if (e.hold >= 2.5) GS.RUN.practice ? winRun() : endScene(e, winRun);
    } else if ((e.outT = (e.outT || 0) + dt) > 1.2 || pd > (150 * GK) ** 2) e.hold = Math.max(0, e.hold - dt * 0.6); // shoved just outside by the horde, the count waits a moment for you to step back in; walk away and it runs down
  }
}
let heliNodes = null;
export function startHeli() {
  if (!AC || heliNodes) return;
  // the rotors: a low roar and the blades' slap over it, beating at 17 a second. The beat is a share of the sound at
  // any distance (it used to be a fixed wobble on top of a level that went to almost nothing far off, so far away it
  // was all flutter), the slap opens up as it comes in, and it sits where it is, left or right of you
  const src = AC.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = AC.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  const slap = AC.createBiquadFilter();
  slap.type = 'bandpass';
  slap.frequency.value = 950;
  slap.Q.value = 1.4;
  const slapG = AC.createGain();
  slapG.gain.value = 0;
  const beat = AC.createGain();
  beat.gain.value = 0.62;
  const lfo = AC.createOscillator(),
    lg = AC.createGain();
  lfo.frequency.value = 17;
  lg.gain.value = 0.38;
  lfo.connect(lg);
  lg.connect(beat.gain);
  const lvl = AC.createGain();
  lvl.gain.value = 0;
  const pan = AC.createStereoPanner ? AC.createStereoPanner() : null;
  src.connect(f);
  f.connect(beat);
  src.connect(slap);
  slap.connect(slapG);
  slapG.connect(beat);
  beat.connect(lvl);
  if (pan) {
    lvl.connect(pan);
    pan.connect(sfxBus);
  } else lvl.connect(sfxBus);
  src.start();
  lfo.start();
  heliNodes = { src, lfo, lvl, f, slapG, pan };
}
export function heliVolume() {
  const e = GS.evac || GS.flyby;
  if (!heliNodes || !e) return;
  const L = GS.ear || GS.P, // (in the last scene, from where the picture is)
    dx = e.hx - L.x,
    d = Math.hypot(dx, e.hy - L.y),
    near = clamp(1 - d / 1500, 0, 1),
    t = AC.currentTime,
    H = heliNodes;
  // the loudest thing in the county close by, a mutter at the edge of hearing far off
  H.lvl.gain.setTargetAtTime(0.03 + near ** 1.6 * 1.7, t, 0.2);
  H.f.frequency.setTargetAtTime(360 + 700 * near, t, 0.3);
  H.slapG.gain.setTargetAtTime(near ** 2 * 0.55, t, 0.3);
  if (H.pan) H.pan.pan.setTargetAtTime(clamp(dx / (viewW * 0.6), -0.85, 0.85), t, 0.2);
  if (near > 0.75) duck(0.5, 0.4, 0.8); // (and the music gives way to it as it comes down)
}
export function stopHeli() {
  if (!heliNodes) return;
  try {
    heliNodes.src.stop();
    heliNodes.lfo.stop();
  } catch (e) {}
  heliNodes = null;
}
function winRun() {
  if (GS.state === 'won') return;
  GS.state = 'won';
  stopHeli();
  $('ticker').classList.remove('show'); // (what the fight had left to say stayed up over the end screen)
  hideCallouts();
  GS.streakQ.length = 0;
  clearSave(); // the evac made: the run is done
  GS.evac.hold = 2.5;
  sfx.level();
  GS.slowmo = 0.6;
  MUS.win = true; // the band plays its big ending on the next beat, in its own key (music.js)
  tone(41, 1.8, 'sine', 0.22, 0.7);
  noise(1.4, 0.08, 900, 120, 'lowpass'); /* wheels up: one last chord from the band */
  const inf = GS.RUN.inf || 0;
  bump('evacs');
  GS.meta.evacDist = GS.meta.evacDist || {};
  GS.meta.evacDist[GS.RUN.district] = true;
  statMax('bestInf', inf);
  if (inf >= (GS.meta.infMax || 0)) GS.meta.infMax = Math.min(10, inf + 1);
  const out = GS.RUN.aboard.slice(),
    left = GS.buddies.slice();
  GS.runSeeds += 40 * out.length;
  const unspent = lvBank();
  GS.runSeeds += 15 * unspent; // levels you never got to spend: there's no next night for them, so they pay in scrap
  if (out.length >= 2 && !left.length && !(GS.RUN.lost || []).length) bump('evacAll'); // everyone who came along the road, out with you
  // (who they were and what became of them: ui/summary.js)
  $('wCrew').innerHTML = out.length
    ? `You brought <b>${out.length}</b> ${out.length > 1 ? 'people' : 'person'} out · +${40 * out.length} scrap.`
    : '';
  if (unspent)
    $('wCrew').innerHTML += ` Unspent level${unspent > 1 ? 's' : ''}: <b>${unspent}</b> · +${15 * unspent} scrap.`;
  $('wCrew').hidden = !$('wCrew').innerHTML;
  {
    const [who, t] = storyEnd();
    $('wRadio').innerHTML = `<b>Channel 9, ${who}, last transmission</b>“${t}”`;
    if (!(GS.evac.ride && GS.evac.ride.said))
      setTimeout(() => {
        if (GS.state === 'won') radioVoice(t, who);
      }, 1100);
  } /* and you hear it, over the win screen, if you haven't in the last scene */
  const earned = Math.round(
    (GS.kills * PAY.kill + GS.wave * PAY.night + GS.runSeeds + 200 + inf * 60) *
      (1 + 0.15 * (PK().vault || 0)) *
      (GS.RUN.clean ? 1.25 : 1) *
      DIFF().seeds *
      (1 + 0.12 * inf)
  );
  GS.meta.seeds += earned;
  checkChal(true);
  saveMeta();
  const nb = GS.score > rec.score;
  if (nb) {
    rec.score = GS.score;
    store.set('rr_best', GS.score);
  }
  $('wScore').textContent = GS.score.toLocaleString();
  $('wKills').textContent = GS.kills;
  $('wLevel').textContent = GS.level;
  $('wInf').textContent = inf ? inf : 'Clean';
  $('wSeeds').innerHTML = `<b>+${earned.toLocaleString()}</b> scrap, <b>${GS.meta.seeds.toLocaleString()}</b> banked`;
  renderRunReport('wBreakdown');
  renderSummary('wSum', true);
  $('wUnlock').innerHTML =
    bossLogHtml() +
    chalRunSummary() +
    ' ' +
    (inf + 1 <= 10 && GS.meta.infMax === inf + 1
      ? `Infection ${inf + 1} unlocked: <b>${INFECTION[inf + 1].name}</b>. ${INFECTION[inf + 1].desc}`
      : '');
  $('wTitle').textContent = `You made it out of ${GS.RUN.journey ? 'Dead Acre' : DISTRICTS[GS.RUN.district].name}`;
  $('bossBox').hidden = true;
  setTimeout(() => {
    if (GS.state === 'won') {
      $('won').hidden = false;
      $('fade').classList.remove('on');
      $('wonMenuBtn').focus({ preventScroll: true });
    }
  }, 1400);
}
/* ---------- weather and events ---------- */

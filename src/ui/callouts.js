/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { clamp } from '../core/util.js';
import { ZOOM } from '../render/sprites.js';
GS.streakQ = [];
GS.streakCur = null;
const STREAK_URGENT = { "They didn't make it": 1, 'It is stuck': 1, 'Scream stopped': 1, 'Stuck to the scanner': 1 }; // prettier-ignore
const HUDR = { t: -1, boss: null };
export function hudDomRects() {
  const n = performance.now();
  if (n - HUDR.t < 220) return HUDR;
  HUDR.t = n;
  const bb = $('bossBox');
  HUDR.boss = bb && !bb.hidden ? bb.getBoundingClientRect() : null;
  for (const id of ['banner', 'streak']) {
    const el = $(id);
    HUDR[id] = el.classList.contains('show') ? el.getBoundingClientRect() : null;
  }
  return HUDR;
}
// The lines along the bottom of the screen: what the radio says (left), the line of news and the controls (middle), and
// the gun's panel (right). A line that comes on keeps clear of whichever are up already: it narrows to stop short of the
// gun's panel, and goes above anything still in its way. One that is up stays where it is, to be read
const LINES = ['radio', 'ticker', 'hint'];
const lineOn = id => {
  const el = $(id);
  if (!el || !el.classList.contains('show')) return false;
  // (the controls give way to news: css)
  return id !== 'hint' || el.classList.contains('tut') || !$('ticker').classList.contains('show');
};
const across = (a, b, gap) => a.left < b.right + gap && a.right > b.left - gap,
  meets = (a, b, gap) => across(a, b, gap) && a.top < b.bottom + gap && a.bottom > b.top - gap;
// At the south edge of a place the view stops and you walk on down the screen, to where these lines stand: then they go up
// under the night's panel instead (a tip lay right over you, with the dead coming at you)
const YOU = { half: 46, up: 70, down: 40 };
const youAt = () => {
  const P = GS.P;
  if (!P || GS.state !== 'play') return null;
  const x = (P.x - GS.camX) * ZOOM,
    y = (P.y - GS.camY) * ZOOM;
  return { left: x - YOU.half, right: x + YOU.half, top: y - YOU.up, bottom: y + YOU.down };
};
function seatHigh(el, r, z) {
  let top = 74 * z; // (the night's panel is a line taller some of the time)
  for (const id of ['wavePlate', 'bossBox', 'banner', 'streak', 'gauge']) {
    const q = $(id);
    if (!q || q.hidden || (/^(banner|streak)$/.test(id) && !q.classList.contains('show'))) continue;
    const b = q.getBoundingClientRect();
    if (across(b, r, 6)) top = Math.max(top, b.bottom);
  }
  el.style.bottom = Math.round((innerHeight - top - 14 - r.height) / z) + 'px';
}
// the panel as wide as its words: broken over two lines it stayed as wide as it could be, most of it empty
function snug(el, z) {
  const q = document.createRange();
  q.selectNodeContents(el);
  let l = 1e9,
    r = -1e9;
  for (const b of q.getClientRects()) {
    l = Math.min(l, b.left);
    r = Math.max(r, b.right);
  }
  const st = getComputedStyle(el),
    want = Math.ceil((r - l) / z + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight)) + 2;
  if (r > l && want < el.getBoundingClientRect().width / z - 6) el.style.maxWidth = want + 'px';
}
let seatN = 0;
export function seat(id) {
  const el = $(id);
  if (!el) return;
  el.style.bottom = el.style.maxWidth = '';
  el.dataset.seat = String(++seatN);
  if (GS.state === 'cine') return; // (there the radio is a subtitle in the lower bar, on its own)
  const z = el.currentCSSZoom || 1,
    g = $('gunPlate').getBoundingClientRect(),
    low = parseFloat(getComputedStyle(el).bottom) * z;
  let up = low,
    r = el.getBoundingClientRect();
  if (g.width && r.right > g.left - 8) {
    const room = id === 'radio' ? g.left - 8 - r.left : 2 * (g.left - 8 - innerWidth / 2);
    if (room > 260 * z) {
      el.style.maxWidth = Math.floor(room / z) + 'px';
      r = el.getBoundingClientRect();
    }
  }
  if (id !== 'radio') {
    snug(el, z);
    r = el.getBoundingClientRect();
  }
  const inWay = LINES.filter(q => q !== id && lineOn(q)).map(q => $(q).getBoundingClientRect());
  if (g.width) inWay.push(g);
  inWay.sort((a, b) => b.top - a.top);
  // (by where it will stand, not where it is: it slides in)
  for (const b of inWay)
    if (meets({ left: r.left, right: r.right, top: innerHeight - up - r.height, bottom: innerHeight - up }, b, 6))
      up = innerHeight - b.top + 14; // (6 of it for one still sliding in)
  const you = id !== 'radio' && youAt();
  if (
    you &&
    meets({ left: r.left, right: r.right, top: innerHeight - up - r.height, bottom: innerHeight - up }, you, 10)
  )
    return seatHigh(el, r, z);
  if (up !== low) el.style.bottom = Math.round(up / z) + 'px';
}
// and if two of them do meet (one grew, the window changed size, a scene ended), the one that came last moves
let seatAt = 0;
export function seatLines() {
  const now = performance.now();
  if (now - seatAt < 250) return;
  seatAt = now;
  if (GS.state === 'cine') return;
  const on = LINES.filter(lineOn);
  if (!on.length) return;
  const box = Object.fromEntries(on.map(id => [id, $(id).getBoundingClientRect()])),
    g = $('gunPlate').getBoundingClientRect();
  let last = null;
  const you = youAt();
  for (const a of on)
    if (
      (you && a !== 'radio' && meets(box[a], you, 0)) ||
      (g.width && meets(box[a], g, 0)) ||
      on.some(b => b !== a && +$(b).dataset.seat < +$(a).dataset.seat && meets(box[a], box[b], 0))
    )
      if (!last || +$(a).dataset.seat > +$(last).dataset.seat) last = a;
  if (last) seat(last);
}
// What has just happened, and the night's own name: one slim line hung under the night's panel (under the boss's, when
// there's one), between your health and the map. It was a title in letters as tall as you with a box under it, a
// third of the way down the screen, right over what was coming at you. Where you're under it yourself, at the north
// edge of a place, it goes faint
export function seatBig(el) {
  const z = el.currentCSSZoom || 1,
    g = $('gauge').getBoundingClientRect(),
    map = innerWidth - $('scorePlate').getBoundingClientRect().right + 144, // (under the score, 128 px of it: radarBox)
    wide = Math.max(g.right, map) + 10,
    room = innerWidth - wide * 2 > 330 * z;
  let top = room ? 0 : g.bottom;
  for (const id of ['wavePlate', 'bossBox']) {
    const q = $(id);
    if (q && !q.hidden) top = Math.max(top, q.getBoundingClientRect().bottom);
  }
  const st = { top: Math.round((top + 8) / z) + 'px', side: Math.round((room ? wide : map) / z) + 'px' };
  if (el.style.top !== st.top) el.style.top = st.top;
  if (el.style.left !== st.side) el.style.left = el.style.right = st.side;
  const you = youAt();
  el.classList.toggle('faint', !!you && meets(el.getBoundingClientRect(), you, 0));
}
export function placeStreak() {
  if (performance.now() - HUDR.t < 220) return;
  hudDomRects();
  seatBig($('streak'));
  if ($('banner').classList.contains('show')) seatBig($('banner'));
} // follows the panel above it as that appears or grows
// The queue of callouts waiting their turn behind a banner or each other. Each entry: [title, sub, valid, night,
// dawn?, urgent, queued-at]. Up to six wait; when it's full the oldest ordinary one goes, never an urgent one. An
// ordinary one that has waited 12 s is old news and goes too, as does one whose night has turned to dawn (or the
// dawn to night), or whose own check (valid) no longer holds (tick.js)
const QMAX = 6;
function enqueue(entry, front) {
  if (GS.streakQ.some(q => q[0] === entry[0])) return;
  if (front) GS.streakQ.unshift(entry);
  else GS.streakQ.push(entry);
  while (GS.streakQ.length > QMAX) {
    const i = GS.streakQ.findIndex(q => !q[5]);
    GS.streakQ.splice(i < 0 ? GS.streakQ.length - 1 : i, 1);
  }
}
// the callout on screen, cut off by a banner, a card screen or something urgent: it comes back only if it had barely
// been seen (under 1.2 s); a line already read is not said twice
export function requeueStreak() {
  const c = GS.streakCur;
  if (c && (GS.streakDur || 0) - GS.streakT < 1.2) enqueue(c, true);
}
// a line that no longer needs saying (another one says it better)
export function dropStreak(re) {
  GS.streakQ = GS.streakQ.filter(q => !re.test(q[0]));
  if (GS.streakCur && re.test(GS.streakCur[0]) && GS.streakT > 0) GS.streakT = Math.min(GS.streakT, 0.05);
}
// In a fight the line at the top of the screen is kept for real danger. Everything else is a short line at
// the bottom edge, and the running commentary (a surge coming, an elite down, a chain's name) isn't said at all: the
// fight speaks for itself. In the morning too the top keeps to one thing, what the night came to (night-flow.js): what
// isn't urgent goes to the bottom edge. On the menu and in training everything is said at the top
const FIGHT_BIG = new Set([
  "They didn't make it",
  'It is stuck',
  'The scanner is a magnet',
  'Stuck to the scanner',
  'It threw its stand away', // (Patient Zero: actors/drip.js)
  'His fire is out',
  'He is burning again', // (the Fire Chief: when to shoot him, and when to go for the hose)
  'Scream stopped',
  'Grabbed',
  'They saw you',
  'Dragged off',
  'Horde',
  'Surrounded',
  'Ambush',
  'Another one',
  'Generator under attack',
  // (and, the first time you have one, what tonight's job asks of you: surges.js)
  'Defend the generator',
  'Rescue the survivor',
  'Hold the house',
  'A board is broken',
  'One got in',
  'The last attack',
  'Bring in Dr. Hale',
  'Signal the helicopter',
  'Bury them on the ramp',
  // (the ride to the bridge: chase.js)
  'The truck is nearly broken',
  'It blocks the road',
  'All of them are coming',
]);
// (and one of your own, by name: turned.js, backups.js)
const YOURS = / (is down|is dead|has turned|is at rest|is here)$/;
const FIGHT_QUIET = new Set([
  'Here they come',
  'Last surge',
  'Elite down',
  'Quiet kill',
  'Killing spree',
  'Rampage',
  'Butcher',
  'Corpse collector',
  'Massacre',
]);
export const inFight = () => GS.state === 'play' && !!GS.nightLive && !GS.nightDone && GS.wave > 0 && !GS.RUN.tut;
// The line at the bottom edge. One at a time, each up long enough to read before the next takes its place: they used
// to wipe each other off (what a thing nearby does was gone within a second, under a challenge's name). What tells you
// something waits its turn; the pats on the back only show if nothing else has anything to say. Nothing is counted down
// while a card or the pause screen hides it, and what waited past its use is dropped
const LINE_LOW = /^(Challenge complete|\d+ kills in a row)$/,
  LINE_WAIT = 14; // seconds a line is still worth reading after it was sent
let lineT = 0,
  lineAt = 0,
  lineQ = [],
  line = null;
// what was said about a boss's fight goes with the boss: "It is stunned · Shoot now" stood over its body
const bossUp = () => !!GS.boss && !GS.boss.dead,
  stale = q => (q.boss && !q.keep && !bossUp()) || (!!q.valid && !q.valid()); // (valid: for as long as it's so)
const lineUp = () => !!line && $('ticker').classList.contains('show');
export function ticker(t, sub, valid) {
  if (!$('ticker')) return;
  const n = String(t).length + String(sub || '').length,
    low = LINE_LOW.test(t),
    // (a line on its own, no title: the convoy's tip, said once ever; it waits as long as it has to)
    e = {
      t,
      sub,
      valid,
      low,
      keep: !sub,
      at: GS.time,
      live: !!GS.nightLive && !GS.nightDone,
      boss: bossUp(),
      min: Math.max(2, n * 0.045),
      max: Math.max(4, n * 0.065),
    };
  if (!lineUp()) {
    lineQ = [];
    return lineShow(e);
  }
  if (line.t === t && line.sub === sub) return;
  if (low) return;
  if (line.low) return lineShow(e);
  if (lineQ.some(q => q.t === t && q.sub === sub)) return;
  if (sub && line.keep) {
    if (line.up < line.min) lineQ.push(line); // (what's happening now comes before a tip, and the tip comes back after it)
    return lineShow(e);
  }
  if (sub && line.t === t) return lineShow(e); // (the newest word on the same thing, such as what your shot just did to it)
  lineQ.push(e);
  if (lineQ.length > 4) {
    const i = lineQ.findIndex(q => !q.keep);
    lineQ.splice(i < 0 ? 0 : i, 1);
  }
}
// a line that goes on to a second one breaks after its dot, not before it
export const dots = s => s.replaceAll(' · ', '\u00a0· ');
function lineShow(e) {
  const el = $('ticker');
  line = e;
  e.up = 0;
  lineAt = Date.now();
  el.innerHTML = dots(e.sub ? `<b>${e.t}</b> · ${e.sub}` : `<b>${e.t}</b>`);
  el.classList.remove('show');
  seat('ticker');
  void el.offsetWidth;
  el.classList.add('show');
  clearInterval(lineT);
  lineT = setInterval(lineTick, 200);
}
function lineTick() {
  if (!lineUp()) {
    clearInterval(lineT);
    line = null;
    return;
  }
  // by the clock, not by the call: on a machine that can hardly keep up the calls come late, and a line stayed for ages
  const now = Date.now(),
    dt = clamp((now - lineAt) / 1000, 0, 1);
  lineAt = now;
  if (GS.state !== 'play' && GS.state !== 'wheel') {
    if (GS.state === 'over' || GS.state === 'won' || GS.state === 'menu') {
      lineQ = []; // (the run is over)
      line.up = line.max;
    }
    return;
  }
  line.up += dt;
  const night = !!GS.nightLive && !GS.nightDone;
  lineQ = lineQ.filter(q => q.keep || (GS.time - q.at < LINE_WAIT && q.live === night && !stale(q)));
  if (lineQ.length && (line.up >= line.min || stale(line))) {
    const i = lineQ.findIndex(q => !q.keep);
    lineShow(lineQ.splice(Math.max(0, i), 1)[0]);
  } else if (line.up >= line.max || stale(line)) {
    $('ticker').classList.remove('show');
    clearInterval(lineT);
    line = null;
  }
}
export function showStreak(t, sub, urgent = STREAK_URGENT[t], valid = null) {
  // the wait for the helicopter is a fight like any other; and on the truck's gun or the helicopter's, the middle of the
  // screen is for what to shoot, not for how well you're doing
  if (GS.evac || (GS.P && GS.P.ride)) {
    if (LINE_LOW.test(t)) return ticker(t, sub);
    if (FIGHT_QUIET.has(t) && t !== 'Here they come') return;
  }
  if ((inFight() || (GS.evac && !GS.P.ride)) && !FIGHT_BIG.has(t) && !YOURS.test(t)) {
    if (!FIGHT_QUIET.has(t)) ticker(t, sub, valid);
    return;
  }
  if (GS.state === 'play' && GS.nightDone && GS.wave > 0 && !urgent && !GS.evac && !GS.P.ride && !YOURS.test(t))
    return ticker(t, sub);
  if (urgent && GS.state === 'play' && GS.streakT > 0.25 && GS.streakCur && !STREAK_URGENT[GS.streakCur[0]]) {
    requeueStreak();
    GS.streakT = 0;
  } // urgent news cuts in front
  const entry = [t, sub, valid, GS.wave, !!GS.nightDone, !!urgent, GS.time];
  if (GS.state !== 'play' || GS.streakT > 0.25 || GS.bannerT > -0.45) {
    if (!GS.streakCur || GS.streakCur[0] !== t || GS.streakT <= 0) enqueue(entry, !!urgent);
    return;
  }
  GS.streakCur = entry;
  const el = $('streak');
  HUDR.t = -1;
  placeStreak();
  el.innerHTML = dots(`${t}<small>${sub}</small>`);
  el.classList.add('show');
  GS.streakT = GS.streakDur = clamp(1.3 + (String(t).length + String(sub || '').length) * 0.04, 1.6, 4.5);
} // long lines stay up long enough to read
export function hideCallouts() {
  if (GS.streakT > 0 && GS.streakCur) requeueStreak();
  GS.streakT = 0;
  GS.streakCur = null;
  $('streak').classList.remove('show');
  GS.bannerT = -1;
  $('banner').classList.remove('show');
}

/* ---------- Enemies ---------- */

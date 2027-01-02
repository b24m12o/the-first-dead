/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { pitMarks } from '../actors/grave-pits.js';
import { spanMark } from '../game/drawbridge.js';
import { poolMark } from '../game/pool.js';
import { parkMarks } from '../game/truckpark.js';
import { faceMark } from '../game/quarryshot.js';
import { magMarks } from '../game/magnet.js';
import { guardMarks } from '../game/guardpost.js';
import { hoseMarks } from '../game/hose.js';
import { momentMarks } from '../game/moments.js';
import { deedMarks, deedPicks } from '../game/deeds.js';
import { GK } from '../core/scale.js';
import { BOONS, boonDrops } from '../game/boons.js';
import { placeLights } from '../world/places.js';
import { GS } from '../core/gs.js';
import { TAU, clamp, d2 } from '../core/util.js';
import { hordeMasses } from '../game/horde.js';
import { TS } from '../core/settings.js';
import { ui } from '../render/gl.js';
import { VH, VW, ZOOM, addLight, lineQ, quad, viewH, viewW } from '../render/sprites.js';
import { R, rr } from '../render/atlas.js';
import { cam } from '../game/state.js';
import { hudRects, inRect, safeLabel } from './hud.js';
import { budTag } from '../actors/backups.js';
import { HELP, tending } from '../actors/posts.js';
import { jobBar } from './jobbar.js';
import { hudDomRects } from './callouts.js';
import { TURN, lying, nameOf } from '../actors/turned.js';
import { drawRainUI } from '../world/weather.js';
import { cars } from '../world/map.js';
import { HOT, SEARCH } from '../game/evac.js';
import { FINAL_NIGHT } from '../game/districts.js';
import { tankerCrowd } from '../world/fuel.js';
import { rigTarget } from '../game/traps.js';
import { siegePrompt } from '../game/siege.js';
import { genHot } from '../game/objective-update.js';
import { callMarks, callReady, callRuns } from '../game/signal.js';
import { kn } from '../core/binds.js';
import { mouse } from '../core/input.js';
import { cabDoors } from '../game/cab.js';
import { riding, truckCans, wayOut } from '../game/journey.js';
import { baitMark, drumMark } from '../game/rundown.js';
import { plugMark } from '../actors/plug.js';
export function drawObjectiveGlow() {
  for (const c of truckCans()) quad(R.glow, c.x, c.y, 0, 0.6, 0.6, 0, 0, 0, 1, 0.6, 0.4, 0.1, 0);
  if (GS.evac)
    for (const t of GS.evac.tr) {
      const f = 1 - t.t / 0.07,
        f0 = Math.max(0, f - 0.45),
        dx = t.x1 - t.x0,
        dy = t.y1 - t.y0;
      if (t.big) {
        lineQ(t.x0 + dx * f0, t.y0 + dy * f0, t.x0 + dx * f, t.y0 + dy * f, 3.4, 0, 0, 0, 1, 3.4, 2.1, 0.8, 0, R.pixel);
        lineQ(
          t.x0 + dx * f0,
          t.y0 + dy * f0,
          t.x0 + dx * f,
          t.y0 + dy * f,
          12,
          0,
          0,
          0,
          0.5,
          0.9,
          0.5,
          0.15,
          0,
          R.glow
        );
      } else
        lineQ(
          t.x0 + dx * f0,
          t.y0 + dy * f0,
          t.x0 + dx * f,
          t.y0 + dy * f,
          1.4,
          0,
          0,
          0,
          0.6,
          1.8,
          1.2,
          0.5,
          0,
          R.pixel
        );
      if (f > 0.9) quad(R.glow, t.x1, t.y1, 0, t.big ? 0.28 : 0.16, t.big ? 0.28 : 0.16, 0, 0, 0, 1, 1.4, 0.9, 0.4, 0);
    } // door-gun tracers: every fourth round a bright one
  if (GS.fxTr && GS.fxTr.length) {
    for (const t of GS.fxTr) {
      if (t.t <= 0) continue;
      const f = 1 - Math.max(0, t.t) / 0.07,
        f0 = Math.max(0, f - 0.45),
        dx = t.x1 - t.x0,
        dy = t.y1 - t.y0;
      lineQ(t.x0 + dx * f0, t.y0 + dy * f0, t.x0 + dx * f, t.y0 + dy * f, 1.6, 0, 0, 0, 0.8, 2.4, 1.6, 0.7, 0, R.pixel);
    }
  } // the survivors' pistol shots
}
export function objectiveLights() {
  placeLights(); // the place's own lights: the motel's neon, the quarry's floods, the hospital's emergency lamp
  for (const k of deedPicks()) addLight(k.x, k.y - 6, 130, 0.62, 0.54, 0.4); // (the cooler, the key: in a dark room)
  for (const k of boonDrops()) addLight(k.x, k.y - 6, 120, 0.5, 0.42, 0.3); // a warm glow where it lies, so you see it at night
  if (GS.obj && GS.obj.type === 'gen' && GS.obj.hp > 0) {
    const k = !GS.obj.call ? 1 : callRuns() ? 2.6 + 0.16 * Math.sin(GS.time * 31) : 0.5; // (the relay's: its lamp comes up with it)
    addLight(GS.obj.x, GS.obj.y - 30, k > 1 ? 250 : 200, 0.4 * k, 0.36 * k, 0.28 * k);
  }
  if (GS.obj && GS.obj.type === 'siege' && GS.obj.inside > 0) addLight(GS.obj.cx, GS.obj.cy, 190, 0.5, 0.36, 0.2); // a lantern on the floor in there
  if (GS.obj && GS.obj.type === 'rescue' && (GS.obj.s.hp > 0 || GS.obj.s.down > 0) && !GS.obj.joined)
    addLight(
      GS.obj.s.x + Math.cos(GS.obj.s.aimA) * 8,
      GS.obj.s.y + Math.sin(GS.obj.s.aimA) * 8,
      420,
      0.6,
      0.6,
      0.5,
      GS.obj.s.aimA,
      0.86
    );
  if (GS.state === 'cine') for (const l of GS.sceneLit || []) addLight(...l); // (a scene's own: game/story-scenes.js)
  if (GS.evac) {
    const landed = GS.evac.t >= GS.evac.land;
    const e = GS.evac;
    if (landed && !e.ride) addLight(e.hx, e.hy, 300, 0.85, 0.88, 0.92);
    else {
      addLight(e.hx, e.hy, 260, 0.3, 0.31, 0.33); // (the glow of it on the ground under it)
      if (e.slx !== undefined) {
        const lo = clamp(1 - e.z / 520, 0.55, 1); // (a little wider and dimmer from higher up)
        addLight(e.slx, e.sly, (SEARCH.r / lo) * GK, 1.25 * lo, 1.28 * lo, 1.35 * lo);
        addLight(e.slx, e.sly, ((SEARCH.r * 0.5) / lo) * GK, 0.7 * lo, 0.72 * lo, 0.78 * lo);
      } // the searchlight: a hard white pool where it points
    }
  }
}
// up on the truck's gun, or at the helicopter's door
export const aboard = () => !!(GS.P && GS.P.ride) || !!(GS.evac && GS.evac.ride);
export function markerList() {
  const m = [];
  for (const k of aboard() ? [] : boonDrops())
    m.push({ x: k.x, y: k.y, col: BOONS[k.id].col, label: BOONS[k.id].name.toUpperCase(), low: true }); // a game changer on the ground, while it lasts
  if (GS.evac && !GS.evac.ride) {
    const n = GS.evac.crowd || 0,
      hold = GS.evac.t >= GS.evac.land && !GS.evac.leave ? clamp(GS.evac.hold / 2.5, 0, 1) : 0;
    m.push({
      x: GS.evac.x,
      y: GS.evac.y,
      col: n >= HOT.n ? '#ff7a5a' : n ? '#ffd27a' : '#8ef0a0',
      label:
        hold > 0
          ? 'GETTING IN'
          : GS.evac.t >= GS.evac.land
            ? 'GET IN'
            : n
              ? `HELICOPTER · ${n} DEAD IN THE RING`
              : 'HELICOPTER LANDS HERE',
      f: hold,
    }); // coming in, how many of the dead are in the landing zone: the pilot won't set down with HOT.n
  }
  if (GS.evac && GS.evac.ride)
    for (const g of GS.evac.ride.groups)
      if (g.on && !g.done) m.push({ x: g.x, y: g.y, col: '#bff4ff', label: 'SURVIVORS' }); // under attack below you
  {
    const c = drumMark(); // the wrecks across the road, and the drum that blows them off it: shoot it
    if (c) m.push({ x: c.x, y: c.y, col: '#ff9a4a', label: 'SHOOT THE FUEL DRUM', ring: 34 });
  }
  {
    const c = baitMark(); // the car to run Roadkill down by: shoot it
    if (c) m.push({ x: c.x, y: c.y, col: '#ffcf3a', label: 'SHOOT THE CAR', ring: 40 });
  }
  {
    const c = plugMark(); // the power box the Abomination feeds from: shoot it
    if (c) m.push(c);
  }
  for (const b of GS.buddies)
    if (
      b.down > 0 &&
      (Math.abs(b.x - cam.x - viewW / 2) > viewW / 2 - 20 || Math.abs(b.y - cam.y - viewH / 2) > viewH / 2 - 20)
    )
      m.push({ x: b.x, y: b.y, col: '#ff6a5a', label: `${(b.nm || 'BACKUP').toUpperCase()} ${Math.ceil(b.down)} S` }); // off screen and bleeding out: which way
  if (GS.nightDone)
    for (const b of GS.fallen || [])
      if (
        lying(b) &&
        (Math.abs(b.x - cam.x - viewW / 2) > viewW / 2 - 20 || Math.abs(b.y - cam.y - viewH / 2) > viewH / 2 - 20)
      )
        m.push({ x: b.x, y: b.y, col: '#ff6a5a', label: nameOf(b).toUpperCase() }); // by day, where one of yours lies
  if (GS.RUN.sg && GS.RUN.sg.horde && GS.time < GS.RUN.sg.horde.t && GS.nightLive && !GS.nightDone)
    m.push({ x: GS.RUN.sg.horde.x, y: GS.RUN.sg.horde.y, col: '#ff8a6a', label: 'HORDE' });
  {
    const W = wayOut();
    for (const c of truckCans()) m.push({ x: c.x, y: c.y, col: '#ffb070', label: 'FUEL CAN', low: true }); // every can still out there
    const by = GS.truck && GS.truck.dry && !(GS.truck.wait && GS.truck.wait.you) && GS.truck.pourer; // (one of yours at it)
    if (W && !W.can && !W.hide && !(GS.truck && GS.truck.climb))
      m.push({
        x: W.x,
        y: W.y,
        col: '#d8e4a8',
        on: by ? null : W.on,
        label: W.label === 'POUR FUEL' && by ? `${by.nm.toUpperCase()} · FILLING THE TANK` : W.label,
        far: W.far,
        f: W.label === 'POUR FUEL' ? W.board : 0,
        seg: W.label === 'POUR FUEL' ? GS.truck.cans.length : 1,
      });
  } // the way on to the next place: the fuel for the truck, the garage, the truck, or the road out
  // (not with the last boss up: nothing lands till it's dead, and it's the scanner you need to find)
  if (GS.RUN.lz && !GS.evac && !(GS.boss && !GS.boss.dead) && !GS.RUN.hm && GS.wave >= FINAL_NIGHT - 1)
    m.push({ x: GS.RUN.lz[0], y: GS.RUN.lz[1], col: '#8ef0a0', label: 'LANDING ZONE' }); // named at the last dawn
  if (GS.horde && !GS.horde.done)
    for (const c of cars)
      if (c.tanker && !c.dead)
        m.push({
          x: c.x,
          y: c.y,
          col: '#ff9a4a',
          label: 'FUEL TANKER',
          // (in view, only when it pays: with a crowd of them round it and you clear of it)
          on: 'SHOOT THE FUEL TANKER',
          far: !tankerCrowd(c),
        }); // tonight it's a weapon
  if (GS.horde && !GS.horde.done && GS.horde.startT <= 0 && !GS.horde.alert && GS.horde.spawned)
    for (const g of hordeMasses()) m.push({ x: g.sx, y: g.sy, col: '#ff5a48', label: 'HORDE' }); // where each mass is while it roams
  if (!aboard()) {
    const sm = spanMark();
    if (sm) m.push(sm); // Mill River's drawbridge
    const pm = poolMark();
    if (pm) m.push(pm); // the Starlite's pool
    const fm = faceMark();
    if (fm) m.push(fm); // the quarry's blasting box
    m.push(...pitMarks()); // the Gravekeeper: what to do next, and which grave
    m.push(...magMarks()); // the hospital's scanner, and Patient Zero's stand once it's thrown
    m.push(...parkMarks()); // the truck stop
    m.push(...guardMarks()); // the Guard's post at Mill River
    m.push(...hoseMarks()); // the fire station's hose
    m.push(...momentMarks()); // the diner, the school bell, the gas station's lights
    m.push(...deedMarks()); // what there is to do on the way (deeds.js)
  } // (what's worked by hand: nothing to you from up on a gun)
  if (GS.obj && !GS.obj.done) {
    if (callReady()) m.push(...callMarks());
    else if (GS.obj.type === 'gen') {
      const hot = genHot();
      m.push({
        x: GS.obj.x,
        y: GS.obj.y,
        col: hot && Math.sin(GS.time * 12) > 0 ? '#ff5a4a' : hot ? '#ffb07a' : '#ffe08a',
        label: 'GENERATOR',
        pct: Math.ceil((GS.obj.hp / GS.obj.max) * 100), // (off screen, how much is left of it)
      });
    }
    if (GS.obj.type === 'siege' && !GS.obj.sealed) {
      const d = GS.obj.bars.find(b => b.door);
      if (d) m.push({ x: d.x + d.nx * 30, y: d.y + d.ny * 30, col: '#ffd08a', label: 'GET INSIDE', far: true }); // (in view, its ring says it)
    } // the way in, until you're in
    if (GS.obj.type === 'siege' && GS.obj.sealed && !GS.obj.done) {
      const pr = siegePrompt(),
        side = GS.time < (GS.obj.warnT || 0) && !GS.obj.side.broken && GS.obj.side;
      if (side && !(pr && pr.b === side))
        m.push({
          x: side.x - side.nx * 26,
          y: side.y - side.ny * 26,
          low: true,
          col: '#ff9a6a',
          label: 'THEY COME HERE',
        });
      for (const b of GS.obj.bars)
        if (b.broken && !(pr && pr.b === b))
          m.push({
            x: b.x - b.nx * 26,
            y: b.y - b.ny * 26,
            low: true,
            col: '#ffb07a',
            label: 'BROKEN BOARD',
            on: 'STAND HERE · FIX THE BOARD',
          });
      for (const c of GS.obj.civ)
        if (c.hitT > 0) m.push({ x: c.x, y: c.y, col: '#ff7a5a', label: 'SURVIVOR UNDER ATTACK' });
    } // and then what in there needs you
    const w = GS.obj.s,
      seen =
        w && Math.abs(w.x - cam.x - viewW / 2) < viewW / 2 - 20 && Math.abs(w.y - cam.y - viewH / 2) < viewH / 2 - 20;
    // (not over what they're saying, nor with their own bar under them saying it)
    if (GS.obj.type === 'rescue' && !GS.obj.joined && !(seen && (w.down > 0 || w.say)))
      m.push({
        x: GS.obj.s.x,
        y: GS.obj.s.y,
        col: GS.obj.s.hp < GS.obj.s.max * 0.5 ? '#ff7a5a' : '#bff4ff', // (badly hurt)
        // whoever it is, by name
        label: (GS.obj.s.bud ? GS.obj.s.bud.nm : 'SURVIVOR').toUpperCase() + (GS.obj.s.down > 0 ? ' IS DOWN' : ''),
      });
  }
  return m;
}
/* off-screen indicators: arrows on one frame inset from the screen edge, each where its thing is. Those pointing the same
way at the same kind of thing merge into one with a count; the rest each get a place of their own along the frame, and
their names beside them, clear of the panels, the score, the big words and each other (on the horde's night a dozen at
once lay across the score and over each other's names) */
const IND = [];
export const IND_AT = []; // where they ended up this frame: { x, y, a, txt, box, lost } (box: the name's; lost: no room for it)
const IND_WAS = new Map(); // and where each was last frame, so it glides along the frame and doesn't hop
const frame = () => ({ x0: 30, x1: VW - 30, y0: 30, y1: VH - 44 });
// how far round the frame (clockwise from its top left corner) the line out from the middle at this angle meets it...
function frameS(a) {
  const { x0, x1, y0, y1 } = frame(),
    cx = VW / 2,
    cy = VH / 2,
    c = Math.cos(a),
    s = Math.sin(a),
    kx = c > 1e-6 ? (x1 - cx) / c : c < -1e-6 ? (x0 - cx) / c : 1e9,
    ky = s > 1e-6 ? (y1 - cy) / s : s < -1e-6 ? (y0 - cy) / s : 1e9,
    k = Math.min(kx, ky),
    x = cx + c * k,
    y = cy + s * k,
    w = x1 - x0,
    h = y1 - y0;
  return ky <= kx ? (s < 0 ? x - x0 : w + h + (x1 - x)) : c > 0 ? w + (y - y0) : w + h + w + (y1 - y);
}
// ... and the point that far round it, moved in off any panel in the way
function frameAt(d, rects) {
  const { x0, x1, y0, y1 } = frame(),
    w = x1 - x0,
    h = y1 - y0,
    L = 2 * (w + h);
  d = ((d % L) + L) % L;
  let [x, y] =
    d < w
      ? [x0 + d, y0]
      : d < w + h
        ? [x1, y0 + d - w]
        : d < w + h + w
          ? [x1 - (d - w - h), y1]
          : [x0, y1 - (d - w - h - w)];
  const up = y > VH / 2;
  for (let it = 0; it < 5; it++) {
    const q = rects.find(q => inRect(x, y, q, 16));
    if (!q) break;
    y = up ? q.t - 17 : q.b + 17;
  }
  return [x, y];
}
export function pushInd(o) {
  o.s = frameS(o.a);
  o.n = 1;
  const { x0, x1, y0, y1 } = frame(),
    L = 2 * (x1 - x0 + y1 - y0),
    near = o.kind === 'enemy' ? 60 : 34;
  for (const q of IND) {
    const d = Math.abs(q.s - o.s);
    if (q.grp !== o.grp || Math.min(d, L - d) > near) continue;
    q.n++;
    if (o.dist < q.dist) q.dist = o.dist;
    q.lab = q.lab || o.lab;
    q.pulse = q.pulse || o.pulse;
    return;
  }
  IND.push(o);
}
const rank = o => (o.kind === 'marker' ? 0 : o.grp === 'boss' ? 1 : o.kind === 'crate' ? 2 : 3);
const apart = (a, b, g) => a[0] > b[2] + g || a[2] < b[0] - g || a[1] > b[3] + g || a[3] < b[1] - g;
// (two things of the same name, one each side of you, are two arrows)
function keyOf(o, seen) {
  let k = o.grp + (o.id ?? '');
  while (seen.has(k)) k += '+';
  return k;
}
// a place for each, the ones that matter most first
function layInd() {
  const R = [...hudRects()],
    D = hudDomRects(),
    now = performance.now(),
    taken = [], // the arrows' and the names' boxes so far
    ease = 1 - Math.exp(-(now - (IND_WAS.t || 0)) / 70);
  for (const id of ['banner', 'streak'])
    if (D[id]) R.push({ l: D[id].left, t: D[id].top, r: D[id].right, b: D[id].bottom });
  const panels = R.map(q => [q.l, q.t, q.r, q.b]),
    seen = new Set();
  IND.sort((p, q) => rank(p) - rank(q) || p.s - q.s);
  IND_AT.length = 0;
  for (const o of IND) {
    o.txt =
      o.lab || o.n > 1
        ? [o.name, o.n > 1 ? `×${o.n}` : '', o.lab ? o.dist + ' m' : ''].filter(Boolean).join(o.name ? ' ' : ' · ')
        : '';
    o.fs = (o.name ? 10 : 11) * TS();
    ui.font = `600 ${o.fs}px "JetBrains Mono", monospace`;
    const w = o.txt ? ui.measureText(o.txt).width : 0,
      h = o.fs,
      free = (b, g) =>
        b[0] > 2 &&
        b[2] < VW - 2 &&
        b[1] > 2 &&
        b[3] < VH - 2 &&
        taken.every(q => apart(b, q, g)) &&
        panels.every(q => apart(b, q, g)),
      icon = (x, y) => [x - 13, y - 13, x + 13, y + 13],
      // the name: inward of the arrow if it fits there, else under it, over it, or to a side
      name = (x, y) => {
        const cs = Math.cos(o.a),
          sn = Math.sin(o.a);
        for (const [tx, ty] of [
          [x - cs * (16 + w / 2), y - sn * 22],
          [x, y + (y > VH / 2 ? -20 : 20) - (y > VH / 2 ? 0 : -h * 0.3)],
          [x + 20 + w / 2, y],
          [x - 20 - w / 2, y],
          [x, y + (y > VH / 2 ? 24 : -20)],
        ]) {
          const mx = clamp(tx, w / 2 + 6, VW - w / 2 - 6),
            b = [mx - w / 2, ty - h / 2, mx + w / 2, ty + h / 2];
          if (free(b, 3) && apart(b, icon(x, y), 0)) return b;
        }
        return null;
      },
      key = keyOf(o, seen),
      was = IND_WAS.get(key),
      first = was ? Math.sign(was.off) || 1 : 1;
    let at = null,
      bare = null; // (a place for the arrow, but none for its name)
    for (let k = 0; k <= 40 && !at; k++)
      for (const sg of k ? [first, -first] : [1]) {
        const off = sg * k * 10,
          [x, y] = frameAt(o.s + off, R);
        // (not so far round that it no longer points the way)
        if (Math.cos(Math.atan2(y - VH / 2, x - VW / 2) - o.a) < 0.77 || !free(icon(x, y), 1)) continue;
        const b = o.txt ? name(x, y) : null;
        if (o.txt && !b) {
          bare = bare || { x, y, off, b: null };
          if (k > 20) at = bare;
          continue;
        }
        at = { x, y, off, b };
        break;
      }
    at = at || bare;
    if (!at) continue; // (nowhere left for it: the radar has it)
    taken.push(icon(at.x, at.y));
    if (at.b) taken.push(at.b);
    seen.add(key);
    // (it glides to its place; from far off, or if a panel has come up where it was, it's just there)
    const over =
        was &&
        [icon(at.x, at.y), at.b || icon(at.x, at.y)].some(b =>
          panels.some(
            q =>
              !apart(
                b.map((v, i) => v + (i % 2 ? was.y - at.y : was.x - at.x)),
                q,
                0
              )
          )
        ),
      g = was && !over && Math.hypot(was.x - at.x, was.y - at.y) < 260 ? was : { x: at.x, y: at.y };
    o.x = g.x + (at.x - g.x) * ease;
    o.y = g.y + (at.y - g.y) * ease;
    IND_WAS.set(key, { x: o.x, y: o.y, off: at.off });
    o.box = at.b && at.b.map((v, i) => v + (i % 2 ? o.y - at.y : o.x - at.x));
    IND_AT.push({ x: at.x, y: at.y, a: o.a, txt: at.b ? o.txt : '', box: at.b, lost: !!o.txt && !at.b });
  }
  for (const k of IND_WAS.keys()) if (!seen.has(k)) IND_WAS.delete(k);
  IND_WAS.t = now;
}
export function drawInd() {
  const dark = 'rgba(20,24,29,0.85)';
  layInd();
  for (const o of IND) {
    if (o.x === undefined) continue;
    ui.save();
    ui.translate(o.x, o.y);
    ui.rotate(o.a);
    ui.fillStyle = o.col;
    ui.strokeStyle = dark;
    ui.lineWidth = 3;
    ui.lineJoin = 'round';
    if (o.kind === 'enemy') {
      const pu = o.pulse ? 1 + Math.sin(GS.time * 7) * 0.15 : 1;
      ui.scale(pu, pu);
      ui.beginPath();
      ui.moveTo(15, 0);
      ui.lineTo(-8, -10);
      ui.lineTo(-3, 0);
      ui.lineTo(-8, 10);
      ui.closePath();
      ui.stroke();
      ui.fill();
    } else if (o.kind === 'crate') {
      ui.fillRect(-7, -7, 14, 14);
      ui.strokeRect(-7, -7, 14, 14);
      ui.beginPath();
      ui.moveTo(18, 0);
      ui.lineTo(9, -6);
      ui.lineTo(9, 6);
      ui.closePath();
      ui.stroke();
      ui.fill();
    } else {
      ui.beginPath();
      ui.arc(0, 0, 7, 0, TAU);
      ui.stroke();
      ui.fill();
      ui.beginPath();
      ui.moveTo(18, 0);
      ui.lineTo(9, -6);
      ui.lineTo(9, 6);
      ui.closePath();
      ui.stroke();
      ui.fill();
    }
    ui.restore();
    if (!o.box) continue;
    const tx = (o.box[0] + o.box[2]) / 2,
      ty = o.box[3] - o.fs * 0.14;
    ui.font = `600 ${o.fs}px "JetBrains Mono", monospace`;
    ui.textAlign = 'center';
    ui.textBaseline = 'alphabetic';
    ui.lineWidth = 3;
    ui.strokeStyle = dark;
    ui.strokeText(o.txt, tx, ty);
    ui.fillStyle = o.kind === 'enemy' && o.grp !== 'boss' ? '#fff' : o.col;
    ui.fillText(o.txt, tx, ty);
  }
  IND.length = 0;
}
export function drawMarkersUI(toS) {
  {
    const c = rigTarget();
    if (c) {
      const [x, y] = toS(c.x, c.y),
        k = TS(),
        R0 = 30 * k + 2 * k * Math.sin(GS.time * 5);
      ui.lineWidth = 2 * k;
      ui.strokeStyle = 'rgba(255,138,106,0.85)';
      ui.setLineDash([6 * k, 5 * k]);
      ui.beginPath();
      ui.arc(x, y, R0, 0, Math.PI * 2);
      ui.stroke();
      ui.setLineDash([]);
      const lb = `${kn('trap')} · Rig this car`;
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      const w = ui.measureText(lb).width + 14 * k;
      ui.fillStyle = 'rgba(20,24,29,0.75)';
      ui.fillRect(x - w / 2, y - R0 - 24 * k, w, 18 * k);
      ui.fillStyle = '#ffb49a';
      ui.fillText(lb, x, y - R0 - 15 * k);
    }
  } // the car rig picked and a car in reach: which car it goes on, and the key
  const gunR = GS.evac && GS.evac.ride ? GS.evac.ride : riding() && GS.P.ride ? GS.truck.ride : null; // (down off the truck on foot: your own gun, no heat)
  if (gunR && GS.state === 'play') {
    const r = gunR,
      k = TS(),
      x = mouse.x,
      y = mouse.y,
      h = clamp(r.over > 0 ? 1 : r.heat, 0, 1);
    const col =
      r.over > 0
        ? Math.sin(GS.time * 20) > 0
          ? '#ff5a3a'
          : '#ffb07a'
        : h > 0.75
          ? '#ff6a2a'
          : h > 0.45
            ? '#ff9a3a'
            : '#f0b44a';
    if (h > 0.02) jobBar(x, y + 44 * k, h, { col, w: 64, label: r.over > 0 ? 'TOO HOT' : '' });
  } // the gun's heat, as a bar under the sights: it fills as the barrel heats, and flashes when it locks up
  if (GS.obj && GS.obj.type === 'siege' && !GS.obj.done) {
    const k = TS();
    for (const b of GS.obj.bars) {
      if (b.hp >= b.max && !b.broken) continue;
      const [x, y] = toS(b.x, b.y - 26),
        f = b.hp / b.max;
      if (x < 0 || y < 0 || x > VW || y > VH) continue;
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(x - 17 * k, y, 34 * k, 5 * k);
      ui.fillStyle = b.broken ? '#ff5a4a' : f > 0.6 ? '#c8e6a0' : f > 0.3 ? '#ffc04a' : '#ff7a4a';
      ui.fillRect(x - 16 * k, y + 1 * k, 32 * k * Math.max(0.04, f), 3 * k);
    } // each battered board: how much is left of it
    for (const s of GS.obj.civ) {
      if (!(s.hp < s.max)) continue;
      const [x, y] = toS(s.x, s.y + 26),
        f = Math.max(0, s.hp / s.max);
      if (x < 0 || y < 0 || x > VW || y > VH) continue;
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(x - 15 * k, y, 30 * k, 5 * k);
      ui.fillStyle = f > 0.5 ? '#8ef0b8' : f > 0.25 ? '#ffc04a' : '#ff5a4a';
      ui.fillRect(x - 14 * k, y + 1 * k, 28 * k * f, 3 * k);
    } // the survivors you're holding it for: a bar once they're hurt
    const dr = !GS.obj.sealed && GS.obj.bars.find(b => b.door);
    if (dr) {
      const [x, y] = toS(dr.x, dr.y),
        R0 = (24 + 2 * Math.sin(GS.time * 5)) * k;
      ui.lineWidth = 2 * k;
      ui.strokeStyle = 'rgba(255,208,138,0.9)';
      ui.setLineDash([5 * k, 4 * k]);
      ui.beginPath();
      ui.arc(x, y, R0, 0, Math.PI * 2);
      ui.stroke();
      ui.setLineDash([]);
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      const lb = 'Get inside',
        w = ui.measureText(lb).width + 14 * k,
        ly = y + (dr.ny >= 0 ? R0 + 14 * k : -R0 - 14 * k);
      ui.fillStyle = 'rgba(20,24,29,0.78)';
      rr(ui, x - w / 2, ly - 9 * k, w, 18 * k, 9 * k);
      ui.fill();
      ui.fillStyle = '#ffd08a';
      ui.fillText(lb, x, ly);
    } // the door: a ring on it till you're through, and what it's for
    const pr = siegePrompt();
    if (pr) {
      const [x, y] = toS(pr.b.x, pr.b.y + 30);
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      const w = ui.measureText(pr.label).width + 16 * k;
      ui.fillStyle = 'rgba(20,24,29,0.78)';
      rr(ui, x - w / 2, y, w, 20 * k, 10 * k);
      ui.fill();
      ui.fillStyle = pr.jam ? '#ff9a7a' : pr.b.fix > 0 ? '#c8e6a0' : '#f2ead8';
      ui.fillText(pr.label, x, y + 10 * k);
    } // by a board that needs you: what to do
  }
  for (const mk of markerList()) {
    const [bx, by] = toS(mk.x, mk.y);
    ui.font = `600 ${11 * TS()}px "JetBrains Mono", monospace`;
    ui.textAlign = 'center';
    ui.lineWidth = 3;
    ui.strokeStyle = 'rgba(20,24,29,0.85)';
    if (bx > 0 && by > 0 && bx < VW && by < VH) {
      if (mk.far) continue; // (only which way it is: in view, it speaks for itself)
      // (over the head, not on it: a figure stands about 23 units tall, the label sat at 14 and hid the face)
      if (mk.ring) {
        // a ring round it, drawing in on it again and again, and its words bigger: it's wanted now
        const k = TS(),
          u = (GS.time * 1.4) % 1,
          R0 = mk.ring * ZOOM;
        ui.strokeStyle = mk.col;
        ui.lineWidth = 2.5 * k;
        ui.globalAlpha = 0.9;
        ui.setLineDash([9 * k, 6 * k]);
        ui.beginPath();
        ui.arc(bx, by, R0, -Math.PI / 2, Math.PI * (2 * (mk.f ?? 1) - 0.5)); // (f: how much longer it's wanted)
        ui.stroke();
        ui.setLineDash([]);
        ui.globalAlpha = 0.7 * u;
        ui.beginPath();
        ui.arc(bx, by, R0 * (1.6 - 0.6 * u), 0, Math.PI * 2);
        ui.stroke();
        ui.globalAlpha = 1;
        ui.font = `700 ${15 * k}px "JetBrains Mono", monospace`;
        ui.lineWidth = 4;
        ui.strokeStyle = 'rgba(20,24,29,0.9)';
        const [x, y] = safeLabel(mk.label, bx, by - R0 - 12 * k);
        ui.strokeText(mk.label, x, y);
        ui.fillStyle = mk.col;
        ui.fillText(mk.label, x, y);
        continue;
      }
      const lab = mk.on || mk.label, // (in view, some say what to do with them)
        [lx2, ly2] = safeLabel(lab, bx, by - (mk.low ? 30 : 80) * GK * ZOOM); // (a thing lying on the ground: just over it)
      if (mk.f > 0) {
        jobBar(lx2, ly2, mk.f, { label: mk.bar || mk.label, col: mk.col, seg: mk.seg, w: 84 });
        continue;
      } // being done: how far along
      ui.strokeText(lab, lx2, ly2);
      ui.fillStyle = mk.col;
      ui.fillText(lab, lx2, ly2);
      continue;
    }
    pushInd({
      a: Math.atan2(by - VH / 2, bx - VW / 2),
      kind: 'marker',
      grp: 'mk:' + mk.label,
      col: mk.col,
      dist: Math.round(Math.hypot(mk.x - GS.P.x, mk.y - GS.P.y) / 10),
      lab: true,
      name: mk.pct === undefined ? mk.label : `${mk.label} ${mk.pct}%`,
    });
  }
  if (GS.obj && GS.obj.type === 'gen' && GS.obj.hp > 0 && !GS.obj.done) {
    const [bx, by] = toS(GS.obj.x, GS.obj.y);
    if (bx > 0 && by > 0 && bx < VW && by < VH) {
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(bx - 30, by + 26 * GK * ZOOM, 60, 6);
      ui.fillStyle = GS.obj.hp / GS.obj.max > 0.6 ? '#8ef0a0' : GS.obj.hp / GS.obj.max > 0.3 ? '#ffc04a' : '#ff5a4a';
      ui.fillRect(bx - 29, by + 26 * GK * ZOOM + 1, (58 * GS.obj.hp) / GS.obj.max, 4);
    }
  }
  // a cab door one of the dead has hold of: how much longer it holds (game/cab.js)
  for (const d of cabDoors()) {
    const [x, y] = toS(d.x, d.y);
    jobBar(x, y + (d.up ? -34 : 40) * TS(), d.left, {
      label: 'CAB DOOR',
      col: Math.sin(GS.time * 14) > 0 ? '#ff5a4a' : '#ffb07a',
      text: '#ffb07a',
      w: 78,
    });
  }
  const talk = GS.P && GS.P.say ? [GS.P, ...GS.buddies] : GS.buddies.slice(),
    drv = GS.truck && GS.truck.driver;
  if (riding() && GS.truck.bud) talk.push(...GS.truck.bud.filter(b => b.say)); // your people, in the cab
  if (drv && drv.say && (!drv.in || riding())) talk.push(drv); // the driver talks too, in the garage and out of his cab
  if (GS.obj && GS.obj.type === 'siege') talk.push(...GS.obj.civ.filter(s => s.say)); // whoever has a name in the siege house
  const ward = GS.obj && GS.obj.type === 'rescue' && !GS.obj.done && GS.obj.s; // the one you're out there for
  if (ward && (ward.say || ward.down > 0)) talk.push(ward);
  for (const e of GS.enemies) if (e.say && !e.dead) talk.push(e); // and one of yours who has turned
  // what they just said, over their head for a moment (and what you did, over yours). Two people side by side talking
  // at once: the one who spoke first keeps its place, the later line sits above it rather than printed over it
  ui.font = `italic 600 ${12 * TS()}px "JetBrains Mono", monospace`;
  ui.textAlign = 'center';
  ui.lineWidth = 3;
  ui.strokeStyle = 'rgba(20,24,29,0.85)';
  const lh = 16 * TS(),
    placed = [];
  for (const s of talk
    .filter(s => s.say && GS.time >= s.say.t && GS.time < s.say.end)
    .sort((a, b) => a.say.t - b.say.t)) {
    const [qx, qy] = toS(s.x, s.y);
    if (!(qx > 0 && qy > 0 && qx < VW && qy < VH)) continue;
    const t = s.say.txt,
      hw = ui.measureText(t).width / 2 + 8,
      x = clamp(qx, hw, VW - hw); // never cut off at the screen's edge
    let y = Math.max(qy - 88 * GK * ZOOM, s === drv ? 150 : 0); // (above the head: it sat across it, and across you when they stood by you)
    for (let k = 0; k < 6 && placed.some(q => Math.abs(q.x - x) < q.hw + hw && Math.abs(q.y - y) < lh); k++)
      y = Math.min(...placed.filter(q => Math.abs(q.x - x) < q.hw + hw && Math.abs(q.y - y) < lh).map(q => q.y)) - lh;
    placed.push({ x, y, hw });
    ui.globalAlpha = clamp((s.say.end - GS.time) / 0.4, 0, 1) * clamp((GS.time - s.say.t) / 0.12, 0, 1);
    ui.fillStyle = 'rgba(20,24,29,0.55)'; // a dark backing, so it reads over whatever is behind it
    ui.fillRect(x - hw + 2, y - lh * 0.8, hw * 2 - 4, lh * 1.05);
    ui.strokeText(t, x, y);
    ui.fillStyle = '#e8eef0';
    ui.fillText(t, x, y);
    ui.globalAlpha = 1;
  }
  // one of yours who has bled out: how long before they get up, and that it's you who can stop it; by day, that it's
  // your choice (actors/turned.js)
  for (const s of GS.fallen || []) {
    if (!lying(s)) continue;
    const [bx, by] = toS(s.x, s.y);
    if (bx < 0 || by < 0 || bx > VW || by > VH) continue;
    const nm = nameOf(s).toUpperCase(),
      night = GS.nightLive && !GS.nightDone;
    jobBar(bx, by + 95 * GK * ZOOM + 8 * TS(), night ? s.turnT / TURN.lie : 0, {
      label: night ? `${nm} IS TURNING · SHOOT` : `${nm} · SHOOT, OR THEY WILL GET UP`,
      col: Math.sin(GS.time * 8) > 0 ? '#ff5a4a' : '#c23a2e',
      text: '#ff8a7a',
      w: 84,
    });
  }
  // and one who got up: whose face that is
  for (const e of GS.enemies)
    if (e.was && !e.dead && e.emerge >= 1) {
      const [bx, by] = toS(e.x, e.y);
      if (bx > 0 && by > 0 && bx < VW && by < VH) budTag({ nm: nameOf(e.was), down: 1 }, bx, by + 26 * GK * ZOOM + 15);
    }
  for (const s of talk) {
    if (s === GS.P || s.driver || (!GS.buddies.includes(s) && !(s === ward && s.down > 0))) continue;
    if (!(s.hp < s.max) && !(s.down > 0)) continue;
    const [bx, by] = toS(s.x, s.y);
    if (bx < 0 || by < 0 || bx > VW || by > VH) continue; // your people: a bar only once they are hurt
    if (s.down > 0) {
      const up = s.rev > 0 && (d2(s.x, s.y, GS.P.x, GS.P.y) < HELP * HELP || tending(s)),
        nm = (s.nm || (s === ward ? 'Survivor' : 'Backup')).toUpperCase();
      jobBar(bx, by + 50 * GK * ZOOM + 8 * TS(), up ? s.rev : s.down / (s.downMax || 12), {
        label: up ? `HELPING ${nm} UP` : `${nm} IS DOWN`,
        col: up ? '#8ef0b8' : Math.sin(GS.time * 8) > 0 ? '#ff5a4a' : '#c23a2e',
        text: up ? '#8ef0b8' : '#ff8a7a',
        w: 84,
      }); // how long they have; or, being helped, how far along
      continue;
    }
    ui.fillStyle = 'rgba(20,24,29,0.8)';
    ui.fillRect(bx - 18, by + 26 * GK * ZOOM, 36, 5);
    ui.fillStyle = s.hp / s.max >= 0.5 ? '#8ef0b8' : '#ffc04a';
    ui.fillRect(bx - 17, by + 26 * GK * ZOOM + 1, (34 * s.hp) / s.max, 3);
    budTag(s, bx, by + 26 * GK * ZOOM + 15);
  }
  if (GS.obj && GS.obj.type === 'rescue' && GS.obj.s.hp > 0 && GS.obj.s.hp < GS.obj.s.max && !GS.obj.done) {
    const [bx, by] = toS(GS.obj.s.x, GS.obj.s.y);
    if (bx > 0 && by > 0 && bx < VW && by < VH) {
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(bx - 22, by + 26 * GK * ZOOM, 44, 5);
      ui.fillStyle = '#8ef0b8';
      ui.fillRect(bx - 21, by + 26 * GK * ZOOM + 1, (42 * GS.obj.s.hp) / GS.obj.s.max, 3);
    }
  }
  drawRainUI();
}
/* ---------- menu: districts + infection ---------- */

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GK, PEOPLE, TILT } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { SOFT3, clamp } from '../core/util.js';
import { TS, TSH } from '../core/settings.js';
import { LIGHT_FS, LIGHT_VS, SHADOW_FS, SPRITE_FS, SPRITE_VS, gl, glc, hasCBF, soon, uic } from './gl.js';
import { FS_VS } from './bake.js';
import { COMP_FS, DOWN_FS, FINAL_FS, LSH_FS, UP_FS } from './post.js';
import { R } from './atlas.js';
export let P_SPRITE, P_SHADOW, P_LIGHT, P_COMP, P_DOWN, P_UP, P_FINAL, P_LSH;
export let emptyVAO;

export function makeTex(w, h, hdr) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (hdr && hasCBF) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
export function makeRT(w, h, texs, depth = false) {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  let rb = null;
  if (depth) {
    rb = gl.createRenderbuffer(); // (for the 3D figures among themselves: fig3d.js)
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  }
  return { fb, w, h, texs, rb };
}
function freeRT(rt) {
  if (!rt) return;
  gl.deleteFramebuffer(rt.fb);
  rt.texs.forEach(t => gl.deleteTexture(t));
  if (rt.rb) gl.deleteRenderbuffer(rt.rb);
}

export let VW, VH, RW, RH, ZOOM, viewW, viewH;
// the camera closer in than the game's own view, by k (the title screen's: ui/menu.js); 1 everywhere else
let ZOOM0 = 1,
  ZK = 1;
export function zoomK(k) {
  if (k === ZK) return;
  ZK = k;
  ZOOM = ZOOM0 * ZK;
  viewW = VW / ZOOM;
  viewH = VH / ZOOM;
}
export let rtScene, rtShadow, rtLight, rtComp, bloomRTs, rtFlash, rtLampSh;
let rtMist, rtHalf;
const MIST_DIV = 8; // (softly)
let GFX; // Ultra: the full shading; Balanced: no edge shading, fewer pixels, for weaker laptops
export let gfxPreset;
export let DEVICE_RENDER_CAP; // render at the screen's own pixel density (no forced supersampling on ordinary monitors); the pixel budget bounds GPU memory
export function resize() {
  VW = window.innerWidth;
  VH = window.innerHeight;
  if (typeof GS.meta !== 'undefined' && GS.meta) {
    document.documentElement.style.setProperty('--ts', TS());
    document.documentElement.style.setProperty('--tsh', TSH());
  }
  const gp = gfxPreset();
  const rs = Math.min(GS.rsCap, gp.dpr, Math.sqrt(gp.pixels / Math.max(1, VW * VH))); // quality preset cap, with adaptive downscaling on slow hardware
  RW = Math.max(2, Math.round(VW * rs));
  RH = Math.max(2, Math.round(VH * rs));
  glc.width = RW;
  glc.height = RH;
  const ud = Math.min(window.devicePixelRatio || 1, 2);
  uic.width = Math.round(VW * ud);
  uic.height = Math.round(VH * ud);
  ZOOM0 = clamp(Math.min(VW / 1.5, VH) / 337, 1, 4.5); // about 30 m of street across the screen, whatever its size: people life size, and big enough to read
  ZOOM = ZOOM0 * ZK;
  viewW = VW / ZOOM;
  viewH = VH / ZOOM;
  const gk = RW + 'x' + RH + ':' + gp.lightDiv + ':' + gp.bloomLevels;
  if (rtScene && resize.key === gk) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return;
  }
  resize.key = gk; // nothing would change: keep the render targets instead of rebuilding them all
  [rtScene, rtShadow, rtFlash, rtLampSh, rtLight, rtComp, rtMist, rtHalf, ...bloomRTs].forEach(freeRT);
  rtScene = makeRT(RW, RH, [makeTex(RW, RH, false), makeTex(RW, RH, true), makeTex(RW, RH, false)], true);
  const hw = Math.max(2, RW >> 1),
    hh = Math.max(2, RH >> 1);
  rtShadow = makeRT(hw, hh, [makeTex(hw, hh, false)]);
  rtFlash = makeRT(hw, hh, [makeTex(hw, hh, true)]);
  rtLampSh = makeRT(hw, hh, [makeTex(hw, hh, false)]); // what the street lamps' light is kept off: the shadows of whoever stands under them
  const mw = Math.max(2, Math.ceil(RW / MIST_DIV)),
    mh = Math.max(2, Math.ceil(RH / MIST_DIV));
  rtMist = hasCBF
    ? makeRT(
        mw,
        mh,
        [0, 1, 2].map(() => makeTex(mw, mh, true))
      )
    : null;
  rtHalf = hasCBF
    ? makeRT(
        hw,
        hh,
        [0, 1, 2].map(k => makeTex(hw, hh, k === 1))
      )
    : null;
  const lightDiv = gp.lightDiv,
    lw = Math.max(2, Math.ceil(RW / lightDiv)),
    lh = Math.max(2, Math.ceil(RH / lightDiv));
  rtLight = makeRT(lw, lh, [makeTex(lw, lh, true)]);
  rtComp = makeRT(RW, RH, [makeTex(RW, RH, true)]);
  bloomRTs = [];
  let bw = RW >> 1,
    bh = RH >> 1;
  for (let i = 0; i < gp.bloomLevels && bw >= 4 && bh >= 4; i++) {
    bloomRTs.push(makeRT(bw, bh, [makeTex(bw, bh, true)]));
    bw >>= 1;
    bh >>= 1;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

/* ---------- Sprite batch ---------- */
let MAXQ, FPV, vdata;
let vAt = 0; // quads into its buffer the next batch goes
let sVAO;
let sVBO;
let idx;
let sIBO;
let bAdd;
let SHX, SHY, SHH;
export let SUNV; // the way the moon's shadows fall, for each unit of height
const MOONLIGHT = { v: [0.75, 0.95], from: [-0.48, -0.56, 0.68] }, // over your left shoulder
  SUNLIGHT = { v: [-1.75, 0.3], from: [0.84, -0.14, 0.42] }; // (just up, in the east: long shadows)
let LIT = MOONLIGHT;
// the end: the sun's light, not the moon's (world/weather.js, once the moon's has gone out of the sky)
export function sunLit(on) {
  LIT = on ? SUNLIGHT : MOONLIGHT;
  SUNV = LIT.v;
}
export const lightFrom = () => LIT.from;
// everything drawn from here on scaled about (x, y) by k (1: as drawn): a figure painted at the pictures' size, drawn at
// its true size in the world
let PK = 1,
  PX = 0,
  PY = 0,
  inPK = false;
export function scaleAbout(x, y, k) {
  PX = x;
  PY = y;
  PK = k;
}
// draws fn(...a) scaled about (x, y) by k; inside another scaling it is already the size it should be
export const scaleNow = () => PK; // how much smaller what's drawn now is than its picture (scaled)
export function scaled(x, y, k, fn, ...a) {
  if (PK !== 1 || k === 1) return fn(...a);
  scaleAbout(x, y, k);
  try {
    return fn(...a);
  } finally {
    PK = 1;
  }
}
export function setH(h) {
  h *= PK;
  SHX = SUNV[0] * h;
  SHY = SUNV[1] * h;
  SHH = h;
}
// what's drawn from here on is a roof: the picture's alpha is left empty where it lies, and the lights down on the
// ground leave it alone (gl.js LIGHT_FS). Your torch, let in at a shop's door, shone its shape on top of the shop
let roofing = false;
export function onRoof(on) {
  flush();
  roofing = on;
}
export function bset(a, e, n, add) {
  if (a !== GS.bTexA || e !== GS.bTexE || n !== GS.bTexN || add !== bAdd) {
    flush();
    GS.bTexA = a;
    GS.bTexE = e;
    GS.bTexN = n;
    bAdd = add;
  }
}
// what's drawn next has a soft hole in it: at (x, y) on the ground, r across, k of it gone. Flush before and after
export function hole(x, y, r, k) {
  const px = RW / viewW;
  gl.uniform4f(P_SPRITE.u.uHole, (x - GS.camX) * px, RH - ((y - GS.camY) * RH) / viewH, r * px, k);
}
// the 3D figures waiting to be drawn go down before the next picture does, and not before: something that turns out to
// draw no picture at all (a wall that is part of a house, a lamp post in 3D) leaves them waiting, for one call to draw
// the lot (fig3d.js: figWait)
let figs = null;
export const figsFirst = f => void (figs = f);
export function flush() {
  if (figs) figs();
  if (!GS.qn) return;
  gl.bindVertexArray(sVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, sVBO);
  // written on after the last batch, not over it: the card may still be drawing that one, and would have to be waited for.
  // At the end of the buffer, a fresh one
  if (vAt + GS.qn > MAXQ) {
    gl.bufferData(gl.ARRAY_BUFFER, vdata.byteLength, gl.DYNAMIC_DRAW);
    vAt = 0;
  }
  gl.bufferSubData(gl.ARRAY_BUFFER, vAt * 4 * FPV * 4, vdata, 0, GS.qn * 4 * FPV);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, GS.bTexA);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, GS.bTexE);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, GS.bTexN);
  if (GS.curProg === P_SPRITE) {
    gl.uniform1f(P_SPRITE.u.uAdd, bAdd ? 1 : 0);
    if (bAdd) gl.blendFunc(gl.ONE, gl.ONE);
    else if (roofing) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  gl.drawElements(gl.TRIANGLES, GS.qn * 6, gl.UNSIGNED_SHORT, vAt * 12);
  vAt += GS.qn;
  GS.qn = 0;
}
// what draw() draws into the scene, soft and laid many times over the whole of it (banks of mist), worked out an eighth
// the size and laid on once: each layer at full size has the card read and write every pixel of the screen three times
// over. The three buffers hold what laying them one on another comes to, so once is the same
export function softly(draw) {
  if (!rtMist) return draw();
  flush();
  const A = GS.bTexA,
    E = GS.bTexE,
    N = GS.bTexN,
    add = bAdd,
    g = [GS.gA, GS.gT, GS.gR, GS.gG, GS.gB];
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtMist.fb);
  gl.viewport(0, 0, rtMist.w, rtMist.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  draw();
  flush();
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fb);
  gl.viewport(0, 0, RW, RH);
  bset(...rtMist.texs, false);
  GS.gA = GS.gT = GS.gR = GS.gG = GS.gB = 1;
  WHOLE.w = viewW;
  WHOLE.h = viewH;
  quad(WHOLE, GS.camX + viewW / 2, GS.camY + viewH / 2, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0);
  [GS.gA, GS.gT, GS.gR, GS.gG, GS.gB] = g;
  bset(A, E, N, add);
}
// the same for fire and smoke, worked out half the size: they're soft, and each pixel of them is a walk through the whole
// depth of it. Only the part of the view they're in, x0..x1 and y0..y1 in the world, is cleared and laid on
export function atHalf([x0, y0, x1, y1], draw) {
  if (!rtHalf) return draw();
  const { w, h, fb, texs } = rtHalf,
    // (whole pixels of the small picture)
    a = clamp(Math.floor(((x0 - GS.camX) / viewW) * w) - 1, 0, w),
    c = clamp(Math.ceil(((x1 - GS.camX) / viewW) * w) + 1, 0, w),
    t = clamp(Math.floor(((y0 - GS.camY) / viewH) * h) - 1, 0, h),
    b = clamp(Math.ceil(((y1 - GS.camY) / viewH) * h) + 1, 0, h);
  if (c <= a || b <= t) return;
  flush();
  const A = GS.bTexA,
    E = GS.bTexE,
    N = GS.bTexN,
    add = bAdd;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.viewport(0, 0, w, h);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(a, h - b, c - a, b - t);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  draw();
  gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fb);
  gl.viewport(0, 0, RW, RH);
  bset(...texs, false);
  Object.assign(HALF_VIEW, { u0: a / w, u1: c / w, v0: 1 - t / h, v1: 1 - b / h });
  HALF_VIEW.w = ((c - a) / w) * viewW;
  HALF_VIEW.h = ((b - t) / h) * viewH;
  quad(
    HALF_VIEW,
    GS.camX + ((a + c) / 2 / w) * viewW,
    GS.camY + ((t + b) / 2 / h) * viewH,
    0,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    0
  );
  flush();
  bset(A, E, N, add);
}
const HALF_VIEW = { u0: 0, u1: 1, v0: 1, v1: 0, w: 0, h: 0 };
const WHOLE = { u0: 0, u1: 1, v0: 1, v1: 0, w: 0, h: 0 }; // (the view, upside down as the card keeps it)
let CX, CY;
// the lamp the current lamp shadows are thrown from: [x, y, height of its head] (the live 3D bosses throw theirs)
export const lampNow = () => [LSX, LSY, LSH];
let LSX = 0,
  LSY = 0,
  LSH = 120;
const LSMAX = 120 * PEOPLE; // no lamp shadow runs longer than this
// the lamp the next shadows are thrown from (SHMODE 4): where its head is, and how high
export function lampFrom(x, y, h) {
  LSX = x;
  LSY = y;
  LSH = h;
}
let CULL = null; // a box of the world to draw into instead of the screen (painting remains into the ground): [x0, y0, x1, y1]
export function cullBox(b) {
  CULL = b;
}
export const inking = () => INK;
let INK = false; // everything drawn comes out as its black silhouette (a shadow painted with the picture's own shapes)
export function inkMode(on) {
  INK = on;
}
// the rim light on figures (draw-enemies.js sets it round each zombie): how strongly their silhouettes catch the night
// a pictured figure seen at the camera's tilt: each part drawn up the screen by its height (setH), so it stands up
// like the 3D ones (core/scale.js: TILT; a picture's heights run about a third of a 3D figure's)
let FT = 0;
export const figTilt = on => (FT = on ? TILT / 0.3 : 0);
export let RIM = 0;
export const setRim = k => (RIM = k);
// how wet what's drawn is, 1 as painted: drying, it shines less and lies flatter (blood: remains.js)
let DAMP = 1;
export const setDamp = k => void (DAMP = k);
const GLOWA = 1 / 256;
export function quad(r, x, y, rot, sx, sy, tr, tg, tb, ta, er, eg, eb, ef) {
  if (PK !== 1 && !inPK) {
    inPK = true;
    quad(r, PX + (x - PX) * PK, PY + (y - PY) * PK, rot, sx * PK, sy * PK, tr, tg, tb, ta, er, eg, eb, ef);
    inPK = false;
    return;
  }
  if (GS.SHMODE === 2) {
    // flashlight shadows: smear each silhouette away from the light, longer the further it stands
    const dx = x - GS.FLX,
      dy = y - GS.FLY,
      d = Math.hypot(dx, dy) || 1;
    if (d > 760 * GK || SHH < 1) return;
    const off = Math.min(SHH * (0.55 + d / (150 * GK)), SHH + 30 * GK); // (the torch reaches as far as the people are big: core/scale.js); never a ghost metres long down the beam
    GS.SHMODE = 3;
    for (const k of SOFT3)
      quad(
        r,
        x + (dx / d) * off * k,
        y + (dy / d) * off * k,
        rot,
        sx,
        sy,
        tr,
        tg,
        tb,
        ta * (1.15 - k * 0.3),
        er,
        eg,
        eb,
        ef
      );
    GS.SHMODE = 2;
    return;
  }
  if (GS.SHMODE === 4) {
    // a street lamp's shadow: each part of a figure smeared away from the lamp, as far as its height throws it. The
    // head goes furthest and is narrowest, the body less far and wider: a shadow with shoulders, thinning to its tip
    if (SHH < 1) return;
    const dx = x - LSX,
      dy = y - LSY,
      d = Math.hypot(dx, dy) || 1,
      off = Math.min(LSMAX, (SHH * d) / Math.max(34 * PEOPLE, LSH - SHH)),
      n = Math.min(10, Math.ceil(off / (8 * PK)));
    if (off < 6 * PK) return; // right under the lamp: nothing to throw
    GS.SHMODE = 3;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      if (off * k < 9 * PK && i < n) continue; // not on top of the figure itself: its shadow starts where it stops
      quad(
        r,
        x + (dx / d) * off * k,
        y + (dy / d) * off * k,
        rot,
        sx,
        sy,
        tr,
        tg,
        tb,
        ta * (1.15 - 0.35 * k),
        er,
        eg,
        eb,
        ef
      );
    }
    GS.SHMODE = 4;
    return;
  }
  if (FT && !GS.SHMODE) y -= SHH * FT;
  if (GS.SHMODE === 3) ta *= GS.SHS;
  else if (GS.SHMODE) {
    x += SHX;
    y += SHY;
    ta *= GS.SHS;
  }
  if (ta === 0 && er + eg + eb > 0 && !GS.SHMODE && !INK) {
    // a glow with nothing under it (a lamp's flare, a moth): only its light is added. The shader scales what a quad gives
    // off by how solid it is, so it goes in all but clear, and that much brighter
    ta = GLOWA;
    er /= GLOWA;
    eg /= GLOWA;
    eb /= GLOWA;
  }
  ta *= GS.gA;
  if (INK) tr = tg = tb = er = eg = eb = ef = 0;
  else if (RIM && !GS.SHMODE && !(ef > 0)) ef = -RIM; // a figure: its edge lit (gl.js), unless it's flashing from a hit
  tr *= GS.gT * GS.gR;
  tg *= GS.gT * GS.gG;
  tb *= GS.gT * GS.gB;
  if (ta < GLOWA * 0.02 || (ta <= 0.002 && er + eg + eb < 1)) return;
  const hw = r.w * sx * 0.5,
    hh = r.h * sy * 0.5,
    ext = Math.abs(hw) + Math.abs(hh);
  if (CULL) {
    if (x + ext < CULL[0] || x - ext > CULL[2] || y + ext < CULL[1] || y - ext > CULL[3]) return;
  } else if (x + ext < GS.camX || x - ext > GS.camX + viewW || y + ext < GS.camY || y - ext > GS.camY + viewH) return;
  if (figs) figs();
  if (GS.qn >= MAXQ) flush();
  const c = Math.cos(rot),
    s = Math.sin(rot),
    fx = sx < 0 ? -DAMP : DAMP,
    fy = sy < 0 ? -DAMP : DAMP;
  let o = GS.qn * 4 * FPV;
  for (let i = 0; i < 4; i++) {
    const lx = CX[i] * hw,
      ly = CY[i] * hh;
    vdata[o++] = x + lx * c - ly * s;
    vdata[o++] = y + lx * s + ly * c;
    vdata[o++] = i === 1 || i === 2 ? r.u1 : r.u0;
    vdata[o++] = i >= 2 ? r.v1 : r.v0;
    vdata[o++] = tr;
    vdata[o++] = tg;
    vdata[o++] = tb;
    vdata[o++] = ta;
    vdata[o++] = er;
    vdata[o++] = eg;
    vdata[o++] = eb;
    vdata[o++] = ef;
    vdata[o++] = c;
    vdata[o++] = s;
    vdata[o++] = fx;
    vdata[o++] = fy;
  }
  GS.qn++;
}
// the sun's (or the moon's) shadow of something as tall as h with straight sides, standing on x0..x1, y0..y1: all the
// ground from its foot to where its top's shadow lies, in one piece. (Only the shadow of its top was laid down, tile by
// tile: at dawn, with the sun low, a house threw squares on the grass, with steps down their sides and light between)
export function slabShadow(x0, y0, x1, y1, h) {
  setH(h);
  const dx = SHX,
    dy = SHY,
    a = GS.SHS * GS.gA,
    put = (...p) => {
      let lx = 1e9,
        hx = -1e9,
        ly = 1e9,
        hy = -1e9;
      for (const [x, y] of p) {
        lx = Math.min(lx, x);
        hx = Math.max(hx, x);
        ly = Math.min(ly, y);
        hy = Math.max(hy, y);
      }
      if (hx < GS.camX || lx > GS.camX + viewW || hy < GS.camY || ly > GS.camY + viewH) return;
      if (figs) figs();
      if (GS.qn >= MAXQ) flush();
      const r = R.pixel,
        u = (r.u0 + r.u1) / 2,
        v = (r.v0 + r.v1) / 2;
      let o = GS.qn * 4 * FPV;
      for (const [x, y] of p) {
        vdata.fill(0, o, o + FPV);
        vdata[o] = x;
        vdata[o + 1] = y;
        vdata[o + 2] = u;
        vdata[o + 3] = v;
        vdata[o + 7] = a;
        vdata[o + 12] = vdata[o + 14] = vdata[o + 15] = 1;
        o += FPV;
      }
      GS.qn++;
    };
  put([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  put([x0 + dx, y0 + dy], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x0 + dx, y1 + dy]);
  // and what lies between, from corner to corner across the light's way
  const up = dx * dy > 0,
    [ax, bx] = up ? [x1, x0] : [x0, x1];
  put([ax, y0], [bx, y1], [bx + dx, y1 + dy], [ax + dx, y0 + dy]);
}
// the quad just laid down (n: how many there were before it) darkened by its corners: top left, top right, bottom right,
// bottom left. For a stain that runs on over the pieces a wall is made of
export function shadeLast(n, k) {
  if (GS.qn !== n + 1) return;
  for (let i = 0; i < 4; i++) for (let c = 4; c < 7; c++) vdata[(n * 4 + i) * FPV + c] *= k[i];
}
export function lineQ(x0, y0, x1, y1, w, tr, tg, tb, ta, er, eg, eb, ef, reg) {
  const r = reg || R.limb,
    dx = x1 - x0,
    dy = y1 - y0,
    L = Math.hypot(dx, dy);
  if (L < 0.01) return;
  quad(
    r,
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    Math.atan2(dy, dx),
    (L + w * 0.7) / r.w,
    w / r.h,
    tr,
    tg,
    tb,
    ta,
    er,
    eg,
    eb,
    ef
  );
}
/* ---------- Lights ---------- */
export let MAXL, ldata;
export let lVAO;
let cornerBuf;
export let lVBO;
// a street lamp's light: kept at the front of the list, so the lamps are lit first, their shadows taken out of
// them, and every other light (your torch, muzzle flashes, fire) added after, untouched
export function addLampLight(x, y, r, cr, cg, cb, occ = 0) {
  const n = GS.ln;
  addLight(x, y, r, cr, cg, cb, occ); // occ: its row in the wall table, plus one (lampocc.js). A lamp has no beam, so the direction slot is free
  if (GS.ln === n) return;
  const a = (GS.lnL || 0) * 8,
    b = n * 8;
  if (a !== b)
    for (let i = 0; i < 8; i++) {
      const t = ldata[a + i];
      ldata[a + i] = ldata[b + i];
      ldata[b + i] = t;
    }
  GS.lnL = (GS.lnL || 0) + 1;
}
export function addLight(x, y, r, cr, cg, cb, dir = 0, cw = 0) {
  if (GS.ln >= MAXL || x + r < GS.camX || x - r > GS.camX + viewW || y + r < GS.camY || y - r > GS.camY + viewH) return;
  let o = GS.ln * 8;
  ldata[o++] = x;
  ldata[o++] = y;
  ldata[o++] = r;
  ldata[o++] = dir;
  ldata[o++] = cr;
  ldata[o++] = cg;
  ldata[o++] = cb;
  ldata[o++] = cw;
  GS.ln++;
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  soon(SPRITE_VS, SPRITE_FS, q => (P_SPRITE = q), null, 3);
  soon(SPRITE_VS, SHADOW_FS, q => (P_SHADOW = q));
  soon(LIGHT_VS, LIGHT_FS, q => (P_LIGHT = q));
  soon(FS_VS, COMP_FS, q => (P_COMP = q));
  soon(FS_VS, DOWN_FS, q => (P_DOWN = q));
  soon(FS_VS, UP_FS, q => (P_UP = q));
  soon(FS_VS, FINAL_FS, q => (P_FINAL = q));
  soon(FS_VS, LSH_FS, q => (P_LSH = q));
  emptyVAO = gl.createVertexArray();
  VW = 1;
  VH = 1;
  RW = 1;
  RH = 1;
  ZOOM = 1;
  viewW = 1;
  viewH = 1;
  rtScene = undefined;
  rtShadow = undefined;
  rtLight = undefined;
  rtComp = undefined;
  bloomRTs = [];
  rtFlash = null;
  rtLampSh = null;
  GFX = {
    ultra: { dpr: 1.5, pixels: 3.7e6, lightDiv: 4, bloomLevels: 6, bloom: 0.6, ash: 90, cav: 1, lsh: 16 },
    balanced: { dpr: 1, pixels: 2.1e6, lightDiv: 4, bloomLevels: 5, bloom: 0.56, ash: 45, cav: 0, lsh: 6 },
  };
  gfxPreset = () =>
    GFX[
      GS.lite || (typeof GS.meta !== 'undefined' && GS.meta && GS.meta.hud && GS.meta.hud.gfx === 'balanced')
        ? 'balanced'
        : 'ultra'
    ];
  DEVICE_RENDER_CAP = Math.min(window.devicePixelRatio || 1, 2);
  GS.RS_MAX = Math.min(DEVICE_RENDER_CAP, gfxPreset().dpr);
  GS.rsCap = GS.RS_MAX;
  GS.rsUp = 0;
  GS.rsDropT = 0;
  GS.rzT = 0;
  MAXQ = 16000;
  FPV = 16;
  vdata = new Float32Array(MAXQ * 4 * FPV);
  GS.qn = 0;
  sVAO = gl.createVertexArray();
  gl.bindVertexArray(sVAO);
  sVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sVBO);
  gl.bufferData(gl.ARRAY_BUFFER, vdata.byteLength, gl.DYNAMIC_DRAW);
  [
    [0, 2, 0],
    [1, 2, 2],
    [2, 4, 4],
    [3, 4, 8],
    [4, 4, 12],
  ].forEach(([loc, size, off]) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, FPV * 4, off * 4);
  });
  idx = new Uint16Array(MAXQ * 6);
  for (let i = 0; i < MAXQ; i++) {
    const v = i * 4,
      o = i * 6;
    idx[o] = v;
    idx[o + 1] = v + 1;
    idx[o + 2] = v + 2;
    idx[o + 3] = v;
    idx[o + 4] = v + 2;
    idx[o + 5] = v + 3;
  }
  sIBO = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sIBO);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  GS.bTexA = null;
  GS.bTexE = null;
  GS.bTexN = null;
  bAdd = false;
  GS.camX = 0;
  GS.camY = 0;
  GS.curProg = P_SPRITE;
  GS.SHMODE = false;
  SHX = 0;
  SHY = 0;
  SHH = 0;
  GS.FLX = 0;
  GS.FLY = 0;
  GS.NOHERO = false;
  GS.SHS = 0.6;
  GS.gT = 1;
  GS.gA = 1;
  GS.gR = 1;
  GS.gG = 1;
  GS.gB = 1;
  sunLit(false);
  CX = [-1, 1, 1, -1];
  CY = [-1, -1, 1, 1];
  MAXL = 128;
  ldata = new Float32Array(MAXL * 8);
  GS.ln = 0;
  lVAO = gl.createVertexArray();
  gl.bindVertexArray(lVAO);
  cornerBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  lVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, lVBO);
  gl.bufferData(gl.ARRAY_BUFFER, ldata.byteLength, gl.DYNAMIC_DRAW);
  [1, 2].forEach((loc, i) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, i * 16);
    gl.vertexAttribDivisor(loc, 1);
  });
  gl.bindVertexArray(null);
}

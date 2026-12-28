/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The parachute of a supply drop: one piece of cloth from the moment it's pulled out till it lies on the street. In the
// air it's a dome of gores, filling, breathing, leaning over its load; when the load is down the air goes out of it, and
// from there it's cloth that falls (points held together by its threads): it tips over with the wind, folds up over
// itself, over the crate if it comes down on it, and lies as it fell. (It was a flat picture seen from straight above,
// squashed, that faded into another picture, of cloth on the ground.)
import { GS } from '../core/gs.js';
import { TILT } from '../core/scale.js';
import { TAU, clamp, lerp } from '../core/util.js';
import { gl, program } from './gl.js';
import { flush, lineQ, viewH, viewW } from './sprites.js';
import { R } from './atlas.js';

const GORES = 16,
  PER = 3, // points across a gore
  N = GORES * PER,
  RINGS = 11, // from the vent in its crown to its hem
  NV = N * RINGS,
  RAD = 38, // its radius, open
  LINES = 118, // from the hem's height down to its load
  STEP = 1 / 120,
  VENT = 0.09;
const at = (r, s) => r * N + ((s + N) % N);
// the open canopy at ring r, side s: how far out and how high over its hem, and how much a gore bellies there
const shape = (r, s, op, breathe) => {
  const v = VENT + (1 - VENT) * (r / (RINGS - 1)),
    th = v * 1.42,
    g = Math.abs(Math.sin((s / PER) * Math.PI)), // 0 on a tape, 1 in the middle of a gore
    open = clamp(op, 0.1, 1.2),
    rad = RAD * (Math.sin(th) / Math.sin(1.42)) * open * (1 + breathe * v) * (1 + g * 0.07 * v),
    dome = RAD * 0.66 * (Math.cos(th) - Math.cos(1.42)) + g * v * v * 2.4,
    sock = RAD * 1.5 * (1 - v); // (not yet open: a long sock of it, streaming up)
  return [rad, lerp(sock, dome, clamp((open - 0.1) / 0.75, 0, 1))];
};
// its threads: which points hold together, how far apart, how stiffly
let SEWN = null;
function threads() {
  if (SEWN) return SEWN;
  const P = [];
  for (let r = 0; r < RINGS; r++)
    for (let s = 0; s < N; s++) {
      const [q, z] = shape(r, s, 1, 0),
        a = (s / N) * TAU;
      P.push([Math.cos(a) * q, Math.sin(a) * q, z]);
    }
  const L = [],
    add = (i, j, k) => L.push(i, j, Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]), k);
  for (let r = 0; r < RINGS; r++)
    for (let s = 0; s < N; s++) {
      add(at(r, s), at(r, s + 1), 1);
      if (r < RINGS - 1) {
        add(at(r, s), at(r + 1, s), 1);
        add(at(r, s), at(r + 1, s + 1), 0.35);
        add(at(r, s + 1), at(r + 1, s), 0.35);
      }
      // (and it doesn't fold as sharp as you like: a stiff, coated cloth)
      if (r < RINGS - 2) add(at(r, s), at(r + 2, s), 0.5);
      if (r > 2) add(at(r, s), at(r, s + 2), 0.35);
    }
  return (SEWN = new Float32Array(L));
}
const KEPT = new WeakMap(); // each drop's cloth
const clothOf = c => {
  let k = KEPT.get(c);
  if (!k) {
    k = {
      P: new Float32Array(NV * 3), // where each point is
      Q: new Float32Array(NV * 3), // and was
      n: new Float32Array(NV * 3),
      t: 0,
      last: GS.time,
      slack: 0,
      acc: 0,
      top: 999,
      off: 0,
      seed: (c.x * 7.31 + c.y * 3.17) % 50,
    };
    KEPT.set(c, k);
  }
  return k;
};
const size = c => (c.gun ? 1.12 : 1);
// the ring its lines run down to, over the load (world: x, y and how high; the load is drawn as far up the screen as
// it has yet to fall, so its height is that much over the tilt)
const ringAt = c => [c.x + (c.sx || 0), c.y + (c.sy || 0), (c.z || 0) / TILT + 15];

// ---- in the air ----
function aloft(c, k) {
  const dep = c.dep ?? 1,
    op = dep >= 1 ? 1 : 0.1 + 0.9 * (1 - Math.pow(1 - dep, 3)) + Math.sin(dep * Math.PI) * 0.12,
    br = Math.sin(c.t * 3.1 + (c.ph || 0)) * 0.03 * dep,
    [x, y, z] = ringAt(c),
    S = size(c),
    // it hangs back over its load as the load swings under it
    ax = -(c.sx || 0) / LINES,
    ay = -(c.sy || 0) / LINES,
    up = LINES * (0.6 + 0.4 * dep) * S,
    rot = c.rot || 0;
  for (let r = 0; r < RINGS; r++)
    for (let s = 0; s < N; s++) {
      const a = (s / N) * TAU + rot,
        w = Math.sin(c.t * 4.3 + a * 2 + k.seed) * 0.012 + Math.sin(c.t * 6.7 - a * 3) * 0.008, // (its hem, never still)
        [q, h] = shape(r, s, op, br + (w * r) / RINGS),
        i = at(r, s) * 3,
        lx = Math.cos(a) * q * S,
        ly = Math.sin(a) * q * S,
        lz = up + h * S;
      k.Q[i] = k.P[i];
      k.Q[i + 1] = k.P[i + 1];
      k.Q[i + 2] = k.P[i + 2];
      // (leaned over: the small angles do)
      k.P[i] = x + lx + ax * lz;
      k.P[i + 1] = y + ly + ay * lz;
      k.P[i + 2] = z + lz - ax * lx - ay * ly;
    }
}
// ---- its load is down ----
function fall(h, k, dt) {
  const { P, Q } = k,
    L = threads(),
    c = h.crate,
    S = size(c),
    // (the wind has it till it's past what it brought: it never comes down over the thing you're to find)
    past = k.off < 58 * S ? 150 : 40,
    wx = Math.cos(h.a) * past,
    wy = Math.sin(h.a) * past,
    [rx, ry, rz] = [h.cx, h.cy, 15],
    reach = Math.hypot(RAD, LINES) * S * 1.03,
    half = 13,
    high = 17;
  k.t += dt;
  // the air goes out of it: still falling, it's held open by what it falls through, less and less as it spills
  let sink = 0,
    ox = 0,
    oy = 0;
  for (let i = 0; i < NV; i += 7) {
    sink += Q[i * 3 + 2] - P[i * 3 + 2];
    ox += P[i * 3] - c.x;
    oy += P[i * 3 + 1] - c.y;
  }
  k.off = ((ox * Math.cos(h.a) + oy * Math.sin(h.a)) * 7) / NV;
  sink = clamp((sink * 7) / NV / dt, 0, 300);
  const hold = Math.exp(-k.t / 0.75),
    puff = 260 * Math.exp(-k.t / 0.35) + sink * 5.5 * hold,
    g = 196;
  normals(k);
  for (let i = 0; i < NV; i++) {
    const j = i * 3,
      vx = (P[j] - Q[j]) / dt,
      vy = (P[j + 1] - Q[j + 1]) / dt,
      vz = (P[j + 2] - Q[j + 2]) / dt,
      nx = k.n[j],
      ny = k.n[j + 1],
      nz = k.n[j + 2],
      low = P[j + 2] < 1.2,
      gust = low ? 0.05 : 1,
      // the air it moves through pushes square to the cloth, and drags along it a little
      ux = wx * gust * (0.8 + 0.3 * Math.sin(k.t * 5 + i * 0.13)) - vx,
      uy = wy * gust - vy,
      uz = -vz,
      f = (ux * nx + uy * ny + uz * nz) * 2.4,
      e = 0.35;
    let fx = f * nx + ux * e + nx * puff,
      fy = f * ny + uy * e + ny * puff,
      fz = f * nz + uz * e + nz * puff - g;
    const m = Math.hypot(fx, fy, fz);
    if (m > 2600) {
      fx *= 2600 / m;
      fy *= 2600 / m;
      fz *= 2600 / m;
    }
    const kv = low ? 0.86 : 0.998;
    Q[j] = P[j];
    Q[j + 1] = P[j + 1];
    Q[j + 2] = P[j + 2];
    P[j] += vx * dt * kv + fx * dt * dt;
    P[j + 1] += vy * dt * kv + fy * dt * dt;
    P[j + 2] += vz * dt * 0.998 + fz * dt * dt;
  }
  // (with air in it it keeps its shape; without, it stays as rumpled as it falls)
  const give = lerp(0.45, 0.05, clamp((k.t - 0.7) / 0.7, 0, 1));
  for (let it = 0; it < 5; it++) {
    for (let q = 0; q < L.length; q += 4) {
      const i = L[q] * 3,
        j = L[q + 1] * 3,
        dx = P[j] - P[i],
        dy = P[j + 1] - P[i + 1],
        dz = P[j + 2] - P[i + 2],
        d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4,
        l = L[q + 2] * S;
      // (thread doesn't stretch; it folds as easily as you like)
      const w = ((d - l) / d) * 0.5 * (d > l ? Math.max(0.5, L[q + 3]) : L[q + 3] * give);
      P[i] += dx * w;
      P[i + 1] += dy * w;
      P[i + 2] += dz * w;
      P[j] -= dx * w;
      P[j + 1] -= dy * w;
      P[j + 2] -= dz * w;
    }
    // its lines hold its hem to the load
    for (let s = 0; s < N; s += PER) {
      const j = at(RINGS - 1, s) * 3,
        dx = P[j] - rx,
        dy = P[j + 1] - ry,
        dz = P[j + 2] - rz,
        d = Math.hypot(dx, dy, dz);
      if (d > reach) {
        const w = ((d - reach) / d) * 0.4;
        P[j] -= dx * w;
        P[j + 1] -= dy * w;
        P[j + 2] -= dz * w;
      }
    }
    for (let i = 0; i < NV; i++) {
      const j = i * 3;
      // over the crate, if that's where it comes down
      if (!c.open && P[j + 2] < high + 1) {
        const dx = P[j] - c.x,
          dy = P[j + 1] - c.y;
        if (Math.abs(dx) < half && Math.abs(dy) < half) {
          if (Q[j + 2] >= high - 2) P[j + 2] = high + 1;
          else if (Math.abs(dx) > Math.abs(dy)) P[j] = c.x + Math.sign(dx) * half;
          else P[j + 1] = c.y + Math.sign(dy) * half;
        }
      }
      // on the street, one fold on another (each point a little higher or lower: it lies in creases, not flat)
      const lie = 0.7 + 1.5 * (0.5 + 0.5 * Math.sin(i * 2.399 + Math.floor(i / N) * 1.7));
      if (P[j + 2] < lie) P[j + 2] = lie;
    }
  }
}
function normals(k) {
  const { P, n } = k;
  for (let r = 0; r < RINGS; r++)
    for (let s = 0; s < N; s++) {
      const a = at(r, s - 1) * 3,
        b = at(r, s + 1) * 3,
        c = at(Math.max(0, r - 1), s) * 3,
        d = at(Math.min(RINGS - 1, r + 1), s) * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[d] - P[c],
        vy = P[d + 1] - P[c + 1],
        vz = P[d + 2] - P[c + 2];
      let x = vy * uz - vz * uy,
        y = vz * ux - vx * uz,
        z = vx * uy - vy * ux;
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
      const i = at(r, s) * 3;
      n[i] = x;
      n[i + 1] = y;
      n[i + 2] = z;
    }
}

// ---- drawing it ----
let P0 = null,
  bad = false,
  VAO = null,
  VBO = null,
  NBO = null,
  NI = 0;
const DEPTH = {};
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform vec4 uCam; uniform float uTilt;
out vec3 vN; out vec2 vU; out vec3 vW;
void main(){ vN=aN; vU=aU; vW=aP; vec2 s=(vec2(aP.x,aP.y-aP.z*uTilt)-uCam.xy)/uCam.zw;
  gl_Position=vec4(s.x*2.0-1.0,1.0-s.y*2.0,clamp(-aP.z/1000.0,-0.99,0.99),1.0); }`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec2 vU; in vec3 vW; uniform float uA; uniform float uLoose; uniform float uSeed;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec3 n=normalize(vN); vec3 eye=vec3(0.0,0.41,0.912);
  float out1=dot(n,eye)>=0.0?1.0:0.0; n*=out1*2.0-1.0;
  // vU: x round it in gores, y from the crown to the hem
  float g=vU.x, id=floor(g), e=abs(fract(g)-0.5)*2.0, px=fwidth(vU.x)*2.0;
  float tape=smoothstep(0.93-px,0.95+px*0.5,e), ring=smoothstep(0.012,0.004,abs(vU.y-0.42))+smoothstep(0.012,0.004,abs(vU.y-0.74)), hem=smoothstep(0.965,0.98,vU.y);
  vec3 c=mix(vec3(0.27,0.285,0.18),vec3(0.31,0.32,0.21),h1(vec2(id,uSeed)));
  c*=0.86+0.28*vn(vW.xy*0.0+vec2(g*3.0,vU.y*9.0)+uSeed);
  c*=0.93+0.14*vn(vec2(g*14.0,vU.y*60.0));
  // creases, once there's no air in it to pull them out
  vec2 q=vec2(g*1.1,vU.y*4.5)+uSeed; float c1=1.0-abs(vn(q)*2.0-1.0), c2=1.0-abs(vn(q*2.3+7.0)*2.0-1.0), cr=c1*c1*0.65+c2*c2*0.35;
  vec3 sx=dFdx(vW), sy=dFdy(vW), r1=cross(sy,n), r2=cross(n,sx); float dt=dot(sx,r1);
  float hh=cr*uLoose*1.1-tape*0.16*(1.0-0.6*uLoose)-hem*0.3;
  vec3 gr=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2); float gl2=length(gr), m2=abs(dt)*1.1; if(gl2>m2) gr*=m2/max(gl2,1e-6);
  if(abs(dt)>1e-9) n=normalize(abs(dt)*n-gr);
  c*=mix(1.0,0.84+0.3*cr,uLoose);
  c=mix(c,c*0.6,tape*0.6); c=mix(c,c*0.7,min(1.0,ring)*0.6); c=mix(c,vec3(0.36,0.35,0.26),hem*0.55);
  c*=mix(mix(0.5,0.88,uLoose),1.0,out1); // into it from under: in its own shadow
  float nz=max(n.z,0.0), moon=max(dot(n,vec3(-0.52,-0.42,0.744)),0.0);
  float sh=(0.3+0.7*pow(nz,1.3))*mix(1.0,0.62+0.38*smoothstep(0.0,9.0,vW.z),uLoose*0.7);
  vec3 em=vec3(0.62,0.78,1.0)*moon*moon*c*0.16+vec3(0.5,0.64,0.82)*pow(1.0-clamp(dot(n,eye),0.0,1.0),2.6)*0.05;
  float a=uA*smoothstep(0.0,max(fwidth(vU.y)*1.5,1e-4),1.0-vU.y); // (its hem runs out softly)
  o0=vec4(c*1.25*sh*a,a); o1=vec4(em*a,a); o2=vec4((n.xy*0.5+0.5)*a,0.06*a,a);
}`;
function ready() {
  if (P0) return true;
  if (bad || !gl) return false;
  try {
    P0 = program(VS, FS);
    VAO = gl.createVertexArray();
    gl.bindVertexArray(VAO);
    // (one side more than there are: its last gore ends where its first begins)
    const U = [],
      I = [];
    for (let r = 0; r < RINGS; r++) for (let s = 0; s <= N; s++) U.push(s / PER, VENT + (1 - VENT) * (r / (RINGS - 1)));
    for (let r = 0; r < RINGS - 1; r++)
      for (let s = 0; s < N; s++) {
        const a = r * (N + 1) + s,
          b = a + N + 1;
        I.push(a, b, a + 1, a + 1, b, b + 1);
      }
    NI = I.length;
    VBO = gl.createBuffer();
    NBO = gl.createBuffer();
    for (const [i, b] of [
      [0, VBO],
      [1, NBO],
    ]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, (N + 1) * RINGS * 12, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(U), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  } catch (err) {
    bad = true;
    P0 = null;
    console.warn('The First Dead: the parachute could not be built here', err);
  }
  return !!P0;
}
const UP = new Float32Array((N + 1) * RINGS * 3);
const send = (buf, A) => {
  for (let r = 0; r < RINGS; r++)
    for (let s = 0; s <= N; s++) {
      const i = at(r, s) * 3,
        j = (r * (N + 1) + s) * 3;
      UP[j] = A[i];
      UP[j + 1] = A[i + 1];
      UP[j + 2] = A[i + 2];
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, UP);
};
function drawCloth(k, alpha) {
  if (!ready()) return;
  flush();
  gl.useProgram(P0.p);
  gl.uniform4f(P0.u.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.uniform1f(P0.u.uTilt, TILT);
  gl.uniform1f(P0.u.uA, alpha);
  gl.uniform1f(P0.u.uLoose, k.slack);
  gl.uniform1f(P0.u.uSeed, k.seed);
  gl.bindVertexArray(VAO);
  send(VBO, k.P);
  send(NBO, k.n);
  const vp = gl.getParameter(gl.VIEWPORT),
    key = vp[2] + 'x' + vp[3];
  let rb = DEPTH[key];
  if (!rb) {
    for (const o in DEPTH) {
      gl.deleteRenderbuffer(DEPTH[o]);
      delete DEPTH[o];
    }
    rb = DEPTH[key] = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, vp[2], vp[3]);
  }
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  gl.depthMask(true);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawElements(gl.TRIANGLES, NI, gl.UNSIGNED_SHORT, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
  gl.bindVertexArray(null);
  gl.useProgram(GS.curProg.p);
}
// its lines, hem to load; sag: how slack they've gone (0 taut)
function drawLines(k, x, y, z, sag, a) {
  for (let s = 0, i = 0; s < N; s += PER, i++) {
    const j = at(RINGS - 1, s) * 3,
      ax = k.P[j],
      ay = k.P[j + 1] - k.P[j + 2] * TILT,
      by = y - z * TILT,
      l = Math.hypot(x - ax, by - ay) || 1,
      bow = sag * (3 + 4 * Math.sin(i * 2.3 + k.seed)) * (i % 2 ? 1 : -0.7);
    let qx = ax,
      qy = ay;
    const n = sag > 0.02 ? 6 : 1;
    for (let q = 1; q <= n; q++) {
      const w = q / n,
        b = Math.sin(w * Math.PI) * bow,
        nx = lerp(ax, x, w) - ((by - ay) / l) * b,
        ny = lerp(ay, by, w) + ((x - ax) / l) * b;
      lineQ(qx, qy, nx, ny, 0.55, 0.34, 0.33, 0.25, 0.7 * a, 0, 0, 0, 0, R.pixel);
      qx = nx;
      qy = ny;
    }
  }
}
// overhead: c on its way down under it
export function drawAloft(c) {
  const k = clothOf(c);
  aloft(c, k);
  normals(k);
  k.last = GS.time;
  const [x, y, z] = ringAt(c);
  drawLines(k, x, y, z, 0, clamp((c.dep || 0) * 2, 0, 1));
  for (const [i, j] of [
    [-7, -6],
    [7, -6],
    [-7, 6],
    [7, 6],
  ])
    lineQ(x, y - z * TILT, x + i, y + j - (z - 5) * TILT, 0.9, 0.2, 0.2, 0.14, 0.9, 0, 0, 0, 0, R.pixel); // (the straps, from the ring to its corners)
  drawCloth(k, 1);
}
// moves the cloth of h (what's left when its load is down) up to now
export function settle(h) {
  const k = clothOf(h.crate);
  let dt = Math.min(0.1, GS.time - k.last);
  k.last = GS.time;
  if (k.still || dt <= 0) return k;
  if (!k.t) {
    // out of the last moment in the air, at the pace it was coming down at
    // (as it hung then, not as it was last drawn: that can be a frame or two higher)
    const { sx = 0, sy = 0 } = h;
    aloft({ ...h.crate, x: h.cx - sx, y: h.cy - sy, sx, sy, z: 0, t: h.crate.t - h.t }, k);
    for (let i = 0; i < NV; i++) {
      const j = i * 3;
      k.Q[j] = k.P[j] - (h.vx || 0) * STEP;
      k.Q[j + 1] = k.P[j + 1];
      k.Q[j + 2] = k.P[j + 2] + (100 / TILT) * STEP;
    }
  }
  k.acc += dt;
  while (k.acc >= STEP) {
    k.acc -= STEP;
    fall(h, k, STEP);
  }
  normals(k);
  let top = 0,
    v = 0;
  for (let i = 0; i < NV; i++) {
    const j = i * 3;
    top = Math.max(top, k.P[j + 2]);
    v = Math.max(v, Math.abs(k.P[j] - k.Q[j]) + Math.abs(k.P[j + 1] - k.Q[j + 1]));
  }
  k.top = top;
  k.slack = Math.max(k.slack, clamp((k.t - 0.9) / 1.3, 0, 1));
  dt = v / STEP;
  if (k.t > 9 || (k.t > 3.5 && dt < 1.5)) k.still = true; // (it lies)
  return k;
}
// h: coming down, or lying there
export function drawFallen(h) {
  const k = settle(h),
    a = clamp(h.life / 1.5, 0, 1);
  if (!h.crate.open) drawLines(k, h.cx, h.cy, 15, k.slack, a);
  drawCloth(k, a);
}
// still up over people's heads: it's drawn over everything (render.js), and on the street among the street's things
export const overhead = h => clothOf(h.crate).top > 26;
// where it is, for its shadow: its middle, half its width and depth, and how high
export function spread(c) {
  const k = clothOf(c);
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9,
    z = 0;
  for (let i = 0; i < NV; i += 5) {
    const j = i * 3;
    x0 = Math.min(x0, k.P[j]);
    x1 = Math.max(x1, k.P[j]);
    y0 = Math.min(y0, k.P[j + 1]);
    y1 = Math.max(y1, k.P[j + 1]);
    z += k.P[j + 2];
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2, z: (z * 5) / NV };
}

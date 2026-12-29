/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A fireball, in 3D: one body of burning fuel, marched through by the card pixel by pixel, from the flash to the last of
// its smoke. It bursts out and slows, rolls up over itself off the ground, and goes out from the outside in: soot closes
// over it in billows with the fire still showing in the folds between them, then that thins and goes off with the wind.
// (It was thirty puffs, flat, laid on top of each other: they added up to a pale disc with an orange rim, hung there for
// half a second, and other puffs came up as its smoke.)
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { GK, TILT } from '../core/scale.js';
import { WINDX } from '../world/physics.js';
import { fromAbove } from '../world/roofs.js';
import { gl, program } from './gl.js';
import { viewH, viewW } from './sprites.js';

// (a gun's flash: muzzle3d.js)
export const GLOW = `vec3 glow(float h){ // what's that hot gives off: dull red, orange, yellow, and white for an instant
  vec3 c=mix(vec3(0.0),vec3(0.42,0.045,0.004),smoothstep(0.0,0.22,h)); c=mix(c,vec3(1.05,0.27,0.022),smoothstep(0.18,0.46,h));
  c=mix(c,vec3(1.55,0.74,0.13),smoothstep(0.42,0.78,h)); return mix(c,vec3(2.3,1.85,0.95),smoothstep(0.76,1.15,h)); }`;
// fire as an eye, or a camera, takes it: each colour of it fills up on its own, the red first, then the yellow, the blue
// hardly ever. So the same fire is deep orange where it's thin and yellow to near white where you look through a lot of it
// (it was coloured by a chart from red to yellow: the same flat orange nearly everywhere, like a drawing of fire)
export const FILM = `vec3 film(vec3 e){ return (1.0-exp(-e*vec3(2.6,1.7,1.15)))*vec3(1.7,1.45,1.05); }`;
export const billowTex = () => billowT;
const BALL_VS = `#version 300 es
layout(location=0) in vec2 aPos; uniform vec4 uCam, uB; out vec2 vP;
void main(){ vec2 e=aPos*vec2(2.3,2.0)+vec2(0.0,-0.75); vP=e; vec2 p=(uB.xy+e*uB.z-uCam.xy)/uCam.zw; gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0); }`;
// everything in the blast's own radius: x, y on the ground, z up. uB: where, how big, how much of it is seen; uT: how
// old (its own time: a big one is slower), how old it gets, its seed, the wind; uS: how much soot
const BALL_FS = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uN; uniform vec4 uB, uT; uniform float uS; in vec2 vP;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float t, r, thin; vec3 C;
// how thick it is at p, and how deep in a fold of it that is (0 on top of a billow, 1 down between them)
vec2 body(vec3 p){
  vec3 q=(p-C)/r; float rho=length(q.xy); q.z*=q.z<0.0?1.25:1.0;
  float d=length(q); if(d>1.7) return vec2(0.0);
  vec3 u=q*0.30+uT.z*vec3(0.37,0.71,0.13); u.z-=t*0.11*(1.0-1.5*rho); u.xy-=q.xy*t*0.05; // (it rolls: up through the middle, out and over, down its sides)
  vec2 a=texture(uN,u).rg; float f=texture(uN,u*2.9+0.31).r, n=a.r*0.62+f*0.38;
  float den=1.02-d+(n-0.50)*1.7-thin*(0.35+1.5*a.g+0.5*(1.0-f));
  return vec2(smoothstep(0.0,0.20,den)*smoothstep(-0.02,0.10,p.z), clamp(0.5+(0.52-n)*2.6,0.0,1.0)); }
${FILM}
vec3 glow(float h){ h=max(h,0.0); return film(mix(vec3(0.80,0.24,0.03),vec3(1.0,0.66,0.26),smoothstep(0.15,0.9,h))*h*h*1.7); }
void main(){
  t=uT.x; float k=t/uT.y, g=1.0-exp(-t*9.0);
  r=0.20+0.46*g+0.24*t; C=vec3(uT.w*t*t*0.5,0.0,0.22+0.30*g+1.5*(1.0-exp(-t*0.8))); thin=1.15*smoothstep(0.20,0.95,k);
  float heat=1.18*exp(-t*2.2)-0.10*smoothstep(0.1,0.5,t), jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  // the eye looks down: along its way, a unit nearer is a unit up and ${TILT} down the screen
  vec3 D=normalize(vec3(0.0,${TILT},1.0)), O=vec3(vP,0.0), m=O-C; float b=dot(m,D), h2=b*b-dot(m,m)+2.4*r*r; if(h2<=0.0) discard;
  float s1=-b+sqrt(h2), s0=max(0.0,-b-sqrt(h2)); if(s1<=s0) discard;
  const int N=30; float ds=(s1-s0)/float(N), see=1.0; vec3 em=vec3(0.0), al=vec3(0.0); vec2 nr=vec2(0.0);
  for(int i=0;i<N;i++){ vec3 p=O+D*(s1-ds*(float(i)+0.35+jit*0.3)); vec2 v=body(p); if(v.x<0.01) continue;
    float a=1.0-exp(-v.x*ds/r*(7.0-5.0*min(thin,1.0))*uS), dq=length(p-C)/r;
    float h=heat+(v.y-0.55)*(0.35+1.05*smoothstep(0.02,0.30,t))*smoothstep(1.3,0.6,t)-0.25*smoothstep(0.35,1.0,dq)*smoothstep(0.05,0.4,t);
    float sh=body(p+vec3(-0.16,-0.10,0.24)*r).x; // (how much of it stands over this, to the light)
    em+=see*a*glow(h); al+=see*a*mix(vec3(0.42,0.385,0.355),vec3(0.085,0.077,0.072),sh)*(1.15-0.7*v.y); nr+=see*a*(p.xy-C.xy)/r; see*=1.0-a; if(see<0.02) break; }
  float A=1.0-see; if(A<0.004) discard; float f=uB.w*(1.0-smoothstep(0.82,1.0,k)); A*=f;
  nr=nr/max(1.0-see,0.01)*0.7; float l=length(nr); if(l>0.9) nr*=0.9/l;
  o0=vec4(al*f,A); o1=vec4(em*f,A); o2=vec4((nr*0.5+0.5)*A,0.05*A,A); }`;

// billows, in a cube that meets itself on every side: how high the lumps stand (red), and slow noise it thins out by (green)
const CUBE = 48;
let ballP = null,
  billowT = null,
  ballVAO = null;
function billows() {
  const px = new Uint8Array(CUBE * CUBE * CUBE * 2),
    grid = n => {
      const v = new Float32Array(n * n * n);
      for (let i = 0; i < v.length; i++) {
        const h = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
        v[i] = h - Math.floor(h);
      }
      return v;
    },
    // how each place along a side falls between the points of a grid of n: which two, and how much of the second
    at = [4, 8, 16].map(n => {
      const v = grid(n),
        A = new Uint8Array(CUBE),
        B = new Uint8Array(CUBE),
        W = new Float32Array(CUBE);
      for (let k = 0; k < CUBE; k++) {
        const q = (k / CUBE) * n,
          w = q - Math.floor(q);
        A[k] = Math.floor(q);
        B[k] = (A[k] + 1) % n;
        W[k] = w * w * (3 - 2 * w);
      }
      // a slice of the cube at a time, then a row of the slice: along the row there's only one step left to work out
      const slice = new Float32Array(n * n),
        row = new Float32Array(n);
      return {
        z(z) {
          for (let i = 0, a = A[z] * n * n, b = B[z] * n * n; i < n * n; i++)
            slice[i] = v[a + i] + (v[b + i] - v[a + i]) * W[z];
        },
        y(y) {
          for (let i = 0, a = A[y] * n, b = B[y] * n; i < n; i++)
            row[i] = slice[a + i] + (slice[b + i] - slice[a + i]) * W[y];
        },
        x: x => row[A[x]] + (row[B[x]] - row[A[x]]) * W[x],
      };
    }),
    lump = q => 1 - Math.abs(q * 2 - 1) * 1.15; // (round on top, creased between)
  for (let z = 0, j = 0; z < CUBE; z++) {
    for (const o of at) o.z(z);
    for (let y = 0; y < CUBE; y++) {
      for (const o of at) o.y(y);
      for (let x = 0; x < CUBE; x++, j += 2) {
        const a = at[0].x(x),
          b = at[1].x(x);
        px[j] = 255 * clamp(a * 0.55 + lump(b) * 0.3 + lump(at[2].x(x)) * 0.15, 0, 1);
        px[j + 1] = 255 * clamp(a * 0.6 + b * 0.4, 0, 1);
      }
    }
  }
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),
    pre = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // (not allowed for a cube)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, CUBE, CUBE, CUBE, 0, gl.RG, gl.UNSIGNED_BYTE, px);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  return t;
}
// made while the loading screen is up, not at the first grenade
export function fireballPrep() {
  ballP = program(BALL_VS, BALL_FS);
  billowT = billows();
  ballVAO = gl.createVertexArray();
  gl.bindVertexArray(ballVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
}
const BALL_LIFE = 1.9;
// R0 at the old size of things, like the blast it belongs to; soot: 1 for a charge, less for petrol
export function fireBurst(x, y, R0, soot = 1) {
  const R = R0 * GK * 1.12;
  if (GS.balls.length > 13) GS.balls.shift();
  GS.balls.push({ x, y, R, t0: GS.time, k: 1 / clamp(Math.sqrt(R / 60), 0.8, 1.7), s: Math.random() * 9, soot });
}
// those in view: the part of the world they fill, and how to draw them (flames.js)
export function ballsNow(all) {
  if (!all) all = GS.balls = GS.balls.filter(b => GS.time >= b.t0 && (GS.time - b.t0) * b.k < BALL_LIFE);
  if (!all.length || !ballP) return null;
  const on = all.filter(
    b =>
      Math.abs(b.x - GS.camX - viewW / 2) < viewW / 2 + b.R * 2.3 &&
      b.y > GS.camY - b.R * 1.3 &&
      b.y < GS.camY + viewH + b.R * 2.8
  );
  if (!on.length) return null;
  return {
    boxes: on.map(b => [b.x - b.R * 2.3, b.y - b.R * 2.75, b.x + b.R * 2.3, b.y + b.R * 1.25]),
    draw: () => drawBalls(on),
  };
}
function drawBalls(on) {
  const u = ballP.u;
  gl.useProgram(ballP.p);
  gl.uniform4f(u.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, billowT);
  gl.uniform1i(u.uN, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(ballVAO);
  for (const b of on.sort((a, c) => a.y - c.y)) {
    gl.uniform4f(u.uB, b.x, b.y, b.R, fromAbove(b.x, b.y));
    gl.uniform4f(u.uT, (GS.time - b.t0) * b.k + 0.012, BALL_LIFE, b.s, clamp(WINDX / 60, -0.7, 0.7));
    gl.uniform1f(u.uS, b.soot);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindVertexArray(null);
  gl.useProgram(GS.curProg.p);
}

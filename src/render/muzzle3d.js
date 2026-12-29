/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The flash at a muzzle, in 3D: burning powder blown out ahead of the round, marched through by the card. White hot where
// it leaves the barrel, a torn orange plume in front that swells and thins out over its three or four frames; a rifle's
// also jets out of the slots at the sides. No two are alike. (It was a drawing, a flat orange wedge or a star, the same
// one every shot, that lay across whoever stood in front of the gun)
import { GS } from '../core/gs.js';
import { TILT } from '../core/scale.js';
import { fromAbove } from '../world/roofs.js';
import { gl, program } from './gl.js';
import { GLOW, billowTex } from './fireball.js';
import { flush, viewH, viewW } from './sprites.js';

// each kind: how long the plume is, how thick, and how much of it goes out sideways
const PLUMES = {
  pistol: [11, 0.24, 0.35],
  rifle: [15, 0.19, 0.7],
  shotgun: [23, 0.27, 0],
  big: [22, 0.22, 0.8],
};
const MUZZLE_VS = `#version 300 es
layout(location=0) in vec2 aPos; uniform vec4 uCam, uF; out vec2 vP;
void main(){ vP=aPos*1.35; vec2 p=(uF.xy+vP*uF.z-uCam.xy)/uCam.zw; gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0); }`;
// all in the plume's own length. uF: where the muzzle's seen, how long the plume is, how much of it is seen; uG: which way
// it points, how thick, how much goes sideways; uT: how far through its life, its seed
const MUZZLE_FS = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uN; uniform vec4 uF, uG; uniform vec2 uT; in vec2 vP;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${GLOW}
// a jet of it down the x of p, len long and wide thick: how much is there, and how hot
vec2 jet(vec3 p, float len, float wide, float sd){
  float u=p.x/len; if(u<-0.12||u>1.25) return vec2(0.0);
  vec3 q=vec3(u*0.42-uT.x*0.22+sd,p.y*0.75+uT.y,p.z*0.75+sd);
  float n=texture(uN,q).g-0.5, m=texture(uN,q*2.7+0.3).r-0.5;
  float rho=length(p.yz+vec2(n,m)*0.34*u*wide/0.3), R=wide*(0.16+1.5*sqrt(max(u,0.0))*(1.0-0.62*u))*(0.75+0.45*uT.x);
  float den=1.0-rho/R+(n*2.8+m*2.4)*(0.2+u)-smoothstep(0.45,1.05,u+m*0.4)*2.4-uT.x*(0.35+0.5*u);
  return vec2(smoothstep(0.0,0.55,den)*smoothstep(-0.12,0.0,u), 1.45-1.05*u-0.38*rho/R+n*1.6+m*0.8-0.38*uT.x); }
void main(){
  float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453), see=1.0; vec3 em=vec3(0.0), D=normalize(vec3(0.0,${TILT},1.0));
  const int N=14; float hi=0.55, ds=2.0*hi/float(N);
  for(int i=0;i<N;i++){ vec3 w=vec3(vP,0.0)+D*(hi-ds*(float(i)+jit)); vec3 p=vec3(w.x*uG.x+w.y*uG.y,w.y*uG.x-w.x*uG.y,w.z);
    vec2 a=jet(p,1.0,uG.z,0.0);
    if(uG.w>0.0){ vec3 s=vec3(p.x*0.42+abs(p.y)*0.9075,abs(p.y)*0.42-p.x*0.9075,p.z); vec2 b=jet(s,0.52*uG.w,0.10,p.y>0.0?0.37:0.71); b.y-=0.12; if(b.x>a.x) a=b; }
    if(a.x<0.01) continue; float k=1.0-exp(-a.x*ds*9.0); em+=see*k*glow(max(a.y,0.3)); see*=1.0-k; if(see<0.03) break; }
  float A=(1.0-see)*uF.w; if(A<0.004) discard;
  o0=vec4(0.0,0.0,0.0,A*0.45); o1=vec4(em*uF.w*1.7,A*0.45); o2=vec4(vec2(0.5)*A*0.45,0.0,A*0.45); }`;
let flashP = null,
  flashVAO = null,
  flashWarm = false;
export function muzzlePrep() {
  flashP = program(MUZZLE_VS, MUZZLE_FS);
  flashVAO = gl.createVertexArray();
  gl.bindVertexArray(flashVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
}
// every flash there is now. Each: x, y, h (how high up the muzzle is), rot, kind, fs (its size, 1), life and max
export function drawMuzzles(all) {
  if (!flashP) return;
  let on = all.filter(
    f => f.x > GS.camX - 40 && f.x < GS.camX + viewW + 40 && f.y > GS.camY - 40 && f.y < GS.camY + viewH + 80
  );
  if (!flashWarm) {
    // (one drawn while the menu is up, too faint to see: the card finishes making a shader ready the first time it's used)
    flashWarm = true;
    on = [...on, { x: GS.camX + 4, y: GS.camY + 4, rot: 0, kind: 'pistol', fs: 0.1, life: 1, max: 1, al: 0.005 }];
  }
  if (!on.length) return;
  flush();
  const u = flashP.u;
  gl.useProgram(flashP.p);
  gl.uniform4f(u.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, billowTex());
  gl.uniform1i(u.uN, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(flashVAO);
  for (const f of on) {
    const [len, wide, side] = PLUMES[f.kind] || PLUMES.rifle,
      t = 1 - Math.max(0, f.life) / f.max;
    f.seed ??= Math.random();
    gl.uniform4f(u.uF, f.x, f.y - (f.h || 0) * TILT, len * (f.fs || 1), f.al ?? fromAbove(f.x, f.y));
    gl.uniform4f(u.uG, Math.cos(f.rot), Math.sin(f.rot), wide, side);
    gl.uniform2f(u.uT, t, f.seed);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindVertexArray(null);
  gl.useProgram(GS.curProg.p);
}

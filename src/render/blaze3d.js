/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Fire that stays: fuel burning on the road, a car alight, a drum at a corner, a roof fallen in. A body of flame in 3D,
// marched through by the card: it stands on what's burning, climbs, leans with the wind and tears into tongues that thin
// out to nothing, and you see through it what it's burning. Patches that lie over each other burn as one, the flames
// running on from the one to the next. (They were pictures of fire stood on end, row behind row, cut out like paper)
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { WINDX } from '../world/physics.js';
import { gl, program } from './gl.js';
import { GLOW, billowTex } from './fireball.js';
import { viewH, viewW } from './sprites.js';

const TALL = 0.62; // how much of a flame's height you see from up here
const BLAZE_VS = `#version 300 es
layout(location=0) in vec2 aPos; uniform vec4 uCam, uA, uE; uniform vec4 uH; out vec2 vP;
void main(){ vec2 hf=vec2(length(uE.xy*uE.zw),length(uE.xy*vec2(uE.w,uE.z)))*1.12+vec2(4.0); float up=uA.z*${TILT}+uH.x*${TALL}*1.25;
  vec2 a=uA.xy-vec2(hf.x+6.0,hf.y+up), b=uA.xy+vec2(hf.x+6.0,hf.y-uA.z*${TILT}); vP=mix(a,b,aPos*0.5+0.5);
  vec2 p=(vP-uCam.xy)/uCam.zw; gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0); }`;
// uA: where it stands (x, y, how high up) and how much of it is seen; uE: how long and wide, and which way it lies; uH: how
// tall it burns, how well it has caught, how coarse its tongues are, the time; uO: the patches it runs into; uXa, uXb: a car in it
const BLAZE_FS = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uN; uniform vec4 uA, uE, uH, uO[3], uXa, uXb; uniform vec2 uW; in vec2 vP;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${GLOW}
float car(vec3 p){ if(uXb.w<0.5||p.z>uXb.z) return 0.0; vec2 d=p.xy-uXa.xy; d=abs(vec2(d.x*uXa.z+d.y*uXa.w,d.y*uXa.z-d.x*uXa.w))-uXb.xy; return smoothstep(5.0,-5.0,max(d.x,d.y)); }
void main(){
  float T=uH.w, f=uH.z, fine=smoothstep(1.1,1.5,f), // (a small fire: fewer fronts to it, and they hold together)
    st=13.0/f, hh=min(uH.x*${TALL},st*6.4), y0=vP.y+uA.z*${TILT}, see=1.0; vec3 em=vec3(0.0);
  vec2 o=uXb.w<-0.5?uA.xy:vec2(0.0); // (whoever carries it takes it along; what lies on the road burns where the road is, and patches meet)
  float k0=ceil((y0-o.y)/st-0.7), body=car(vec3(vP.x,vP.y+uXb.z*${TILT}*0.6,0.0));
  for(int i=7;i>=0;i--){ // front after front of it, one behind the other, the nearest first
    float k=k0+float(i), yk=k*st, q=k*0.377, x=vP.x-o.x;
    float s=yk+(texture(uN,vec3(x*0.014*f,q,T*0.06)).g-0.5)*st*mix(3.0,1.6,fine)+o.y-y0, v=s/hh; if(v<-0.05||v>1.25) continue;
    x-=uW.x*v*min(v,1.0)*8.0;
    x+=((texture(uN,vec3(x*0.010*f,q+0.13,s*0.008*f-T*0.33)).g-0.5)*36.0*v+(texture(uN,vec3(x*0.026*f,q+0.61,s*0.017*f-T*0.80)).g-0.5)*mix(20.0,13.0,fine)*min(v*1.6,1.0))/f; // (pulled from side to side as it climbs)
    vec2 g=vec2(x,yk)+o, c=g-uA.xy; c=vec2(c.x*uE.z+c.y*uE.w,c.y*uE.z-c.x*uE.w)/uE.xy; float d=length(c)/(0.35+0.65*uH.y); bool mine=true;
    for(int j=0;j<3;j++) if(uO[j].w>0.0){ float e=length((g-uO[j].xy)/uO[j].z*vec2(1.0,1.35))/(0.35+0.65*uO[j].w); if(e<d){ d=e; mine=false; } }
    if(!mine||d>1.0) continue;
    // how high it stands here: a few tall tongues, moving along, over a low wall of it
    float a=texture(uN,vec3(x*0.0125*f,q,T*0.13)).g, b=texture(uN,vec3(x*0.034*f,q+0.4,T*0.31)).g;
    float top=pow(1.0-d*d,0.8)*1.1*(0.16+1.25*smoothstep(0.36,0.70,a)+0.9*(b-0.45))*(0.3+0.7*uH.y); if(v>top*1.5+0.1) continue;
    float n=texture(uN,vec3(x*0.024*f,q+0.2,s*0.0085*f-T*0.72)).g*0.55+texture(uN,vec3(x*0.060*f,q+0.7,s*0.021*f-T*1.25)).r*0.45;
    float heat=(1.0-max(v,0.0)/max(top,0.05))*0.80+(n-0.5)*(mix(2.1,1.5,fine)+1.3*max(v,0.0)), al=smoothstep(0.0,0.62,heat)*smoothstep(-0.05,mix(0.36,0.18,fine),v)*0.74*(1.0-0.8*body*step(yk+o.y,uXa.y));
    if(al<0.004) continue;
    em+=see*al*glow(0.13+heat*0.92-0.10*v); see*=1.0-al*(0.25+0.6*smoothstep(0.1,0.7,heat)); // (thin at its edges: it adds to what's behind it, it doesn't outline it)
    if(see<0.04) break; }
  float A=1.0-see; if(A<0.004) discard; float on=uA.w*min(1.0,uH.y*2.0); A*=on;
  o0=vec4(vec3(0.05,0.045,0.04)*A*0.62,A*0.62); o1=vec4(em*on*1.12,A*0.62); o2=vec4(vec2(0.5)*A*0.62,0.0,A*0.62); }`;

let blazeP = null,
  blazeVAO = null;
export function blazePrep() {
  blazeP = program(BLAZE_VS, BLAZE_FS);
  blazeVAO = gl.createVertexArray();
  gl.bindVertexArray(blazeVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
}
const RUNS_INTO = new Float32Array(12);
// each: x, y, z (how high up it stands), a and b (half as long, half as wide), ang (which way it lies), h (how tall), k (how
// well it has caught, 0 to 1), al (how much of it is seen), f (1; more, and its tongues are finer), near (patches it runs
// into: x, y, r, k), car (what it burns round or on: x, y, a, K), vx and vy (it's carried: the flames stream out behind)
export function blazesNow(all) {
  if (!blazeP) return null;
  const on = all.filter(
    q =>
      q.k > 0.02 &&
      (q.al ?? 1) > 0.02 &&
      Math.abs(q.x - GS.camX - viewW / 2) < viewW / 2 + q.a + 20 &&
      q.y - q.z * TILT > GS.camY - q.a - 20 &&
      q.y - q.z * TILT - q.h * 0.85 < GS.camY + viewH + q.a
  );
  if (!on.length) return null;
  on.sort((a, b) => a.y - b.y);
  return {
    boxes: on.map(q => {
      const r = Math.max(q.a, q.b) * 1.15 + 11;
      return [q.x - r, q.y - r - q.z * TILT - q.h * TALL * 1.3, q.x + r, q.y + r - q.z * TILT];
    }),
    draw: () => drawBlaze3D(on),
  };
}
function drawBlaze3D(on) {
  const u = blazeP.u;
  gl.useProgram(blazeP.p);
  gl.uniform4f(u.uCam, GS.camX, GS.camY, viewW, viewH);
  const wind = clamp(WINDX / 14 + Math.sin(GS.time * 1.7) * 0.5, -2.5, 2.5);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, billowTex());
  gl.uniform1i(u.uN, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(blazeVAO);
  for (const q of on) {
    gl.uniform2f(u.uW, wind - (q.vx || 0) / 9, -(q.vy || 0) / 9);
    let j = 0;
    for (const n of q.near || []) {
      RUNS_INTO[j++] = n.x;
      RUNS_INTO[j++] = n.y;
      RUNS_INTO[j++] = n.r;
      RUNS_INTO[j++] = n.k;
    }
    RUNS_INTO.fill(0, j);
    gl.uniform4f(u.uA, q.x, q.y, q.z, q.al ?? 1);
    gl.uniform4f(u.uE, q.a, q.b, Math.cos(q.ang || 0), Math.sin(q.ang || 0));
    gl.uniform4f(u.uH, q.h, q.k, q.f || 1, GS.time % 1000);
    gl.uniform4fv(u.uO, RUNS_INTO);
    if (q.car) {
      const c = q.car;
      gl.uniform4f(u.uXa, c.x, c.y, Math.cos(c.a), Math.sin(c.a));
      gl.uniform4f(u.uXb, 38 * c.K, 15.5 * c.K, 15 * c.K, 1);
    } else gl.uniform4f(u.uXb, 0, 0, 0, q.small ? -1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindVertexArray(null);
  gl.useProgram(GS.curProg.p);
}

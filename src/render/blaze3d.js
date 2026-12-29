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
import { FILM, billowTex } from './fireball.js';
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
${FILM}
void main(){
  float T=uH.w, f=uH.z, K=${TALL}, H=uH.x, y0=vP.y+uA.z*${TILT}, k=0.35+0.65*uH.y;
  bool own=uXb.w<-0.5; vec2 o=own?uA.xy:vec2(0.0); // (whoever carries it takes it along; what lies on the road burns where the road is, and patches meet)
  // down the line of sight: a unit lower is ${TALL} down the screen, so only so much of it is over the patch at all
  float by=(length(uE.xy*vec2(uE.w,uE.z))*1.08+3.0), z1=min(H*1.45,(uA.y+by-y0)/K), z0=max(0.0,(uA.y-by-y0)/K); if(z1<=z0) discard;
  float n=clamp(ceil((z1-z0)*f*0.21),3.0,9.0), ds=(z1-z0)/n, L=1.0/(2.0+0.14*H+0.42*by);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))+T*7.0), see=1.0, soot=26.0*smoothstep(30.0,75.0,H); vec3 em=vec3(0.0); // (soot: a big fire has dark smoke rolling through it)
  float body=0.0; if(uXb.w>0.5){ vec2 q=vec2(vP.x,vP.y+uXb.z*${TILT}*0.6)-uXa.xy; q=abs(vec2(q.x*uXa.z+q.y*uXa.w,q.y*uXa.z-q.x*uXa.w))-uXb.xy; body=smoothstep(5.0,-5.0,max(q.x,q.y)); }
  for(float i=0.0;i<n;i++){ // from its top down to the ground
    float z=z1-ds*(i+0.4+jit*0.2), v=z/H; vec2 g=vec2(vP.x,y0+z*K)-o; g-=uW*v*min(v,1.0)*9.0;
    vec2 c=g+o-uA.xy; c=vec2(c.x*uE.z+c.y*uE.w,c.y*uE.z-c.x*uE.w)/uE.xy; if(length(c)>k*(1.12+(6.0+26.0*v)/(f*min(uE.x,uE.y)))) continue; // (well outside it: nothing to work out)
    // big slow rolls of it going up, that carry it from side to side the more the higher it is
    float s=z*K-g.y; vec2 a=texture(uN,vec3(g.x*0.0100*f,s*0.0062*f-T*0.48,g.y*0.0075*f)).rg;
    vec2 w=g; w.x+=((a.g-0.5)*(8.0+44.0*v)+(a.r-0.5)*(8.0+26.0*v))/f; w.y+=(a.r-0.5)*12.0/f;
    c=w+o-uA.xy; c.x*=1.0+0.35*v; c=vec2(c.x*uE.z+c.y*uE.w,c.y*uE.z-c.x*uE.w)/uE.xy; if(!own) c+=0.15*sin(c.yx*vec2(4.7,3.9)+uA.xy*0.31)+0.07*sin(c.yx*vec2(11.0,9.0)+uA.yx*0.17); float d=length(c)/k; bool mine=true;
    for(int j=0;j<3;j++) if(uO[j].w>0.0){ float e=length((w+o-uO[j].xy)/uO[j].z*vec2(1.0,1.16))/(0.35+0.65*uO[j].w); if(e<d){ d=e; mine=false; } }
    if(!mine||d>1.1) continue;
    float up=pow(max(0.0,1.0-d*d*0.86),0.72), top=(0.10+1.25*up*smoothstep(0.34,0.66,a.r)+0.14*up)*(0.3+0.7*uH.y); // (how high it stands here just now)
    if(v>top*1.5) continue;
    // it burns in sheets, thin and bright, folded through a thinner glow, drawn out the way it goes
    vec2 m=texture(uN,vec3(w.x*0.027*f,s*0.0125*f-T*1.00,g.y*0.017*f)).rg; float m2=texture(uN,vec3(w.x*0.060*f,s*0.0260*f-T*1.70,g.y*0.03*f+0.5)).r;
    float den=1.0-v/top+(m.r-0.52)*(1.6+2.0*v)+(m2-0.5)*(1.0+1.4*v)*(own?0.55:1.0)-smoothstep(0.70,1.08,d)*0.9; if(den<=0.0) continue;
    float sh=max(0.0,1.0-abs(m.g*1.4+m2*0.6-1.0)*3.4), e=min(den*den*1.6,1.0)*(0.07+1.5*sh*sh)*(1.0-0.8*body*step(w.y+o.y,uXa.y));
    float hot=clamp(1.0-0.75*v/top+(m2-0.5)*0.9,0.0,1.0); e*=ds*L;
    em+=see*e*mix(vec3(0.80,0.27,0.045),vec3(1.0,0.66,0.26),hot); see*=exp(-e*0.6-soot*min(den,0.5)*max(0.0,0.62-m.g)*(1.0-sh)*ds*L*(0.5+v)); if(see<0.05) break; }
  if(em.r<0.004) discard; float on=uA.w*min(1.0,uH.y*2.0), A=(1.0-see)*on;
  o0=vec4(vec3(0.03,0.026,0.022)*A,A); o1=vec4(film(em)*on,A); o2=vec4(vec2(0.5)*A,0.0,A); }`;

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
// into: x, y, r, k), ph (where in its own time it is: those carried would all burn alike), car (what it burns round or on: x, y, a, K), vx and vy (it's carried: the flames stream out behind)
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
    gl.uniform4f(u.uH, q.h, q.k, q.f || 1, (GS.time + (q.ph || 0)) % 1000);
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

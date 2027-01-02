/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the ground is made of. The town is painted into one picture (world/map.js: its colours, its lanes, its stains,
// the dead who stay where they fell), at a pixel and a half to the unit: soft, next to people drawn in 3D at the
// screen's own sharpness. Here that picture is laid over real surfaces drawn at full sharpness: dead grass and bare
// dirt growing into each other, asphalt with its chippings and its cracks, concrete, gravel. Each surface is a colour
// against its own average (so the picture keeps its colours, and each place its own) and a height the lights catch.
// The grass creeps over the edge of the walks and the lots; the paint on the road wears off the high stones first.
// And the things that lie on it, modelled: heaps of broken concrete, clumps of dead grass. All of it made by
// tools/ground/build.py. Without it (the pack didn't come) the painted ground is drawn as it was.
import { treeLean } from '../world/trample.js';
import { GS } from '../core/gs.js';
import { NIGHT } from './draw-player.js';
import { clamp, rand, randi } from '../core/util.js';
import { PACK, picture } from '../core/assets.js';
import { DLOOK } from '../core/profile.js';
import { FS_VS } from './bake.js';
import { OUT3, gl, soon } from './gl.js';
import { RW, bset, emptyVAO, flush, gfxPreset, quad, setH, viewH, viewW } from './sprites.js';
import {
  LAYOUT,
  MH,
  MOUNDS,
  MW,
  ROAD,
  TILE,
  WH,
  WW,
  grid,
  houses,
  texMapA,
  texMapE,
  texMapN,
  ttype,
} from '../world/map.js';
import { PIT, POOL, SPAN, onSpanT, riverPh } from '../world/layouts.js';
import { spanLeaf, spanOpen } from '../game/drawbridge.js';
import { poolState } from '../game/pool.js';
import { texFromCanvas } from '../world/nav.js';
import { hollowAt } from '../world/stains.js';
import { shockLean, shocking } from '../world/shock.js';

export const GROUND = {
  on: false,
  K: { grass: 0.72, asphalt: 0.78, concrete: 0.75, gravel: 0.66, dirt: 0.75 }, // how much of each surface's colour shows
};
const SIZE = 256, // units of street a surface covers before it comes round again
  N = 1024;
let P = null, // the program
  texM = null, // the surfaces: colour, and height in alpha
  texT = null, // the things that lie on it, their normals, and nothing glowing
  texTN = null,
  tex0 = null,
  texId = null, // which surface each tile is
  texDip = null, // how deep the rain stands (dipsNow)
  texNz = null; // soft noise, a cell's four corners to a pixel
export const TH = {}; // name -> its place in the sheet
let RUB = [];

const FS = () => `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2D uAlb; uniform sampler2D uEmi; uniform sampler2D uNrm; uniform sampler2DArray uM; uniform sampler2D uId;
uniform vec4 uCam; uniform vec2 uW; uniform vec3 uGr; uniform vec2 uDry; uniform float uK[5]; uniform float uHi; uniform float uRW; uniform vec4 uRiv; uniform vec4 uSpn; uniform vec4 uLf; uniform vec4 uPol; uniform vec4 uPoS; uniform vec2 uPoW; uniform vec4 uSk; uniform sampler2D uDip; uniform sampler2D uNz; uniform vec2 uPud; uniform vec4 uGrv[12]; uniform int uGn;
in vec2 vUv;
${OUT3}float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// (soft noise: the four corners of a cell in one look at a small picture of them, worked out once. Six to thirty of these to a pixel)
float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); vec4 c=texelFetch(uNz,ivec2(i)&255,0); vec2 m=mix(c.xz,c.yw,f.x); return mix(m.x,m.y,f.y); }
int id(vec2 w){ return int(texelFetch(uId,clamp(ivec2(floor(w/${TILE}.0)),ivec2(0),ivec2(${MW - 1},${MH - 1})),0).r*255.0+0.5); }
// a surface at w: twice over, turned and shifted, one giving way to the other in patches, so it never shows its repeat
struct S { vec3 c; float h; vec2 g; };
S surf(int k, vec2 w, float lod, float pat){
  float l=float(k); const float e=1.0/${N}.0, z=1.0/${SIZE}.0; S s;
  vec2 u=w*z; vec4 a=textureLod(uM,vec3(u,l),lod); float ax=textureLod(uM,vec3(u+vec2(e,0),l),lod).a, ay=textureLod(uM,vec3(u+vec2(0,e),l),lod).a;
  s.c=a.rgb; s.h=a.a; s.g=vec2(ax-a.a,ay-a.a);
  if(uHi>0.5 && pat>0.003){ vec2 v=vec2(-w.y,w.x)*z+vec2(0.37,0.71); vec4 b=textureLod(uM,vec3(v,l),lod);
    float bx=textureLod(uM,vec3(v+vec2(0,e),l),lod).a, by=textureLod(uM,vec3(v-vec2(e,0),l),lod).a; // (turned a quarter: so are its slopes)
    s.c=mix(s.c,b.rgb,pat); s.h=mix(s.h,b.a,pat); s.g=mix(s.g,vec2(bx-b.a,by-b.a),pat); }
  return s; }
// Mill River: its banks are the layout's two curves (world/layouts.js riverAt). Deep and dark in the middle and brown at the
// edges, running down the screen: ripples the lamps and the moon catch, streaks of foam drawn out along the current,
// broken white where it meets a bank or a pier. Under the bridge but for the part that's up (uSpn)
// The surface is ripples of three sizes, each lying its own way and running at its own pace, bent round slow eddies; and
// lanes along the current where it runs smooth as glass between ones where it's broken up (it was one ripple, lying
// flat across the river: rows of dashes all over the screen)
const mat2 RT=mat2(0.94,0.34,-0.34,0.94);
vec2 eddy(vec2 w, float t){ vec2 p=w*0.017-vec2(0.0,t*0.16); return w+vec2(vn(p+5.0)-0.5,vn(p+31.0)-0.5)*20.0; }
float swl(vec2 q, float t){ return vn(q*vec2(0.045,0.040)-vec2(0.0,t*0.62)+7.0)*0.40+vn((RT*(q-vec2(0.0,t*13.0)))*vec2(0.075,0.140)+3.0)*0.28+vn(((q-vec2(t*1.5,t*9.0))*RT)*vec2(0.170,0.290))*0.20+vn((RT*(q-vec2(0.0,t*7.0)))*vec2(0.42,0.60)+19.0)*0.12; }
// how far in from its banks (less than nothing: up on the bank), the edge wandering in and out as mud does; which way the
// water lies from there
float shore(vec2 w, out float to){ float ph=uRiv.y, ty=w.y/${TILE}.0;
  float l=(25.0+sin(ty*0.21+ph)*1.4+sin(ty*0.53+ph*2.0)*0.45)*${TILE}.0, r=(34.5+sin(ty*0.17+ph+2.0)*1.3+sin(ty*0.61+ph*3.0)*0.4)*${TILE}.0;
  to=w.x-l<r-w.x?1.0:-1.0; return min(w.x-l,r-w.x)+(vn(w*0.034+3.0)-0.5)*15.0+(vn(w*0.13+11.0)-0.5)*6.0; }
bool river(vec2 w, out vec3 c, out vec2 n){
  if(uRiv.x<0.5) return false; float t=uRiv.z, to, in0=shore(w,to); in0+=1.6*sin(t*0.8+w.y*0.05)*vn(w*0.02+t*0.1); if(in0<0.0) return false; // (it laps a little)
  bool gap=w.x>uSpn.x&&w.x<uSpn.z&&w.y>uSpn.y-7.0&&w.y<uSpn.w+7.0; float dy=max(uSpn.y-7.0-w.y,w.y-uSpn.w-7.0); // (how far from the bridge)
  if(dy<0.0&&!(gap&&uRiv.w>0.5)) return false;
  vec2 q=eddy(w,t); float a=swl(q,t), lane=smoothstep(0.30,0.72,vn(vec2(q.x*0.030,q.y*0.0055-t*0.10)+17.0)); lane=mix(0.30,1.0,max(lane,smoothstep(60.0,10.0,in0))); // (rougher along its banks)
  n=vec2(a-swl(q+vec2(2.0,0.0),t),a-swl(q+vec2(0.0,2.0),t))*1.9*lane;
  c=mix(vec3(0.125,0.120,0.088),vec3(0.040,0.062,0.070),smoothstep(0.0,95.0,in0+18.0*(a-0.5))); c*=0.75+0.5*a;
  c+=vec3(0.115,0.150,0.180)*smoothstep(-0.20,0.40,dot(n,vec2(-0.45,-0.90)))*(0.35+0.65*smoothstep(10.0,80.0,in0)); // the sky in it, on the side of each ripple that faces it
  float st=vn(vec2(q.x*0.10,q.y*0.010-t*0.30)+11.0), fo=smoothstep(0.70,0.92,st)*smoothstep(0.42,0.72,vn(vec2(q.x*0.34,q.y*0.13-t*1.7)))*0.13;
  float sh=smoothstep(26.0,0.0,in0+8.0*(a-0.5)); c=mix(c,vec3(0.135,0.112,0.076)*(0.75+0.5*vn(w*0.4)),sh*0.75); n*=1.0-0.6*sh; // over the mud it's shallow, and lies stiller
  float e=smoothstep(3.6+3.0*a,0.6,in0)+0.7*smoothstep(2.2,0.4,abs(in0-9.0-7.0*a-2.0*sin(t*0.7+w.y*0.03))); fo=max(fo,e*0.42*smoothstep(0.40,0.72,vn(vec2(w.x*0.22,w.y*0.16-t*0.9)))); // foam, caught in scraps along the edge
  if(dy>0.0&&w.y>uSpn.w){ float pr=min(abs(w.x-uSpn.x+8.0),abs(w.x-uSpn.z-8.0)); fo=max(fo,smoothstep(16.0+dy*0.10,4.0,pr)*smoothstep(130.0,10.0,dy)*(0.10+0.4*vn(vec2(w.x*0.4,w.y*0.12-t*2.2)))); } // the wakes of its piers
  c=mix(c,vec3(0.36,0.39,0.37),fo);
  c*=dy>0.0?mix(w.y<uSpn.y?0.72:0.38,1.0,smoothstep(0.0,34.0,dy)):1.0; // the bridge's shadow
  if(gap&&dy<0.0){ float s=min(w.x-uSpn.x,uSpn.z-w.x); if(s<13.0){ c=vec3(0.27,0.27,0.25)*(0.75+0.4*vn(w*0.35))*(s<3.0?0.35:1.0); n=vec2(0.0); return true; } c*=mix(0.35,1.0,smoothstep(13.0,44.0,s)); } // the piers it lifts off
  return true; }
// the Starlite's pool: weeks of leaves and dirt in it, its tiles still showing through, the deep end to the right. The far
// wall shows above the water (the camera's tilt). uPoS: on, the time, how live it is, how much blood is in it
bool pool(vec2 w, out vec3 c, out vec2 n, out vec3 em){
  if(uPoS.x<0.5) return false; vec2 m=(uPol.xy+uPol.zw)*0.5, hf=(uPol.zw-uPol.xy)*0.5, q=abs(w-m)-hf+22.0; float d=22.0-length(max(q,0.0))-min(max(q.x,q.y),0.0); if(d<0.0) return false;
  float t=uPoS.y; em=vec3(0.0); float north=w.y-uPol.y, wall=5.5;
  { vec2 u=vec2(w.x,w.y-wall); vec2 q2=abs(u-m)-hf+22.0; float d2=22.0-length(max(q2,0.0))-min(max(q2.x,q2.y),0.0);
    if(d2<0.0&&w.y<m.y){ vec2 g=abs(fract(vec2(w.x/5.0,north/2.75))-0.5); float l=max(smoothstep(0.40,0.48,g.x),smoothstep(0.34,0.46,g.y)); c=mix(vec3(0.20,0.37,0.42),vec3(0.42,0.42,0.38),l)*(0.95-0.09*north)*(0.7+0.5*vn(w*0.3)); n=vec2(0.0,0.45); return true; } }
  float a=vn(w*0.075+vec2(t*0.35,-t*0.22))*0.6+vn(w*0.19+vec2(-t*0.5,t*0.31))*0.4, ax=vn((w+vec2(2,0))*0.075+vec2(t*0.35,-t*0.22))*0.6+vn((w+vec2(2,0))*0.19+vec2(-t*0.5,t*0.31))*0.4, ay=vn((w+vec2(0,2))*0.075+vec2(t*0.35,-t*0.22))*0.6+vn((w+vec2(0,2))*0.19+vec2(-t*0.5,t*0.31))*0.4;
  n=vec2(a-ax,a-ay)*1.5; float deep=smoothstep(uPol.x,uPol.z,w.x);
  vec2 f=w+n*22.0; vec2 g=abs(fract(f/10.0)-0.5); float grout=max(smoothstep(0.43,0.49,g.x),smoothstep(0.43,0.49,g.y));
  c=mix(vec3(0.21,0.37,0.38),vec3(0.095,0.21,0.23),deep); c*=1.0-0.28*grout; float lane=min(abs(f.y-m.y+34.0),abs(f.y-m.y-34.0)); c=mix(c,vec3(0.035,0.07,0.10),0.7*smoothstep(4.6,3.6,lane)*step(uPol.x+34.0,f.x)*step(f.x,uPol.z-34.0));
  float cst=vn(f*0.13+vec2(t*0.5,t*0.4))-vn(f*0.13-vec2(t*0.42,-t*0.5)+9.0); c*=0.86+0.26*smoothstep(0.13,0.0,abs(cst))+0.22*a; // the light broken up on its floor
  float dirt=vn(w*0.021+4.0)*0.6+vn(w*0.06+9.0)*0.4; c=mix(c,vec3(0.10,0.115,0.06),0.42*smoothstep(0.42,0.75,dirt));
  float lf=vn(w*0.32+vec2(t*0.02,0.0)+31.0), edge=smoothstep(34.0,4.0,d); c=mix(c,vec3(0.17,0.11,0.05)*(0.6+0.8*vn(w*1.3)),smoothstep(0.865-0.15*edge,0.90-0.15*edge,lf)); // leaves, blown up along its sides
  c=mix(c,vec3(0.17,0.018,0.014),min(0.85,uPoS.w*(0.55+0.9*vn(w*0.03+vec2(t*0.03,2.0)))));
  c*=mix(0.45,1.0,smoothstep(0.0,7.0,d)); c*=mix(0.62,1.0,smoothstep(wall,wall+20.0,north)); // the wall's shadow on it
  if(uPoS.z>0.0){ float s=floor(t*17.0); vec2 j=vec2(hs(vec2(s,3.0)),hs(vec2(s,7.0)))*90.0; float v=abs(vn(w*0.034+j)*0.5+vn(w*0.095+j.yx)*0.27+vn(w*0.30+j)*0.23-0.5), fl=0.35+0.65*hs(vec2(s,1.0)); // the current, running over it: most where the sign lies, and never all over it at once
    float near=exp(-length((w-uPoW)*vec2(0.8,1.0))/95.0), on=smoothstep(0.50,0.74,vn(w*0.017+j*1.7)+0.45*near);
    em=(vec3(0.85,1.25,2.0)*smoothstep(0.0055,0.0,v)*on+vec3(0.06,0.12,0.24)*smoothstep(0.05,0.0,v)*on+vec3(0.016,0.03,0.052)+vec3(0.12,0.19,0.32)*near*near*(0.5+a))*uPoS.z*fl; }
  return true; }
// Graves (graves(), below): dug open, caved in, burst from under, or lately filled. Dug, one's a hole and not a dark patch:
// the camera leans, so its far wall shows, spade-cut, topsoil over clay with the grass's roots hanging from it, and the
// bottom's well down in the dark. uGrv: where, k: 0 open, to 1 as it caves in, 3 a fresh mound, 4 and up burst (4+ how far, its turn in z's fraction)
void grave(vec2 w, vec4 g, float lod, float n1, float n2, float n3, float raw, inout vec3 p, inout vec2 n, inout float sp){
  vec2 q=w-g.xy; if(abs(q.x)>40.0||abs(q.y)>60.0) return;
  float wob=(n2-0.5)*3.0+(n3-0.5)*1.4; S b=surf(4,w*1.3+19.0,lod,0.0);
  vec3 md=vec3(0.30,0.225,0.145)*(0.5+0.95*b.h)*(0.8+0.4*n1); vec2 mn=-b.g*1.3+vec2(n3-0.5,vn(w*0.9+40.0)-0.5)*0.5;
  float d, dp=0.0, wall=0.0, yn=0.0, side; vec2 u=vec2(0.0);
  if(g.z>2.5&&g.z<3.5){ // a fresh mound: heaped higher along its middle, slumping at the edges
    vec2 a=abs(q)-vec2(4.0,13.0); d=length(max(a,0.0))+min(max(a.x,a.y),0.0)-7.5+wob*0.9; float on=smoothstep(1.2,-1.2,d)*raw, up=clamp(-d/8.0,0.0,1.0);
    vec2 o=vec2(q.x,sign(q.y)*max(abs(q.y)-13.0,0.0)); p*=1.0-0.35*smoothstep(7.0,0.0,length(max(abs(q-vec2(2.5,2.0))-vec2(10.0,19.0),0.0))); // (its shade)
    p=mix(p,md*(0.72+0.45*up),on); n=mix(n,o/9.0*(1.0-0.55*up)+mn,on); sp=mix(sp,0.05,on); return; }
  if(g.z<1.5){ d=max(abs(q.x)-17.0,abs(q.y)-37.0)+wob*0.7; yn=q.y+37.0-wob*0.7; side=17.0-abs(q.x); wall=23.0*(1.0-g.z)+0.01; }
  else { float an=atan(q.y,q.x)+g.w*3.0, r=length(q*vec2(1.0,0.88)), R=(12.5+3.0*sin(an*3.0+g.x)+2.2*sin(an*5.0+g.y)+wob)*(g.z-4.0); d=r-R; side=-d; wall=9.0*(g.z-4.0); yn=1e3;
    if(d<0.0){ vec2 v=q-vec2(0.0,wall); float a2=atan(v.y,v.x)+g.w*3.0; yn=length(v*vec2(1.0,0.88))>(12.5+3.0*sin(a2*3.0+g.x)+2.2*sin(a2*5.0+g.y)+wob)*(g.z-4.0)&&q.y<4.0?wall*0.5+d*0.4:wall+6.0; }
    u=q/max(r,1.0); }
  if(d>0.0){ // round it: the turf trodden off and earth spilt; burst, a ring of it thrown up
    float w0=g.z>3.5?8.0*(g.z-4.0):5.0, on=smoothstep(w0+5.0,w0-2.0,d+6.0*(n1-0.5)+4.0*(n2-0.5))*raw; vec3 c=md*0.85; vec2 k=mn;
    if(g.z>3.5){ float h=clamp(d/w0,0.0,1.0); k+=u*(h-0.35)*1.3; c*=1.05+0.25*h; }
    p=mix(p,c,on); n=mix(n,k,on); sp=mix(sp,0.05,on); return; }
  float z=clamp(yn/wall,0.0,1.0);
  if(yn<wall){ // the far wall
    float st=z*9.0+1.6*(vn(vec2(w.x*0.09,z*2.0))-0.5), sc=vn(vec2(w.x*0.36,yn*0.05+g.x)); vec3 c=mix(vec3(0.36,0.255,0.155),vec3(0.25,0.19,0.135),smoothstep(0.35,0.65,vn(vec2(w.x*0.03,st)))); // clay, in beds
    c=mix(vec3(0.12,0.09,0.06),c,smoothstep(0.16,0.34,z+0.12*(n2-0.5))); c*=(0.55+0.9*b.h)*(0.78+0.44*sc);
    float rt=smoothstep(0.80,0.90,vn(vec2(w.x*0.75+0.12*yn,yn*0.06+g.y)))*smoothstep(0.62,0.25,z+0.4*n1); c=mix(c,vec3(0.30,0.25,0.17),rt*0.7); // roots
    p=c*mix(0.95,0.13,pow(z,0.7))*mix(0.55,1.0,smoothstep(0.0,4.0,side)); n=vec2((sc-vn(vec2(w.x*0.36+0.35,yn*0.05+g.x)))*2.2,0.42)+mn*0.5; }
  else { p=md*mix(0.05,0.2,smoothstep(0.38,0.72,0.55*b.h+0.6*vn(w*0.2+70.0)))*mix(0.3,1.0,smoothstep(0.0,8.0,side))*mix(0.6,1.0,smoothstep(0.0,9.0,yn-wall)); n=mn*0.5; // the bottom
    if(g.z>0.0&&g.z<1.5){ float v=vn(w*0.16+60.0); p=mix(p,md*0.85*mix(0.8,1.05,smoothstep(0.0,-7.0,d))*(0.7+0.6*v),g.z); n=mix(n,mn+vec2(v-vn(w*0.16+vec2(60.3,60.0)),v-vn(w*0.16+vec2(60.0,60.3)))*3.0,g.z); } } // (its sides coming in, it fills)
  p*=mix(smoothstep(0.0,1.6,min(side,-d)+0.35),1.0,g.z<1.5?g.z:0.0); sp=0.06; }
void main(){
  vec2 w=uCam.xy+vec2(vUv.x,1.0-vUv.y)*uCam.zw, uv=w/uW; float pw=uCam.z/uRW, lod=max(0.0,log2(pw*4.0)-0.25); // (seen square on, at one size: one level of detail for all of it)
  // the bridge going up: each half is this same road, turned up at its hinge with all that lies on it. A spot u along it
  // has come in by its cosine and stands its sine high, so here is shown the spot of the road that's there by now.
  // uLf: the cosine, how far up the screen a step along it has gone, the sine, how long a half is
  float leaf=0.0;
  if(uLf.w>0.0){ float d=w.x<(uSpn.x+uSpn.z)*0.5?1.0:-1.0, u=(d>0.0?w.x-uSpn.x:uSpn.z-w.x)/uLf.x, y=w.y+u*uLf.y;
    if(u>0.0&&u<uLf.w&&y>uSpn.y-7.0&&y<uSpn.w+7.0){ leaf=d; w=vec2(d>0.0?uSpn.x+u:uSpn.z-u,y); uv=w/uW; pw/=uLf.x; lod=max(0.0,log2(pw*4.0)-0.25); } }
  vec4 p4=texture(uAlb,uv); vec3 p=p4.rgb; float raw=p4.a; // (alpha: how much of the bare ground still shows; a body baked in covers it)
  vec4 nb=texture(uNrm,uv); vec2 n=nb.rg*2.0-1.0; float sp=nb.b;
  if(leaf==0.0){ vec3 rc; vec2 rn; if(river(w,rc,rn)){ float l=length(rn); if(l>0.8) rn*=0.8/l; o0=vec4(rc,1.0); o1=vec4(0.0,0.0,0.0,1.0); o2=vec4(rn*0.5+0.5,0.72,1.0); return; } }
  { vec3 rc, re; vec2 rn; if(pool(w,rc,rn,re)){ float l=length(rn); if(l>0.8) rn*=0.8/l; o0=vec4(rc,1.0); o1=vec4(re,1.0); o2=vec4(rn*0.5+0.5,0.78,1.0); return; } }
  vec2 gx=dFdx(uv), gy=dFdy(uv); // (for what's read beside where it's shown: at the seam between the two it was a pale line)
  int k=id(w); bool hard=(k>=1&&k<=3)||k==7; // (7: the bridge that lifts. Left out, it was the river bank to what comes below, and lay under its mud and stones)
  float n1=vn(w*0.06), n2=vn(w*0.21+7.0), n3=vn(w*0.9+3.0);
  // Where grass meets a road or a lot there is no ruled line: the edge wanders, the corners are broken off, and the
  // last hand of asphalt is crumbled and lies a little higher than the dirt. (uId's green: how much grass, blue: ground
  // that may do this. Read between the tiles they run smoothly from one to the next.)
  float crumb=0.0; vec2 lip=vec2(0);
  if(k==0||k==1||k==3){ vec2 iu=w/uW, ie=vec2(0.22)/vec2(${MW}.0,${MH}.0); vec4 q=texture(uId,iu);
    if(q.g>0.02&&q.g<0.98&&q.b>0.55){ float may=smoothstep(0.55,0.95,q.b);
      float e=q.g-0.5+may*((n1-0.5)*0.62+(n2-0.5)*0.34+(n3-0.5)*0.10);
      vec2 g=vec2(texture(uId,iu+vec2(ie.x,0)).g-texture(uId,iu-vec2(ie.x,0)).g,texture(uId,iu+vec2(0,ie.y)).g-texture(uId,iu-vec2(0,ie.y)).g); float gl=length(g); g=gl>0.001?g/gl:vec2(0);
      if(may>0.02){ if(e>0.0&&k!=0){ k=0; p=mix(uGr*(0.78+0.3*n1),p,mix(1.0,0.25,raw)); }
        else if(e<0.0&&k==0){ vec2 a=w-g*(6.0+34.0*q.g); int ka=id(a); if(ka==0){ a-=g*14.0; ka=id(a); } if(ka==1||ka==3){ k=ka; p=mix(p,textureGrad(uAlb,a/uW,gx,gy).rgb,raw); } }
        hard=k!=0; float d=e*${TILE}.0; crumb=hard?smoothstep(-7.0,-0.5,d+n3*3.0-1.5)*may:0.0; lip=g*(smoothstep(-3.5,-0.6,d)*smoothstep(1.6,0.2,d))*may*(k==3?0.25:0.6);
        if(!hard) p*=mix(1.0,0.80,smoothstep(9.0,0.0,d)*may); } } }
  if(k==2){ // the grass comes in over the edge of the walks, in tongues
    float r=(k==1?2.0:3.4)*n2+(n1>0.5?22.0*(n1-0.5)*(0.35+n2):0.0)+n3*1.6-0.7; if(k==3) r=r*1.7+7.0*n1;
    if(r>0.0){ vec2 to=id(w+vec2(r,0))==0?vec2(1,0):id(w-vec2(r,0))==0?vec2(-1,0):id(w+vec2(0,r))==0?vec2(0,1):id(w-vec2(0,r))==0?vec2(0,-1):vec2(0);
      if(to!=vec2(0)){ k=0; p=mix(p,textureGrad(uAlb,(w+to*(r+7.0))/uW,gx,gy).rgb,raw); } } // (the very lawn it grows from: in the lawns' common green it met its own along a ruled line)
  }
  else if(k==0){ vec2 tl=fract(w/${TILE}.0)*${TILE}.0, d=vec2(tl.x<3.0?-1.0:tl.x>${TILE}.0-3.0?1.0:0.0,tl.y<3.0?-1.0:tl.y>${TILE}.0-3.0?1.0:0.0); // (and where it meets a walk, none of the walk's own edge on it)
    if(d.x!=0.0&&id(w+vec2(d.x*3.0,0))==2) p=mix(p,textureGrad(uAlb,(w-vec2(d.x*6.0,0))/uW,gx,gy).rgb,raw); else if(d.y!=0.0&&id(w+vec2(0,d.y*3.0))==2) p=mix(p,textureGrad(uAlb,(w-vec2(0,d.y*6.0))/uW,gx,gy).rgb,raw); }
  float pat=smoothstep(0.42,0.58,vn(w*0.011+20.0)+(n2-0.5)*0.25);
  S s; float str, bump; vec2 ring=vec2(0.0);
  if(k==0){
    float d=vn(w*0.0045)*0.55+vn(w*0.017+9.0)*0.33+n1*0.12; d=smoothstep(uDry.x,uDry.y,d); // 1: bare dirt
    S a=surf(0,w,lod,pat);
    s=a; str=uK[0]; bump=2.6;
    if(d>0.001){ S b=surf(4,w,lod,pat); float t=d>=0.999?1.0:smoothstep(-0.12,0.12,(d-0.5)*1.25+(b.h-a.h)*0.45*(1.0-abs(d*2.0-1.0)));
      s.c=mix(a.c,b.c,t); s.g=mix(a.g,b.g,t); s.h=mix(a.h,b.h,t); str=mix(str,uK[4],t); bump=mix(bump,2.4,t); p*=mix(vec3(1.0),vec3(1.06,0.98,0.90),t); }
  } else if(k==1){
    s=surf(1,w,lod,pat); str=uK[1]; bump=1.7;
    // lane paint: brighter than any road. It goes first where the stones stand up and the wheels run
    float m=max(p.r,max(p.g,p.b)), pt=smoothstep(0.375,0.45,m)*raw;
    if(pt>0.0){ float keep=smoothstep(0.12,0.42,vn(w*0.045+40.0)*0.50+vn(w*0.45)*0.30+(0.62-s.h)*0.75); keep=0.12+0.88*keep; p=mix(p,vec3(0.332,0.336,0.345),pt*(1.0-keep));  str=mix(str,0.55,pt*keep); }
  } else if(k==2){ s=surf(2,w,lod,pat); str=uK[2]; bump=1.5; }
  else if(k==3){ s=surf(3,w,lod,pat); str=uK[3]; bump=2.6; }
  else if(k==7){ s=surf(2,w,lod,pat); str=0.35; bump=0.4; float f=1.0-smoothstep(0.35,0.9,pw/2.2); vec2 q=abs(fract(w/vec2(9.0,4.5))-0.5); float bar=max(smoothstep(0.36,0.46,q.x),smoothstep(0.30,0.42,q.y)); p*=mix(1.0,mix(0.62,1.28,bar),f*raw); } // the steel that lifts, its grating
  else { s=surf(2,w,lod,pat); str=k==5?0.5:0.0; bump=k==5?0.9:0.0; }
  // water standing in the low places (dipsNow), some of it always there and the rest filling while it rains: first between
  // the stones, then over them, and the edge creeps out as it rises; wet ground round it, and brown water where it stands on earth
  if(k<5){ vec2 dq=texture(uDip,uv).rg*1.5-0.7; float dp=max(uPud.x>0.02?dq.r-(1.0-uPud.x)*0.72:-1.0,dq.g-0.05*(1.0-uPud.x));
    if(dp>-0.65){ float f=dp+(n2-0.5)*0.22+(n3-0.5)*0.09-(s.h-0.45)*(k==0?0.34:k==3?0.30:0.16), dm=smoothstep(-0.42,0.02,f)*raw, wa=smoothstep(-0.015,0.075,f)*raw, de=smoothstep(0.02,0.62,f);
      p*=1.0-0.34*dm*(1.0-wa); sp=mix(sp,0.50,dm*(1.0-wa)*0.8); // (damp)
      p=mix(p,mix(p,mix(vec3(0.055,0.066,0.078),vec3(0.150,0.118,0.078),k==3?1.0:smoothstep(0.1,0.9,texture(uId,uv).g)),0.25+0.60*de),wa); sp=mix(sp,0.70+0.22*smoothstep(0.03,0.22,f),wa);
      if(uPud.y>0.0&&wa>0.3) for(int j=0;j<3;j++){ // drops landing in it, each opening a ring
        vec2 q=w/13.0+vec2(0.37,0.61)*float(j), c=floor(q); float t=uSk.w*1.9+hs(c+float(j)*5.0)*9.0, r0=floor(t), a=t-r0; vec2 o=vec2(hs(c+r0*1.7),hs(c.yx+r0*2.3))*0.5+0.25, d=q-c-o; float l=length(d)*13.0, x=l-a*5.0;
        if(hs(c+r0*0.31+7.0)<uPud.y*0.8) ring+=d/max(length(d),0.01)*sin(clamp(x*2.2,-3.14,3.14))*(1.0-a)*smoothstep(0.05,0.3,a)*0.26*wa; } } }
  float wet=smoothstep(0.55,0.70,sp); str*=1.0-0.6*wet; bump*=(1.0-0.85*wet)*raw; // under water it's only seen through
  p*=mix(vec3(1.0),s.c/0.45,str*raw);
  if(crumb>0.0){ float c=crumb*smoothstep(0.35,0.75,vn(w*0.55+17.0)*0.6+(1.0-s.h)*0.55); p=mix(p,mix(uGr,vec3(0.20,0.18,0.15),0.5)*(0.7+0.6*s.h),c*0.75*raw); } // its edge gone to crumbs and dirt
  p*=1.0-0.5*smoothstep(0.55,0.90,sp)*raw; n*=1.0-0.7*wet; // standing water: dark, and flat
  { vec2 q=min(w,uW-w); float e=min(q.x,q.y); p*=mix(1.0,0.10+0.16*n1,1.0-smoothstep(6.0,70.0,e+n2*22.0)); } // past the barriers at the edge, the dark
  if(uRiv.x>0.5&&!hard){ // down to the river: the turf breaks off at a lip, and under it mud slopes to the water, wetter the lower it lies
    float to, o=-shore(w,to), wd=30.0+34.0*(vn(w*0.016+50.0)-0.35)+(n2-0.5)*15.0+(n3-0.5)*2.5;
    if(o<wd){ float k1=clamp(o/wd,0.0,1.0), on=smoothstep(0.0,3.5+5.0*n2,wd-o)*raw; S b=surf(4,w*1.25+37.0,lod,pat);
      float wt=smoothstep(0.62,0.05,k1+(n1-0.5)*0.35), run=vn(vec2(w.y*0.062+0.9*vn(w*0.03+9.0),w.x*0.021)+60.0)*0.65+vn(w*0.045+70.0)*0.35; // (gullies where the rain runs down it)
      vec3 md=mix(vec3(0.345,0.285,0.205),vec3(0.175,0.142,0.098),wt)*(0.62+0.85*b.h)*(0.82+0.36*run);
      vec2 g=w/7.5, gi=floor(g); float st=0.0; vec2 sn=vec2(0.0);
      for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 c=gi+vec2(i,j); float h=hs(c+3.0); if(h>0.24-0.16*k1) continue; vec2 q=(g-c-vec2(hs(c+7.0),hs(c+19.0)))*(1.0+h*vec2(2.0,3.4)); float rr=0.24+1.1*h, z=1.0-dot(q,q)/(rr*rr); if(z>st){ st=z; sn=q/rr; } }
      float ro=smoothstep(0.0,0.25,st); md=mix(md,vec3(0.40,0.385,0.355)*(0.55+0.5*b.h)*(1.0-0.45*wt),ro); // stones in it
      float lp=smoothstep(12.0,2.0,wd-o)*smoothstep(0.35,0.62,vn(w*0.022+90.0)+0.15*n2); md*=1.0-0.50*lp*(1.0-ro); // under the lip
      p=mix(p,md,on); sp=mix(sp,mix(0.06,0.50,wt*(1.0-0.4*ro)),on);
      n=mix(n,vec2(to*(0.16+0.40*lp),0.0)-b.g*1.1+vec2(0.0,vn(w*vec2(0.021,0.062)+80.0)-vn(w*vec2(0.021,0.062)+vec2(80.0,80.2)))*0.9*(1.0-lp)+sn*ro*0.75,on); s.g*=1.0-on; }
    else { float u=smoothstep(wd+13.0,wd,o)*raw; p*=1.0-0.20*u; n.x+=to*0.16*u; } }
  float fine=clamp(1.6-pw*1.1,0.0,1.0); // (drawn small, its relief is only sparkle)
  n-=s.g*bump*(0.35+0.65*fine); n+=lip*raw+ring; float l=length(n); if(l>0.95) n*=0.95/l;
  vec3 em=texture(uEmi,uv).rgb*1.2;
  if(wet>0.0){ // what stands in the road mirrors the night: clouds going over, darker where it's deep, and a breath of wind on it
    float dp=smoothstep(0.55,0.86,sp), cl=vn(w*0.021+uSk.w*vec2(0.10,0.05))*0.65+vn(w*0.05-uSk.w*vec2(0.07,0.12)+5.0)*0.35;
    em+=uSk.rgb*dp*(-0.06+0.55*smoothstep(0.30,0.80,cl)); n+=vec2(vn(w*vec2(0.10,0.23)+uSk.w*0.7)-0.5,vn(w*vec2(0.10,0.23)-uSk.w*0.6+9.0)-0.5)*0.10*dp; sp=mix(sp,1.0,dp); }
  { int gi=-1; float gd=1.0; for(int i=0;i<uGn;i++){ vec2 q=abs(w-uGrv[i].xy)/vec2(40.0,60.0); float d=max(q.x,q.y); if(d<gd){ gd=d; gi=i; } } if(gi>=0) grave(w,uGrv[gi],lod,n1,n2,n3,raw,p,n,sp); } // (the nearest: all of a grave within the loop was half this shader's time to build)
  n.x-=leaf*uLf.z; // (it faces back over its hinge)
  { float l=length(n); if(l>0.95) n*=0.95/l; }
  o0=vec4(p,1.0); o1=vec4(em,1.0); o2=vec4(n*0.5+0.5,sp,1.0);
}`;

const pic = p => (typeof p === 'string' ? picture(p) : p); // on its way already, or built in (the one-file version)
const pixels = im => {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
};
// its shader, set going as the page opens (gl.js soon). Not to be had, the painted ground is drawn as it was
export const groundWarm = () =>
  soon(
    FS_VS,
    FS(),
    q => {
      P = q;
      GROUND.on = !!texId;
    },
    e => console.warn('The First Dead: no ground surfaces this time, the painted ground stands in', e),
    3
  );
// the pictures in and onto the card, while the loading screen is up
export async function groundPrep() {
  const G = PACK.ground;
  if (!G || texId) return;
  try {
    const [m, h, t, n] = (await Promise.all([pic(G.m), pic(G.h), pic(G.t), pic(G.n)])).map(pixels);
    const L = 5;
    for (let i = 0; i < m.data.length; i += 4) m.data[i + 3] = h.data[i];
    texM = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texM);
    gl.texImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      gl.RGBA8,
      N,
      N,
      L,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(m.data.buffer)
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // the sheet of things: its normals carry its shape in alpha, as every sheet's do
    for (let i = 0; i < n.data.length; i += 4) {
      n.data[i + 2] = 10;
      n.data[i + 3] = t.data[i + 3];
    }
    const cv = d => {
      const c = document.createElement('canvas');
      c.width = d.width;
      c.height = d.height;
      c.getContext('2d').putImageData(d, 0, 0);
      return c;
    };
    texT = texFromCanvas(cv(t), true);
    texTN = texFromCanvas(cv(n), true);
    const z = document.createElement('canvas');
    z.width = z.height = 2;
    tex0 = texFromCanvas(z, false);
    for (const [nm, [x, y, w, hh, px = G.px]] of Object.entries(G.pos))
      TH[nm] = {
        w: w / px,
        h: hh / px,
        u0: x / t.width,
        v0: y / t.height,
        u1: (x + w) / t.width,
        v1: (y + hh) / t.height,
      };
    texId = gl.createTexture();
    GROUND.on = !!P;
  } catch (e) {
    console.warn('The First Dead: no ground surfaces this time, the painted ground stands in', e);
  }
}
// which surface each tile is, and where the heaps are: once the place is laid out (world/map.js bakeMap)
export function groundMap() {
  RUB = [];
  if (!GROUND.on) return;
  const d = new Uint8Array(MW * MH);
  for (let i = 0; i < MW * MH; i++) {
    const r = ROAD[i];
    d[i] = r === 1 || r === 3 ? 1 : r === 2 ? 2 : r === 4 ? 3 : 0;
    if (ttype[i] === 5) d[i] = 5;
    if (ttype[i] === 11) d[i] = 6;
    if (onSpanT(i % MW, (i / MW) | 0) && r === 1) d[i] = 7;
    if (ttype[i] === 2 && !((LAYOUT === 'quarry' || SPAN.on) && PIT.tiles.has(i)))
      RUB.push({
        i,
        x: ((i % MW) + 0.5) * TILE + rand(-3, 3),
        y: (((i / MW) | 0) + 0.5) * TILE + rand(-3, 3),
        r: TH['rub' + randi(0, 3)],
        s: rand(0.86, 1.02),
        f: Math.random() < 0.5 ? -1 : 1,
        t: rand(0.82, 1.02),
      });
  }
  for (const o of houses)
    for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (!d[y * MW + x]) d[y * MW + x] = 5;
  RUB.sort((a, b) => a.y - b.y);
  const px = new Uint8Array(MW * MH * 4);
  for (let i = 0; i < MW * MH; i++) {
    px[i * 4] = d[i];
    px[i * 4 + 1] = d[i] === 0 ? 255 : 0; // how much grass, and whether its edge may wander here
    px[i * 4 + 2] = (d[i] === 0 || d[i] === 1 || d[i] === 3) && !PIT.tiles.has(i) ? 255 : 0;
    px[i * 4 + 3] = 255;
  }
  gl.bindTexture(gl.TEXTURE_2D, texId);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MW, MH, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
}
// where water stands: GS.puddles, which the rain fills, and STANDING_WATER, which are there on any night (map.js: under the lamps, along
// the roads). How far in from its edge every spot is, a dot to four units, red for the one and green for the other: read by the
// shader, and by whoever walks through it (wetAt)
export const STANDING_WATER = { list: [] };
let dipsOf = null,
  dipsN = -1,
  stillOf = null,
  dipPx = null,
  dipNew = false;
let DIP_W = 0,
  DIP_H = 0;
const DIP_PX = 4;
function layDip(px, ch, x0, y0, rx, ry, a) {
  const at = hollowAt(Math.round(x0 * 3 + y0 * 17)),
    c = Math.cos(a),
    n = Math.sin(a),
    R = Math.ceil((Math.max(rx, ry) * 2.3) / DIP_PX),
    cx = Math.round(x0 / DIP_PX),
    cy = Math.round(y0 / DIP_PX);
  for (let j = Math.max(0, cy - R); j <= Math.min(DIP_H - 1, cy + R); j++)
    for (let i = Math.max(0, cx - R); i <= Math.min(DIP_W - 1, cx + R); i++) {
      const x = (i + 0.5) * DIP_PX - x0,
        y = (j + 0.5) * DIP_PX - y0,
        v = Math.round(clamp((at((x * c + y * n) / rx, (y * c - x * n) / ry) + 0.7) / 1.5, 0, 1) * 255),
        q = (j * DIP_W + i) * 2 + ch;
      if (v > px[q]) px[q] = v;
    }
}
function dipsNow() {
  const list = GS.puddles || [];
  if (dipsOf === list && dipsN === list.length && stillOf === STANDING_WATER.list) return;
  dipsOf = list;
  dipsN = list.length;
  stillOf = STANDING_WATER.list;
  DIP_W = (MW * TILE) / DIP_PX;
  DIP_H = (MH * TILE) / DIP_PX;
  dipPx = new Uint8Array(DIP_W * DIP_H * 2);
  for (const q of list) layDip(dipPx, 0, q.x, q.y, 17 * q.s, 10.5 * q.s, q.a);
  for (const q of STANDING_WATER.list) layDip(dipPx, 1, q.x, q.y, q.rx, q.ry, 0);
  dipNew = true;
}
function dipTexture() {
  dipsNow();
  if (!dipNew) return;
  dipNew = false;
  texDip = texDip || gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texDip);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, DIP_W, DIP_H, 0, gl.RG, gl.UNSIGNED_BYTE, dipPx);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
}
export function noiseTexture() {
  if (texNz) return texNz;
  const N = 256,
    v = new Uint8Array(N * N),
    px = new Uint8Array(N * N * 4),
    fr = q => q - Math.floor(q);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let a = fr(i * 0.1031),
        b = fr(j * 0.1031),
        c = a;
      const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
      a += d;
      b += d;
      c += d;
      v[j * N + i] = Math.round(fr((a + b) * c) * 255);
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = (i + 1) % N,
        l = (j + 1) % N;
      px.set([v[j * N + i], v[j * N + k], v[l * N + i], v[l * N + k]], (j * N + i) * 4);
    }
  texNz = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texNz);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  return texNz;
}
// is there water over the ground here, deep enough to splash in
export function wetAt(x, y) {
  dipsNow();
  const i = Math.floor(x / DIP_PX),
    j = Math.floor(y / DIP_PX);
  if (i < 0 || j < 0 || i >= DIP_W || j >= DIP_H) return false;
  const q = (j * DIP_W + i) * 2,
    f = v => (v / 255) * 1.5 - 0.7,
    pud = GS.pud || 0;
  return (pud > 0.02 && f(dipPx[q]) - (1 - pud) * 0.72 > 0.08) || f(dipPx[q + 1]) > 0.12;
}
const DRY = { town: [0.5, 0.66], highway: [0.34, 0.56], cemetery: [0.56, 0.72] }; // where the grass gives way to dirt, less and less of it
// the whole of the ground in view, in one go, into the scene's three pictures
// the graves on the screen, told to the ground: the Gravekeeper's (actors/grave-pits.js), those something got up out of
// (game/ways-up.js: it opens as it comes), and the lately filled ones about the hill (world/map.js)
const GRV = new Float32Array(48);
function graves(U) {
  let k = 0;
  const put = (x, y, t, a) => {
    if (k > 11 || Math.abs(x - GS.camX - viewW / 2) > viewW / 2 + 40) return;
    if (Math.abs(y - GS.camY - viewH / 2) > viewH / 2 + 60) return;
    GRV.set([x, y, t, a], k++ * 4);
  };
  for (const p of GS.pits || []) put(p.x, p.y, p.filled ? 1 : p.fill || 0, 0);
  for (const b of GS.burst || []) put(b.x, b.y, 4 + clamp((GS.time - b.t) / 0.45, 0.02, 1), b.a);
  for (const m of MOUNDS) put(m[0], m[1], 3, 0);
  gl.uniform1i(U.uGn, k);
  if (k) gl.uniform4fv(U.uGrv, GRV);
}
export function drawGround() {
  if (!GROUND.on || !texMapA) return false;
  flush();
  dipTexture();
  const U = P.u,
    D = (GS.RUN && GS.RUN.district) || 'town',
    g = DLOOK[D].ground,
    K = GROUND.K;
  gl.useProgram(P.p);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(emptyVAO);
  [
    [texMapA, gl.TEXTURE_2D, U.uAlb],
    [texMapE, gl.TEXTURE_2D, U.uEmi],
    [texMapN, gl.TEXTURE_2D, U.uNrm],
    [texM, gl.TEXTURE_2D_ARRAY, U.uM],
    [texId, gl.TEXTURE_2D, U.uId],
    [texDip, gl.TEXTURE_2D, U.uDip],
    [noiseTexture(), gl.TEXTURE_2D, U.uNz],
  ].forEach(([t, k, u], i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(k, t);
    gl.uniform1i(u, i);
  });
  gl.uniform4f(U.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.uniform2f(U.uW, WW, WH);
  gl.uniform3f(U.uGr, ...[1, 3, 5].map(k => (parseInt(g.slice(k, k + 2), 16) / 255) * 0.92));
  gl.uniform2f(U.uDry, ...DRY[D]);
  gl.uniform1fv(U.uK || U['uK[0]'], [K.grass, K.asphalt, K.concrete, K.gravel, K.dirt]);
  gl.uniform1f(U.uRW, RW);
  gl.uniform4f(U.uRiv, SPAN.on ? 1 : 0, riverPh(), GS.time % 4096, spanOpen() ? 1 : 0);
  gl.uniform4f(U.uLf, ...spanLeaf());
  gl.uniform4f(U.uSpn, SPAN.x0 * TILE, SPAN.y0 * TILE, SPAN.x1 * TILE, SPAN.y1 * TILE);
  gl.uniform4f(U.uPol, POOL.x0 * TILE, POOL.y0 * TILE, POOL.x1 * TILE, POOL.y1 * TILE);
  gl.uniform4f(U.uPoS, POOL.on ? 1 : 0, GS.time % 4096, ...poolState());
  gl.uniform2f(U.uPoW, POOL.sign[0], POOL.sign[1] + 84);
  gl.uniform4f(U.uSk, ...NIGHT.sky, GS.time % 4096);
  gl.uniform2f(U.uPud, GS.puddles ? GS.pud || 0 : 0, GS.ev === 'storm' ? 1 : 0);
  graves(U);
  gl.uniform1f(U.uHi, gfxPreset().cav ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE0);
  return true;
}
const inView = (o, m) =>
  o.x > GS.camX - m && o.x < GS.camX + viewW + m && o.y > GS.camY - m && o.y < GS.camY + viewH + m;
export const thingsOn = () => bset(texT, tex0, texTN, false);
// the heaps of broken concrete (still standing: the truck and a blast clear them), or their shadows
export function drawRubble(shadow) {
  if (!GROUND.on || !RUB.length) return;
  thingsOn();
  if (shadow) setH(9);
  for (const o of RUB) {
    if (ttype[o.i] !== 2 || !grid[o.i] || !inView(o, 50)) continue;
    quad(o.r, o.x, o.y, 0, o.s * o.f, o.s, o.t, o.t, o.t, shadow ? 0.8 : 1, 0, 0, 0, 0);
  }
  if (shadow) setH(0);
}
// a dead tree (world/map.js trees): the foot of its bole, standing among the people; the rest of it over their heads,
// let through (t.fade) where anyone is under it; and its shadow, seen from straight above
export function drawTree(t, part) {
  const s = t.s * 1.45,
    f = t.rot > Math.PI ? -1 : 1;
  thingsOn();
  const lean = treeLean(t);
  if (part === 'shadow')
    quad(TH['tsh' + t.v], t.x, t.y, 0, s * f, s, 1, 1, 1, Math.max(0, Math.cos(lean)) ** 2, 0, 0, 0, 0);
  else if (part === 'bole') quad(TH['bole' + t.v], t.x, t.y - 9 * s, 0, s * f, s, 1, 1, 1, 1, 0, 0, 0, 0);
  else {
    const w = lean || Math.sin(GS.time * 0.8 + t.sway) * 0.012 + (shocking() ? shockLean(t.x, t.y) * 0.09 : 0);
    quad(
      TH['tree' + t.v],
      t.x + Math.sin(w) * 42 * s,
      t.y - Math.cos(w) * 42 * s,
      w,
      s * f,
      s,
      1,
      1,
      1,
      lean ? Math.max(t.fade, 0.9) : t.fade,
      0,
      0,
      0,
      0
    );
  }
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
}

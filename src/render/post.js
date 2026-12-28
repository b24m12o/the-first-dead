/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
export const COMP_FS = `#version 300 es
precision highp float;
uniform sampler2D uAlb; uniform sampler2D uEmi; uniform sampler2D uLight; uniform sampler2D uNrm; uniform sampler2D uShadow;
uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uL; uniform float uCav; uniform vec4 uEyeW;
float wh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453); }
float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(wh(i),wh(i+vec2(1.0,0.0)),f.x),mix(wh(i+vec2(0.0,1.0)),wh(i+vec2(1.0,1.0)),f.x),f.y); }
// indoors (world/buildings.js): the moon and the sky's fill don't reach under a roof; lamps, fires and your flashlight do
in vec2 vUv; out vec4 o;
vec3 unpackN(vec4 q){ vec2 xy=q.a>0.004?(q.rg/q.a)*2.0-1.0:vec2(0.0); return vec3(xy,sqrt(max(0.0,1.0-dot(xy,xy)))); }
void main(){
  vec3 a=texture(uAlb,vUv).rgb; vec3 e=texture(uEmi,vUv).rgb; vec3 l=texture(uLight,vUv).rgb;
  // a soft knee on the lights where several pile up (a burning car, a fire on the ground and the flashlight): past what
  // a street lamp gives, more comes on slowly, so the people in it keep their shape instead of washing out to beige
  { float lm=max(l.r,max(l.g,l.b)); if(lm>1.1) l*=(1.1+(lm-1.1)*0.35)/lm; }
  vec4 nb=texture(uNrm,vUv); vec3 N=unpackN(nb); float sp=nb.a>0.004?clamp(nb.b/nb.a,0.0,1.0):0.0;
  float cavity=0.0;
  if(uCav>0.5){ vec2 px=1.0/vec2(textureSize(uNrm,0));
  vec3 nL=unpackN(texture(uNrm,vUv-vec2(px.x,0.0))), nR=unpackN(texture(uNrm,vUv+vec2(px.x,0.0)));
  vec3 nU=unpackN(texture(uNrm,vUv-vec2(0.0,px.y))), nD=unpackN(texture(uNrm,vUv+vec2(0.0,px.y)));
  float curvature=(max(0.0,1.0-dot(N,nL))+max(0.0,1.0-dot(N,nR))+max(0.0,1.0-dot(N,nU))+max(0.0,1.0-dot(N,nD)))*0.25;
  cavity=clamp((curvature-0.035)*0.48,0.0,0.18); }
  float sh=texture(uShadow,vUv).r; float lit=1.0-sh*0.93;
  float ndl=max(dot(N,uL),0.0);
  vec3 H=normalize(uL+vec3(0.0,0.0,1.0));
  float gloss=mix(12.0,78.0,sp); float spec=pow(max(dot(N,H),0.0),gloss)*sp*lit;
  float rim=pow(1.0-clamp(N.z,0.0,1.0),2.6)*0.30;
  float fresnel=pow(1.0-clamp(N.z,0.0,1.0),5.0)*0.12;
  float ls=texture(uLight,vUv).a; vec3 lc=l/max(max(l.r,max(l.g,l.b)),0.25);
  vec3 sky=uSky, sun=uSun;
  // standing water: dark, with the night's clouds in it. What it holds is far off, so it stays where it is on the
  // screen while the street goes by under it, and it shivers a little. (It was one flat pale tone, edge to edge, and
  // lay on the road like cut paper)
  float wa=smoothstep(0.81,0.91,sp)*smoothstep(0.93,0.985,N.z);
  if(wa>0.0){ vec2 q=uEyeW.xy*0.22+vUv*vec2(uEyeW.z,1.0)*720.0;
    q+=vec2(wn(q*0.11+uEyeW.w*0.7),wn(q*0.11+9.0-uEyeW.w*0.6))*5.0; vec2 d=vec2(uEyeW.w*1.7,0.0);
    float cl=wn(q*vec2(0.011,0.017)+d*0.01)*0.6+wn(q*vec2(0.027,0.043)+d*0.016)*0.28+wn(q*0.09+d*0.03)*0.12;
    cl=smoothstep(0.26,0.86,cl);
    a*=1.0-0.34*wa; spec*=mix(1.0,0.35+0.45*cl,wa); e+=sky*wa*(0.17+0.33*cl); }
  vec3 ambient=sky*(0.58+0.42*clamp(N.z,0.0,1.0))*(1.0-cavity);
  vec3 diffuse=sun*ndl*lit;
  vec3 c=a*(ambient+diffuse+sky*(rim+fresnel)+l*0.82)*(1.0-cavity*0.5)+sun*spec*1.48+lc*ls*0.92+e;
  float moon=pow(clamp(dot(N.xy,vec2(-0.53,-0.85)),0.0,1.0),1.4)*(1.0-0.7*N.z);
  c+=sky*moon*0.9; // the moon behind: a cold edge on whatever stands up off the ground, so a dark figure still has an outline
  o=vec4(c,1.0);
}`;
// the street lamps' shadows, taken out of the lamps' light: drawn over the light buffer once the lamps are in it and
// before any other light is, multiplying what is there by (1 - shadow). Softened on the way: nine taps, a little wider
// than the half-size buffer's own grain
export const LSH_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uTexel;
in vec2 vUv; out vec4 o;
void main(){ float s=texture(uSrc,vUv).r*4.0;
  s+=(texture(uSrc,vUv+vec2(uTexel.x,0.0)).r+texture(uSrc,vUv-vec2(uTexel.x,0.0)).r+texture(uSrc,vUv+vec2(0.0,uTexel.y)).r+texture(uSrc,vUv-vec2(0.0,uTexel.y)).r)*2.0;
  s+=texture(uSrc,vUv+uTexel).r+texture(uSrc,vUv-uTexel).r+texture(uSrc,vUv+vec2(uTexel.x,-uTexel.y)).r+texture(uSrc,vUv+vec2(-uTexel.x,uTexel.y)).r;
  s=clamp(s/16.0,0.0,0.93); o=vec4(s,s,s,s); }`;
export const DOWN_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uThresh;
in vec2 vUv; out vec4 o;
void main(){ vec3 c=texture(uSrc,vUv+uTexel*vec2(-1.0,-1.0)).rgb+texture(uSrc,vUv+uTexel*vec2(1.0,-1.0)).rgb+texture(uSrc,vUv+uTexel*vec2(-1.0,1.0)).rgb+texture(uSrc,vUv+uTexel*vec2(1.0,1.0)).rgb; c*=0.25;
  if(uThresh>0.0){ float b=max(c.r,max(c.g,c.b)); c*=max(b-uThresh,0.0)/max(b,0.0001); c=min(c,vec3(20.0)); }
  o=vec4(c,1.0); }`;
export const UP_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uTexel;
in vec2 vUv; out vec4 o;
void main(){ vec3 c=texture(uSrc,vUv).rgb*4.0;
  c+=(texture(uSrc,vUv+vec2(uTexel.x,0.0)).rgb+texture(uSrc,vUv-vec2(uTexel.x,0.0)).rgb+texture(uSrc,vUv+vec2(0.0,uTexel.y)).rgb+texture(uSrc,vUv-vec2(0.0,uTexel.y)).rgb)*2.0;
  c+=texture(uSrc,vUv+uTexel).rgb+texture(uSrc,vUv-uTexel).rgb+texture(uSrc,vUv+vec2(uTexel.x,-uTexel.y)).rgb+texture(uSrc,vUv+vec2(-uTexel.x,uTexel.y)).rgb;
  o=vec4(c/16.0,1.0); }`;
export const FINAL_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene; uniform sampler2D uBloom; uniform vec4 uWaves[8]; uniform int uWaveN; uniform vec4 uHaze[6]; uniform int uHazeN;
uniform float uAspect; uniform float uDaze; uniform vec2 uEye; uniform float uHurt; uniform vec3 uHurtA; uniform float uBloomK; uniform float uTime; uniform float uGrain;
uniform vec2 uTexel; uniform float uSharpen;
uniform sampler2D uVis; uniform float uVisOn; uniform vec4 uWx; uniform vec2 uVisTx; uniform vec4 uSpore;
float ph(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453); }
float pn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(ph(i),ph(i+vec2(1.0,0.0)),f.x),mix(ph(i+vec2(0.0,1.0)),ph(i+vec2(1.0,1.0)),f.x),f.y); }
float pf(vec2 p){ return pn(p)*0.5+pn(p*2.1+7.3)*0.28+pn(p*4.3+1.7)*0.15+pn(p*9.1)*0.07; }
in vec2 vUv; out vec4 o;
// The scene, its edges smoothed. Every figure, car and blade of grass is drawn with hard edges, a pixel in or out: they
// ran in steps, and crawled as things moved. Where the light jumps from one pixel to the next, this finds which way the
// edge runs and where its step begins and ends, and leans the pixel over into its neighbour by as much of it as the
// edge would really have covered (Lottes' FXAA). Everywhere else, the pixel is as it was: the grain of the asphalt stays
float lm(vec3 c){ return sqrt(dot(min(c,vec3(1.0)),vec3(0.299,0.587,0.114))); }
float lt(vec2 p){ return lm(textureLod(uScene,p,0.0).rgb); }
vec3 smoothed(vec2 uv){
  vec3 m=textureLod(uScene,uv,0.0).rgb; vec2 t=uTexel;
  float M=lm(m), N=lt(uv+vec2(0.0,t.y)), S=lt(uv-vec2(0.0,t.y)), E=lt(uv+vec2(t.x,0.0)), W=lt(uv-vec2(t.x,0.0));
  float hi=max(M,max(max(N,S),max(E,W))), lo=min(M,min(min(N,S),min(E,W))), rg=hi-lo;
  if(rg<max(0.055,hi*0.16)) return m;
  float NE=lt(uv+t), SW=lt(uv-t), NW=lt(uv+vec2(-t.x,t.y)), SE=lt(uv+vec2(t.x,-t.y));
  float eh=abs(NW+SW-2.0*W)+2.0*abs(N+S-2.0*M)+abs(NE+SE-2.0*E), ev=abs(NW+NE-2.0*N)+2.0*abs(W+E-2.0*M)+abs(SW+SE-2.0*S);
  bool hz=eh>=ev; float a=hz?S:W, b=hz?N:E, ga=abs(a-M), gb=abs(b-M), sl=hz?t.y:t.x; bool up=gb>=ga;
  float g=0.25*max(ga,gb), av=0.5*((up?b:a)+M); if(!up) sl=-sl;
  vec2 c=uv+(hz?vec2(0.0,sl*0.5):vec2(sl*0.5,0.0)), d=hz?vec2(t.x,0.0):vec2(0.0,t.y), p1=c-d, p2=c+d;
  float e1=lt(p1)-av, e2=lt(p2)-av; bool r1=abs(e1)>=g, r2=abs(e2)>=g;
  for(int i=0;i<7&&!(r1&&r2);i++){ float q=i<3?1.0:i<5?2.0:4.0; if(!r1){ p1-=d*q; e1=lt(p1)-av; r1=abs(e1)>=g; } if(!r2){ p2+=d*q; e2=lt(p2)-av; r2=abs(e2)>=g; } }
  float d1=hz?uv.x-p1.x:uv.y-p1.y, d2=hz?p2.x-uv.x:p2.y-uv.y; bool n1=d1<d2;
  float o=(((n1?e1:e2)<0.0)!=(M-av<0.0))?0.5-min(d1,d2)/(d1+d2):0.0;
  float sb=clamp(abs((2.0*(N+S+E+W)+NE+NW+SE+SW)/12.0-M)/rg,0.0,1.0); sb=sb*sb*(3.0-2.0*sb); o=max(o,sb*sb*0.6); // (a lone pixel, a blade's tip)
  return textureLod(uScene,uv+(hz?vec2(0.0,sl*o):vec2(sl*o,0.0)),0.0).rgb; }
vec3 tm(vec3 c){ const float k=0.74; vec3 over=max(c-k,0.0); return min(c,vec3(k))+(1.0-k)*(1.0-exp(-over/(1.0-k))); }
void main(){
  vec2 uv=vUv;
  for(int i=0;i<8;i++){ if(i>=uWaveN) break; vec4 w=uWaves[i]; vec2 d=uv-w.xy; d.x*=uAspect; float L=length(d); float x=L-w.z; float k=min(w.w,0.017)*exp(-x*x*700.0)*smoothstep(0.0,0.11,L); if(L>0.0001){ vec2 n=d/L; n.x/=uAspect; uv-=n*k; } }
  for(int i=0;i<6;i++){ if(i>=uHazeN) break; vec4 h=uHaze[i]; vec2 d=vUv-h.xy; d.x*=uAspect; d.y=d.y*0.55; float f=exp(-dot(d,d)/(h.z*h.z))*h.w; uv.x+=sin(vUv.y*260.0-uTime*9.0+h.x*40.0)*0.0008*f; uv.y+=sin(vUv.x*180.0+uTime*6.0)*0.00055*f; }
  vec2 cd=vUv-0.5;
  // A restrained unsharp mask restores fine edges after the soft shadow/light and bloom passes.
  vec3 raw=smoothed(uv);
  vec3 detail=vec3(0.0);
  if(uSharpen>0.001){ vec3 blur4=(texture(uScene,uv+vec2(uTexel.x,0.0)).rgb+texture(uScene,uv-vec2(uTexel.x,0.0)).rgb+texture(uScene,uv+vec2(0.0,uTexel.y)).rgb+texture(uScene,uv-vec2(0.0,uTexel.y)).rgb)*0.25; detail=clamp(raw-blur4,vec3(-0.18),vec3(0.18)); }
  vec3 c=raw; if(uDaze>0.0){ // a blow, a scream: your eyes lose the edges for a moment, and what's round you stays sharp
    vec2 ed=uv-uEye; ed.x*=uAspect; float far=smoothstep(0.16,0.75,length(ed)); vec2 st=(uv-uEye)*uDaze*far;
    if(far>0.0){ c=raw*0.28; for(int i=1;i<=3;i++){ float k=float(i); c+=(texture(uScene,uv+st*k).rgb+texture(uScene,uv-st*k).rgb)*0.12; } detail*=1.0-far; } }
  c+=detail*uSharpen;
  // Warm the emissive halo very slightly; the scene itself keeps its natural lamp/fire colours.
  vec3 bloom=texture(uBloom,uv).rgb; float bloomLum=dot(bloom,vec3(0.299,0.587,0.114));
  bloom*=mix(vec3(1.0),vec3(1.08,1.015,0.92),0.22*smoothstep(0.03,0.8,bloomLum));
  c+=bloom*uBloomK;
  if(uVisOn>0.0){ float vm=(textureLod(uVis,vUv,3.2).r*2.0+textureLod(uVis,vUv+vec2(uVisTx.x,0.0),3.2).r+textureLod(uVis,vUv-vec2(uVisTx.x,0.0),3.2).r+textureLod(uVis,vUv+vec2(0.0,uVisTx.y),3.2).r+textureLod(uVis,vUv-vec2(0.0,uVisTx.y),3.2).r)/6.0; float v=mix(1.0,vm,uVisOn); float lum=dot(c,vec3(0.299,0.587,0.114)); c=mix(mix(vec3(lum),c,0.6)*vec3(0.8,0.85,0.95)*0.66,c,v); } // out of sight: dim, cold and colourless
  c=max(c,vec3(0.0));
  // highlights roll off by brightness and keep their hue: concrete under a sodium lamp stays warm grey-orange instead of clipping to white
  { float L0=max(c.r,max(c.g,c.b)); vec3 hue=c/max(L0,0.0001); float Lt=L0<0.62?L0:0.62+0.38*(1.0-exp(-(L0-0.62)/0.38)); c=mix(hue*Lt,vec3(Lt),smoothstep(1.8,4.5,L0)*0.45); }
  float l=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(l),c,0.97); // nearly full colour: the fire, the lamps and the blood read
  // horror grade: cold teal shadows, warm sodium highlights, gentle S-curve
  c=mix(c*vec3(0.82,0.96,1.10), c*vec3(1.10,1.00,0.84), smoothstep(0.07,0.62,l));
  c=c*c*(3.0-2.0*c)*0.34+c*0.66; // more contrast: lit things stand off the dark
  c=pow(max(c,vec3(0.0)),vec3(0.94));
  c=mix(pow(c,vec3(0.9)),c,smoothstep(0.0,0.3,l)); // a toe: the darkest parts of the street keep their detail instead of closing up to black
  float gr=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.13)*vec2(311.7,183.3),vec2(12.9898,78.233)))*43758.5453);
  c+=(gr-0.5)*uGrain*(1.2-l);
  // A cinematic lens falloff keeps attention in the lit play area without crushing the centre.
  vec2 vd=cd*vec2(uAspect,1.0); float edge=length(vd); float vignette=smoothstep(0.30,1.08,edge);
  c*=1.0-(0.27+0.08*uWx.z)*vignette;
  // weather grade: x fog (flat, grey, the far edges swallowed), y blood moon (red cast that deepens toward the edges), z storm (cold and wet), w night depth
  if(uWx.x>0.001){ float lf=dot(c,vec3(0.299,0.587,0.114)); vec3 g=mix(vec3(lf),c,0.5)*0.86+vec3(0.035,0.04,0.05); c=mix(c,g,uWx.x*0.75); c=mix(c,vec3(0.11,0.12,0.14),uWx.x*smoothstep(0.22,0.95,edge)*0.6); }
  if(uWx.y>0.001){ float lb=dot(c,vec3(0.299,0.587,0.114)); c=mix(c,mix(vec3(lb),c,0.7)*vec3(1.04,0.9,0.9),uWx.y); c=mix(c,c*vec3(0.95,0.6,0.58),uWx.y*vignette*0.75); }
  if(uWx.z>0.001){ float lz=dot(c,vec3(0.299,0.587,0.114)); c=mix(c,mix(vec3(lz),c,0.78)*vec3(0.9,0.97,1.08),uWx.z*0.7); }
  if(uWx.w>0.001){ c*=1.0-uWx.w*(1.0-smoothstep(0.02,0.3,l))*0.3; }
  // Cool shadow tint and gently compressed highlights help the street lights stand apart from darkness.
  float shadowTint=(1.0-smoothstep(0.06,0.38,l))*0.055;
  c*=mix(vec3(1.0),vec3(0.90,0.98,1.08),shadowTint);
  if(uSpore.x>0.004){ // in a spore's cloud: its dust hangs in the air between you and everything, thicker with every step away, drifting
    vec2 q=vUv-uEye; q.x*=uAspect; vec2 w=(vUv*vec2(uSpore.w*uAspect,uSpore.w)+uSpore.yz)*0.011; // (it hangs in the street, not on the screen)
    float n1=pf(w+vec2(uTime*0.05,uTime*0.09)+pn(w*0.7-uTime*0.06)*1.3), n2=pf(w*2.3-vec2(uTime*0.11,uTime*0.05));
    float d=length(q)+(n1-0.5)*0.34, a=uSpore.x*smoothstep(0.1,0.5,d);
    vec3 dust=vec3(0.17,0.158,0.09)*(0.15+smoothstep(0.25,0.8,n1)*0.95+0.35*n2)+c*vec3(0.2,0.19,0.12);
    c=mix(c,dust,a*0.97); }
  if(uHurt+uHurtA.z>0.0){ float r=length(vd), e=smoothstep(0.35,0.95,r); // badly hurt: all round; a hit: from the side it came from
    float s=smoothstep(-0.25,1.0,dot(vd/max(r,0.001),uHurtA.xy)); c=mix(c,vec3(0.62,0.035,0.07),min(0.6,e*uHurt+smoothstep(0.3,1.0,r)*s*uHurtA.z)); }
  o=vec4(c,1.0); }`;

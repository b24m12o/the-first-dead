/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// County Hospital's scanner (src/game/magnet.js), on its way out when the road shut: the magnet off its base, laid on its
// back in a steel cradle and strapped to a low flatbed, the hole people were slid into facing the sky; and at the front of
// the bed the pack that keeps it cold and runs it, its panel on the +y side with the big switch under a hinged cover (the
// handle is a model of its own, hung on its pin at the origin). About the bed's middle, its back to +x. In the street's
// own units, 20 to a metre, z up. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

const BED = of(
  HEAD +
    `
const vec2 M=vec2(34.0,0.0);
float wheel(vec3 p, float x, float y, float w, float r){ vec3 q=vec3(p.x-x,abs(p.y)-y,p.z-r); float l=length(q.xz); float d=max(l-r,abs(q.y)-w)-0.35; d+=0.22*step(r-0.8,l)*step(0.62,fract(atan(q.x,q.z)*4.6)); d=max(d,-max(l-r*0.56,1.2-q.y+w-2.6)); return min(d,max(l-r*0.2,abs(q.y-w*0.5)-w*0.42)); }
float tyres(vec3 p){ return min(wheel(p,74.0,17.6,5.2,8.4),wheel(p,96.0,17.6,5.2,8.4)); }
float deck(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdBox(p,vec3(0.0,0.0,17.2),vec3(118.0,22.6,1.6),0.2); d+=0.18*smoothstep(0.40,0.5,abs(fract(p.y/5.6)-0.5))*step(18.0,p.z);
  d=min(d,sdBox(q,vec3(0.0,22.4,16.4),vec3(118.4,1.0,2.6),0.2)); d=min(d,sdBox(q,vec3(0.0,6.0,12.0),vec3(112.0,1.4,4.0),0.2));
  d=min(d,sdBox(q,vec3(-66.0,14.0,8.0),vec3(2.2,2.0,8.0),0.3)); d=min(d,sdBox(q,vec3(-66.0,14.0,0.8),vec3(4.4,4.0,0.8),0.2)); d=min(d,sdBox(p,vec3(118.6,0.0,12.0),vec3(1.2,20.0,3.0),0.2)); return d; }
float ring(vec3 p){ vec2 q=p.xy-M; float r=length(q); vec2 c=vec2(abs(r-15.4)-5.0,abs(p.z-38.0)-13.4); float d=length(max(c,0.0))+min(max(c.x,c.y),0.0)-3.0; /* the bore flares at its mouth */ d=max(d,-(length(vec2(r,(p.z-54.6)*1.0))-10.6)); return d; }
float cradle(vec3 p){ vec3 q=vec3(abs(p.x-M.x),abs(p.y),p.z); float d=sdBox(q,vec3(0.0,21.4,22.0),vec3(27.0,1.2,3.2),0.2); d=min(d,sdBox(q,vec3(25.6,0.0,22.0),vec3(1.4,22.0,3.2),0.2)); d=min(d,sdBox(q,vec3(25.0,20.0,31.0),vec3(1.5,1.5,12.0),0.2)); return min(d,sdCap(q,vec3(25.0,20.0,42.0),vec3(15.0,14.4,42.0),1.2,1.2)); }
float straps(vec3 p){ vec2 q=p.xy-M; float r=length(q), d=1e3; for(int i=0;i<2;i++){ float u=i==0?q.x+10.5:q.x-10.5; vec3 s=vec3(u,p.y,p.z); float side=max(abs(s.x)-1.5,max(abs(abs(p.y)-22.9)-0.35,abs(p.z-22.0)-6.0)); d=min(d,side); float sl=max(abs(s.x)-1.5,abs(ring(p)-0.35)-0.35); d=min(d,max(sl,20.0-p.z)); vec3 a=vec3(u,abs(p.y),p.z); d=min(d,max(sdCap(a,vec3(0.0,22.9,26.0),vec3(0.0,18.4,50.0),0.8,0.8),abs(u)-1.5)); } return d; }
float pack(vec3 p){ float d=sdBox(p,vec3(-78.0,0.0,35.0),vec3(20.0,17.0,16.5)-1.0,1.0); d=max(d,-(sdBox(p,vec3(-78.0,0.0,52.4),vec3(13.0,11.0,2.0),0.2))); /* the fan's well */ return d; }
float fans(vec3 p){ vec2 q=vec2(abs(p.x+78.0)-6.6,p.y); float l=length(q), a=atan(q.y,q.x); float d=max(max(l-5.6,abs(p.z-50.6)-0.4),0.35-abs(fract(a*0.9549+l*0.05)-0.5)*l*0.5); d=min(d,max(abs(l-6.0)-0.4,abs(p.z-51.2)-0.7)); return min(d,max(l-1.5,abs(p.z-51.0)-0.8)); }
float panel(vec3 p){ return sdBox(p,vec3(-78.0,17.6,36.0),vec3(13.0,0.9,11.0),0.3); }
float bottles(vec3 p){ vec3 q=vec3(p.x+44.0,abs(p.y)-9.0,p.z); float d=cylZ(q,vec2(0.0),5.6,18.0,48.0,2.4); d=min(d,cylZ(q,vec2(0.0),1.4,48.0,52.0,0.2)); return min(d,sdCap(vec3(p.x,p.y,p.z),vec3(-44.0,9.0,51.0),vec3(-44.0,-9.0,51.0),0.7,0.7)); }
float hose1(vec3 p){ float d=sdCap(p,vec3(-44.0,0.0,51.0),vec3(-20.0,3.0,53.0),1.3,1.3); d=min(d,sdCap(p,vec3(-20.0,3.0,53.0),vec3(6.0,2.0,49.0),1.3,1.3)); d=min(d,sdCap(p,vec3(6.0,2.0,49.0),vec3(16.0,2.0,53.0),1.3,1.3)); return min(d,sdCap(p,vec3(-58.0,-6.0,44.0),vec3(-44.0,-9.0,50.0),1.0,1.0)); }
float model(vec3 p){ float d=min(deck(p),tyres(p)); d=min(d,min(ring(p),cradle(p))); d=min(d,min(straps(p),pack(p))); d=min(d,min(fans(p),panel(p))); d=min(d,min(bottles(p),hose1(p))); return max(d,-p.z-0.3); }
vec3 grub(vec3 c, vec3 p, float k){ float w=fbm(p.xy*0.09+p.z*0.07), f=fbm(p.xz*0.45+p.y*0.5); c*=0.86+0.26*f; return mix(c,hx(0x6c6250),k*smoothstep(0.42,0.75,w)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.05, f=fbm(p.xy*0.5+p.z*0.5); vec2 q=p.xy-M; float r=length(q);
  if(ring(p)<=m){ gCol=grub(hx(0xe6e8e4),p,0.42); if(abs(p.z-31.0)<1.8&&r>20.0) gCol=hx(0x2f7f97); /* the maker's stripe */ if(r<9.6) gCol=mix(hx(0x9aa0a2),hx(0x2a2f32),smoothstep(50.0,34.0,p.z));
    if(p.z>51.0&&r>10.8&&r<13.0) gCol=hx(0x1c2224); /* the rim of the bore, where its light is */
    float a=atan(q.y,q.x); if(p.z>52.0&&r>14.6&&r<20.2&&abs(abs(a)-1.5708)<0.34){ gCol=hx(0xe9b52a); if(abs(r-17.4)<1.9&&fract((a+0.05)*9.0)<0.5) gCol=hx(0x1c1a16); } }
  else if(straps(p)<=m) gCol=mix(hx(0xd87a1e),hx(0x9a5214),f);
  else if(panel(p)<=m){ gCol=grub(hx(0x3b4246),p,0.2); vec2 u=vec2(p.x+78.0,p.z-36.0); if(max(abs(u.x),abs(u.y)-0.0)>0.0&&abs(u.x)<11.6&&abs(u.y-7.6)<2.2) gCol=hx(0xe9b52a); if(abs(u.y-7.6)<1.2&&abs(u.x)<10.0&&fract(u.x*0.55)<0.6) gCol=hx(0x1c1a16); if(length(u-vec2(0.0,-1.5))<4.6) gCol=hx(0xb42c22); for(int i=0;i<3;i++) if(length(u-vec2(8.5,-6.0+float(i)*3.4))<0.9) gCol=i==0?hx(0x6fe08a):hx(0x8b2a20); }
  else if(fans(p)<=m) gCol=hx(0x2a2e30)*(0.8+0.5*f);
  else if(pack(p)<=m){ gCol=grub(hx(0xc9ccc6),p,0.4); if(p.z>49.0&&abs(p.x+78.0)<13.2&&abs(p.y)<11.2) gCol=hx(0x1e2224); if(p.y>16.0&&abs(p.x+78.0)>14.0&&fract(p.z*0.4)<0.42&&p.z>24.0&&p.z<46.0) gCol*=0.45; }
  else if(bottles(p)<=m) gCol=p.z>47.6?hx(0x9a8a56):grub(hx(0x8f9aa0),p,0.3);
  else if(hose1(p)<=m) gCol=fract((p.x+p.z)*0.45)<0.5?hx(0xb9c4c8):hx(0x89969b); /* frosted */
  else if(cradle(p)<=m) gCol=grub(hx(0xb8892a),p,0.4);
  else if(tyres(p)<=m) gCol=length(p.xz-vec2(p.x>85.0?96.0:74.0,8.4))>4.9?hx(0x1d1c1b)*(0.8+0.5*f):hx(0x7c7a74);
  else { gCol=p.z>18.3&&abs(p.y)<21.4?mix(hx(0x7d6a4e),hx(0x52432f),fbm(vec2(p.x*0.05,p.y*0.8))):grub(hx(0x44484a),p,0.3); if(p.x>117.0&&p.z<16.0) gCol=fract(p.y*0.055)<0.5?hx(0xb42c22):hx(0xd8d6cc); }
  gCol*=0.68+0.32*smoothstep(0.0,14.0,p.z); }
`,
  [-119.6, -24.6, -0.3],
  [120.4, 24.6, 56.5],
  0.95
);
// its handle: from the pin up, a fork and a red grip
const HANDLE = of(
  HEAD +
    `
float model(vec3 p){ vec3 q=vec3(abs(p.x),p.y,p.z); float d=sdCap(q,vec3(2.6,0.0,0.0),vec3(2.2,0.0,7.4),0.62,0.55); d=min(d,sdCap(p,vec3(-3.3,0.0,7.9),vec3(3.3,0.0,7.9),1.2,1.2)); return min(d,sdCap(p,vec3(-3.0,0.0,0.0),vec3(3.0,0.0,0.0),0.9,0.9)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=fbm(p.xz); gCol=p.z>6.6?mix(hx(0xd8372a),hx(0xa82218),f):mix(hx(0xb9bdbd),hx(0x84898a),f); }
`,
  [-4.8, -1.6, -1.2],
  [4.8, 1.6, 9.4],
  0.3
);
export const SCANNER = { st_mri: BED, st_mrih: HANDLE };

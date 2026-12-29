/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// what's inside the shops, the motel's rooms, the school and the chapel (src/world/layouts.js furnish): a shop's
// shelves, picked over; a counter with its till; a pair of washing machines, one standing open; a motel bed, slept in;
// a table and its two benches; a pew. In the street's own units, 20 to a metre, z up. The fronts face +y; the bed's
// head is at -x. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

// v: 0 a shop's groceries, 1 tools and paint; s: which of them are left
const shelf = (v, s) =>
  of(
    HEAD +
      `
float H(vec2 c){ return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453); }
float rack(vec3 p){ float d=sdBox(p,vec3(0.0,-5.6,15.0),vec3(18.8,0.5,14.8),0.1); d=min(d,sdBox(p,vec3(0.0,0.0,2.0),vec3(18.8,6.0,1.6),0.2)); vec3 q=vec3(abs(p.x),p.y,p.z); d=min(d,sdBox(q,vec3(18.6,0.0,15.0),vec3(0.5,6.0,14.9),0.15)); for(int i=0;i<3;i++) d=min(d,sdBox(p,vec3(0.0,-0.2,11.4+8.6*float(i)),vec3(18.6,5.8,0.45),0.1)); return d; }
float lvl(vec3 p){ return p.z<11.4?0.0:p.z<20.0?1.0:p.z<28.6?2.0:3.0; }
float goods(vec3 p){ float l=lvl(p), z0=l<0.5?3.6:11.9+8.6*(l-1.0), d=99.0, w=${v ? '6.0' : '4.6'}, n=floor(p.x/w); for(int i=-1;i<2;i++){ float c=n+float(i); vec2 k=vec2(c,l+${(v ? 7 : 1) + s}.0); float r=H(k), x=(c+0.5)*w; if(abs(x)>16.6||r<${v ? '0.24' : '0.38'}) continue; float h=l>2.5?1.4+1.6*H(k+3.0):1.7+1.5*H(k+3.0), y=-1.4+2.6*H(k+5.0); vec3 q=vec3(p.x-x,p.y-y,p.z-z0-h); float t=H(k+9.0); d=min(d,t<0.5?max(length(q.xy)-1.75,abs(q.z)-h):sdBox(q,vec3(0.0),vec3(w*0.36,2.2,h),0.15)); } return d; }
float model(vec3 p){ return max(min(rack(p),goods(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.2); gCol=mix(hx(${v ? '0x6f6a5e' : '0xb3afa2'}),hx(${v ? '0x57483a' : '0x86837a'}),f); gCol=mix(gCol,hx(0x5d3a25),0.6*smoothstep(0.62,0.72,fbm(p.xz*0.5+9.0)));
  if(goods(p)<=m){ float w=${v ? '6.0' : '4.6'}, r=H(vec2(floor(p.x/w),lvl(p)+${(v ? 27 : 21) + s}.0)); gCol=${
    v
      ? 'r<0.3?hx(0x8b8d8c):r<0.5?hx(0x9a6b2c):r<0.7?hx(0x44576a):r<0.85?hx(0x7c3b2c):hx(0x5e5a48)'
      : 'r<0.2?hx(0xa34a35):r<0.4?hx(0xc0a45c):r<0.58?hx(0x4c7060):r<0.76?hx(0x54708a):hx(0xcbc5b2)'
  }; gCol*=0.72+0.4*f; }
  gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
    [-19.4, -6.6, -0.1],
    [19.4, 6.6, 33.8],
    0.42
  );
const TILL = of(
  HEAD +
    `
float body(vec3 p){ float d=sdBox(p,vec3(0.0,1.6,9.6),vec3(37.2,5.0,9.4),0.3); d=min(d,sdBox(p,vec3(0.0,1.6,1.4),vec3(37.6,5.4,1.3),0.2)); float x=abs(p.x)-18.6*clamp(floor(abs(p.x)/18.6+0.5),0.0,1.0); return max(d,-sdBox(vec3(x,p.y,p.z),vec3(0.0,7.0,10.6),vec3(0.45,0.8,8.0),0.0)); }
float top(vec3 p){ return sdBox(p,vec3(0.0,1.0,19.8),vec3(38.6,7.4,0.8),0.3); }
float reg(vec3 p){ vec3 q=p-vec3(-17.0,0.4,20.6); float d=sdBox(q,vec3(0.0,0.0,1.6),vec3(5.6,5.2,1.5),0.25); d=min(d,max(sdBox(q,vec3(0.0,0.6,4.6),vec3(5.2,4.2,2.6),0.3),dot(q-vec3(0.0,-2.6,5.6),normalize(vec3(0.0,-0.7,0.8))))); d=min(d,sdBox(q,vec3(1.6,3.2,8.6),vec3(3.2,0.6,1.6),0.2)); return min(d,sdBox(q,vec3(0.6,-7.0,1.4),vec3(4.8,2.6,1.1),0.15)); }
float bits(vec3 p){ vec3 q=p-vec3(9.0,0.6,20.7); q.xy=vec2(q.x*0.94+q.y*0.34,q.y*0.94-q.x*0.34); float d=sdBox(q,vec3(0.0),vec3(3.2,4.2,0.18),0.05); d=min(d,cylZ(p,vec2(22.6,2.2),2.6,20.6,24.8,0.2)); d=min(d,cylZ(p,vec2(28.4,1.2),1.5,20.6,24.0,0.1)); return min(d,sdCap(p,vec3(31.0,-2.0,21.6),vec3(34.4,1.4,21.6),1.1,1.1)); }
float model(vec3 p){ return max(min(min(body(p),top(p)),min(reg(p),bits(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.12,p.z*0.9)+p.y*0.2); gCol=mix(hx(0x7a5c41),hx(0x523c2a),f); if(p.z<2.8) gCol=hx(0x2f2a25);
  if(top(p)<=m) gCol=mix(hx(0xa09a8a),hx(0x7c766a),fbm(p.xy*0.35)); if(reg(p)<=m){ gCol=mix(hx(0x4a4b48),hx(0x33342f),f); vec2 k=fract((p.xy-vec2(-17.0,0.0))/1.9)-0.5; if(p.z>23.0&&p.z<28.0&&p.y<0.6&&max(abs(k.x),abs(k.y))<0.34) gCol=hx(0xb9b4a2); if(p.z>27.6&&p.y>3.6) gCol=hx(0x26352c); }
  if(bits(p)<=m){ gCol=mix(hx(0xd6d1bf),hx(0xb1ab98),f); if(p.x>18.0) gCol=mix(hx(0x6b7d78),hx(0x4c5c58),f); if(p.x>26.5) gCol=mix(hx(0xa4502f),hx(0x7c3620),f); }
  if(body(p)<=m||top(p)<=m) gCol=mix(gCol,hx(0x3a140f),0.6*smoothstep(0.7,0.77,fbm(p.xz*0.14+p.y*0.08+3.0))); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
  [-39.0, -9.4, -0.1],
  [39.0, 8.8, 31.4],
  0.46
);
const WASHER = of(
  HEAD +
    `
vec3 cl(vec3 p){ return vec3(p.x-(p.x<0.0?-9.6:9.6),p.y,p.z); }
float body(vec3 p){ vec3 q=cl(p); float d=sdBox(q,vec3(0.0,0.0,9.6),vec3(8.9,7.6,9.4),0.6); vec3 r=vec3(q.x,q.y-7.6,q.z-8.6); d=max(d,-max(length(r.xz)-4.6,abs(r.y)-5.0)); return min(d,sdBox(q,vec3(0.0,-6.0,20.4),vec3(8.7,1.5,2.0),0.4)); }
float ring(vec3 p){ if(p.x<0.0){ vec3 r=vec3(p.x+9.6,p.y-7.9,p.z-8.6); return max(abs(length(r.xz)-4.9)-0.7,abs(r.y)-0.7); } vec3 r=vec3(p.x-14.9,p.y-12.4,p.z-8.6); r.xy=vec2(r.x*0.34+r.y*0.94,r.y*0.34-r.x*0.94); return max(abs(length(r.xz)-4.9)-0.7,abs(r.y)-0.7); }
float pane(vec3 p){ if(p.x<0.0){ vec3 r=vec3(p.x+9.6,p.y-7.5,p.z-8.6); return max(length(r.xz)-4.5,abs(r.y)-0.4); } vec3 r=vec3(p.x-14.9,p.y-12.4,p.z-8.6); r.xy=vec2(r.x*0.34+r.y*0.94,r.y*0.34-r.x*0.94); return max(length(r.xz)-4.5,abs(r.y)-0.3); }
float cloth(vec3 p){ float d=sdEll(p,vec3(8.8,6.6,6.0),vec3(3.6,3.4,2.0)); d=min(d,sdEll(p,vec3(7.6,10.6,1.0),vec3(4.6,3.4,1.4))); return d+1.1*(fbm(p.xy*0.5+p.z*0.4)-0.45); }
float knob(vec3 p){ vec3 q=cl(p); float d=max(length(q.xz-vec2(5.4,16.6))-1.1,abs(q.y-7.9)-0.7); return min(d,sdBox(q,vec3(-4.2,7.7,16.6),vec3(3.2,0.35,1.1),0.1)); }
float model(vec3 p){ return max(min(min(body(p),ring(p)),min(pane(p),min(cloth(p),knob(p)))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.45; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.25+p.y*0.2); gCol=mix(hx(0xcfcdc3),hx(0xa8a598),f); gCol=mix(gCol,hx(0x7a4a2c),0.55*smoothstep(0.6,0.72,fbm(p.xz*vec2(0.7,0.25)+5.0))*smoothstep(12.0,2.0,p.z)); if(ring(p)<=m) gCol=hx(0x8d9292); if(knob(p)<=m) gCol=hx(0x34383a); if(pane(p)<=m) gCol=hx(0x25303a); if(cloth(p)<=m) gCol=mix(hx(0x74808c),hx(0x8b5f55),step(0.52,fbm(p.xy*0.2+2.0))); vec3 q=cl(p); if(body(p)<=m&&length(q.xz-vec2(0.0,8.6))<4.7&&p.y<7.4&&p.y>-2.0) gCol=hx(0x3b3f41); }
`,
  [-19.2, -8.4, -0.1],
  [19.2, 17.8, 23],
  0.4
);
const MBED = of(
  HEAD +
    `
float wood(vec3 p){ float d=sdBox(p,vec3(-19.0,0.0,13.0),vec3(0.9,14.2,12.8),0.5); d=min(d,sdBox(p,vec3(0.6,0.0,3.4),vec3(18.6,12.6,2.6),0.3)); return d; }
float mat(vec3 p){ return sdBox(p,vec3(0.6,0.0,9.4),vec3(18.8,13.0,3.4),1.2); }
float pil(vec3 p){ vec3 q=vec3(p.x+13.4,abs(p.y)-6.3,p.z-13.6); if(p.y>0.0){ q.x-=1.4; q.xy=vec2(q.x*0.94+q.y*0.34,q.y*0.94-q.x*0.34); } return sdEll(q,vec3(0.0),vec3(3.8,5.6,1.7))+0.25*(fbm(p.xy*0.7)-0.4); }
float cover(vec3 p){ float f=fbm(p.xy*0.2+4.0), e=-3.0+5.0*smoothstep(-9.0,9.0,p.y); float d=sdBox(p,vec3(12.0,0.0,10.4),vec3(8.4,13.8,3.4+1.6*(f-0.4)),1.2); float fold=sdEll(p,vec3(1.6+0.24*p.y,0.0,13.6),vec3(4.4,13.2,2.0))+1.4*(fbm(p.xy*0.4+8.0)-0.45); return min(d,fold); }
float model(vec3 p){ return max(min(min(wood(p),mat(p)),min(pil(p),cover(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.8; gReg=99; float m=model(p)+0.04, f=fbm(p.xy*0.35), g=fbm(p.xy*1.5+7.0); gCol=mix(hx(0x6a4a30),hx(0x47301f),fbm(vec2(p.y*0.2,p.z*1.1))); if(mat(p)<=m) gCol=mix(hx(0xcfcabb),hx(0xa8a18e),f); if(pil(p)<=m) gCol=mix(hx(0xd8d4c6),hx(0xb3ac99),g);
  if(cover(p)<=m){ gCol=mix(hx(0x8d5436),hx(0x6b3d29),f); float s=fract(p.x/5.6); if(s<0.24) gCol=mix(hx(0xb08a4c),hx(0x8c6b39),f); }
  if(wood(p)>m) gCol=mix(gCol,mix(hx(0x4a1712),hx(0x2e0f0c),g),0.8*smoothstep(0.62,0.68,fbm(p.xy*0.13+11.0))); gCol*=0.78+0.22*smoothstep(0.0,6.0,p.z); }
`,
  [-20.4, -15.6, -0.1],
  [21.4, 15.6, 26.4],
  0.42
);
const TABLE = of(
  HEAD +
    `
float top(vec3 p){ return sdBox(p,vec3(0.0,0.0,14.8),vec3(16.0,7.4,0.7),0.3); }
float legs(vec3 p){ vec3 q=vec3(abs(p.x)-10.4,p.y,p.z); float d=cylZ(q,vec2(0.0),0.8,0.8,14.4,0.1); d=min(d,sdBox(q,vec3(0.0,0.0,0.7),vec3(1.0,5.4,0.6),0.2)); vec3 r=vec3(abs(p.x)-13.0,abs(p.y)-13.6,p.z); return min(d,sdBox(r,vec3(0.0,0.0,3.8),vec3(0.7,2.4,3.8),0.1)); }
float seat(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-13.6,p.z); return sdBox(q,vec3(0.0,0.0,8.4),vec3(16.0,3.6,0.9),0.5); }
float bits(vec3 p){ float d=cylZ(p,vec2(-7.0,1.6),3.2,15.4,16.0,0.2); d=min(d,cylZ(p,vec2(1.0,-2.8),1.2,15.4,18.0,0.1)); vec3 q=p-vec3(8.4,-0.6,15.8); q.xy=vec2(q.x*0.9+q.y*0.43,q.y*0.9-q.x*0.43); return min(d,sdBox(q,vec3(0.0),vec3(3.4,2.4,0.4),0.1)); }
float model(vec3 p){ return max(min(min(top(p),legs(p)),min(seat(p),bits(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.12,p.y*0.8)+p.z*0.1); gCol=hx(0x5a5e5e); if(top(p)<=m) gCol=mix(hx(0x9c8259),hx(0x775f3e),f); if(seat(p)<=m) gCol=mix(hx(0x7d3a30),hx(0x59271f),fbm(p.xy*0.4)); if(bits(p)<=m) gCol=p.x>4.0?hx(0x47596a):mix(hx(0xd6d2c4),hx(0xb0aa98),f); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
  [-16.6, -17.8, -0.1],
  [16.6, 17.8, 18.4],
  0.36
);
const PEW = of(
  HEAD +
    `
float seat(vec3 p){ float d=sdBox(p,vec3(0.0,1.4,8.6),vec3(36.4,5.0,0.8),0.3); vec3 q=p-vec3(0.0,-4.4,14.0); q.yz=vec2(q.y*0.985+q.z*0.17,q.z*0.985-q.y*0.17); d=min(d,sdBox(q,vec3(0.0),vec3(36.4,0.6,5.4),0.2)); d=min(d,sdBox(p,vec3(0.0,-5.6,19.6),vec3(36.8,1.2,0.7),0.4)); return min(d,sdBox(p,vec3(0.0,-3.2,4.2),vec3(36.0,0.5,4.0),0.1)); }
float ends(vec3 p){ vec3 q=vec3(abs(p.x)-36.8,p.y,p.z); float d=sdBox(q,vec3(0.0,0.4,6.4),vec3(1.0,6.2,6.4),0.3); return min(d,sdBox(q,vec3(0.0,-4.6,13.6),vec3(1.0,2.0,7.8),0.8)); }
float book(vec3 p){ vec3 q=p-vec3(-14.0,2.0,9.9); q.xy=vec2(q.x*0.8+q.y*0.6,q.y*0.8-q.x*0.6); return sdBox(q,vec3(0.0),vec3(1.7,2.4,0.6),0.1); }
float model(vec3 p){ return max(min(min(seat(p),ends(p)),book(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=99; float f=fbm(vec2(p.x*0.09,p.y*0.9+p.z*0.9)); gCol=mix(hx(0x6f4d31),hx(0x442d1c),f); gCol=mix(gCol,hx(0x8a806c),0.4*smoothstep(0.55,0.7,fbm(p.xy*0.25+3.0))*step(8.0,p.z)); if(book(p)<=model(p)+0.04) gCol=hx(0x5c231d); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
  [-38.2, -7.6, -0.1],
  [38.2, 7.2, 21.8],
  0.44
);
// the loose ones (src/world/chairs.js): a stacking chair, bent plywood on a steel frame, v its paint; and the round stool
// that stands behind a counter
const chair = (a, b) =>
  of(
    HEAD +
      `
float tube(vec3 p){ vec3 q=vec3(abs(p.x),p.y,p.z); float d=sdCap(q,vec3(4.5,4.3,0.5),vec3(3.9,3.7,8.4),0.42,0.42); d=min(d,sdCap(q,vec3(4.5,-5.0,0.5),vec3(3.9,-4.0,8.6),0.42,0.42)); d=min(d,sdCap(q,vec3(3.9,-4.0,8.6),vec3(3.8,-5.6,16.4),0.42,0.42)); d=min(d,sdCap(q,vec3(3.9,3.7,8.4),vec3(3.9,-4.0,8.6),0.42,0.42)); d=min(d,sdCap(q,vec3(0.0,3.9,8.0),vec3(3.9,3.9,8.0),0.38,0.38)); d=min(d,sdCap(q,vec3(4.2,4.0,4.2),vec3(4.2,-4.5,4.2),0.34,0.34)); return d; }
float feet(vec3 p){ vec3 q=vec3(abs(p.x),p.y,p.z); return min(cylZ(q,vec2(4.5,4.3),0.68,0.0,1.1,0.15),cylZ(q,vec2(4.5,-5.0),0.68,0.0,1.1,0.15)); }
float ply(vec3 p){ vec3 q=p-vec3(0.0,0.3,9.4-0.035*p.x*p.x*0.5); q.z+=0.5*smoothstep(2.6,5.0,p.y); float d=sdBox(q,vec3(0.0),vec3(4.2,4.2,0.12),0.36); vec3 r=p-vec3(0.0,-5.1-0.03*(16.0-p.x*p.x),14.7); r.yz=vec2(r.y*0.98+r.z*0.2,r.z*0.98-r.y*0.2); return min(d,sdBox(r,vec3(0.0),vec3(4.3,0.12,2.3),0.4)); }
float model(vec3 p){ return max(min(min(tube(p),feet(p)),ply(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.8,p.y*0.16+p.z*0.16)+3.0); gCol=mix(hx(0x8b9092),hx(0x5c6063),fbm(p.xz*0.5+p.y*0.4)); if(feet(p)<=m) gCol=hx(0x1d1d1d);
  if(ply(p)<=m){ gCol=mix(hx(${a}),hx(${b}),f); gCol=mix(gCol,hx(0x2e1c12),0.35*smoothstep(0.62,0.75,fbm(p.xy*0.55+p.z*0.3+9.0))); } gCol*=0.82+0.18*smoothstep(0.0,5.0,p.z); }
`,
    [-5.9, -7.2, -0.1],
    [5.9, 5.6, 18.2],
    0.3
  );
const STOOL = of(
  HEAD +
    `
float legs(vec3 p){ vec3 q=vec3(abs(p.x),abs(p.y),p.z); float d=sdCap(q,vec3(3.5,3.5,0.5),vec3(2.2,2.2,12.4),0.42,0.42); vec2 r=vec2(length(p.xy)-4.1,p.z-4.4); return min(d,length(r)-0.36); }
float top(vec3 p){ return cylZ(p,vec2(0.0),4.6,12.2,14.4,0.7); }
float model(vec3 p){ return max(min(legs(p),top(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(p.xy*0.5+p.z*0.2); gCol=mix(hx(0x8b9092),hx(0x5c6063),f); if(top(p)<=m){ gCol=mix(hx(0x7c2f26),hx(0x57201a),f); gCol*=0.7+0.3*smoothstep(12.4,13.6,p.z); } gCol*=0.82+0.18*smoothstep(0.0,5.0,p.z); }
`,
  [-5.2, -5.2, -0.1],
  [5.2, 5.2, 14.6],
  0.3
);
// a motel room's dresser, against the back wall: three drawers a side, one left pulled out, the set on top of it with its
// tube dead, and the lamp
const DRESSER = of(
  HEAD +
    `
float box(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,8.6),vec3(17.4,6.2,7.2),0.25); d=min(d,sdBox(p,vec3(0.0,0.1,16.3),vec3(18.2,6.8,0.6),0.2)); vec3 q=vec3(abs(p.x)-16.2,abs(p.y)-5.0,p.z); d=min(d,sdBox(q,vec3(0.0,0.0,0.9),vec3(0.9,0.9,1.0),0.1)); return d; }
float fronts(vec3 p){ float x=abs(p.x)-8.6, z=p.z-(3.9+4.7*clamp(floor((p.z-1.5)/4.7),0.0,2.0)); float d=sdBox(vec3(x,p.y,z),vec3(0.0,6.3,0.0),vec3(7.9,0.45,2.0),0.15); return d; }
float drawer(vec3 p){ vec3 q=p-vec3(8.6,8.0,8.6); return max(sdBox(q,vec3(0.0),vec3(7.9,4.6,2.0),0.15),-sdBox(q,vec3(0.0,-0.4,1.0),vec3(7.2,3.9,2.2),0.0)); }
float pulls(vec3 p){ float x=abs(p.x)-8.6, z=p.z-(3.9+4.7*clamp(floor((p.z-1.5)/4.7),0.0,2.0)), y=(p.x>0.0&&p.z>6.2&&p.z<10.9)?12.9:7.0; return sdBox(vec3(x,p.y-y,z),vec3(0.0),vec3(1.7,0.4,0.35),0.1); }
vec3 tv(vec3 p){ p-=vec3(-6.4,-0.4,16.9); p.xy=vec2(p.x*0.985-p.y*0.17,p.y*0.985+p.x*0.17); return p; }
float set(vec3 p){ vec3 q=tv(p); float d=sdBox(q,vec3(0.0,0.6,6.0),vec3(8.6,4.2,5.6),0.7); d=min(d,sdBox(q,vec3(0.0,-3.6,5.6),vec3(6.2,2.6,4.2),1.2)); return max(d,-sdBox(q,vec3(-1.5,5.2,6.2),vec3(5.7,1.0,4.3),0.5)); }
float tube(vec3 p){ vec3 q=tv(p); return max(length(q-vec3(-1.5,-9.0,6.2))-13.6,sdBox(q,vec3(-1.5,3.4,6.2),vec3(5.8,2.0,4.4),0.3)); }
float ears(vec3 p){ vec3 q=tv(p); return min(sdCap(q,vec3(0.4,-0.6,11.4),vec3(7.4,-1.6,20.6),0.28,0.2),sdCap(q,vec3(-0.4,-0.6,11.4),vec3(-6.0,-2.4,19.4),0.28,0.2)); }
float lampB(vec3 p){ float d=cylZ(p,vec2(11.2,-1.0),2.6,16.8,17.7,0.2); return min(d,sdEll(p,vec3(11.2,-1.0,20.4),vec3(1.9,1.9,3.2))); }
float shade(vec3 p){ vec3 q=p-vec3(11.2,-1.0,27.2); q.x+=0.16*q.z; float r=4.9-0.32*q.z; return max(max(length(q.xy)-r,abs(q.z)-3.7),-(length(q.xy)-r+0.7)); }
float model(vec3 p){ return max(min(min(min(box(p),fronts(p)),min(drawer(p),pulls(p))),min(min(set(p),tube(p)),min(ears(p),min(lampB(p),shade(p))))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.14,p.z*0.9)+p.y*0.3); gCol=mix(hx(0x7c5434),hx(0x5a3a24),f); if(fronts(p)<=m||drawer(p)<=m) gCol=mix(hx(0x8d623d),hx(0x6b482c),f); if(pulls(p)<=m) gCol=hx(0xa88a4e);
  if(set(p)<=m){ gCol=mix(hx(0x4d4138),hx(0x352c26),f); vec3 q=tv(p); if(q.y>4.2&&q.x>5.2) gCol=fract(q.z*0.9)<0.4?hx(0x201c1a):hx(0x8a8478); } if(tube(p)<=m) gCol=hx(0x24302e); if(ears(p)<=m) gCol=hx(0xa8a9a6); if(lampB(p)<=m) gCol=mix(hx(0x5c7a74),hx(0x3e5651),f); if(shade(p)<=m) gCol=mix(hx(0xd2c39c),hx(0xa8946a),fbm(p.xz*0.4)); }
`,
  [-19.0, -8.2, -0.1],
  [19.0, 14.0, 38.4],
  0.4
);
// a door's leaf (src/world/leaf.js): hinged at x 0, two panels sunk in each face, brass at the far edge; its paint (a, over
// the wood under it, b) gone at the edges and along the foot. w: how wide it is
const leaf = (a, w = 38, b = '0x745538') => ({
  ...of(
    HEAD +
      `
float slab(vec3 p){ vec3 q=vec3(p.x-${(1 + w / 2).toFixed(1)},abs(p.y),p.z); float d=sdBox(q,vec3(0.0,0.0,26.4),vec3(${(w / 2).toFixed(1)},1.25,26.2),0.2), W=${(w / 2 - 5.4).toFixed(1)}; for(int i=0;i<2;i++){ float z=i==0?13.6:38.4, h=i==0?8.8:10.2; d=max(d,-sdBox(q,vec3(0.0,1.5,z),vec3(W,0.85,h),0.05)); d=min(d,sdBox(q,vec3(0.0,0.0,z),vec3(W-2.2,0.95,h-2.2),0.3)); } return d; }
float brass(vec3 p){ vec3 q=vec3(p.x-${(w - 1.9).toFixed(1)},abs(p.y),p.z-25.4); float d=sdBox(q,vec3(0.0,1.3,0.0),vec3(0.9,0.2,2.6),0.1); d=min(d,sdCap(q,vec3(0.0,1.2,0.6),vec3(0.0,2.7,0.6),0.4,0.4)); return min(d,length(q-vec3(0.0,3.0,0.6))-1.05); }
float iron(vec3 p){ return min(cylZ(p,vec2(0.7,0.0),0.8,6.0,11.0,0.1),cylZ(p,vec2(0.7,0.0),0.8,42.0,47.0,0.1)); }
float model(vec3 p){ return min(min(slab(p),brass(p)),iron(p)); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=97; float m=model(p)+0.04, X=p.x-${(1 + w / 2).toFixed(1)}, n=fbm(vec2(p.x*0.5,p.z*0.14)+p.y*0.3), e=min(${(w / 2).toFixed(1)}-abs(X),min(p.z,52.6-p.z));
  float bare=fbm(vec2(p.x*0.3,p.z*0.13)+${(w + (parseInt(a.slice(4), 16) % 37)).toFixed(1)})+0.2*(1.0-smoothstep(0.0,2.2,e))+0.12*(1.0-smoothstep(2.0,9.0,p.z)); bool under=bare>0.7;
  gCol=under?hx(${b}):hx(${a}); if(abs(p.y)<1.0&&e>1.0) gCol*=0.68;
  if(brass(p)<=m) gCol=hx(0x9a7a3a); else if(iron(p)<=m) gCol=hx(0x4b4038); }
`,
    [-0.4, -4.4, -0.1],
    [w + 1.4, 4.4, 53],
    0.42
  ),
  ERR: 0.22,
});
// the workshop's bench: a vice at one end, what he was mending at the other, a shelf of tins under it
const BENCH = {
  ...of(
    HEAD +
      `
float wood(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,17.6),vec3(37.6,7.4,1.0),0.2); d=min(d,sdBox(p,vec3(0.0,-7.0,21.4),vec3(37.6,0.6,3.0),0.1)); vec3 q=vec3(abs(p.x)-35.4,abs(p.y)-5.6,p.z); d=min(d,sdBox(q,vec3(0.0,0.0,8.4),vec3(1.4,1.4,8.4),0.1)); return min(d,sdBox(p,vec3(0.0,0.0,5.0),vec3(35.0,6.2,0.6),0.1)); }
float vice(vec3 p){ vec3 q=p-vec3(-26.0,3.4,18.6); float d=sdBox(q,vec3(0.0,-1.0,1.4),vec3(2.2,3.0,1.4),0.3); d=min(d,sdBox(q,vec3(0.0,0.6,4.2),vec3(3.2,0.9,1.8),0.2)); d=min(d,sdBox(q,vec3(0.0,4.4,4.2),vec3(3.2,0.9,1.8),0.2)); d=min(d,sdCap(q,vec3(0.0,-2.0,3.0),vec3(0.0,8.6,3.0),0.8,0.8)); return min(d,sdCap(q,vec3(-3.2,8.4,3.6),vec3(3.2,8.4,2.4),0.4,0.4)); }
float part_(vec3 p){ vec3 q=p-vec3(-4.0,0.4,18.8); q.xy=vec2(q.x*0.9+q.y*0.43,q.y*0.9-q.x*0.43); float d=sdBox(q,vec3(0.0,0.0,2.8),vec3(6.6,3.6,2.8),0.5); for(int i=0;i<4;i++) d=max(d,-cylZ(q,vec2(-4.8+3.2*float(i),0.0),1.15,3.4,8.0,0.0)); d=min(d,cylZ(q,vec2(9.8,1.6),2.1,0.0,1.3,0.2)); return min(d,sdCap(q,vec3(8.0,-4.4,0.6),vec3(15.0,-5.0,0.6),0.55,0.55)); }
float box_(vec3 p){ vec3 q=p-vec3(22.0,-0.8,18.6); q.xy=vec2(q.x*0.98-q.y*0.2,q.y*0.98+q.x*0.2); float d=sdBox(q,vec3(0.0,0.0,2.6),vec3(7.4,3.4,2.5),0.3); d=max(d,-sdBox(q,vec3(0.0,0.0,4.4),vec3(6.8,2.8,2.6),0.1)); d=min(d,sdCap(q,vec3(-7.0,0.0,7.0),vec3(7.0,0.0,7.0),0.5,0.5)); d=min(d,sdCap(q,vec3(-5.0,1.0,4.4),vec3(4.6,-1.4,5.0),0.7,0.45)); return min(d,sdBox(vec3(abs(q.x),q.y,q.z),vec3(7.1,0.0,5.6),vec3(0.3,0.8,1.8),0.1)); }
float tins(vec3 p){ float d=99.0; for(int i=0;i<6;i++){ float x=-29.0+float(i)*10.6+3.0*sin(float(i)*4.1); d=min(d,cylZ(p,vec2(x,1.2*cos(float(i)*3.0)),2.4+0.7*sin(float(i)*2.3),5.6,10.6+1.4*sin(float(i)*5.0),0.2)); } return d; }
float model(vec3 p){ return max(min(min(wood(p),vice(p)),min(part_(p),min(box_(p),tins(p)))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.55; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.12,p.y*0.8)+p.z*0.2); gCol=mix(hx(0x8a6c48),hx(0x5c4630),f); gCol=mix(gCol,hx(0x231d18),0.7*smoothstep(0.55,0.7,fbm(p.xy*0.13+4.0))); if(p.z<16.0) gCol*=0.75;
  if(vice(p)<=m) gCol=mix(hx(0x3e5a6b),hx(0x2c3f4a),f); if(part_(p)<=m) gCol=mix(hx(0x9b9a92),hx(0x5b5a55),fbm(p.xy*0.5)); if(box_(p)<=m) gCol=mix(hx(0xa23a28),hx(0x6f2a1e),f); if(tins(p)<=m){ float h=fract(sin(floor((p.x+34.0)/10.6)*17.3)*43.7); gCol=(h<0.3?hx(0x5d7a68):h<0.6?hx(0xb09a5c):hx(0x7d8587))*(0.7+0.4*f); } }
`,
    [-38.4, -8.2, -0.1],
    [38.4, 12.8, 26.8],
    0.46
  ),
  ERR: 0.22,
};
// a mechanic's chest on its castors, one drawer left out, a rag on top
const CHEST = {
  ...of(
    HEAD +
      `
float body(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,14.8),vec3(12.6,6.6,11.8),0.4); for(int i=0;i<5;i++){ float z=6.2+4.4*float(i); d=max(d,-sdBox(p,vec3(0.0,6.9,z+2.0),vec3(11.8,0.5,0.22),0.0)); } return d; }
float drawer(vec3 p){ float d=sdBox(p,vec3(0.0,9.6,17.2),vec3(11.4,5.0,1.5),0.1); d=max(d,-sdBox(p,vec3(0.0,9.4,18.2),vec3(10.8,4.4,1.6),0.0)); d=min(d,sdCap(p,vec3(-7.0,8.0,16.9),vec3(-1.0,11.0,16.9),0.5,0.5)); return min(d,sdCap(p,vec3(2.0,11.8,16.9),vec3(8.4,8.0,16.9),0.6,0.4)); }
float steel(vec3 p){ float d=99.0; for(int i=0;i<5;i++) if(i!=2) d=min(d,sdBox(p,vec3(0.0,7.0,7.6+4.4*float(i)),vec3(9.6,0.5,0.4),0.1)); d=min(d,sdBox(p,vec3(0.0,14.9,17.8),vec3(9.6,0.5,0.4),0.1)); vec3 q=vec3(abs(p.x)-10.4,abs(p.y)-4.6,p.z-1.5); return min(d,max(length(q.yz)-1.5,abs(q.x)-0.7)); }
float rag(vec3 p){ return sdEll(p,vec3(-4.6,-1.0,26.8),vec3(5.4,3.8,1.0))+1.3*(fbm(p.xy*0.5)-0.45); }
float model(vec3 p){ return max(min(min(body(p),drawer(p)),min(steel(p),rag(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.4; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.3); gCol=mix(hx(0xb23222),hx(0x86261b),f); gCol*=1.0-0.35*smoothstep(0.55,0.75,fbm(p.xz*0.5+p.y*0.4+7.0)); if(p.y>7.2&&p.z>16.4&&p.y<14.2&&abs(p.x)<11.0) gCol=mix(hx(0x8f9290),hx(0x55585a),f); if(steel(p)<=m) gCol=p.z<3.2?hx(0x26272a):mix(hx(0xb9bcba),hx(0x858887),f); if(rag(p)<=m) gCol=mix(hx(0x9a8f7a),hx(0x4b4238),fbm(p.xy*0.4+3.0)); }
`,
    [-13.2, -7.4, -0.1],
    [13.2, 16.0, 28.6],
    0.42
  ),
  ERR: 0.22,
};
// an engine lift with an engine still hanging from it
const HOIST = of(
  HEAD +
    `
float arm(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdCap(q,vec3(-15.0,5.0,2.2),vec3(15.0,9.0,2.2),1.2,1.2); d=min(d,sdBox(p,vec3(-14.0,0.0,2.2),vec3(1.4,6.4,1.2),0.2)); d=min(d,sdBox(p,vec3(-13.4,0.0,20.0),vec3(1.7,1.7,18.0),0.2)); d=min(d,sdCap(p,vec3(-13.4,0.0,37.0),vec3(9.0,0.0,41.0),1.7,1.4)); d=min(d,sdCap(p,vec3(-11.4,0.0,20.0),vec3(-2.6,0.0,38.4),1.3,1.0)); vec3 w=vec3(abs(p.x)-14.8,abs(p.y)-(p.x>0.0?9.0:5.6),p.z-1.1); return min(d,max(length(w.xz)-1.2,abs(w.y)-0.7)); }
float chain(vec3 p){ vec3 q=vec3(p.x-9.0,p.y,p.z); float d=sdCap(q,vec3(0.0,0.0,40.0),vec3(0.0,0.0,31.0),0.5,0.5); d=min(d,sdCap(q,vec3(0.0,0.0,31.0),vec3(-5.0,0.0,25.0),0.45,0.45)); return min(d,sdCap(q,vec3(0.0,0.0,31.0),vec3(5.0,0.0,25.0),0.45,0.45)); }
float eng(vec3 p){ vec3 q=p-vec3(9.0,0.0,18.0); float d=sdBox(q,vec3(0.0,0.0,0.4),vec3(7.6,3.8,4.6),0.6); vec3 v=vec3(q.x,abs(q.y),q.z); v.yz=vec2(v.y*0.8+v.z*0.6,v.z*0.8-v.y*0.6); d=min(d,sdBox(v,vec3(0.0,5.8,1.6),vec3(7.0,2.0,2.0),0.4)); d=min(d,sdBox(q,vec3(0.0,0.0,-6.0),vec3(6.4,3.0,2.0),0.6)); vec3 r=q-vec3(8.6,0.0,-1.4); d=min(d,max(length(r.yz)-3.0,abs(r.x)-0.7)); for(int i=0;i<3;i++) d=min(d,sdCap(q,vec3(-4.4+4.4*float(i),0.0,5.6),vec3(-4.4+4.4*float(i),6.0,2.6),0.9,0.9)); return min(d,cylZ(q,vec2(-1.0,0.0),2.6,5.4,7.4,0.3)); }
float model(vec3 p){ return max(min(arm(p),min(chain(p),eng(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.45; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.3); gCol=mix(hx(0xc39a2a),hx(0x8f6d1f),f); gCol=mix(gCol,hx(0x3a2a20),0.6*smoothstep(0.58,0.72,fbm(p.xz*0.4+p.y*0.3+3.0))); if(p.z<2.4&&abs(p.x)>13.0) gCol=hx(0x28282a); if(chain(p)<=m) gCol=hx(0x6d6b64); if(eng(p)<=m){ gCol=mix(hx(0x74746e),hx(0x3f3d39),fbm(p.xy*0.4+p.z*0.3)); if(p.z>23.2&&length(p.xy-vec2(8.0,0.0))<3.0) gCol=hx(0x2c2f33); gCol=mix(gCol,hx(0x4c2e1d),0.5*smoothstep(0.55,0.7,fbm(p.xy*0.3+9.0))); } }
`,
  [-17.4, -11.2, -0.1],
  [19.4, 11.2, 43.4],
  0.44
);
// three filing cabinets side by side, gone through in a hurry
const FILES = of(
  HEAD +
    `
float unit(float x){ return floor((x+18.6)/12.4); }
float body(vec3 p){ float u=clamp(unit(p.x),0.0,2.0), x=p.x+12.4-12.4*u; vec3 q=vec3(x,p.y,p.z); float h=u==1.0?20.6:27.4, d=sdBox(q,vec3(0.0,0.0,h*0.5),vec3(6.05,7.0,h*0.5),0.25); for(int i=0;i<4;i++) d=max(d,-sdBox(q,vec3(0.0,7.1,1.0+6.7*float(i)),vec3(5.7,0.4,0.2),0.0)); return d; }
float drawers(vec3 p){ float d=sdBox(p,vec3(-12.4,11.0,24.0),vec3(5.4,5.2,2.8),0.15); d=max(d,-sdBox(p,vec3(-12.4,10.8,25.4),vec3(4.9,4.7,2.8),0.0)); float e=sdBox(p,vec3(12.4,9.2,10.6),vec3(5.4,3.0,2.8),0.15); e=max(e,-sdBox(p,vec3(12.4,9.0,12.0),vec3(4.9,2.5,2.8),0.0)); return min(d,e); }
float paper(vec3 p){ float d=99.0; for(int i=0;i<6;i++){ float y=7.4+1.35*float(i); d=min(d,sdBox(p,vec3(-12.4,y,24.4+0.5*sin(float(i)*3.0)),vec3(4.5,0.3,2.2),0.0)); } d=min(d,sdBox(p,vec3(12.4,9.4,11.0),vec3(4.4,1.6,1.6),0.1)); vec3 q=p-vec3(0.6,0.4,21.0); q.xy=vec2(q.x*0.95+q.y*0.3,q.y*0.95-q.x*0.3); d=min(d,sdBox(q,vec3(0.0,0.0,0.7),vec3(3.4,4.4,0.7),0.05)); q=p-vec3(12.0,-1.0,27.6); return min(d,sdBox(q,vec3(0.0,0.0,1.6),vec3(4.2,3.0,1.6),0.1)); }
float pulls(vec3 p){ float u=clamp(unit(p.x),0.0,2.0), x=p.x+12.4-12.4*u, d=99.0; for(int i=0;i<4;i++){ float z=4.8+6.7*float(i); if(u==1.0&&i==3) continue; if((u==0.0&&i==3)||(u==2.0&&i==1)) continue; d=min(d,sdBox(vec3(x,p.y,p.z),vec3(0.0,7.3,z),vec3(1.8,0.5,0.5),0.1)); } d=min(d,sdBox(p,vec3(-12.4,16.5,24.6),vec3(1.8,0.5,0.5),0.1)); return min(d,sdBox(p,vec3(12.4,12.5,11.2),vec3(1.8,0.5,0.5),0.1)); }
float model(vec3 p){ return max(min(min(body(p),drawers(p)),min(paper(p),pulls(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.45; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.3), u=clamp(unit(p.x),0.0,2.0); gCol=u==1.0?mix(hx(0x8d8a78),hx(0x6b6858),f):mix(hx(0x6f7d74),hx(0x55625b),f); gCol=mix(gCol,hx(0x5d3a25),0.5*smoothstep(0.64,0.74,fbm(p.xz*0.4+p.y*0.3+5.0))); if(pulls(p)<=m) gCol=hx(0xb4b4ac); if(paper(p)<=m) gCol=(p.z>26.8&&p.x>6.0?mix(hx(0x9a7a50),hx(0x7a5e3c),f):mix(hx(0xd8d2be),hx(0xb0a88f),fbm(p.xy*0.9)))*0.95; }
`,
  [-19.0, -7.4, -0.1],
  [19.0, 17.4, 31.2],
  0.42
);
// a snack machine: its glass gone, what was left in it on the floor
const VEND = {
  ...of(
    HEAD +
      `
float H(vec2 c){ return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453); }
float body(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,19.4),vec3(11.8,8.0,19.2),0.4); d=max(d,-sdBox(p,vec3(-2.4,6.0,23.6),vec3(8.0,6.0,12.4),0.2)); d=max(d,-sdBox(p,vec3(-2.4,8.0,5.4),vec3(7.0,2.0,2.2),0.1)); return min(d,sdBox(p,vec3(9.4,8.2,24.0),vec3(1.7,0.4,5.0),0.1)); }
float racks(vec3 p){ float d=99.0; for(int i=0;i<4;i++) d=min(d,sdBox(p,vec3(-2.4,3.0,13.2+5.8*float(i)),vec3(8.0,4.4,0.25),0.0)); return d; }
float snacks(vec3 p){ float d=99.0, c=floor((p.x+10.4)/4.0), l=floor((p.z-13.2)/5.8); if(l<0.0||l>3.0) return 2.0; for(int i=-1;i<2;i++){ float k=c+float(i); if(k<0.0||k>3.0||H(vec2(k,l+2.0))<0.45) continue; vec3 q=p-vec3(-8.4+4.0*k,4.4,13.6+5.8*l+1.9); d=min(d,sdBox(q,vec3(0.0),vec3(1.4,1.6,1.8),0.3)); } return d; }
float bits(vec3 p){ float d=99.0; for(int i=0;i<5;i++){ float k=float(i); vec3 q=p-vec3(-8.0+4.2*k,11.5+3.4*sin(k*2.7),0.6); float a=k*1.7; q.xy=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a)); d=min(d,sdBox(q,vec3(0.0),vec3(1.8,1.2,0.6),0.2)); } return d; }
float model(vec3 p){ return max(min(min(body(p),racks(p)),min(snacks(p),bits(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.4; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.2); gCol=mix(hx(0x2f5f86),hx(0x244863),f); if(p.z>36.2&&p.y>5.0) gCol=mix(hx(0xc9c4b0),hx(0xa29c88),f); if(p.y<7.0&&p.z>11.4&&p.z<35.6&&abs(p.x+2.4)<8.1) gCol=hx(0x2a2d30); if(p.x>7.6&&p.y>8.0&&p.z>18.0&&p.z<30.0) gCol=hx(0x777b7c); if(racks(p)<=m) gCol=hx(0x8e9290); if(snacks(p)<=m||bits(p)<=m){ float h=H(vec2(floor(p.x/4.0),floor(p.z/5.8)+floor(p.y/5.0))); gCol=h<0.3?hx(0xb8452e):h<0.55?hx(0xc9a03c):h<0.8?hx(0x4f8a5a):hx(0xcac4b2); } gCol*=1.0-0.3*smoothstep(0.5,0.75,fbm(p.xz*0.2+p.y*0.1+8.0)); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
    [-12.6, -8.6, -0.1],
    [12.6, 16.6, 39.2],
    0.42
  ),
  ERR: 0.22,
};
export const ROOMS = {
  st_wbench: BENCH,
  st_chest: CHEST,
  st_hoist: HOIST,
  st_files: FILES,
  st_vend: VEND,
  st_door0: leaf('0xc2b797'),
  st_door1: leaf('0x8fab93'),
  st_door2: leaf('0x8aa3bf'),
  st_door3: leaf('0xb85e49', 38, '0xc4aa80'),
  st_door4: leaf('0xab8357', 38, '0x6b4c33'),
  st_door5: leaf('0x7f9f8c', 58),
  st_chair0: chair('0xa9824f', '0x82602f'),
  st_chair1: chair('0x4d6f78', '0x3a555d'),
  st_stool: STOOL,
  st_shelf0: shelf(0, 0),
  st_shelf1: shelf(1, 0),
  st_shelf2: shelf(0, 40),
  st_shelf3: shelf(1, 40),
  st_till: TILL,
  st_washer: WASHER,
  st_mbed: MBED,
  st_dresser: DRESSER,
  st_table: TABLE,
  st_pew: PEW,
};

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The evac helicopter (src/game/evac.js): a medevac of the big green kind, as long and as high as one is (15 m, 20 units to
// the metre), its nose along +x, its rotor's mast over the origin, its wheels on z = 0. It's hollow: a cabin with both its
// side doors slid back, a floor to step up onto and seats along its back wall, since people climb into it. Made at half
// size, for the mesh's number range, and drawn twice it. Its blades are drawn apart, as they turn (draw-props.js heliRotor;
// helitail is the little one on its fin, hub at the origin, turning in the xz plane). Painted corner by corner (gCol).
import { HEAD, of } from './street.mjs';

const BODY =
  HEAD +
  `
float pw(float x, float a, float b, float u, float v){ return mix(u,v,clamp((x-a)/(b-a),0.0,1.0)); }
float sb(vec3 p, vec3 c, vec3 b, float r){ return sdBox(p,c,b-r,r); }
/* the fuselage lofted along its length: a low rounded nose, the windscreen's slope, a boxy cabin, the belly sweeping up into the boom */
float topZ(float x){ return x>80.0?mix(37.0,23.0,pow(clamp((x-80.0)/19.0,0.0,1.0),1.7)):x>60.0?pw(x,60.0,80.0,54.5,37.0):x>44.0?pw(x,44.0,60.0,57.0,54.5):x>-44.0?57.0:x>-104.0?mix(57.0,51.0,smoothstep(-44.0,-104.0,x)):pw(x,-104.0,-186.0,51.0,53.0); }
float botZ(float x){ return x>70.0?mix(9.0,18.0,pow(clamp((x-70.0)/29.0,0.0,1.0),2.0)):x>-40.0?9.0:x>-108.0?mix(9.0,36.0,smoothstep(-36.0,-112.0,x)):pw(x,-108.0,-186.0,35.9,43.5); }
float halfW(float x){ return x>50.0?26.0*sqrt(max(0.0,1.0-pow(clamp((x-50.0)/49.5,0.0,1.0),2.6))):x>-36.0?26.0:x>-112.0?mix(26.0,7.6,smoothstep(-36.0,-112.0,x)):pw(x,-112.0,-186.0,7.6,4.6); }
float skin(vec3 p){ float zt=topZ(p.x), zb=botZ(p.x), hw=max(halfW(p.x),0.6), hh=max((zt-zb)*0.5,0.6); vec2 b=vec2(hw,hh), q=abs(vec2(p.y,p.z-(zt+zb)*0.5)); float r=min(min(b.x,b.y)*0.62,10.0); vec2 d=q-b+r;
  float s=length(max(d,0.0))+min(max(d.x,d.y),0.0)-r; return max(s*0.8,max(p.x-98.6,-186.0-p.x)); }
float door(vec3 p){ return sb(p,vec3(1.0,0.0,32.0),vec3(23.0,40.0,18.0),2.4); }
float shell(vec3 p){ float d=skin(p); d=max(d,-sb(p,vec3(3.0,0.0,33.8),vec3(32.0,23.4,19.8),2.0)); return max(d,-door(p)); }
float slid(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sb(q,vec3(-46.0,27.9,32.6),vec3(21.5,0.9,17.6),0.8); d=min(d,sb(q,vec3(-22.0,27.4,51.2),vec3(47.0,1.0,0.9),0.3)); return min(d,sb(q,vec3(-46.0,26.6,15.0),vec3(21.5,1.4,0.8),0.3)); }
float engines(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sb(p,vec3(2.0,0.0,61.0),vec3(40.0,11.0,7.0),4.5); d=smin(d,sb(p,vec3(-46.0,0.0,57.0),vec3(20.0,5.0,5.0),4.0),6.0);
  float n=sdCap(q,vec3(-28.0,16.0,61.0),vec3(30.0,16.0,61.0),7.0,6.4); n=max(n,-sdCap(q,vec3(33.0,16.0,61.0),vec3(44.0,16.0,61.0),4.8,5.2)); d=smin(d,n,2.0);
  float e=sdCap(q,vec3(-30.0,17.0,61.0),vec3(-39.0,24.0,61.0),5.4,5.0); e=max(e,-sdCap(q,vec3(-36.0,21.6,61.0),vec3(-46.0,29.6,61.0),4.0,4.2)); return min(d,e); }
float mast(vec3 p){ float d=cylZ(p,vec2(0.0),3.4,64.0,76.0,0.6); d=min(d,cylZ(p,vec2(0.0),6.4,74.4,78.6,1.4)); d=min(d,cylZ(p,vec2(0.0),9.0,67.4,69.0,0.4)); for(int i=0;i<4;i++){ float a=float(i)*1.5708+0.4; d=min(d,sdCap(p,vec3(cos(a)*8.6,sin(a)*8.6,68.0),vec3(cos(a)*5.6,sin(a)*5.6,76.0),0.7,0.7)); } return d; }
float tail(vec3 p){ float k=(p.z-50.0)*0.42; float d=max(sb(vec3(p.x+k,p.y,p.z),vec3(-176.0,0.0,69.0),vec3(11.0,2.4,26.0),1.8)*0.9,42.0-p.z); d=min(d,sb(p,vec3(-178.0,0.0,50.0),vec3(8.5,42.0,1.3),1.1)); return d; }
float gear(vec3 p){ vec3 q=vec3(p.x-27.0,abs(p.y)-32.0,p.z-6.6); float w=max(length(q.xz)-6.6,abs(q.y)-2.7)-0.0; w=min(max(w,-max(length(q.xz)-3.4,1.7-q.y)),sdCap(q,vec3(0.0,-3.0,0.0),vec3(0.0,3.0,0.0),1.5,1.5)); vec3 r=vec3(p.x,abs(p.y),p.z);
  w=min(w,sdCap(r,vec3(27.0,28.4,6.6),vec3(33.0,25.0,30.0),1.7,2.3)); w=min(w,sdCap(r,vec3(27.0,28.4,6.6),vec3(6.0,23.0,10.0),1.4,1.8)); vec3 t=p-vec3(-150.0,0.0,5.0); w=min(w,max(length(t.xz)-5.0,abs(t.y)-1.9)); return min(w,sdCap(vec3(p.x,abs(p.y),p.z),vec3(-150.0,2.8,5.0),vec3(-143.0,1.6,42.0),1.0,1.6)); }
float seats(vec3 p){ float d=sb(p,vec3(-20.0,0.0,24.0),vec3(7.5,21.0,1.2),0.7); d=min(d,sb(p,vec3(-27.4,0.0,35.0),vec3(1.1,21.0,10.0),0.7)); vec3 q=vec3(p.x,abs(abs(p.y)-10.4),p.z); d=min(d,sdCap(q,vec3(-13.2,9.6,14.0),vec3(-13.2,9.6,24.0),0.7,0.7)); d=min(d,sb(vec3(p.x,abs(p.y)-11.0,p.z),vec3(31.0,0.0,31.0),vec3(2.4,7.0,15.0),1.4)); return d; }
float bits(vec3 p){ float d=sb(p,vec3(-96.0,0.0,55.0),vec3(3.4,0.45,5.0),0.3); d=min(d,sb(p,vec3(52.0,0.0,59.0),vec3(2.2,0.45,3.6),0.3)); vec3 q=vec3(p.x,abs(p.y),p.z); d=min(d,sdCap(q,vec3(60.0,0.0,56.0),vec3(70.0,0.0,60.0),0.5,0.4)); d=min(d,sdCap(q,vec3(96.0,7.0,20.0),vec3(107.0,7.0,20.0),0.55,0.45)); return min(d,sb(q,vec3(4.0,28.2,8.6),vec3(13.0,2.2,0.7),0.4)); }
float heli(vec3 p){ float d=min(shell(p),slid(p)); d=min(d,min(engines(p),mast(p))); d=min(d,min(tail(p),gear(p))); return min(d,min(seats(p),bits(p))); }
float model(vec3 p){ p*=2.0; return max(heli(p),-p.z)*0.5; }
vec3 cross2(vec3 c, vec2 q, float s){ vec2 a=abs(q); if(max(a.x,a.y)<s){ c=hx(0xdcd8cc); if(min(a.x,a.y)<s*0.27&&max(a.x,a.y)<s*0.8) c=hx(0xa42420); } return c; }
vec3 glass(vec3 p){ return mix(hx(0x0c1216),hx(0x4d626d),0.55*smoothstep(0.32,0.78,fract((p.x*0.7-p.y*0.7+p.z)*0.022+0.15))); }
void attrs(vec3 pp){ gPart=0; gU=0.5; gReg=99; vec3 p=pp*2.0; float m=heli(p)+0.12, f=fbm(p.xy*0.09+p.z*0.05), g=fbm(p.xz*0.4+p.y*0.3), ay=abs(p.y);
  vec3 od=mix(hx(0x454b31),hx(0x5a5e43),clamp((fbm(p.xy*0.035+p.z*0.03+3.0)-0.5)*1.6,0.0,0.45))*(0.88+0.18*g); gCol=od;
  bool in_=p.x>-29.4&&p.x<35.4&&ay<24.4&&p.z>13.0&&p.z<54.2;
  if(seats(p)<=m) gCol=p.x>25.0?hx(0x2b2f2a):mix(hx(0x8a4a33),hx(0x6e3a2a),g)*(fract(p.y/10.5+0.5)<0.07?0.55:1.0); /* red canvas, as they are */
  else if(gear(p)<=m){ gCol=hx(0x33362c); if(p.z<13.6&&ay>29.0&&length(p.xz-vec2(27.0,6.6))>3.5) gCol=hx(0x151514); if(p.x<-144.0&&p.z<10.2) gCol=hx(0x151514); }
  else if(mast(p)<=m) gCol=mix(hx(0x3a3c3a),hx(0x56544c),g);
  else if(engines(p)<=m){ gCol=od*0.94; if(p.x<-29.0&&ay>14.0) gCol=mix(hx(0x3a322b),hx(0x17130f),smoothstep(-33.0,-41.0,p.x)); if(p.x>29.0&&ay>9.0&&length(vec2(ay-16.0,p.z-61.0))<5.3) gCol=hx(0x0c0d0d); float s=abs(fract((p.x+6.0)/17.0)-0.5); if(s<0.022) gCol*=0.62; if(ay<8.0&&p.z>66.0&&abs(p.x+22.0)<8.0&&fract(p.x*0.35)<0.5) gCol*=0.45; }
  else if(slid(p)<=m){ if(p.z>50.0) gCol=hx(0x2c2f26); else { vec2 w=abs(vec2(abs(p.x+46.0)-10.6,p.z-40.6))-vec2(7.4,5.4); float wd=length(max(w,0.0))+min(max(w.x,w.y),0.0)-1.4; if(wd<0.0) gCol=glass(p); else if(wd<1.0) gCol=hx(0x1d2019); else gCol=cross2(gCol,vec2(p.x+46.0,p.z-24.0),7.0); } }
  else if(tail(p)<=m) gCol=od*0.96;
  else if(bits(p)<=m) gCol=hx(0x24261f);
  else if(in_){ gCol=p.z<14.8?hx(0x4a4d48)*(0.7+0.5*step(0.5,fract(p.y*0.28)))*(0.75+0.4*g):p.z>52.0?hx(0x1b1d1a):hx(0x50564b)*(0.75+0.3*g); if(p.z>15.0&&p.z<53.0&&abs(fract(p.x/9.0)-0.5)<0.05) gCol*=0.6; /* quilted lining over its ribs */ }
  else { /* the skin */
    if(p.x>-100.0&&p.x<92.0){ float s=abs(fract((p.x+4.0)/24.0)-0.5); if(s<0.018) gCol*=0.72; }
    float zt=topZ(p.x);
    if(p.x>60.5&&p.x<81.0&&p.z>zt-12.0&&p.z>33.0){ gCol=glass(p); if(abs(ay-1.0)<1.0||abs(ay-15.5)<0.9||p.x<61.6||p.x>79.6) gCol=hx(0x20231b); } /* the windscreen and its frames */
    if(p.x>46.5&&p.x<59.4&&p.z>54.0&&ay>3.0&&ay<17.0) gCol=hx(0x1d2b24); /* the panes over their heads */
    if(ay>15.0&&p.z>27.5&&p.z<50.5&&p.x>40.0&&p.x<78.0){ float lim=pw(p.z,27.5,50.5,77.0,58.0); if(p.x>41.5&&p.x<lim){ gCol=glass(p); if(p.x<43.0||p.x>lim-1.4||p.z<29.0||p.z>49.0) gCol=hx(0x20231b); } } /* the pilots' own doors */
    if(ay>18.0&&p.x>39.6&&p.x<74.0&&p.z>11.0&&p.z<28.0){ if(abs(p.x-40.4)<0.5||abs(p.x-71.0+(28.0-p.z)*0.2)<0.5||abs(p.z-12.0)<0.5) gCol*=0.5; }
    if(p.x>82.0&&p.z>27.5) gCol=mix(gCol,hx(0x191a16),0.9); /* no glare off the nose */
    gCol=cross2(gCol,vec2(p.x+80.0,p.z>48.0?p.y:99.0),8.0); /* and the cross where it's seen from above */
    gCol=mix(gCol,hx(0x16130f),0.62*smoothstep(-36.0,-50.0,p.x)*smoothstep(-122.0,-60.0,p.x)*smoothstep(0.34,0.62,fbm(vec2(p.x*0.03,p.z*0.2+ay*0.1)))*smoothstep(38.0,52.0,p.z)*smoothstep(6.0,14.0,ay)); /* soot, back from the exhausts */
    gCol=mix(gCol,hx(0x3a3326),clamp((fbm(p.xz*0.16+7.0)-0.45)*1.8,0.0,0.6)*smoothstep(26.0,9.0,p.z)); } /* dirt thrown up low down */
  gCol*=0.66+0.34*smoothstep(0.0,24.0,p.z); }
`;
const HELI = of(BODY, [-99.5, -22.5, -0.4], [55, 22.5, 50], 0.5);
// its tail rotor: four narrow blades on a hub, turned out on the fin's right-hand side
const TAIL = of(
  HEAD +
    `
float blade(vec3 p, float a){ float c=cos(a), s=sin(a); vec3 q=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); return sdBox(q,vec3(13.0,0.0,0.0),vec3(11.4,0.35,1.7)-0.3,0.3); }
float model(vec3 p){ float d=min(min(blade(p,0.0),blade(p,1.5708)),min(blade(p,3.1416),blade(p,4.7124))); return min(d,sdCap(p,vec3(0.0,-2.6,0.0),vec3(0.0,1.0,0.0),2.4,1.9)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float r=length(p.xz); gCol=hx(0x24261f); if(r>21.0) gCol=hx(0xb59a3a); }
`,
  [-25.2, -5.4, -25.2],
  [25.2, 3.4, 25.2],
  0.4
);
export const HELI_MESH = { heli: HELI, helitail: TAIL };

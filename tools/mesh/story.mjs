/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the first patient's way to County left behind (src/world/clues.js puts it there): the ambulance's stretcher, its
// straps undone and its sheet dragged half off. In the street's own units (20 to a metre), z up, its head to +x.
import { HEAD, of } from './street.mjs';

const GURNEY = of(
  HEAD +
    `
float frame(vec3 p){ float y=abs(p.y); vec3 q=vec3(p.x,y,p.z);
  float d=sdCap(q,vec3(-19.0,5.8,14.0),vec3(19.0,5.8,14.0),0.6,0.6); d=min(d,sdCap(p,vec3(-19.0,-5.8,14.0),vec3(-19.0,5.8,14.0),0.6,0.6)); d=min(d,sdCap(p,vec3(19.0,-5.8,14.0),vec3(19.0,5.8,14.0),0.6,0.6));
  d=min(d,sdCap(q,vec3(-14.0,5.0,13.5),vec3(10.0,5.0,3.0),0.55,0.55)); d=min(d,sdCap(q,vec3(14.0,5.0,13.5),vec3(-10.0,5.0,3.0),0.55,0.55)); /* the scissor legs */
  d=min(d,sdCap(q,vec3(-14.0,5.0,3.0),vec3(14.0,5.0,3.0),0.5,0.5));
  float r=p.y>0.0?1.0:0.0; d=min(d,sdCap(q,vec3(-6.0,6.6,17.2),vec3(9.0,6.6,17.2),0.4,0.4)); d=min(d,sdCap(q,vec3(-6.0,6.4,14.0),vec3(-6.0,6.6,17.2),0.4,0.4)); d=min(d,sdCap(q,vec3(9.0,6.4,14.0),vec3(9.0,6.6,17.2),0.4,0.4)); /* the side rails */
  return d; }
float wheels(vec3 p){ vec3 q=vec3(abs(p.x)-14.0,abs(p.y)-5.0,p.z-1.9); return max(length(q.xz)-1.9,abs(q.y)-0.7); }
float pad(vec3 p){ float up=max(0.0,p.x-5.0)*0.42; vec3 q=vec3(p.x,p.y,p.z-15.4-up); return sdBox(q,vec3(0.0),vec3(17.6,5.2,1.3),0.9)*0.85; } /* its back raised */
float pillow(vec3 p){ return sdEll(p-vec3(14.0,0.4,21.6),vec3(0.0),vec3(3.4,4.2,1.5)); }
float sheet(vec3 p){ /* over the foot of it and down the near side onto the ground */
  float fold=0.7*sin(p.x*1.1+p.z*0.25)+0.5*sin(p.x*2.3+1.0); float top=sdBox(p,vec3(-9.0,-0.5,16.9+0.25*fold),vec3(8.6,5.8,0.5),0.4);
  float side=sdBox(vec3(p.x+0.25*(p.z-14.0),p.y,p.z),vec3(-9.0,6.6+0.12*(16.0-p.z)+0.35*fold,8.6),vec3(7.2,0.45,8.6),0.4);
  float lie=sdBox(p,vec3(-13.5,12.0+0.6*sin(p.x*0.6),0.5+0.25*fold),vec3(7.6,4.4,0.55),0.4); return min(top,min(side,lie))*0.7; }
float straps(vec3 p){ float d=1e3; for(int i=-1;i<=1;i+=2){ float s=float(i); d=min(d,sdCap(p,vec3(2.0+s*3.6,s*5.6,16.8),vec3(2.5+s*4.4,s*8.4,8.0),0.55,0.45)); } return d; }
float model(vec3 p){ return max(min(min(frame(p),wheels(p)),min(min(pad(p),pillow(p)),min(sheet(p),straps(p)))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xy*0.35+3.0), f=fbm(p.xy*0.9+p.z);
  gCol=mix(hx(0xb9bdbf),hx(0x7f8487),f); if(wheels(p)<=m+0.03) gCol=hx(0x222224); if(pad(p)<=m+0.03) gCol=hx(0x2e4a63)*(0.8+0.4*f); if(pillow(p)<=m+0.03) gCol=hx(0xcfcabb); if(straps(p)<=m+0.03) gCol=hx(0xb5571c);
  bool cloth=sheet(p)<=m+0.03; if(cloth) gCol=hx(0xd6d2c4)*(0.85+0.2*f);
  /* the blood: where his arm lay, and wiped down the sheet as he got up */
  float b=smoothstep(0.42,0.6,w)*(cloth?smoothstep(-19.0,-6.0,p.x)*0.95:pad(p)<=m+0.03||pillow(p)<=m+0.03?smoothstep(8.0,0.0,length(p.xy-vec2(3.0,2.6))):0.0); gCol=mix(gCol,hx(0x3c0a07),clamp(b,0.0,0.92)); }
`,
  [-23, -11, -0.4],
  [23, 18, 25],
  0.5
);
// what HELP on Main Street was painted with (src/game/sign.js): the tub, tipped over (its mouth to +x, its side on the
// ground), and the roller, its sleeve across at the origin and its handle out along +x
const TUB = of(
  HEAD +
    `
float wall(vec3 p){ vec3 q=vec3(p.x,p.y,p.z-3.1); float r=2.6+0.05*q.x; float d=max(length(q.yz)-r,abs(q.x)-3.6); d=max(d,-max(length(q.yz)-r+0.7,-(q.x+3.2))); /* open at the mouth */
  d=min(d,max(abs(length(q.yz)-2.95)-0.22,abs(q.x-3.4)-0.2)); return d; }
float inside(vec3 p){ vec3 q=vec3(p.x,p.y,p.z-3.1); return max(max(length(q.yz)-2.15-0.05*q.x,abs(q.x)-3.35),p.z-1.5-0.12*sin(p.x*2.0)); } /* what's left in it */
float bail(vec3 p){ return min(sdCap(vec3(p.x,abs(p.y),p.z),vec3(3.4,2.95,3.1),vec3(5.2,1.9,0.5),0.18,0.18),sdCap(p,vec3(5.2,-1.9,0.5),vec3(5.2,1.9,0.5),0.18,0.18)); } /* its handle, fallen forward */
float model(vec3 p){ return max(min(wall(p),min(inside(p),bail(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec3 q=vec3(p.x,p.y,p.z-3.1); float m=model(p), f=fbm(p.xz*0.9+p.y), r=length(q.yz);
  gCol=hx(0xb9b6ac)*(0.82+0.28*f); if(abs(q.x+0.2)<1.7&&r>2.4) gCol=hx(0x9a3a2a)*(0.8+0.35*f); /* its label */
  bool wet=inside(p)<=m+0.03||(r<2.6+0.05*q.x&&q.x>-3.3)||(q.x>2.2&&fbm(p.yz*0.8+q.x*0.2)>0.42)||(q.x>0.0&&q.z<0.0&&fbm(vec2(atan(q.y,q.z)*3.0,q.x*0.15))>0.55); if(wet) gCol=hx(0xdcd7c4)*(0.92+0.1*f); }
`,
  [-4.4, -4, -0.2],
  [6, 4, 7],
  0.32
);
// (and the tub's lid, upside down by the last letter, paint rolled out in it)
const LID = of(
  HEAD +
    `
float pan(vec3 p){ float r=length(p.xy); float d=max(r-4.7,abs(p.z-0.35)-0.3); return min(d,max(abs(r-4.75)-0.28,abs(p.z-0.75)-0.7)); }
float wet(vec3 p){ return max(length(p.xy-vec2(0.3,-0.2))-3.5-0.45*sin(atan(p.y,p.x)*3.0+1.0),abs(p.z-0.62)-0.2-0.07*sin(p.x*3.1+0.6*sin(p.y))); }
float model(vec3 p){ return min(pan(p),wet(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.02, f=fbm(p.xy*0.9); gCol=hx(0x55534e)*(0.8+0.35*f); if(wet(p)<=m||(length(p.xy)>3.4&&fbm(p.xy*0.7+3.0)>0.6)) gCol=hx(0xbdb8a6)*(0.8+0.2*f); }
`,
  [-5.4, -5.4, -0.2],
  [5.4, 5.4, 1.8],
  0.28
);
const ROLLER = of(
  HEAD +
    `
float sleeve(vec3 p){ vec3 q=vec3(p.x,p.y,p.z-0.95); return max(length(q.xz)-0.92-0.04*sin(p.y*9.0),abs(p.y)-2.9); }
float wire(vec3 p){ float d=sdCap(p,vec3(0.0,2.7,0.95),vec3(0.0,3.5,0.95),0.2,0.2); d=min(d,sdCap(p,vec3(0.0,3.5,0.95),vec3(2.4,3.5,1.0),0.2,0.2)); d=min(d,sdCap(p,vec3(2.4,3.5,1.0),vec3(3.6,0.0,1.05),0.2,0.2)); return min(d,sdCap(p,vec3(3.6,0.0,1.05),vec3(5.2,0.0,1.05),0.22,0.22)); }
float grip(vec3 p){ return sdCap(p,vec3(5.2,0.0,1.05),vec3(9.0,0.0,1.05),0.42,0.6); }
float model(vec3 p){ return min(sleeve(p),min(wire(p),grip(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xy*1.2+p.z); gCol=hx(0xded9c6)*(0.86+0.2*f);
  if(wire(p)<=m+0.02) gCol=hx(0x8a8d8e); if(grip(p)<=m+0.02) gCol=fbm(p.xy*0.9+4.0)>0.6?hx(0xd2cdba):hx(0x8c5a2c)*(0.85+0.3*f); }
`,
  [-1.6, -3.6, -0.4],
  [10, 4.2, 2.4],
  0.26
);
// what came of their driver, sick at Main Street (src/game/deeds.js), at the quarry's garage: either the steel he put on
// the truck you leave in (in the truck's own place: vehicles.mjs v_rig), four plates a side, bent over the edge of its
// roof and welded one to the next, still bright, blued along the welds; and what he welds with; or where he's buried,
// a mound of the pit's own earth, two boards nailed across for a marker, and his cap on it
const STEEL = of(
  HEAD +
    `
float seg(float x){ return floor((x+57.0)/21.5); }
float plates(vec3 p){ float ay=abs(p.y), i=seg(p.x), s=h21(vec2(i,step(0.0,p.y)*3.0+1.0)), u=fract((p.x+57.0)/21.5)*21.5;
  float foot=43.0+3.5*s, side=max(abs(ay-23.3-0.35*s)-0.45,abs(p.z-0.5*(foot+55.6))-0.5*(55.6-foot)), lip=max(abs(p.z-55.7-0.3*s)-0.45,abs(ay-21.9)-1.9);
  float d=max(min(side,lip),max(p.x-28.8,-56.9-p.x)); d=max(d,0.22-min(u,21.5-u)); /* a hair between one and the next */
  vec2 b=vec2(min(abs(u-3.0),abs(u-18.5)),p.z-foot-2.2); return min(d,max(length(vec3(b,ay-23.9-0.35*s))-0.75,max(p.x-28.8,-56.9-p.x))); }
float weld(vec3 p){ float ay=abs(p.y), u=fract((p.x+57.0)/21.5+0.5)*21.5-10.75; float d=length(vec2(u,ay-24.0))-0.62-0.14*sin(p.z*5.0); d=max(d,max(44.5-p.z,p.z-55.8)); d=min(d,max(length(vec2(u,p.z-56.4))-0.62-0.14*sin(p.y*5.0),abs(ay-22.0)-1.9)); return max(d,max(p.x-20.0,-50.0-p.x)); }
float model(vec3 p){ return min(plates(p),weld(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float i=seg(p.x), s=h21(vec2(i,step(0.0,p.y)*3.0+1.0)), f=fbm(p.xz*vec2(0.25,0.9)+i*7.0), w=fbm(p.xy*0.4+p.z*0.4+3.0), u=fract((p.x+57.0)/21.5+0.5)*21.5-10.75;
  gCol=mix(hx(0xa9aeb0),hx(0x7c8285),0.55*f+0.45*s); gCol=mix(gCol,hx(0x7a4a2e),0.75*smoothstep(0.6,0.72,w)); /* rust where it lay */
  gCol=mix(gCol,hx(0x4a5674),0.7*smoothstep(3.6,1.6,abs(u))); gCol=mix(gCol,hx(0x7a5b38),0.6*smoothstep(1.9,1.1,abs(u))); if(weld(p)<=model(p)+0.03) gCol=hx(0x3a3a3c)*(0.8+0.5*f); }
`,
  [-58.5, -26, 41],
  [30, 26, 58.5],
  0.42
);
const WELDER = of(
  HEAD +
    `
float rod(vec3 p){ return sdCap(p,vec3(0.0,0.0,0.0),vec3(5.0,0.0,0.5),0.17,0.17); }
float jaw(vec3 p){ return min(sdCap(p,vec3(4.6,0.0,0.4),vec3(6.4,0.0,0.6),0.42,0.5),sdCap(p,vec3(5.0,0.0,1.0),vec3(7.4,0.0,1.5),0.22,0.22)); }
float grip(vec3 p){ return sdCap(p,vec3(6.4,0.0,0.6),vec3(10.4,0.0,1.0),0.62,0.62); }
float model(vec3 p){ return min(rod(p),min(jaw(p),grip(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.02; gCol=hx(0x8f8a80); if(jaw(p)<=m) gCol=hx(0x9a6a34); if(grip(p)<=m) gCol=hx(0x1d1d1f); }
`,
  [-0.6, -1, -0.6],
  [11.4, 1, 2.2],
  0.24
);
// what he's joining: two plates, one lapped over the other, up off the floor on a pair of timbers, the seam along x through
// the origin; the shield he holds before his face (its grip at the origin, its top to +x, its window's side down); the
// set the current comes from; and one ripple of the bead he lays
const LAP = of(
  HEAD +
    `
float dent(vec3 p){ return 0.16*(fbm(p.xy*0.8+5.0)-0.5); } /* (hammered flat, not milled; and so its corners stay close enough for its colours) */
float under(vec3 p){ return sdBox(p,vec3(0.4,-2.9,3.6),vec3(13.6,4.1,0.42),0.08)+dent(p); }
float over(vec3 p){ return sdBox(p,vec3(-0.5,3.4,4.44),vec3(12.6,3.4,0.42),0.08)+dent(p+7.0); }
float timber(vec3 p){ vec3 q=vec3(abs(p.x)-8.4,p.y-0.4+0.06*p.x,p.z); return sdBox(q,vec3(0.0,0.0,1.55),vec3(1.55,8.9,1.58),0.16); }
float clampG(vec3 p){ float d=sdBox(p,vec3(9.6,6.9,4.3),vec3(0.7,0.55,2.3),0.15); d=min(d,sdBox(p,vec3(9.6,5.9,6.3),vec3(0.7,1.5,0.5),0.15)); d=min(d,sdCap(p,vec3(9.6,5.0,4.9),vec3(9.6,5.0,8.2),0.42,0.42)); return min(d,sdCap(p,vec3(8.2,5.0,8.2),vec3(11.0,5.0,8.2),0.24,0.24)); }
float model(vec3 p){ return min(min(under(p),over(p)),min(timber(p),clampG(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.03, f=fbm(p.xy*vec2(0.9,0.25)+2.0), w=fbm(p.xy*0.35+6.0);
  gCol=mix(hx(0xa9aeb0),hx(0x7c8285),f); if(under(p)<=m){ gCol=mix(hx(0x8b9093),hx(0x64696c),f); gCol=mix(gCol,hx(0x6e4027),0.8*smoothstep(0.5,0.66,w)); } else gCol=mix(gCol,hx(0x7a4a2e),0.6*smoothstep(0.62,0.74,w));
  gCol=mix(gCol,hx(0xc2c6c8),0.6*smoothstep(1.9,1.1,abs(p.y))*step(3.0,p.z)); /* ground bright where it's to be joined */
  if(timber(p)<=m){ float g=fbm(vec2(p.x*2.2,p.y*0.25)+p.z); gCol=mix(hx(0x9c7d52),hx(0x5f4930),g); } if(clampG(p)<=m) gCol=hx(0x2c3b52)*(0.8+0.4*f); }
`,
  [-14.4, -9.2, -0.2],
  [14.6, 10, 9],
  0.34
);
const SHIELD = of(
  HEAD +
    `
float face(vec3 p){ vec3 q=vec3(p.x-1.2,p.y,p.z+2.2-0.075*p.y*p.y-0.02*p.x*p.x); float w=3.9-0.10*max(0.0,-q.x)*1.4; return max(sdBox(q,vec3(0.0),vec3(5.2,w,0.26),0.2),length(vec2(max(0.0,abs(q.x)-3.4),max(0.0,abs(q.y)-w+1.7)))-1.75)*0.8; }
float glass(vec3 p){ return sdBox(p,vec3(2.9,0.0,-2.2),vec3(1.15,2.3,0.62),0.12); }
float grip(vec3 p){ float d=sdCap(p,vec3(-2.2,0.0,0.0),vec3(1.6,0.0,0.0),0.5,0.5); d=min(d,sdCap(p,vec3(-2.6,0.0,-2.0),vec3(-2.2,0.0,0.0),0.4,0.4)); return min(d,sdCap(p,vec3(1.8,0.0,-2.0),vec3(1.6,0.0,0.0),0.4,0.4)); }
float model(vec3 p){ return min(face(p),min(glass(p),grip(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.03, f=fbm(p.xy*0.8+p.z); gCol=mix(hx(0x5a2f22),hx(0x33201a),f); gCol=mix(gCol,hx(0x8a7a66),0.5*smoothstep(0.62,0.72,fbm(p.xy*1.7+3.0))); if(glass(p)<=m) gCol=abs(p.x-2.9)<0.8&&abs(p.y)<1.95?hx(0x0c1410):hx(0x77787a); if(grip(p)<=m) gCol=hx(0x2a2420); }
`,
  [-5, -4.6, -3],
  [7, 4.6, 1],
  0.26
);
const WELDSET = of(
  HEAD +
    `
float box(vec3 p){ return sdBox(p,vec3(0.0,0.0,9.4),vec3(6.2,8.2,7.2),0.6)+0.22*(fbm(p.xy*0.5+p.z*0.4)-0.5); }
float wheel(vec3 p){ vec3 q=vec3(p.x+4.4,abs(p.y)-8.4,p.z-2.3); float d=max(length(q.xz)-2.3,abs(q.y)-0.7); return min(d,sdBox(p,vec3(4.4,0.0,1.1),vec3(0.6,7.0,1.2),0.2)); }
float bar(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdCap(q,vec3(-6.2,6.4,13.0),vec3(-9.6,6.4,18.4),0.5,0.5); return min(d,sdCap(q,vec3(-9.6,0.0,18.4),vec3(-9.6,6.4,18.4),0.5,0.5)); }
float knobs(vec3 p){ float d=max(length(p.xy-vec2(1.6,0.0))-1.9,abs(p.z-17.0)-0.7); d=min(d,sdCap(p,vec3(1.6,0.0,17.9),vec3(3.2,0.0,17.9),0.35,0.35)); vec3 q=vec3(p.x,abs(p.y)-4.0,p.z); return min(d,sdCap(q,vec3(6.0,0.0,5.4),vec3(7.6,0.0,5.0),0.9,0.7)); }
float whole(vec3 p){ float d=min(box(p),min(wheel(p),min(bar(p),knobs(p)))); vec3 q=p; float s=abs(fract(q.z*0.62)-0.5)-0.22; if(abs(q.z-10.0)<4.4&&abs(q.x)<4.6) d=max(d,-max(max(s,0.0)+0.0-0.02,8.0-abs(q.y))); return d; }
float model(vec3 p){ return whole(p/0.78)*0.78; }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; p/=0.78; float m=whole(p)+0.03, f=fbm(p.xy*0.4+p.z*0.5), w=fbm(p.xz*0.5+p.y*0.4+8.0); gCol=mix(hx(0x7d4a30),hx(0x57341f),f); gCol=mix(gCol,hx(0x4a3a30),0.7*smoothstep(0.58,0.7,w)); if(wheel(p)<=m) gCol=hx(0x1d1d1f); if(bar(p)<=m) gCol=hx(0x77787a)*(0.8+0.3*f); if(knobs(p)<=m) gCol=hx(0x202022);
  if(box(p)<=m&&p.z>16.2&&length(p.xy-vec2(1.6,0.0))<2.9) gCol=hx(0x8d8a7d)*(0.85+0.2*f); }
`,
  [-8.4, -7.6, -0.2],
  [6.8, 7.6, 15.2],
  0.4
);
const BEAD = of(
  HEAD +
    `
float model(vec3 p){ return max(sdEll(p,vec3(0.0),vec3(0.95,0.85+0.1*sin(p.x*4.0),0.62)),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=fbm(p.xy*2.0); gCol=mix(hx(0x5b5e66),hx(0x3a3a40),f); }
`,
  [-1.2, -1.2, -0.5],
  [1.2, 1.2, 1],
  0.16
);
const DUG = of(
  HEAD +
    `
float mound(vec3 p){ float n=fbm(p.xy*0.22+4.0), m=fbm(p.xy*0.75+9.0); float d=sdEll(p,vec3(0.0,0.0,-0.6),vec3(23.0+3.0*n,10.4+2.6*n,7.6)); return (d-1.1*(n-0.4)-0.75*(m-0.5))*0.75; }
float stones(vec3 p){ float d=1e3; for(int i=0;i<13;i++){ float a=float(i)*0.4833+0.2, h=h21(vec2(float(i),2.0)); vec2 c=vec2(cos(a)*(24.6+h),sin(a)*(12.4+h)); d=min(d,sdEll(p,vec3(c,0.7),vec3(2.0+h*1.3,1.7+h,1.6+h*0.9))); } return d*0.8; }
vec3 lean(vec3 p){ vec3 q=p-vec3(-23.4,0.0,0.0); q.xz=vec2(q.x*0.996-q.z*0.087,q.x*0.087+q.z*0.996); q.yz=vec2(q.y*0.998+q.z*0.06,q.z*0.998-q.y*0.06); return q; }
float post(vec3 p){ vec3 q=lean(p); return sdBox(q,vec3(0.0,0.0,13.0),vec3(0.8,2.0,16.5),0.15); }
float arm(vec3 p){ vec3 q=lean(p); q.yz=vec2(q.y*0.997-(q.z-20.5)*0.08,(q.z-20.5)*0.997+q.y*0.08); return sdBox(q,vec3(1.4,0.0,0.0),vec3(0.7,9.2,1.9),0.15); }
float cap(vec3 p){ vec3 q=lean(p)-vec3(0.2,0.2,29.2); float d=max(sdEll(q,vec3(0.0),vec3(4.1,3.8,3.4)),-q.z-0.5); return min(d,max(sdEll(q,vec3(4.2,0.0,-0.1),vec3(3.6,3.1,0.6)),2.0-q.x)); }
float model(vec3 p){ return max(min(min(mound(p),stones(p)),min(cap(p),min(post(p),arm(p)))),-p.z-0.6); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.03, f=fbm(p.xy*0.5+p.z*0.3), g=fbm(p.xy*1.6+p.z);
  gCol=mix(hx(0x7a6248),hx(0x4d3b2a),f)*(0.75+0.5*g); if(stones(p)<=m) gCol=mix(hx(0x8d887c),hx(0x5f5b53),g);
  if(post(p)<=m||arm(p)<=m){ vec3 q=lean(p); float w=arm(p)<=m?fbm(vec2(q.y*0.3,q.z*2.2)):fbm(vec2(q.z*0.3,q.y*2.2)+3.0); gCol=mix(hx(0xa58a62),hx(0x6f5838),w); }
  if(cap(p)<=m) gCol=mix(hx(0x2f4a63),hx(0x22384c),g); }
`,
  [-31, -17, -0.5],
  [29, 17, 34],
  0.5
);
export const STORY = {
  st_tgsteel: STEEL,
  st_welder: WELDER,
  st_lap: { ...LAP, ERR: 0.03 },
  st_shield: { ...SHIELD, ERR: 0.04 },
  st_weldset: { ...WELDSET, ERR: 0.04 },
  st_bead: BEAD,
  st_dug: DUG,
  st_gurney: GURNEY,
  st_painttub: TUB,
  st_roller: ROLLER,
  st_paintlid: LID,
};

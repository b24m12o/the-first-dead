/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the children dropped on the school's front walk, as 3D meshes for tools/mesh/build.mjs: a backpack lying on its
// straps, another on its face with its straps up, a lunchbox, a trainer, a schoolbook lying open. Cloth and covers are
// made pale and take their colour when they're drawn (map.js: SCHOOL_AT). Each lies on z = 0, its length along x.
import { HEAD, of } from './street.mjs';

const CLOTH =
    'float wv=0.9+0.1*sin(p.x*9.0)*sin(p.y*9.0), g=fbm(p.xy*0.5+p.z*0.7); vec3 cl=vec3(0.92)*(0.7+0.42*g)*wv;',
  DARK = 'hx(0x26262a)*(0.8+0.5*fbm(p.xy*1.3))';
// half sat up by what's in it: a round-shouldered sack, a pocket on its front, a loop to hang it by
const SACK = `
float sack(vec3 p){ float w=1.0+0.05*max(0.0,p.x-0.5), sg=0.35*fbm(p.xy*0.45+3.0);
  float d=sdBox(vec3(p.x,p.y*w,p.z),vec3(0.0,0.0,2.5),vec3(3.7,2.2,0.2),2.5); d-=0.6*exp(-dot(p.xy-vec2(-1.6,0.4),p.xy-vec2(-1.6,0.4))*0.05); return d+0.5*sg-0.2; }
float loop1(vec3 p){ vec3 q=p-vec3(6.5,0.0,1.7); return length(vec2(length(q.xy*vec2(1.0,0.8))-1.3,q.z))-0.32; }
float strap(vec3 p, float s, float lift){ vec3 q=vec3(p.x,p.y*s,p.z); float d=1e3; vec3 a=vec3(4.9,1.6,1.2+lift*2.6), b=vec3(3.0,4.6+(1.0-lift)*2.4,0.35+lift*4.4), c=vec3(-1.6,5.4+(1.0-lift)*2.0,0.3+lift*3.6), e=vec3(-5.4,3.2,0.6+lift*1.2);
  d=min(sdCap(q,a,b,0.62,0.66),min(sdCap(q,b,c,0.66,0.6),sdCap(q,c,e,0.42,0.3))); return max(d,abs(d+0.3)-0.36); }
`;
const BAG0 = of(
  HEAD +
    SACK +
    `
float pock(vec3 p){ return sdBox(p,vec3(-2.2,0.0,5.4),vec3(1.7,1.9,0.3),0.9)+0.12*fbm(p.xy*0.9); }
float straps(vec3 p){ return min(loop1(p),min(strap(p,1.0,0.0),strap(p-vec3(-0.7,0.0,0.0),-1.0,0.0))); }
float model(vec3 p){ return min(smin(sack(p),pock(p),0.35),straps(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; ${CLOTH} float m=model(p);
  gCol=cl; if(pock(p)<sack(p)) gCol*=0.8;
  float zp=min(abs(p.z-3.35)+step(p.x,-3.6)*9.0,pock(p)<0.5?abs(p.x-0.05)+step(2.4,abs(p.y))*9.0:9.0); if(zp<0.24) gCol=hx(0x1c1c1f); else if(zp<0.5) gCol*=0.62; /* the zips */
  if(pock(p)<0.3&&abs(p.x+3.4)<0.35&&p.z>5.6) gCol=hx(0xd8d8cc); /* a strip that shines in headlamps */
  if(straps(p)<=m+0.02) gCol=${DARK};
  gCol*=0.72+0.28*smoothstep(0.0,1.6,p.z); }
`,
  [-8, -9.5, -0.3],
  [9, 9.5, 7.5],
  0.4
);
const BAG1 = of(
  HEAD +
    SACK +
    `
float straps(vec3 p){ return min(loop1(p),min(strap(p,1.0,0.9),strap(p-vec3(-1.2,0.0,0.0),-1.0,0.35))); }
float pad(vec3 p){ return min(sdBox(p,vec3(-0.6,1.6,5.3),vec3(3.0,0.7,0.1),0.45),sdBox(p,vec3(-0.6,-1.6,5.3),vec3(3.0,0.7,0.1),0.45)); }
float model(vec3 p){ return min(smin(sack(p),pad(p),0.3),straps(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; ${CLOTH} float m=model(p);
  gCol=cl; if(pad(p)<sack(p)+0.1) gCol=hx(0x3a3a3f)*(0.8+0.4*g);
  if(straps(p)<=m+0.02) gCol=mix(cl*0.7,${DARK},step(p.x,-1.4));
  gCol*=0.72+0.28*smoothstep(0.0,1.6,p.z); }
`,
  [-8, -9.5, -0.3],
  [9, 9.5, 8],
  0.4
);
const LUNCH = of(
  HEAD +
    `
float box1(vec3 p){ return sdBox(p,vec3(0.0,0.0,1.7),vec3(3.5,2.4,1.1),0.6)+0.1*exp(-pow(p.z-1.9,2.0)/0.02); }
float grip(vec3 p){ vec3 q=p-vec3(0.0,3.0,1.8); return min(max(length(vec2(length(q.xy*vec2(0.75,1.0))-1.45,q.z))-0.3,-q.y),length(vec3(abs(p.x)-1.9,p.y-3.1,p.z-1.8))-0.42); }
float latch(vec3 p){ return sdBox(vec3(abs(p.x)-2.6,p.y,p.z),vec3(0.0,3.05,1.9),vec3(0.36,0.12,0.6),0.08); }
float model(vec3 p){ return min(box1(p),min(grip(p),latch(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float g=fbm(p.xy*0.8+p.z), m=model(p); gCol=vec3(0.95)*(0.76+0.32*g);
  if(p.z>2.7){ vec2 q=abs(p.xy)-vec2(3.1,2.0); if(abs(max(q.x,q.y))<0.16) gCol*=0.55; float s=length(p.xy-vec2(-0.8,0.1)); if(s<1.25) gCol=mix(hx(0xe8d9a4),hx(0xb8452e),step(0.62,s))*(0.75+0.35*g); } /* a picture on its lid */
  if(grip(p)<=m||latch(p)<=m) gCol=hx(0x8e9094)*(0.7+0.5*g); gCol=mix(gCol,hx(0x5a3522),0.7*smoothstep(0.66,0.74,fbm(p.xy*1.7+8.0))); }
`,
  [-5, -4, -0.3],
  [5, 5.6, 3.8],
  0.3
);
const SHOE = of(
  HEAD +
    `
float sole(vec3 p){ float w=1.25+0.28*smoothstep(-1.0,2.0,p.x); vec2 q=vec2(max(abs(p.x)-2.5,0.0),p.y); return max(length(q)-w,abs(p.z-0.4)-0.38)-0.08; }
float top1(vec3 p){ float d=sdEll(p,vec3(1.7,0.0,0.9),vec3(2.2,1.4,1.05)); d=smin(d,sdEll(p,vec3(-1.6,0.0,1.4),vec3(2.0,1.25,1.7)),0.7); d=max(d,-sdEll(p,vec3(-1.5,0.0,2.7),vec3(1.5,0.8,1.5))); return max(d,0.3-p.z); }
float tong(vec3 p){ return min(sdBox(p,vec3(0.15,0.0,2.2),vec3(0.55,0.5,0.1),0.18),min(sdCap(p,vec3(0.7,0.5,2.0),vec3(1.4,2.4,0.3),0.14,0.12),sdCap(p,vec3(0.7,-0.5,2.0),vec3(2.0,-2.2,0.25),0.14,0.12))); }
float model(vec3 p){ return min(sole(p),min(top1(p),tong(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float g=fbm(p.xy*1.1+p.z), m=model(p); gCol=vec3(0.95)*(0.74+0.34*g);
  if(sole(p)<=m+0.02) gCol=hx(0xd6d2c6)*(0.6+0.4*g); if(tong(p)<=m+0.02) gCol=hx(0xdedacf)*(0.75+0.3*g); if(top1(p)<=m+0.02&&abs(abs(p.x+0.3+p.z*0.5)-0.5)<0.18&&abs(p.y)>0.8) gCol=hx(0xe6e2d6); if(length(p-vec3(-1.5,0.0,2.6))<1.35&&p.z<2.2) gCol=hx(0x3a3633); }
`,
  [-4.4, -3, -0.3],
  [4.6, 3, 3.6],
  0.24
);
const BOOK = of(
  HEAD +
    `
float leaf(vec3 p){ float ay=abs(p.y); float z=0.5+0.75*sin(clamp(ay/3.6,0.0,1.0)*2.6)*exp(-ay*0.08); return max(max(abs(p.x)-2.7,ay-3.7),max(p.z-z-0.12*sin(p.x*1.4+p.y),0.22-p.z)); }
float cover(vec3 p){ return sdBox(p,vec3(0.0,0.0,0.16),vec3(2.95,4.0,0.08),0.08); }
float model(vec3 p){ return min(leaf(p)*0.8,cover(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float g=fbm(p.xy*0.9); gCol=vec3(0.95)*(0.75+0.3*g);
  if(leaf(p)*0.8<cover(p)){ gCol=hx(0xdad5c4)*(0.82+0.24*g); float ay=abs(p.y); if(ay<0.16) gCol*=0.5; float ln=fract(p.x*1.5); if(p.z>0.45&&ay>0.6&&ay<3.2&&abs(p.x)<2.2&&ln<0.36&&fract(sin(floor(p.x*1.5)*12.9+floor(p.y*1.8)*78.2)*43758.5)>0.25) gCol*=0.62; if(p.y>0.9&&p.y<3.0&&p.x<-0.5&&p.x>-2.1) gCol=mix(hx(0x6a93a8),hx(0x7f9a5a),step(-1.2,p.x))*(0.8+0.3*g); if(p.z<0.42) gCol*=0.75; } }
`,
  [-3.4, -4.6, -0.2],
  [3.4, 4.6, 1.9],
  0.24
);
export const SCHOOL = { st_satch0: BAG0, st_satch1: BAG1, st_lunchbox: LUNCH, st_kshoe: SHOE, st_sbook: BOOK };

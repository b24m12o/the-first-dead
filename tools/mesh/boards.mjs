/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// what the siege's house is boarded up with (src/world/planks.js): old floorboards, sawn and split at the ends, two
// nails in each, and the posts they're nailed to. A board lies along x, its faces +y and -y, its middle at 0; a post
// stands on the ground
import { HEAD, of } from './street.mjs';

// w: half its height; k: how it's split and bowed; a, b: its wood, and the wood where the grain opens
const board = (w, k, a, b) => ({
  ...of(
    HEAD +
      `
float wood(vec3 p){ float s=p.x<0.0?-1.0:1.0, i=floor(p.z/2.3+${k}.0), h=fract(sin(i*37.7+s*11.3+${k}.7)*4375.85);
  float L=22.4-2.2*h*h, z=p.z+0.35*sin(p.x*0.09+${k}.0);
  float d=max(sdBox(vec3(p.x,p.y-0.25*sin(p.x*0.07+${k}.0),z),vec3(0.0),vec3(22.6,1.15,${w.toFixed(1)}+0.25*sin(p.x*0.23+${k}.0)),0.18),abs(p.x)-L);
  float c=abs(z-(${(((k * 1.7) % 4) - 2).toFixed(2)})-0.02*p.x)-0.34*smoothstep(5.0,20.0,p.x*${k % 2 ? '1.0' : '-1.0'}); return max(d,-max(c,abs(p.y)-3.0)); }
float nails(vec3 p){ vec3 q=vec3(abs(p.x)-17.0,abs(p.y)-1.3,abs(p.z)-${(w * 0.45).toFixed(1)}); return max(length(q.xz)-0.62,abs(q.y)-0.35); }
float model(vec3 p){ return min(wood(p),nails(p)); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=97; float m=model(p)+0.03, n=fbm(vec2(p.x*0.05,p.z*1.1)+${k}.0+p.y*0.05);
  gCol=n>0.56?hx(${b}):hx(${a}); if(nails(p)<=m) gCol=hx(0x3a322c); }
`,
    [-23.2, -2.2, -w - 0.9],
    [23.2, 2.2, w + 0.9],
    0.36
  ),
  ERR: 0.16,
});
const POST = {
  ...of(
    HEAD +
      `
float model(vec3 p){ return max(sdBox(p,vec3(0.0,0.0,24.0),vec3(2.1,2.1,24.0+0.8*sin(p.x*1.7+p.y)),0.25),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=97; gCol=fbm(vec2(p.x*0.8+p.y*0.7,p.z*0.05)+4.0)>0.55?hx(0x7d6546):hx(0x9b8059); }
`,
    [-2.8, -2.8, -0.1],
    [2.8, 2.8, 49.4],
    0.4
  ),
  ERR: 0.2,
};
// what comes down when something goes through a roof (src/world/roofs.js): a length of joist, snapped at both ends, and
// a lump of the roof itself, boards on two battens with the felt still on them (z up, its middle at 0)
const JOIST = {
  ...of(
    HEAD +
      `
float tri(float x){ return abs(fract(x)-0.5)*2.0; }
float model(vec3 p){ float s=p.x<0.0?0.0:1.0, e=21.0+4.0*tri(p.z*0.17+s*0.6+0.1)+2.4*tri(p.z*0.61+p.y*0.23+s)+(s-0.5)*0.9*p.y; return max(sdBox(p,vec3(0.0),vec3(40.0,1.7,2.9),0.2),abs(p.x)-e)*0.7; }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=96; gCol=abs(p.x)>20.6?hx(0xc9a877):fbm(vec2(p.x*0.05,p.z*0.8+p.y*0.6)+2.0)>0.54?hx(0x8a6c47):hx(0xae8a60); }
`,
    [-27.5, -2.3, -3.6],
    [27.5, 2.3, 3.6],
    0.42
  ),
  ERR: 0.2,
};
const SLAB = {
  ...of(
    HEAD +
      `
float H(float n){ return fract(sin(n*51.73+1.7)*4375.545); }
float tri(float x){ return abs(fract(x)-0.5)*2.0; }
float deck(vec3 p){ float i=clamp(floor(p.y/6.4),-2.0,1.0), s=p.x<0.0?0.0:1.0, y=(i+0.5)*6.4, e=8.0+10.0*H(i*2.0+s+4.0)+2.6*tri(p.y*0.33+H(i+s*9.0))+1.2*tri(p.y*0.9); return max(sdBox(p,vec3(0.0,y,0.0),vec3(40.0,2.95,0.8),0.1),abs(p.x)-e)*0.75; }
float batten(vec3 p){ float s=p.x<0.0?0.0:1.0, e=10.4+3.0*H(s+2.0)+1.6*tri(p.x*0.4); return max(sdBox(p,vec3(s<0.5?-6.4:5.8,0.0,-2.0),vec3(1.4,40.0,1.3),0.1),abs(p.y)-e)*0.75; }
float felt(vec3 p){ float a=atan(p.y,p.x+3.0), r=9.4+3.2*sin(a*2.0+1.0)+2.2*sin(a*5.0)+1.2*sin(a*11.0); return max(length(vec2(p.x+3.0,p.y))-r,abs(p.z-1.35-0.05*max(0.0,length(p.xy)-7.0)*sin(a*3.0))-0.6)*0.6; }
float model(vec3 p){ return min(min(deck(p),batten(p)),felt(p)); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=96; float m=model(p)+0.03, i=clamp(floor(p.y/6.4),-2.0,1.0); if(felt(p)<=m) gCol=hx(0x34373a); else if(batten(p)<=m) gCol=hx(0x7a5e40); else gCol=H(i+8.0)>0.5?hx(0xa58761):hx(0x8a6e4d); }
`,
    [-21.5, -15.5, -3.8],
    [21.5, 15.5, 3.4],
    0.45
  ),
  ERR: 0.22,
};
export const BOARDS = {
  st_joist: JOIST,
  st_roofbit: SLAB,
  st_plank0: board(5.0, 1, '0xb89a6c', '0x93774f'),
  st_plank1: board(4.4, 2, '0x9a8b74', '0x786a55'),
  st_plank2: board(5.3, 5, '0xa98253', '0x83623c'),
  st_plankpost: POST,
};

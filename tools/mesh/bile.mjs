/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// what the dead spit and hose (src/render/bile3d.js): gobs of bile in the air, lumpy, drawn out behind along -x with a
// string and beads on it; and a drop by itself. Flies along +x, its middle at 0
import { HEAD, of } from './street.mjs';

const PAINT = `
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=99; float n=fbm(p.xz*0.55+p.y*0.3+7.0), k=smoothstep(-1.4,1.4,p.z);
  gCol=mix(hx(0x4a4712),hx(0x8d8630),clamp(n*0.7+k*0.35-0.1,0.0,1.0)); gCol=mix(gCol,hx(0xb6a94e),0.45*smoothstep(0.45,0.8,n)); }
`;
const gob = (k, f) => ({
  ...of(
    HEAD +
      `
float el(vec3 p, vec3 c, vec3 r){ vec3 q=(p-c)/r; return (length(q)-1.0)*min(r.x,min(r.y,r.z)); }
float model(vec3 p){ p.y+=0.35*sin(p.x*0.6+${k}.0); p.z+=0.3*sin(p.x*0.5+${k}.7); ${f} return d+0.12*sin(p.x*2.3+${k}.0)*sin(p.y*2.9)*sin(p.z*2.6+1.0); }` +
      PAINT,
    [-10.2, -3.2, -2.8],
    [4.8, 3.2, 2.8],
    0.44
  ),
  ERR: 0.2,
});
export const BILE_MESH = {
  st_gob0: gob(
    1,
    `float d=el(p,vec3(1.2,0.0,0.0),vec3(2.9,1.9,1.7)); d=smin(d,el(p,vec3(-0.9,0.9,0.3),vec3(2.0,1.2,1.2)),0.8); d=smin(d,el(p,vec3(2.6,-0.9,-0.2),vec3(1.4,1.1,1.0)),0.7);
     d=smin(d,length(vec2(max(abs(p.x+4.2)-3.4,0.0),length(p.yz)))-(0.62+0.09*(p.x+4.2)),0.9); d=smin(d,length(p-vec3(-6.2,0.1,0.0))-0.8,0.5); d=min(d,length(p-vec3(-9.0,0.3,0.1))-0.55);`
  ),
  st_gob1: gob(
    4,
    `float d=el(p,vec3(1.6,-0.2,0.0),vec3(2.5,1.6,1.5)); d=smin(d,el(p,vec3(-1.4,-0.8,0.1),vec3(2.2,1.0,1.1)),0.9); d=smin(d,el(p,vec3(0.4,1.2,0.2),vec3(1.3,0.9,0.9)),0.7);
     d=smin(d,length(vec2(max(abs(p.x+4.6)-2.6,0.0),length(p.yz-vec2(-0.5,0.0))))-(0.5+0.1*(p.x+4.6)),0.8); d=min(d,el(p,vec3(-8.6,-0.3,0.0),vec3(0.9,0.55,0.55))); d=min(d,length(p-vec3(-4.0,1.5,0.3))-0.45);`
  ),
  st_gobdrop: gob(
    2,
    `float d=el(p,vec3(0.6,0.0,0.0),vec3(1.5,1.05,1.0)); d=smin(d,el(p,vec3(-1.3,0.0,0.0),vec3(1.7,0.45,0.45)),0.6);`
  ),
};

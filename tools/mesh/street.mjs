/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The street's furniture as 3D meshes for tools/mesh/build.mjs, so it stands in the street as the people, the dead and
// the cars do: lit by the same lamps from the side they're on, throwing its own shadow, and knocked over for real.
// Most are the shapes the flat pictures are baked from (src/render/shapes/props.js, read from there so the two never
// drift), each on one bone, in those shapes' own units, z up from the street, +y toward the bottom of the screen. The
// street lamp and the stop sign are made here. Painted corner by corner in their own colours (region 99, gCol).
import { readFileSync } from 'node:fs';
import { REGION } from './humanoid.mjs';

const SRC = readFileSync(new URL('../../src/render/shapes/props.js', import.meta.url), 'utf8');
const group = g =>
  SRC.match(new RegExp(`bakeGroup\\(\\s*'${g}',\\s*\`([\\s\\S]*?)\`\\s*\\);`))[1].replace(
    'return c*(0.8+0.2*smoothstep(0.1,0.9,n.z));',
    'return c;'
  ); // (the baked picture's own shading: the street lights these)
const PR = group('pr'),
  PS = group('ps');
const BONES = [['st', -1, [0, 0, 0], [8, 0, 0]], ...[...Array(13).keys()].map(i => ['x' + i, 0, [0, 0, 0], [0, 0, 1]])];
export const of = (glsl, lo, hi, res) => ({
  BONES,
  BOUNDS: [lo, hi],
  GLSL: glsl,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: res / 0.8,
});
// one of the pictures' shapes: part k of its group, moved by dx (a signal is drawn about the middle of its arm)
const part = (g, k, lo, hi, res, dx = 0) =>
  of(
    `#define uPart ${k}
int gPart; int gReg; float gU; vec3 gCol;
${g}
vec3 mv(vec3 p){ return p+vec3(${dx.toFixed(1)},0.0,0.0); }
float model(vec3 p){ return map(mv(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec2 e=vec2(0.1,-0.1);
  vec3 n=normalize(e.xyy*model(p+e.xyy)+e.yyx*model(p+e.yyx)+e.yxy*model(p+e.yxy)+e.xxx*model(p+e.xxx));
  gCol=clamp(alb(mv(p),n),0.0,1.0); }
`,
    lo,
    hi,
    res
  );
export const HEAD = `int gPart; int gReg; float gU; vec3 gCol;
float cylZ(vec3 p, vec2 c, float r, float z0, float z1, float rr){ vec2 d=vec2(length(p.xy-c)-r+rr,abs(p.z-(z0+z1)*0.5)-(z1-z0)*0.5+rr); return min(max(d.x,d.y),0.0)+length(max(d,0.0))-rr; }
`;
// a street lamp: a poured concrete footing, a cast base with its hatch and bolts, an eight-sided steel mast tapering up
// to a cap, a band clamped round it, a council number plate; galvanised, streaked and rusting at the foot
const LAMP = of(
  HEAD +
    `
float oct(vec2 q, float r){ q=abs(q); return max(max(q.x,q.y),(q.x+q.y)*0.70711)-r; }
float foot(vec3 p){ return sdBox(p,vec3(0.0,0.0,0.5),vec3(3.3,3.3,0.5),0.3); }
float base(vec3 p){ float d=max(oct(p.xy,2.45-0.05*p.z),abs(p.z-4.4)-3.6)-0.1; for(int i=0;i<4;i++){ vec2 c=vec2(i<2?-2.3:2.3,(i==0||i==2)?-2.3:2.3); d=min(d,cylZ(p,c,0.36,0.8,1.8,0.1)); }
  d=min(d,max(oct(p.xy,2.75),abs(p.z-1.3)-0.3)); return min(d,sdBox(p,vec3(0.0,2.2,4.6),vec3(0.85,0.25,1.7),0.12)); }
float mast(vec3 p){ return max(oct(p.xy,1.55-0.0085*p.z),abs(p.z-39.0)-33.0); }
float fit(vec3 p){ float d=max(oct(p.xy,1.75),abs(p.z-44.0)-0.8); d=min(d,sdBox(p,vec3(0.0,1.7,26.0),vec3(1.0,0.12,1.6),0.05)); return min(d,cylZ(p,vec2(0.0),1.3,71.4,73.2,0.4)); }
float model(vec3 p){ return min(min(foot(p),base(p)),min(mast(p),fit(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xy*0.9+p.z*0.35), m=model(p);
  if(foot(p)<=m+0.02) gCol=hx(0x8c8880)*(0.75+0.35*w);
  else { gCol=mix(hx(0x7f868a),hx(0x565c60),w); gCol=mix(gCol,hx(0x5a3522),clamp((fbm(vec2(p.x*2.0+p.y*2.0,p.z*0.22)+4.0)-0.52)*2.2,0.0,0.85)*smoothstep(26.0,1.0,p.z)); if(base(p)<=m+0.02) gCol*=0.72;
    if(p.y>1.62&&abs(p.x)<1.0&&abs(p.z-26.0)<1.6) gCol=abs(p.z-26.0)<0.9&&fract(p.x*1.6+0.2)<0.55?hx(0x202224):hx(0xd8d4c4); } }
`,
  [-4.4, -4.4, -0.6],
  [4.4, 4.4, 74],
  0.42
);
// its arm and head: along +x from the mast's top (the origin), a tube bowing up a little, the cobra head at its end
// (x 0 to 1 stretched to the arm's length when it's drawn): a cast housing, its photocell on top, the lens under it
const LAMPHEAD = of(
  HEAD +
    `
float arm(vec3 p){ float x=clamp(p.x,0.0,28.0), z=1.6*sin(x/28.0*3.1416); return length(vec3(p.x-x,p.y,p.z-z))-0.78; }
float brace(vec3 p){ return sdCap(p,vec3(0.4,0.0,-5.0),vec3(9.0,0.0,1.1),0.38,0.38); }
float hd(vec3 p){ vec3 q=p-vec3(35.0,0.0,0.2); float w=2.9-0.05*(q.x-2.0)*(q.x-2.0)*0.35; float d=sdEll(q,vec3(0.0),vec3(8.4,3.3,1.9)); d=smin(d,sdBox(q,vec3(-6.5,0.0,0.0),vec3(2.6,1.3,1.0),0.5),1.2); d=smax(d,-(q.z+0.7),0.3); return d; }
float cell(vec3 p){ return cylZ(p,vec2(31.5,0.0),0.95,1.6,2.8,0.3); }
float lens(vec3 p){ vec3 q=p-vec3(36.4,0.0,-0.55); return sdEll(q,vec3(0.0),vec3(5.2,2.3,1.0)); }
float model(vec3 p){ return min(min(min(arm(p),brace(p)),hd(p)),min(cell(p),lens(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xy*0.6+p.z*0.5), m=model(p);
  gCol=mix(hx(0x8a9094),hx(0x5e6468),w); if(hd(p)<=m+0.02){ gCol=mix(hx(0x9aa0a2),hx(0x6c7274),w); float g=fbm(p.xy*0.8+9.0); if(g>0.62) gCol=mix(gCol,hx(0xd8d8cc),0.7); } /* (birds) */
  if(cell(p)<=m+0.02) gCol=hx(0x2c2e30); if(lens(p)<=m+0.02) gCol=hx(0xc8c0a4); }
`,
  [-1.4, -4, -6],
  [44.5, 4, 4],
  0.42
);
// a stop sign: a galvanised channel post, punched all the way up, knocked a little back; the plate bolted to it, red,
// white-rimmed, STOP across it, faded and with a few shots through it
const STOP = of(
  HEAD +
    `
vec3 q3(vec3 p){ p.z-=43.0; float a=0.55; p.y-=0.9; return vec3(p.x,cos(a)*p.y+sin(a)*p.z,-sin(a)*p.y+cos(a)*p.z); }
float octo(vec2 q, float r){ q=abs(q); return max(max(q.x,q.y),(q.x+q.y)*0.70711)-r; }
float plate(vec3 p){ vec3 q=q3(p); return max(octo(q.xz,9.6),abs(q.y)-0.5); }
float post(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,20.5),vec3(0.95,0.5,20.5),0.12); d=max(d,-sdBox(p,vec3(0.0,0.6,20.5),vec3(0.5,0.5,22.0),0.05)); return d; }
float br(vec3 p){ return sdBox(p,vec3(0.0,-0.2,41.5),vec3(0.7,1.0,2.4),0.2); }
float foot(vec3 p){ return cylZ(p,vec2(0.0),2.6,0.0,0.7,0.3); }
float model(vec3 p){ return min(min(plate(p),post(p)),min(br(p),foot(p))); }
float bx2(vec2 v, vec2 s){ vec2 b=abs(v)-s; return length(max(b,0.0))+min(max(b.x,b.y),0.0); }
float stopTxt(vec2 q){ float d=1e3, w=0.62; vec2 o=q-vec2(-6.0,0.0);
  float st=max(abs(length(o-vec2(0.0,1.3))-1.3)-w*0.5,-bx2(o-vec2(1.1,0.75),vec2(1.0,0.7))), sb=max(abs(length(o+vec2(0.0,1.3))-1.3)-w*0.5,-bx2(o-vec2(-1.1,-0.75),vec2(1.0,0.7)));
  d=min(d,min(st,sb)); o=q-vec2(-2.0,0.0); d=min(d,min(max(abs(o.x)-1.4,abs(o.y-2.4)-w*0.5),max(abs(o.x)-w*0.5,abs(o.y)-2.6)));
  o=q-vec2(2.2,0.0); d=min(d,abs(length(o*vec2(1.0,0.7))-1.65)-w*0.5); o=q-vec2(6.0,0.0); return min(d,min(max(abs(o.x+1.2)-w*0.5,abs(o.y)-2.6),abs(length(o-vec2(-0.6,1.2))-1.15)-w*0.5)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.7+p.y), m=model(p);
  gCol=mix(hx(0x8a9094),hx(0x5e6468),w); if(foot(p)<=m+0.02) gCol=hx(0x8c8880)*(0.75+0.35*w);
  else if(post(p)<=m+0.02&&length(vec2(p.x,fract(p.z*0.4)*2.5-1.25))<0.3) gCol*=0.25;
  if(plate(p)<=m+0.03){ vec3 q=q3(p); float o=octo(q.xz,9.6);
    if(q.y<0.1) gCol=hx(0x9aa0a0)*(0.8+0.3*w); else if(o>-0.95) gCol=hx(0xe4e2d6); else gCol=stopTxt(q.xz*vec2(1.0,1.0)*1.08)<0.0?hx(0xeceae0):hx(0xb01a12)*(0.8+0.35*w);
    for(int i=0;i<3;i++){ vec2 c=i==0?vec2(5.1,4.4):i==1?vec2(-3.2,-5.2):vec2(6.0,-3.1); float r=length(q.xz-c); if(r<0.5) gCol=hx(0x101010); else if(r<1.0) gCol=hx(0x8a8c8a); } /* shot through */
    gCol=mix(gCol,hx(0x5a3522),clamp((fbm(q.xz*0.5+8.0)-0.6)*2.0,0.0,0.6)); } }
`,
  [-10.6, -8, -0.6],
  [10.6, 8, 53.5],
  0.34
);
// a concrete road barrier: a wide foot, steep flanks and a narrow crown, cast in lengths with a slot under each end for
// the forks and a steel loop to pin it to the next; stained down its sides, its corners knocked off, scraped where
// something ran along it
const JERSEY = of(
  HEAD +
    `
float wid(float z){ return z<2.2?6.2:z<6.5?6.2-(z-2.2)*0.72:3.1-(z-6.5)*0.09; }
float body(vec3 p){ float d=max(max((abs(p.y)-wid(p.z))*0.82,abs(p.x)-26.0),max(p.z-16.0,-p.z)); 
  d=max(d,-sdBox(p,vec3(-14.0,0.0,0.0),vec3(3.4,9.0,1.5),0.2)); d=max(d,-sdBox(p,vec3(14.0,0.0,0.0),vec3(3.4,9.0,1.5),0.2));
  float c=length(vec3(abs(p.x)-27.2,(p.y-2.6)*0.8,p.z-16.6))-3.0+0.9*fbm(p.xy*0.7+p.z); return max(d,-c)+0.22*fbm(p.xz*0.35+p.y*0.3); }
float loops(vec3 p){ vec3 q=vec3(abs(p.x)-26.4,p.y,p.z); float a=length(vec2(length(q.xy)-1.5,q.z-11.5))-0.34, b=length(vec2(length(q.xy)-1.5,q.z-5.0))-0.34; return min(a,b); }
float model(vec3 p){ return min(body(p),loops(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=97; float w=fbm(p.xz*0.22+p.y*0.2), f=fbm(p.xz*1.3+p.y); /* (97: pale, and its upright faces hold what light there is, or a row of them is a row of black boxes) */
  gCol=mix(hx(0xa09b91),hx(0x7d7a72),w)*(0.84+0.28*f);
  gCol*=1.0+0.16*smoothstep(1.0,0.0,abs(p.z-2.2))+0.12*smoothstep(1.0,0.0,abs(p.z-6.5)); /* the two breaks in its slope, rubbed pale by tyres */
  float run=fbm(vec2(p.x*0.9+7.0,p.z*0.06)); gCol*=1.0-0.42*smoothstep(0.5,0.72,run)*smoothstep(16.0,6.0,p.z); /* rain-black runs */
  gCol*=0.62+0.38*smoothstep(0.0,3.4,p.z); /* road dirt splashed up its foot */
  float sc=smoothstep(0.62,0.7,fbm(vec2(p.x*0.12+3.0,p.z*2.2)))*step(7.0,p.z)*step(p.z,13.5); gCol=mix(gCol,hx(0xa8a49a),0.55*sc);
  if(abs(p.z-13.4)<0.9&&abs(abs(p.x)-21.0)<1.6&&abs(p.y)>1.6) gCol=hx(0xc06a1c)*(0.7+0.4*f); /* a reflector each end */
  if(loops(p)<=body(p)) gCol=hx(0x8a5a3a); }
`,
  [-29, -7, -0.4],
  [29, 7, 17],
  0.6
);
// a road-closed barricade: two folding frames, two planks across them striped orange and white, a sandbag on each foot,
// and an amber lamp at each end of the top plank
const HORSE = of(
  HEAD +
    `
float frame(vec3 p, float x){ vec3 q=vec3(p.x-x,abs(p.y),p.z); return sdCap(q,vec3(0.0,5.4,0.0),vec3(0.0,0.9,19.5),0.62,0.62); }
float legs(vec3 p){ float d=min(frame(p,-16.0),frame(p,16.0)); vec3 q=vec3(abs(p.x)-16.0,abs(p.y),p.z); return min(d,sdBox(q,vec3(0.0,0.0,7.0),vec3(0.35,4.0,0.45),0.05)); }
float plank(vec3 p){ float a=sdBox(p,vec3(0.0,1.9,17.0),vec3(21.0,0.5,2.7),0.12), b=sdBox(p,vec3(0.0,3.2,10.2),vec3(21.0,0.5,2.5),0.12); return min(a,b); }
float bags(vec3 p){ vec3 q=vec3(abs(p.x)-16.0,p.y,p.z); return sdEll(q,vec3(0.3,-1.0,1.7),vec3(5.2,3.4,1.9))+0.25*fbm(p.xy*0.8); }
float lamps(vec3 p){ vec3 q=vec3(abs(p.x)-18.0,p.y-1.6,p.z); float d=sdBox(q,vec3(0.0,0.0,20.4),vec3(1.5,0.8,0.9),0.2); return min(d,max(length(q.xz-vec2(0.0,23.2))-2.1,abs(q.y)-0.9)); }
float model(vec3 p){ return min(min(legs(p),plank(p)),min(bags(p),lamps(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.5+p.y), m=model(p);
  gCol=mix(hx(0x8a8c88),hx(0x5c5e5c),w);
  if(plank(p)<=m+0.02){ float st=fract((p.x+p.z)*0.115); gCol=st<0.5?hx(0xd8611a):hx(0xe6e2d4); gCol*=0.72+0.4*w; gCol=mix(gCol,hx(0x6a4a30),0.8*smoothstep(0.6,0.7,fbm(p.xz*0.9+5.0))); }
  if(bags(p)<=m+0.02) gCol=mix(hx(0x8a7a58),hx(0x5c5038),w);
  if(lamps(p)<=m+0.02) gCol=p.z>21.4?hx(0xe08a1a):hx(0x2a2a28); }
`,
  [-22, -7, -0.4],
  [22, 7, 26],
  0.42
);
// a power cabinet on the pavement: a sheet-steel box on a concrete plinth, a rain cap over it, a door in its front (+y)
// with louvres, a lock and the danger plate, a cable coming up its side. Blown: the same box burnt out from inside, its
// front open on what's left of the breakers (its door goes flying: st_boxdoor). In its own units: 24 wide, 30 high
const EBOX = `
const vec3 BX=vec3(12.0,7.5,14.0); // (half its size, above the plinth)
float plinth(vec3 p){ return sdBox(p,vec3(0.0,0.0,1.2),vec3(13.2,8.7,1.4),0.3); }
float shell(vec3 p){ return sdBox(p,vec3(0.0,0.0,15.6),BX,0.5); }
float capt(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,30.2-0.05*p.y),vec3(12.9,8.5,0.7),0.35); return d; }
float pipe(vec3 p){ float d=cylZ(p,vec2(13.0,-2.0),0.9,0.5,17.0,0.2); return min(d,sdBox(p,vec3(12.6,-2.0,17.2),vec3(1.4,1.2,1.1),0.3)); }
float leaf(vec3 p){ float d=sdBox(p,vec3(0.0,7.7,15.4),vec3(10.7,0.35,12.6),0.15); // the door itself
  if(p.z>20.5||p.z<9.5){ float zz=p.z>20.5?p.z-23.6:p.z-6.2; if(abs(p.x)<7.6&&abs(zz)<2.5) d-=0.22*sin(zz*4.2); }
  return min(d,sdBox(p,vec3(8.6,8.3,15.4),vec3(0.5,0.5,1.6),0.2)); }
vec3 paint(vec3 p, vec3 base, float w){ vec3 c=base*(0.82+0.3*w);
  c=mix(c,hx(0x6b3d1f),0.85*smoothstep(0.62,0.74,fbm(p.xz*0.55+p.y*0.3+9.0)-0.012*p.z)); // rust, creeping up from its foot
  c=mix(c,hx(0x55534c),0.55*smoothstep(5.0,1.0,p.z)); return c; }
vec3 plate(vec3 p, vec3 c){ // the yellow danger plate, its bolt; a strip of black and yellow under it
  vec2 q=p.xz-vec2(-1.0,15.6); if(abs(q.x)<3.3&&abs(q.y)<3.0){ float tri=max(abs(q.x)*0.87+q.y*0.5,-q.y)-1.55; c=tri<0.0?hx(0xd9a91c):hx(0xd9d2bd);
    if(tri<-0.35) c=hx(0xe0b020); vec2 b=q*vec2(1.0,1.0); float z=abs(b.x-0.28*b.y+(b.y>-0.2?-0.25:0.25))-0.26; if(z<0.0&&abs(b.y)<1.15) c=hx(0x16140f); c*=0.8+0.25*fbm(q*2.0); }
  return c; }`;
const ebox = base =>
  of(
    HEAD +
      EBOX +
      `
float model(vec3 p){ return min(min(plinth(p),min(shell(p),capt(p))),min(pipe(p),leaf(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.4+p.y*0.4), m=model(p);
  gCol=paint(p,hx(${base}),w);
  if(leaf(p)<=m+0.02) gCol=plate(p,gCol*1.06);
  if(p.z>30.5) gCol=plate(vec3(p.x*0.8,0.0,15.6-p.y*0.8),gCol*1.08); // (and one on its lid, for whoever's looking down on it)
  if(p.x>8.0&&p.x<9.2&&p.y>7.9&&abs(p.z-15.4)<1.8) gCol=hx(0x8d8f8a);
  if(plinth(p)<=m+0.02) gCol=mix(hx(0x8a867c),hx(0x5f5c55),w);
  if(pipe(p)<=m+0.02) gCol=mix(hx(0x7c7f80),hx(0x55585a),w); }
`,
    [-15, -10, -0.4],
    [15.5, 10, 32],
    0.42
  );
const eboxBlown = base =>
  of(
    HEAD +
      EBOX +
      `
float hollow(vec3 p){ return sdBox(p,vec3(0.0,1.4,15.4),vec3(10.7,7.6,12.6),0.3); }
float hull(vec3 p){ vec3 q=p; q.x+=0.9*sin(q.z*0.22)*smoothstep(4.0,24.0,q.z); q.y-=0.7*sin(q.x*0.33+1.0)*smoothstep(8.0,26.0,q.z); // (buckled by it)
  float d=shell(q); vec3 c=q; c.z+=0.09*max(0.0,c.x+2.0)*max(0.0,c.x+2.0)*0.12; d=min(d,capt(vec3(q.x,q.y,q.z-0.09*max(0.0,q.x)*0.9))); return max(d,-hollow(q)); }
float guts(vec3 p){ float d=1e5; for(int i=0;i<3;i++){ float z=8.0+7.0*float(i); d=min(d,sdBox(p,vec3(-1.5+1.2*float(i),-3.6,z),vec3(7.0-1.4*float(i),1.2,2.1),0.3)); }
  for(int i=0;i<5;i++){ float x=-7.5+3.4*float(i); vec3 q=p-vec3(x,-2.0,4.0); q.y-=1.5*sin(q.z*0.35+x); q.x-=0.8*sin(q.z*0.5+x*2.0); d=min(d,max(length(q.xy)-0.42,abs(q.z-6.0)-6.0)); }
  return d; }
float model(vec3 p){ return min(min(plinth(p),hull(p)),min(guts(p),pipe(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.4+p.y*0.4), m=model(p);
  float soot=smoothstep(0.25,0.75,w+0.03*(p.z-8.0)+(p.y>6.0?0.25:0.0));
  gCol=mix(paint(p,hx(${base})*0.7,w),hx(0x1b1714),0.35+0.6*soot);
  gCol=mix(gCol,hx(0x7a4526),0.75*smoothstep(0.5,0.68,fbm(p.xy*0.32+p.z*0.3+2.0))); // (burnt to bare metal, and rust coming already)
  gCol=mix(gCol,hx(0x8b857b),0.5*smoothstep(0.6,0.75,fbm(p.xy*0.5+11.0))); // (ash)
  if(hollow(p)<0.35) gCol=mix(hx(0x0b0a09),hx(0x2a211a),w);
  if(guts(p)<=m+0.02) gCol=mix(hx(0x1b1815),p.z>12.0?hx(0x6a3a1c):hx(0x4c4a45),smoothstep(0.35,0.75,w));
  if(plinth(p)<=m+0.02) gCol=mix(hx(0x5f5c55),hx(0x26241f),smoothstep(0.3,0.7,w));
  if(pipe(p)<=m+0.02) gCol=mix(hx(0x55585a),hx(0x201e1c),w); }
`,
    [-15, -10, -0.4],
    [15.5, 10, 33],
    0.42
  );
// its door, off its hinges: lying about the origin, its face up
const boxDoor = base =>
  of(
    HEAD +
      EBOX +
      `
vec3 up(vec3 p){ vec3 q=vec3(p.x,p.z+7.7,15.4-p.y); q.y-=0.018*q.x*q.x*0.6-0.4; return q; } // (bowed out by the blast)
float model(vec3 p){ return leaf(up(p))*0.9; }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec3 q=up(p); float w=fbm(q.xz*0.4); gCol=plate(q,paint(q,hx(${base}),w)*1.06);
  if(p.z<0.0) gCol=mix(hx(0x17130f),hx(0x3a332a),w); gCol*=1.0-0.6*smoothstep(0.55,0.75,fbm(q.xz*0.23+3.0)); }
`,
    [-12, -14, -2.2],
    [12, 14, 2.4],
    0.42
  );
// a fuel pump on its island: a tall steel cabinet, its lit window and dials over it, the red band with FUEL on it, a
// nozzle in its cradle on the side and the hose hanging in a loop. Blown: the shell of one, split and black
const PUMP = `
float isle(vec3 p){ return sdBox(p,vec3(0.0,0.0,1.1),vec3(11.0,8.5,1.5),0.8); }
float body(vec3 p){ return sdBox(p,vec3(0.0,0.0,17.0),vec3(7.6,5.0,15.0),0.9); }
float head(vec3 p){ return sdBox(p,vec3(0.0,0.0,36.5),vec3(8.6,5.6,4.6),0.9); }
float noz(vec3 p){ vec3 q=p-vec3(8.8,1.0,23.0); float d=sdBox(q,vec3(0.0),vec3(1.0,1.2,2.4),0.4); d=min(d,sdBox(q,vec3(0.3,1.8,2.2),vec3(0.55,2.0,0.55),0.4)); return min(d,sdBox(q,vec3(-0.6,0.0,-3.2),vec3(1.0,1.8,0.6),0.2)); }
float hose(vec3 p){ vec2 q=vec2(p.y-1.0,p.z-20.0); vec2 e=q/vec2(4.4,13.0); float r=length(e); float d2=abs(r-1.0)*4.4; if(q.y>0.0) d2=min(length(q-vec2(4.4,0.0)),length(q+vec2(4.4,0.0))); return length(vec2(d2,p.x-9.6))-0.62; }
float win(vec3 p){ return sdBox(p,vec3(0.0,6.3,36.7),vec3(6.6,0.4,2.9),0.1); }`;
const PUMPS = of(
  HEAD +
    PUMP +
    `
float model(vec3 p){ float d=min(min(isle(p),body(p)),min(head(p),noz(p))); return min(d,min(hose(p),win(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.35+p.y*0.4), m=model(p);
  gCol=mix(hx(0xc9c4b6),hx(0x958f82),w); if(p.z<9.0) gCol*=0.72+0.03*p.z;
  if(body(p)<=m+0.02&&p.z>21.0&&p.z<28.5) gCol=mix(hx(0x9e2a1e),hx(0x6e2018),w);
  if(body(p)<=m+0.02&&p.y>4.6){ vec2 q=p.xz-vec2(0.0,13.0); if(abs(q.x)<5.4&&abs(q.y)<5.0) gCol*=0.8; }
  if(head(p)<=m+0.02) gCol=p.z>40.4?mix(hx(0x8f2a1e),hx(0x651c14),w):mix(hx(0xb8b2a4),hx(0x86806f),w);
  gCol=mix(gCol,hx(0x6b3d1f),0.8*smoothstep(0.63,0.75,fbm(p.xz*0.5+p.y*0.3+4.0)));
  if(win(p)<=m+0.02){ gCol=hx(0x11161a); vec2 q=vec2(abs(p.x)-3.2,p.z-36.9); if(abs(q.x)<2.3&&abs(q.y)<0.9) gCol=hx(0x3d4a34); }
  if(noz(p)<=m+0.02) gCol=hx(0x23252a);
  if(hose(p)<=m+0.02) gCol=hx(0x141416);
  if(isle(p)<=m+0.02) gCol=p.z<1.8&&fract((p.x+p.y)*0.12)<0.5?hx(0xb9932c)*0.8:mix(hx(0x8a867c),hx(0x5f5c55),w); }
`,
  [-12, -10, -0.4],
  [12, 10, 42],
  0.46
);
const PUMPBLOWN = of(
  HEAD +
    PUMP +
    `
float cut(vec3 p){ return p.z-(17.0+5.0*sin(p.x*0.42+1.2)+3.0*sin(p.y*0.8+p.x*0.9)); } // (torn off at half its height)
float hull(vec3 p){ vec3 q=p; q.x+=0.05*q.z*sin(q.y*0.4); float d=sdBox(q,vec3(0.0,0.0,17.0),vec3(7.6,5.0,15.0),0.9)*0.8; d=max(d,-sdBox(q,vec3(0.0,0.6,18.0),vec3(6.7,4.2,15.0),0.4)); return max(d,cut(p)*0.6); }
float guts(vec3 p){ float d=cylZ(p,vec2(-2.4,-0.6),1.5,2.0,12.0,0.3); d=min(d,cylZ(p,vec2(2.6,0.4),0.8,2.0,17.0,0.2)); return min(d,sdBox(p,vec3(0.6,-0.6,6.5),vec3(4.4,2.2,1.8),0.4)); }
float model(vec3 p){ return min(isle(p),min(hull(p),guts(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.35+p.y*0.4), m=model(p);
  gCol=mix(hx(0x4a2d1c),hx(0x12100e),smoothstep(0.25,0.6,w)); if(guts(p)<=m+0.02) gCol=mix(hx(0x2e2b28),hx(0x5a3620),w);
  if(isle(p)<=m+0.02) gCol=mix(hx(0x55514a),hx(0x1e1c19),smoothstep(0.3,0.65,w)); }
`,
  [-12, -10, -0.4],
  [12, 10, 27],
  0.46
);
// one of the four that hold up the roof over the pumps: a square steel column painted white long ago, a red band round
// it, rusting up from its foot, bolted to a concrete block with a crash guard round it, struck by a car or two
const POST = of(
  HEAD +
    `
float isle(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,1.2),vec3(7.0,7.0,1.6),0.7); return d+0.25*max(0.0,fbm(p.xy*0.5+3.0)-0.55); }
float col(vec3 p){ return sdBox(p,vec3(0.0,0.0,62.0),vec3(3.0,3.0,62.0),0.35); }
float flange(vec3 p){ float d=min(sdBox(p,vec3(0.0,0.0,3.4),vec3(4.7,4.7,0.5),0.15),sdBox(p,vec3(0.0,0.0,120.5),vec3(5.2,5.2,1.0),0.2)); for(int i=0;i<4;i++) d=min(d,cylZ(p,vec2(i<2?-3.9:3.9,(i==0||i==2)?-3.9:3.9),0.55,3.0,4.8,0.1)); return d; }
float guard(vec3 p){ vec3 q=p; q.y+=0.8*exp(-dot(p.xz-vec2(1.0,13.0),p.xz-vec2(1.0,13.0))*0.06)*step(0.0,p.y); return max(sdBox(q,vec3(0.0,0.0,12.0),vec3(4.1,4.1,8.6),0.5),-sdBox(q,vec3(0.0,0.0,12.0),vec3(3.3,3.3,12.0),0.3)); }
float model(vec3 p){ return min(min(isle(p),col(p)),min(flange(p),guard(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), s=p.x*0.7+p.y*0.7, w=fbm(vec2(s*0.6,p.z*0.12)), r=fbm(vec2(s*1.1+7.0,p.z*0.1));
  gCol=mix(hx(0xa8a498),hx(0x77746a),w); if(p.z>84.0&&p.z<98.0) gCol=mix(hx(0x8e2c20),hx(0x5e2219),w);
  gCol=mix(gCol,hx(0x5a3522),clamp((r-0.5)*3.0+0.55*smoothstep(44.0,4.0,p.z),0.0,0.9)*(0.35+0.65*smoothstep(80.0,8.0,p.z)));
  if(flange(p)<=m+0.02) gCol=mix(hx(0x6a665e),hx(0x4c2c1c),w);
  if(guard(p)<=m+0.02) gCol=mix(fract((p.x+p.y+p.z)*0.11)<0.5?hx(0xb08c2a):hx(0x24221f),hx(0x6a5038),smoothstep(0.55,0.75,fbm(p.xz*0.5+p.y)));
  if(isle(p)<=m+0.02) gCol=mix(hx(0x8a867c),hx(0x5f5c55),w); }
`,
  [-7.6, -7.6, -0.6],
  [7.6, 7.6, 124.6],
  0.55
);
// a panel of wrought-iron railing, a tile long (along x): a square post with a ball on it at each end, seven bars with
// spearheads through two flat rails, a ring between each pair under the top one; black paint, blistered, rust coming
// through it from the foot up, a bar or two knocked crooked
const IRON = of(
  HEAD +
    `
float post(vec3 p){ vec3 q=vec3(abs(p.x)-20.0,p.y,p.z); float d=sdBox(q,vec3(0.0,0.0,19.0),vec3(1.25,1.25,19.0),0.15); d=min(d,sdBox(q,vec3(0.0,0.0,38.6),vec3(1.8,1.8,0.6),0.15)); d=min(d,length(q-vec3(0.0,0.0,41.0))-1.75); return min(d,sdBox(q,vec3(0.0,0.0,0.6),vec3(2.3,2.3,0.8),0.2)); }
float bars(vec3 p){ float k=clamp(floor(p.x/5.0+0.5),-3.0,3.0); float x=p.x-k*5.0; if(k==2.0) x+=0.06*(p.z-10.0)*step(10.0,p.z)*0.6; if(k==-1.0) x-=0.03*(p.z-8.0); vec3 q=vec3(x,p.y,p.z);
  float d=max(length(q.xy)-0.62,abs(q.z-19.0)-17.5); float h=clamp((q.z-35.6)/5.0,0.0,1.0); float w=h<0.35?mix(0.7,1.75,h/0.35):mix(1.75,0.1,(h-0.35)/0.65); return min(d,max(max(abs(q.x)-w,abs(q.y)-0.4)*0.8,abs(q.z-38.1)-2.5)); }
float rails(vec3 p){ return min(sdBox(p,vec3(0.0,0.0,6.0),vec3(20.0,0.5,0.85),0.1),min(sdBox(p,vec3(0.0,0.0,33.0),vec3(20.0,0.5,0.85),0.1),sdBox(p,vec3(0.0,0.0,27.4),vec3(20.0,0.45,0.6),0.1))); }
float rings(vec3 p){ float x=p.x-2.5-5.0*clamp(floor(p.x/5.0),-3.0,2.0); return length(vec2(length(vec2(x,p.z-30.2))-1.75,p.y))-0.4; }
float model(vec3 p){ return min(min(post(p),bars(p)),min(rails(p),rings(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(vec2(p.x*0.35+p.y,p.z*0.3)), r=fbm(vec2(p.x*0.6,p.z*0.45)+6.0);
  gCol=mix(hx(0x34373a),hx(0x1f2123),w); gCol=mix(gCol,mix(hx(0x6a3d22),hx(0x3f2618),r),clamp((r-0.52)*5.0+0.7*smoothstep(12.0,0.0,p.z),0.0,0.85)); if(p.z>35.0) gCol*=1.25; }
`,
  [-22.6, -2.6, -0.4],
  [22.6, 2.6, 43.2],
  0.36
);
// the cemetery's lamps: a cast-iron post on a stepped foot, a collar and a crossbar to lean a ladder on, and on its top a
// four-sided lantern, wider at the shoulder, its panes smoked, under a little hipped roof with a finial
const GASLAMP = of(
  HEAD +
    `
float foot(vec3 p){ return min(min(cylZ(p,vec2(0.0),4.4,0.0,1.6,0.3),cylZ(p,vec2(0.0),3.3,1.5,4.0,0.4)),cylZ(p,vec2(0.0),2.4,3.8,9.0,0.6)); }
float mast(vec3 p){ float a=atan(p.y,p.x), r=1.45-0.006*p.z+0.12*cos(a*8.0); float d=max(length(p.xy)-r,abs(p.z-31.0)-24.0)*0.8; d=min(d,cylZ(p,vec2(0.0),2.1,17.0,18.4,0.4)); return min(d,min(cylZ(p,vec2(0.0),2.3,52.4,55.2,0.6),sdCap(p,vec3(-5.4,0.0,49.0),vec3(5.4,0.0,49.0),0.55,0.55))); }
float hf(float z){ return mix(2.5,4.3,clamp((z-56.0)/10.5,0.0,1.0)); }
float panes(vec3 p){ return max(max(abs(p.x),abs(p.y))-hf(p.z)+0.35,abs(p.z-61.2)-5.4)*0.9; }
float cage(vec3 p){ float h=hf(p.z); vec2 q=abs(p.xy)-h; float d=max(length(q)-0.55,abs(p.z-61.2)-5.8)*0.9; d=min(d,sdBox(p,vec3(0.0,0.0,55.8),vec3(2.9,2.9,0.5),0.15)); return min(d,sdBox(p,vec3(0.0,0.0,66.9),vec3(4.9,4.9,0.5),0.15)); }
float cap(vec3 p){ float h=mix(4.7,1.3,clamp((p.z-67.2)/4.6,0.0,1.0)); float d=max(max(abs(p.x),abs(p.y))-h,abs(p.z-69.4)-2.4)*0.72; d=min(d,sdBox(p,vec3(0.0,0.0,72.4),vec3(1.5,1.5,0.7),0.2)); return min(d,min(length(p-vec3(0.0,0.0,74.1))-1.05,cylZ(p,vec2(0.0),0.35,74.0,76.6,0.1))); }
float model(vec3 p){ return min(min(foot(p),mast(p)),min(panes(p),min(cage(p),cap(p)))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(vec2(p.x+p.y,p.z*0.25)*0.5), r=fbm(vec2(p.x*0.7+p.y*0.9,p.z*0.3)+3.0), m=model(p);
  gCol=mix(hx(0x3b4043),hx(0x24272a),w); gCol=mix(gCol,hx(0x5f3a22),clamp((r-0.54)*4.0+0.5*smoothstep(12.0,0.0,p.z),0.0,0.8)); if(p.z>66.3) gCol=mix(gCol,hx(0x2c332d),0.6)*0.42; if(p.z>68.0&&min(abs(abs(p.x)-abs(p.y)),2.0)<0.35) gCol*=2.2;
  if(panes(p)<=m+0.02) gCol=mix(hx(0xe9cf98),hx(0x8a6c40),clamp(0.9*w+0.35*abs(p.z-60.0)/5.0,0.0,1.0)); }
`,
  [-6.4, -5.4, -0.4],
  [6.4, 5.4, 77],
  0.42
);
// a wreath left on a grave: sprigs of laurel and fir bound round a ring, flowers gone brown in it, a ribbon across
const WREATH = of(
  HEAD +
    `
float ring(vec3 p){ float a=atan(p.y,p.x), L=length(p.xy); vec2 q=vec2(L-6.3,p.z-1.7); float k=a*19.0/6.2832; float f=fract(k)-0.5; float sp=0.55*sin(a*19.0*1.0+q.x*1.6)+0.45*sin(a*31.0-q.x*2.3+p.z*2.0); return (length(q*vec2(0.86,1.1))-2.0-0.42*sp-0.25*(vn(p.xy*2.2)-0.5))*0.6; }
vec3 fl(int i){ float a=0.5+float(i)*0.98+0.25*sin(float(i)*3.7); return vec3(cos(a)*6.3,sin(a)*6.3,3.3); }
float flowers(vec3 p){ float d=1e3; for(int i=0;i<6;i++){ vec3 q=p-fl(i); float b=atan(q.y,q.x); d=min(d,sdEll(q,vec3(0.0),vec3(1.55+0.28*sin(b*5.0),1.55+0.28*sin(b*5.0),0.95))); } return d*0.75; }
float ribbon(vec3 p){ vec3 q=p-vec3(0.0,5.2,2.6); float d=sdBox(q,vec3(-1.6,3.4,-1.0-0.05*q.y),vec3(0.9,4.4,0.25),0.1); d=min(d,sdBox(q,vec3(1.7,2.6,-1.0),vec3(0.9,3.6,0.25),0.1)); return min(d,sdEll(q,vec3(0.0,0.6,0.9),vec3(2.6,1.3,0.9))); }
float model(vec3 p){ return min(ring(p),min(flowers(p),ribbon(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xy*0.8+p.z);
  gCol=mix(hx(0x2f4a2a),hx(0x55501f),smoothstep(0.35,0.7,w)); gCol*=0.75+0.5*vn(p.xy*3.0);
  if(flowers(p)<=m+0.02){ int b=0; float bd=1e3; for(int i=0;i<6;i++){ float d=length(p-fl(i)); if(d<bd){ bd=d; b=i; } } gCol=b==0||b==3?hx(0xb9b1a0):b==1||b==4?hx(0x8e2c2a):hx(0x7c5a72); gCol=mix(gCol,hx(0x5a3f22),0.55*vn(p.xy*1.6)); if(bd<0.75) gCol=hx(0x8a6a28); }
  if(ribbon(p)<=m+0.02) gCol=mix(hx(0x7d2430),hx(0x54181f),w); }
`,
  [-9.6, -9.6, -0.6],
  [9.6, 13.8, 5.4],
  0.36
);
const EBASE = ['0x4e6a4a', '0x7a8288']; // the two paints they come in: green, and grey
export const STREET = {
  st_ebox0: ebox(EBASE[0]),
  st_ebox1: ebox(EBASE[1]),
  st_eboxw0: eboxBlown(EBASE[0]),
  st_eboxw1: eboxBlown(EBASE[1]),
  st_boxdoor0: boxDoor(EBASE[0]),
  st_boxdoor1: boxDoor(EBASE[1]),
  st_pump: PUMPS,
  st_pumpw: PUMPBLOWN,
  st_post: POST,
  st_iron: { ...IRON, ERR: 0.3 }, // (a long run of them at a time: no more triangles than show)
  st_gaslamp: { ...GASLAMP, ERR: 0.2 },
  st_wreath: { ...WREATH, ERR: 0.3 },
  st_jersey: JERSEY,
  st_horse: HORSE,
  st_hydrant: part(PR, 0, [-10, -8, -0.4], [10, 10.5, 14.5], 0.42),
  st_bin: part(PR, 1, [-9, -9, -0.4], [9, 9, 16], 0.5),
  st_drum: part(PR, 2, [-14.5, -14.5, -0.4], [14.5, 14.5, 17], 0.6),
  st_burn: part(PR, 3, [-15, -15, -0.4], [15, 15, 18.5], 0.8),
  st_mailbox: part(PR, 4, [-7, -7, -0.4], [7, 7, 20.5], 0.46),
  st_news: part(PR, 5, [-6, -6, -0.4], [6, 6, 18.5], 0.42),
  st_bench: part(PR, 6, [-18, -6.5, -0.4], [18, 5, 14.5], 0.45),
  st_cone: part(PR, 7, [-6.5, -6.5, -0.4], [6.5, 6.5, 13.5], 0.42),
  st_tyre: part(PR, 8, [-10, -10, -0.4], [10, 10, 6], 0.45),
  st_dump: part(PR, 10, [-23.5, -14, -0.4], [23.5, 14, 21], 0.8),
  st_cart: part(PR, 20, [-14, -9, -0.4], [14, 9, 15], 0.42),
  st_coffin: part(PR, 30, [-18.5, -9, -0.4], [18.5, 9, 8.5], 0.6),
  st_tl0: part(PS, 0, [-4, -6, -0.4], [52, 6, 66.5], 0.6, -23),
  st_tl1: part(PS, 1, [-52, -6, -0.4], [4, 6, 66.5], 0.6, 23),
  st_shelter: part(PS, 2, [-43, -18, -0.4], [43, 16, 35.5], 1.15),
  st_gen: part(PS, 3, [-27, -17, -0.4], [24, 17, 25], 0.95),
  st_lamp: LAMP,
  st_lamphead: LAMPHEAD,
  st_stop: STOP,
};

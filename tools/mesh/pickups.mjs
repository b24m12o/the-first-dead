/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The things to pick up and the supply drops as 3D meshes for tools/mesh/build.mjs: the same shapes and paint the
// flat pictures are baked from (src/render/shapes/pickups.js, read from there so the two never drift), each on one
// bone, in those shapes' own units (fig3d.js scales them to the street), z up, lying on z = 0. Painted corner by
// corner in their own colours (region 99, gCol), not by region: a medkit's white cross, an ammo can's stencils.
import { readFileSync } from 'node:fs';
import { laid } from './guns.mjs';
import { REGION } from './humanoid.mjs';

const SRC = readFileSync(new URL('../../src/render/shapes/pickups.js', import.meta.url), 'utf8');
const GLSL = SRC.match(/bakeGroup\(\s*'pk',\s*`([\s\S]*?)`\s*\);/)[1].replace(
  /\n\s*vec3 alb\(vec3 p, vec3 n\)\{[^\n]*\n/,
  '\n'
); // (alb: the baked picture's own shading; the street lights these)
const ORDER = SRC.slice(SRC.indexOf("['medkit'"), SRC.indexOf('.forEach'));
const NAMES = [...ORDER.matchAll(/\['(\w+)',\s*(\d+)\]/g)].map(m => [m[1], +m[2]]);
const BONES = [['pk', -1, [0, 0, 0], [8, 0, 0]], ...[...Array(13).keys()].map(i => ['x' + i, 0, [0, 0, 0], [0, 0, 1]])];
// how far each reaches (its baked picture's size, in the same units) and how tall it stands
const SIZE = {
  medkit: [26, 26],
  ammo: [26, 20],
  ammo_light: [28, 22],
  ammo_shells: [30, 24],
  ammo_rifle: [34, 24],
  ammo_heavy: [28, 22],
  ammo_gren: [34, 26],
  crate: [34, 34],
  wcase: [64, 26],
  bn_adren: [30, 20],
  bn_duty: [26, 22],
  bn_bag: [34, 22],
  bn_gear: [32, 26],
  bn_drum: [44, 22],
  pouch: [22, 20],
  key: [24, 16],
  fuse: [26, 10],
  cutters: [36, 10],
  insulin: [18, 14],
  fusebox: [24, 10],
  alarmbox: [14, 8],
  shutter: [42, 4],
  shutbox: [44, 8],
  shelf: [42, 30],
  counter: [42, 28],
  fridge: [36, 28],
  rack: [40, 26],
  desk: [76, 28],
  till: [14, 12],
  bed: [36, 74],
  dresser: [36, 20],
  vending: [34, 28],
  sofa: [32, 74],
  console: [28, 74],
  locker: [22, 20],
  genset: [74, 28],
  drum: [22, 22],
  transistor: [16, 8],
  spoil: [28, 74],
};
const model = (k, [w, h], z) => ({
  BONES,
  BOUNDS: [
    [-w / 2 - 3, -h / 2 - 3, -0.6],
    [w / 2 + 3, h / 2 + 3, z + 3],
  ],
  GLSL: `#define uPart ${k}
int gPart; int gReg; float gU; vec3 gCol;
${GLSL}
float model(vec3 p){ return map(p); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec2 e=vec2(0.1,-0.1);
  vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
  gCol=albB(p,n); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true, // small: the one mesh, near and far
  MRES: k === 9 ? 0.42 : k === 7 || k === 8 ? 0.95 : k >= 19 ? 1.2 : 0.75, // (a few pixels across on the screen: fine enough for a cross, a stencil, a strap; a building's furniture, its fixtures and the spoil, big plain shapes: coarser)
});
export const PICKUPS = Object.fromEntries(NAMES.map(([n, z], i) => ['pk_' + n, model(i, SIZE[n], z)]));
// a jerrycan of fuel for the truck, standing (in a figure's own units, as the guns: fig3d.js scales it by FIG.figk):
// the pressed-steel body with its X on each side, three carry handles along the top, the spout and its cap at the
// front corner. Painted fuel red, chipped to the bare metal at its edges
PICKUPS.jerry = {
  BONES,
  BOUNDS: [
    [-6.4, -3.6, -0.6],
    [6.8, 3.6, 16.8],
  ],
  GLSL: `int gPart; int gReg; float gU; vec3 gCol;
float body(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,7.2),vec3(4.6,2.0,6.6),0.6);
  float xl=abs(abs(p.x)*1.25-abs(p.z-6.8)); d+=0.14*(1.0-smoothstep(0.25,0.6,xl))*step(2.25,abs(p.y))*step(abs(p.x),4.4)*step(abs(p.z-6.8),5.8); return d; }
float handles(vec3 p){ float d=sdCap(p,vec3(-3.8,0.0,15.7),vec3(1.4,0.0,15.7),0.5,0.5); for(int i=0;i<3;i++){ float x=-3.6+float(i)*2.4; d=min(d,sdCap(p,vec3(x,0.0,14.2),vec3(x,0.0,15.7),0.42,0.42)); } return d; }
float spout(vec3 p){ return sdCap(p,vec3(3.4,0.0,14.0),vec3(4.7,0.0,15.4),0.95,0.85); }
float model(vec3 p){ return min(min(body(p),handles(p)),spout(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  vec3 c=hx(0xa22a1c)*(0.84+0.24*fbm(p.xz*0.5+p.y*0.3));
  if(spout(p)<min(body(p),handles(p))+0.05) c=hx(0x2c2a26);
  float xl=abs(abs(p.x)*1.25-abs(p.z-6.8)); if(abs(p.y)>2.25&&xl<0.45&&abs(p.x)<4.4&&abs(p.z-6.8)<5.8) c*=0.7;
  float edge=max(smoothstep(4.6,5.2,abs(p.x)),max(smoothstep(13.4,14.3,p.z),smoothstep(1.0,0.2,p.z))); c=mix(c,hx(0x6a6660),clamp(edge*(fbm(p.yz*1.3)-0.35)*1.6,0.0,0.7)); /* chipped to the steel at its edges */
  gCol=c; }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.45,
};
// the webbing a can is lashed to his pack with, in the can's own place: two bands round it, a buckle on each where it
// can be got at
PICKUPS.canlash = {
  BONES,
  BOUNDS: [
    [-5.4, -3.4, 2.2],
    [5.4, 2.8, 12.2],
  ],
  GLSL: `int gPart; int gReg; float gU; vec3 gCol;
float bands(vec3 p){ return max(abs(sdBox(p,vec3(0.0,0.0,7.2),vec3(4.6,2.0,9.0),0.6)-0.2)-0.13,abs(abs(p.z-7.2)-3.9)-0.5); }
float buckles(vec3 p){ vec3 q=vec3(p.x-1.6,p.y+2.35,abs(p.z-7.2)-3.9); return max(sdBox(q,vec3(0.0),vec3(0.8,0.22,0.72),0.1),-sdBox(q,vec3(0.0),vec3(0.42,0.6,0.36),0.05)); }
float model(vec3 p){ return min(bands(p),buckles(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; gCol=buckles(p)<bands(p)?hx(0x23241f):hx(0x4b4a34)*(0.86+0.1*sin(p.x*9.0+p.y*9.0)+0.16*fbm(p.xy*0.8)); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.24,
};
// the supply crate and the weapon case once they're open (src/world/opened.js): the very same shapes, cut where the lid
// meets the box, with an inside: the crate's bare wood, packing paper and two cartons emptied into your pouches; the
// case's grey foam, with the shape of the very gun it held cut out of it (or of the gun parts, in a case of those). Shut, the two halves are the one it came down as
const cut = (k, name, z, inside, stuff, paint, lid, more = '') => {
  const M = PICKUPS['pk_' + name],
    [lo, hi] = M.BOUNDS;
  return {
    ...M,
    BOUNDS: lid ? [[lo[0], lo[1], z - 0.8], hi] : [lo, [hi[0], hi[1], z + (k === 7 ? 1.2 : 0.8)]],
    MRES: 0.7,
    GLSL: M.GLSL.replace(
      /float model\(vec3 p\)\{[^\n]*\n[\s\S]*$/,
      `${more}float inn(vec3 p){ return ${inside}; }
float stuff(vec3 p){ return ${stuff}; }
float shell(vec3 p){ return max(max(map(p),${lid ? `${z.toFixed(2)}-p.z` : `p.z-${z.toFixed(2)}`}),-inn(p)); }
float model(vec3 p){ return min(shell(p),stuff(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec2 e=vec2(0.1,-0.1);
  vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
  if(stuff(p)<0.12||inn(p)<0.2||abs(p.z-${z.toFixed(2)})<0.12){ ${paint} } else gCol=albB(p,n); }
`
    ),
  };
};
// (its foam; darker down in what's cut out of it)
const FOAM = 'gCol=hx(0x3c4044)*(0.86+0.24*fbm(p.xy*1.4))*mix(0.42,1.0,smoothstep(2.2,3.9,p.z));',
  FLOOR = 1.5, // how far down it's cut
  // what a case of gun parts holds: a scope, a barrel, a magazine and a box of rounds
  PARTS =
    'min(min(min(sdCap(p,vec3(-21.0,-3.2,4.0),vec3(-6.0,-3.2,4.0),1.5,1.5),min(sdBox(p,vec3(-21.6,-3.2,4.0),vec3(2.4,2.3,2.6),0.3),sdBox(p,vec3(-6.0,-3.2,4.0),vec3(1.8,1.9,2.6),0.3))),sdCap(p,vec3(-22.6,4.0,4.0),vec3(6.0,4.0,4.0),1.2,1.2)),min(sdBox(vec3(p.x-0.03*p.y*p.y,p.yz),vec3(4.4,-2.6,4.0),vec3(2.2,3.6,2.6),0.3),sdBox(p,vec3(17.4,0.0,4.0),vec3(5.6,4.6,2.6),0.4)))';
// the foam for one gun: lying on its side, its muzzle to the right and its sights to the hinge, as big as it is in your
// hands, or as big as the case will take
const LIFE = 1.587, // (a figure's unit in the case's: fig3d.js FIGK over the case's own scale, pickups3d.js)
  ROOM = [51.5, 14.6];
const foamFor = name => {
  const { glsl, lo, hi } = laid(name),
    k = Math.min(LIFE, ...ROOM.map((r, i) => r / (hi[i] - lo[i]))),
    mid = i => ((lo[i] + hi[i]) / 2).toFixed(3);
  return `${glsl}float bed(vec3 p){ vec2 q=vec2(p.x,-p.y)/${k.toFixed(3)}+vec2(${mid(0)},${mid(1)});
  float d=min(laid(q),sdBox(vec3(q,0.0),vec3(1.6,0.3,0.0),vec3(1.2,0.6,1.0),0.0)); return (d-0.3)*${k.toFixed(3)}; } // (a finger's room round it, and none left standing inside its trigger guard)
`;
};
PICKUPS.pk_cratebox = cut(
  7,
  'crate',
  9.7,
  'sdBox(p,vec3(0.0,0.0,8.0),vec3(12.0,12.0,4.8),0.2)',
  'max(min(max(sdBox(p,vec3(-5.6,2.6,5.2),vec3(4.6,6.4,2.6),0.1),-sdBox(p,vec3(-5.6,2.6,6.4),vec3(4.2,6.0,3.0),0.1)),max(sdBox(vec3(p.x*0.94+p.y*0.34,p.y*0.94-p.x*0.34,p.z),vec3(4.2,-5.0,4.9),vec3(5.6,3.6,2.0),0.1),-sdBox(vec3(p.x*0.94+p.y*0.34,p.y*0.94-p.x*0.34,p.z),vec3(4.2,-5.0,6.0),vec3(5.2,3.2,2.6),0.1))),0.0)',
  'float s=stuff(p); gCol=s<0.12?hx(0xa8885a)*(0.8+0.3*fbm(p.xy*0.9)):p.z<3.6?hx(0xb9a67e)*(0.62+0.5*fbm(p.xy*0.8)):hx(0x8a7350)*(0.75+0.3*fbm(vec2(p.x*0.4+p.y*0.4,p.z*1.8)));',
  false
);
PICKUPS.pk_cratelid = cut(
  7,
  'crate',
  9.7,
  '99.0',
  '99.0',
  'gCol=hx(0x9c8259)*(0.76+0.32*fbm(vec2(p.x*0.25,p.y*1.6))); if(abs(abs(p.x)-8.2)<1.4) gCol=hx(0x6f5a3c);',
  true
);
const deep = d => `max(${d},${FLOOR.toFixed(1)}-p.z)`;
PICKUPS.pk_wcasebox = cut(8, 'wcase', 4.0, deep(PARTS), '99.0', FOAM, false);
// (every gun the convoy sends: src/game/arsenal.js GUN_LADDER, and the bosses' two)
for (const g of ['shotgun', 'smg', 'rifle', 'hunter', 'lmg', 'auto', 'launcher'])
  PICKUPS['pk_wcasebox_' + g] = {
    ...cut(8, 'wcase', 4.0, deep('bed(p)'), '99.0', FOAM, false, foamFor(g)),
    MRES: 0.5,
  };
PICKUPS.pk_wcaselid = cut(8, 'wcase', 4.0, 'sdBox(p,vec3(0.0,0.0,3.6),vec3(27.2,8.0,1.9),0.5)', '99.0', FOAM, true);

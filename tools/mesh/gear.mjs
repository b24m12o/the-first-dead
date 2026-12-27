/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What you set down and what you throw (src/render/gear3d.js draws them): the land mine, the alarm clock, the charge
// taped to a car, the claymore, a road flare, dynamite, the flashbang and the bottle of petrol. Each about its own
// middle, in centimetres, near enough; z up, or its long way along x for the ones that turn over in the air.
import { HEAD, of } from './street.mjs';

const G =
  HEAD +
  `
float cylZ(vec3 p, vec3 c, float r, float h, float b){ p-=c; vec2 d=vec2(length(p.xy)-r+b,abs(p.z)-h+b); return min(max(d.x,d.y),0.0)+length(max(d,0.0))-b; }
float cylX(vec3 p, vec3 c, float r, float h, float b){ p-=c; return cylZ(vec3(p.y,p.z,p.x),vec3(0.0),r,h,b); }
float cylY(vec3 p, vec3 c, float r, float h, float b){ p-=c; return cylZ(vec3(p.x,p.z,p.y),vec3(0.0),r,h,b); }
float tor(vec3 p, vec3 c, float R, float r){ p-=c; return length(vec2(length(p.xy)-R,p.z))-r; }
#define ATT void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xy*0.7+p.z*0.6), w=fbm(p.xy*0.23+5.0);
`;
const box = (x, y, z0, z1) => [
  [-x, -y, z0],
  [x, y, z1],
];
const g = (src, b, res) => of(G + src, b[0], b[1], res);

// a pressure mine: a ribbed olive can, the plate on top standing proud of it on its spring, the fuse's well and its
// safety's pull ring beside, the carrying handle folded down
const MINE = g(
  `
float body(vec3 p){ float a=atan(p.y,p.x), r=length(p.xy); float d=cylZ(p,vec3(0.0,0.0,3.6),15.0,3.6,1.1); d-=0.28*smoothstep(0.35,0.75,cos(a*18.0))*step(9.5,r); return min(d,cylZ(p,vec3(0.0,0.0,1.0),15.8,0.8,0.4)); }
float plate(vec3 p){ float r=length(p.xy); return min(cylZ(p,vec3(0.0,0.0,8.2),9.0,1.1,0.7),cylZ(p,vec3(0.0,0.0,9.4),3.6,0.7,0.4)); }
float ring(vec3 p){ return min(tor(p,vec3(12.0,2.5,7.9),1.9,0.32),cylZ(p,vec3(12.0,0.0,7.4),1.4,1.0,0.3)); }
float handle(vec3 p){ return max(tor(p,vec3(-14.6,0.0,2.2),6.4,0.55),p.x+14.2); }
float model(vec3 p){ return min(min(body(p),plate(p)),min(ring(p),handle(p))); }
ATT vec3 c=mix(hx(0x4d5632),hx(0x3a4127),f); float r=length(p.xy);
  if(plate(p)<=m+0.03){ c=mix(hx(0x5a6038),hx(0x474c2d),f); if(r<3.7&&p.z>9.5) c=hx(0x26281f); }
  if(p.z>6.9&&r>10.0&&r<13.6&&abs(p.x+1.0)<6.0&&p.y<-6.0&&body(p)<=m+0.03) c=mix(c,hx(0xc7a92f),step(0.35,fbm(p.xy*1.4))*0.75); /* the maker's yellow, worn */
  if(ring(p)<=m+0.03) c=hx(0xa8a294); if(handle(p)<=m+0.03) c=hx(0x55534a);
  float ed=smoothstep(14.2,15.2,r)*smoothstep(5.8,7.0,p.z); c=mix(c,hx(0x7c786a),ed*smoothstep(0.4,0.6,f)*0.8); c*=mix(1.0,0.62,smoothstep(0.52,0.7,w)*0.8); c=mix(c,hx(0x54452f),smoothstep(3.0,0.0,p.z)*0.6); gCol=c; }
`,
  box(22, 17, -0.4, 11.4),
  0.62
);
// an old wind-up alarm clock lying back on its feet, face up to the sky: the cream dial with its hands and its hours,
// a red case, two brass bells and the hammer between them
const CLOCK = g(
  `
float kase(vec3 p){ return cylZ(p,vec3(0.0,0.0,5.0),10.0,4.4,1.3); }
float rim(vec3 p){ return tor(p,vec3(0.0,0.0,9.2),9.2,0.75); }
float bell(vec3 p){ vec3 q=vec3(abs(p.x)-7.4,p.y-11.6,p.z-5.0); vec2 k=normalize(vec2(0.55,0.84)); float h=dot(q.xy,k), s=length(vec3(q.xy-k*h,q.z)); float d=length(vec2(s,h*1.25))-4.9; return max(max(d,-h-0.6),-(length(vec2(s,h*1.25))-4.0)*1.0); }
float post(vec3 p){ vec3 q=vec3(abs(p.x),p.y,p.z); return min(sdCap(q,vec3(5.2,8.2,5.0),vec3(7.8,12.2,5.0),0.7,0.7),sdCap(q,vec3(6.0,-7.6,4.0),vec3(8.6,-12.2,2.2),0.9,0.6)); }
float hammer(vec3 p){ return min(sdCap(p,vec3(0.0,9.0,5.0),vec3(0.0,14.6,5.0),0.4,0.4),sdBox(p,vec3(0.0,14.8,5.0),vec3(2.0,0.8,0.8),0.3)); }
float loopH(vec3 p){ return max(length(vec2(length(p.xy-vec2(0.0,14.0))-6.4,p.z-5.0))-0.5,14.5-p.y); }
float model(vec3 p){ return min(min(min(kase(p),rim(p)),min(bell(p),post(p))),min(hammer(p),loopH(p))); }
ATT vec3 c=mix(hx(0xa02a20),hx(0x7c1d18),f); float r=length(p.xy);
  if(rim(p)<=m+0.03||hammer(p)<=m+0.03||post(p)<=m+0.03||loopH(p)<=m+0.03) c=mix(hx(0xb9b4a6),hx(0x827c6e),f);
  if(bell(p)<=m+0.03) c=mix(hx(0xc79a3e),hx(0x8d6724),f);
  if(kase(p)<=m+0.03&&p.z>9.0&&r<9.2){ c=hx(0xe6dfc8)*(0.92+0.1*f); float a=atan(p.x,p.y), k=abs(fract(a/6.28318*12.0+0.5)-0.5)*6.28318/12.0*r; if(r>6.8&&r<8.6&&k<0.5) c=hx(0x1b1a18);
    if(sdCap(vec3(p.xy,0.0),vec3(0.0),vec3(-3.4,3.0,0.0),0.65,0.5)<0.0||sdCap(vec3(p.xy,0.0),vec3(0.0),vec3(1.6,6.3,0.0),0.5,0.35)<0.0||r<0.9) c=hx(0x141312); if(sdCap(vec3(p.xy,0.0),vec3(0.0),vec3(3.2,-3.6,0.0),0.28,0.28)<0.0) c=hx(0xa5271c); }
  c*=mix(1.0,0.72,smoothstep(0.55,0.75,w)*0.7); gCol=c; }
`,
  box(14.5, 21.5, -0.4, 10.6),
  0.5
);
// three sticks taped side by side, wires from their caps to a little box with its light (the light: gear3d.js)
const CHARGE = g(
  `
float sticks(vec3 p){ vec3 q=vec3(p.x,p.y,p.z-2.6); q.y=abs(q.y)>2.5?abs(q.y)-5.0:q.y; return cylX(q,vec3(0.0),2.5,10.0,0.5); }
float tape(vec3 p){ return sdBox(vec3(abs(p.x)-5.2,p.y,p.z-2.7),vec3(0.0),vec3(1.3,7.4,2.5),0.35); }
float bx(vec3 p){ return sdBox(p,vec3(0.0,0.0,6.6),vec3(3.4,3.4,1.6),0.5); }
float wire(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdCap(q,vec3(9.8,5.0,2.8),vec3(11.4,3.6,5.6),0.42,0.42); d=min(d,sdCap(q,vec3(11.4,3.6,5.6),vec3(3.0,1.4,7.2),0.42,0.42)); return d; }
float model(vec3 p){ return min(min(sticks(p),tape(p)),min(bx(p),wire(p))); }
ATT vec3 c=mix(hx(0xa8402e),hx(0x84301f),f); if(abs(p.x)>9.4) c=hx(0xb79b6c); if(abs(p.x)<3.0&&p.z>3.0&&fbm(p.xy*2.4)>0.5) c=hx(0x3a1a12);
  if(tape(p)<=m+0.03) c=mix(hx(0x3c3d3e),hx(0x2a2b2c),f); if(bx(p)<=m+0.03){ c=hx(0x23251f); if(p.z>7.9&&length(p.xy-vec2(-1.2,0.6))<1.7) c=hx(0x7f8a79); if(p.z>7.9&&length(p.xy-vec2(2.0,-1.8))<0.8) c=hx(0x7a1510); }
  if(wire(p)<=m+0.03) c=p.y>0.0?hx(0xb52a1e):hx(0xc2a531); gCol=c; }
`,
  box(13, 8.4, -0.4, 9),
  0.42
);
// a claymore stood on its two pairs of legs, its bowed face the way it points (+x)
const CLAY = g(
  `
float shell(vec3 p){ vec2 q=p.xy-vec2(-16.0,0.0); float r=length(q); float d=max(abs(r-17.0)-1.5,abs(atan(q.y,q.x))*17.0-10.6); return max(d,abs(p.z-9.0)-5.4)-0.35; }
float legs(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-6.8,p.z); return min(sdCap(q,vec3(-0.6,0.0,3.8),vec3(2.8,0.6,0.0),0.5,0.4),sdCap(q,vec3(-0.6,0.0,3.8),vec3(-4.0,0.6,0.0),0.5,0.4)); }
float sight(vec3 p){ return min(sdBox(p,vec3(0.3,0.0,15.4),vec3(0.8,1.8,0.8),0.3),min(sdCap(p,vec3(0.0,5.0,14.4),vec3(0.0,5.0,16.6),0.7,0.55),sdCap(p,vec3(0.0,-5.0,14.4),vec3(0.0,-5.0,16.6),0.7,0.55))); }
float model(vec3 p){ return min(min(shell(p),legs(p)),sight(p)); }
ATT vec3 c=mix(hx(0x59613a),hx(0x434a2c),f); if(legs(p)<=m+0.03) c=hx(0x4a4942); if(sight(p)<=m+0.03) c=hx(0x2c2e24);
  if(shell(p)<=m+0.03&&p.x>0.6&&abs(p.z-9.4)<1.6&&abs(p.y)<7.0) c*=0.55+0.45*step(0.45,fbm(vec2(p.y*1.7,p.z*2.4))); /* FRONT TOWARD ENEMY, too small to read */
  c*=mix(1.0,0.66,smoothstep(0.5,0.7,w)*0.8); gCol=c; }
`,
  box(6, 13, -0.4, 17.6),
  0.5
);
// a road flare: a red waxed-paper stick, its cap's band, the striker's end burnt black
const FLARE = g(
  `
float model(vec3 p){ return min(cylX(p,vec3(0.0),1.7,12.0,0.4),cylX(p,vec3(-10.4,0.0,0.0),2.1,1.8,0.4)); }
ATT vec3 c=mix(hx(0xb8281c),hx(0x8e1c14),f); if(p.x<-8.4) c=hx(0xd6cdb8)*(0.85+0.2*f); if(abs(p.x+2.0)<3.2&&fbm(p.xy*2.2)>0.52) c=hx(0x3a120c); if(p.x>9.6) c=mix(hx(0x1a1412),hx(0xb0a89a),step(0.62,f)); gCol=c; }
`,
  box(12.8, 2.8, -2.6, 2.6),
  0.36
);
// three sticks of dynamite, corded, a fuse out of the middle one
const DYNA = g(
  `
float sticks(vec3 p){ float d=cylX(p,vec3(0.0,0.0,1.7),2.3,9.6,0.45); return min(d,cylX(vec3(p.x,abs(p.y),p.z),vec3(0.0,2.35,-1.9),2.3,9.6,0.45)); }
float cord(vec3 p){ return max(sticks(p)-0.45,min(abs(abs(p.x)-4.6)-0.6,1e3)); }
float fuse(vec3 p){ return min(sdCap(p,vec3(9.4,0.0,1.7),vec3(12.4,0.7,2.6),0.42,0.42),sdCap(p,vec3(12.4,0.7,2.6),vec3(14.4,-0.6,1.8),0.42,0.42)); }
float model(vec3 p){ return min(min(sticks(p),cord(p)),fuse(p)); }
ATT vec3 c=mix(hx(0xad3a28),hx(0x842919),f); if(abs(p.x)>9.2) c=hx(0xb99d70); if(cord(p)<=m+0.02&&sticks(p)>m+0.2) c=hx(0x9c8a63); if(fuse(p)<=m+0.03&&p.x>9.7) c=hx(0x8f8264); gCol=c; }
`,
  box(15.2, 5.4, -4.8, 4.8),
  0.4
);
// a stun grenade: the steel body with its rows of vents, hexagon ends, the fuse's head and its lever down one side
const FLASH = g(
  `
float hexX(vec3 p, float x, float r, float h){ vec2 q=abs(p.yz); return max(max(q.x*0.866+q.y*0.5,q.y)-r,abs(p.x-x)-h); }
float body(vec3 p){ float d=cylX(p,vec3(-0.6,0.0,0.0),2.3,5.0,0.3); float a=atan(p.z,p.y); vec2 q=vec2((fract(a/6.28318*6.0)-0.5)*2.4,(fract(p.x/2.6)-0.5)*2.6); d=max(d,-(max(length(q)-0.62,abs(p.x+0.6)-3.9))); return min(d,min(cylX(p,vec3(-0.6,0.0,0.0),1.7,4.8,0.1),min(hexX(p,-5.6,2.9,0.9),hexX(p,4.4,2.9,0.9)))); }
float head(vec3 p){ return min(cylX(p,vec3(6.2,0.0,0.0),1.5,1.4,0.3),sdBox(p,vec3(7.4,0.0,0.4),vec3(0.9,0.9,1.2),0.2)); }
float lever(vec3 p){ return min(sdBox(p,vec3(2.2,0.0,3.5),vec3(5.0,0.8,0.22),0.1),sdCap(p,vec3(-2.8,0.0,3.5),vec3(-5.4,0.0,2.9),0.5,0.35)); }
float pin(vec3 p){ vec3 q=p-vec3(7.4,2.9,0.6); return max(length(vec2(length(q.xy)-1.5,q.z))-0.28,-1e3); }
float model(vec3 p){ return min(min(body(p),head(p)),min(lever(p),pin(p))); }
ATT vec3 c=mix(hx(0x3e4243),hx(0x2b2e2f),f); if(cylX(p,vec3(-0.6,0.0,0.0),1.75,4.8,0.1)<=m+0.05) c=hx(0x101112); if(abs(p.x+5.6)<1.0||abs(p.x-4.4)<1.0) c=mix(hx(0x8c9190),hx(0x5b6060),f);
  if(abs(p.x+0.6)<0.5&&length(p.yz)>2.2) c=hx(0xb9b7a4); if(head(p)<=m+0.03) c=hx(0x8c8468); if(lever(p)<=m+0.03) c=hx(0xa7a69a); if(pin(p)<=m+0.03) c=hx(0xb9b4a6); gCol=c; }
`,
  box(9, 5, -3.6, 4.4),
  0.3
);
// a bottle of petrol with a rag in its neck (the flame on it: gear3d.js)
const BOTTLE = g(
  `
float glass(vec3 p){ float d=cylX(p,vec3(-3.0,0.0,0.0),3.7,6.4,1.0); d=smin(d,sdCap(p,vec3(3.4,0.0,0.0),vec3(6.2,0.0,0.0),2.4,1.5),1.8); d=min(d,cylX(p,vec3(8.0,0.0,0.0),1.35,2.6,0.2)); return min(d,cylX(p,vec3(10.2,0.0,0.0),1.75,0.6,0.25)); }
float rag(vec3 p){ float s=0.35*sin(p.x*2.1+p.y*1.4); return min(sdCap(p,vec3(9.8,0.0,0.0),vec3(12.8,0.5,0.6),1.2,1.5)-s*0.5,sdBox(p,vec3(11.6,1.6,0.6),vec3(2.2,1.5,0.5),0.3)-s*0.6); }
float label(vec3 p){ return max(glass(p)-0.14,abs(p.x+3.2)-2.9); }
float model(vec3 p){ return min(min(glass(p),rag(p)*0.8),label(p)); }
ATT vec3 c=mix(hx(0x5b4a1c),hx(0x3b3312),f); if(p.x>-9.0&&p.z>1.8&&abs(p.y+0.8)<0.5) c=hx(0xb7a565); if(label(p)<=m+0.03&&abs(p.x+3.2)<2.9) c=mix(hx(0xb8ab8c),hx(0x7a2a1c),step(abs(p.x+3.2),1.1)*step(0.42,fbm(p.xy*1.8))); if(rag(p)*0.8<=m+0.03) c=mix(hx(0xb5ab97),hx(0x2b2119),smoothstep(11.6,13.6,p.x)); gCol=c; }
`,
  box(16, 5, -4.4, 4.4),
  0.4
);
// a fragmentation grenade: a smooth olive ball, its yellow band, the fuse's head, the lever and the pin
const FRAG = g(
  `
float ball(vec3 p){ return min(sdEll(p,vec3(-1.4,0.0,0.0),vec3(3.6,3.25,3.25)),cylX(p,vec3(2.0,0.0,0.0),1.5,1.0,0.2)); }
float head(vec3 p){ return min(cylX(p,vec3(3.6,0.0,0.0),1.35,1.2,0.25),sdBox(p,vec3(4.6,0.0,0.5),vec3(0.7,0.9,1.1),0.2)); }
float lever(vec3 p){ return min(sdCap(p,vec3(4.6,0.0,1.8),vec3(1.0,0.0,3.5),0.6,0.6),sdCap(p,vec3(1.0,0.0,3.5),vec3(-3.4,0.0,3.2),0.6,0.45)); }
float pin(vec3 p){ vec3 q=p-vec3(4.6,2.9,0.6); return length(vec2(length(q.xy)-1.4,q.z))-0.28; }
float model(vec3 p){ return min(min(ball(p),head(p)),min(lever(p),pin(p))); }
ATT vec3 c=mix(hx(0x4a5330),hx(0x353c23),f); if(ball(p)<=m+0.03&&abs(p.x-0.9)<0.35) c=hx(0xc2a432); if(head(p)<=m+0.03) c=hx(0x8c8468); if(lever(p)<=m+0.03) c=mix(hx(0x8d8f83),hx(0x5f6157),f); if(pin(p)<=m+0.03) c=hx(0xb9b4a6); gCol=c; }
`,
  box(6.6, 5, -3.8, 4.6),
  0.3
);
export const GEAR_MESH = {
  gr_frag: FRAG,
  gr_mine: MINE,
  gr_clock: CLOCK,
  gr_charge: CHARGE,
  gr_clay: CLAY,
  gr_flare: FLARE,
  gr_dyna: DYNA,
  gr_flash: FLASH,
  gr_bottle: BOTTLE,
};

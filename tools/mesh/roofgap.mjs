/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// the hole left in a roof by something that went through it (src/render/decor.js): boards snapped off each at its own
// length, the joists under them, what the roof was covered with torn back round it, and the dark of the room below.
// Made lying at the roof's own height: z 0 is its skin. t: tin, in strips bent down into it; b: burnt through
import { HEAD, of } from './street.mjs';

const gap = (t, b) => ({
  ...of(
    HEAD +
      `
float H(float n){ return fract(sin(n*91.345+${t ? '7.3' : '2.1'})*43758.5453); }
float tri(float x){ return abs(fract(x)-0.5)*2.0; }
float rim(vec2 q){ ${
        t
          ? 'float i=floor(q.x/9.6), s=q.y<0.0?0.0:1.0, x=(i+0.5)*9.6, h=50.0*sqrt(max(0.0,1.0-x*x/3249.0))*(0.72+0.4*H(i*2.0+s+30.0))+(H(i+s*3.0+50.0)-0.5)*0.9*(q.x-x); return max(abs(q.y)-h,abs(q.x)-57.0);'
          : 'float row=floor(q.y/5.2); q=vec2((floor(q.x/8.0+0.5*mod(row,2.0))+0.5-0.5*mod(row,2.0))*8.0,(row+0.5)*5.2)*0.75+q*0.25; float a=atan(q.y,q.x); return length(q*vec2(0.88,1.06))-(46.0+4.6*sin(a*2.0+0.7)+3.4*sin(a*3.0+2.2)+2.6*sin(a*5.0+4.0)+1.6*sin(a*9.0));'
      } }
float room(vec3 p){ return max(rim(p.xy+vec2(0.0,4.0))+2.6,abs(p.z+9.6)-0.8)*0.7; }
float deck(vec3 p){ float i=floor(p.y/7.4), s=p.x<0.0?0.0:1.0, y=(i+0.5)*7.4, hw=sqrt(max(0.0,2500.0-y*y));
  float e=hw*(0.98-0.62*pow(H(i*2.0+s+3.0),1.6))+2.6*tri(p.y*0.31+H(i+s*9.0))+1.4*tri(p.y*0.9);
  float d=max(max(abs(p.y-y)-3.45,abs(p.z+1.7+0.05*(hw-abs(p.x))*H(i+s*5.0))-0.75),e-abs(p.x)); return max(d,rim(p.xy)-2.0)*0.75; }
float joist(vec3 p){ float i=floor((p.x+12.0)/24.0), s=p.y<0.0?0.0:1.0, x=i*24.0+2.0*H(i), e=6.0+34.0*H(i*3.0+s+11.0)+3.0*tri(p.x*0.42)+0.5*(p.z+5.0);
  return max(max(max(abs(p.x-x)-1.5,abs(p.z+5.2)-2.7),e-abs(p.y)),rim(p.xy+vec2(0.0,2.0))+0.4)*0.75; }
float skin(vec3 p){ float r=rim(p.xy); ${
        t
          ? 'float i=floor(p.x/9.6), q=p.y<0.0?0.0:1.0, dn=max(0.0,-r), T=3.0+17.0*H(i*2.0+q+70.0)*H(i+q*4.0+9.0)+3.0*tri(p.x*0.23+H(i)), z=p.z-0.2*sin(p.x*1.31)+0.05*dn*dn*(0.4+H(i+q*7.0)); return max(max(max(abs(z)-0.42,r-1.0),-r-T),abs(abs(p.x-(i+0.5)*9.6)-2.4)-2.3)*0.5;'
          : 'return max(max(abs(p.z-0.2)-0.75,r-1.9),-r-0.9-1.6*H(floor(p.x/8.0)+7.0*floor(p.y/5.2)))*0.7;'
      } }
float model(vec3 p){ return min(min(room(p),deck(p)),min(joist(p),skin(p))); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=96; float m=model(p)+0.04;
  if(skin(p)<=m) gCol=${b ? 'hx(0x1b1817)' : t ? 'fbm(p.xy*0.13+3.0)>0.56?hx(0x5d3c2b):hx(0x87928f)' : 'hx(0x3a3936)'};
  else if(room(p)<=m) gCol=hx(0x0c0c0e);
  else if(deck(p)<=m){ float i=floor(p.y/7.4), s=p.x<0.0?0.0:1.0; gCol=${b ? 'H(i+s)>0.5?hx(0x231c18):hx(0x2e2621)' : 'H(i*2.0+s)>0.6?hx(0xc4a274):H(i*2.0+s)>0.3?hx(0xa98960):hx(0x8f7350)'}; }
  else gCol=${b ? 'hx(0x191513)' : 'hx(0x806444)'}; }
`,
    [-66, -58, -11],
    [66, 58, 3],
    0.75
  ),
  ERR: 0.3,
});
export const ROOFGAP = { st_gap0: gap(false, false), st_gap1: gap(true, false), st_gap2: gap(false, true) };

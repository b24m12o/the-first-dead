/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { $ } from '../core/errors.js';
/* =====================================================================
   WebGL
   ===================================================================== */
// what a shader that paints into several pictures at once gives (the colours, the light they give off, the lie of the
// surface), told as one list and not one by one. Told one by one, Chrome on Windows (ANGLE, over Direct3D) builds it
// for the first of them alone, off to the side, and finds out only when it's first drawn with that it wasn't the one:
// it then builds it over again with the page, and the whole browser, standing still. For the figures that was half a
// minute, the first time the game was ever opened. As a list it is built once, off to the side, and right
const outs = n =>
  `layout(location=0) out vec4 oo[${n}];\n` + [0, 1, 2].slice(0, n).map(i => `#define o${i} oo[${i}]\n`).join('');
export const OUT2 = outs(2),
  OUT3 = outs(3);
export let glc, uic, ui;
export let gl;
export let hasCBF;
function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
export function program(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return progFinish(p);
}
// The shaders are all set going at once, as the page opens, for the card's driver to build at its own pace behind it
// (soon), and none is asked after till it says it's done: to ask is to wait, and the page stands still meanwhile. then:
// told of the program; bad: of what went wrong, if the game can do without it
let going = [];
export function soon(vs, fs, then, bad) {
  const p = gl.createProgram(),
    sh = [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
  gl.linkProgram(p);
  going.push({ p, sh, then, bad });
}
// hands over those that are ready, one a turn; how many are still to come
export function shadersLeft() {
  const ext = gl.getExtension('KHR_parallel_shader_compile'),
    i = going.findIndex(q => !ext || gl.isContextLost() || gl.getProgramParameter(q.p, ext.COMPLETION_STATUS_KHR));
  if (i < 0) return going.length;
  const { p, sh, then, bad } = going.splice(i, 1)[0];
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) then(progFinish(p));
  else {
    const err = new Error(sh.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(p) || 'no word why');
    if (!bad) throw err;
    bad(err);
  }
  return going.length;
}
// ...all of them, however long it takes (left: told how many there are to go). There's no limit to it: the title used to
// come up without the figures' after half a minute, in the old painted ones
export async function shadersIn(left = () => {}) {
  for (let n = shadersLeft(); n; n = shadersLeft()) {
    left(n);
    await new Promise(r => setTimeout(r, 12));
  }
}
export function progFinish(p) {
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}
export let SPRITE_VS;
export let SPRITE_FS;
export let SHADOW_FS;
export let LIGHT_VS;
export let LIGHT_FS;

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  glc = $('gl');
  uic = $('ui');
  ui = uic.getContext('2d');
  gl = glc.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    $('nogl').hidden = false;
    $('loading').hidden = true;
    return;
  }
  hasCBF = !!gl.getExtension('EXT_color_buffer_float');
  SPRITE_VS = `#version 300 es
  layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aTint; layout(location=3) in vec4 aEmit; layout(location=4) in vec4 aRot;
  uniform vec4 uCam; out vec2 vUv; out vec4 vTint; out vec4 vEmit; out vec4 vRot;
  void main(){ vec2 p=(aPos-uCam.xy)/uCam.zw; gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0); vUv=aUv; vTint=aTint; vEmit=aEmit; vRot=aRot; }`;
  SPRITE_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uAlb; uniform sampler2D uEmi; uniform sampler2D uNrm; uniform float uAdd; uniform vec4 uHole;
  in vec2 vUv; in vec4 vTint; in vec4 vEmit; in vec4 vRot;
  ${OUT3}  void main(){
    vec4 a=texture(uAlb,vUv); vec4 e=texture(uEmi,vUv);
    if(uHole.w>0.0){ float h=1.0-uHole.w*(1.0-smoothstep(0.55,1.0,length(gl_FragCoord.xy-uHole.xy)/uHole.z)); a*=h; e*=h; } // (a roof over the place where you stand: masonry.js)
    float al=a.a*vTint.a;
    vec3 col=mix(a.rgb*vTint.rgb, vec3(a.a), clamp(vEmit.a,0.0,1.0));
    o0=vec4(col*vTint.a, al);
    o1=vec4(e.rgb*vEmit.rgb*vTint.a + vec3(a.a)*max(vEmit.a,0.0)*0.5*vTint.a, al);
    if(uAdd>0.5){ o2=vec4(0.0); return; }
    vec4 nm=texture(uNrm,vUv);
    vec2 ln=nm.a>0.004 ? (nm.rg/nm.a)*2.0-1.0 : vec2(0.0);
    if(vEmit.a<0.0){ float nz=sqrt(max(0.0,1.0-dot(ln,ln))); o1.rgb+=vec3(0.5,0.64,0.82)*pow(1.0-nz,1.7)*(-vEmit.a)*al; } // a figure's edge catches the night: it reads against a dark street
    ln*=vRot.zw;
    vec2 wn=vec2(vRot.x*ln.x-vRot.y*ln.y, vRot.y*ln.x+vRot.x*ln.y);
    float sp=nm.a>0.004 ? nm.b/nm.a*min(1.0,abs(vRot.z)) : 0.0; // (vRot.z: how wet it still is, sprites.js setDamp)
    o2=vec4((wn*0.5+0.5)*al, sp*al, al);
  }`;
  SHADOW_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uAlb; in vec2 vUv; in vec4 vTint; in vec4 vEmit; in vec4 vRot; out vec4 o;
  void main(){ float a=texture(uAlb,vUv).a*vTint.a; o=vec4(a,a,a,a); }`;
  LIGHT_VS = `#version 300 es
  layout(location=0) in vec2 aCorner; layout(location=1) in vec4 aL0; layout(location=2) in vec4 aL1;
  uniform vec4 uCam; out vec2 vW; flat out vec4 L0; flat out vec4 L1;
  void main(){ vec2 w=aL0.xy+aCorner*aL0.z; vW=w; L0=aL0; L1=aL1; vec2 p=(w-uCam.xy)/uCam.zw; gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0); }`;
  LIGHT_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uNrm; uniform sampler2D uFsh; uniform vec2 uRes; uniform vec2 uFL; uniform float uWet; uniform sampler2D uVisM; uniform float uFlOcc; uniform highp sampler2D uOcc; uniform float uOccOn;
  in vec2 vW; flat in vec4 L0; flat in vec4 L1; out vec4 o;
  void main(){ float d=length(vW-L0.xy)/L0.z; float att=clamp(1.0-d,0.0,1.0); att*= L1.w>0.0 ? 1.0 : att;
    if(L1.w>0.0){ vec2 dv=vW-L0.xy; float dl=length(dv); float cd=dot(dv/max(dl,0.001),vec2(cos(L0.w),sin(L0.w))); att*=smoothstep(L1.w,L1.w+0.1,cd)*smoothstep(0.0,40.0,dl); if(length(L0.xy-uFL)<3.0){ att*=1.0-texture(uFsh,gl_FragCoord.xy/uRes).r*0.92; att*=mix(1.0,textureLod(uVisM,gl_FragCoord.xy/uRes,1.2).g,uFlOcc); } }
    if(L1.w<=0.0 && L0.w>0.5 && uOccOn>0.5){ // a street lamp: its light stops at walls (lampocc.js). The wall is lit; the ground behind it is dark for as far as the wall shades it
      vec2 dv=vW-L0.xy; float dl=length(dv); float an=fract(atan(dv.y,dv.x)/6.2831853+1.0)*256.0; int i0=int(floor(an)); float f=fract(an); int row=int(L0.w+0.5)-1;
      float b0=texelFetch(uOcc,ivec2(i0&255,row),0).r, b1=texelFetch(uOcc,ivec2((i0+1)&255,row),0).r;
      if(min(b0,b1)<0.999){ float dw=mix(b0,b1,f)*400.0; att*=1.0-0.93*smoothstep(dw+36.0,dw+52.0,dl)*(1.0-smoothstep(dw*1.62+40.0,dw*1.62+70.0,dl)); } }
    if(att<0.002) discard;
    vec4 nb=texture(uNrm,gl_FragCoord.xy/uRes); vec2 n2=nb.rg*2.0-1.0; n2/=max(1.0,length(n2)); if(L0.w<=0.5&&L0.w>-0.5||L1.w>0.0) att*=0.08+0.92*nb.a; // (nb.a: nothing where a roof is, up above whatever burns or shines down on the ground: sprites.js onRoof. A light with its row at -1 is up there itself)
   
    vec3 N=vec3(n2,sqrt(max(0.0,1.0-dot(n2,n2)))); vec3 Ld=normalize(vec3(L0.xy-vW,70.0));
    float sp0=clamp(nb.b,0.0,1.0); float sp=max(sp0,uWet*0.52); float lum=max(L1.r,max(L1.g,L1.b)); // roughness-aware response: painted cloth stays soft, metal catches a sharper point highlight. Fresh blood (0.79: render/paint/basics.js) is the wettest thing there is, and glints
    vec3 Hh=normalize(Ld+vec3(0.0,0.0,1.0)); float gloss=mix(13.0,74.0,sp0); float wl=L1.w>0.0?0.25:L0.w>0.5?1.0:0.0; float spc=pow(max(dot(N,Hh),0.0),gloss)*att*(sp0*0.55+uWet*0.24*wl+smoothstep(0.76,0.78,sp0)*smoothstep(0.82,0.8,sp0)*0.85);
    if(L1.w<=0.0 && L0.w>0.5){ vec2 dv=(vW-L0.xy)/L0.z; vec2 q=vec2(dv.x*4.0,(dv.y-0.24)*1.05); float rp=0.84+0.16*sin(vW.y*0.21+vW.x*0.05); float reflected=pow(clamp(1.0-length(q),0.0,1.0),1.75); spc+=reflected*sp*uWet*0.55*rp; float pud=smoothstep(0.34,0.7,sp0); if(pud>0.0){ // in standing water you see the lamp itself: its head, bright and small, and a short glow run out from it toward you, shivering a little (it was a wide pale patch cut into stripes, like a hand)
        float yy=dv.y-0.26, x=dv.x+(sin(vW.y*0.34+sin(vW.x*0.11)*1.7)*0.006+sin(vW.y*0.83+vW.x*0.05)*0.003)*(0.4+abs(yy)*7.0);
        float st=exp(-x*x*3600.0-yy*yy*380.0)+exp(-x*x*1500.0-yy*yy*48.0)*0.32, gl=exp(-dv.x*dv.x*90.0-yy*yy*30.0)*0.09;
        spc=spc*(1.0-0.75*pud)+pud*(0.6+0.25*uWet)*(gl+st*0.85); } } // elongated lamp reflections broken by surface roughness; street lamps only (L0.w: their row in the occlusion map), and faint, its ripple shallow: strong, a crossing's four lamps laid four broad bright smears with stripes in them over every fight in the rain. And the wet street’s sheen (uWet) is for the lamps (wl), and only a little of it for a torch: from a fire’s light or a burning body’s (big and low), and from your torch cut into wedges by the bodies round you, it came up as bands of light across the street round every fight in the rain
    spc=min(spc*smoothstep(50.0,145.0,L0.z),0.86);
    o=vec4(L1.rgb*att*(0.3+max(dot(N,Ld),0.0)*1.1),spc*min(lum,1.2)); }`;
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// for now, on this branch only: how long Direct3D's compiler takes over the game's shaders, and over versions of them
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
const S = JSON.parse(readFileSync('diag/shaders.json', 'utf8'));
const [V, F] = S[8];
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('not there: ' + a.slice(0, 60)); return s.replace(a, () => b); };
const cut = (s, from, to, by) => { const i = s.indexOf(from), j = s.indexOf(to, i); if (i < 0 || j < 0) throw new Error('no ' + from); return s.slice(0, i) + by + s.slice(j); };
const tex = cut(F, 'float v3(vec3 q){', 'float rdg(', `uniform highp sampler3D uNz;
float v3(vec3 q){ vec3 i=floor(q), f=q-i; f=f*f*(3.0-2.0*f); ivec3 k=ivec3(i)&63; vec4 a=texelFetch(uNz,k,0), b=texelFetch(uNz,ivec3(k.xy,(k.z+1)&63),0); a=mix(a,b,f.z); a.xy=mix(a.xz,a.yw,f.x); return mix(a.x,a.y,f.y); }
`);
const vn = cut(must(tex, 'uniform highp sampler3D uNz;', ''), 'float vn(vec2 p){', 'float fbm(', `uniform highp sampler3D uNz; float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); vec4 a=texelFetch(uNz,ivec3(ivec2(i)&63,7),0); a.xy=mix(a.xz,a.yw,f.x); return mix(a.x,a.y,f.y); }
`);
const stub = (s, a, b, by) => cut(s, a, b, by);
const noshots = stub(vn, 'void shots(', '// a car on fire', 'void shots(vec3 p, float px, vec3 w, inout vec3 c, inout float h, inout float sp){}\n');
const nocoach = stub(noshots, 'int coach(', '// what\'s seen through', 'int coach(int R, vec3 p, vec3 n, float px, float seed, out float seam, out vec2 g, out float gv){ seam=0.0; gv=0.0; g=vec2(0.0); return R; }\n');
const nodress = stub(noshots, 'vec3 dress(', 'uniform vec4 uCa;', 'vec3 dress(vec3 c, vec3 o, int v, float sm, float pm, float seed){ return c; }\n');
const nomatter = stub(noshots, 'void matter(', 'void main()', 'void matter(int R, float px, float seed, float bl, int car, bool bare, inout vec3 c, inout float h, inout float sp, inout float rk){}\n');
const people = noshots.replace('void matter(int R0', '').replace(/if\(car==1&&/g, 'if(false&&');
const cars = must(noshots, 'if(cloth&&!skin){', 'if(false){').replace('if(skin){ // skin', 'if(false){');
const A = { orig: [V, F], tex: [V, tex], texvn: [V, vn], noshots: [V, noshots], nocoach: [V, nocoach], nodress: [V, nodress], nomatter: [V, nomatter], people: [V, people], cars: [V, cars], shadow: S[9], ground: S[15], canopy: S[16], light: S[2], ball: S[10] };
const want = (process.argv[2] || Object.keys(A).join()).split(',');
const srv = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<!doctype html><canvas id=c width=64 height=64>'); }); await new Promise(o => srv.listen(0, '127.0.0.1', o));
const win = process.platform === 'win32';
const b = await chromium.launch(win ? { channel: 'chrome', args: ['--headless=new', '--use-gl=angle', '--use-angle=d3d11-warp', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cx = await b.newContext(), pg = await cx.newPage(); pg.setDefaultTimeout(0);
await pg.goto(`http://127.0.0.1:${srv.address().port}/`);
console.log(await pg.evaluate(() => { const g = window.g = document.getElementById('c').getContext('webgl2', { antialias: false, depth: false }); window.x = g.getExtension('KHR_parallel_shader_compile'); const d = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(d.UNMASKED_RENDERER_WEBGL) + ' parallel ' + !!x; }));
for (const k of want) {
  const r = await pg.evaluate(async ([v, f]) => {
    const t0 = performance.now(), p = g.createProgram(); const sh = [];
    for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); g.attachShader(p, o); sh.push(o); }
    g.linkProgram(p); while (x && !g.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) await new Promise(o => setTimeout(o, 5));
    const link = performance.now() - t0; if (!g.getProgramParameter(p, g.LINK_STATUS)) return { bad: (g.getShaderInfoLog(sh[0]) + g.getShaderInfoLog(sh[1]) + g.getProgramInfoLog(p)).slice(0, 400) };
    const D = g.getExtension('WEBGL_debug_shaders'), hl = D ? D.getTranslatedShaderSource(sh[1]).length : 0; const n = (f.match(/ out vec4 /g) || []).length; const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); const bufs = [];
    for (let i = 0; i < n; i++) { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, 16, 16); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0); bufs.push(g.COLOR_ATTACHMENT0 + i); }
    g.drawBuffers(bufs); g.viewport(0, 0, 16, 16); g.useProgram(p); const px = new Uint8Array(4); const draw = []; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
    // (each kind of sampler its own unit, or the draw's refused)
    const nu = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); let un = 0; for (let i = 0; i < nu; i++) { const a = g.getActiveUniform(p, i); if ([g.SAMPLER_2D, g.SAMPLER_3D, g.SAMPLER_2D_ARRAY, g.UNSIGNED_INT_SAMPLER_2D].includes(a.type)) g.uniform1i(g.getUniformLocation(p, a.name), un++); }
    for (let i = 0; i < 2; i++) { const t = performance.now(); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); draw.push(Math.round(performance.now() - t)); }
    return { link: Math.round(link), draw, hlsl: hl, err: g.getError() };
  }, A[k]);
  console.log(k.padEnd(10), JSON.stringify(r));
}
await b.close(); srv.close(); process.exit();

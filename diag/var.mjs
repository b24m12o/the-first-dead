/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// for now, on this branch only: how long Direct3D's compiler takes over the game's shaders, and over versions of them
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
const S = JSON.parse(readFileSync('diag/shaders.json', 'utf8'));
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('not there: ' + a.slice(0, 60)); return s.replace(a, () => b); };
const [V, M] = S[8], ms = S[18];
const h2 = ms[1].replace(/float h2\(vec2 p\)\{.*/, 'float h2(vec2 p){ return texelFetch(uSg,ivec2(p)&255,0).x; }').replace(/float vn\(vec2 p\)\{.*/, 'float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); vec4 c=texelFetch(uSg,ivec2(i)&255,0); vec2 m=mix(c.xz,c.yw,f.x); return mix(m.x,m.y,f.y); }');
const A = { man: S[8], car: S[9], thing: S[10], nodress: [V, must(M, 'if(pat>=10&&uKit==0) c=dress(', 'if(false) c=dress(')], noskin: [V, must(M, 'if(skin){ // skin', 'if(false){')], nocloth: [V, must(M, 'if(cloth&&!skin){', 'if(false){')], nomat: [V, must(M, 'void matter(int R, float px, float seed, float bl, float turn, bool bare, inout vec3 c, inout float h, inout float sp, inout float rk){', 'void matter(int R, float px, float seed, float bl, float turn, bool bare, inout vec3 c, inout float h, inout float sp, inout float rk){ return;')], walls: ms, walls2: [ms[0], h2], ground: S[17], final: S[6] };
{ const one = f => f.replace(/layout\(location=0\) out vec4 o0; layout\(location=1\) out vec4 o1; layout\(location=2\) out vec4 o2;/, 'layout(location=0) out vec4 o0; vec4 o1, o2;');
A.one = [V, one(M)]; A.onecar = [V, one(S[9][1])]; A.nodisc = [V, M.replace(/discard;/g, 'pit=0.0;')];
A.prag = [V, M.replace('#version 300 es', '#version 300 es\n#pragma optimize(off)')];
A.arr = [V, M.replace(/layout\(location=0\) out vec4 o0;.*\n/, 'layout(location=0) out vec4 oo[3];\n').replace(/\bo0\b/g, 'oo[0]').replace(/\bo1\b/g, 'oo[1]').replace(/\bo2\b/g, 'oo[2]')];
A.brk = [V, M.replace('void main(){', 'void main(){ for(int i=0;i<2;i++){ for(int j=0;j<2;j++){ if(vC.x>9.0+float(j)) break; } if(vC.y>99.0) discard; }')]; }
{ const nz = f => f.replace(/float v3\(vec3 q\)\{.*/, 'float v3(vec3 q){ return fract(q.x+q.y*0.37+q.z*0.71); }').replace(/float vn\(vec2 p\)\{.*/, 'float vn(vec2 p){ return fract(p.x+p.y*0.37); }');
const tri = f => f.replace(/float v3\(vec3 q\)\{.*/, 'float v3(vec3 q){ vec3 i=floor(q), f=q-i; return textureLod(uNz,(i+0.5+f*f*(3.0-2.0*f))/64.0,0.0).x; }').replace(/float vn\(vec2 p\)\{.*/, 'float vn(vec2 p){ return v3(vec3(p,7.0)); }').replace(/(uniform highp sampler3D uNz;)/, '$1 float v3(vec3 q);');
A.cheap = [V, nz(M)]; A.cheapcar = [V, nz(S[9][1])]; A.cheapwalls = [ms[0], nz(ms[1])]; A.tri = [V, tri(M)]; A.tricar = [V, tri(S[9][1])];
A.vs = [V, M.slice(0, M.indexOf('uniform highp sampler3D')) + ' void main(){ o0=vec4(vC*vS,vAO)+vM+vK+vF; o1=vec4(vE+vH+vSk+vN,1.0); o2=vec4(vO+vW,1.0); }'];
A.cheapnodress = [V, must(nz(M), 'if(pat>=10&&uKit==0) c=dress(', 'if(false) c=dress(')]; A.cheapnomat = [V, nz(A.nomat[1])]; A.bare = [V, must(A.nomat[1], 'if(pat>=10&&uKit==0) c=dress(', 'if(false) c=dress(')]; }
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
    g.bindTexture(g.TEXTURE_2D, null); g.drawBuffers(bufs); for (let i = 0, m = g.getProgramParameter(p, g.ACTIVE_ATTRIBUTES); i < m; i++) { const a = g.getActiveAttrib(p, i); if ([g.UNSIGNED_INT, g.UNSIGNED_INT_VEC2, g.UNSIGNED_INT_VEC4].includes(a.type)) g.vertexAttribI4ui(g.getAttribLocation(p, a.name), 0, 0, 0, 0); else if (a.type !== 0 && !a.name.startsWith('gl_')) g.vertexAttrib4f(g.getAttribLocation(p, a.name), 0, 0, 0, 1); } g.viewport(0, 0, 16, 16); g.useProgram(p); const px = new Uint8Array(4); const draw = []; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
    // (each kind of sampler its own unit, or the draw's refused)
    const nu = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); let un = 0; for (let i = 0; i < nu; i++) { const a = g.getActiveUniform(p, i); if ([g.SAMPLER_2D, g.SAMPLER_3D, g.SAMPLER_2D_ARRAY, g.UNSIGNED_INT_SAMPLER_2D].includes(a.type)) g.uniform1i(g.getUniformLocation(p, a.name), un++); }
    for (let i = 0; i < 2; i++) { const t = performance.now(); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); draw.push(Math.round(performance.now() - t)); }
    return { link: Math.round(link), draw, hlsl: hl, err: g.getError() };
  }, A[k]);
  console.log(k.padEnd(10), JSON.stringify(r));
}
await b.close(); srv.close(); process.exit();

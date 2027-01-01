/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// for now, on this branch only: how long Direct3D's compiler takes over the game's shaders, and over versions of them
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { pre, unret } from './unret.mjs';
import { createServer } from 'node:http';
const S = JSON.parse(readFileSync('diag/shaders.json', 'utf8'));
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('not there: ' + a.slice(0, 60)); return s.replace(a, () => b); };
const by = k => S.find(q => q[1].includes('#define ' + k + ' 1') && q[1].includes('void matter('));
const [V, M] = by('MAN');
// a vertex shader that covers the lot, everything it hands on made up: so that the pixels are really drawn
const OL = V.match(/^out vec3 vC;.*$/m)[0];
const FV = '#version 300 es\nprecision highp float; precision highp int;\n' + OL + '\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); ' + OL.match(/(flat )?out \w+ \w+/g).map(o => { const [t, n] = o.split(' ').slice(-2); return n + '=' + (t === 'float' ? 'p.x*0.5' : t + '(' + { vec2: 'p,', vec3: 'p*9.0,1.0', vec4: 'p,1.0,0.3' }[t] + ')'); }).join('; ') + '; }';
const list = f => f; // (as the game has it: one list of targets)
const one = f => f.replace(/layout\(location=0\) out vec4 oo\[3\];/, 'layout(location=0) out vec4 q0; vec4 oo[3];').replace(/void main\(\)\{/, 'void body(){') + '\nvoid main(){ body(); q0=oo[0]+oo[1]*0.001+oo[2]*0.001; }';
const three = f => f.replace(/layout\(location=0\) out vec4 oo\[3\];/, 'layout(location=0) out vec4 q0; layout(location=1) out vec4 q1; layout(location=2) out vec4 q2; vec4 oo[3];').replace(/void main\(\)\{/, 'void body(){') + '\nvoid main(){ body(); q0=oo[0]; q1=oo[1]; q2=oo[2]; }';
const P = pre(M), N = unret(P, 'matter');
const nodress = f => must(f, 'if(pat>=10&&uKit==0) c=dress(', 'if(false) c=dress(');
const no = (f, c) => must(f, c, 'if(false&&' + c.slice(3));
const C = pre(by('CAR')[1]), Q = pre(by('THING')[1]);
// dressed one 'if' after another, not each in the last one's else; or by a switch; or its soft noise by a loop; or with no boss's clothes
const dr = (f, g) => { const a = f.indexOf('vec3 dress('), b = f.indexOf('\n}', a); return f.slice(0, a) + g(f.slice(a, b)) + f.slice(b); };
const seq = f => dr(f, d => d.replace(/else if\(v==/g, 'if(v=='));
const swi = f => dr(f, d => { let n = 0; d = d.replace(/(else )?if\(v==(\d+)\)\{/g, (m, e, v) => (n++ ? '\nbreak; }' : 'switch(v){') + ' case ' + v + ':{'); return d.replace(/\}(\s*(\/\/[^\n]*)?\s*)\nbreak; \}/g, '$1\nbreak; }').replace(/\}(\s*(\/\/[^\n]*)?\s*return mix\(mix)/, 'break; } default: break; }$1'); });
const lop = f => f.replace(/float fbm\(vec2 p\)\{.*\n/, 'uniform int uOct; float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<uOct;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s*1.15; }\n');
const nob = f => dr(f, d => d.replace(/if\(v==(19|20|21|22)\)/g, 'if(false)'));
// (a loop told its length from outside is never written out flat, nor worked out on both sides)
const U = f => f.replace('vec3 dress(', 'uniform int uOne;\nvec3 dress(');
const wrapD = f => must(U(f), 'c=dress(c,', 'for(int k=0;k<uOne;k++) c=dress(c,');
const wrapE = f => dr(U(f), d => d.replace(/if\(v==(\d+)\)\{/g, 'if(v==$1) for(int k=0;k<uOne;k++){'));
const wrapM = f => must(U(f), '  matter(int(vF.z)', '  for(int k=0;k<uOne;k++) matter(int(vF.z)');
const lin = f => f.replace(/float v3\(vec3 q\)\{.*\n/, 'float v3(vec3 q){ vec3 i=floor(q), f=q-i; f=f*f*(3.0-2.0*f); return textureLod(uNz,(i+f+0.5)/64.0,0.0).x; }\n');
const lin2 = f => lin(f).replace(/float vn\(vec2 p\)\{.*\n/, 'float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); return textureLod(uNz,vec3((i+f+0.5)/64.0,0.1171875),0.0).x; }\n');
const nom = f => must(f, '  matter(int(vF.z)', '  if(false) matter(int(vF.z)');
const nohead = f => must(must(f, 'if(vS>0.01||(pat==5&&vM.x>0.5)){', 'if(false){'), 'if(sty>0&&uKit==0){', 'if(false){');
const const1 = f => f.replace(/vn\(/g, 'vX(').replace(/float vX\(vec2 p\)/, 'float vX(vec2 p){ return fract(p.x*p.y); } float vn(vec2 p)'); // (next to no noise)
const G = S.find(q => q[1].includes('sampler2DArray uM'));
const A = { base: [FV, P], unret: [FV, N], nodress: [FV, nodress(N)], noskin: [FV, nodress(no(N, 'if(skin)'))], nocloth: [FV, nodress(no(N, 'if(cloth&&!skin)'))], noboth: [FV, nodress(no(no(N, 'if(cloth&&!skin)'), 'if(skin)'))], real: [V, N], car: [FV, C], carun: [FV, unret(C, 'matter')], thing: [FV, unret(Q, 'matter')], ground: G, base2: [FV, P], wrapD: [FV, wrapD(P)], wrapE: [FV, wrapE(P)], wrapM: [FV, wrapM(P)], wrapDM: [FV, wrapM(wrapD(P)).replace('uniform int uOne;\n','')], lin: [FV, lin(P)], lin2: [FV, lin2(P)], nom: [FV, nom(P)], nomd: [FV, nom(nodress(P))], nod: [FV, nodress(P)], nohead: [FV, nohead(P)], carlin: [FV, lin2(C)], thinglin: [FV, lin2(Q)], carM: [FV, must(C, '  matter(int(vF.z)', '  for(int k=0;k<uOne;k++) matter(int(vF.z)').replace('void main()', 'uniform int uOne;\nvoid main()')], seq: [FV, seq(P)], swi: [FV, swi(P)], lop: [FV, lop(P)], seqlop: [FV, lop(seq(P))], nob: [FV, nob(P)], nobseqlop: [FV, nob(lop(seq(P)))], carlop: [FV, lop(C)], thinglop: [FV, lop(Q)] };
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
    const D = g.getExtension('WEBGL_debug_shaders'), hl = D ? D.getTranslatedShaderSource(sh[1]).length : 0; const n = f.includes('out vec4 oo[3]') || f.includes('out vec4 q2') ? 3 : 1; const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); const bufs = [];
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

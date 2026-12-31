/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// every program the game builds on its way to the title, written out as it's handed to the card
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
const root = 'build/web/game';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.avif': 'image/avif', '.mp3': 'audio/mpeg' };
const srv = createServer((q, r) => { const p = join(root, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!existsSync(p) || !statSync(p).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[extname(p)] || 'x/y' }); r.end(readFileSync(p)); });
await new Promise(o => srv.listen(0, '127.0.0.1', o));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 640, height: 360 } });
await pg.addInitScript(() => { const P = WebGL2RenderingContext.prototype; window.__S = []; const a = P.attachShader, s = P.shaderSource, l = P.linkProgram; P.shaderSource = function (x, t) { x.__t = t; return s.call(this, x, t); }; P.attachShader = function (p, x) { (p.__s = p.__s || []).push(x); return a.call(this, p, x); }; P.linkProgram = function (p) { __S.push(p.__s.map(x => x.__t)); return l.call(this, p); }; });
await pg.goto(`http://127.0.0.1:${srv.address().port}/`);
await pg.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 90000 });
await new Promise(o => setTimeout(o, 1500));
const S = await pg.evaluate(() => __S);
writeFileSync('diag/shaders.json', JSON.stringify(S));
S.forEach((p, i) => console.log(i, p.map(t => t.length).join('/'), p[1].match(/uniform[^;]*;/g)?.slice(0, 4).join(' ').slice(0, 130)));
await b.close(); srv.close(); process.exit();

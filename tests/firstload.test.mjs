/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Opened for the first time, on a slow line. The title comes up in 3D from its first moment, with only its own models down
// and the rest of them still on their way (it used to come up on the old painted figures and change them for the 3D ones
// in front of you, all of it at a standstill meanwhile); Start waits for the rest. The relief is worked out off the page,
// by the built game too, where every name is another. A download that breaks off is taken up again; what came down once
// isn't asked for again, wherever the page is served from. And nothing the title shows is missing from the first models.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';
import { FIRST } from '../tools/mesh/meshpack.mjs';

export const name = 'first load: the title comes up in 3D, and once is enough for a download';
export const parts = ['line', 'title'];
export async function run(b, part) {
  return [part !== 'title' && (await line(b)), part !== 'line' && (await title(b))].filter(Boolean).join('; ');
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
async function line(b) {
  const pack = JSON.parse(readFileSync(join(ROOT, 'assets/pack.json'), 'utf8')),
    lead = pack.mesh.lead + 200000; // (the title's models and a little more, then nothing until it's let go)
  let asked = [],
    broke = false,
    held = null,
    hold = true;
  const srv = createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname.replace(/^\/v\d/, ''),
      f = join(ROOT, p === '/' ? 'index.html' : p);
    asked.push(p);
    if (!existsSync(f)) return res.writeHead(404).end();
    const d = readFileSync(f);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(f)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    if (!p.endsWith(pack.mesh.file) || !hold) return res.end(d);
    if (!broke) {
      broke = true; // (the first go breaks off early)
      res.write(d.subarray(0, 1e6));
      return setTimeout(() => res.destroy(), 300);
    }
    res.write(d.subarray(0, lead));
    let p2 = lead; // (still coming, a little at a time: a line gone quiet is given up)
    const drip = setInterval(() => res.write(d.subarray(p2, (p2 += 100))), 3000);
    held = () => (clearInterval(drip), res.end(d.subarray(p2)));
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const cx = await b.newContext({ viewport: { width: 640, height: 400 } }),
    out = [];
  try {
    for (const visit of [1, 2]) {
      const pg = await cx.newPage(),
        said = [];
      pg.setDefaultTimeout(300000);
      pg.on('pageerror', e => said.push(String(e.stack || e).slice(0, 400)));
      pg.on('console', m => /relief is made on the page|stand in|slowly|missing/.test(m.text()) && said.push(m.text()));
      asked = [];
      await pg.goto(`http://127.0.0.1:${srv.address().port}/v${visit}/`); // (another address each time, as each version has)
      await pg.waitForSelector('#menu:not([hidden])');
      const at = await pg.evaluate(`({ mesh: DA_STATUS().download.mesh, start: startBtn.disabled })`);
      if (visit === 1) {
        check(
          /^\d+\/\d+$/.test(at.mesh) && at.start,
          `the title up on its own models, Start waiting: ${JSON.stringify(at)}`
        );
        hold = false;
        held();
      }
      await pg.waitForFunction(`Object.values(DA_STATUS().download).every(q => / done$/.test(q))`);
      await pg.waitForFunction(`!startBtn.disabled`);
      await pg.waitForTimeout(500); // (put away for next time)
      check(!said.length, `visit ${visit}: ${said.join(' | ')}`);
      out.push(asked.filter(p => /\.(bin|avif)$/.test(p) && !/title/.test(p)).length);
      await pg.close();
    }
  } finally {
    await cx.close();
    srv.close();
  }
  check(out[0] === 12 && out[1] === 0, `files asked for, first and second time (one of them twice): ${out}`);
  return `up on ${(pack.mesh.lead / 1e6).toFixed(1)} of ${(pack.mesh.n / 1e6).toFixed(1)} MB of models, ${out[1]} files the second time`;
}
async function title(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => { const on = fig3dOn(), used = new Set(), M = FIG.models;
    FIG.models = new Proxy(M, { get: (t, k) => (typeof k === 'string' && k in t && used.add(k), t[k]) });
    for (let g = 0; g < 4; g++) { menuInit(); for (let i = 0; i < 300; i++) { menuUpdate(1 / 30); tickWorld(1 / 30); if (i % 10 === 0) render(); } }
    // (the street's cars are drawn by lot: every body it could have been, driven and burnt out)
    for (const body of ['', 'hatchback', 'wagon', 'pickup', 'suv']) for (const police of [false, true]) for (const burnt of [false, true]) used.add(vehOf({ body, police, burnt, hp: 1 }));
    FIG.models = M; return JSON.stringify({ on, used: [...used] }); })()`)
  );
  await pg.close();
  const late = o.used.filter(n => !FIRST.test(n));
  check(o.on, 'the figures should be in 3D as the menu comes up');
  check(
    o.used.length > 60 && !late.length,
    `the title wants models that come late (tools/mesh/meshpack.mjs FIRST): ${late}`
  );
  check(!errs.length, 'page errors: ' + errs.slice(0, 2).join(' | '));
  return `${o.used.length} models on the title, all among the first`;
}

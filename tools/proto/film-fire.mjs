/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A test tool, not part of the game: films everything that burns, one at a time, through the test build's own renderer.
//   node tools/proto/film-fire.mjs OUTDIR [--only pool,car,...] [--fps 30] [--zoom 1.6] [--sheet] [--size 1280x720] [--secs 4]
// Each scene's frames go to OUTDIR/<scene>/fNNNN.jpg; --sheet puts eight of them on one sheet too (needs ffmpeg).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { browser, openGame } from '../../tests/lib/harness.mjs';
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const OUT = process.argv[2],
  FPS = +arg('--fps', 30),
  ZOOM = +arg('--zoom', 1.6),
  SECS = +arg('--secs', 0),
  SHEET = process.argv.includes('--sheet'),
  ONLY = arg('--only', null),
  [W, H] = arg('--size', '1280x720').split('x').map(Number);
// start: what's set burning, at x, y (open ground); at: what the camera is on; warm: seconds gone by before it's filmed
const SCENES = {
  chief: {
    secs: 4,
    boss: 'chief',
  },
  pool: { secs: 4, warm: 1, start: 'firePool(x, y, 60, 60);' },
  pools: {
    secs: 4,
    warm: 1,
    start:
      'for (const [u, v, r] of [[-70, 10, 60], [0, -14, 74], [66, 12, 56], [20, 50, 50]]) firePool(x + u, y + v, r, 60);',
  },
  bottle: {
    secs: 5.5,
    start: `GS.later.push({ t: 0.4, fn: () => { fireball(x, y, 60, 0.55); flashLight(x, y, 260, [1.6, 0.8, 0.25], 0.3); firePool(x, y, 62, 4.5); } });`,
  },
  blast: { secs: 4, start: 'GS.later.push({ t: 0.4, fn: () => explode(x, y, 150, 100, true) });' },
  car: {
    secs: 9,
    on: 'cars.find(c => !c.dead && !c.burnt && !c.truck && !c.tanker && !c.police && !c.amb && !c.pumper && c.x > 600 && c.x < WW - 600 && c.y > 500 && c.y < WH - 500)',
    start:
      'const c = ON; GS.later.push({ t: 0.5, fn: () => { c.hp = c.max * 0.29; c.burnK = 0.05; damageCar(c, 1); } });',
  },
  wreck: {
    secs: 6,
    on: 'cars.find(c => !c.dead && !c.burnt && !c.truck && !c.tanker && !c.police && !c.amb && !c.pumper && c.x > 600 && c.x < WW - 600 && c.y > 500 && c.y < WH - 500)',
    start: 'const c = ON; GS.later.push({ t: 0.4, fn: () => damageCar(c, 1e6) });',
  },
  dead: {
    secs: 5,
    start: `for (let i = 0; i < 5; i++) { const e = makeEnemy('skitter', x - 150 + i * 26, y - 70 + (i * 53) % 110); e.emerge = 1; e.trait = null; e.elite = false; e.kind = null; e.hp = e.maxHp = 1e5; GS.enemies.push(e); ignite(e, 30); } GS.P.x = x + 230; GS.P.y = y + 40;`,
  },
  grass: { secs: 5, warm: 1.5, grass: true, start: 'grassIgnite(x, y, 60);' },
  drum: { secs: 4, warm: 1, on: 'fires[0]', start: '' },
  roof: {
    far: 330, // (you, well away from it: from close by its roof isn't drawn)
    secs: 4,
    warm: 2,
    on: '(() => { const o = houses.find(o => o.w * o.h > 20 && o.x > 8 && o.y > 8) || houses[0]; o.burning = true; return { x: (o.x + o.w / 2) * TILE, y: (o.y + o.h / 2) * TILE - 40 }; })()',
    start: '',
  },
};
const b = await browser();
try {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await pg.setViewportSize({ width: W, height: H });
  await pg.addStyleTag({ content: 'body > *:not(#gl){visibility:hidden!important} #gl{visibility:visible!important}' });
  for (let i = 0; i < 80 && !(await ev('fig3dOn()')); i++) await pg.waitForTimeout(250);
  for (const [name, q] of Object.entries(SCENES)) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const dir = join(OUT, name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    await ev(`(() => { let s = 7; const again = n => (s = n); Math.random = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
      initAudio(); GS.meta.tutDone = true; ${q.boss ? `startPractice('${q.boss}')` : 'begin()'}; if (GS.RUN) GS.RUN.tut = null; GS.rsCap = GS.RS_MAX; ZK = ${ZOOM}; resize(); __god();
      window.__clear = () => { GS.queue.length = 0; GS.nightLive = false; GS.interT = 999; GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); };
      for (let i = 0; i < ${q.boss ? 500 : 90}; i++) { __clear(); update(1 / 60); tickWorld(1 / 60); }
      again(11); if (!${!!q.boss}) GS.enemies.length = 0; GS.firePools.length = 0;
      const ON = ${q.on || (q.boss ? 'GS.boss' : 'null')}; let x, y;
      if (ON) { x = ON.x; y = ON.y; }
      else { let best = -1; for (let t = 0; t < 30000; t++) { const X = 600 + Math.random() * (WW - 1200), Y = 500 + Math.random() * (WH - 1000); let ok = true;
          for (let u = -210; u <= 210 && ok; u += 20) for (let v = -130; v <= 130 && ok; v += 20) if (blockPt(X + u, Y + v)) ok = false;
          if (!ok && !${!!q.grass}) continue; let g = 0; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) g += grassCells[(Math.floor(Y / TILE) + v) * MW + Math.floor(X / TILE) + u].length; const k = ${q.grass ? 'g' : '1000 - g'}; if (k > best) { best = k; x = X; y = Y; } } }
      again(5); GS.P.x = x + 40; GS.P.y = y + ${q.far || (q.boss ? 90 : 150)}; GS.P.aimA = ${q.boss ? -1.9 : 1.2};
      window.__at = [x, y - 14]; ${q.start || ''}
      window.__sim = n => { for (let i = 0; i < n; i++) { __clear(); update(1 / 60); tickWorld(1 / 60); } if (${!!q.boss} && GS.boss) __at = [GS.boss.x, GS.boss.y - 14]; cam.x = __at[0] - viewW / 2; cam.y = __at[1] - viewH / 2; };
      __sim(${Math.round(60 * (q.warm || 0))}); return 1; })()`);
    const n = Math.round((SECS || q.secs) * FPS);
    for (let i = 0; i < n; i++) {
      const url = await ev(
        `(() => { __sim(${60 / FPS}); render(); return document.getElementById('gl').toDataURL('image/jpeg', 0.92); })()`
      );
      writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    if (SHEET)
      execFileSync('ffmpeg', [
        ...['-y', '-loglevel', 'error', '-i', join(dir, 'f%04d.jpg'), '-vf'],
        `select='not(mod(n,${Math.max(1, Math.ceil(n / 8))}))',scale=640:-1,tile=2x4`,
        ...['-fps_mode', 'vfr', '-frames:v', '1', join(OUT, name + '.jpg')],
      ]);
    console.log(name, n, 'frames');
  }
  if (errs.length) console.log('page errors:', errs.join(' | ').slice(0, 1500));
} finally {
  await b.close();
}

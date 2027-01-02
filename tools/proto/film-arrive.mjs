/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A test tool, not part of the game: films coming to a new place as the player sees it, screen and all: out of the last
// one, the black between, and the first seconds there. Everything goes by the game's own clock (the fades and the
// page's own timers too), so it plays at full speed however slowly this machine draws it.
//   node tools/proto/film-arrive.mjs OUTDIR --to quarry,hospital [--fps 30] [--secs 16] [--from 0] [--skip 3] [--crew 2]
//     [--deeds '{"insulin":"got"}'] [--run '{"haleOk":1}'] [--size 1280x720] [--scale 1] [--sheet 5] [--zoom 1]
// Each place's frames go to OUTDIR/<place>/fNNNN.jpg, with a film of them beside it; --sheet N puts them on one sheet.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { browser, openGame } from '../../tests/lib/harness.mjs';
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const OUT = process.argv[2],
  FPS = +arg('fps', 30),
  SECS = +arg('secs', 16),
  FROM = +arg('from', 0),
  SKIP = +arg('skip', -1), // (a key pressed, so many seconds in)
  SHEET = +arg('sheet', 0),
  SCALE = +arg('scale', 1),
  CSS = arg('css', ''),
  [W, H] = arg('size', '1280x720').split('x').map(Number);
const b = await browser();
b.seed = +arg('seed', 1);
try {
  const open = b.newPage.bind(b);
  b.newPage = o => open({ ...o, deviceScaleFactor: SCALE });
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  await pg.setViewportSize({ width: W, height: H });
  if (CSS) await pg.addStyleTag({ content: CSS });
  // the page's timers, and what the stylesheet moves, by the game's clock
  await ev(`(() => { const q = []; let id = 9e6, T = 0;
    window.setTimeout = (fn, ms = 0) => (q.push({ id: ++id, at: T + ms, fn }), id);
    window.clearTimeout = i => { const k = q.findIndex(o => o.id === i); if (k >= 0) q.splice(k, 1); };
    const at = new WeakMap();
    window.__tick = ms => { T += ms; for (let o; (o = q.filter(o => o.at <= T).sort((a, b) => a.at - b.at)[0]); ) { q.splice(q.indexOf(o), 1); o.fn(); }
      for (const a of document.getAnimations()) { a.pause(); const t = (at.get(a) ?? 0) + ms, e = a.effect.getComputedTiming().endTime; at.set(a, t); if (t >= e) a.finish(); else a.currentTime = t; } };
    return 1; })()`);
  for (const id of arg('to', 'quarry').split(',')) {
    const dir = join(OUT, id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const r =
      await ev(`(() => { initAudio(); GS.meta.tutDone = true; GS.meta.opened = 1; begin(false); GS.RUN.tut = null;
      const to = STOPS.findIndex(s => s.id === '${id}'), S = STOPS[to - 1];
      Object.assign(GS.RUN, { stop: to - 1, layout: S.id, district: S.map }, ${arg('run', '{}')}); GS.RUN.deeds = ${arg('deeds', '{}')};
      newRun(); placeArrival(); GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = S.to; GS.nightDone = true; GS.nightLive = false; GS.interT = 0; GS.radioQ.length = 0; GS.radioCur = null;
      for (let i = 0; i < ${+arg('crew', 2)}; i++) { const s = makeSurvivor(GS.P.x, GS.P.y); budSetup(s, rollBud()); GS.buddies.push(s); }
      GS.rsCap = GS.RS_MAX; resize();
      const t0 = __now(); leaveStop('foot', true); window.__t = 0; return GS.P.x; })()`);
    const n = Math.round(SECS * FPS),
      log = [];
    let f = 0;
    for (let i = 0; i < n; i++) {
      const s = await ev(`(() => { const t0 = __now(); __tick(${1000 / FPS}); const took = __now() - t0;
        if (${SKIP} >= 0 && __t < ${SKIP} && __t + ${1 / FPS} >= ${SKIP}) cineSkip();
        __t += ${1 / FPS};
        for (let k = 0; k < ${60 / FPS}; k++) { if (GS.state === 'travel') break; GS.P.inv = 9; zoomK(cineZoom(1 / 60)); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); }
        document.body.dataset.st = GS.state; if (GS.state === 'play') updateHud();
        ${i / FPS >= FROM ? 'render();' : ''}
        return [GS.state, GS.radioCur ? GS.radioCur.t.slice(0, 40) : '', +GS.interT.toFixed(1), Math.round(took)]; })()`);
      const key = s.slice(0, 2).join('|');
      if (!log.length || log[log.length - 1][1] !== key || s[3] > 200)
        log.push([(i / FPS).toFixed(2), key, s[2], s[3]]);
      if (i / FPS >= FROM) await pg.screenshot({ path: join(dir, `f${String(f++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 }); // prettier-ignore
    }
    console.log(id, r, log.map(q => q.join('  ')).join('\n  '));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, 'f%04d.jpg'), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', join(OUT, id + '.mp4')]); // prettier-ignore
    if (SHEET) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, 'f%04d.jpg'), '-vf', `scale=480:-1,tile=${SHEET}x${Math.ceil(f / SHEET)}`, '-frames:v', '1', join(OUT, id + '.jpg')]); // prettier-ignore
  }
  if (errs.length) console.log('page errors:', errs.join(' | ').slice(0, 1500));
} finally {
  await b.close();
}

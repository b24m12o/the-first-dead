/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A test tool, not part of the game: films Patient Zero at County Hospital's scanner (game/magnet.js, actors/drip.js),
// one scene at a time, through the test build's own renderer: close up (--zoom), or as you'd see it, screen and all (--hud).
//   node tools/proto/film-pz.mjs OUTDIR [--only haul,change] [--fps 12] [--zoom 2.5] [--hud] [--sheet 4] [--size 960x720]
// Each scene's frames go to OUTDIR/<scene>/fNNNN.jpg; --sheet N puts them on one sheet, N across (needs ffmpeg).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { browser, openGame } from '../../tests/lib/harness.mjs';
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const OUT = process.argv[2],
  FPS = +arg('--fps', 12),
  ZOOM = +arg('--zoom', 0),
  HUD = process.argv.includes('--hud'),
  SHEET = +arg('--sheet', 0),
  FROM = +arg('--from', 0), // (seconds into the scene to start keeping frames)
  SECS = +arg('--secs', 0),
  ONLY = arg('--only', null),
  [W, H] = arg('--size', '960x720').split('x').map(Number);
// secs; start: how it begins (e him, P you, M the scanner); step: done each sixtieth; cam: what the camera's on
const box = 'P.x = SCAN.box[0]; P.y = SCAN.box[1]; P.vx = P.vy = 0;',
  // (looking at him, and shooting while he's held: with --hud)
  aim = HUD
    ? 'mouse.seen = true; mouse.x = (e.x - cam.x) * ZOOM; mouse.y = (e.y - 14 - cam.y) * ZOOM; mouse.down = e.st === "held" || e.st === "nailed"; if (P.gun !== "rifle") { P.owned.push("rifle"); equip("rifle", true); } P.mag.rifle = 30;'
    : 'P.aimA = Math.atan2(e.y - P.y, e.x - P.x);',
  change =
    'e.ph = 1; e.hp = e.maxHp * 0.32; for (let i = 0; i < 400 && !(e.mut && GS.state === "play"); i++) __sim(1); ',
  quiet = 'e.scrT = e.swT = e.spT = e.k2T = e.tailT = e.pnT = 9; e.swingCd = GS.time + 9;',
  SCENES = {};
Object.assign(SCENES, {
  // the switch thrown with it close: dragged in by its stand, held, and off it again
  haul: {
    secs: 11,
    start: 'e.x = SCAN.x + 90; e.y = SCAN.y + 230; e.a = e.face = -2;',
    step: box + aim + 'if (M.st === "up") {' + quiet + '}',
  },
  north: {
    secs: 5,
    start: 'e.x = SCAN.x - 40; e.y = SCAN.y - 150; e.a = e.face = 2;',
    step: box + aim + 'if (M.st === "up") {' + quiet + '}',
  },
  // held, and shot down into its last third: it changes, and the stand goes across the car park
  change: {
    secs: 7,
    start: 'e.ph = 1; e.hp = e.maxHp * 0.345; e.x = SCAN.x + 60; e.y = SCAN.y + 120; M.work = 0.95;',
    step:
      box +
      aim +
      quiet +
      'if (e.st === "held" && e.drip.t > 1.2) hurtEnemy(e, e.maxHp * 0.02, false, 0.3, 1, 0, "bolt", e.x, e.y);',
  },
  // what you see of it, standing off: the switch's mark, the stand's, and the line between the two
  look: {
    secs: 6,
    start:
      change +
      'const d = e.stand.d; P.x = SCAN.x + 20; P.y = SCAN.y + 180; e.x = d.x + 190; e.y = d.y + 40; window.__pl = [P.x, P.y];',
    step:
      'P.x = __pl[0]; P.y = __pl[1]; P.vx = P.vy = 0;' +
      aim +
      quiet +
      'e.st = "move"; e.x = GS.P.x + 230; e.y = GS.P.y + 30;',
  },
  // and that stand through it
  spear: {
    secs: 12,
    start:
      change +
      'const d = e.stand.d; e.x = lerp(d.x, SCAN.x, 0.45); e.y = lerp(d.y, SCAN.y, 0.45); e.st = "move"; M.work = 0.9;',
    step: box + aim + 'if (M.st === "up") {' + quiet + '}',
  },
  // the magnet again, with it still in there; and its end
  again: {
    secs: 6,
    start:
      change +
      'const d = e.stand.d; e.x = lerp(d.x, SCAN.x, 0.45); e.y = lerp(d.y, SCAN.y, 0.45); e.st = "move"; M.work = 0.9; for (let i = 0; i < 900 && e.st !== "roar"; i++) __sim(1, () => {' +
      box +
      '}); M.st = "up"; M.rest = 0; M.work = 0.5; e.x = SCAN.x + 120; e.y = SCAN.y + 190;',
    step: box + aim + 'if (M.st === "up") {' + quiet + '}',
  },
  die: {
    secs: 9,
    start:
      change +
      'const d = e.stand.d; e.x = lerp(d.x, SCAN.x, 0.45); e.y = lerp(d.y, SCAN.y, 0.45); e.st = "move"; M.work = 0.9; for (let i = 0; i < 400 && e.st !== "nailed"; i++) __sim(1, () => {' +
      box +
      '}); __sim(60, () => {' +
      box +
      '}); e.hp = 1; window.__d = e; hurtEnemy(e, 50, false, 0.3, 1, 0, "bolt", e.x, e.y);',
    step: box,
  },
});
const b = await browser();
b.seed = +arg('--seed', 1); // (the same place every time)
try {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  await pg.setViewportSize({ width: W, height: H });
  if (!HUD)
    await pg.addStyleTag({
      content: 'body > *:not(#gl){visibility:hidden!important} #gl{visibility:visible!important}',
    });
  for (let i = 0; i < 80 && !(await ev('giant3DOn("pz")')); i++) await pg.waitForTimeout(250);
  await ev(`(() => { initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { pz: 1 }; begin(); GS.RUN.tut = null;
    Object.assign(GS.RUN, { journey: true, hm: false, layout: 'hospital', district: 'cemetery', stop: STOPS.findIndex(s => s.id === 'hospital') });
    newRun(); GS.state = 'play'; GS.rsCap = GS.RS_MAX; resize(); __god(); GS.wave = 14; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
    window.__follow = null;
    window.__sim = (n, f) => { for (let i = 0; i < n; i++) { const e = GS.boss, P = GS.P, M = GS.mag; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (f && e) f(e, P, M);
        P.hp = S.maxHp; for (const x of GS.enemies) if (x !== e && x.type !== 'queen') x.dead = true; GS.queue.length = 0;
        update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); if (GS.state === 'play') updateHud(); }
      const e = GS.boss || window.__d; if (e && ${ZOOM}) { if (ZK !== ${ZOOM}) { ZK = ${ZOOM}; resize(); } const o = __follow ? __follow(e) : e; cam.x = o.x - viewW / 2; cam.y = o.y - 14 - viewH / 2; } };
    for (let i = 0; i < 2500 && (!GS.boss || GS.state === 'cine'); i++) { if (GS.state === 'cine') cineSkip(); __sim(1); }
    return GS.state; })()`);
  for (const [name, q] of Object.entries(SCENES)) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const dir = join(OUT, name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    await ev(
      `(() => { const e = GS.boss, P = GS.P, M = GS.mag; e.st = 'move'; e.stunT = e.recT = e.busyT = 0; M.st = 'up'; M.rest = 0; M.work = 0; M.k = 0; ${box} e.emerge = 1; e.p3 = null; ${q.start || ''} return 1; })()`
    );
    const n = Math.round((SECS || q.secs) * FPS);
    if (FROM) await ev(`__sim(${Math.round(FROM * 60)}, (e, P, M) => { ${q.step || ''} }); 1`);
    for (let i = 0; i < n; i++) {
      const f = join(dir, `f${String(i).padStart(4, '0')}.jpg`),
        url = await ev(
          `(() => { __sim(${60 / FPS}, (e, P, M) => { ${q.step || ''} }); render(); document.body.dataset.st = GS.state; return ${HUD ? '0' : "document.getElementById('gl').toDataURL('image/jpeg', 0.9)"}; })()`
        );
      if (HUD) await pg.screenshot({ path: f, type: 'jpeg', quality: 88 });
      else writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    }
    if (SHEET)
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, 'f%04d.jpg'), '-vf', `scale=480:-1,tile=${SHEET}x${Math.ceil(n / SHEET)}`, '-frames:v', '1', join(OUT, name + '.jpg')]); // prettier-ignore
  }
  if (errs.length) console.log('page errors:', errs.join(' | ').slice(0, 1500));
} finally {
  await b.close();
}

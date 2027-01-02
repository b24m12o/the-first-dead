/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A test tool, not part of the game: films what a boss does once you've got the better of it (actors/fightback.js), one
// scene at a time, in its own place, through the test build's own renderer, close up (--zoom).
//   node tools/proto/film-fight.mjs chief|grave|pz|roadkill OUTDIR [--only kindle] [--fps 12] [--zoom 2.5] [--sheet 5] [--from s] [--secs s]
//     [--start JS] [--step JS] (a scene of your own, "own": e him, P you)
// Each scene's frames go to OUTDIR/<scene>/fNNNN.jpg, and what it was doing in each to OUTDIR/<scene>.txt; --sheet N puts
// them on one sheet, N across (needs ffmpeg).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { browser, openGame } from '../../tests/lib/harness.mjs';
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const [BT, OUT] = process.argv.slice(2),
  FPS = +arg('--fps', 12),
  ZOOM = +arg('--zoom', 2.5),
  SHEET = +arg('--sheet', 0),
  FROM = +arg('--from', 0),
  SECS = +arg('--secs', 0),
  ONLY = arg('--only', null),
  [W, H] = arg('--size', '800x600').split('x').map(Number);
const at = (dx, dy) => `P.x = e.x + ${dx}; P.y = e.y + ${dy}; P.vx = P.vy = 0;`,
  ROLL = 'P.vx = P.vy = 0;',
  // (down in the nearest grave, and its headstone on him)
  BURIED =
    "const p = GS.pits.find(p => !p.filled); window.__g = p; P.x = p.x; P.y = p.y + 150; e.x = p.x; e.y = p.y - 20; e.blindT = 9; for (let i = 0; i < 200 && e.st !== 'pit'; i++) { NOISE.x = p.x; NOISE.y = p.y + 150; NOISE.t = GS.time; __sim(1); } __sim(30); const g = stoneAt(headOf(p)); stoneShove(g.x - 20, g.y, 0); for (let i = 0; i < 90 && e.st !== 'buried'; i++) __sim(1);",
  // (the switch thrown with him close by, and him up against it)
  HELD =
    'if (!e.mut) { e.x = SCAN.x + 30; e.y = SCAN.y + 170; } GS.mag.rest = 0; GS.mag.st = "up"; GS.mag.work = 1; for (let i = 0; i < 400 && e.st !== "held" && e.st !== "nailed"; i++) { P.x = SCAN.box[0]; P.y = SCAN.box[1]; P.vx = P.vy = 0; if (GS.mag.st === "up") GS.mag.work = 1; __sim(1); }',
  // (in the nearest car with room round it)
  INCAR =
    'const k = cars.filter(c => baitCar(c)).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).find(c => [0, 1, 2, 3, 4, 5, 6, 7].every(i => !solidPt(c.x + Math.cos(i * 0.785) * 110, c.y + Math.sin(i * 0.785) * 110))) || cars[0]; e.x = k.x - 66; e.y = k.y; e.a = e.face = 0; e._ax = null; window.__c = [k.x, k.y]; stickIn(e, k, 9, false);',
  SCENES = {
    chief: {
      // the hose has him out: he comes at you with the axe
      out: { secs: 6, start: at(0, 130) + 'putOut(e, OUT.stagger); window.__p = [P.x, P.y];', step: 'P.x = __p[0]; P.y = __p[1];' }, // prettier-ignore
      // to a fire, and alight at it
      kindle: {
        secs: 6,
        start:
          at(-230, 40) + 'putOut(e, 0.1); firePool(e.x + 90, e.y + 30, 42, 30); e.fury.i = 2; window.__p = [P.x, P.y];',
        step: 'P.x = __p[0]; P.y = __p[1]; e.fury && (e.fury.rush = 0);',
      },
      // shot off his way to it
      turned: {
        secs: 4,
        start:
          at(-130, 40) +
          'putOut(e, 0.1); firePool(e.x + 120, e.y + 30, 42, 30); e.fury.i = 2; window.__p = [P.x, P.y];',
        step: 'P.x = __p[0]; P.y = __p[1]; if (e.fury && e.fury.to && e.fury.t > 1.3) hurtEnemy(e, e.maxHp * 0.01, false, 1, 0, 0, "bolt", e.x, e.y);',
      },
    },
    pz: {
      // held by the magnet: what flies past him he throws at you
      held: { secs: 9, start: HELD, step: 'P.x = SCAN.x + 60; P.y = SCAN.y + 230;' + ROLL },
      swat: { secs: 3, start: HELD, step: 'P.x = e.x + 40; P.y = e.y + 30;' + ROLL },
      // and changed, nailed to it by his stand
      nailed: {
        secs: 9,
        start:
          'e.ph = 1; e.hp = e.maxHp * 0.32; for (let i = 0; i < 400 && !(e.mut && GS.state === "play"); i++) __sim(1); { const d = e.stand.d; e.x = lerp(d.x, SCAN.x, 0.45); e.y = lerp(d.y, SCAN.y, 0.45); e.st = "move"; }' +
          HELD,
        step: 'P.x = SCAN.x + 60; P.y = SCAN.y + 230;' + ROLL,
      },
    },
    roadkill: {
      // its antlers in a car: near it, off from it, and the last of it, when it lets go of the car
      swing: { secs: 6, start: INCAR, step: 'P.x = __c[0] - 120; P.y = __c[1] + 60;' + ROLL },
      run: { secs: 6, start: INCAR, step: 'P.x = __c[0] - 40; P.y = __c[1] + 190;' + ROLL },
      fling: { secs: 4, start: INCAR + 'e.stT = 0;', step: 'P.x = __c[0] - 120; P.y = __c[1] + 110;' + ROLL },
    },
    grave: {
      // under his headstone, and you at each side of him, and off where he can only fling earth
      near: { secs: 7, start: BURIED, step: 'P.x = __g.x + 46; P.y = __g.y + 30;' + ROLL },
      mid: { secs: 7, start: BURIED, step: 'const a = 0.9 + 0.9 * Math.sin(e.buT * 0.8); P.x = __g.x + Math.cos(a) * 68; P.y = __g.y + Math.sin(a) * 68;' + ROLL }, // prettier-ignore
      west: { secs: 4, start: BURIED, step: 'P.x = __g.x - 50; P.y = __g.y + 20;' + ROLL },
      far: { secs: 9, start: BURIED, step: 'P.x = __g.x - 120; P.y = __g.y + 70;' + ROLL },
    },
  };
const list = { ...(SCENES[BT] || {}), ...(process.argv.includes('--step') ? { own: { secs: 5, start: arg('--start', ''), step: arg('--step', '') } } : {}) }; // prettier-ignore
const b = await browser();
b.seed = +arg('--seed', 1); // (the same place every time)
try {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  await pg.setViewportSize({ width: W, height: H });
  await pg.addStyleTag({ content: 'body > *:not(#gl){visibility:hidden!important} #gl{visibility:visible!important}' });
  for (const [name, q] of Object.entries(list)) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const dir = join(OUT, name),
      log = [];
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    await ev(`(() => { initAudio(); GS.meta.tutDone = true; startPractice('${BT}'); GS.rsCap = GS.RS_MAX; resize(); __god();
      window.__sim = (n, f) => { for (let i = 0; i < n; i++) { const e = GS.boss || window.__d, P = GS.P; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (f && e) f(e, P);
          P.hp = S.maxHp; for (const x of GS.enemies) if (x !== e && x.type !== 'queen') x.dead = true; GS.queue.length = 0;
          update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); }
        const e = GS.boss || window.__d; if (e) { if (ZK !== ${ZOOM}) { ZK = ${ZOOM}; resize(); } cam.x = e.x - viewW / 2; cam.y = e.y - 14 - viewH / 2; } };
      for (let i = 0; i < 2500 && (!GS.boss || GS.state === 'cine'); i++) { if (GS.state === 'cine') cineSkip(); __sim(1); }
      __sim(30); return GS.state; })()`);
    await ev(
      `(() => { const e = GS.boss, P = GS.P; window.__d = e; e.st = 'move'; e.stunT = e.recT = e.busyT = 0; e.emerge = 1; ${q.start || ''} return 1; })()`
    );
    const n = Math.round((SECS || q.secs) * FPS);
    if (FROM) await ev(`__sim(${Math.round(FROM * 60)}, (e, P) => { ${q.step || ''} }); 1`);
    for (let i = 0; i < n; i++) {
      const [url, what] = await ev(
        `(() => { __sim(${60 / FPS}, (e, P) => { ${q.step || ''} }); render(); const e = GS.boss || __d; return [document.getElementById('gl').toDataURL('image/jpeg', 0.9), [e.st, e.st === 'act' ? e.act : '', e.stunT > 0 ? 'reel' : '', e.clawT > 0 ? 'swing' : '', e.recT > 0 ? 'rec' : '', e.hp / e.maxHp].join(' ')]; })()`
      );
      log.push(i + ' ' + what);
      writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    writeFileSync(join(OUT, name + '.txt'), log.join('\n'));
    if (SHEET)
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, 'f%04d.jpg'), '-vf', `scale=480:-1,tile=${SHEET}x${Math.ceil(n / SHEET)}`, '-frames:v', '1', join(OUT, name + '.jpg')]); // prettier-ignore
  }
  if (errs.length) console.log('page errors:', errs.join(' | ').slice(0, 1500));
} finally {
  await b.close();
}

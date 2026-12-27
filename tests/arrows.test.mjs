/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The arrows round the edge of the screen: however many there are and whatever else is up, none lies on a panel, on
// another arrow or on a name, every name that matters can be read, and each still points where its thing is.
import { openGame, check } from './lib/harness.mjs';

export const name = 'the arrows at the edge of the screen each have a place of their own';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; GS.es = []; GS.obj = null; updateHud();
    // seven things to go to, and eight of the dead, somewhere round the screen: r says where
    const NAMES = ['HORDE', 'FUEL TANKER', 'HEAVY GUN', 'STAND HERE · RAISE THE BRIDGE', 'GENERATOR', 'RESCUE', 'HORDE'];
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const WAYS = { 'nothing else up': () => {},
      'the radio': () => { GS.radioQ = [{ t: 'There is a fuel truck near you, nine. Let the dead crowd around it, then shoot it. Get far back before it goes up.', who: 'Reyes', pri: 3, at: GS.time, ph: 'night' }]; GS.radioT = -1; radioTick(0.1); },
      'news': () => ticker('Listener', 'It can’t see, but it runs at any noise: shots, running feet, a noise maker'),
      'big words': () => { $('streak').innerHTML = 'Defend the generator<small>If it stops, the lights go out</small>'; $('streak').classList.add('show'); GS.streakT = 2; GS.streakCur = ['x']; HUDR.t = -1e9; hudDomRects(); seatBig($('streak'), 0.19, 14); },
      'a long chain': () => { GS.combo = 123; GS.comboT = 2; } };
    window.__arrows = (crowd) => {
      const bad = [], out = { sets: 0, arrows: 0, names: 0, lost: 0, far: 0 };
      for (const [way, f] of Object.entries(WAYS)) {
        for (const i of ['radio', 'ticker', 'hint', 'streak', 'banner']) $(i).classList.remove('show', 'tut');
        GS.combo = 0; f(); updateHud();
        for (let n = 0; n < 40; n++) {
          HUDF.t = 0; HUDR.t = -1e9;
          const mid = r() * TAU, w = crowd ? 1.2 : TAU; // (or all of them off to one side)
          NAMES.forEach((lab, i) => pushInd({ a: mid + (r() - 0.5) * w, kind: 'marker', grp: 'mk:' + lab + (i === 6 ? '2' : ''), col: '#fff', dist: 80, lab: true, name: lab }));
          for (let i = 0; i < 8; i++) pushInd({ a: mid + (r() - 0.5) * w, kind: 'enemy', grp: 'enemy', id: i, col: '#f80', dist: 60, lab: false });
          const want = IND.map(o => o);
          drawInd();
          out.sets++;
          const P = hudRects().map(q => [q.id, q.l, q.t, q.r, q.b]);
          for (const i of ['streak', 'banner', 'chain']) { const e = $(i); if (e.classList.contains('show') || e.classList.contains('on')) { const q = e.getBoundingClientRect(); P.push([i, q.left, q.top, q.right, q.bottom]); } }
          const A = IND_AT.map(o => ['an arrow', o.x - 11, o.y - 11, o.x + 11, o.y + 11]), L = IND_AT.filter(o => o.box).map(o => [o.txt, ...o.box]);
          const all = [...P, ...A, ...L];
          all.forEach((a, i) => { if (i < P.length) return;
            if (a[1] < 0 || a[2] < 0 || a[3] > innerWidth || a[4] > innerHeight) bad.push(way + ': ' + a[0] + ' off the screen');
            for (const c of all.slice(0, i)) if (Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 0 && Math.min(a[4], c[4]) - Math.max(a[2], c[2]) > 0) bad.push(way + ': ' + a[0] + ' on ' + c[0]); });
          out.arrows += A.length; out.names += L.length; out.lost += IND_AT.filter(o => o.lost).length + want.length - IND_AT.length;
          for (const o of IND_AT) { const d = Math.atan2(o.y - innerHeight / 2, o.x - innerWidth / 2) - o.a; out.far = Math.max(out.far, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); }
        }
      }
      return { ...out, far: Math.round(out.far * 57.3), bad: bad.slice(0, 6), nbad: bad.length };
    };
    return 1; })()`);
  const lines = [];
  for (const [w, h] of [
    [1280, 720],
    [1024, 640],
    [1920, 1080],
  ]) {
    await pg.setViewportSize({ width: w, height: h });
    await ev('resize(); 1');
    for (const crowd of [false, true]) {
      const o = await ev(`__arrows(${crowd})`),
        at = `${w}×${h}${crowd ? ', all to one side' : ''}`;
      check(!o.nbad, `${at}: ${o.nbad} on top of something: ${o.bad.join(' | ')}`);
      check(
        o.lost <= o.arrows * (crowd ? 0.06 : 0.02),
        `${at}: ${o.lost} of ${o.arrows} arrows without their name or a place`
      );
      check(o.far <= 40, `${at}: an arrow ${o.far}° round from where its thing is`);
      lines.push(`${at}: ${o.arrows} arrows, ${o.names} names, ${o.lost} lost, up to ${o.far}° off`);
    }
  }
  await pg.close();
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return lines.join('; ');
}

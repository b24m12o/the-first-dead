/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Nothing written on the screen covers anything else written on it: the radio, the news, the controls, the training's
// line, the big words, the boss's bar and the panels in the corners, whichever comes on first, in four window sizes and
// every text size. And a gun's name fits its panel.
import { openGame, check } from './lib/harness.mjs';

export const name = 'lines: no words on top of other words, in any window or text size, and every gun name fits';
const SETUP = `(() => {
  initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; document.body.dataset.st = 'play';
  GS.wave = 9; GS.nightLive = true; GS.nightDone = false;
  while (GS.buddies.length < 3) UP.find(u => u.id === 'buddy').apply();
  const SHOWN = ['radio', 'ticker', 'hint', 'streak', 'banner'],
    ALL = ['gauge', 'wavePlate', 'scorePlate', 'gunPlate', 'muteChip', 'lv', 'bossBox', ...SHOWN],
    still = document.createElement('style');
  still.textContent = '* { transition: none !important; animation: none !important; }';
  document.head.append(still);
  const boxes = () => {
    const o = [];
    for (const id of ALL) {
      const e = $(id);
      if (!e || e.hidden || (SHOWN.includes(id) && !e.classList.contains('show')) || +getComputedStyle(e).opacity < 0.05) continue;
      const g = document.createRange(); g.selectNodeContents(e);
      const r = (id === 'streak' || id === 'banner' ? g : e).getBoundingClientRect(); // (those two are as wide as the window)
      if (r.width > 2) o.push([id, r.left, r.top, r.right, r.bottom]);
    }
    HUDF.t = 0; const q = hudRects().find(x => x.id === 'radar'); o.push(['radar', q.l, q.t, q.r, q.b]);
    return o;
  };
  const clashes = () => {
    const o = boxes(), bad = [];
    o.forEach((a, i) => {
      if (a[1] < -1 || a[2] < -1 || a[3] > innerWidth + 1 || a[4] > innerHeight + 1) bad.push(a[0] + ' off the screen');
      for (const c of o.slice(0, i)) {
        const w = Math.min(a[3], c[3]) - Math.max(a[1], c[1]), h = Math.min(a[4], c[4]) - Math.max(a[2], c[2]);
        if (w > 1 && h > 1) bad.push(a[0] + ' on ' + c[0] + ' ' + Math.round(w) + 'x' + Math.round(h));
      }
    });
    return bad;
  };
  const wipe = () => {
    for (const i of SHOWN) $(i).classList.remove('show', 'tut');
    GS.streakT = 0; GS.streakCur = null; GS.bannerT = -1; GS.streakQ = []; GS.radioQ = []; GS.radioT = -1; $('bossBox').hidden = true;
  };
  const said =
      'Charges are on the quarry wall, nine. Red boxes with a light on them. Shoot one when they are under it and the wall comes down on them. Keep clear of the rocks yourself.',
    radioOn = () => { GS.radioQ = [{ t: said, who: 'Reyes', pri: 3, at: GS.time, ph: 'night' }]; GS.radioT = -1; radioTick(0.1); },
    news = () => ticker('Climber', 'Walls and houses don’t stop it · it comes straight over them'),
    keys = () => { updateHint(); $('hint').classList.add('show'); seat('hint'); },
    train = () => { $('hint').innerHTML = '<b>Training 3/8</b>Press R to reload before the magazine is empty · Enter skips'; $('hint').classList.add('show', 'tut'); seat('hint'); },
    big = () => { $('streak').innerHTML = 'Defend the generator<small>If it stops, the lights go out and the fence is off till dawn</small>'; $('streak').classList.add('show'); GS.streakT = 2; GS.streakCur = ['x']; },
    night = () => banner('Night 15 · The last night', 'You kept the road open for the convoy · they took nothing from you', false, 9),
    boss = () => { $('bossBox').hidden = false; $('bossBox').firstElementChild.textContent = 'The Gravekeeper'; $('bossHint').textContent = 'Shoot the lantern when he lifts it: he can not see without it'; HUDR.t = -1; };
  const WAYS = { news: [news], keys: [keys], 'radio, news': [radioOn, news], 'news, radio': [news, radioOn], 'radio, keys': [radioOn, keys],
    'radio, keys, news': [radioOn, keys, news], 'training, radio': [train, radioOn], 'radio, training': [radioOn, train], 'training, news, radio': [train, news, radioOn],
    'big words': [big], 'the night comes on': [night], 'boss, night': [boss, night], 'boss, big words': [boss, big], 'boss, news, radio': [boss, news, radioOn] };
  window.__lines = () => {
    const out = {};
    for (const [k, w] of Object.entries(WAYS)) {
      wipe(); updateHud();
      for (const f of w) f();
      updateHud();
      const c = clashes();
      if (c.length) out[k] = c;
    }
    wipe();
    return out;
  };
  // the window made smaller with two of them up: the later one moves
  window.__up = () => { wipe(); news(); radioOn(); };
  window.__after = async () => { await new Promise(r => setTimeout(r, 300)); updateHud(); return clashes(); };
  window.__names = () => {
    const bad = [], el = $('gunName');
    for (const g of Object.keys(GUNS)) {
      if (!GS.P.owned.includes(g)) GS.P.owned = [g];
      GS.P.gun = g; GS.P.mag[g] = magSize(g); if (GUNS[g].ammo) GS.P.ammo[GUNS[g].ammo] = g === 'launcher' ? 60 : 500;
      for (const shot of [-9, 0]) { GS.P.vx = GS.P.vy = 0; GS.P.reload = 0; GS.P.lastShotT = GS.time + shot; updateHud(); if (el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent + ' ' + $('gunAmmo').textContent); }
    }
    return bad;
  };
})()`;
const SIZES = [
  [1024, 640],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
];
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await ev(SETUP);
  const bad = [];
  for (const [width, height] of SIZES) {
    await pg.setViewportSize({ width, height });
    for (const ts of [1, 1.25, 1.5, 1.75]) {
      await ev(`(() => { GS.meta.hud.ts = ${ts}; resize(); })()`);
      const o = await ev('__lines()');
      for (const [k, v] of Object.entries(o)) bad.push(`${width}x${height} at ${ts * 100}%, ${k}: ${v.join(', ')}`);
    }
  }
  await ev(`(() => { GS.meta.hud.ts = 1; resize(); __up(); })()`);
  await pg.setViewportSize({ width: 1280, height: 720 });
  const less = await ev(`(() => { resize(); return __after(); })()`);
  const names = await ev('__names()');
  await pg.close();
  check(!bad.length, 'words on top of words:\n  ' + bad.join('\n  '));
  check(!less.length, `after the window got smaller: ${less.join(', ')}`);
  check(!names.length, `gun names cut off: ${names.join(', ')}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `14 ways they come on, 4 windows, 4 text sizes: none covers another; every gun name fits`;
}

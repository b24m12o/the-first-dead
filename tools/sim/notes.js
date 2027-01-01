/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What is written down while the test bot plays (playtest.mjs; run in the page before the run begins): every try at every
// night, each death and what led to it, each spell with nothing on the screen, each place the bot walked on the spot.
(() => {
  const L = (window.__notes = {
      tries: [],
      deaths: [],
      quiet: [],
      snags: [],
      stalls: [],
      dawns: [],
      lost: [],
      boss: [],
    }),
    R = v => Math.round(v),
    r1 = v => Math.round(v * 10) / 10;
  const place = () => (GS.RUN && GS.RUN.layout) || '?';
  const live = e => !e.dead && !e.dormant && e.type !== 'flower';
  const d = e => Math.hypot(e.x - GS.P.x, e.y - GS.P.y);
  const screen = (e, m = 0) => e.x > cam.x - m && e.x < cam.x + viewW + m && e.y > cam.y - m && e.y < cam.y + viewH + m;
  let n = null, // the try being played
    dawn = null,
    quiet = null,
    snag = null,
    carry = 0, // this night has been lost too often: unkillable till it's over
    top = 0,
    hp = []; // [time, health] of the last few seconds
  const tries = {};
  const fightOf = e => (typeof bossOf === 'function' ? bossOf(e) : e.btype);

  const open = () => {
    const w = GS.wave;
    tries[w] = (tries[w] || 0) + 1;
    n = {
      w,
      place: place(),
      no: tries[w],
      t0: GS.time,
      sig: GS.RUN.chase ? 'ride' : GS.RUN.sig || (GS.RUN.low ? 'low' : ''),
      ev: GS.ev || '',
      obj: GS.obj && !GS.RUN.chase ? GS.obj.job || GS.obj.type : '', // (the ride keeps the night before's)
      boss: GS.boss ? GS.boss.btype || '' : '',
      team: GS.buddies.length,
      lvl: GS.level,
      hp0: r1(GS.P.hp / S.maxHp),
      maxHp: S.maxHp,
      guns: GS.P.owned.join(' '),
      ammo0: r1(fill()),
      dmg: 0,
      by: {},
      hits: 0,
      job: 0, // seconds within ten metres of what the job is about, and when it was lost
      hose: 0, // seconds with the fire hose in hand
      min: 1,
      k0: GS.kills,
      shots: 0,
      on: 0,
      dry: 0,
      near: 0, // seconds with one of them within arm's reach and a half
      peak: 0,
      few: 0, // seconds from when the last two are all there is, to the end
      calm: 0, // seconds with none on the screen
      carried: carry === w,
    };
    quiet = null;
    hp = [];
  };
  const fill = () => {
    const ts = ammoTypes();
    return ts.length ? ts.reduce((q, t) => q + ammoFill(t), 0) / ts.length : 1;
  };
  const shut = (end, more = {}) => {
    if (!n) return;
    endQuiet();
    const t = { ...n, ...more, end, t: r1(GS.time - n.t0), kills: GS.kills - n.k0, ammo1: r1(fill()) };
    delete t.t0;
    delete t.k0;
    for (const k of ['dmg', 'dry', 'near', 'few', 'calm', 'min', 'hose', 'job']) t[k] = r1(t[k]);
    for (const k in t.by) t.by[k] = R(t.by[k]);
    if (GS.obj) t.objOk = !!(GS.obj.done && !GS.obj.failed);
    L.tries.push(t);
    console.log(`night ${t.w} ${t.end} try ${t.no} ${t.t}s`);
    n = null;
  };
  const endQuiet = () => {
    if (quiet && GS.time - quiet.t0 >= 5) {
      const { t0, ...q } = quiet;
      L.quiet.push({ ...q, s: r1(GS.time - t0), at: r1(t0 - (n ? n.t0 : 0)) });
    }
    quiet = null;
  };

  const sw = startWave;
  startWave = function () {
    const r = sw.apply(this, arguments);
    if (dawn) {
      L.dawns.push({ ...dawn, s: r1(GS.time - dawn.t0), t0: undefined });
      dawn = null;
    }
    if (carry && carry !== GS.wave) carry = 0;
    open();
    return r;
  };
  const nc = nightCleared;
  nightCleared = function () {
    const had = GS.nightDone,
      r = nc.apply(this, arguments);
    if (!had && GS.nightDone) {
      shut('cleared');
      dawn = { w: GS.wave, place: place(), t0: GS.time, line: {}, calm: {}, mo: GS.RUN.moveOut || '' };
    }
    return r;
  };

  // what hurt you: which bit of the game dealt it (the first function past this and hurtPlayer)
  const how = () => {
    const ls = (new Error().stack || '').split('\n'),
      f = i => (/at (?:Object\.)?([\w$.]+)/.exec(ls[i] || '') || [])[1] || '?';
    return f(3) === 'explode' || f(3) === 'updateFire' || f(3) === 'fn' ? `${f(3)}<${f(4)}` : f(3);
  };
  let last = [],
    dealt = null; // (the one being dealt: the last of them is, when you die of it)
  const hit = hurtPlayer;
  hurtPlayer = function () {
    if (carry === GS.wave && carry) return false;
    const h = GS.P.hp,
      src = how(),
      wave = GS.wave;
    dealt = [src, R(arguments[0]), R(h), Math.hypot(GS.P.x - arguments[1], GS.P.y - arguments[2]) | 0];
    const r = hit.apply(this, arguments),
      q = h - GS.P.hp;
    if (q > 0 && GS.wave === wave) {
      const by = String(GS.P.lastBy || '?'),
        boss = GS.boss && !GS.boss.dead && by === fightOf(GS.boss) ? ` (${GS.boss.st})` : '';
      last.push([r1(GS.time), by + boss, src, R(q)]);
      if (last.length > 8) last.shift();
      if (n) {
        n.dmg += q / S.maxHp;
        n.hits++;
        n.by[by + boss] = (n.by[by + boss] || 0) + (100 * q) / S.maxHp;
      }
    }
    return r;
  };
  const ago = s => {
    const q = hp.find(v => v[0] >= GS.time - s);
    return q ? q[1] : 1;
  };
  const go = gameOver;
  gameOver = function () {
    const P = GS.P,
      w = GS.wave,
      L2 = last.filter(h => h[0] > GS.time - 6),
      // the ways out: of sixteen, how many you could have gone 40 units along without a wall or one of them in it
      way = Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI) / 8,
          c = Math.cos(a),
          s = Math.sin(a);
        if ([14, 27, 40].some(k => solidPt(P.x + c * k, P.y + s * k))) return 'w';
        return GS.enemies.some(e => live(e) && Math.hypot(e.x - P.x - c * 28, e.y - P.y - s * 28) < e.r + 12)
          ? 'z'
          : '.';
      }).join('');
    L.deaths.push({
      w,
      no: tries[w] || 1,
      place: place(),
      t: n ? r1(GS.time - n.t0) : -1,
      when: GS.nightDone ? (P.ride ? 'ride' : 'dawn') : GS.evac ? 'evac' : 'night',
      goal: GS.nightDone ? ((wayOut() || {}).label ?? '') : '',
      by: String(P.lastBy || '?'),
      last: L2,
      fatal: dealt,
      hp1: r1(ago(1.5)),
      hp4: r1(ago(4)),
      near: GS.enemies.filter(e => live(e) && d(e) < 45).length,
      about: GS.enemies.filter(e => live(e) && screen(e)).length,
      big: GS.enemies.filter(e => live(e) && e.big && screen(e)).map(e => e.btype || e.type),
      way,
      held: !!P.held,
      reload: P.reload > 0,
      gun: P.gun,
      ammo: r1(fill()),
      boss: GS.boss && !GS.boss.dead ? { k: GS.boss.btype, st: GS.boss.st, hp: r1(GS.boss.hp / GS.boss.maxHp), t: n ? r1(GS.time - n.t0) : 0 } : null, // prettier-ignore
      obj: n ? n.obj || n.sig : '',
      at: [R(P.x), R(P.y)],
    });
    if (!GS.nightDone) shut('died');
    return go.apply(this, arguments);
  };
  // dead: the button on the end screen, as a player would (the night again, from its dawn). Lost more than `most` times,
  // the night is seen through without dying, so the ones after it are played too
  window.__retry = () => {
    const w = L.deaths[L.deaths.length - 1].w;
    if (L.deaths.filter(d => d.w === w).length > 3 * window.__most) return false; // (dying over and over where nothing counts it)
    if (tries[w] >= window.__most) carry = w;
    GS.nightLive = false;
    n = null;
    dawn = null;
    last = [];
    $('againBtn').click();
    window.__fresh = 1;
    return GS.state === 'play';
  };
  // the ways off a spot: sixteen of them walked for real, a second each, and how far each gets you; what stands round it
  const ways = () => {
    const P = GS.P,
      at = [P.x, P.y],
      hp0 = P.hp;
    const far = Array.from({ length: 16 }, (_, k) => {
      [P.x, P.y] = at;
      P.vx = P.vy = 0;
      let m = 0;
      for (let i = 0; i < 60; i++) {
        Object.assign(window.__pad, { lx: Math.cos((k * Math.PI) / 8), ly: Math.sin((k * Math.PI) / 8), fire: false });
        window.__kmApply();
        P.hp = S.maxHp;
        update(1 / 60);
        m = Math.max(m, Math.hypot(P.x - at[0], P.y - at[1]));
      }
      return R(m);
    });
    [P.x, P.y] = at;
    P.hp = hp0;
    const by = q => Math.hypot(q.x - at[0], q.y - at[1]) < 90;
    return {
      far,
      cars: cars.filter(by).map(c => [R(c.x - at[0]), R(c.y - at[1]), r1(c.a || 0), c.dead ? 'wreck' : '']),
      things: (GS.decor || [])
        .filter(by)
        .map(q => `${q.kind} ${R(q.x - at[0])},${R(q.y - at[1])}${q.down ? ' down' : ''}`),
    };
  };
  // the same, quickly and without the night going on: how many of the sixteen get you away past what stands still
  const open16 = () => {
    let k = 0;
    for (let i = 0; i < 16; i++) {
      const o = { x: GS.P.x, y: GS.P.y, r: GS.P.r, cr: GS.P.cr };
      for (let j = 0; j < 40; j++) {
        o.x += Math.cos((i * Math.PI) / 8) * 2;
        o.y += Math.sin((i * Math.PI) / 8) * 2;
        collide(o);
      }
      if (Math.hypot(o.x - GS.P.x, o.y - GS.P.y) > 45) k++;
    }
    return k;
  };
  // the bot getting nowhere for minutes: written down, and the night picked up from its dawn, twice at most
  let helped = 0;
  window.__stalled = N => {
    L.stalls.push({ w: GS.wave, place: place(), dawn: !!GS.nightDone, at: [R(GS.P.x), R(GS.P.y)], left: N.stuck.en.slice(0, 6).map(e => `${e.t} ${e.st} ${e.x},${e.y} d${e.d}${e.los ? ' sees' : ''}`), ways: ways(), why: JSON.stringify(N.stuck).slice(0, 4000) }); // prettier-ignore
    if (++helped > 3) return false;
    shut('stalled');
    if (!savedRun()) return false;
    $('hud').hidden = true;
    GS.state = 'menu';
    menuInit();
    continueRun();
    dawn = null;
    window.__fresh = 1;
    return GS.state === 'play';
  };
  // those with you who bled out
  const bud = new Map();
  let trig = 0;
  // the page's own timers go by the game played, not the real clock: the run is one long step to the page, and none of them
  // would ever come (the controls' line stayed up for good, the radio waits for it, and the morning waits for the radio)
  const timers = new Map();
  let clock = 0,
    tid = 1e6;
  const st = window.setTimeout.bind(window);
  window.__rest = () => new Promise(ok => st(ok, 0));
  window.setTimeout = (f, ms = 0, ...a) => (timers.set(++tid, { at: clock + ms / 1000, f: () => f(...a) }), tid);
  window.__clock = () => clock;
  const ct = window.clearTimeout.bind(window);
  window.clearTimeout = id => timers.delete(id) || ct(id);
  const ring = dt => {
    clock += dt;
    for (const [id, q] of timers)
      if (q.at <= clock) {
        timers.delete(id);
        q.f();
      }
  };
  const tw = tickWorld;
  tickWorld = function (dt) {
    const r = tw.apply(this, arguments),
      P = GS.P;
    ring(dt);
    if (GS.time <= top)
      window.__later?.(dt * 1000); // (the tests' clock goes by GS.time, which a retry puts back)
    else top = GS.time;
    if (!P || GS.state !== 'play') return r;
    // (the night fought on the truck has no start and no end of the usual kind: game/chase.js)
    if (!n && GS.nightLive && !GS.nightDone && GS.wave > 0) {
      if (dawn) L.dawns.push({ ...dawn, s: r1(GS.time - dawn.t0), t0: undefined });
      dawn = null;
      if (carry && carry !== GS.wave) carry = 0;
      open();
    } else if (n && GS.nightDone) shut('cleared');
    for (const b of GS.buddies) if (!bud.has(b)) bud.set(b, b.nm);
    for (const [b, nm] of bud)
      if (!GS.buddies.includes(b)) {
        bud.delete(b);
        if ((GS.RUN.lost || []).some(x => (x.nm || x) === nm) && GS.RUN.lostW === GS.wave) L.lost.push({ w: GS.wave, place: place(), nm }); // prettier-ignore
      }
    hp.push([GS.time, P.hp / S.maxHp]);
    while (hp.length && hp[0][0] < GS.time - 6) hp.shift();
    const any = GS.enemies.some(e => live(e) && screen(e, 8));
    if (n) {
      let all = 0,
        nd = 1e9;
      for (const e of GS.enemies)
        if (live(e)) {
          all++;
          nd = Math.min(nd, d(e));
        }
      n.min = Math.min(n.min, P.hp / S.maxHp);
      n.peak = Math.max(n.peak, all);
      if (nd < 30) n.near += dt;
      if (GS.obj && !GS.obj.done) {
        const o = GS.obj.s || (GS.obj.cx ? { x: GS.obj.cx, y: GS.obj.cy } : GS.obj);
        if (Math.hypot(o.x - P.x, o.y - P.y) < 200) n.job += dt;
      } else if (GS.obj && GS.obj.failed && n.jobLost === undefined) n.jobLost = r1(GS.time - n.t0);
      if (GS.hose && GS.hose.on) n.hose += dt;
      if (P.gun === 'pistol' && P.owned.some(g => g !== 'pistol' && g !== 'launcher')) n.dry += dt;
      if (!GS.queue.length && all <= 2 && !GS.evac && !(GS.boss && !GS.boss.dead)) n.few += dt;
      else n.few = 0;
      const M = GS.RUN.metrics;
      if (M && M.triggers !== trig) {
        if (M.triggers > trig) {
          n.shots++;
          const c = Math.cos(P.aimA),
            s = Math.sin(P.aimA);
          if (GS.enemies.some(e => { const x = e.x - P.x, y = e.y - P.y, al = x * c + y * s; return live(e) && al > 0 && al < 330 && Math.abs(y * c - x * s) < e.r + 3; })) n.on++; // prettier-ignore
        }
        trig = M.triggers;
      }
      if (!any && !P.ride) {
        n.calm += dt;
        if (!quiet)
          quiet = { t0: GS.time, w: GS.wave, place: place(), left: all, queue: GS.queue.length, far: nd < 1e9 ? R(nd) : -1, obj: GS.RUN.tut ? 'training' : n.obj || n.sig, boss: !!(GS.boss && !GS.boss.dead), lull: !!(GS.RUN.sg && GS.RUN.sg.lull > 0), rest: !!(GS.dir && GS.dir.ph === 'relax'), evac: !!GS.evac, kinds: GS.enemies.filter(live).slice(0, 4).map(e => e.kind || e.type + (e.crawl ? '/crawl' : '') + (e.lurk ? '/lurk' : '')).join(' ') }; // prettier-ignore
      } else endQuiet();
    }
    if (dawn) {
      const k = P.ride
        ? 'riding'
        : ((wayOut() || {}).label ?? (GS.RUN.moveOut ? 'waiting for the way out' : 'morning'));
      dawn.line[k] = (dawn.line[k] || 0) + dt;
      if (!any) dawn.calm[k] = (dawn.calm[k] || 0) + dt;
    }
    // walking and getting nowhere, with none of them in the way
    const want = Math.hypot(__pad.lx, __pad.ly) > 0.5 && !P.ride && !P.held && !P.pour;
    if (!want || !snag || Math.hypot(P.x - snag.x, P.y - snag.y) > 10) {
      if (snag && GS.time - snag.t >= 2.5)
        L.snags.push({ w: GS.wave, place: place(), x: R(snag.x), y: R(snag.y), s: r1(GS.time - snag.t), dawn: !!GS.nightDone, goal: GS.nightDone ? ((wayOut() || {}).label ?? '') : '', near: snag.near, pad: snag.pad, ways: snag.ways }); // prettier-ignore
      snag = want ? { x: P.x, y: P.y, t: GS.time, near: 0, pad: [r1(__pad.lx), r1(__pad.ly)] } : null;
    } else {
      snag.near = Math.max(snag.near, GS.enemies.filter(e => live(e) && d(e) < 30).length);
      if (snag.ways === undefined && GS.time - snag.t > 2) snag.ways = open16();
    }
    return r;
  };
  window.__notesDone = () => {
    if (n) shut(GS.state === 'won' ? 'cleared' : 'left');
    for (const q of L.dawns) for (const o of [q.line, q.calm]) for (const k in o) o[k] = r1(o[k]);
    return JSON.stringify(L);
  };
  return 1;
})();

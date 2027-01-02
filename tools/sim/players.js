/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How well the test bot plays (playtest.mjs; run in the page after tests/bot/bot.js, window.__player being one of SKILLS
// there). The bot itself knows everything at once: it aims dead on, at what's far off the screen, and steps out of every
// blow. A person sees what is on the screen, and that a little late; the mouse lands near what they meant; some warnings
// go by them; and nobody has told them what the hose is for.
(() => {
  // (someone new gets the hang of it: K goes from what they start as towards `to`, up to `far` of the way, over `mins` played)
  const K = window.__player,
    from = { ...K },
    now = () => GS.time;
  let played = 0;
  const grow = () => {
    played += 1 / 60;
    if (!K.to || Math.round(played * 60) % 600) return;
    const k = Math.min(K.far, (K.far * played) / 60 / K.mins);
    for (const i in K.to) if (typeof from[i] === 'number') K[i] = from[i] + (K.to[i] - from[i]) * k;
  };
  const onScreen = (x, y, m = 6) => x > cam.x - m && x < cam.x + viewW + m && y > cam.y - m && y < cam.y + viewH + m;

  // ---- what you shoot at: the nearest you can see, a moment after you've seen it, where it was a moment ago
  let took = true, // (the night's job is being done: below)
    cur = null,
    ready = 0,
    was = [];
  window.__target = () => cur;
  window.autoTarget = () => {
    const p = GS.P,
      L = [];
    for (const e of GS.enemies) {
      if (e.dead || e.emerge < 1 || e.lurk === 'lie' || !onScreen(e.x, e.y)) continue;
      // (one at the generator you're guarding comes before one that's only nearer)
      const at =
        took && GS.obj && !GS.obj.done && GS.obj.type === 'gen' && Math.hypot(e.x - GS.obj.x, e.y - GS.obj.y) < 40;
      L.push([Math.hypot(e.x - p.x, e.y - p.y) * (e === cur ? 0.7 : 1) * (at ? 0.5 : 1), e]);
    }
    L.sort((a, b) => a[0] - b[0]);
    const best = (L.slice(0, 12).find(q => los(p.x, p.y, q[1].x, q[1].y)) || [])[1] || null;
    if (!best) return (cur = null);
    if (best !== cur) {
      ready = now() + K.react * (0.7 + 0.6 * Math.random()) * (cur ? 0.6 : 1); // (the next one of a crowd comes quicker than the first)
      cur = best;
      was = [];
    }
    was.push([now(), best.x, best.y]);
    while (was.length > 1 && was[1][0] <= now() - K.lag) was.shift();
    return now() < ready ? null : { x: was[0][1], y: was[0][2] };
  };

  // ---- the hand on the mouse, and the feet: what the bot wants goes through here to the keys
  let ex = 0,
    ey = 0,
    mine = false; // (the bot's own wish, not the walk to somewhere: playtest.mjs's loop sets that after it)
  const km0 = window.__kmApply,
    push = { x: 0, y: 0 };
  const away = (x, y, r, w) => {
    const dx = GS.P.x - x,
      dy = GS.P.y - y,
      d = Math.hypot(dx, dy) || 1;
    if (d >= r) return;
    const f = w * (1 - d / r) + 0.6;
    push.x += (dx / d) * f;
    push.y += (dy / d) * f;
  };
  window.__kmApply = () => {
    const pad = window.__pad,
      p = GS.P;
    if (p && GS.state === 'play') {
      if (mine && pad.fire) {
        const k = 1 / 60 / 0.35,
          n = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2; // (about a normal draw)
        ex += -ex * k + n() * K.aim * Math.sqrt(2 * k);
        ey += -ey * k + n() * K.aim * Math.sqrt(2 * k);
        const d = cur ? Math.max(30, Math.hypot(cur.x - p.x, cur.y - p.y)) : 150;
        pad.rx += ex / d;
        pad.ry += ey / d;
      }
      push.x = push.y = 0;
      // burning ground, and a car about to blow: anyone steps round those
      for (const f of GS.firePools || []) away(f.x, f.y, f.r + 25, 1);
      for (const g of GS.grassFire || []) away(g.x, g.y, 35, 1);
      for (const c of cars) if (c.fire && !c.dead) away(c.x, c.y, carBlastR(c) + 30, 2);
      // on your way somewhere you still step round what would have you
      if (!mine && (pad.lx || pad.ly) && !(GS.P.ride || GS.P.pour))
        for (const e of GS.enemies) if (!e.dead && e.emerge >= 1 && e.lurk !== 'lie') away(e.x, e.y, 62, 0.25);
      if (push.x || push.y) {
        const l = Math.max(1, Math.hypot(push.x, push.y)),
          own = push.x * pad.lx + push.y * pad.ly < 0 ? 0.55 : 1;
        pad.lx = pad.lx * own + push.x / l;
        pad.ly = pad.ly * own + push.y / l;
      }
    }
    km0();
  };

  // ---- the roll, the shove and the traps: thought of, or not
  let byBot = false;
  const chance = (k, every) => {
    let t = -99,
      ok = false;
    return () => {
      if (now() < t) t = -99; // (a night begun again: the clock went back)
      if (now() - t > every) {
        t = now();
        ok = Math.random() < K[k];
      }
      return ok;
    };
  };
  const rollOk = chance('roll', 0.6),
    shoveOk = chance('shove', 1.5),
    trapOk = chance('skill', 8),
    abOk = chance('skill', 10),
    stands = chance('stand', 1.3);
  const td0 = tryDash,
    ts0 = tryShove,
    tr0 = trapDown;
  tryDash = function () {
    if (!byBot || rollOk()) return td0.apply(this, arguments);
  };
  tryShove = function () {
    return !byBot || shoveOk() ? ts0.apply(this, arguments) : -1;
  };
  trapDown = function () {
    if (!byBot || trapOk()) return tr0.apply(this, arguments);
  };

  // ---- what's coming: a blow's warning is seen after a moment, and some of them never
  const seen = new WeakMap(),
    shown = (list, heed) =>
      list.filter(w => {
        let s = seen.get(w);
        if (!s) seen.set(w, (s = { t: now(), ok: w.k === 'friend' || Math.random() < heed }));
        return s.ok && now() - s.t >= K.see;
      });
  // ---- the night's job, gone about when they aren't on top of you: to whoever's waiting, by the generator, into the house
  // and to its broken boards (playtest.mjs asks on every step; no answer: fight on)
  let job = null;
  window.__callGoal = null; // (they go about it, or don't: below)
  window.__jobGoal = () => {
    const o = GS.obj,
      p = GS.P;
    if (!o || o.done || GS.nightDone || !p || p.held) return null;
    if (o !== job) {
      o.w8 = 0;
      job = o;
      took = Math.random() < K.jobs;
    }
    if (!took) return null;
    let near = 1e9,
      n = 0;
    for (const e of GS.enemies) {
      if (e.dead || e.emerge < 1 || e.lurk === 'lie') continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      near = Math.min(near, d);
      if (d < 140) n++;
    }
    const to = (x, y, stop) => (Math.hypot(x - p.x, y - p.y) > stop ? { x, y, stop, label: 'JOB' } : null),
      busy = near < 55 || n > 7;
    if (callReady())
      return near < 50 || p.hp < S.maxHp * 0.3 ? null : { x: o.x - 30, y: o.y + 4, stop: 9, label: 'JOB' }; // (and stand there till it starts)
    if (o.type === 'ramp') {
      // let them come up it, and go to the box once there are enough
      const k = rampOn(),
        F = GS.face;
      if (F.rest > 0 || F.st !== 'up' || k < (K.learn > 30 ? 10 : K.learn > 10 ? 16 : 22) - o.w8) {
        if (!(F.rest > 0)) o.w8 += 1 / 150; // (and not for ever)
        return busy ? null : to(26.2 * TILE, 30.2 * TILE, 50);
      }
      if (k >= RAMPJOB.crowd)
        return near < 22 ? null : { x: SHOT.box[0] + 4, y: SHOT.box[1] + 22, stop: 8, label: 'JOB' };
      return null;
    }
    if (o.type === 'gen') {
      const hot = GS.time - (o.hitT ?? -9) < 3;
      return busy && !hot ? null : to(o.x, o.y, hot ? 60 : 120);
    }
    if (o.type === 'rescue' && o.s.down > 0) return p.hp < S.maxHp * 0.35 || near < 24 ? null : to(o.s.x, o.s.y, 16); // (helped up)
    if (o.type === 'rescue' && o.state === 'wait') return busy ? null : to(o.s.x, o.s.y, 30);
    if (o.type === 'siege') {
      const B = o.bars || [],
        door = B.find(b => b.door);
      if (!o.sealed)
        return near < 35 || !door ? null : to(door.x - door.nx * TILE * 1.6, door.y - door.ny * TILE * 1.6, 8);
      if (near < 40) return null;
      const b = B.filter(b => b.broken || b.hp < b.max * 0.35).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0]; // prettier-ignore
      return b ? { x: b.x - b.nx * 24, y: b.y - b.ny * 24, stop: 9, label: 'JOB' } : null; // (and stand there: it's nailed up by standing still)
    }
    return null;
  };

  const hist = []; // what the boss was doing, back to K.see ago
  const known = {}; // seconds spent in front of each boss, over every try
  window.__known = known;
  let held = { x: 0, y: 0, t: 0 },
    mashT = 0;
  const b2 = window.__bot2;
  window.__bot2 = () => {
    const p = GS.P,
      q = GS.boss && !GS.boss.dead ? GS.boss : null;
    grow();
    window.__noAb = !abOk();
    const real = { warns: GS.warns, ebullets: GS.ebullets, mortars: GS.mortars },
      fake = {};
    for (const k in real) GS[k] = fake[k] = shown(real[k], K.heed);
    const len = {};
    for (const k in fake) len[k] = fake[k].length;
    let mask = null,
      hid = null;
    if (q) {
      const bt = q.btype || '?';
      known[bt] = (known[bt] || 0) + 1 / 60;
      if (hist.length && hist[hist.length - 1].t > now()) hist.length = 0;
      hist.push({ t: now(), st: q.st, act: q.act, clawT: q.clawT });
      while (hist.length > 1 && hist[1].t <= now() - K.see) hist.shift();
      const h = hist[0];
      mask = { st: q.st, act: q.act, clawT: q.clawT };
      if (bt !== 'grave') q.st = h.st; // (in the ground or under his stone, he's seen to be)
      q.act = h.act;
      if (!(h.clawT > 0)) q.clawT = h.clawT;
      mask.as = { st: q.st, act: q.act, clawT: q.clawT };
      // what has to be done to this one, worked out after a while of it (the game says; it takes trying)
      if (known[bt] < K.learn) {
        hid = { hose: GS.hose, pits: GS.pits };
        if (bt === 'chief') GS.hose = null;
        if (bt === 'grave') GS.pits = [];
        window.__unlearnt = bt === 'abom' || bt === 'pz'; // (the power box its tail is in; the scanner's switch: bot.js)
      }
    } else hist.length = 0;
    byBot = true;
    try {
      b2();
    } catch (e) {
      (window.__slips = window.__slips || []).length < 5 && window.__slips.push(String(e.stack || e).slice(0, 300)); // (the bot's own, not the game's)
    } finally {
      byBot = false;
      for (const k in real) {
        if (GS[k] === fake[k]) GS[k] = real[k];
        if (fake[k].length > len[k]) GS[k].push(...fake[k].slice(len[k])); // (an ability of yours put something down)
      }
      if (mask) for (const k of ['st', 'act', 'clawT']) if (q[k] === mask.as[k]) q[k] = mask[k];
      window.__unlearnt = false;
      if (hid) {
        if (GS.hose === null) GS.hose = hid.hose;
        if (GS.pits.length === 0) GS.pits = hid.pits;
      }
    }
    if (!p || GS.state !== 'play') return;
    // hands round your ankles: kick, as fast as you can press
    if (p.held && now() >= mashT) {
      td0();
      mashT = now() + K.mash;
    }
    if (mashT > now() + 5) mashT = 0;
    // standing your ground to shoot, when you ought to be backing off; and the feet change their mind only so often
    const pad = window.__pad;
    if (stands() && !q && pad.fire) {
      let nd = 1e9;
      for (const e of GS.enemies) if (!e.dead && e.emerge >= 1) nd = Math.min(nd, Math.hypot(e.x - p.x, e.y - p.y));
      if (nd > K.panic) pad.lx = pad.ly = 0;
    }
    // a boss down for a moment, or with its back to you (the Fire Chief, off to a fire): that's the time to go in, not to keep off
    if (q && !p.ride && ((q.fury && q.fury.to) || q.stunT > 0.5 || q.st === 'held' || q.st === 'nailed')) {
      const dx = q.x - p.x,
        dy = q.y - p.y,
        l = Math.hypot(dx, dy) || 1;
      if (l > 150 && !GS.warns.some(w => w.k !== 'friend' && Math.hypot(w.x - p.x, w.y - p.y) < (w.r || 40) + 40))
        for (const r of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
          const bx = (dx * Math.cos(r) - dy * Math.sin(r)) / l,
            by = (dx * Math.sin(r) + dy * Math.cos(r)) / l;
          if (solidPt(p.x + bx * 30, p.y + by * 30) || solidPt(p.x + bx * 16, p.y + by * 16)) continue;
          pad.lx = bx;
          pad.ly = by;
          break;
        }
    }
    if (now() < held.t - 5) held.t = 0;
    // (the last steps to a thing you mean to pick up are careful ones)
    const near =
      GS.hose && !GS.hose.on && q && q.btype === 'chief' && Math.hypot(p.x - GS.hose.nx, p.y - GS.hose.ny) < 60;
    if (near || now() >= held.t) held = { x: pad.lx, y: pad.ly, t: now() + K.hold * (0.6 + 0.8 * Math.random()) };
    else {
      pad.lx = held.x;
      pad.ly = held.y;
    }
    mine = true;
    window.__kmApply();
    mine = false;
  };
  return 1;
})();

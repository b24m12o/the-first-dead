/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A bot that plays the game for the campaign test: moves, aims, dodges boss attacks, uses the ability.
var pad = (window.__pad = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false }); // the bots think in stick terms; __kmApply turns that into keys and the mouse (the game itself is keyboard and mouse only)
var __kmApply = (window.__kmApply = () => {
  keys.clear();
  if (pad.lx > 0.38) keys.add('d');
  if (pad.lx < -0.38) keys.add('a');
  if (pad.ly > 0.38) keys.add('s');
  if (pad.ly < -0.38) keys.add('w');
  mouse.seen = true;
  if (pad.fire && (pad.rx || pad.ry)) {
    mouse.x = (GS.P.x + pad.rx * 220 - cam.x) * ZOOM;
    mouse.y = (GS.P.y + pad.ry * 220 - cam.y) * ZOOM;
    mouse.down = true;
  } else mouse.down = false;
});
window.__bot = () => {
  window.__bot0();
  __kmApply();
};
window.__bot0 = () => {
  const p = GS.P;
  let near = 1e9,
    nearE = null;
  for (const e of GS.enemies) {
    if (e.dead || e.emerge < 1) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < near) {
      near = d;
      nearE = e;
    }
  }
  const t = autoTarget(650);
  if (t) {
    const a = Math.atan2(t.y - p.y, t.x - p.x);
    pad.rx = Math.cos(a);
    pad.ry = Math.sin(a);
    pad.fire = true;
  } else {
    pad.rx = pad.ry = 0;
    pad.fire = false;
  }
  let mx = 0,
    my = 0;
  for (const e of GS.enemies) {
    if (e.dead || e.emerge < 1) continue;
    const dx = p.x - e.x,
      dy = p.y - e.y,
      d = Math.hypot(dx, dy) || 1;
    if (d < 260) {
      const w = ((260 - d) / 260) * (e.big ? 2 : 1);
      mx += (dx / d) * w;
      my += (dy / d) * w;
    }
  }
  if (Math.hypot(mx, my) < 0.15) {
    // nothing close: go for loot
    let best = null,
      bd = 600;
    for (const c of GS.crates)
      if (c.landed !== false) {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
    if (!best)
      for (const k of GS.pickups) {
        if (k.got) continue;
        const d = Math.hypot(k.x - p.x, k.y - p.y);
        if (d < Math.min(bd, 420)) {
          bd = d;
          best = k;
        }
      }
    if (best) {
      mx = (best.x - p.x) / bd;
      my = (best.y - p.y) / bd;
    } else {
      const cx = WW / 2 - p.x,
        cy = WH / 2 - p.y,
        cl = Math.hypot(cx, cy) || 1;
      if (cl > 300) {
        mx = (cx / cl) * 0.6;
        my = (cy / cl) * 0.6;
      }
    }
  }
  const ml = Math.hypot(mx, my);
  if (ml > 0.05) {
    let ax = mx / ml,
      ay = my / ml;
    for (const r of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5]) {
      const c = Math.cos(r),
        s = Math.sin(r),
        bx = ax * c - ay * s,
        by = ax * s + ay * c;
      if (!solidPt(p.x + bx * 36, p.y + by * 36) && !solidPt(p.x + bx * 18, p.y + by * 18)) {
        ax = bx;
        ay = by;
        break;
      }
    }
    pad.lx = ax;
    pad.ly = ay;
  } else pad.lx = pad.ly = 0;
  if (near < 46 && p.dashCd <= 0) tryDash();
  if (!(GS.time % 2 < 1 / 60) || true) {
    const bg = bestGun();
    if (bg !== p.gun && hasAmmo(bg) && !(p.reload > 0)) equip(bg, true);
  }
};
window.__bot2 = () => {
  window.__bot();
  const p = GS.P,
    q = GS.boss;
  if (!q || q.dead) return;
  let mx = pad.lx,
    my = pad.ly,
    danger = false,
    urgent = false;
  const dq = Math.hypot(p.x - q.x, p.y - q.y),
    uq = [(p.x - q.x) / (dq || 1), (p.y - q.y) / (dq || 1)];
  // kite: keep ~270 from the boss, circle it
  {
    const want = 270,
      k = clamp((want - dq) / 120, -1, 1);
    mx = uq[0] * k - uq[1] * 0.7;
    my = uq[1] * k + uq[0] * 0.7;
  }
  for (const w of GS.warns) {
    if (w.k === 'friend') continue;
    const x = w.follow ? w.follow.x : w.x,
      y = w.follow ? w.follow.y : w.y,
      left = w.dur - w.t;
    if (w.lane) {
      const c = Math.cos(w.a),
        s = Math.sin(w.a),
        px = p.x - x,
        py = p.y - y,
        al = px * c + py * s,
        sd = -px * s + py * c;
      if (al > -20 && al < w.len + 30 && Math.abs(sd) < w.w / 2 + 26) {
        danger = true;
        const g = sd >= 0 ? 1 : -1;
        mx = -s * g;
        my = c * g;
        if (left < 0.22) urgent = true;
      }
    } else {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < w.r + 26) {
        danger = true;
        mx = (p.x - x) / (d || 1);
        my = (p.y - y) / (d || 1);
        if (left < 0.22) urgent = true;
      }
    }
  }
  if ((q.st === 'rear' || q.st === 'charge') && q.lx !== undefined) {
    const px = p.x - q.x,
      py = p.y - q.y,
      al = px * q.lx + py * q.ly,
      sd = -px * q.ly + py * q.lx;
    if (al > 0 && Math.abs(sd) < 90) {
      danger = true;
      const g = sd >= 0 ? 1 : -1;
      mx = -q.ly * g;
      my = q.lx * g;
      if (q.st === 'charge' && al < 260) urgent = true;
    }
  }
  if (q.st === 'sprint' && dq < 170) {
    mx = -Math.sin(q.sa);
    my = Math.cos(q.sa);
    urgent = true;
  }
  if (q.st === 'act' && q.act === 'stomp' && dq < 230) {
    mx = uq[0];
    my = uq[1];
    danger = true;
  }
  if (q.clawT > 0 && dq < 220) {
    mx = uq[0];
    my = uq[1];
    if (q.clawT < 0.4) urgent = true;
  }
  for (const b of GS.ebullets) {
    if (b.k === 'signstuck') continue;
    const rx = p.x - b.x,
      ry = p.y - b.y,
      vv = b.vx * b.vx + b.vy * b.vy || 1,
      t = clamp((rx * b.vx + ry * b.vy) / vv, 0, 0.25),
      cx = b.x + b.vx * t - p.x,
      cy = b.y + b.vy * t - p.y;
    if (Math.hypot(cx, cy) < b.r + p.r * 0.5 + 4) {
      urgent = true;
      const l = Math.sqrt(vv);
      mx = -b.vy / l;
      my = b.vx / l;
    }
  }
  for (const m of GS.mortars) {
    const d = Math.hypot(p.x - m.tx, p.y - m.ty);
    if (d < 80) {
      danger = true;
      mx = (p.x - m.tx) / (d || 1);
      my = (p.y - m.ty) / (d || 1);
    }
  }
  for (const o of GS.pools) {
    const d = Math.hypot(p.x - o.x, p.y - o.y);
    if (d < o.r + 12 && !danger) {
      mx += (p.x - o.x) / (d || 1);
      my += (p.y - o.y) / (d || 1);
    }
  }
  const l = Math.hypot(mx, my) || 1;
  pad.lx = mx / l;
  pad.ly = my / l;
  for (const r of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
    const c = Math.cos(r),
      s = Math.sin(r),
      bx = pad.lx * c - pad.ly * s,
      by = pad.lx * s + pad.ly * c;
    if (!solidPt(p.x + bx * 36, p.y + by * 36)) {
      pad.lx = bx;
      pad.ly = by;
      break;
    }
  }
  if (urgent && p.dashCd <= 0) tryDash();
};

{
  const b2 = window.__bot2;
  window.__bot2 = () => {
    b2();
    __kmApply();
  };
}

{
  const b2 = window.__bot2;
  window.__bot2 = () => {
    b2();
    if (window.__noAb || typeof useAbility !== 'function' || !GS.P || GS.P.abT > 0 || GS.state !== 'play') return;
    let n = 0,
      cx = 0,
      cy = 0;
    for (const e of GS.enemies)
      if (!e.dead && e.emerge >= 1 && d2(e.x, e.y, GS.P.x, GS.P.y) < 330 * 330) {
        n++;
        cx += e.x;
        cy += e.y;
      }
    const bn = GS.boss && !GS.boss.dead && d2(GS.boss.x, GS.boss.y, GS.P.x, GS.P.y) < 450 * 450;
    if (n >= 5 || bn) {
      const ub = bn && n < 5,
        tx = ub ? GS.boss.x : cx / n,
        ty = ub ? GS.boss.y : cy / n,
        sx = mouse.x,
        sy = mouse.y;
      mouse.x = (tx - cam.x) * ZOOM;
      mouse.y = (ty - cam.y) * ZOOM;
      useAbility();
      mouse.x = sx;
      mouse.y = sy;
      window.__abUsed = (window.__abUsed || 0) + 1;
    }
  };
}

// The Fire Chief at his station (game/hose.js): burning, nothing you fire at him does anything. To the hose, the water on
// him till he's out, and then a gun again, until he's burning. Out of the way of what he does, the while, as ever
{
  const b2 = window.__bot2;
  window.__bot2 = () => {
    b2();
    const p = GS.P,
      H = GS.hose,
      q = GS.boss;
    if (!H || !p || GS.state !== 'play' || !q || q.dead || q.btype !== 'chief') return;
    if (chiefOut(q)) {
      if (H.on) switchGun(p.gun);
      return;
    }
    const lane = GS.warns.some(w => w.lane && w.k !== 'friend'),
      dq = Math.hypot(q.x - p.x, q.y - p.y) || 1,
      ux = (p.x - q.x) / dq,
      uy = (p.y - q.y) / dq;
    if (H.on) {
      if (dq < 330 && H.press > 0.05) {
        pad.rx = (q.x - p.x) / 220; // (it comes down where he's standing)
        pad.ry = (q.y - p.y) / 220;
        pad.fire = true;
        if (!lane) {
          pad.lx = dq < 170 ? ux : 0;
          pad.ly = dq < 170 ? uy : 0;
        }
        __kmApply();
      } else mouse.down = false;
      return;
    }
    mouse.down = false; // (nobody bends down for it in the middle of shooting)
    if (lane) return; // (what's coming first)
    // he's standing over it: off down the road, and he comes after you; then back round him to it
    const over = Math.hypot(q.x - H.nx, q.y - H.ny);
    if (over < 130) q.botLure = 1;
    else if (over > 230) q.botLure = 0;
    const dx = H.nx - p.x,
      dy = H.ny - p.y,
      d = Math.hypot(dx, dy) || 1,
      lure = q.botLure && d > 40;
    let tx = lure ? (q.x > WW / 2 ? -1 : 1) : dx / d,
      ty = lure ? clamp((30.5 * TILE - p.y) / 80, -1, 1) : dy / d;
    if (dq < 150) {
      const k = (150 - dq) / 60;
      tx += ux * k;
      ty += uy * k;
      if (!lure) (tx += -uy * 0.8), (ty += ux * 0.8); // (round him, not through)
    }
    const l = Math.hypot(tx, ty) || 1;
    pad.lx = tx / l;
    pad.ly = ty / l;
    for (const r of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const c = Math.cos(r),
        s = Math.sin(r),
        bx = (tx * c - ty * s) / l,
        by = (tx * s + ty * c) / l;
      if (!solidPt(p.x + bx * 30, p.y + by * 30)) {
        pad.lx = bx;
        pad.ly = by;
        break;
      }
    }
    pad.fire = false;
    __kmApply();
  };
}

// The Gravekeeper (actors/bury.js): bullets do nothing to him on his feet. Round to the far side of an open grave from him,
// and shoot out his lantern (kept off, he goes under and comes along the ground at you: across it); blind, gunfire
// fetches him. In it, his headstone; under that, him
{
  const b2 = window.__bot2,
    at = { t: -99, x: 0, y: 0, k: 0, till: -99 };
  window.__bot2 = () => {
    b2();
    const p = GS.P,
      q = GS.boss;
    if (!p || GS.state !== 'play' || !q || q.dead || q.btype !== 'grave' || !(GS.pits || []).length) return;
    const aim = (x, y) => {
        pad.rx = (x - p.x) / 220;
        pad.ry = (y - p.y) / 220;
        pad.fire = true;
      },
      near = GS.warns.some(w => w.k !== 'friend' && (w.lane || Math.hypot(w.x - p.x, w.y - p.y) < w.r + 40)),
      go = (x, y) => {
        const dx = x - p.x,
          dy = y - p.y,
          l = Math.hypot(dx, dy) || 1;
        pad.lx = pad.ly = 0;
        if (l < 14) return;
        for (const r of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) {
          const c = Math.cos(r),
            s = Math.sin(r),
            bx = (dx * c - dy * s) / l,
            by = (dx * s + dy * c) / l;
          if (!solidPt(p.x + bx * 30, p.y + by * 30) && !solidPt(p.x + bx * 16, p.y + by * 16)) {
            pad.lx = bx;
            pad.ly = by;
            break;
          }
        }
      },
      D = Math.hypot(q.x - p.x, q.y - p.y);
    if (q.st === 'buried') {
      aim(q.x, q.y);
      // (in the way of where he's dragging himself to, out of the spade's reach; round him by the front, not through him)
      const F = q.bury,
        a0 = Math.atan2(p.y - q.y, p.x - q.x),
        to = F ? F.side : a0,
        a = a0 + clamp(angDiff(a0, to), -0.7, 0.7);
      if (!near) go(q.x + Math.cos(a) * 92, q.y + Math.sin(a) * 92);
      return __kmApply();
    }
    if (q.st === 'pit') {
      const g = stoneAt(headOf(q.pit)),
        sd = p.x < q.x ? -1 : 1;
      go(g.x + sd * 90, g.y + 4);
      if (Math.abs(p.y - g.y) < 40 || p.y < g.y) aim(g.x, g.y - 8);
      return __kmApply();
    }
    if (near) return;
    const L = GS.pits
        .filter(o => !o.filled && !o.sinks)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)),
      // (walking at a wall on the way to one, and getting nowhere: to another for a while)
      o = GS.time < at.till ? L[at.k % L.length] : pitUse(); // (the one that's marked)
    if (!o) return;
    if (GS.time - at.t > 4 || GS.time < at.t) {
      if (GS.time - at.t < 5 && Math.hypot(p.x - at.x, p.y - at.y) < 40 && Math.hypot(o.x - p.x, o.y - p.y) > 200) {
        at.k = GS.time < at.till ? at.k + 1 : 1;
        at.till = GS.time + 12;
      }
      at.t = GS.time;
      at.x = p.x;
      at.y = p.y;
    }
    const bx = o.x - q.x,
      by = o.y - q.y,
      bl = Math.hypot(bx, by) || 1;
    const far = q.blindT > 0 ? 95 : 150; // (while he can see: far enough off that he goes under)
    go(o.x + (bx / bl) * far, o.y + (by / bl) * far);
    if (q.lant && D < 260) aim(...lanternAt(q)); // (and his lantern's what he sees by: lantern.js)
    __kmApply();
  };
}

// The new moves, only when a test asks for them (window.__skills): the shove when they close round, the traps into
// a crowd. What it did goes in __sk.
{
  const b2 = window.__bot2;
  const sk = (window.__sk = { shoves: 0, caught: 0, traps: 0 });
  const pack = () => GS.RUN.traps || {}; // the trap pack (the game's own helper is renamed in the test build)
  const crowd = (r, a0, half) => {
    const p = GS.P;
    let n = 0,
      cx = 0,
      cy = 0;
    for (const e of GS.enemies) {
      if (e.dead || !(e.emerge >= 1)) continue;
      const dx = e.x - p.x,
        dy = e.y - p.y,
        d = Math.hypot(dx, dy);
      if (d > r) continue;
      if (half !== undefined && Math.abs(angDiff(a0, Math.atan2(dy, dx))) > half) continue;
      n++;
      cx += dx;
      cy += dy;
    }
    return { n, a: Math.atan2(cy, cx) };
  };
  window.__bot2 = () => {
    b2();
    if (!window.__skills || GS.state !== 'play' || !GS.P || GS.P.ride) return;
    const p = GS.P;
    // the shove: two or more within reach of it, or one on top of you with the roll spent
    if (!(p.shoveCd > 0) && !(p.dashT > 0)) {
      const c = crowd(SHOVE.reach + 6);
      if (c.n >= 2 || (c.n >= 1 && p.dashCd > 0)) {
        p.aimA = c.a;
        const n = tryShove();
        if (n >= 0) {
          sk.shoves++;
          sk.caught += n;
        }
      }
    }
    // a mine or a gas drum into a crowd
    for (const t of ['mine', 'drum'])
      if (pack()[t] > 0) {
        const c = crowd(300);
        if (c.n >= 8) {
          GS.RUN.trapSel = t;
          p.aimA = c.a;
          trapDown();
          sk.traps++;
          break;
        }
      }
  };
}

// Roadkill on foot (actors/stuck.js): bullets hardly hurt him till he's stuck in a car. One with an alarm in it, shot; or a
// car kept between him and you, for him to charge into. Then him, from up close
{
  const b2 = window.__bot2;
  window.__bot2 = () => {
    b2();
    const p = GS.P,
      q = GS.boss;
    if (
      !p ||
      p.ride ||
      GS.state !== 'play' ||
      !q ||
      q.dead ||
      q.btype !== 'roadkill' ||
      !(q.st === 'stuck' || rkHard(q))
    )
      return;
    const near = GS.warns.some(w => w.k !== 'friend' && (w.lane || Math.hypot(w.x - p.x, w.y - p.y) < w.r + 40)),
      D = Math.hypot(q.x - p.x, q.y - p.y) || 1,
      go = (x, y) => {
        const dx = x - p.x,
          dy = y - p.y,
          l = Math.hypot(dx, dy) || 1;
        if (l < 14) return void (pad.lx = pad.ly = 0);
        for (const r of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) {
          const c = Math.cos(r),
            s = Math.sin(r),
            bx = (dx * c - dy * s) / l,
            by = (dx * s + dy * c) / l;
          if (!solidPt(p.x + bx * 30, p.y + by * 30) && !solidPt(p.x + bx * 16, p.y + by * 16)) return void ((pad.lx = bx), (pad.ly = by)); // prettier-ignore
        }
      },
      aim = o => {
        pad.rx = (o.x - p.x) / 220;
        pad.ry = (o.y - p.y) / 220;
        pad.fire = true;
      };
    if (q.st === 'stuck') {
      aim(q);
      // (the car on its antlers comes round, or comes at you: out of its reach, or off to one side: actors/car-swing.js)
      const H = q.hook,
        c = H.car,
        off = Math.atan2(p.y - q.y, p.x - q.x) + (Math.sin(Math.atan2(p.y - q.y, p.x - q.x) - H.a) < 0 ? -1 : 1) * 1.1,
        r = H.p === 'plant' || H.p === 'swing' ? 190 : 150;
      if (H.p === 'run' || (H.to === 'run' && H.p === 'plant')) go(p.x + Math.cos(off) * 90, p.y + Math.sin(off) * 90);
      else if (c.slide && Math.hypot(c.x - p.x, c.y - p.y) < 160) go(p.x + c.slide.vy, p.y - c.slide.vx);
      else if (!near) go(q.x + ((p.x - q.x) / D) * r, q.y + ((p.y - q.y) / D) * r);
      return __kmApply();
    }
    if (near || q.st !== 'move') return;
    const L = cars
        .filter(c => baitCar(c) && Math.hypot(c.x - p.x, c.y - p.y) < 400)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)),
      a = L.find(
        c => c.hasAlarm && !c.alarmUsed && Math.hypot(c.x - p.x, c.y - p.y) > 90 && los(p.x, p.y, c.x, c.y, c)
      ),
      c = L[0];
    if (a && !(q.baitT > 0) && !cars.some(c => c.alarm > 0 && !c.spent)) aim(a);
    else if (c) go(c.x + ((c.x - q.x) / Math.hypot(c.x - q.x, c.y - q.y)) * 85, c.y + ((c.y - q.y) / Math.hypot(c.x - q.x, c.y - q.y)) * 85); // prettier-ignore
    __kmApply();
  };
}

// The Abomination (actors/plug.js): bullets do little to it till its plates are split. With its tail in a power box: round to
// where the box can be seen past it, and the box; split open, it's fought like any other
{
  const b2 = window.__bot2;
  window.__bot2 = () => {
    b2();
    const p = GS.P,
      q = GS.boss;
    if (!p || GS.state !== 'play' || !q || q.dead || q.btype !== 'abom' || !(q.plug && q.plug.on && !window.__unlearnt))
      return;
    const near = GS.warns.some(w => w.k !== 'friend' && Math.hypot(w.x - p.x, w.y - p.y) < w.r + 20),
      go = (x, y) => {
        const dx = x - p.x,
          dy = y - p.y,
          l = Math.hypot(dx, dy) || 1;
        if (l < 12) return void (pad.lx = pad.ly = 0);
        for (const r of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) {
          const c = Math.cos(r),
            s = Math.sin(r),
            bx = (dx * c - dy * s) / l,
            by = (dx * s + dy * c) / l;
          if (!solidPt(p.x + bx * 30, p.y + by * 30) && !solidPt(p.x + bx * 16, p.y + by * 16)) return void ((pad.lx = bx), (pad.ly = by)); // prettier-ignore
        }
      },
      aim = (x, y) => {
        pad.rx = (x - p.x) / 220;
        pad.ry = (y - p.y) / 220;
        pad.fire = true;
      };
    const c = q.plug.c,
      th = Math.atan2(q.y - c.y, q.x - c.x),
      ph = Math.atan2(p.y - c.y, p.x - c.x),
      R = Math.hypot(p.x - c.x, p.y - c.y),
      off = angDiff(th, ph);
    if (!q.plug.way) q.plug.way = off < 0 ? -1 : 1;
    if (Math.abs(off) > 0.75 && los(p.x, p.y, c.x, c.y)) aim(c.x, c.y - 8);
    else pad.fire = false;
    if (near) return __kmApply();
    // (round it, a step at a time; up against something, the other way)
    const at = ph + q.plug.way * 0.45,
      r = Math.max(95, Math.min(R, 150)),
      x = c.x + Math.cos(at) * r,
      y = c.y + Math.sin(at) * r;
    if (solidPt(x, y) && solidPt(c.x + Math.cos(at) * (r + 40), c.y + Math.sin(at) * (r + 40))) q.plug.way *= -1;
    if (Math.abs(off) < 1.6 || R > 170) {
      // (up against a building: along it for a while, and the other way the next time)
      const K = q.plug;
      if (GS.time - (K.seenT ?? -9) > 0.6) {
        if (!(K.alongT > GS.time) && Math.hypot(p.x - (K.sx ?? -99), p.y - (K.sy ?? -99)) < 25) (K.along = -(K.along || 1)), (K.alongT = GS.time + 1.6); // prettier-ignore
        Object.assign(K, { seenT: GS.time, sx: p.x, sy: p.y });
      }
      if (K.alongT > GS.time) go(p.x - (y - p.y) * K.along, p.y + (x - p.x) * K.along);
      else go(x, y);
    }
    __kmApply();
  };
}

// Patient Zero at County (actors/drip.js): on his feet bullets do nothing to him. To the scanner's switch, and stood there
// till he's near enough for it; then him, from up close. Once he's thrown his stand away: round till he's between it and
// the scanner, and the switch again
{
  const b2 = window.__bot2;
  window.__bot2 = () => {
    b2();
    const p = GS.P,
      M = GS.mag,
      q = GS.boss;
    if (!p || GS.state !== 'play' || !M || !q || q.dead || q.btype !== 'pz' || window.__unlearnt) return;
    // (what's coming first)
    const dq = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    if (q.st === 'sprint' && dq < 200) return;
    if (q.clawT > 0 && dq < 125) return;
    if (GS.pools.some(o => Math.hypot(p.x - o.x, p.y - o.y) < o.r + 8)) return;
    const near = GS.warns.some(w => {
        if (w.k === 'friend') return false;
        if (!w.lane) return Math.hypot(w.x - p.x, w.y - p.y) < w.r + 20;
        const c = Math.cos(w.a),
          s = Math.sin(w.a),
          al = (p.x - w.x) * c + (p.y - w.y) * s;
        return al > -20 && al < w.len + 30 && Math.abs((p.y - w.y) * c - (p.x - w.x) * s) < w.w / 2 + 20;
      }),
      go = (x, y, clear = 120) => {
        let dx = x - p.x,
          dy = y - p.y;
        const l = Math.hypot(dx, dy) || 1;
        if (l < 9) return void (pad.lx = pad.ly = 0);
        (dx /= l), (dy /= l);
        if (dq < clear && l > 30) {
          // (round him, not through)
          const k = (clear - dq) / 60,
            ux = (p.x - q.x) / dq,
            uy = (p.y - q.y) / dq,
            g = ux * dy - uy * dx > 0 ? 1 : -1;
          dx += ux * k - uy * 0.8 * g;
          dy += uy * k + ux * 0.8 * g;
        }
        const n = Math.hypot(dx, dy) || 1;
        for (const r of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) {
          const c = Math.cos(r),
            s = Math.sin(r),
            bx = (dx * c - dy * s) / n,
            by = (dx * s + dy * c) / n;
          if (!solidPt(p.x + bx * 30, p.y + by * 30) && !solidPt(p.x + bx * 16, p.y + by * 16)) return void ((pad.lx = bx), (pad.ly = by)); // prettier-ignore
        }
      };
    // (the flatbed's in the way: round its near end)
    const round = (x, y, clear) => {
      const over = (p.y - SCAN.y) * (y - SCAN.y) < 0 && p.x > SCAN.box[0] - 90 && p.x < SCAN.x + 130;
      if (!over) return go(x, y, clear);
      const e = p.x + x < SCAN.x + SCAN.box[0] + 60 ? SCAN.box[0] - 110 : SCAN.x + 150;
      go(e, p.y + (Math.abs(p.x - e) < 30 ? Math.sign(y - p.y) * 40 : 0), clear);
    };
    if (q.st === 'held' || q.st === 'nailed') {
      const sees = los(p.x, p.y, q.x, q.y);
      if (sees) {
        pad.rx = (q.x - p.x) / 220;
        pad.ry = (q.y - p.y) / 220;
        pad.fire = true;
      }
      if (!near && (!sees || dq > 150)) round(q.x, q.y, 0);
      return __kmApply();
    }
    if (M.st !== 'up' || near) return __kmApply();
    const d = q.mut && q.stand && !q.stand.in ? q.stand.d : null,
      [bx, by] = SCAN.box;
    if (!d) {
      // he's standing over it: off, and he comes after you; then back round him to it, with time to spare
      const over = Math.hypot(q.x - bx, q.y - by);
      if (over < 110 && M.work < 0.6) q.botLure = 1;
      else if (over > 190) q.botLure = 0;
      // (he won't come away from it, or comes and goes: well off and round the other way, then to it whatever he does)
      q.botLureT = q.botLure ? (q.botLureT || 0) + 1 / 60 : 0;
      if (q.botLureT > 20) (q.botLure = 0), (q.botGo = GS.time + 8);
      if (!q.botLure || q.botGo > GS.time) round(bx, by);
      else if (q.botLureT > 8) go(bx + ((p.x - bx) / (Math.hypot(p.x - bx, p.y - by) || 1)) * 340, by + ((p.y - by) / (Math.hypot(p.x - bx, p.y - by) || 1)) * 340); // prettier-ignore
      return __kmApply();
    }
    // which side of the line from the stand to the magnet he's on, and the switch
    const lx = SCAN.x - d.x,
      ly = SCAN.y - d.y,
      l = Math.hypot(lx, ly) || 1,
      side = (x, y) => ((x - d.x) * ly - (y - d.y) * lx) / l,
      s = side(q.x, q.y),
      b = side(bx, by);
    if (Math.abs(s) < 70 || s * b < 0) q.botRound = 0;
    else if (Math.abs(s) > Math.abs(b) - 10 || Math.hypot(p.x - bx, p.y - by) < 30) q.botRound = 1;
    if (q.botRound)
      go((d.x + SCAN.x) / 2 - (ly / l) * 190 * Math.sign(b), (d.y + SCAN.y) / 2 + (lx / l) * 190 * Math.sign(b)); // prettier-ignore
    else round(bx, by);
    __kmApply();
  };
}

// pushing at a wall and getting nowhere, with something close: out of the corner by the most open way there is, for a moment
{
  const b2 = window.__bot2,
    U = { x: 0, y: 0, t: 0, till: 0, a: 0 };
  window.__bot2 = () => {
    b2();
    const p = GS.P;
    if (!p || GS.state !== 'play' || p.ride || p.pour || p.held) return void (U.t = U.till = 0);
    if (U.till > 0) U.till--;
    else if (Math.hypot(p.x - U.x, p.y - U.y) > 10 || Math.hypot(pad.lx, pad.ly) < 0.3) {
      if (U.t) U.t = 0;
      (U.x = p.x), (U.y = p.y);
      return;
    } else if (++U.t > 70) {
      let best = -1e9;
      for (let a = 0; a < 6.28; a += 0.393) {
        let d = 0;
        while (d < 150 && !solidPt(p.x + Math.cos(a) * (d + 14), p.y + Math.sin(a) * (d + 14))) d += 10;
        for (const e of GS.enemies) {
          const u = (e.x - p.x) * Math.cos(a) + (e.y - p.y) * Math.sin(a),
            v = Math.abs((e.y - p.y) * Math.cos(a) - (e.x - p.x) * Math.sin(a));
          if (!e.dead && u > 0 && u < d && v < 40) d -= (40 - v) * 1.5;
        }
        if (d + Math.random() * 20 > best) (best = d), (U.a = a);
      }
      U.t = 0;
      U.till = 45;
      if (p.dashCd <= 0) (pad.lx = Math.cos(U.a)), (pad.ly = Math.sin(U.a)), __kmApply(), tryDash();
    } else return;
    pad.lx = Math.cos(U.a);
    pad.ly = Math.sin(U.a);
    __kmApply();
  };
}

// the relay's night at the bridge: to the generator, and stand there till it starts (game/signal.js)
window.__callGoal = () => {
  const o = GS.obj,
    p = GS.P;
  if (!o || !callReady() || p.held) return null;
  if (GS.enemies.some(e => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 50)) return null;
  return { x: o.x - 30, y: o.y + 4, stop: 9, label: 'JOB' };
};

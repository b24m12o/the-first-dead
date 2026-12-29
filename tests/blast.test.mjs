/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The fuel tanker going up on night 9: in its fireball you die, but a step back from the fire is a step back from
// death: at three quarters of the blast's reach you live, hurt, and at its very edge you barely feel it. The dead
// get the same falloff, but even at the edge a walker still goes down.
import { openGame, check } from './lib/harness.mjs';

export const name =
  'blast: the tanker is deadly in its fire, survivable at its edge; every car burns and goes up as the car it is';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    const out = {};
    for (const f of [0.3, 0.75, 0.97]) {
      initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; GS.queue = []; GS.enemies.length = 0;
      GS.nightLive = false; GS.interT = 999; GS.wave = 9;
      const T = cars.find(c => c.tanker && !c.dead), R = carBlastR(T);
      GS.P.hp = S.maxHp; GS.P.inv = 0; GS.P.x = T.x; GS.P.y = T.y + R * f;
      // you out in the open at that distance too (a car or wall between would rightly shelter you)
      for (let k = 0; k < 24; k++) {
        const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26, x = T.x + Math.cos(a) * R * f, y = T.y + Math.sin(a) * R * f;
        if (!solidPt(x, y) && cover(T.x, T.y, x, y) >= 1) { GS.P.x = x; GS.P.y = y; break; }
      }
      // the walker out in the open at that distance: nothing between it and the tanker (behind a wall or a car it
      // would rightly be sheltered: combat.js cover)
      let zx = T.x, zy = T.y - R * f;
      for (let k = 0; k < 24; k++) {
        const a = -Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26, x = T.x + Math.cos(a) * R * f, y = T.y + Math.sin(a) * R * f;
        if (!solidPt(x, y) && cover(T.x, T.y, x, y) >= 1 && Math.hypot(x - GS.P.x, y - GS.P.y) > 60) { zx = x; zy = y; break; }
      }
      const z = makeEnemy('skitter', zx, zy); rebuildHash();
      damageCar(T, 1e6);
      out[f] = { lost: Math.round(S.maxHp - GS.P.hp), max: S.maxHp, zDead: z.hp <= 0 || z.dead, R };
    }
    return out;
  })()`);
  // every kind of car and truck: the same model whole, shot, charged and burning, blackening bit by bit, and burnt out
  // the shell of that very car (they all turned into one saloon's shell as they caught, and a charge on a truck made it yours)
  const same = await ev(`(() => {
    const c = cars.find(q => !q.dead && !q.truck && !q.tanker && !q.police && !q.amb), out = [];
    for (const [k, o] of Object.entries({ car: {}, hatchback: {}, wagon: {}, suv: {}, pickup: {}, police: { police: true }, truck: { truck: true }, tanker: { truck: true, tanker: true }, fuelvan: { tanker: true }, amb: { truck: true, amb: true }, pumper: { truck: true, pumper: true } })) {
      Object.assign(c, { body: k, police: false, truck: false, tanker: false, amb: false, pumper: false, rig: false, dead: false, burnt: false, fire: 0, char: 0, caughtAt: undefined, blownAt: undefined, hp: 1000, max: 1000 }, o);
      GS.state = 'play'; GS.P.inv = 1e9;
      const whole = vehOf(c), seen = new Set(), known = !!FIG.models[whole];
      c.rig = true; seen.add(vehOf(c)); c.rig = false;
      damageCar(c, 710); let jump = 0, was = 0, n = 0; updateFire(1 / 60);
      if (k === 'wagon') { for (let i = 0; i < 30; i++) updateFire(1 / 60); c.hp -= 150; }
      was = c.char;
      for (; n < 600 && !c.dead; n++) { seen.add(vehOf(c)); updateFire(1 / 60); jump = Math.max(jump, c.char - was); was = c.char; }
      const flash = vehOf(c); GS.time += 1;
      out.push({ k, whole, known, burning: [...seen], flash, after: vehOf(c), there: !!FIG.models[vehOf(c)], lit: n, jump, char: c.char });
    }
    return out;
  })()`);
  await pg.close();
  for (const s of same) {
    const shell = { v_car: 'v_burnt' }[s.whole] || (/^v_(hatch|wagon|suv|pickup|police)$/.test(s.whole) ? s.whole.replace('v_', 'v_burnt_') : s.whole); // prettier-ignore
    check(s.known && s.there && s.burning.join() === s.whole && s.flash === s.whole && s.after === shell, `a ${s.k} turned into something else: ${JSON.stringify(s)}`); // prettier-ignore
    check(s.lit > 30 && s.jump < 0.03 && s.char > 0.5, `a ${s.k} should blacken bit by bit: ${JSON.stringify(s)}`);
  }
  check(new Set(same.map(s => s.after)).size === same.length, 'two kinds of car leave the same wreck');
  check(o[0.3].lost >= o[0.3].max, `in the fireball you should die: lost ${o[0.3].lost} of ${o[0.3].max}`);
  check(
    o[0.75].lost > 15 && o[0.75].lost < o[0.75].max * 0.8,
    `at three quarters out you should live, hurt: lost ${o[0.75].lost}`
  );
  check(o[0.97].lost < 35, `at the very edge it should barely touch you: lost ${o[0.97].lost}`);
  check(o[0.97].zDead, 'a walker at the edge of the blast lived');
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `reach ${o[0.3].R} px: you lose ${o[0.3].lost} / ${o[0.75].lost} / ${o[0.97].lost} at 30 / 75 / 97% out`;
}

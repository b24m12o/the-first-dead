/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Whoever you meet is the same person from the first you see of them to the last. Dr. Hale is Dr. Hale at the next place
// and after Continue (she came off the truck as Priya, or as Dale, with his voice), a woman's build is drawn on the
// women, and the one you go out for looks as they will at your side.
import { openGame, check } from './lib/harness.mjs';

export const name = 'people: Dr. Hale stays Dr. Hale, and everyone looks like themselves from the start';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.herof')); i++)
    await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; GS.wave = 7;
    const out = {}, P = GS.P;
    const mk = (nm, tr) => { const s = Object.assign(makeSurvivor(P.x + 40, P.y), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm, tr }); GS.buddies.push(s); return s; };
    // off to the next place, or saved and taken up again, whoever else is lost
    out.next = [[], ['Priya'], ['Priya', 'Dale']].map(lost => { GS.buddies.length = 0; GS.RUN.lost = lost; mk('Dr. Hale', 'medic'); const d = JSON.parse(JSON.stringify(runData())); GS.buddies.length = 0; restoreRun(d); const h = GS.buddies[0]; return [h.nm, h.vo, !!h.wear && h.wear.fem].join(); });
    // whose build each of them has
    GS.RUN.lost = []; GS.buddies.length = 0;
    const all = [['Dr. Hale', 'medic'], ...Object.entries(PEOPLE8).map(([n, w]) => [n, w.tr])].map(([n, t]) => mk(n, t));
    fig3dFrame(); for (const s of all) drawRanger(s);
    out.fem = all.filter(s => s._fem).map(s => s.nm).sort().join();
    // a voice of the right kind for each
    out.vo = all.filter(s => (s.vo[1] === 'F') !== s._fem).map(s => s.nm).join();
    // the one you go out for: dressed as themselves while they wait
    GS.buddies.length = 0; out.wait = [];
    for (const rw of [{ nm: 'Dr. Hale', tr: 'medic' }, { nm: 'Wes', tr: 'marksman' }]) { GS.obj = null; GS.wave = 6; GS.RUN.job = { t: rw.nm === 'Wes' ? 'rescue' : 'hale', rw }; startWave(); const s = GS.obj && GS.obj.s; out.wait.push(!!s && s.wear === personOf(rw).look); }
    return out;
  })()`);
  await pg.close();
  check(
    o.next.every(n => n === 'Dr. Hale,bF1,true'),
    `Dr. Hale at the next place: ${o.next.join(' | ')}`
  );
  check(o.fem === 'Dr. Hale,Jess,Nadia,Priya,Rhonda', `a woman's build: ${o.fem}`);
  check(!o.vo, `a voice that isn't theirs: ${o.vo}`);
  check(
    o.wait.every(Boolean),
    `the one you go out for is dressed as they'll be at your side: ${JSON.stringify(o.wait)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `she's herself at every place; ${o.fem}`;
}

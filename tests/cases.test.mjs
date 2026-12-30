/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A weapon case's foam is cut for the gun that comes out of it: every gun the convoy sends, and the bosses' two, has
// foam of its own; a case of gun parts has the parts'.
import { openGame, check } from './lib/harness.mjs';

export const name = 'cases: the shape in the foam is the gun you get';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 200 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; __god();
    const fr = () => { GS.enemies.length = 0; GS.queue.length = 0; GS.nightLive = false; GS.interT = 999; GS.P.hp = S.maxHp; GS.state = 'play'; update(1 / 60); };
    // down it comes, and you walk up to it
    const open = (own, ...drop) => {
      GS.later.length = 0; GS.crates.length = 0; GS.opened.length = 0; GS.P.owned = own;
      const c = dropCrate(...drop); if (!c) return ['no case'];
      for (let i = 0; i < 1200 && !c.open; i++) { if (c.landed && !c.vz && !c.z) { GS.P.x = c.x; GS.P.y = c.y; } fr(); }
      const q = GS.opened[0]; return [q && q.box, GS.P.gun, !!q && !!FIG.models['pk_' + q.box]];
    };
    const out = {};
    for (const g of [...GUN_LADDER, 'auto', 'launcher']) out[g] = open(['pistol'], g);
    out.second = open(['pistol', 'shotgun'], 'shotgun', 'smg'); // (you have the first already: it's the other you get)
    out.parts = open(['pistol', 'rifle'], null, null, ['acog', 'pmag']);
    return out;
  })()`);
  await pg.close();
  for (const [g, [box, gun, made]] of Object.entries(o)) {
    if (g === 'parts') check(box === 'wcasebox' && made, `a case of parts should have the parts' foam: ${box}`);
    else check(made && box === 'wcasebox_' + gun, `the ${gun} came out of ${box}`);
    if (!['parts', 'second'].includes(g)) check(gun === g, `the case with the ${g} gave you the ${gun}`);
  }
  check(o.second[1] === 'smg', `the second gun of the case should be yours: ${o.second}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${Object.keys(o).length - 2} guns, each out of its own shape; the parts out of theirs`;
}

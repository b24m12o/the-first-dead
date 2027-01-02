/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the bosses have in common once you've got the better of one: put out, buried, stuck or held, it can be hurt, and
// that's when it fights hardest. None of them lies there to be shot.
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { radio } from '../audio/radio.js';

// what a hit takes off it then. F: this time of it ({ t: how long it's been, lost: what it has lost }, of all it has),
// rate: so much at once and so much a second; faster than that and it gets the less, over this much, down to the least:
// however good your gun, there's some of it to go through
export function rated(e, F, dmg, [once, sec, over, least]) {
  const k = clamp(1 - (F.lost - once - sec * F.t) / over, least, 1);
  F.lost += (dmg * k) / e.maxHp;
  return dmg * k;
}
// you've done it to this one before (or beaten it): nothing more to tell you
export const knows = bt => !!((GS.meta.tips || {})[bt] || (GS.meta.trophies || {})[bt]);
export const learnt = bt => ((GS.meta.tips ??= {})[bt] = 1);
// which fight of its it is: Patient Zero, changed, is another one
const lesson = e => (e.mut && e.btype === 'pz' ? 'pz2' : e.btype);
export const knowsIt = e => knows(lesson(e));
export const learntIt = e => learnt(lesson(e));
// you're not told how it's done. Only if you've never done it, and you've been getting nowhere for so long (seconds): it's said then
// on the radio, once, and marked on the things themselves (grave-pits.js, game/magnet.js) till you have
const LOST = 28;
export const needsHelp = e => !knowsIt(e) && (e.dryT || 0) > LOST;
// every frame of the fight (queen.js); how: what there is to say about it
export function gettingNowhere(e, dt, how) {
  if (!how || e.chase || GS.state !== 'play' || knowsIt(e)) return;
  const was = needsHelp(e);
  e.dryT = (e.dryT || 0) + dt;
  if (!was && needsHelp(e)) radio(how, null, 2);
}

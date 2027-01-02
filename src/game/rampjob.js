/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The quarry's job (night 9): bury the dead under the ramp. It was the generator job before, set down anywhere in the
// yard, and you by it for two and a half minutes, with the ramp and its three charges (quarryshot.js) off to one side.
// Here the charges are the job. Most of the dead come up the ramp, and you've to get so many of them under the rock with
// what the quarry men left: shoot them as they come and the ramp is empty when it goes, wait for it to fill and they're
// on you. The rock of one blast holds up the ones behind, so the next catches more.
//  - a charge you didn't need is still yours, for the cars (deeds.js)
//  - done, fewer of them come while you look for fuel at dawn (journey.js)
import { GS } from '../core/gs.js';
import { SHOT } from '../world/layouts.js';
import { finishObjective } from './objective-flow.js';
import { rampLeft, rampOn } from './quarryshot.js';
import { STOPS, stopAt } from './route.js';

export const RAMPJOB = {
  need: 60,
  first: 5, // the first of them so long into the night, s: the foot of the ramp is near, and you've to hear what to do
  crowd: 10, // so many on the ramp before the handle goes down (the rest of the time: FACE.crowd)
  pit: 0.9, // how many come by the ramp (setpieces.js PIT_WAY: most nights just over half)
  rate: 0.55, // they come closer together than on other nights (the time between, against it): a ramp full, then a lull
  rim: 0.15, // and how many packs climb the wall instead (ways-up.js)
  fuel: 0.5, // of the dead that come at dawn
  last: 1.2, // the last blast: so long after it before it's counted, s
};
// is tonight (or the night that's coming) the quarry's, with its charges still in the rock?
export const rampNight = w =>
  !!GS.RUN && !!GS.RUN.journey && !GS.RUN.hm && STOPS[stopAt(w)].id === 'quarry' && !(GS.RUN.shots > 0);
export function newRampJob() {
  GS.spawnT = RAMPJOB.first;
  return { type: 'ramp', x: SHOT.box[0], y: SHOT.box[1], hp: 1, got: 0, need: RAMPJOB.need };
}
export const rampJob = () => (GS.obj && GS.obj.type === 'ramp' && !GS.obj.done ? GS.obj : null);

// so many of them under it (quarryshot.js, as the rock lands)
export function underRock(n) {
  const O = rampJob();
  if (!O) return;
  O.got += n;
  if (O.got < O.need) return;
  GS.RUN.buried = O.got;
  finishObjective(true);
}
export function tickRamp(dt) {
  const O = rampJob();
  if (!O || rampLeft()) return;
  O.end = (O.end ?? RAMPJOB.last) - dt;
  if (O.end <= 0) finishObjective(false, rampWhy());
}
export const rampWhy = () =>
  GS.obj.got ? `Only ${GS.obj.got} of ${GS.obj.need} under the rock` : 'None of them under the rock';
// (54 letters fit)
export function rampText() {
  const O = GS.obj,
    n = rampLeft();
  return `Buried ${O.got} of ${O.need} · ${rampOn()} on the ramp · ${n} blast${n === 1 ? '' : 's'} left`;
}
// the box's sign, this night: how many are on the ramp is what you wait for
export const rampMark = near => {
  const n = rampOn();
  return near
    ? {
        col: n < RAMPJOB.crowd ? '#c8c2b4' : '#ffb35c',
        label: n < RAMPJOB.crowd ? `WAIT · ${n} ON THE RAMP` : `${n} ON THE RAMP`,
      }
    : { col: n < RAMPJOB.crowd ? '#c8c2b4' : '#ffb35c', label: 'BLASTING BOX', on: `STAND HERE · ${n} ON THE RAMP` };
};
export const rampRate = () => (rampJob() ? RAMPJOB.rate : 1);
export const fuelFewer = () => (GS.RUN && GS.RUN.buried ? RAMPJOB.fuel : 1);

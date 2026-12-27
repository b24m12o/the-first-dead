/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The sheet every small picture is painted on (render/atlas.js): each has a place of its own, and there's room left
import { openGame, check } from './lib/harness.mjs';

export const name = 'atlas: every picture has its own place on the sheet, with room to spare';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => { const K = Object.keys(R).filter(k => R[k].u1 && R[k].bk !== undefined), over = []; let foot = 0;
    for (let i = 0; i < K.length; i++) { const a = R[K[i]]; foot = Math.max(foot, a.v1);
      for (let j = i + 1; j < K.length; j++) { const c = R[K[j]]; if (a.u0 < c.u1 && c.u0 < a.u1 && a.v0 < c.v1 && c.v0 < a.v1) over.push(K[i] + '/' + K[j]); } }
    return JSON.stringify({ n: K.length, foot, over }); })()`)
  );
  check(o.n > 300, `the pictures are there: ${o.n}`);
  check(!o.over.length, `painted over each other: ${o.over.slice(0, 8).join(', ')}`);
  check(o.foot < 0.95, `the sheet is nearly full: ${o.foot.toFixed(3)}`);
  check(!errs.length, 'page errors: ' + errs.slice(0, 2).join(' | '));
  return `${o.n} pictures, ${Math.round(o.foot * 100)}% of the sheet`;
}

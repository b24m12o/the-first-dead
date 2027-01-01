/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What things are made of (skin, cloth, steel, bone) is told by six shaders, each knowing only what its own meshes have
// (render/fig3d.js FS). So every mesh in the game is looked through here: whatever part of it has a look of its own, the
// shader that draws it must know that look, or it would quietly come out as plain cloth.
import { readFileSync } from 'node:fs';
import { check, openGame } from './lib/harness.mjs';

export const name = 'mesh parts: each shader knows every part of the meshes it draws';
const KINDS = ['DEAD', 'ODD', 'LIVE', 'GEAR', 'CAR', 'THING'];
// the parts that a shader of this kind knows, by its own text
function known(text, kind) {
  const on = { MAN: KINDS.indexOf(kind) < 4 };
  for (const k of KINDS) on[k] = k === kind;
  const st = [true],
    out = new Set();
  for (const l of text.split('\n')) {
    if (l.startsWith('#if ')) st.push(Function(...Object.keys(on), 'return ' + l.slice(4))(...Object.values(on)));
    else if (l.startsWith('#else')) st.push(!st.pop());
    else if (l.startsWith('#endif')) st.pop();
    else if (st.every(Boolean)) for (const m of l.matchAll(/\bR==(\d+)/g)) out.add(+m[1]);
  }
  return out;
}
export async function run(b) {
  const src = readFileSync(new URL('../src/render/fig3d.js', import.meta.url), 'utf8'),
    text = src.slice(src.indexOf('void matter(int R'), src.indexOf('const KINDS3D')),
    has = Object.fromEntries(KINDS.map(k => [k.toLowerCase(), known(text, k)])),
    any = new Set(Object.values(has).flatMap(s => [...s]));
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 240 && !(await ev('fig3dOn() && Object.keys(FIG.models).length > 560')); i++)
    await pg.waitForTimeout(250);
  const meshes = JSON.parse(
    await ev(`(() => JSON.stringify(Object.keys(FIG.models).map(k => {
      gl.bindVertexArray(FIG.models[k].vao);
      const vb = gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      const d = new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)), r = new Set();
      gl.getBufferSubData(gl.ARRAY_BUFFER, 0, d);
      for (let i = 11; i < d.length; i += 16) r.add(d[i]);
      const thing = /^(v_|st_|pk_|gr_|heave|canl)/.test(k);
      return [k, thing ? (k.startsWith('v_') ? 'car' : 'thing') : groupOf(k, k.includes('+') ? k.split('+')[0] : null).by, [...r]];
    })))()`)
  );
  check(!errs.length, 'errors: ' + errs.slice(0, 2).join(' | '));
  check(meshes.length > 560, `only ${meshes.length} meshes in`);
  // (0 is skin, 99 what's painted corner by corner: plain on whatever has neither)
  const bad = meshes.flatMap(([k, by, rs]) =>
    rs.filter(r => any.has(r) && !has[by].has(r) && r !== 0 && r !== 99).map(r => `${k}: part ${r}, unknown to ${by}`)
  );
  check(!bad.length, bad.slice(0, 6).join('; '));
  await pg.close();
  const n = {};
  for (const [, by] of meshes) n[by] = (n[by] || 0) + 1;
  return `${meshes.length} meshes: ${Object.entries(n)
    .map(q => q.reverse().join(' '))
    .join(', ')}`;
}

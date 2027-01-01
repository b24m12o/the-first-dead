/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Lighter copies of the heavy models, for play (src/render/fig3d.js picks them). Made from the finished corners, so
// every model has them whatever made it, and each is within a hair of the one it came from:
//   name@m  you and your people in play: at the size a figure has on the screen its shape is off by less than half a
//           pixel. The full one is for the title screen and the portraits, where it is seen close
//   name+kit@m  what the dead wear, in play, by the same measure
//   name@s  what throws its shadow: soft, at half the screen's sharpness, and of no colour, so only the outline counts
// And the street's own things, only ever seen at that size, are no finer than that themselves.
//   node tools/mesh/light.mjs   makes them again for the pack as it is (build.mjs does it after every build)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../lib/source.mjs';
import { packMeshes, readMeshes } from './meshpack.mjs';
import { simplify } from './simplify.mjs';

// err: how far off its shape, in units (20 to a metre, about two of the screen's pixels each); bend: how far a corner's hold
// on its bones may shift; edge: the longest side a triangle may get on a thing that bends; from: the fewest triangles
// worth a copy
const MID = { err: 0.16, bend: 0.2, edge: 3.2, from: 2400 },
  WORN = { ...MID, from: 900 },
  PROP = { err: 0.16, bend: 1, edge: 0, from: 2400 },
  SHADE = { err: 0.45, bend: 0.35, edge: 6, from: 900 },
  // (one of the dead: two hundred of them at a time throw one, three times over, by the moon, a lamp and your torch. What
  // err counts is every face's own miss added up, so the outline's still within half a unit, half a pixel of a shadow)
  CROWD = { err: 1, bend: 0.5, edge: 9, from: 900 };
const LIGHT = /@[ms]$/,
  CLOSE = /^(herof?|hand)(\+|$)/, // seen both in play and close
  KIT = /\+/, // what the dead wear
  CAST = /^(st_|v_|hero|hand|pk_|heli|tyre)|\+/,
  STREET = /^(st_|v_burnt)/; // (and the burnt-out cars)

function open(m) {
  const { vb, nv } = { vb: m.vb, nv: m.vb.length / 16 },
    o = { pos: new Float32Array(nv * 3), nrm: new Float32Array(nv * 3), ao: new Float32Array(nv), reg: new Float32Array(nv), col: new Uint16Array(nv), part: new Uint32Array(nv), w: new Float32Array(nv) }; // prettier-ignore
  let bends = false;
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) o.pos[i * 3 + k] = vb.readInt16LE(i * 16 + k * 2) / 256;
    let x = vb.readInt8(i * 16 + 6) / 127,
      y = vb.readInt8(i * 16 + 7) / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * Math.sign(x || 1), (1 - Math.abs(x)) * Math.sign(y || 1)];
    const l = Math.hypot(x, y, z) || 1;
    o.nrm.set([x / l, y / l, z / l], i * 3);
    const w = vb.readUInt8(i * 16 + 10);
    o.w[i] = w / 255;
    if (w < 255) bends = true;
    o.part[i] = vb.readUInt8(i * 16 + 8) * 256 + (w < 255 ? vb.readUInt8(i * 16 + 9) : 255); // (which bones hold it)
    o.reg[i] = vb.readUInt8(i * 16 + 11);
    o.ao[i] = vb.readUInt8(i * 16 + 13) / 255;
    o.col[i] = vb.readUInt16LE(i * 16 + 14);
  }
  return { ...o, idx: m.ix, bends };
}
function lighter(m, K, plain) {
  const o = open(m),
    k = 1 / (m.scale || 1); // (the big ones are modelled small and drawn bigger)
  if (plain) {
    o.reg.fill(0);
    o.ao.fill(1);
  }
  const L = simplify(o, K.err * k, { w: o.w, bend: K.bend, edge: o.bends ? K.edge * k : 0, plain }),
    vb = Buffer.alloc(L.keep.length * 16);
  // (a shadow needs where a corner is and what holds it, nothing else)
  L.keep.forEach((i, j) => {
    m.vb.copy(vb, j * 16, i * 16, i * 16 + (plain ? 6 : 16));
    if (plain) m.vb.copy(vb, j * 16 + 8, i * 16 + 8, i * 16 + 11);
  });
  const { ord: _o, nv: _n, ni: _i, vo: _v, io: _t, ...head } = m;
  return { ...head, vb, ix: new Uint16Array(L.idx) };
}
// models (as readMeshes gives them), with a copy of each that's worth one. had: ones already made from the very same corners
export function withLight(models, had = {}) {
  const out = {},
    say = [];
  for (const [n, m0] of Object.entries(models)) {
    if (LIGHT.test(n)) continue;
    let m = m0;
    if (STREET.test(n) && !m.thin && m.ix.length / 3 >= PROP.from) {
      m = { ...lighter(m, PROP, false), thin: 1 };
      say.push(`${n} ${m0.ix.length / 3} to ${m.ix.length / 3}`);
    }
    out[n] = m;
  }
  for (const [n, m] of Object.entries(out)) {
    if (LIGHT.test(n) || n.includes('@')) continue;
    for (const [tag, from, K, plain, want] of [
      ['@m', m, CLOSE.test(n) ? MID : WORN, false, CLOSE.test(n) || KIT.test(n)],
      ['@s', out[n + '@1'] || m, CAST.test(n) ? SHADE : CROWD, true, CAST.test(n) || !!out[n + '@1']],
    ]) {
      if (!want || from.ix.length / 3 < K.from) continue;
      const L = had[n + tag] || lighter(from, K, plain);
      if (L.ix.length > from.ix.length * 0.75) continue; // (hardly any lighter: not worth its download)
      out[n + tag] = L;
      say.push(`${n}${tag} ${from.ix.length / 3} to ${L.ix.length / 3}`);
    }
  }
  return { models: out, say };
}
export function writeMeshes(models) {
  const pk = JSON.parse(readFileSync(join(ROOT, 'assets/pack.json'), 'utf8')),
    { file, lead } = packMeshes(models),
    hash = createHash('sha256').update(file).digest('hex').slice(0, 8),
    name = `mesh.${hash}.bin`;
  for (const f of readdirSync(join(ROOT, 'assets')))
    if (/^mesh\.[0-9a-f]{8}\.bin$/.test(f)) rmSync(join(ROOT, 'assets', f));
  writeFileSync(join(ROOT, 'assets', name), file);
  pk.mesh = { file: name, n: file.length, lead }; // (lead: down by then, what the title needs)
  writeFileSync(join(ROOT, 'assets/pack.json'), JSON.stringify(pk));
  console.log('wrote assets/' + name, file.length, 'bytes');
}
if (process.argv[1] && process.argv[1].endsWith('light.mjs')) {
  const pk = JSON.parse(readFileSync(join(ROOT, 'assets/pack.json'), 'utf8')),
    { models, say } = withLight(readMeshes(readFileSync(join(ROOT, 'assets', pk.mesh.file))));
  console.log(say.join('\n'));
  writeMeshes(models);
}

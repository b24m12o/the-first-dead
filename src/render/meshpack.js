/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How the 3D models travel (assets/mesh.*.bin): the same numbers the graphics card gets, set out so they pack small.
// Each model's corners one property at a time (all the x, then all the y...), each as its difference from the corner
// before, low bytes apart from high ones; its triangles as how far back each corner was last seen. Nothing is rounded or
// left out: unpackModel gives back the 16 bytes a corner and the 16-bit triangles fig3d.js reads, byte for byte.
// The file, unzipped: the header's length (4 bytes), the header (JSON: { v: 2, first, models }), then model after model in
// the header's order, so each can be used as soon as its own bytes are in. The first of them (first: how many) are what
// the title screen shows. tools/mesh/meshpack.mjs packs them. No imports here: the tool reads this file too.
const sizeOf = m => m.nv * 16 + m.ni * 2;
// one model out of its bytes: { vb: its corners, ix: its triangles }
function unpackModel(src, { nv, ni }) {
  const s16 = new Int16Array(nv * 8),
    vb = new Uint8Array(s16.buffer),
    ix = new Uint16Array(ni);
  let p = 0;
  for (let k = 0; k < 3; k++) {
    let x = 0;
    for (let i = 0; i < nv; i++) {
      const d = src[p + i] | (src[p + nv + i] << 8);
      x += (d >>> 1) ^ -(d & 1);
      s16[i * 8 + k] = x;
    }
    p += nv * 2;
  }
  for (let k = 6; k < 16; k++) {
    let x = 0;
    for (let i = 0, o = k; i < nv; i++, o += 16) vb[o] = x = (x + src[p + i]) & 255;
    p += nv;
  }
  let top = 0;
  for (let i = 0; i < ni; i++) {
    const d = src[p + i] | (src[p + ni + i] << 8);
    ix[i] = top - d;
    if (!d) top++;
  }
  return { vb, ix };
}
// takes the file's unzipped bytes as they come, in pieces of any size, and hands over each model as it's whole:
// model(name, its header entry, its bytes), then first() once the title's are all in. push says how many are in so far
export function meshReader({ model, first }) {
  let buf = new Uint8Array(1 << 20),
    n = 0, // bytes held
    at = 0, // and used
    list = null,
    lead = 0,
    done = 0;
  const has = k => n - at >= k,
    u32 = () => (buf[at] | (buf[at + 1] << 8) | (buf[at + 2] << 16) | (buf[at + 3] << 24)) >>> 0;
  return {
    push(b) {
      if (n + b.length > buf.length) {
        const to = n - at + b.length > buf.length ? new Uint8Array((n - at + b.length) * 2) : buf;
        to.set(buf.subarray(at, n));
        buf = to;
        n -= at;
        at = 0;
      }
      buf.set(b, n);
      n += b.length;
      if (!list) {
        if (!has(4) || !has(4 + u32())) return 0;
        const hl = u32(),
          head = JSON.parse(new TextDecoder().decode(buf.subarray(at + 4, at + 4 + hl)));
        list = Object.entries(head.models);
        lead = head.first || list.length;
        at += 4 + hl;
      }
      while (done < list.length && has(sizeOf(list[done][1]))) {
        const [name, m] = list[done];
        model(name, m, unpackModel(buf.subarray(at, at + sizeOf(m)), m));
        at += sizeOf(m);
        if (++done === lead) first();
      }
      return done;
    },
    whole: () => !!list && done === list.length,
  };
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The asset pack. dist/game.js keeps its heavy pieces out of the script: the 3D pictures, the radio voices, the
// recorded sounds and the band's instruments come from assets/ next to it, listed in pack.json, and each part of the
// game takes over its piece as it arrives. The one-file version has them all built in (window.__DA_DATA). If the
// pack can't be reached the game still starts, with painted characters, synth sounds and a radio of clicks and static.
import { GS } from './gs.js';
import { SBV, gunHD } from '../audio/audio.js';
import { MSN, loadMusic } from '../audio/music.js';
import { BAKE } from '../render/bake.js';
import { shadersIn } from '../render/gl.js';
import { meshFeed } from '../render/fig3d.js';

// what arrived: the pack's version, the 3D pictures (bake), and which of the sound sets came in
export const PACK = {
  v: null,
  bake: window.__DA_DATA ? window.__DA_DATA.bake : undefined,
  ground: window.__DA_DATA ? window.__DA_DATA.ground : undefined, // the ground's surfaces (render/ground.js)
  gun: false,
  mus: false,
  vox: false,
  vox2: false,
  err: '',
  parts: {}, // each download: { size, got, done } (done whether it arrived or failed), for the loading bars
};
const GEAR = ['mesh', 'gun', 'vox', 'mus'];
// how what a night needs is coming along (the 3D figures, the guns, your voice and the radio's, the band): bytes in, bytes
// in all, and whether any is still on its way
export function gearProgress() {
  let got = 0,
    size = 0,
    pend = false;
  for (const k of GEAR) {
    const q = PACK.parts[k];
    if (!q) continue;
    got += Math.min(q.got, q.size);
    size += q.size;
    if (!q.done) pend = true;
  }
  return { got, size, pend, figs: !!(PACK.parts.mesh && !PACK.parts.mesh.done) }; // figs: the 3D models among it
}
// where assets/ is: next to dist/game.js, which records its own address in window.__DA_BASE. Empty in the one-file version
const ASSET_URL = window.__DA_BASE ? window.__DA_BASE.replace(/dist\/$/, 'assets/') : '';
// a heavy file at the commit that first had it (tools/at.mjs), when the game is served from jsDelivr by commit: the
// same bytes every release since, at an address the CDN and the browser already hold. Anything else: next to the game
const AT = window.__DA_AT || {},
  BY_SHA = /(cdn\.jsdelivr\.net\/gh\/[^/@]+\/[^/@]+@)([0-9a-f]{40})\//;
export const assetUrl = (f, base = ASSET_URL, at = AT) =>
  at[f] && BY_SHA.test(base) ? base.replace(BY_SHA, `$1${at[f]}/`) + f : base + f;
// a picture from the pack, on its way
export const picture = src => {
  const p = new Promise((ok, no) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => ok(im);
    im.onerror = no;
    im.src = src;
    setTimeout(no, 60000);
  });
  p.catch(() => {}); // (whoever waits for it hears of it)
  return p;
};
// What came down once is kept by the browser under the file's own name, which has its content's hash in it: opened again,
// or after an update that left it as it was, it's read from there, wherever the page is served from this time (the
// address changes with every version, and to the browser's own cache another address is another file). It's a help and no
// more: without it, or out of room, everything is downloaded as ever
const KEEP = 'the-first-dead',
  kept = f => 'https://kept.invalid/' + f;
const shelf = (async () => (window.__DA_BASE && window.caches ? await caches.open(KEEP) : null))().catch(() => null);
const fromShelf = async f => {
  try {
    const c = await shelf,
      r = c && (await c.match(kept(f)));
    return r || null;
  } catch (e) {
    return null;
  }
};
const toShelf = async (f, chunks) => {
  try {
    const c = await shelf;
    if (c) await c.put(kept(f), new Response(new Blob(chunks)));
  } catch (e) {}
};
// what this version no longer uses goes
async function tidyShelf(names) {
  try {
    const c = await shelf;
    if (c) for (const q of await c.keys()) if (!names.has(q.url.split('/').pop())) await c.delete(q);
  } catch (e) {}
}
const nap = () => new Promise(r => setTimeout(r, 0));
const STILL = 20; // seconds without a byte before a download is given up
// a download, from the commit that first had the file; failing that, from next to the game. It counts its bytes as they
// come in, hands each piece to take(), if given, and is let go only once nothing has come for a while: slow is not
// broken. Tried once more if it breaks off
async function get(f, part = {}, take = null) {
  part.done = false;
  try {
    for (let go = 0; ; go++)
      try {
        return await once(f, part, take && take());
      } catch (e) {
        if (go) throw e;
        await fromNowhere(f);
      }
  } finally {
    part.done = true;
  }
}
// (a kept copy that turned out broken isn't tried twice)
const fromNowhere = async f => {
  try {
    const c = await shelf;
    if (c) await c.delete(kept(f));
  } catch (e) {}
};
async function once(f, part, eat) {
  const c = new AbortController();
  // counted a second at a time, and only while it's the line that's waited for: a page too busy to look, or still taking
  // in what came (a slow machine starting up), isn't a line gone dead
  let quiet = 0,
    busy = false;
  const t = setInterval(() => !busy && ++quiet >= STILL && c.abort(), 1000);
  part.got = 0;
  try {
    let r = await fromShelf(f);
    const had = !!r;
    if (!r && assetUrl(f) !== ASSET_URL + f)
      try {
        r = await fetch(assetUrl(f), { signal: c.signal, mode: 'cors' });
        if (!r.ok) r = null;
      } catch (e) {
        if (c.signal.aborted) throw e;
        r = null;
      }
    if (!r) r = await fetch(ASSET_URL + f, { signal: c.signal, mode: 'cors' });
    if (!r.ok) throw new Error(f + ' ' + r.status);
    const rd = r.body.getReader(),
      chunks = [];
    let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      quiet = 0;
      chunks.push(value);
      n += value.length;
      part.got = n;
      if (eat) {
        busy = true;
        await eat.push(value);
        busy = false;
      }
    }
    clearInterval(t);
    if (eat) await eat.end();
    if (!had) toShelf(f, chunks);
    if (eat) return null;
    const out = new Uint8Array(n);
    let o = 0;
    for (const ch of chunks) {
      out.set(ch, o);
      o += ch.length;
    }
    return out.buffer;
  } finally {
    clearInterval(t);
  }
}
// the models come gzipped (tools/mesh/meshpack.mjs): unzipped here as they come in, as the browser can, and handed on.
// Behind the menu it stops for breath every few milliseconds, so the title keeps moving
function models(ready) {
  const un = new DecompressionStream('gzip'),
    w = un.writable.getWriter(),
    rd = un.readable.getReader(),
    feed = meshFeed(ready);
  const fed = (async () => {
    let t = performance.now();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      feed.push(value);
      if (performance.now() - t > (GS.booted ? 5 : 40)) {
        await nap();
        t = performance.now();
      }
    }
    feed.end();
  })();
  fed.catch(() => {}); // (heard of at the end)
  return {
    push: b => Promise.race([w.write(b), fed]), // (broken data: known at once, not at the end)
    end: async () => {
      await w.close();
      await fed;
    },
  };
}
let packList = null; // pack.json, asked for as the game's script starts
const askPack = () =>
  (packList ??= (async () => {
    const c = new AbortController(),
      t = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(ASSET_URL + 'pack.json', { signal: c.signal, mode: 'cors' });
      if (!r.ok) throw new Error('pack.json ' + r.status);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  })());
// the title's 3D models, in or not coming (figuresIn waits for it)
let figsIn = null;
const listSize = (list, io = 1) => list.reduce((m, e) => Math.max(m, e[io] + e[io + 1]), 0); // io: where each entry keeps its offset (its length follows)
const mb = b => (b / 1048576).toFixed(1);
// what the title needs: how much of it is down, of how much
function titleBytes() {
  let g = 0,
    n = 0;
  for (const k of ['artA', 'artH', 'gm', 'gh', 'gt', 'gn', 'mesh']) {
    const q = PACK.parts[k];
    if (!q) continue;
    const size = (k === 'mesh' && q.lead) || q.size;
    n += size;
    g += Math.min(q.got, size);
  }
  return [g, n];
}
// the loading screen's line, and the light along the name, going by what's down: the first half of it. The shaders are the
// most of the rest
export function titleStep(step) {
  const [g, n] = titleBytes();
  if (n) step(`Loading the town · ${mb(g)} of ${mb(n)} MB`, 0.03 + 0.47 * (g / n));
}
export async function assetsPrep(step) {
  if (!ASSET_URL) return;
  step('Loading the town…', 0.03);
  try {
    const j = await askPack();
    PACK.v = j.v;
    // everything the title shows comes down together: the pictures, the ground, and the 3D models, the title's own first in
    // their file (tools/mesh/meshpack.mjs). The menu waits for those (core/main.js): it used to come up on the old
    // painted figures and change them for the 3D ones in front of you
    const blob = async (f, k, size) => {
      const q = (PACK.parts[k] = { size: size || 0, got: 0, done: false });
      try {
        return URL.createObjectURL(new Blob([await get(f, q)], { type: 'image/avif' }));
      } catch (e) {
        console.warn('The First Dead: a picture came in slowly; trying it directly', e);
        return assetUrl(f);
      }
    };
    let calm = Promise.resolve();
    if (j.ground) {
      const B = j.ground.bytes || {};
      PACK.ground = { pos: j.ground.pos, px: j.ground.px };
      for (const k of ['m', 'h', 't', 'n'])
        (PACK.ground[k] = blob(j.ground[k], 'g' + k, B[k]).then(picture)).catch(() => {}); // (whoever waits for it hears of it)
    }
    if (j.mesh) {
      const q = (PACK.parts.mesh = { size: j.mesh.n, lead: j.mesh.lead, got: 0, done: false });
      figsIn = new Promise(ok => {
        calm = get(j.mesh.file, q, () => models(ok))
          .catch(e => console.warn('The First Dead: no 3D figures this time, the pictures stand in', e))
          .finally(ok);
      });
    }
    const art = [blob(j.bake.a, 'artA', j.bake.an), blob(j.bake.h, 'artH', j.bake.hn)],
      tick = setInterval(() => titleStep(step), 120);
    try {
      const [a, h] = await Promise.all(art);
      PACK.bake = { key: j.bake.key, hs: j.bake.hs, pos: j.bake.pos, a, h };
    } finally {
      clearInterval(tick);
    }
    // the sounds a night needs come in once the models are down (they don't hold up the menu): Start waits for them
    // (ui/loading.js)
    const later = [calm],
      sound = (k, take, why, after = calm) => {
        if (!j[k]) return;
        const q = (PACK.parts[k] = { size: listSize(j[k].list, k.startsWith('vox') ? 3 : 1), got: 0, done: false });
        later.push(
          after
            .then(() => get(j[k].file, q))
            .then(take)
            .catch(e => console.warn('The First Dead: ' + why, e))
        );
      };
    const voices = k => vb => {
      GS.VOX = GS.VOX.concat(j[k].list.map(([id, t, d, o, n, w]) => [id, t, d, vb.slice(o, o + n), w || 'R']));
      PACK[k] = true;
    };
    sound(
      'gun',
      gb => {
        GS.GUNHD = j.gun.list.map(([n, o, l]) => [n, gb.slice(o, o + l)]);
        PACK.gun = true;
        gunHD();
      },
      'full-quality gun sounds unavailable, using the built-in ones'
    ); // the recorded gun set, swapped in as it arrives
    sound('vox', voices('vox'), 'no radio voices this time'); // your voice and Reyes on the radio; until they are in, the radio is clicks and static
    sound(
      'mus',
      mb => {
        GS.MUSHD = j.mus.list.map(([n, o, l, ...x]) => [n, mb.slice(o, o + l), ...x]);
        PACK.mus = true;
        loadMusic();
      },
      'the recorded band is unavailable, playing the synth one'
    );
    // the voices nobody hears in the first minutes (your people, Dr. Hale, and Hawk, who comes on the radio on night 11),
    // behind everything else: nothing waits for them
    sound('vox2', voices('vox2'), 'some of the voices are missing this time', Promise.allSettled(later.slice()));
    Promise.allSettled(later).then(() =>
      tidyShelf(
        new Set([j.bake.a, j.bake.h, ...['mesh', 'gun', 'vox', 'vox2', 'mus'].map(k => j[k] && j[k].file), ...(j.ground ? ['m', 'h', 't', 'n'].map(k => j.ground[k]) : [])]) // prettier-ignore
      )
    );
  } catch (e) {
    PACK.err = String((e && e.message) || e);
    console.warn('The First Dead: the asset pack could not be reached, playing with the built-in basics', e);
  }
}
// the 3D models the title shows, in (or not coming: the download gives up by itself), and every shader built
export async function figuresIn(step) {
  const tick = setInterval(() => titleStep(step), 120);
  try {
    await figsIn;
  } finally {
    clearInterval(tick);
  }
  const t = performance.now();
  let all = 0;
  await shadersIn(n => {
    all = Math.max(all, n);
    if (performance.now() - t > 600)
      step('Setting up your graphics card. It takes longest the first time.', 0.5 + 0.38 * (1 - n / all));
  });
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  if (ASSET_URL)
    askPack().catch(() => {}); // (assetsPrep hears of it)
  else if (window.__DA_DATA && window.__DA_DATA.mesh)
    // the one-file version: the 3D figures' models are built in
    figsIn = new Promise(ok => {
      const b = atob(window.__DA_DATA.mesh),
        u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      const q = models(ok);
      q.push(u)
        .then(q.end)
        .catch(e => console.warn('The First Dead: no 3D figures this time, the pictures stand in', e))
        .finally(ok);
    });
  // type DA_STATUS() in the browser console to see where the art and sounds came from
  window.DA_STATUS = () => ({
    pack: ASSET_URL ? PACK.v || 'unreachable: ' + PACK.err : 'built in',
    art:
      BAKE.diag && BAKE.diag.on ? BAKE.diag.n + ' parts' : 'painted (' + ((BAKE.diag && BAKE.diag.why) || 'none') + ')',
    voices: GS.VOX.length,
    guns: Object.keys(SBV).length,
    band: MSN(),
    download: Object.fromEntries(
      Object.entries(PACK.parts).map(([k, q]) => [k, `${q.got}/${q.size}${q.done ? ' done' : ''}`])
    ),
  });
}

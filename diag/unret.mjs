/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// for now, on this branch only: the same shader without its early returns
const strip = s => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
export function pre(src) { // the #ifs worked out, comments gone
  const D = {}, out = [], st = [];
  for (const l of strip(src).split('\n')) {
    let m;
    if ((m = l.match(/^#define (MAN|CAR|THING) (\d)/))) { D[m[1]] = +m[2]; continue; }
    if ((m = l.match(/^\s*#if (!?)(\w+)/))) { st.push(m[1] ? !D[m[2]] : !!D[m[2]]); continue; }
    if (/^\s*#endif/.test(l)) { st.pop(); continue; }
    if (st.every(Boolean)) out.push(l);
  }
  return out.join('\n').replace('1-MAN', String(1 - D.MAN));
}
const close = (s, i, a, b) => { let d = 0; for (; i < s.length; i++) { if (s[i] === a) d++; if (s[i] === b && !--d) return i; } throw new Error('unclosed'); };
export function stmts(s) {
  const L = []; let i = 0;
  const one = () => {
    while (/\s/.test(s[i] || '')) i++;
    if (i >= s.length) return null;
    const rest = s.slice(i);
    if (/^if\s*\(/.test(rest)) { const a = s.indexOf('(', i), b = close(s, a, '(', ')'); i = b + 1; const then = one(); let els = null; const k = i; while (/\s/.test(s[i] || '')) i++; if (/^else\b/.test(s.slice(i))) { i += 4; els = one(); } else i = k; return { t: 'if', c: s.slice(a, b + 1), then, els }; }
    if (/^for\s*\(/.test(rest)) { const a = s.indexOf('(', i), b = close(s, a, '(', ')'); i = b + 1; return { t: 'for', c: s.slice(a, b + 1), body: one() }; }
    if (s[i] === '{') { const b = close(s, i, '{', '}'); const r = { t: 'block', L: stmts(s.slice(i + 1, b)) }; i = b + 1; return r; }
    const e = s.indexOf(';', i); const r = { t: 's', s: s.slice(i, e + 1) }; i = e + 1; return r;
  };
  for (let q; (q = one()); ) L.push(q);
  return L;
}
const ends = q => q && (q.t === 's' ? /^return\s*;/.test(q.s) : q.t === 'block' ? q.L.length && ends(q.L[q.L.length - 1]) : false);
const has = q => q && (q.t === 's' ? /^return\b/.test(q.s) : q.t === 'block' ? q.L.some(has) : q.t === 'if' ? has(q.then) || has(q.els) : has(q.body));
export function flat(L) { // no returns: what follows one goes into its else
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const q = L[i];
    if (q.t === 's' && /^return\s*;/.test(q.s)) return out;
    if (q.t === 'if' && has(q) ) {
      const rest = L.slice(i + 1), body = q.then.t === 'block' ? q.then.L : [q.then];
      const eb = q.els ? (q.els.t === 'block' ? q.els.L : [q.els]) : [];
      out.push({ t: 'if', c: q.c, then: { t: 'block', L: flat(ends(q.then) ? body : [...body, ...rest]) }, els: { t: 'block', L: flat(ends(q.els) ? eb : [...eb, ...rest]) } });
      return out;
    }
    if (q.t === 'block' && has(q)) { out.push({ t: 'block', L: flat([...q.L, ...L.slice(i + 1)]) }); return out; }
    out.push(q);
  }
  return out;
}
export const str = q => q.t === 's' ? q.s : q.t === 'block' ? '{ ' + q.L.map(str).join(' ') + ' }' : q.t === 'for' ? 'for' + q.c + ' ' + str(q.body) : 'if' + q.c + str(q.then) + (q.els && (q.els.t !== 'block' || q.els.L.length) ? ' else ' + str(q.els) : '');
export function unret(src, name) {
  const h = src.search(new RegExp('^\\w+ ' + name + '\\(', 'm')), a = src.indexOf('{', h), b = close(src, a, '{', '}');
  return src.slice(0, a) + '{\n' + flat(stmts(src.slice(a + 1, b))).map(str).join('\n') + '\n}' + src.slice(b + 1);
}

/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { chromium } from 'playwright';
import { openGame, browser } from '../tests/lib/harness.mjs';
import { readFileSync } from 'node:fs';
const name = process.argv[2], m = await import(`../tests/${name}.test.mjs`);
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required', ...(process.env.EXTRA||'').split(' ').filter(Boolean)] }); b.seed = 1;
const np = b.newPage.bind(b); let cdp;
const t00=Date.now();
b.newPage = async o => { const p = await np(o); cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{interval:2000});await cdp.send('Profiler.start');
 const ev=p.evaluate.bind(p); p.evaluate=async(...a)=>{const t=Date.now(),r=await ev(...a);const d=Date.now()-t;if(d>900)console.log('step',(d/1000).toFixed(1),'at',((t-t00)/1000).toFixed(0),String(a[1]).slice(0,60).replace(/\s+/g,' ')+' … '+String(a[1]).slice(300,380).replace(/\s+/g,' '));return r;};
 const cl=p.close.bind(p); p.close=async()=>{const {profile}=await cdp.send('Profiler.stop');rep(profile);return cl();}; return p; };
function rep(P){const self=new Map(),tot=new Map(),N=new Map(P.nodes.map(n=>[n.id,n])),par=new Map();for(const n of P.nodes)for(const c of n.children||[])par.set(c,n.id);
 const c=new Map();P.samples.forEach((s,i)=>c.set(s,(c.get(s)||0)+(P.timeDeltas[i]||0)));let all=0;
 for(const [id,t] of c){all+=t;const k=n=>n.callFrame.functionName||'(anon '+n.callFrame.lineNumber+')';self.set(k(N.get(id)),(self.get(k(N.get(id)))||0)+t);const seen=new Set();for(let x=id;x;x=par.get(x)){const q=k(N.get(x));if(!seen.has(q)){seen.add(q);tot.set(q,(tot.get(q)||0)+t);}}}
 const top=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,28).map(([k,t])=>k+' '+(t/1e6).toFixed(1)).join(', ');console.log('ALL',(all/1e6).toFixed(1),'\nSELF',top(self),'\nTOTAL',top(tot));}
try{console.log(await m.run(b, process.argv[3]));}catch(e){console.log('ERR',e.message)} await b.close();process.exit();

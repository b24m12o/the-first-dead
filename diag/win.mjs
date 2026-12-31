/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// for now, on this branch only: the first load on Windows, through Direct3D's own shader compiler
import { chromium } from 'playwright';
import { createServer } from 'node:http';import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';import { join, extname } from 'node:path';
const root='build/web/game',out='diag/out',secs=+(process.argv[2]||150);mkdirSync(out,{recursive:true});
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.avif':'image/avif','.mp3':'audio/mpeg'};
const srv=createServer((q,r)=>{const p=join(root,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!existsSync(p)||!statSync(p).isFile()){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':T[extname(p)]||'x/y','Cache-Control':'no-store'});r.end(readFileSync(p));});await new Promise(o=>srv.listen(0,'127.0.0.1',o));
const b=await chromium.launch({channel:'chrome',args:['--headless=new','--use-gl=angle','--use-angle='+(process.env.ANGLE||'d3d11-warp'),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-blink-features=AutomationControlled','--autoplay-policy=no-user-gesture-required']});
const cx=await b.newContext({viewport:{width:960,height:540}});
for(let v=0;v<+(process.env.VISITS||1);v++){
const pg=await cx.newPage();const t0=Date.now(),at=()=>((Date.now()-t0)/1000).toFixed(1).padStart(6);
pg.on('console',m=>/WebGL/.test(m.text())||console.log(at(),'console',m.text().slice(0,260)));pg.on('pageerror',e=>console.log(at(),'ERR',String(e.stack).slice(0,300)));
if(process.env.PROBE)await pg.addInitScript('window.__probe=1');
await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;window.__P=[];window.__ev=[];const now=()=>Math.round(performance.now());
 const oFin=P.finish,oRP=P.readPixels;const W=(k,f)=>{const o=P[k];P[k]=function(...a){const t=performance.now();const r=o.apply(this,a);const d=performance.now()-t;f&&f(this,a,r,d);if(d>60)__ev.push(k+(a[0]&&a[0].__i!==undefined?'#'+a[0].__i:'')+' '+Math.round(d)+'ms@'+now());return r;};};
 W('createProgram',(g,a,r)=>{r.__i=__P.length;__P.push({i:r.__i,sh:[]});r.__o=__P[r.__i];});
 W('attachShader',(g,a)=>{a[0].__o.sh.push(a[1]);});
 W('shaderSource',(g,a)=>{a[0].__s=a[1].length;});
 W('linkProgram',(g,a)=>{const o=a[0].__o;o.t0=now();o.len=o.sh.map(s=>s.__s);const x=g.getExtension('KHR_parallel_shader_compile');const id=setInterval(()=>{if(!x||oGP.call(g,a[0],x.COMPLETION_STATUS_KHR)){o.done=now();clearInterval(id);}},15);});
 const oGP=P.getProgramParameter;for(const k of Object.getOwnPropertyNames(P)){if(['createProgram','attachShader','shaderSource','linkProgram'].includes(k)||typeof Object.getOwnPropertyDescriptor(P,k).value!=='function')continue;W(k);}
 window.__hlsl=()=>{};
 {let last=performance.now();const f=()=>{const n=performance.now();if(n-last>200)__ev.push('GAP '+Math.round(n-last)+'ms@'+Math.round(last));last=n;requestAnimationFrame(f)};requestAnimationFrame(f);}
 if(window.__probe){let cur=null;const up=P.useProgram;P.useProgram=function(p){cur=p;return up.call(this,p)};const px=new Uint8Array(4);
  for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const o=P[k];P[k]=function(...a){if(!cur||cur.__seen>2)return o.apply(this,a);cur.__seen=(cur.__seen||0)+1;const rb=this.getParameter(this.READ_FRAMEBUFFER_BINDING);oFin.call(this);this.getError();const t=performance.now();const r=o.apply(this,a);oFin.call(this);this.getError();const d=performance.now()-t;if(d>40)__ev.push('FIRST#'+cur.__i+'('+cur.__seen+') '+Math.round(d)+'ms');return r;}}}
 new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>250)__ev.push('LONG '+(e.duration|0)+'ms@'+(e.startTime|0))}).observe({entryTypes:['longtask']});});
await pg.goto(`http://127.0.0.1:${srv.address().port}/`,{waitUntil:'commit'});let last='',shot=0,end=0;
while(Date.now()-t0<secs*1000){let q;try{q=JSON.parse(await pg.evaluate(()=>JSON.stringify({ld:document.getElementById('loading')&&!document.getElementById('loading').hidden?document.getElementById('ldStat').textContent.replace(/[\d.]+ of/,'x of'):'-',menu:!!document.getElementById('menu')&&!document.getElementById('menu').hidden,ev:__ev.splice(0)})));}catch(e){console.log(at(),String(e).slice(0,80));continue;}
 const ev=q.ev;delete q.ev;if(ev.length)console.log(at(),'  ',ev.join(' | ').slice(0,3000));const j=JSON.stringify(q);if(j!==last)console.log(at(),j);last=j;
 if(q.menu&&q.ld==='-'&&!end){end=Date.now();}
 if(end&&Date.now()-end>3000)break;await new Promise(o=>setTimeout(o,200));}
await pg.screenshot({type:'jpeg',quality:80,path:`${out}/menu${v}.jpg`,timeout:60000}).catch(e=>console.log('shot',String(e).slice(0,99)));
const P=JSON.parse(await pg.evaluate(()=>JSON.stringify(__P.map(({i,t0,done,len})=>({i,len,t0,ms:done-t0})))));console.log('visit',v,'programs over 150 ms:');for(const p of P.filter(p=>p.ms==null||p.ms>=150))console.log(' ',JSON.stringify(p));console.log('  of',P.length);
if(!v&&process.env.HLSL){const r=await pg.evaluate(()=>{const c=[...document.querySelectorAll('canvas')].map(c=>c.id);const g=document.getElementById('gl').getContext('webgl2'),x=g.getExtension('WEBGL_debug_shaders');return __P.filter(p=>p.len&&p.len.some(l=>l>20000)).map(p=>[p.i,p.sh.map(s=>x?x.getTranslatedShaderSource(s):'none')]);}).catch(e=>[['e',[String(e)]]]);for(const [i,s] of r)s.forEach((t,k)=>writeFileSync(`${out}/p${i}-${k}.hlsl`,t));}
await pg.close();}
await b.close();srv.close();process.exit();

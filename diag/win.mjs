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
const pg=await cx.newPage();const cdp=await cx.newCDPSession(pg);if(process.env.TRACE){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:2000});await cdp.send('Profiler.start');await b.startTracing(pg,{categories:['gpu.angle','gpu','toplevel','disabled-by-default-gpu.service','disabled-by-default-gpu.decoder','__metadata']});}
const t0=Date.now(),at=()=>((Date.now()-t0)/1000).toFixed(1).padStart(6);
pg.on('console',m=>/WebGL/.test(m.text())||console.log(at(),'console',m.text().slice(0,260)));pg.on('pageerror',e=>console.log(at(),'ERR',String(e.stack).slice(0,300)));
if(process.env.PROBE)await pg.addInitScript('window.__probe=1');
await pg.addInitScript(()=>{const P=CanvasRenderingContext2D.prototype;window.__e2=[];for(const k of ['getImageData','drawImage','putImageData','fill','fillRect','stroke','fillText']){const o=P[k];P[k]=function(...a){const t=performance.now(),r=o.apply(this,a),d=performance.now()-t;if(d>60&&window.__ev)__ev.push('2d.'+k+' '+Math.round(d)+'ms@'+Math.round(t));return r;}}});
await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;window.__P=[];window.__ev=[];const now=()=>Math.round(performance.now());
 const oFin=P.finish,oRP=P.readPixels;const W=(k,f)=>{const o=P[k];P[k]=function(...a){const t=performance.now();const r=o.apply(this,a);const d=performance.now()-t;f&&f(this,a,r,d);if(d>60)__ev.push(k+(a[0]&&a[0].__i!==undefined?'#'+a[0].__i:'')+' '+Math.round(d)+'ms@'+now());return r;};};
 W('createProgram',(g,a,r)=>{r.__i=__P.length;__P.push({i:r.__i,sh:[]});r.__o=__P[r.__i];});
 W('attachShader',(g,a)=>{a[0].__o.sh.push(a[1]);});
 W('shaderSource',(g,a)=>{a[0].__s=a[1].length;});
 W('linkProgram',(g,a)=>{const o=a[0].__o;o.t0=now();o.len=o.sh.map(s=>s.__s);const x=g.getExtension('KHR_parallel_shader_compile');const id=setInterval(()=>{if(!x||oGP.call(g,a[0],x.COMPLETION_STATUS_KHR)){o.done=now();clearInterval(id);}},15);});
 const oGP=P.getProgramParameter;for(const k of Object.getOwnPropertyNames(P)){if(['createProgram','attachShader','shaderSource','linkProgram'].includes(k)||typeof Object.getOwnPropertyDescriptor(P,k).value!=='function')continue;W(k);}
 window.__L={};{let cur;const up=P.useProgram;P.useProgram=function(p){cur=p;return up.call(this,p)};for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const o=P[k];P[k]=function(...a){const g=this;if(cur&&(cur.__k||0)<400){cur.__k=(cur.__k||0)+1;let n='';const fb=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING);for(let i=0;i<3;i++)n+=fb&&g.getParameter(g.DRAW_BUFFER0+i)?'1':'-';let at='';for(let i=0;i<6;i++)at+=g.getVertexAttrib(i,g.VERTEX_ATTRIB_ARRAY_ENABLED)?'x':'.';const key='p'+cur.__i+' '+n+' '+at;if(!__L[key])__L[key]=now();}return o.apply(this,a);};}}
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
const P=JSON.parse(await pg.evaluate(()=>JSON.stringify(__P.map(({i,t0,done,len})=>({i,len,t0,ms:done-t0})))));console.log('visit',v,'programs over 150 ms:');for(const p of P.filter(p=>p.ms==null||p.ms>=150))console.log(' ',JSON.stringify(p));console.log('  of',P.length);console.log('FIRST',JSON.stringify(await pg.evaluate(()=>__L)));
if(!v&&process.env.HLSL){const r=await pg.evaluate(()=>{const c=[...document.querySelectorAll('canvas')].map(c=>c.id);const g=document.getElementById('gl').getContext('webgl2'),x=g.getExtension('WEBGL_debug_shaders');return __P.filter(p=>p.len&&p.len.some(l=>l>20000)).map(p=>[p.i,p.sh.map(s=>x?x.getTranslatedShaderSource(s):'none')]);}).catch(e=>[['e',[String(e)]]]);for(const [i,s] of r)s.forEach((t,k)=>writeFileSync(`${out}/p${i}-${k}.hlsl`,t));}
if(process.env.TRACE){const tr=JSON.parse((await b.stopTracing()).toString()).traceEvents,{profile:R}=await cdp.send('Profiler.stop');
 const nm={};for(const e of tr)if(e.name==='thread_name'||e.name==='process_name')nm[e.name[0]+e.pid+(e.name[0]==='t'?':'+e.tid:'')]=e.args.name;const z=tr.reduce((m,e)=>e.ts?Math.min(m,e.ts):m,1e18);
 const L=tr.filter(e=>e.dur>60000&&(e.name==='D3DCompile'||e.dur>400000&&/CrGpuMain/.test(nm['t'+e.pid+':'+e.tid]))).sort((a,b)=>a.ts-b.ts);console.log('TRACE',tr.length);for(const e of L.slice(0,200)){const q=e.args&&e.args.source||'';if(/CommandBuffer|ExecuteDeferred|RunTask|ThreadController/.test(e.name))continue;console.log('  T',((e.ts-z)/1e6).toFixed(2),(e.dur/1e3|0)+'ms',/GpuMain/.test(nm['t'+e.pid+':'+e.tid])?'MAIN':'worker',e.name,q.length,/PS_INPUT/.test(q)?'PS':/VS_OUTPUT/.test(q)?'VS':'',q.slice(0,50000).match(/_u[A-Z]\w+/g)?.filter((x,i,a)=>a.indexOf(x)===i).slice(0,6).join(' ')||JSON.stringify(e.args||{}).slice(0,100));}
 const c=new Map();R.samples.forEach((x,i)=>c.set(x,(c.get(x)||0)+(R.timeDeltas[i]||0)));const N=new Map(R.nodes.map(n=>[n.id,n]));const q=new Map();for(const [i,t] of c){const f=N.get(i).callFrame,k=f.functionName+':'+f.lineNumber+':'+f.columnNumber;q.set(k,(q.get(k)||0)+t);}
 console.log('SELF',[...q].sort((a,b)=>b[1]-a[1]).slice(0,16).map(([k,t])=>k+' '+(t/1e3|0)).join(' | '));}
await pg.close();}
await b.close();srv.close();process.exit();

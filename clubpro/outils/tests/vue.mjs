/* Contrôle du jeu sur PC (Windows, Node 22, Chrome) sans rien installer.
   node vue.mjs <scenario.mjs> <dossier de sortie> [arguments du scénario]
   Le scénario exporte default async ({page,ecrire,args}) => {...}. page(l,h,reglages,avant) ouvre le jeu (avant : code lancé avant lui) :
   ev(code) exécute dans la page, shot(nom) capture l'écran, err liste les erreurs.
   Échec (code 1) si le scénario lève une erreur, écrit « RATÉ », ou si une page a une erreur ou un fichier introuvable.
   Une panne voulue : p.tolere = true. */
import {spawn,spawnSync} from 'node:child_process';import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import os from 'node:os';import {pathToFileURL,fileURLToPath} from 'node:url';
const [sc,out,...args]=process.argv.slice(2),root=process.env.JEU||path.join(path.dirname(fileURLToPath(import.meta.url)),'../..'),T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
/* dossier recréé à chaque image : Windows efface parfois un dossier temporaire encore vide */
const ranger=(n,d)=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,n),d);};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(b);});});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port,prof=fs.mkdtempSync(path.join(os.tmpdir(),'clubpro-'));
const exe=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/google-chrome'].find(f=>f&&fs.existsSync(f));
const ch=spawn(exe,['--headless=new','--remote-debugging-port=0','--user-data-dir='+prof,'--no-first-run','--mute-audio','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[]),'about:blank'],{stdio:'ignore'});
const zz=t=>new Promise(r=>setTimeout(r,t));let code=0,clos=false;const pages=[],dire=console.log;
console.log=(...a)=>{if(a.some(x=>/RATÉ/.test(String(x))))code=1;dire(...a);};
async function fin(){if(clos)return;clos=true;if(process.platform==='win32')spawnSync('taskkill',['/PID',String(ch.pid),'/T','/F']);else ch.kill();srv.close();await zz(400);try{fs.rmSync(prof,{recursive:true,force:true});}catch{}process.exit(code);}
setTimeout(()=>{console.log('DÉLAI DÉPASSÉ');code=2;fin();},+(process.env.DELAI||80)*1000);
let dbg;for(let i=0;i<300&&!dbg;i++){try{dbg=fs.readFileSync(path.join(prof,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{await zz(100);}}
async function page(w=844,h=390,reglages=null,avant=''){const t=await(await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`,{method:'PUT'})).json(),ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const at={},err=[];
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){at[d.id]?.(d);delete at[d.id];}else if(d.method==='Runtime.exceptionThrown')err.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);else if(d.method==='Network.responseReceived'&&d.params.response.status>=400&&d.params.response.url.includes('//127.0.0.1'))err.push('introuvable : '+d.params.response.url);else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error'&&!/^INFO/.test(d.params.args[0]?.value))err.push('console : '+d.params.args.map(a=>a.value||a.description).join(' ').slice(0,300));};
  const c=(method,params={})=>new Promise(r=>{at[++id]=r;ws.send(JSON.stringify({id,method,params}));});
  await c('Runtime.enable');await c('Page.enable');await c('Network.enable');await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true});await c('Emulation.setTouchEmulationEnabled',{enabled:true});
  const ev=async s=>{const d=await c('Runtime.evaluate',{expression:s,awaitPromise:true,returnByValue:true});if(d.result.exceptionDetails)throw new Error((d.result.exceptionDetails.exception?.description||'erreur').slice(0,900));return d.result.result.value;};
  /* au sec sauf demande contraire : un contrôle ne dépend pas du temps tiré au sort */
  if(reglages)reglages={meteo:'sec',...reglages};
  if(reglages)await c('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('clubpro',${JSON.stringify(JSON.stringify(reglages))})`});
  if(avant)await c('Page.addScriptToEvaluateOnNewDocument',{source:avant});
  await c('Page.navigate',{url:`http://127.0.0.1:${port}/`});let ok=false;for(let i=0;i<250&&!ok;i++){ok=await ev("!!window.__g&&!document.getElementById('go').disabled").catch(()=>false);if(!ok)await zz(150);}if(!ok)err.push('le jeu ne démarre pas');
  if(ok&&!reglages)await ev("document.querySelector('#sMeteo [data-v=sec]')?.click();1"); // première visite : même règle
  const p={ev,err,c,ok,attendre:zz,shot:async n=>{const d=await c('Page.captureScreenshot',{format:'jpeg',quality:82});ranger(n+'.jpg',Buffer.from(d.result.data,'base64'));},fermer:()=>c('Page.close')};pages.push(p);return p;}
const ecrire=(n,d)=>ranger(n,String(d).startsWith('data:')?Buffer.from(d.split(',')[1],'base64'):d);
try{await (await import(pathToFileURL(path.resolve(sc)))).default({page,ecrire,args,out});}catch(e){console.log('ÉCHEC',e.message);code=1;}
for(const p of pages)if(p.err.length&&!p.tolere){dire('ÉCHEC, erreurs de la page :',JSON.stringify(p.err).slice(0,900));code=1;}
await fin();

// apprentissage par matchs : à chaque génération, 14 équipes jouent les mêmes 26 matchs contre l'ancienne IA ; les 4 meilleures donnent la suivante
const {Worker,isMainThread,parentPort}=require('worker_threads'),fs=require('fs');
const G={vue:[.5,.25,0,1],tri:[.1,.08,0,.4],anti:[.45,.25,0,1.2],omb:[.45,.25,0,1.2],duo:[.6,.4,0,2],tiers:[.5,.25,0,1],md:[2.2,.5,1,3.6],sag:[1.5,.8,-.5,4],pb:[.08,.03,0,.2],risk:[.38,.08,.2,.6],prog:[.25,.05,.12,.42],off:[.3,.12,.05,.8],shoot:[.027,.01,.008,.07],so:[1.55,.2,1,2.2],so2:[1.3,.2,.8,1.8],hold:[.74,.05,.62,.9],line:[1,1.2,-2,5]},Q=Object.keys(G);
if(!isMainThread){require('/tmp/ecole_sim.js');const S=globalThis.SIM;parentPort.on('message',({id,K,seed})=>{const A=seed%2,w=S.create(seed*13+7,{humanSlot:-1,half:120,level:1,ia:A?[0,1]:[1,0]});for(const k in K)w.tw[A][k]=K[k];const x=[0,0];let p=null,c=[0,0];
 for(let j=0;j<330*120&&w.mode!=='end';j++){S.step(w,{mx:0,mz:0},1/120);for(const e of w.events)if(e.type==='kick'&&e.kind==='shot')x[e.p.team]+=S.xg(e.p.team,e.p.x,e.p.z);w.events.length=0;const o=w.owner;if(o&&S.vOf(o.team,o.z)>52)c[o.team]+=1/120;}
 parentPort.postMessage({id,f:.45*(w.score[A]-w.score[1-A])+(x[A]-x[1-A])+.02*(c[A]-c[1-A]),g:w.score[A]-w.score[1-A]});});return;}
const W=[0,1].map(()=>new Worker(__filename)),run=J=>new Promise(R=>{let i=0,d=0;const out=[];const nx=k=>{if(i<J.length)W[k].postMessage({id:i,...J[i++]});};W.forEach((q,k)=>{q.removeAllListeners('message');q.on('message',m=>{out[m.id]=m;if(++d===J.length)R(out);else nx(k);});nx(k);});});
const gs=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283*Math.random());
(async()=>{let mu=Q.map(k=>G[k][0]),sg=Q.map(k=>G[k][1]);const P=14,M=24;for(let gen=0;gen<4;gen++){const pop=[mu.slice()];while(pop.length<P)pop.push(mu.map((m,i)=>Math.min(G[Q[i]][3],Math.max(G[Q[i]][2],m+sg[i]*gs()))));
 const J=[];pop.forEach(v=>{const K=Object.fromEntries(Q.map((k,i)=>[k,v[i]]));for(let s=0;s<M;s++)J.push({K,seed:gen*1000+s});});const o=await run(J),F=pop.map((v,i)=>[o.slice(i*M,i*M+M).reduce((a,b)=>a+b.f,0)/M,v,o.slice(i*M,i*M+M).reduce((a,b)=>a+b.g,0)/M]).sort((a,b)=>b[0]-a[0]),E=F.slice(0,4);
 mu=mu.map((m,i)=>.35*m+.65*E.reduce((a,e)=>a+e[1][i],0)/4);sg=sg.map((x,i)=>Math.max(.25*G[Q[i]][1],.5*x+.5*Math.sqrt(E.reduce((a,e)=>a+(e[1][i]-mu[i])**2,0)/4)));
 fs.appendFileSync('/tmp/ecole.txt','gen '+gen+' meilleurs '+E.map(e=>e[0].toFixed(2)+' ('+e[2].toFixed(2)+')').join(' ')+' moyenne '+(F.reduce((a,b)=>a+b[0],0)/P).toFixed(2)+'\n'+JSON.stringify(Object.fromEntries(Q.map((k,i)=>[k,+mu[i].toFixed(3)])))+'\n');}
 process.exit();})();

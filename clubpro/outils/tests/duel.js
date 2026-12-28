// nouvelle IA (ia=1) contre ancienne (ia=0), côtés alternés. args : fichier, n, réglages JSON, graine
require(process.argv[2]);const S=globalThis.SIM,N=+process.argv[3]||40,K=JSON.parse(process.argv[4]||'{}'),sd=+process.argv[5]||0,foe=process.argv[6]?JSON.parse(process.argv[6]):null;
let r=[0,0],sh=[0,0],pos=[0,0],pt=[0,0,0],xg=[0,0],pa=[0,0],ok=[0,0],nf=0;const t0=Date.now();
for(let i=0;i<N;i++){const A=i%2,w=S.create(sd+1+i*13,{humanSlot:-1,half:120,level:1,ia:A?[foe?1:0,1]:[1,foe?1:0]});for(const k in K)w.tw[A][k]=K[k];if(foe)for(const k in foe)w.tw[1-A][k]=foe[k];let p=null;
 for(let j=0;j<400*120&&w.mode!=='end';j++){S.step(w,{mx:0,mz:0},1/120);for(const e of w.events){if(e.type==='kick'){if(e.kind==='shot')xg[e.p.team^A]+=S.xg(e.p.team,e.p.x,e.p.z);if(e.kind==='pass'){p=e.p.team;pa[p^A]++;}}}w.events.length=0;if(p!==null&&w.owner){if(w.owner.team===p)ok[p^A]++;p=null;}}
 if(w.mode!=='end')nf++;const a=w.score[A],b=w.score[1-A];r[0]+=a;r[1]+=b;pt[a>b?0:a<b?2:1]++;for(const t of[0,1]){sh[t^A]+=w.shots[t];pos[t^A]+=w.poss[t];}}
const f=x=>(x/N).toFixed(2);console.log(JSON.stringify(K),'V-N-D',pt.join('-'),'buts',f(r[0]),f(r[1]),'tirs',f(sh[0]),f(sh[1]),'xG',f(xg[0]),f(xg[1]),'poss',(100*pos[0]/(pos[0]+pos[1])).toFixed(0)+'%','passes',(100*ok[0]/pa[0]).toFixed(0)+'%/'+(100*ok[1]/pa[1]).toFixed(0)+'%',f(pa[0]),f(pa[1]),'nf',nf,((Date.now()-t0)/N/1000).toFixed(2)+'s');

// compte les gestes sur N matchs ; graines paires de [a,b[
require(process.argv[2]);const S=globalThis.SIM,DT=1/120,a=+process.argv[3],b=+process.argv[4],r={n:0};let bug=0;
for(let s=a;s<b;s++){const w=S.create(s*17,{humanSlot:-1,half:120,level:1});r.n++;for(let i=0;i<500*120&&w.mode!=='end';i++){S.step(w,{mx:0,mz:0},DT);for(const e of w.events){const k=e.type+(e.k?':'+e.k:'');if(/acro|^but|parade|^arret|faute|tacle|^tete/.test(k))r[k]=(r[k]||0)+1;}w.events.length=0;if(!isFinite(w.ball.x+w.ball.y+w.ball.z))bug++;}if(w.mode!=='end')bug++;r.tirs=(r.tirs||0)+w.shots[0]+w.shots[1];r.cadres=(r.cadres||0)+w.onTarget[0]+w.onTarget[1];}
console.log(JSON.stringify(r),'anomalies',bug);

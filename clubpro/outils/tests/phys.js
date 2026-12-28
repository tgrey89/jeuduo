/* mesure des anomalies : changements de vitesse du ballon loin de tout corps, ballon à travers un corps, joueurs l'un dans l'autre, à-coups */
require(process.argv[2]||'/home/claude/proclub/sim.js');const S=globalThis.SIM,DT=1/120,N=+(process.argv[3]||10);
let min=0,loin=[],trav=0,trE={},pen=0,penS=0,acc=0,jump=0,pairs=0,ovMax=0,down=0,evs={};
for(let sd=1;sd<=N;sd++){const w=S.create(sd*31,{humanSlot:-1,half:120,level:sd%3});let inside=new Map();
 for(let i=0;i<260*120&&w.mode!=='end';i++){const b=w.ball,o={x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz},ow=w.owner,m=w.mode,P0=w.players.map(p=>[p.x,p.z,p.vx,p.vz]);
  S.step(w,{mx:0,mz:0},DT);for(const e of w.events)evs[e.type]=(evs[e.type]||0)+1;const kick=w.events.some(e=>/kick|poteau|barre|restart/.test(e.type));w.events.length=0;
  if(m!=='play'||w.mode!=='play')continue;min+=DT/60;
  const dv=Math.hypot(b.vx-o.vx,b.vz-o.vz);
  if(!ow&&!kick&&dv>2.2&&!(o.vy<-1&&b.vy>0&&o.y<.25&&dv<8&&Math.abs(b.vx*o.vz-b.vz*o.vx)<1e-6*(1+dv))){let d=9;for(const p of w.players){const l=Math.hypot(b.x-p.x,b.z-p.z);let g=l;if(p.dv)g=0;d=Math.min(d,g);}loin.push(d);}
  if(!ow&&!w.owner)for(const p of w.players){if(p.dv)continue;const d=Math.hypot(b.x-p.x,b.z-p.z),k=p;if(d<.2&&b.y<1.7&&p!==w.lastKicker){if(!inside.has(k))inside.set(k,1);}else if(inside.has(k)){inside.delete(k);if(d<.6&&dv<2){trav++;}}}
  for(let a=0;a<16;a++){const p=w.players[a],q=P0[a],ju=Math.hypot(p.x-q[0]-p.vx*DT,p.z-q[1]-p.vz*DT);if(!p.dv&&ju>.03)jump++;if(!p.dv&&p.commitT<=0&&Math.hypot(p.vx-q[2],p.vz-q[3])>1.2)acc++;
   for(let c=a+1;c<16;c++){const r=w.players[c],d=Math.hypot(p.x-r.x,p.z-r.z);if(d<.5)pen++;if(d<.4)penS++;if(d<.75)pairs++;}}
 }}
loin.sort((a,b)=>a-b);const q=x=>loin.length?loin[Math.floor(x*(loin.length-1))].toFixed(2):'-';
console.log('min',min.toFixed(0),'| chocs ballon /min',(loin.length/min).toFixed(1),'dist médiane',q(.5),'p90',q(.9),'>0,45 m :',(loin.filter(x=>x>.45).length/min).toFixed(1),'/min | traversées /min',(trav/min).toFixed(2),'| chevauch. <.5 (s/min)',(pen*DT/min).toFixed(2),'<.4',(penS*DT/min).toFixed(2),'proches',(pairs*DT/min).toFixed(1),'| sauts de position /min',(jump/min).toFixed(1),'sauts de vitesse /min',(acc/min).toFixed(1));
console.log(JSON.stringify(evs));

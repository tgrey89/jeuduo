const ST={};require(process.argv[2]);const S=globalThis.SIM,DT=1/120;let tent=0,gagne=0,vol=0,dur=0,n=12;
for(let sd=1;sd<=n;sd++){const w=S.create(sd*13,{humanSlot:4,half:120,level:1,offside:true}),h=w.human;let cd=0;
 for(let i=0;i<600*120&&w.mode!=='end';i++){let inp={mx:0,mz:0};cd-=DT;const b=w.ball,o=w.owner;
  if(o&&o.team===1&&!o.hands){dur+=DT;const tx=b.x+b.vx*.25-h.x,tz=b.z+b.vz*.25-h.z,d=Math.hypot(tx,tz)||1;inp={mx:tx/d,mz:tz/d,sprint:d>5};if(Math.hypot(b.x-h.x,b.z-h.z)<1.35&&cd<=0&&w.mode==='play'){w.cmd={type:'poke',power:0,ax:tx/d,az:tz/d,ttl:.4};cd=.7;tent++;}}
  else if(o===h&&!w.cmd&&w.mode==='play')w.cmd={type:'pass',power:.2,ax:0,az:S.ATT[0],ttl:.5};
  S.step(w,inp,DT);for(const e of w.events)ST[e.type]=(ST[e.type]||0)+1;if(h.stag>0)ST.stagS=(ST.stagS||0)+DT;if(w.owner===h)ST.moi=(ST.moi||0)+DT;if(o&&o.team===1&&!o.hands){const d=Math.hypot(b.x-h.x,b.z-h.z);if(d<3)ST.pres=(ST.pres||0)+DT;}w.events.length=0;}
 gagne+=w.hs.tackles;}
console.log((dur/n).toFixed(0)+' s adverse',ST,'tacles tentés/match',(tent/n).toFixed(1),'gagnés',(gagne/n).toFixed(1),(100*gagne/tent).toFixed(0)+'%');

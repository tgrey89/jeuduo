require('/home/claude/proclub/sim.js');const S=globalThis.SIM,P=S.P||{GW:6,GH:2.1,HL:35,R:.11};let n={poteau:0,barre:0,but:0,autre:0},V=[],bad=0,tr=0;
for(let i=0;i<3000;i++){const w=S.create(i+1,{humanSlot:-1,half:900});w.restart=null;w.mode='play';w.owner=null;w.players.forEach(p=>{p.x=20;p.z=0;p.recoverT=99;});const b=w.ball,sg=i%2?1:-1;const tx=(i%3?sg*(3.06+(Math.random()-.5)*.5):(Math.random()-.5)*5.5),ty=i%3?Math.random()*1.9:2.16+(Math.random()-.5)*.4;
 b.x=tx-(Math.random()-.5)*8;b.z=27;b.y=.11;const T=.36;b.vz=8/T;b.vx=(tx-b.x)/T;b.vy=(ty-b.y)/T+4.905*T;b.spin=0;b.top=0;w.kickId++;let hit='';
 for(let k=0;k<200;k++){const v0=Math.hypot(b.vx,b.vy,b.vz);S.step(w,{mx:0,mz:0},1/120);for(const e of w.events)if(e.type in n&&!hit){hit=e.type;if(e.type!=='but'){const v1=Math.hypot(b.vx,b.vy,b.vz);V.push(v1/v0);}}w.events.length=0;if(!Number.isFinite(b.x+b.y+b.z))bad++;if(hit==='but'&&(b.z>35+2||Math.abs(b.x)>3.12&&b.z>35.2))tr++;if(w.mode==='restart')break;}
 n[hit||'autre']++;}
V.sort((a,b)=>a-b);console.log(n,'vitesse gardée au montant',V[0].toFixed(2),V[V.length>>1].toFixed(2),V.at(-1).toFixed(2),'NaN',bad,'hors filet (images)',tr);

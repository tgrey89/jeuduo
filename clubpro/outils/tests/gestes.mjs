/* Film des gestes dans le vrai match : situation posée, simulation et affichage du jeu, dix images par ligne.
   node vue.mjs gestes.mjs <sortie> <cas,cas,...> [angle en degrés] [numéro du joueur 0-15 pour les gestes de champ]
   Mesures par ligne : écart gants-ballon au contact, point le plus bas du corps, plus forte flexion. */
export default async({page,ecrire,args})=>{const [cas,ang='40',qui='6']=args,p=await page(700,500);
  const d=await p.ev(`(()=>{const G=__g,R=G.R,W=R.domElement,R0=R.render,c=G.cam3.clone();window.__hold=1;R.render=()=>{};const N=250,NB=10,L='${cas}'.split(','),o=document.createElement('canvas'),out=[];o.width=N*NB;o.height=N*L.length;const g=o.getContext('2d');g.font='14px sans-serif';
   const V=c.position.clone(),V2=V.clone(),tir=(x,y,t)=>({tir:1,x,y,t});
   const C={sol:tir(2.1,.2,.55),solg:tir(-2.1,.2,.55),pres:tir(.9,.35,.5),mi:tir(1.9,.85,.5),mig:tir(-1.9,.85,.5),buste:tir(1.8,1.3,.5),haut:tir(1.9,2.0,.55),hautg:tir(-1.9,2.0,.55),face:tir(.1,1.2,.5),facebas:tir(.1,.2,.5),tete:tir(.2,2.1,.5),
    tacle:{champ:1,t:1.6},retourne:{champ:1,t:1.75,fin:.33},plongeante:{champ:1,t:1.8,fin:.32},volee:{champ:1,t:.8},chute:{champ:1,t:2.3},poitrine:{champ:1,t:.7}};
   L.forEach((n,r)=>{const k=C[n];G.start(null);const w=G.w;for(let i=0;i<130;i++)G.tick(1/60);R.setPixelRatio(1);R.setSize(N,N,false);const b=w.ball,F=G.figs(),P=w.players;w.mode='play';w.restart=null;w.owner=null;w.passTarget=null;w.passFrom=null;w.cmd=null;
    P.forEach((q,i)=>{q.x=(i%2?-1:1)*19;q.z=(i-8)*.7;q.vx=q.vz=0;q.acro=q.dv=null;q.commitT=q.recoverT=q.fallT=q.jumpT=q.kickCd=0;q.acK=1e9;});
    let j,at=0;const T=0,s=w.dir,gz=SIM.ATT[0]*35;
    if(k.tir){j=P.findIndex(q=>q.line==='G'&&q.team===1);const q=P[j],z0=gz-Math.sign(gz)*12;q.x=0;q.z=gz-Math.sign(gz)*.8;q.fx=0;q.fz=-Math.sign(gz);F[j].yaw=Math.atan2(q.fx,q.fz);b.x=0;b.y=.12;b.z=z0;for(let i=0;i<20;i++)G.tick(1/60);w.mode='play';w.owner=null;q.x=0;
      b.x=0;b.y=.3;b.z=z0;const D=Math.abs(q.z-z0),t=k.t;b.vz=(q.z-z0)/t*1.05;b.vx=k.x/t*1.03;b.vy=(k.y-.3)/t+4.9*t;b.spin=b.top=0;w.shotLive=true;w.shotTeam=0;w.shotBy=P[6];w.lastKicker=P[6];w.lastTouchTeam=0;w.kickId++;at=k.t-.25;}
    else{j=+'${qui}';const q=P[j],z0=gz-Math.sign(gz)*9,sg=Math.sign(gz);q.x=0;q.z=z0;q.acK=-1;
      if(n==='tacle'){q.fx=0;q.fz=sg;F[j].yaw=Math.atan2(0,sg);q.vz=5*sg;b.x=3;b.z=z0;b.y=.11;b.vx=b.vy=b.vz=0;}
      if(n==='retourne'){q.fx=0;q.fz=-sg;F[j].yaw=Math.atan2(0,-sg);b.x=0;b.z=z0-.25*sg;b.y=3.6;b.vx=.0;b.vy=-3.4;b.vz=0;q.acro={k:n,t:0,T:.33,D:1.6,x0:0,z0,cx:0,cz:z0,bx:0,by:0,bz:0,dy:0,fait:false,c:null};q.fx=0;q.fz=-sg;}
      if(n==='plongeante'){q.fx=0;q.fz=sg;F[j].yaw=Math.atan2(0,sg);q.vz=6*sg;const cz=z0+2.1*sg;b.x=-4;b.z=cz+SIM.ACRO.plongeante.av*sg;b.vx=4/.32;b.vz=0;b.vy=0;b.y=1.08+4.9*.32*.32;q.acro={k:n,t:0,T:.32,D:1.7,x0:0,z0,cx:0,cz,bx:0,by:0,bz:0,dy:0,fait:false,c:null};q.vz=2.1/.32*sg;}
      if(n==='volee'){q.fx=0;q.fz=sg;F[j].yaw=Math.atan2(0,sg);b.x=.3;b.z=z0+.7*sg;b.y=.95;b.vx=b.vy=b.vz=0;w.events.push({type:'windup',p:q,kind:'shot',T:.16,mirror:false});}
      if(n==='chute'){q.fx=0;q.fz=sg;F[j].yaw=Math.atan2(0,sg);q.vz=5*sg;q.fallT=2.2;q.recoverT=2;b.x=8;b.z=0;b.y=.11;}
      if(n==='poitrine'){q.fx=0;q.fz=sg;F[j].yaw=Math.atan2(0,sg);q.chestT=.6;b.x=0;b.y=1.3;b.z=z0+.3*sg;b.vx=b.vy=b.vz=0;}}
    const q=P[j],f=F[j];if(n==='tacle'){q.commitT=.5;q.cx=0;q.cz=q.z+4*Math.sign(gz);q.vz=6.8*Math.sign(gz);}
    if(q.acro){const a=q.acro,B={...b};for(let i=0;i<Math.round(a.T*120);i++){B.vy-=9.81/120;B.x+=B.vx/120;B.y+=B.vy/120;B.z+=B.vz/120;}a.bx=B.x;a.by=B.y;a.bz=B.z;}
    let best=9,bas=9,basN='',ec=0,pli=0,col=0,evn=[],dvv='';const tot=k.tir?1.9:k.t,n0=Math.round(at*60),nf=Math.round(tot*60);
    for(let i=0;i<nf;i++){f.detail(true);const E=w.events.length;G.tick(1/60);
      f.root.updateMatrixWorld(true);if(q.dv&&!dvv)dvv=q.dv.type+(q.dv.gc??'');
      const pt=m=>f.bn[m].getWorldPosition(V2.clone());for(const m of['LeftHand','RightHand']){const h=pt(m);if(k.tir)best=Math.min(best,h.distanceTo(V.set(b.x,b.y,b.z)));}
      if(n==='retourne')for(const m of['LeftToeBase','RightToeBase'])best=Math.min(best,pt(m).distanceTo(V.set(b.x,b.y,b.z)));if(n==='plongeante')best=Math.min(best,pt('Head').distanceTo(V.set(b.x,b.y,b.z)));
      for(const m of['Hips','Spine2','Head','LeftHand','RightHand','LeftLeg','RightLeg','LeftFoot','RightFoot']){const y=pt(m).y;if(y<bas){bas=y;basN=m+' à '+(i/60).toFixed(2);}}if(q.dv&&q.dv.ph===0&&q.dv.t>q.dv.D*.8){let r=9;for(const S of['Left','Right']){const h=pt(S+'Hand'),e=pt(S+'ForeArm');h.addScaledVector(h.clone().sub(e).normalize(),.09);r=Math.min(r,Math.hypot(h.x-q.x-q.dv.hx,h.y-q.dv.hy));}if(r>ec)ec=r;}if(q.acro&&q.acro.fait&&!ec){const a=q.acro;ec=Math.min(...(n==='retourne'?['LeftToeBase','RightToeBase']:['Head']).map(m=>pt(m).distanceTo(V.set(a.bx,a.by,a.bz))));}for(const m of['LeftLeg','RightLeg','LeftForeArm','RightForeArm'])pli=Math.max(pli,2*Math.acos(Math.min(1,Math.abs(f.bn[m].quaternion.w)))*57.3);
      const want=n0+col*(nf-1-n0)/(NB-1);if(col<NB&&i>=want-.01){const a=f.yaw+${ang}*Math.PI/180;c.fov=26;c.aspect=1;c.updateProjectionMatrix();const cx=q.x+(q.dv?q.dv.gx:0);c.position.set(cx+Math.sin(a)*6.2,1.7,q.z+Math.cos(a)*6.2);c.lookAt(cx,.95,q.z);R0.call(R,G.scene,c);g.drawImage(W,col*N,r*N,N,N);g.fillStyle='#fff';g.fillText(n+' '+(i/60).toFixed(2)+(f.act?' '+f.act.nom:'')+(q.dv?' '+f.s.pg.cl+' '+q.dv.ph:''),col*N+5,r*N+16);col++;}}
    out.push(n+' : distance mini '+best.toFixed(2)+' m, point bas '+bas.toFixed(3)+' m ('+basN+'), gants/calcul '+ec.toFixed(2)+' m, pli max '+pli.toFixed(0)+'°, but '+w.score.join('-')+' '+dvv);});
   return [o.toDataURL('image/jpeg',.85),out.join('\\n')];})()`);
  ecrire('gestes.jpg',d[0]);console.log(d[1]);console.log('erreurs',JSON.stringify(p.err));};

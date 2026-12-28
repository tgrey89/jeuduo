/* Planche des clips : une ligne par clip, huit instants (vue de 3/4), ou quatre angles à un instant.
   node vue.mjs clips.mjs <sortie> <nom,nom,...> [angle|tour] [part du clip pour tour] [f : femme] */
export default async({page,ecrire,args})=>{const [noms,mode='35',part='',sexe='m']=args,p=await page(600,600,sexe==='f'?{mix:'f'}:null);
  const d=await p.ev(`(()=>{const G=__g,R=G.R,W=R.domElement,R0=R.render,c=G.cam3.clone();window.__hold=1;R.render=()=>{};G.start(null);for(let i=0;i<20;i++)G.tick(1/60);const N=230;R.setPixelRatio(1);R.setSize(N,N,false);
   const F=G.figs(),P=G.w.players,gi=P.findIndex(p=>p.line==='G'),fi=P.findIndex((p,i)=>p.line!=='G'&&!p.isHuman&&(('${sexe}'==='f')===(F[i].char[0]==='f')));if(fi<0)throw new Error('pas de joueuse');F.forEach(q=>q.root.position.set(0,-50,0));
   const L='${noms}'.split(','),K=${mode==='tour'?8:8},o=document.createElement('canvas');o.width=N*K;o.height=N*L.length;const g=o.getContext('2d');g.font='13px sans-serif';
   L.forEach((n,r)=>{const f=F[n.startsWith('g_')?gi:fi];f.detail(true);f.yaw=0;f.wm=0;const b={x:0,z:0,vx:0,vz:0,fx:0,fz:1,lookX:0,lookZ:4};f.act=null;for(let q=0;q<10;q++)f.update({...b},1/60);
    for(let k=0;k<K;k++){f.play(n,0,false);if(!f.act)throw new Error('clip absent '+n);const D=f.act.c.dur,ct=f.act.c.contact,tour='${mode}'==='tour',t=tour?${part||'-1'}*D>=0?${part||0}*D:ct:k/(K-1)*(D-.02);for(let i=3;i>=0;i--){f.act=f.act||{};f.play(n,0,false);f.act.t=Math.max(0,t-i/60-1/60);f.act.w=1;f.update({...b},1/60);}
     f.root.updateMatrixWorld(true);const a=(tour?k*45:+'${mode==='tour'?0:mode}')*Math.PI/180;c.fov=26;c.aspect=1;c.updateProjectionMatrix();c.position.set(Math.sin(a)*5.6,1.5,Math.cos(a)*5.6);c.lookAt(0,.85,0);R0.call(R,G.scene,c);g.drawImage(W,k*N,r*N,N,N);g.fillStyle='#fff';g.fillText(n+' '+(tour?k*45+'°':t.toFixed(2)+' s')+(Math.abs(t-ct)<D/14?' contact':''),k*N+5,r*N+15);}
    f.act=null;f.root.position.set(0,-50,0);});return o.toDataURL('image/jpeg',.86);})()`);
  ecrire('clips.jpg',d);console.log('erreurs',JSON.stringify(p.err));};

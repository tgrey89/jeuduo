/* Tenue sur tous les gabarits : mesure (peau qui perce, tissu retourné ou étiré) et planches. args : nom [liste base]
   node vue.mjs tenue.mjs <sortie>. Verdict : au plus ETIREES_MAX mailles étirées par corps (80 à 400 en v95 : manches déchirées),
   et un maillot qui ne dépasse pas la poitrine de plus de VENTRE_MAX_CM au ventre (7 cm en v98 : poche sous le ventre). */
const ETIREES_MAX = 60;
const VENTRE_MAX_CM = 4;
async function film(bases){
const G=window.__g,R=G.R;window.__hold=1;let s=7;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;G.visite('moi','jour');for(let i=0;i<12;i++)G.tick(1/60);
const T=await import('three');const {Figure}=await import('./jeu/joueurs/figure.js');const {geo}=await import('./jeu/joueurs/corps.js');const {D,BI}=await import('./jeu/joueurs/donnees.js');
const {gabarit}=await import('./jeu/joueurs/corpulence.js');const RC=await import('./jeu/reglages/corps.js');const HS=RC.CORPS_SILHOUETTE.HS,{OURLET}=await import('./jeu/joueurs/calculs.js');
let VF=null;{const e=await import('./jeu/joueurs/tete.js');for(let i=0;i<200&&!e.autre(0);i++)await new Promise(r=>setTimeout(r,100));for(let i=0;i<16;i++){const v=e.autre(i);if(v&&v.h==='f'){VF=v;break}}}const F=G.figs();F.forEach(q=>q.root.position.set(0,-50,0));window.__KIT=(await import('./jeu/partie/tenues.js')).KIT;const modele=F[1];
const L=230,H=430,vues=[20,-90,180];R.setPixelRatio(1);
const cam=G.cam3.clone();Object.assign(cam,{fov:21,aspect:L/H});cam.updateProjectionMatrix();
const sc2=new T.Scene();sc2.background=new T.Color(0,0,0);
const mk=c=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:2});
const dev=new T.MeshBasicMaterial({color:0x00ff00,toneMapped:false,side:0}),der=new T.MeshBasicMaterial({color:0x0000ff,toneMapped:false,side:1}),peau=mk();
const RT=new T.WebGLRenderTarget(L*2,H*2),px=new Uint8Array(L*2*H*2*4);
const res=[],pl={};
const ref=geo('a_s','kit');
const larete=(g)=>{const P=g.attributes.position.array,I=ref.index.array,o=new Float32Array(I.length);for(let t=0;t<I.length;t++){const a=I[t],b=I[t%3===2?t-2:t+1];o[t]=Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2])}return o};
const A0=larete(ref);
for(const b of bases){
 const c=document.createElement('canvas');c.width=L*3*3;c.height=H*2;const g2=c.getContext('2d');let col=0;
 for(const w of [-1,0,1]){
  const [ch,bu]=b.split('_');
  const f=new Figure({char:ch,visage:ch==='f'?VF:null,corpulence:w,kit:{...window.__KIT[0],small:true,boots:'#15171b',number:9,name:'TEST'},hair:[.1,.08,.06],mv:{build:bu,cad:1,arm:1,lean:0},profil:'finisseur'});
  G.scene.add(f.root);f.detail(true);
  const kg=f.hi,A1=larete(kg);let et=0,mx=0;const U=kg.attributes.uv.array,I=ref.index.array,Pk=kg.attributes.position.array,lieu={};
  for(let t=0;t<I.length;t++){const i=I[t];if(!((U[i*2]<.715&&U[i*2+1]>.59)||(U[i*2]<.8&&U[i*2+1]<.585&&!(U[i*2+1]<.31&&U[i*2]>.69))))continue;if(A1[t]>.022&&A1[t]>2.2*A0[t]){et++;mx=Math.max(mx,A1[t]);const y=Pk[i*3+1].toFixed(1);lieu[y]=(lieu[y]||0)+1}}
  const sg=f.peauG,n=sg.attributes.position.count,C=new Float32Array(n*3),J=D.h.chars[gabarit(b,w,geo)].joints,P=sg.attributes.position.array,ji=sg.attributes.skinIndex.array;
  for(let i=0;i<n;i++){const nom=D.h.bones[ji[i*4]];let cache=/Hips|Spine/.test(nom)&&P[i*3+1]<J[BI('LeftArm')][1]-.02;const m=nom.match(/^(Left|Right)(Arm|UpLeg)$/);if(m){const a=J[BI(nom)],e=J[BI(m[1]+(m[2]==='Arm'?'ForeArm':'Leg'))],d=e.map((x,k)=>x-a[k]),l=d.reduce((s,x)=>s+x*x,0),t=d.reduce((s,x,k)=>s+x*(P[i*3+k]-a[k]),0)/l;cache=t<(m[2]==='Arm'?OURLET:HS)-.09}C[i*3]=1;C[i*3+1]=0;C[i*3+2]=cache?1:0;C[i*3+0]=cache?1:.3}
  sg.setAttribute('color',new T.BufferAttribute(C,3));
  const m={cas:b+(w>0?'+':w<0?'-':''),et,mx:+(mx*100).toFixed(1),perce:0,envers:0,lieu};
  {const os=kg.attributes.skinIndex.array,yh=J[0][1],yn=J[BI('Neck')][1];let zv=-9,zp=-9;for(let i=0;i<Pk.length/3;i++){if(!(U[i*2]<.715&&U[i*2+1]>.59)||!/Hips|Spine/.test(D.h.bones[os[i*4]]))continue;const u=(Pk[i*3+1]-yh)/(yn-yh);if(u>.15&&u<.4)zv=Math.max(zv,Pk[i*3+2]);if(u>.55&&u<.75)zp=Math.max(zp,Pk[i*3+2])}m.ventre=+((zv-zp)*100).toFixed(1)}
  [0,5.5].forEach((v,ip)=>{f.act=null;let z=0;for(let i=0;i<107;i++){z+=v/60;f.update({x:0,z,vx:0,vz:v,ix:0,iz:v,fx:0,fz:1,lookX:0,lookZ:z+30},1/60)}f.root.updateMatrixWorld(true);
   R.setSize(L,H,false);vues.forEach((d,i)=>{const a=d*Math.PI/180;cam.position.set(5.4*Math.sin(a),1.15,z+5.4*Math.cos(a));cam.lookAt(0,.95,z);R.setRenderTarget(null);R.render(G.scene,cam);g2.drawImage(R.domElement,(col*3+i)*L,ip*H,L,H)});
   const mats=f.meshes.map(q=>q.material),vis=f.meshes.map(q=>q.visible);f.meshes.forEach((q,i)=>{if(i>1)q.visible=false});f.meshes[1].material=peau;const par=f.root.parent;sc2.add(f.root);
   for(let k=0;k<8;k++){const a=k*Math.PI/4;cam.position.set(5.4*Math.sin(a),1.1,z+5.4*Math.cos(a));cam.lookAt(0,.95,z);R.setRenderTarget(RT);const ac=R.autoClear;
    /* double face : couleur selon le sens */
    f.meshes[0].material=[dev][0];f.k2=f.k2||(()=>{const q=new T.SkinnedMesh(kg,der);q.bind(f.meshes[0].skeleton,new T.Matrix4());q.frustumCulled=false;f.tilt.add(q);return q})();f.k2.visible=true;
    R.shadowMap.autoUpdate=false;R.render(sc2,cam);R.readRenderTargetPixels(RT,0,0,L*2,H*2,px);let pe=0,en=0;for(let i=0;i<px.length;i+=4){if(px[i]>200&&px[i+2]>200)pe++;else if(px[i+2]>200&&px[i]<60)en++}m.perce+=pe;m.envers+=en}
   f.k2.visible=false;R.shadowMap.autoUpdate=true;R.setRenderTarget(null);par.add(f.root);f.meshes.forEach((q,i)=>{q.material=mats[i];q.visible=vis[i]});
  });
  res.push(m);G.scene.remove(f.root);col++;
 }
 pl[b]=c.toDataURL('image/jpeg',.9);
}
return JSON.stringify({res,pl})}
export default async({page,ecrire,args})=>{const [nom='g',l='a_v,a_s,a_p,b_v,b_s,b_p,c_v,c_s,c_p,d_v,d_s,d_p,f_v,f_s,f_p']=args;const p=await page(600,600,{v:6,aide:false,len:'120'});const o=JSON.parse(await p.ev(`(${film})(${JSON.stringify(l.split(','))})`));for(const b in o.pl)ecrire(`${nom}_${b}.jpg`,o.pl[b]);for(const m of o.res)console.log(m.cas.padEnd(5),'étiré',m.et,'max',m.mx,'perce',m.perce,'envers',m.envers,'ventre',m.ventre,JSON.stringify(m.lieu));console.log(JSON.stringify(p.err));
const pire=Math.max(...o.res.map((m)=>m.et));
if(!(pire<=ETIREES_MAX)||p.err.length)console.log(`RATÉ : ${pire} mailles étirées sur un corps`);
const ventre=Math.max(...o.res.map((m)=>m.ventre));
if(!(ventre<=VENTRE_MAX_CM))console.log(`RATÉ : le maillot dépasse la poitrine de ${ventre} cm au ventre`);};

/* Coût par image hors carte graphique, images par seconde réelles, puis un match entier accéléré avec ses ralentis.
   node vue.mjs fluide.mjs <sortie> <largeur> <hauteur> [secondes de match simulées] */
export default async({page,args})=>{const [l=844,h=390,sec=150]=args.map(Number),p=await page(l,h,{len:'45',lv:'1'});
  await p.ev("__g.start(null)");await p.attendre(2500);await p.shot('jeu');
  const f=await p.ev("new Promise(r=>{const l=[];let a=performance.now();const q=()=>{const n=performance.now();l.push(n-a);a=n;if(l.length<300)requestAnimationFrame(q);else{l.sort((x,y)=>x-y);r([l[150].toFixed(1),l[285].toFixed(1)])}};requestAnimationFrame(q)})");
  const m=await p.ev(`(()=>{const G=__g,R=G.R,R0=R.render;window.__hold=1;R.render=()=>{};const l=[],et={};let ral=0,g={};for(let i=0;i<${sec}*60;i++){const t=performance.now();G.tick(1/60);l.push(performance.now()-t);et[G.state]=(et[G.state]||0)+1;G.figs().forEach(f=>{if(f.act)g[f.act.nom]=(g[f.act.nom]||0)+1;if(!isFinite(f.bones[0].position.y+f.bones[5].quaternion.w))throw new Error('pose cassée '+(f.act&&f.act.nom));});}R.render=R0;l.sort((a,b)=>a-b);return JSON.stringify({calcul_median_ms:+l[l.length>>1].toFixed(2),calcul_p99_ms:+l[l.length*.99|0].toFixed(2),etats:et,gestes:g,score:G.w.score});})()`);
  console.log(l+'x'+h,'image médiane',f[0],'ms, p95',f[1],'ms |',m,'| erreurs',JSON.stringify(p.err));};

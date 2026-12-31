/* Sort un joueur du jeu : corps, tenue, poids, et la pose des os au repos et en course. */
export default async({page,ecrire})=>{const p=await page(600,600,{v:6,aide:false,len:'120'});
await p.ev('window.__hold=1;__g.visite("moi","jour");for(let i=0;i<30;i++)__g.tick(1/60,true);1');
const j=await p.ev(`(()=>{const fs=__g.figs();const f=fs.find(q=>q.char==='a')||fs[0];
const A=a=>Array.from(a,x=>+(+x).toFixed(5));
const g=q=>({p:A(q.attributes.position.array),n:A(q.attributes.normal.array),uv:q.attributes.uv?A(q.attributes.uv.array):null,ao:q.attributes.ao?Array.from(q.attributes.ao.array):null,ix:Array.from(q.index.array),low:q.userData.low?Array.from(q.userData.low.index.array):null,ji:Array.from(q.attributes.skinIndex.array),jw:Array.from(q.attributes.skinWeight.array)});
return JSON.stringify({char:f.char,ech:f.scale,os:f.bones.map(b=>b.name),parent:f.bones.map(b=>f.bones.indexOf(b.parent)),joint:f.meshes[0].skeleton.boneInverses.map(m=>A(m.elements)),pose:f.bones.map(b=>A(b.quaternion.toArray())),hanche:A(f.bones[0].position.toArray()),kit:g(f.hi),peau:g(f.peauG),cheveux:g(f.hair)})})()`);
ecrire('joueur.json',j);const o=JSON.parse(j);console.log(o.char,o.ech,o.os.join(' '),o.kit.p.length/3,o.kit.ix.length/3,o.peau.p.length/3);};

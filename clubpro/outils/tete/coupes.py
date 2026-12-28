import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,750,340)
        d=await pg.evaluate('''async()=>{const G=__g,R0=G.R.render,W=G.R.domElement,out=document.createElement('canvas');out.width=2100;out.height=2100;const g=out.getContext('2d'),c=G.cam3.clone();c.aspect=1;c.near=.02;G.R.render=()=>{};G.start(null);for(let i=0;i<20;i++)G.tick(1/60);G.R.setPixelRatio(1);G.R.setSize(600,600,false);G.R.render=R0;const M=await import('/players.js'),H=await import('/cheveux.js');
         const F=G.figs();F.forEach(q=>q.root.position.set(0,-50,0));let k=0;const L=window.LL||[...Object.keys(H.COUPES_NOMS.m).map(x=>['m',x]),...Object.keys(H.COUPES_NOMS.f).filter(x=>!'tygb'.includes(x)||x==='').map(x=>['f',x])];const fm=[0,1,2,3,4],ff=[8,9,11,13,15];
         for(const [sx,co] of L){const src=M.autre(sx==='m'?('gbty'.includes(co)&&co?7:fm[k%5]):ff[k%5]),v=M.preparer({...src.f,cheveux:co,tk:'p'}),f=new M.Figure({char:'a',visage:v,kit:{shirt:'#a3131f',shorts:'#14161c',socks:'#a3131f',num:'#fff',pat:'uni',small:true,number:9,name:''},mv:{build:'s',cad:1,arm:1,lean:0}});G.scene.add(f.root);f.detail(true);for(let i=0;i<40;i++)f.update({x:0,z:0,vx:0,vz:0,fx:0,fz:1},1/60);f.root.updateMatrixWorld(true);const h=f.bn.Head.getWorldPosition(f.root.position.clone());for(const a of[.45,2.3]){c.fov=16;c.updateProjectionMatrix();c.position.set(h.x+Math.sin(a)*1.8,h.y+.2,h.z+Math.cos(a)*1.8);c.lookAt(h.x,h.y+.02,h.z);R0.call(G.R,G.scene,c);g.drawImage(W,(k%4)*525+(a>1?262:0),(k/4|0)*350,262,350);g.drawImage(W,75,0,450,600,(k%4)*525+(a>1?262:0),(k/4|0)*350,262,350);}g.fillStyle='#fff';g.font='22px sans-serif';g.fillText(H.COUPES_NOMS[sx][co]+' '+sx+' '+(f.meshes[2].geometry.index?f.meshes[2].geometry.index.count/3|0:0),(k%4)*525+8,(k/4|0)*350+26);f.root.position.set(0,-50,0);k++;}
         return out.toDataURL('image/jpeg',.9)}''')
        open('/tmp/coupes.jpg','wb').write(base64.b64decode(d.split(',')[1]));await b.close()
asyncio.run(main())

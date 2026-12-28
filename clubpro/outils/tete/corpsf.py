import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,750,340)
        d=await pg.evaluate('''()=>{const G=__g,R0=G.R.render,W=G.R.domElement,out=document.createElement('canvas');out.width=1800;out.height=1500;const g=out.getContext('2d'),c=G.cam3.clone();c.aspect=300/750;c.near=.02;G.R.render=()=>{};document.querySelector('#sMix [data-v=f]').click();G.start(null);for(let i=0;i<20;i++)G.tick(1/60);G.R.setPixelRatio(1);G.R.setSize(440,1100,false);G.R.render=R0;
             const F=G.figs(),P=G.w.players;let k=0;const V=(n,a,vz)=>{const f=F[n];F.forEach((q,j)=>{if(j!==n)q.root.position.set(0,-50,0);});f.detail(true);let z=0;for(let i=0;i<70;i++)f.update({x:0,z:z+=vz/60,vx:0,vz,fx:0,fz:1,ix:0,iz:vz},1/60);f.root.position.z=0;f.root.updateMatrixWorld(true);c.fov=17;c.updateProjectionMatrix();c.position.set(Math.sin(a)*6.4,1.2,Math.cos(a)*6.4);c.lookAt(0,.88,0);R0.call(G.R,G.scene,c);g.drawImage(W,(k%6)*300,(k/6|0)*750,300,750);k++;};
             const mv={};P.forEach((p,i)=>{if(!p.isHuman)(mv[p.mv.build]=mv[p.mv.build]||[]).push(i);});const S=mv.s[0],v=(mv.v||mv.s)[0],q=(mv.p||mv.s)[0];V(S,.2,0);V(S,1.57,0);V(S,3.14,0);V(v,.3,0);V(q,.3,0);V(P.findIndex(p=>p.isHuman),.3,0);V(S,1.2,6);V(5,2.6,6);V(3,1.9,3);V(1,.4,6.5);V(9,1.0,7);V(10,3.4,5);return out.toDataURL('image/jpeg',.92)}''')
        open('/tmp/corpsf.jpg','wb').write(base64.b64decode(d.split(',')[1]));await b.close()
asyncio.run(main())

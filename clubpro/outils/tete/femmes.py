import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,750,340)
        d=await pg.evaluate('''()=>{const G=__g,R0=G.R.render,W=G.R.domElement,out=document.createElement('canvas');out.width=1800;out.height=1800;const g=out.getContext('2d'),c=G.cam3.clone();c.aspect=1;c.near=.02;G.R.render=()=>{};document.querySelector('#sMix [data-v=f]').click();G.start(null);for(let i=0;i<20;i++)G.tick(1/60);G.R.setPixelRatio(1);G.R.setSize(900,900,false);G.R.render=R0;
             window.t0=performance.now();G.start(null);window.dt=performance.now()-t0;const F=G.figs();let k=0;for(const n of (window.NN||[1,2,3,4,5,6,7,8])){const f=F[n];F.forEach((q,j)=>{if(j!==n)q.root.position.set(0,-50,0);});f.detail(true);for(let k=0;k<60;k++)f.update({x:0,z:0,vx:0,vz:0,fx:0,fz:1},1/60);f.root.updateMatrixWorld(true);const H=f.bn.Head.getWorldPosition(f.root.position.clone()),a=[.35,.9,2.6,.5,1.5,.3,3.0,2.2][k];c.fov=15;c.updateProjectionMatrix();c.position.set(H.x+Math.sin(a)*1.6,H.y+.15,H.z+Math.cos(a)*1.6);c.fov=22;c.updateProjectionMatrix();c.lookAt(H.x,H.y-.03,H.z);R0.call(G.R,G.scene,c);g.drawImage(W,(k%3)*600,(k/3|0)*600,600,600);k++;}return out.toDataURL('image/jpeg',.92)}''')
        print('relance ms',await pg.evaluate('window.dt'),await pg.evaluate('JSON.stringify(__g.R.info.memory)'));open('/tmp/femmes.jpg','wb').write(base64.b64decode(d.split(',')[1]));await b.close()
asyncio.run(main())

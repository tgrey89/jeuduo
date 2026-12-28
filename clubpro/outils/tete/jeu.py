import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,750,340);f=sys.argv[1]
        await pg.click('#bMoi');await pg.click('#bScan');await pg.click('#pAdd');await pg.set_input_files('#fChoix',f)
        await pg.wait_for_function("!document.getElementById('sRes').hidden||/trouvé|manque|lue|échoué/.test(document.getElementById('sMsg').textContent)",timeout=150000);print(await pg.inner_text('#sMsg'))
        await Q.shot(pg,'v2edit',6);await pg.click('#sOk');await Q.shot(pg,'v2moi',4);print(await pg.evaluate("1"))
        await Q.ouvre(pg);await Q.shot(pg,'v2menu',8)
        if len(sys.argv)>2:
            d=await pg.evaluate('''()=>{const G=__g,R0=G.R.render,W=G.R.domElement,out=document.createElement('canvas');out.width=1800;out.height=1200;const g=out.getContext('2d'),c=G.cam3.clone();c.aspect=1;c.near=.02;G.R.setPixelRatio(1);G.R.setSize(900,900,false);G.R.render=()=>{};G.start(null);for(let i=0;i<20;i++)G.tick(1/60);G.R.setPixelRatio(1);G.R.setSize(900,900,false);G.R.render=R0;
             const F=G.figs(),n=F.findIndex((f,i)=>G.w.players[i].isHuman),f=F[n];F.forEach((q,j)=>{if(j!==n)q.root.position.set(0,-50,0);});f.detail(true);for(let k=0;k<60;k++)f.update({x:0,z:0,vx:0,vz:0,fx:0,fz:1},1/60);f.root.updateMatrixWorld(true);const H=f.bn.Head.getWorldPosition(f.root.position.clone());let k=0;
             const V=(a,D,dy,fov)=>{c.fov=fov;c.updateProjectionMatrix();c.position.set(H.x+Math.sin(a)*D,H.y+dy+.05,H.z+Math.cos(a)*D);c.lookAt(H.x,H.y+dy,H.z);R0.call(G.R,G.scene,c);g.drawImage(W,(k%3)*600,(k/3|0)*600,600,600);k++;};
             V(0,1.6,.05,15);V(.7,1.6,.03,16);V(1.57,1.6,.02,17);V(3.1,1.6,.0,18);V(.4,3,-.35,20);f.detail(false);V(.4,3,-.05,10);return out.toDataURL('image/jpeg',.92)}''')
            open('/tmp/jeu.jpg','wb').write(base64.b64decode(d.split(',')[1]))
        await b.close()
asyncio.run(main())

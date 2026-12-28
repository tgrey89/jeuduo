import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,390,760)
        await pg.click('#bMoi');await pg.click('#bScan')
        for k,(f,nom,role) in enumerate([('moi','THIBAUT','moi'),('h1','KARL','eq'),('h3','SAMI','adv'),('h2','LEO','eq')]):
            await pg.click('#pAdd');await pg.set_input_files('#fChoix','/home/claude/tete/%s.jpg'%f);await pg.wait_for_function("!document.getElementById('sRes').hidden",timeout=120000)
            await pg.fill('#sNom',nom);(await pg.click('#sSexe [data-v=f]') if k==1 else None);await pg.click('#sRole [data-v=%s]'%role)
            if k==1:await Q.shot(pg,'pr_edit',5)
            await pg.click('#sOk');await pg.wait_for_selector('.carte:nth-child(%d)'%(k+1))
        await Q.shot(pg,'pr_liste',5);await pg.select_option('.carte:nth-child(4) select','adv');print(await pg.inner_text('#pNb'))
        await pg.wait_for_timeout(800);await Q.ouvre(pg);await pg.click('#bMoi');await Q.shot(pg,'pr_moi',5);print(await pg.inner_text('#bScan'),await pg.inner_text('#sChar'))
        d=await pg.evaluate('''()=>{const G=__g,R0=G.R.render,W=G.R.domElement,out=document.createElement('canvas');out.width=1200;out.height=400;const g=out.getContext('2d'),c=G.cam3.clone();c.aspect=1;c.near=.02;G.R.render=()=>{};G.start(null);for(let i=0;i<20;i++)G.tick(1/60);G.R.setPixelRatio(1);G.R.setSize(700,700,false);G.R.render=R0;const F=G.figs(),L=G.w.players.map(p=>p.team+' '+p.slot+' '+p.line+' '+p.label);let k=0;for(const nom of['KARL','SAMI','LEO']){const n=G.w.players.findIndex(p=>p.label===nom),f=F[n];if(!f){k++;continue;}F.forEach((q,j)=>{if(j!==n)q.root.position.set(0,-50,0);});f.detail(true);for(let i=0;i<60;i++)f.update({x:0,z:0,vx:0,vz:0,fx:0,fz:1},1/60);f.root.updateMatrixWorld(true);const H=f.bn.Head.getWorldPosition(f.root.position.clone());c.fov=18;c.updateProjectionMatrix();c.position.set(H.x+.5,H.y+.1,H.z+1.6);c.lookAt(H.x,H.y,H.z);R0.call(G.R,G.scene,c);g.drawImage(W,k*400,0,400,400);k++;}return [out.toDataURL('image/jpeg',.9),L.join(' | ')]}''')
        open('/tmp/pr_m.jpg','wb').write(base64.b64decode(d[0].split(',')[1]));print(d[1]);await b.close()
asyncio.run(main())

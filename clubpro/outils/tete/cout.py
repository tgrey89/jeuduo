import asyncio,sys
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A)
        for vw,vh in((750,340),(390,760)):
            pg=await Q.page(b,vw,vh);print(await pg.evaluate('''()=>{const G=__g,R=G.R,O=[];R.info.autoReset=false;const m=n=>{R.info.reset();G.tick(1/60);O.push(n+' '+R.info.render.triangles+' tri '+R.info.render.calls+' appels');};m('menu');G.start(null);const R0=R.render;R.render=()=>{};for(let i=0;i<300;i++)G.tick(1/60);R.render=R0;m('match');let near=0;for(const f of G.figs())near+=f.near?1:0;O.push('proches '+near);return O.join(' | ');}'''));await Q.shot(pg,'match%d'%vw,3)
        await b.close()
asyncio.run(main())

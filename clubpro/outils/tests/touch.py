import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        c=await b.new_context(viewport={'width':420,'height':200},has_touch=True,is_mobile=True);pg=await c.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        async def cdn(r):
            u=r.request.url
            if 'three.module' in u:await r.fulfill(path='/home/claude/test/t170/package/build/three.module.min.js',content_type='text/javascript')
            elif '127.0.0.1' in u:await r.continue_()
            else:await r.abort()
        await pg.route('**/*',cdn);await pg.goto('http://127.0.0.1:8123/index.html');await pg.wait_for_function("!document.getElementById('go').disabled",timeout=60000)
        await pg.evaluate("document.getElementById('go').click()");await pg.wait_for_timeout(1500)
        s=await c.new_cdp_session(pg);pt=lambda x,y,i:{'x':x,'y':y,'id':i}
        g=lambda:pg.evaluate("(()=>{const h=__g.w.human;return [h.x.toFixed(1),h.z.toFixed(1),h.vx.toFixed(1),h.vz.toFixed(1),__g.state,__g.w.mode,__g.w.clock.toFixed(1)]})()")
        print(await g());await s.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt(60,130,1)]});await s.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[pt(20,130,1)]})
        await pg.wait_for_timeout(2500);print('joystick gauche',await g(),await pg.evaluate("[__g.inp.mx.toFixed(2),__g.inp.mz.toFixed(2)]"))
        bx=await pg.evaluate("(()=>{const r=document.getElementById('bShoot').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        await s.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt(20,130,1),pt(bx[0],bx[1],2)]});await pg.wait_for_timeout(400);print('jauge',await pg.evaluate("document.getElementById('pw').className+document.getElementById('pw').innerHTML"),await pg.evaluate("document.getElementById('bShoot').textContent"))
        await s.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await pg.wait_for_timeout(300);print(await g());print('erreurs',errs)
        print(await pg.evaluate("(()=>{const r=__g.R.render;__g.R.render=()=>{};const t=performance.now();for(let i=0;i<300;i++)__g.tick(1/60);__g.R.render=r;return 'CPU hors rendu par image (ms): '+((performance.now()-t)/300).toFixed(2)})()"))
        await b.close()
asyncio.run(main())

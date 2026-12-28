import asyncio,base64,sys
from playwright.async_api import async_playwright
JS=open(sys.argv[1]).read()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        for nm,vw,vh in (('L',750,312),('P',390,743)):
            if len(sys.argv)>2 and nm not in sys.argv[2]:continue
            pg=await b.new_page(viewport={'width':vw,'height':vh},device_scale_factor=2);pg.on('console',lambda m:print('C',m.text[:400]) if m.type=='error' else None);pg.on('pageerror',lambda e:print('E',e))
            async def cdn(r):
                u=r.request.url
                if 'three.module' in u:await r.fulfill(path='/home/claude/test/t170/package/build/three.module.min.js',content_type='text/javascript')
                elif '127.0.0.1' in u:await r.continue_()
                else:await r.abort()
            await pg.route('**/*',cdn);await pg.add_init_script("window.__hold=1")
            await pg.goto('http://127.0.0.1:8123/index.html');await pg.wait_for_function("!document.getElementById('go').disabled",timeout=90000)
            for line in JS.split('\n---\n'):
                n,code=line.split('\n',1);print(nm,n,await pg.evaluate('async()=>{'+code+'}'));await pg.screenshot(path=f'{nm}_{n}.jpg',type='jpeg',quality=85)
            await pg.close()
        await b.close()
asyncio.run(main())

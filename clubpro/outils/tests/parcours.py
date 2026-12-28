import asyncio,sys
from playwright.async_api import async_playwright
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/home/claude/face/film.mjpeg']
async def page(b,vw,vh,mob=True):
    c=await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,has_touch=mob,is_mobile=mob);pg=await c.new_page()
    pg.on('console',lambda m:print('  C',m.text[:300]) if m.type in('error','x') and 'XNN' not in m.text and 'GL Driver' not in m.text else None);pg.on('pageerror',lambda e:print('  E',e))
    async def cdn(r):
        u=r.request.url
        if 'three.module' in u:await r.fulfill(path='/home/claude/test/t170/package/build/three.module.min.js',content_type='text/javascript')
        elif '127.0.0.1' in u or u.startswith(('blob','data')):await r.continue_()
        else:await r.abort()
    await pg.route('**/*',cdn);await pg.add_init_script("window.__hold=1");await ouvre(pg);return pg
async def ouvre(pg):
    await pg.goto('http://127.0.0.1:8123/index.html');await pg.wait_for_function("!document.getElementById('go').disabled",timeout=90000)
async def shot(pg,n,k=8):
    await pg.evaluate(f"()=>{{for(let i=0;i<{k};i++)__g.tick(.2)}}");await pg.screenshot(path=f'/tmp/p_{n}.jpg',type='jpeg',quality=88,timeout=90000)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=A);q=sys.argv[1]
        if 'F' in q:
            pg=await page(b,750,312);await pg.click('#bMoi');await shot(pg,'moi0');await pg.click('#bScan');await shot(pg,'scan0')
            await pg.set_input_files('#fFilm','film.mp4');await pg.wait_for_function("!document.getElementById('sRes').hidden||/trouvé|manque|lue|échoué/.test(document.getElementById('sMsg').textContent)",timeout=150000);print('film :',await pg.inner_text('#sMsg'));await shot(pg,'film')
            await pg.click('#sCoif [data-v=d]');await pg.click('#sTei [data-v=chatain]');await shot(pg,'regl',12);await pg.click('#sOk');await shot(pg,'moi1');print(await pg.evaluate("[localStorage.getItem('clubpro-visages').length,JSON.parse(localStorage.clubpro).vis]"))
            await ouvre(pg);await shot(pg,'menu1');await pg.click('#bMoi');await pg.click('#sChar [data-id]');print('édition',await pg.is_visible('#sRes'));await shot(pg,'edit');await pg.click('#sOk');await pg.click('#moi .ok');await pg.click('#go');await pg.evaluate("()=>{for(let i=0;i<25;i++)__g.tick(.1)}");await shot(pg,'match');print('mémoire',await pg.evaluate("JSON.stringify(__g.R.info.memory)"))
            await pg.context.close()
        if 'P' in q:
            pg=await page(b,390,760);await pg.click('#bMoi');await pg.click('#bScan');await shot(pg,'Pscan0');await pg.set_input_files('#fPhoto','/tmp/ast.png');await pg.wait_for_function("!document.getElementById('sRes').hidden",timeout=90000);print('photo :',await pg.inner_text('#sMsg'));await shot(pg,'Pphoto')
            await pg.click('#sRe');await pg.set_input_files('#fChoix','/home/claude/proclub/tex/shoe.jpg');await pg.wait_for_function("/trouvé/.test(document.getElementById('sMsg').textContent)",timeout=60000);print('sans visage :',await pg.inner_text('#sMsg'));await shot(pg,'Pko');await pg.context.close()
        if 'D' in q:
            pg=await page(b,1100,620,False);await pg.click('#bMoi');await pg.click('#bScan');await shot(pg,'Dscan0');await pg.click('#sLive');seen=[]
            for i in range(110):
                await asyncio.sleep(1);m=await pg.evaluate("[document.getElementById('lMsg').textContent,document.getElementById('live').hidden]")
                if m[0] not in seen and '%' not in m[0]:seen.append(m[0]);print('  ',i,m[0]);await pg.screenshot(path=f'/tmp/p_live{len(seen)}.jpg',type='jpeg')
                if m[1]:break
            await pg.wait_for_function("!document.getElementById('sRes').hidden",timeout=60000);print('direct :',await pg.inner_text('#sMsg'));await shot(pg,'direct');print('caméra coupée',await pg.evaluate("document.getElementById('lVid').srcObject===null"))
        await b.close()
if __name__=="__main__":asyncio.run(main())

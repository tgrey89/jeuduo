import asyncio,io,base64,math,os
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        pg=await b.new_page()
        async def r(x):
            if x.request.url.endswith('/calib.html'):await x.fulfill(path='calib.html',content_type='text/html')
            else:await x.continue_()
        await pg.route('**/*',r);await pg.goto('http://127.0.0.1:8123/calib.html');await pg.wait_for_function('window.ok',timeout=60000)
        os.makedirs('/tmp/f',exist_ok=True);n=50
        for i in range(n):
            t=i/n;y=0 if t<.35 else .6*math.sin((t-.35)/.65*2*math.pi)
            o=await pg.evaluate(f"vue('d',{y},{.03*math.sin(i)})");im=Image.open(io.BytesIO(base64.b64decode(o['u'].split(',')[1]))).convert('RGB');W=Image.new('RGB',(960,720),(170,178,190));W.paste(im.resize((720,720)),(120,0));W.save(f'/tmp/f/{i:03d}.png')
        await b.close()
asyncio.run(main())

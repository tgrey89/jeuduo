import asyncio,json,base64,io,numpy as np
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        pg=await b.new_page();pg.on('console',lambda m:print('C',m.text[:300]) if m.type=='error' else None);pg.on('pageerror',lambda e:print('E',e))
        async def r(x):
            if x.request.url.endswith('/calib.html'):await x.fulfill(path='calib.html',content_type='text/html')
            else:await x.continue_()
        await pg.route('**/*',r);await pg.goto('http://127.0.0.1:8123/calib.html');await pg.wait_for_function('window.ok',timeout=90000)
        out={};W=Image.new('RGB',(4*384,3*384))
        for i,c in enumerate('abcd'):
            for j,y in enumerate((0,.5,-.5)):
                o=await pg.evaluate(f"vue('{c}',{y})");im=Image.open(io.BytesIO(base64.b64decode(o.pop('u').split(',')[1])));im.save(f'/tmp/v_{c}{j}.png');out[c+str(j)]=o
                d=ImageDraw.Draw(im)
                if o['r']:
                    print(c,y,{k:round(o['r'][k],1) for k in('lacet','tangage','roulis','taille')})
                    q=np.array(o['r']['p']).reshape(-1,3)
                    for a in q:d.ellipse((a[0]-1.6,a[1]-1.6,a[0]+1.6,a[1]+1.6),fill=(0,255,90))
                else:print(c,y,'rien')
                W.paste(im.resize((384,384)),(384*i,384*j))
        json.dump(out,open('calib.json','w'));W.save('calib.jpg',quality=88);await b.close()
asyncio.run(main())

import asyncio,mimetypes,os
from playwright.async_api import async_playwright
class Nav:
    async def __aenter__(s):
        s.p=await async_playwright().start();s.b=await s.p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']);return s
    async def page(s,f,w=900,h=900):
        g=await s.b.new_page(viewport={'width':w,'height':h});g.on('pageerror',lambda e:print('E',e));g.on('console',lambda m:print('C',m.text[:300]) if m.type=='error' else None)
        async def r(x):
            u=x.request.url.split('?')[0]
            if '127.0.0.1' not in u:return await x.abort()
            q=u.split(':8123')[1]
            if q.startswith('/tete/'):return await x.fulfill(path='/home/claude/tete/'+q[6:],content_type=mimetypes.guess_type(q)[0] or 'application/octet-stream')
            await x.continue_()
        await g.route('**/*',r);await g.goto('http://127.0.0.1:8123/tete/'+f);await g.wait_for_function('window.ok',timeout=90000);return g
    async def __aexit__(s,*a):await s.b.close();await s.p.stop()

import asyncio,sys,json
from nav import Nav
from PIL import Image
async def main():
    async with Nav() as n:
        g=await n.page('essai.html',1000,908);f=sys.argv[1];o=json.loads(sys.argv[3]) if len(sys.argv)>3 else {}
        print(json.dumps(await g.evaluate('([u,o])=>go(u,o)',['/tete/'+f,o])))
        L=[Image.open(f).convert('RGB').resize((1000,908))]
        for y,q in((0,{}),(.6,{}),(-1.2,{}),(0,{'gris':1}),(.9,{'gris':1})):
            await g.evaluate('([y,q])=>rendu(y,q)',[y,q]);await g.screenshot(path='/tmp/v.png');L.append(Image.open('/tmp/v.png').convert('RGB'))
        c=Image.new('RGB',(1500,908))
        for i,m in enumerate(L):c.paste(m.resize((500,454)),((i%3)*500,i//3*454))
        c.save(sys.argv[2],quality=92)
        for k,y in enumerate((0,.7)):
            await g.evaluate('y=>rendu(y,{fov:15})',y);await g.screenshot(path='/tmp/gros%d.png'%k)
        d=Image.new('RGB',(1800,900));[d.paste(Image.open('/tmp/gros%d.png'%k).convert('RGB').crop((50,4,950,904)),(k*900,0)) for k in(0,1)];d.save('/tmp/gros.jpg',quality=92)
        await g.evaluate("()=>{const u=tex.toDataURL('image/jpeg',.92);window.u=u}");import base64;open('/tmp/tex.jpg','wb').write(base64.b64decode((await g.evaluate('u')).split(',')[1]))
asyncio.run(main())

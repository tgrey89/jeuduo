import asyncio,json,base64,numpy as np
from nav import Nav
async def main():
    async with Nav() as n:
        g=await n.page('page.html');r=np.random.default_rng(3);O=[]
        for i in range(14):
            c=(r.normal(size=40)*(.0 if i==0 else .9)).tolist();ch='abcd'[i%4];v=[await g.evaluate('([a,b,c])=>vue(a,b,c)',[ch,c,y]) for y in(0,-.45,.45)]
            if i==0:await g.screenshot(path='gen.png');
            O.append(dict(c=c,ch=ch,v=v));print(i,[bool(x) for x in v],end=' ')
        json.dump(O,open('det.json','w'))
asyncio.run(main())

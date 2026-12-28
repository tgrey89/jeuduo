import asyncio,json,base64,os
from nav import Nav
os.makedirs('/home/claude/proclub/visages',exist_ok=True)
ST=['c','c','a','c','c','b','','','q','h','q','q','l','r','r','q']
TE={3:[36,27,21],4:[150,84,42],5:[24,19,17],6:[26,20,18],7:[24,20,18],8:[104,42,26],9:[74,48,32],10:[186,150,98],11:[62,40,28],12:[72,48,36],13:[140,80,36],14:[26,20,18],15:[26,20,19],0:[70,50,36]}
async def main():
    async with Nav() as n:
        g=await n.page('cuire.html');O=[]
        for i in range(16):
            r=await g.evaluate('([u,s,t,x])=>cuit(u,s,t,x)',['/tete/bot%d.jpg'%i,768,{3:[100,84,76],6:'nul',7:'nul',4:[170,104,62],5:[40,30,26]}.get(i),'f' if i>7 else 'm']);print(i,r['lacet'],r['ton'],r['lu'],r['ir'])
            b=base64.b64decode(r.pop('img').split(',')[1]);open('/home/claude/proclub/visages/v%d.jpg'%i,'wb').write(b);print(len(b));r.pop('lacet');r['teinte']=TE.get(i,r['lu'] or [40,30,24]);r['lu']=None;r['cheveux']=ST[i];O.append(r)
        json.dump(O,open('/home/claude/proclub/visages/visages.json','w'),separators=(',',':'))
asyncio.run(main())

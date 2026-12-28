# en vrai match : glissement des pieds au sol, saccade de la tête, coût ; images rapprochées d'un joueur
import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,750,340)
        d=await pg.evaluate('''()=>{const G=__g,R=G.R,R0=R.render,W=R.domElement,V=G.scene.position;R.render=()=>{};G.start(null);for(let i=0;i<60;i++)G.tick(1/60);const F=G.figs(),P=F.map(()=>null),A=F.map(()=>[null,null]);let sk=0,sn=0,je=0,jn=0,mj=0,N=1500,t=performance.now(),mes=0,H={};
          for(let i=0;i<N;i++){G.tick(1/60);const t1=performance.now();F.forEach((f,j)=>{if(!f.bn)return;f.root.updateMatrixWorld(true);if(f.wm>.5)H[f.dbg]=(H[f.dbg]||0)+1;const q=['LeftFoot','RightFoot'].map(b=>f.bn[b].getWorldPosition(V.clone())),h=f.bn.Head.getWorldPosition(V.clone());if(P[j]&&!f.act)q.forEach((a,m)=>{if(a.y<.105&&P[j][m].y<.105){const e=Math.hypot(a.x-P[j][m].x,a.z-P[j][m].z)*60;if(e<20){sk+=e;sn++;}}});const [a,c]=A[j];if(a&&c){const e=Math.hypot(h.x-2*a.x+c.x,h.y-2*a.y+c.y,h.z-2*a.z+c.z)*3600;if(e<900){je+=e;jn++;if(e>150)mj++;}}A[j]=[h,a];P[j]=q;});mes+=performance.now()-t1;}
          const ms=(performance.now()-t-mes)/N;return JSON.stringify({glisse:(sk/sn).toFixed(3),saccade:(je/jn).toFixed(1),pics:(mj/jn*100).toFixed(2)+'%',ms:ms.toFixed(2),H:Object.entries(H).sort((a,b)=>b[1]-a[1]).slice(0,26).map(e=>e.join(':')).join(' ')});}''')
        print(d);await b.close()
asyncio.run(main())

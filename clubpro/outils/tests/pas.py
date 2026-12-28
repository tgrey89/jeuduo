# planche : scénario × images ; argument 'vieux' : sans la base
import asyncio,sys,base64
sys.path.insert(0,'/home/claude/face');import parcours as Q
from playwright.async_api import async_playwright
CAS="""{depart:[t=>[0,t<.3?0:7],0],arret:[t=>[0,t<.5?6.5:0],-.4],virage:[t=>t<.6?[0,5.5]:[5.5,0],0],demi:[t=>t<.6?[0,5]:[0,-5],0],lateral:[t=>[2.4,0],0,1],arriere:[t=>[.3,-2.4],0,1],zig:[t=>[(Math.floor(t*1.1)%2?4:-4),4],0]}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=Q.A);pg=await Q.page(b,750,340)
        d=await pg.evaluate('''([vieux,CAS])=>{const G=__g,R=G.R,R0=R.render,W=R.domElement,C=eval('('+CAS+')'),K=Object.keys(C),out=document.createElement('canvas'),NI=14;out.width=NI*150;out.height=K.length*230;const g=out.getContext('2d'),c=G.cam3.clone();R.render=()=>{};G.start(null);for(let i=0;i<20;i++)G.tick(1/60);R.setPixelRatio(1);R.setSize(450,690,false);
          const F=G.figs(),n=2,f=F[n];F.forEach((q,j)=>{if(j!==n)q.root.position.set(0,-50,0);});f.detail(true);const V=f.root.position.clone(),mes={};
          K.forEach((k,r)=>{const [fn,t0,garde]=C[k];let x=0,z=0,v=[0,0],fx=0,fz=1,dt=1/60,sk=0,sn=0,pr=null,je=0,pa=null,pb=null;if(f.mm)f.mm.i=-1;f.wm=0;const w0=fn(0);v=[...w0];const s={};let col=0;
            for(let i=-40;i<NI*8;i++){const T=Math.max(0,i*dt),w=fn(T),d=[w[0]-v[0],w[1]-v[1]],l=Math.hypot(...d)||1,q=Math.min(1,8.6*dt/l);v[0]+=d[0]*q;v[1]+=d[1]*q;x+=v[0]*dt;z+=v[1]*dt;const sp=Math.hypot(...v);if(!garde&&sp>.6){let y=Math.atan2(fx,fz),e=Math.atan2(v[0],v[1])-y;e-=6.28318*Math.round(e/6.28318);y+=Math.max(-9*dt,Math.min(9*dt,e*.2));fx=Math.sin(y);fz=Math.cos(y);}
              f.update(Object.assign(s,{x,z,vx:v[0],vz:v[1],fx,fz,ix:vieux?undefined:w[0],iz:vieux?undefined:w[1],lookX:x+fx*9,lookZ:z+fz*9}),dt);if(vieux)f.wm=0;f.root.updateMatrixWorld(true);
              const A=['LeftFoot','RightFoot'].map(b=>f.bn[b].getWorldPosition(V.clone())),H=f.bn.Head.getWorldPosition(V.clone());if(i>0&&pr)A.forEach((a,m)=>{if(a.y<.115&&pr[m].y<.115){sk+=Math.hypot(a.x-pr[m].x,a.z-pr[m].z)/dt;sn++;}});if(pa&&pb){je+=Math.hypot(H.x-2*pa.x+pb.x,H.y-2*pa.y+pb.y,H.z-2*pa.z+pb.z)/dt/dt;}pb=pa;pa=H;pr=A;
              if(i>=0&&i%8===0&&col<NI){c.fov=20;c.aspect=150/230;c.updateProjectionMatrix();c.position.set(x+5.6,1.5,z+2.6);c.lookAt(x,.92,z);R0.call(R,G.scene,c);g.drawImage(W,0,0,W.width,W.height,col*150,r*230,150,230);if(f.mm&&f.wm>.3){g.fillStyle='#fff';g.font='11px sans-serif';g.fillText(f.dbg+(f.mm.m?'m':''),col*150+4,r*230+225);}col++;}}
            mes[k]=[(sk/Math.max(1,sn)).toFixed(2),(je/(NI*8)).toFixed(1),f.mm?f.mm.nt:0];g.fillStyle='#fff';g.font='16px sans-serif';g.fillText(k,4,r*230+18);});
          return [out.toDataURL('image/jpeg',.9),JSON.stringify(mes)]}''',[len(sys.argv)>2,CAS])
        open(sys.argv[1],'wb').write(base64.b64decode(d[0].split(',')[1]));print(d[1]);await b.close()
asyncio.run(main())

"""Peaux des joueurs en 1536 : textures MakeHuman (CC0) d'origine, grain du visage renforcé, sourcils poil à poil, barbe de quelques jours."""
import struct,json,numpy as np,os
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter
A='/home/claude/assets/x/ara3d-data/package/assets/textures/';O='/home/claude/proclub/tex/';W=2048;F=1536
r=open('players_v31.bin','rb').read();n=struct.unpack('<I',r[:4])[0];H=json.loads(r[4:4+n]);o=4+n;T={'u16':'<u2','f32':'<f4','u8':'u1','i16':'<i2','i8':'i1'};G=lambda a:np.frombuffer(r,T[a[2]],a[1],o+a[0])
s=H['parts']['skin'];P=G(H['chars']['a_s']['skin']).reshape(-1,3)/8000;uv=G(s['uv']).reshape(-1,2);I=G(s['idx']).reshape(-1,3)
from cloth import raster
M=np.zeros((W,W,4));hd=np.array([all((uv[t,0]>.636)&(uv[t,1]>.14)&(uv[t,1]<.83)) for t in I])
raster(M,uv,I[hd],None,lambda t,a,b,c:np.concatenate([a[:,None]*P[t[0]]+b[:,None]*P[t[1]]+c[:,None]*P[t[2]],np.ones((len(a),1))],1));M=M[::-1]      # image : y vers le bas
X,Y,Z,K0=[M[:,:,i] for i in range(4)];rel=(Y-1.55)/(1.718-1.55);sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
yy,xx=np.mgrid[0:W,0:W]/W;v=1-yy
cote=sm((np.abs(X)-.032)/.036);haut=.33+.34*cote-.10*np.exp(-(X/.012)**2)*0
B=K0*sm((haut-rel)/.10)*sm((Y-1.497)/.035)*sm((Z-.005)/.035)
joue=np.exp(-(((np.abs(X)-.046)/.016)**2+((rel-.36)/.10)**2));B*=1-.75*joue
lev=np.clip(1.25-np.hypot((xx-.909)/.0185,(v-.4835)/.0265),0,1);B*=1-sm(lev/.32)
B*=1-sm((rel-.375)/.03)*(1-cote)                                  # rien sur le nez
CF=dict(a=('skin_young_caucasian_male','skin_middleage_caucasian_male',.42,'eyes_brown',(46,32,22),.42,1.35),b=('skin_young_african_male','skin_middleage_african_male',.35,'eyes_darkbrown',(14,10,8),.78,1.3),
 c=('skin_young_asian_male','skin_middleage_asian_male',.35,'eyes_darkbrown',(26,19,14),.20,1.3),d=('skin_young_caucasian_male2','skin_middleage_caucasian_male',.32,'eyes_blue',(58,38,24),.85,1.35))
for k,(a,b,m,e,col,bar,gr) in CF.items():
    f=lambda n:np.asarray(Image.open(A+n+'.jpg').convert('RGB').resize((W,W))).astype(float);q=f(a);q2=f(b);hm=(xx>.636)&(v>.14)&(v<.83)
    lo=gaussian_filter(q2,(22,22,0));mix=q+(q2-lo)*m*1.5*hm[:,:,None]+(lo-gaussian_filter(q,(22,22,0)))*m*.25*hm[:,:,None]
    bl=gaussian_filter(mix,(3.2,3.2,0));mix=bl+(mix-bl)*np.where(hm,gr,1.15)[:,:,None]
    R=np.random.default_rng(ord(k));col=np.array(col,float)
    # variations de teinte : rougeurs, zones plus mates
    ns=gaussian_filter(R.standard_normal((W,W)),26);ns/=ns.std();mix*=1+ns[:,:,None]*np.array([.012,.022,.024])
    # barbe : voile puis poils
    voile=(B*bar)[:,:,None];mix=mix*(1-voile*.30)+col*voile*.30*1.3
    S=2;L=Image.new('L',(W*S//4*2,W*S),0);g=ImageDraw.Draw(L);x0=W//2
    N=int(26000*(.35+bar));px=R.uniform(.80,1,N*3);py=R.uniform(.18,.80,N*3)
    for u,w in zip(px,py):
        i,j=int(w*W),int(u*W);p=B[min(i,W-1),min(j,W-1)]
        if R.random()>p*(.35+.65*bar):continue
        an=R.normal(0,.5);l=R.uniform(1.5,3.2)*(1+bar*.8);x=(u*W-x0)*S;y=w*W*S;g.line([(x,y),(x+l*S*np.cos(an),y+l*S*np.sin(an))],fill=int(R.uniform(70,190)),width=1+(R.random()<.5))
    # sourcils : trois couches de poils fins, plus denses au milieu
    for sg,ye in((-1,980),(1,1132)):
        for i in range(1500):
            t=R.random()**.9;y=ye+sg*(-37+t*88);arch=np.sin(np.pi*min(1,t*1.02))*7.6-3.*t;w=(5.0*(1-t)**.55+1.3)*(1 if t>.08 else t/.08*.8+.2);xc=1677-arch;z=R.normal(0,.55);x=xc+np.clip(z,-1.25,1.25)*w
            l=R.uniform(6,12);an=(.25+1.0*t)+R.normal(0,.16)-z*.25;X0=(x-x0)*S;Y0=y*S;g.line([(X0,Y0),(X0-l*np.cos(an)*S*.72,Y0+sg*l*np.sin(an)*S)],fill=int(R.uniform(60,175)*(1-.25*abs(z))),width=1+(R.random()<.35))
    L=np.asarray(L.filter(ImageFilter.GaussianBlur(.7)).resize((W//2,W),Image.LANCZOS)).astype(float)/255;al=np.zeros((W,W));al[:,x0:]=np.clip(L*1.15,0,.94);mix=mix*(1-al[:,:,None])+col*al[:,:,None]
    im=Image.fromarray(np.clip(mix,0,255).astype(np.uint8));ey=Image.open(A+e+'.png').convert('RGB').resize((int(.13*W),int(.13*W)),Image.LANCZOS);im.paste(ey,(int(.86*W),int((1-.995)*W)))
    im.resize((F,F),Image.LANCZOS).save(O+'skin_%s.jpg'%k,quality=84);print(k,os.path.getsize(O+'skin_%s.jpg'%k)//1024,'Ko')
    if k in'ad':im.crop((int(.74*W),int(.32*W),W,int(.70*W))).rotate(-90,expand=True).resize((760,520)).save('/home/claude/test/hd/f_%s.jpg'%k)

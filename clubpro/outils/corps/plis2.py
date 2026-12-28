"""Plis du maillot et du short à partir du relief sculpté du vêtement MakeHuman casualsuit04 (CC0) :
relief retrouvé en intégrant sa carte de normales, coutures et toile effacées, puis reporté et recomposé sur chaque pièce."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
D='/home/claude/assets/x/ara3d-data/package/assets/textures/outfit_male_casualsuit04_normal.jpg'
n=np.asarray(Image.open(D).convert('RGB')).astype(float)/127.5-1;S=2048;z=np.maximum(n[:,:,2],.25);p=-n[:,:,0]/z;q0=n[:,:,1]/z
for c in(p,q0):c[np.abs(c)<.02]=0
def curl(q):a=gaussian_filter(p,3);b=gaussian_filter(q,3);return np.abs(np.gradient(a,axis=0)-np.gradient(b,axis=1)).sum()
q=q0 if curl(q0)<curl(-q0) else -q0;print('sens vert',curl(q0).round(1),curl(-q0).round(1))
# coutures, poches : pentes bornées et lissées
p=gaussian_filter(np.clip(p,-.9,.9),5);q=gaussian_filter(np.clip(q,-.9,.9),5)
fx=np.fft.fftfreq(S)*2*np.pi;FX,FY=np.meshgrid(fx,fx);k2=FX**2+FY**2;k2[0,0]=1
H=np.real(np.fft.ifft2((-1j*FX*np.fft.fft2(p)-1j*FY*np.fft.fft2(q))/k2));H-=gaussian_filter(H,75)
G=lambda y0,y1,x0,x1:H[int(y0*S):int(y1*S),int(x0*S):int(x1*S)]
print('relief px',np.percentile(H[900:1950,60:800],[1,99]).round(1))
O=np.zeros((S,S));M=np.zeros((S,S))
yy,xx=np.mgrid[0:S,0:S]/S
def pose(box,src,flip=False,g=1,bord=.02,rot=0):          # reporte le morceau src (y0,y1,x0,x1) dans box, étiré
    y0,y1,x0,x1=box;a,b,c,d=src;u=(xx-x0)/(x1-x0);v=(yy-y0)/(y1-y0);m=(u>=0)&(u<=1)&(v>=0)&(v<=1)
    if flip:u=1-u
    ue,ve=u,v
    if rot:ue=.5+(u-.5)*np.cos(rot)-(v-.5)*np.sin(rot);ve=.5+(u-.5)*np.sin(rot)+(v-.5)*np.cos(rot)
    P=np.zeros((S,S));P[m]=map_coordinates(H,[(a+ve[m]*(b-a))*S,(c+ue[m]*(d-c))*S],order=1,mode='nearest')
    w=np.zeros((S,S));bx,by=bord/(x1-x0),bord/(y1-y0);sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1));w[m]=(sm(u/bx)*sm((1-u)/bx)*sm(v/by)*sm((1-v)/by))[m];O[:]+=P*w*g
L1=(.50,.965,.03,.375);L2=(.50,.965,.44,.77)               # les deux jambes : tension à l'aine, froissé au genou, tassement en bas
# devant (x .42-.70) et dos (x .02-.33) : deux jambes en miroir, tirées des aisselles vers la taille
for x0,x1,A,B,g in((.415,.705,L2,L1,1.0),(.012,.342,L1,L2,.9)):
    m=(x0+x1)/2;w=x1-x0
    pose((.10,.395,x0-.01,m+.26*w),A,False if A is L1 else False,.95*g,.05)
    pose((.10,.395,m-.26*w,x1+.01),B,True if A is L2 else True,.85*g,.05)
    pose((.03,.20,x0+.02,x1-.02),(.70,.90,.08,.36),False,.35*g,.05)
# manches : tassement
for y in(.105,.255):
    pose((y,y+.135,.72,.96),(.80,.975,.10,.375),y>.2,1.0,.03)
# short : son propre relief, plus un peu de tassement en bas
O[int(.42*S):int(.74*S),:int(.8*S)]+=H[int(.42*S):int(.74*S),:int(.8*S)]*1.05
pose((.56,.74,.03,.38),(.78,.965,.08,.37),True,.7,.05);pose((.56,.74,.43,.77),(.78,.965,.45,.74),True,.7,.05)
O=gaussian_filter(O,2.2);r=np.random.default_rng(3);O+=gaussian_filter(r.standard_normal((S,S)),9)*9
O[:, int(.8*S):][int(.42*S):]=0;O[int(.745*S):]=0
gy,gx=np.gradient(O);K=1.0;nn=np.stack([-gx*K,gy*K,np.ones_like(O)],2);nn/=np.linalg.norm(nn,axis=2,keepdims=True)
c=(O-gaussian_filter(O,16))/5.5+(O-gaussian_filter(O,45))/16;cv=np.clip(.64+c*.36,.04,1);cv[int(.745*S):]=.64;cv[int(.42*S):,int(.8*S):]=.64
print('pente',np.percentile(np.hypot(gx,gy)[:800],[50,90,99]).round(2),'cavité',np.percentile(cv[:800],[2,50,98]).round(2))
im=np.clip(np.stack([nn[:,:,0]*.5+.5,nn[:,:,1]*.5+.5,cv],2)*255+.5,0,255).astype(np.uint8);o=Image.fromarray(im);o.resize((1024,1024),Image.LANCZOS).save('/tmp/kit_p1.jpg',quality=90,subsampling=0)
Image.fromarray(np.concatenate([im[::2,::2],np.repeat(im[::2,::2,2:3],3,2)],1)).resize((1600,800)).save('/home/claude/test/hd/plis.png')

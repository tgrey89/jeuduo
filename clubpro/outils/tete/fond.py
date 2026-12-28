# peau neutre (rapport à la teinte) + zones : occlusion, barbe, cheveux
from base import *
import trimesh
from PIL import ImageDraw
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
r=np.random.default_rng(2);S=1024;yy,xx=np.mgrid[0:S,0:S]
src=np.array(A(H['src']));u_,first,inv=np.unique(src,return_index=True,return_inverse=True);V=P[first];F=inv[X];m=trimesh.Trimesh(V,F,process=False);n=np.zeros_like(V);t=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
for k in range(3):np.add.at(n,F[:,k],t)
n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
R=RI(m);ao=np.zeros(len(V));K=160
for _ in range(K):
    d=r.normal(size=V.shape);d/=np.linalg.norm(d,axis=1,keepdims=True);d=n+d*.999;d/=np.linalg.norm(d,axis=1,keepdims=True);hit=R.intersects_first(V+n*.02,d)
    # seulement les obstacles proches
    ao+=(hit<0)
ao=ao/K;print('ao',np.percentile(ao,[1,10,50,90]))
def tex(val,S=S):
    o=np.full((S,S),np.nan);px=np.stack([U[:,0]*S,(1-U[:,1])*S],1)
    for t in X:
        a,b,c=px[t];x0,y0=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)-1).astype(int),0);x1,y1=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)+1).astype(int),S-1);yy,xx=np.mgrid[y0:y1+1,x0:x1+1];d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9:continue
        v=((xx+.5-a[0])*(c[1]-a[1])-(c[0]-a[0])*(yy+.5-a[1]))/d;w=((b[0]-a[0])*(yy+.5-a[1])-(xx+.5-a[0])*(b[1]-a[1]))/d;q=1-v-w;g=1.4/abs(d)**.5;ok=(q>-g)&(v>-g)&(w>-g);z=o[y0:y1+1,x0:x1+1];z[ok]=(q*val[t[0]]+v*val[t[1]]+w*val[t[2]])[ok]
    return o
AO=tex(ao[inv]);hole=np.isnan(AO);AO[hole]=.6
pos=np.load('atlas_pos.npy');Bs=np.asarray(Image.open('base_a.jpg')).astype(float)
lin=lambda x:(x/255)**2.2
JO=np.r_[Bs[215:245,250:290].reshape(-1,3),Bs[215:245,450:490].reshape(-1,3)];ton=lin(np.median(JO,0));rel=lin(Bs)/ton
from scipy.ndimage import gaussian_filter as gf
fl=lambda a,s:gf(a.astype(float),s) if a.ndim==2 else np.stack([gf(a[...,k].astype(float),s) for k in range(a.shape[2])],2)
def poly(pts,s,sym=True):
    i=Image.new('L',(S,S));d=ImageDraw.Draw(i)
    for q in ([pts,[(737-x,y) for x,y in pts]] if sym else [pts]):d.polygon(q,fill=255)
    return fl(np.asarray(i).astype(np.float32)/255,s)
centre=poly([(369,70),(200,100),(170,230),(230,330),(260,440),(300,510),(369,520)],14)
petites=np.zeros((S,S));petites[0:215,740:810]=1;petites[0:125,942:]=1
pore=fl(r.normal(size=(S,S)),.7);pore/=pore.std();tache=fl(r.normal(size=(S,S)),5);tache/=tache.std();gr=fl(r.normal(size=(S,S)),28);gr/=gr.std()
neutre=np.ones((S,S,3))*np.array([.97,.93,.90]);neutre*=np.exp(.035*pore+.03*tache+.04*gr)[...,None]*np.exp(np.stack([0*gr,-.02*tache,-.02*tache],2))
# oreilles plus rouges, creux plus sombres
ore=np.zeros((S,S))
if True:
    a=np.abs(pos[...,0]);ore=((a>7.1)&(pos[...,2]<3.2)&(pos[...,1]>-3.6)&(pos[...,1]<4.2)).astype(float);ore=fl(np.nan_to_num(ore),4)
neutre*=1-ore[...,None]*np.array([.02,.16,.16])
occ=np.clip(AO/.80,0,1);occ=fl(occ,1.2)
neutre*=np.stack([occ**.55,occ**.85,occ**.95],2)
# sous le menton et le cou un peu plus soutenus
k=np.maximum(centre,petites)[...,None];o=rel*k+neutre*(1-k);o[hole]=[.9,.8,.78];o[int(S*.725):]=.9;mh=((xx-369)/62)**2+((yy-419)/34)**2<1;o[mh&hole]=[.16,.045,.04]
Image.fromarray((np.clip(o/1.6,0,1)**(1/2.2)*255).astype(np.uint8)).save('fond.jpg',quality=90)
barbe=poly([(92,238),(150,238),(172,300),(215,372),(262,392),(300,345),(369,338),(369,362),(300,372),(285,420),(300,470),(369,480),(369,585),(280,575),(190,530),(120,470),(100,400)],15)
barbe=np.maximum(barbe,0)
chev=np.maximum(poly([(369,40),(265,34),(200,50),(168,95),(150,140),(140,190),(136,262),(92,262),(92,215),(40,205),(0,215),(0,0),(369,0)],3),poly([(745,0),(1023,0),(1023,300),(945,330),(938,470),(900,505),(858,505),(822,470),(815,330),(745,300)],4,False))
yy,xx=np.mgrid[0:S,0:S];chev[((xx-774)/36)**2+((yy-115)/106)**2<1]=0;chev[(xx<790)&(xx>738)&(yy<220)]=0;chev[(xx>941)&(yy<126)&(xx>935+0*yy)]=0
Image.fromarray(np.stack([np.clip(AO,0,1)*255,barbe*255,chev*255],2).astype(np.uint8)).resize((512,512),Image.LANCZOS).save('zones.png')
im=Image.fromarray((np.clip(o/1.3,0,1)**(1/2.2)*255).astype(np.uint8));c=Image.new('RGB',(2048,760));c.paste(im.crop((0,0,1024,760)),(0,0));c.paste(Image.open('zones.png').resize((1024,1024)).crop((0,0,1024,760)),(1024,0));c.save('/tmp/f.jpg')

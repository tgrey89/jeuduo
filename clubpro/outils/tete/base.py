import json,struct,numpy as np,sys
from scipy.spatial import cKDTree
from PIL import Image,ImageFilter
D68=[162,234,93,58,172,136,149,148,152,377,378,365,397,288,323,454,389,71,63,105,66,107,336,296,334,293,301,168,197,5,4,75,97,2,326,305,33,160,158,133,153,144,362,385,387,263,373,380,61,39,37,0,267,269,291,405,314,17,84,181,78,82,13,312,308,317,14,87]
T_={'f32':'f4','u16':'u2','u8':'u1','i16':'i2','i8':'i1'}
def ouvre(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);B=b[4+n:];return h,lambda a:np.frombuffer(B,'<'+T_[a[2]],a[1],a[0])
H,A=ouvre('tete.bin');P=A(H['pos']).reshape(-1,3)/1000.;U=A(H['uv']).reshape(-1,2)/65535.;X=A(H['idx']['peau']).reshape(-1,3).astype(int)
h,arr=ouvre('/home/claude/proclub/players.bin');s=h['parts']['skin'];uv=arr(s['uv']).reshape(-1,2).astype(float);T=arr(s['idx']).reshape(-1,3).astype(int);hd=(uv[:,0]>.636)&(uv[:,1]>.14)&(uv[:,1]<.83);TH=T[hd[T].all(1)]
C=json.load(open('/home/claude/proclub/scan/carte.json'));M=arr(h['chars']['a_s']['skin']).reshape(-1,3)/8000.;tri=np.array(C['tri']).reshape(-1,3);w=np.array(C['poids']).reshape(-1,3)/1000.;m468=(M[tri]*w[...,None]).sum(1)
def rbf(a,b,lis=0.):
    k=lambda x,y:-np.linalg.norm(x[:,None]-y[None],axis=2);n=len(a);G=np.zeros((n+4,n+4));G[:n,:n]=k(a,a)+lis*np.eye(n);G[:n,n]=1;G[:n,n+1:]=a;G[n,:n]=1;G[n+1:,:n]=a.T;S=np.linalg.solve(G,np.vstack([b,np.zeros((4,3))]))
    return lambda x:k(x,a)@S[:n]+S[n]+x@S[n+1:]
if __name__=='__main__':
    dst=P[H['l68']];keep=[i for i in range(68) if i not in range(60,68)];f=rbf(m468[[D68[i] for i in keep]]*100,dst[keep],.05)
    # points du visage générique, première estimation : au plus près de la surface
    c=f(m468*100);np.save('lm0.npy',c)
    def samples(V,F,UV,n):
        r=np.random.default_rng(1);ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1);i=r.choice(len(F),n,p=ar/ar.sum());b=r.dirichlet((1,1,1),n);return (V[F[i]]*b[...,None]).sum(1),(UV[F[i]]*b[...,None]).sum(1)
    q,qu=samples(f(M*100),TH,uv,600000);k=cKDTree(q);S=1024
    # chaque point de l'atlas : position 3D par remplissage des triangles
    pos=np.full((S,S,3),np.nan);px=np.stack([U[:,0]*S,(1-U[:,1])*S],1)
    for t in X:
        a,b,cc=px[t];x0,y0=np.floor(np.minimum(np.minimum(a,b),cc)-1).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b),cc)+1).astype(int);x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,S-1),min(y1,S-1)
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1];d=(b[0]-a[0])*(cc[1]-a[1])-(cc[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9:continue
        v=((xx+.5-a[0])*(cc[1]-a[1])-(cc[0]-a[0])*(yy+.5-a[1]))/d;ww=((b[0]-a[0])*(yy+.5-a[1])-(xx+.5-a[0])*(b[1]-a[1]))/d;u=1-v-ww;ok=(u>-.6)&(v>-.6)&(ww>-.6)
        if ok.any():
            pp=u[...,None]*P[t[0]]+v[...,None]*P[t[1]]+ww[...,None]*P[t[2]];z=pos[y0:y1+1,x0:x1+1];z[ok]=pp[ok]
    m=~np.isnan(pos[...,0]);np.save('atlas_pos.npy',pos.astype(np.float32))
    d,i=k.query(pos[m],k=4)
    for ch in 'abcd':
        im=np.asarray(Image.open('/home/claude/proclub/tex/skin_%s.jpg'%ch).convert('RGB')).astype(float);Z=im.shape[0];xy=qu[i];col=im[np.clip(((1-xy[...,1])*Z).astype(int),0,Z-1),np.clip((xy[...,0]*Z).astype(int),0,Z-1)];wt=1/(d+.01);wt/=wt.sum(1,keepdims=True)
        o=np.zeros((S,S,3));o[m]=(col*wt[...,None]).sum(1);o[~m]=np.median(o[m],0);o[int(S*.725):]=np.median(o[m],0);Image.fromarray(o.astype(np.uint8)).save('base_%s.jpg'%ch,quality=92)
    print('écart max surface',np.percentile(d[:,0],[50,95,99]))

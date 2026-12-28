"""Plis du maillot et du short : le tissu simulé est subdivisé, allongé un peu partout (surtout à la taille, aux aisselles, en bas) et relâché :
il flambe et forme de vrais plis. On en tire une normale et une cavité (creux sombres, crêtes claires) dans le patron."""
import pickle,sys,numpy as np
sys.path.insert(0,'.')
import cloth
from cloth import subdiv,vn,raster
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
class Part(object):
    pass
class U(pickle.Unpickler):
    def find_class(s,m,n):return Part if n=='Part' else super().find_class(m,n)
D=U(open('/tmp/plis.pkl','rb')).load();ms,mh,p1,p2=D['keep'];S=2048
r=np.random.default_rng(5)
def bruit(X,f,sd):                                  # bruit 3D lisse
    g=np.random.default_rng(sd);w=g.normal(size=(24,3))*f;ph=g.uniform(0,6.28,24);return np.sin(X@w.T+ph).sum(1)/4.9
def detendre(X,I,fac,seuil,tour,raide,att,sd):
    e=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);e,inv,cnt=np.unique(e,axis=0,return_inverse=True,return_counts=True);inv=inv.reshape(-1)
    opp=np.concatenate([I[:,2],I[:,0],I[:,1]]);o=np.argsort(inv,kind='stable');s=np.cumsum(np.r_[0,cnt]);k=np.where(cnt==2)[0];bd=np.stack([opp[o[s[k]]],opp[o[s[k]+1]]],1)
    N=len(X);n0=vn(X,I);d=X[e[:,1]]-X[e[:,0]];l=np.linalg.norm(d,axis=1);R1=l*fac((X[e[:,0]]+X[e[:,1]])/2,d/np.maximum(l,1e-6)[:,None])
    # flexion à deux échelles : voisins opposés, puis lissage de la courbure
    BL=np.linalg.norm(X[bd[:,0]]-X[bd[:,1]],axis=1)*1.05;E=np.concatenate([e,bd]);R=np.concatenate([R1,BL]);W=np.concatenate([np.full(len(e),.5),np.full(len(bd),raide)]);deg=np.maximum(np.bincount(E.ravel(),np.repeat(W/.5,2),N),1)
    da=np.bincount(e.ravel(),None,N).astype(float)
    x=X+n0*(bruit(X,1.6,sd)[:,None]*.05+r.normal(0,.006,(N,1)))
    for it in range(tour):
        d=x[E[:,1]]-x[E[:,0]];l=np.linalg.norm(d,axis=1);c=d*((l-R)/np.maximum(l,1e-6)*W)[:,None]
        q=np.stack([np.bincount(E[:,0],c[:,a],N)-np.bincount(E[:,1],c[:,a],N) for a in range(3)],1)/deg[:,None]*1.3
        x=x+q
        if it%3==0:                               # courbure adoucie : fixe la largeur des plis
            L=np.stack([np.bincount(e[:,0],x[e[:,1],a],N)+np.bincount(e[:,1],x[e[:,0],a],N) for a in range(3)],1)/da[:,None]-x;x=x+L*seuil
        h=((x-X)*n0).sum(1);t=x-X-n0*h[:,None];h2=np.clip(h,-.10,.34)*(1-att);x=X+n0*h2[:,None]+t*(1-att*.5)
    return x
def niveau(x,K):
    A,J,u=subdiv(x,K);return A,J
def tissu(cle,part,m,fac1,fac2,ns):
    x,K,n,xm,J,nm=D[cle][0];A,I=niveau(xm,J);print(cle,len(A),'sommets');B=detendre(A,I,fac1,.10,340,.10,.010,3)
    A2,I2=niveau(B,I);C=detendre(A2,I2,fac2,.12,120,.08,.02,7);n2=vn(C,I2)
    # cavité : écart à la surface moyenne, à deux échelles
    base,_=niveau(A,I);nb=vn(base,I2);h=((C-base)*nb).sum(1);T=cKDTree(base);_,j=T.query(base,k=60);hm=h[j].mean(1);cav=h-hm;_,j=T.query(base,k=14);cav=.7*cav+.6*(h-h[j].mean(1));print(' relief mm',np.percentile(h*100,[2,50,98]).round(1),'cavité',np.percentile(cav*100,[2,98]).round(1))
    uv=np.array(part.uv);Ix=np.array(part.idx).reshape(-1,3);TT=cKDTree(base)
    def f(t,a,b,c):
        q=[m[t[k]] for k in range(3)];P=a[:,None]*xm[q[0]]+b[:,None]*xm[q[1]]+c[:,None]*xm[q[2]];N=a[:,None]*nm[q[0]]+b[:,None]*nm[q[1]]+c[:,None]*nm[q[2]];N/=np.linalg.norm(N,axis=1,keepdims=True)
        d,j=TT.query(P,k=7);w=1/(d+.012)**2;H=(n2[j]*w[:,:,None]).sum(1);H/=np.linalg.norm(H,axis=1,keepdims=True);cv=(cav[j]*w).sum(1)/w.sum(1)
        e1=xm[q[1]]-xm[q[0]];e2=xm[q[2]]-xm[q[0]];u1=uv[t[1]]-uv[t[0]];u2=uv[t[2]]-uv[t[0]];De=u1[0]*u2[1]-u2[0]*u1[1]
        if abs(De)<1e-12:return np.tile([0,0,1.,0],(len(a),1))
        Tt=(e1*u2[1]-e2*u1[1])/De;Bt=(e2*u1[0]-e1*u2[0])/De;Tt=Tt/np.linalg.norm(Tt);Bt=Bt-N.mean(0)*(Bt@N.mean(0));Bt=Bt/np.linalg.norm(Bt)
        return np.stack([H@Tt,H@Bt,np.maximum(.05,(H*N).sum(1)),cv],1)
    raster(IM,uv,Ix,None,f)
IM=np.zeros((S,S,4));IM[:,:,2]=1
def f1(c,d):
    y=c[:,1];yt=y.max();yb=y.min();t=(yt-y)/(yt-yb);ax=np.abs(c[:,0]);W=np.percentile(ax[t>.4],99);hor=np.sqrt(d[:,0]**2+d[:,2]**2);ver=np.abs(d[:,1]);arm=ax>W*1.02
    z=bruit(c,.8,11)*.5+.5;ais=np.exp(-((t-.30)/.13)**2)*np.clip(ax/W-.35,0,1)
    k=1+hor**2*(.03+.075*np.clip((t-.35)/.5,0,1)+.05*ais)+ver**2*(.02+.075*np.exp(-((t-.74)/.17)**2)+.06*ais);return 1+(k-1)*(.45+.95*z)*np.where(arm,1.25,1)
f2=lambda c,d:1+.018*(.4+bruit(c,2.2,21)*.5+.5)
def g1(c,d):
    y=c[:,1];t=(y.max()-y)/(y.max()-y.min());hor=np.sqrt(d[:,0]**2+d[:,2]**2);z=bruit(c,.9,31)*.5+.5;ent=np.exp(-((t-.42)/.16)**2)
    return 1+(hor**2*(.045+.05*t)+np.abs(d[:,1])**2*(.02+.085*ent))*(.45+.95*z)
tissu('ass',p1,ms,f1,f2,0);tissu('ash',p2,mh,g1,f2,1)
np.save('/tmp/plis.npy',IM.astype(np.float32))
N=IM[:,:,:3].copy();C=IM[:,:,3]
for k in range(3):N[:,:,k]=gaussian_filter(N[:,:,k],1.0)
N/=np.linalg.norm(N,axis=2,keepdims=True);C=gaussian_filter(C,1.2);cv=np.clip(.62+C*4.2,0.05,1)     # cavité rangée dans le bleu (z se recalcule)
q=lambda a:np.asarray(Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)[::-1]))
im=np.stack([q(N[:,:,0]*.5+.5),q(N[:,:,1]*.5+.5),q(cv)],2);o=Image.fromarray(im);o.save('/tmp/kit_p.png');o.resize((1024,1024),Image.LANCZOS).save('/tmp/kit_p1.jpg',quality=90,subsampling=0)
o.resize((900,900)).save('/home/claude/test/hd/plis.png')

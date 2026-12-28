"""Tissu : simulation par contraintes de position (longueurs, flexion, gravité, collision avec le corps), puis carte de plis et occlusion."""
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
HI={}
def weld(X):
    q=np.round(X*2000).astype(int);u,inv=np.unique(q,axis=0,return_inverse=True);inv=inv.reshape(-1);c=np.bincount(inv);return np.stack([np.bincount(inv,X[:,k])/c for k in range(3)],1),inv
def subdiv(X,I):
    I=np.asarray(I).reshape(-1,3);e=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);u,inv=np.unique(e,axis=0,return_inverse=True);inv=inv.reshape(-1)+len(X);n=len(I)
    a,b,c=inv[:n],inv[n:2*n],inv[2*n:];J=np.concatenate([np.stack(q,1) for q in((I[:,0],a,c),(a,I[:,1],b),(c,b,I[:,2]),(a,b,c))]);return np.concatenate([X,(X[u[:,0]]+X[u[:,1]])/2]),J,u
def vn(X,I):
    n=np.cross(X[I[:,1]]-X[I[:,0]],X[I[:,2]]-X[I[:,0]]);N=np.zeros_like(X)
    for k in range(3):
        for c in range(3):N[:,c]+=np.bincount(I[:,k],n[:,c],len(X))
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def sim(X,I,fac,body,bn,pin,eps,steps=130,it=30,g=.004,seed=0):
    e=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1);e,inv,cnt=np.unique(e,axis=0,return_inverse=True,return_counts=True);L=np.linalg.norm(X[e[:,0]]-X[e[:,1]],axis=1)*fac((X[e[:,0]]+X[e[:,1]])/2,X[e[:,1]]-X[e[:,0]])
    n=len(I);inv=inv.reshape(-1);opp=np.concatenate([I[:,2],I[:,0],I[:,1]]);o=np.argsort(inv,kind='stable');s=np.cumsum(np.r_[0,cnt]);k=np.where(cnt==2)[0];bd=np.stack([opp[o[s[k]]],opp[o[s[k]+1]]],1);BL=np.linalg.norm(X[bd[:,0]]-X[bd[:,1]],axis=1)*1.02
    E=np.concatenate([e,bd]);R=np.concatenate([L,BL]);W=np.concatenate([np.full(len(e),.5),np.full(len(bd),.09)]);N=len(X);deg=np.bincount(E.ravel(),np.repeat(W/.5,2),N);deg=np.maximum(deg,1)
    T=cKDTree(body);r=np.random.default_rng(seed);x=X.copy()+r.normal(0,.004,X.shape);v=np.zeros_like(x);P0=X.copy();FL=P0[:,1]-.22
    for st in range(steps):
        q=x+v*.93;q[:,1]-=g*(1 if st<steps*.8 else .6);
        _,j=T.query(q,k=3);
        for _ in range(it):
            d=q[E[:,1]]-q[E[:,0]];l=np.linalg.norm(d,axis=1);c=(d*((l-R)/np.maximum(l,1e-6)*W)[:,None])
            for a in range(3):q[:,a]+=(np.bincount(E[:,0],c[:,a],N)-np.bincount(E[:,1],c[:,a],N))/deg*1.35
            b=body[j].mean(1);m=bn[j].mean(1);m/=np.linalg.norm(m,axis=1,keepdims=True);h=((q-b)*m).sum(1);p=np.maximum(0,eps-h);q+=m*p[:,None]
            q=q*(1-pin[:,None])+P0*pin[:,None];q[:,1]=np.maximum(q[:,1],FL)
        v=q-x;sp=np.linalg.norm(v,axis=1,keepdims=True);v*=np.minimum(1,.12/np.maximum(sp,1e-6));x=q
    return x
def run(key,X,part,part1,fac,body,bn,pin,eps,prep=None,**kw):
    X=X[np.array(part.src)];Y,inv=weld(X)
    if prep is not None:Y=prep(Y)
    I=inv[np.array(part.idx)].reshape(-1,3);ok=(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2]);I=I[ok]
    A,J,u1=subdiv(Y,I);B,K=A,J
    x=sim(B,K,fac,body,bn,pin(B),eps,**kw);n=vn(x,K);xm=x;nm=n
    # sommet affiché -> sommet soudé
    look={tuple(e):len(Y)+i for i,e in enumerate(u1)};a=inv[part1.par[:,0]];b=inv[part1.par[:,1]];m=np.array([p if p==q else look.get((min(p,q),max(p,q)),p) for p,q in zip(a,b)])
    HI[key]=(x,K,n,xm,J,nm);return (xm[m],nm[m]),m
def garments(key,body,bn,sk,st,shirt,shorts,sw,jn,shirt1,shorts1):
    ys=jn('LeftArm')[1];yh=jn('LeftUpLeg')[1];yw=jn('Spine')[1];T=cKDTree(body)
    def tight(Y):                                                                    # patron près du corps, rallongé sous la taille
        d,j=T.query(Y,k=4);b=body[j].mean(1);n=bn[j].mean(1);n/=np.linalg.norm(n,axis=1,keepdims=True);h=((Y-b)*n).sum(1);t=Y+n*(np.clip(h,.10,.22)-h)[:,None]
        lo=Y[:,1].min();k=np.clip((yw+1.2-Y[:,1])/(yw+1.2-lo),0,1);ax=np.abs(Y[:,0])<jn('LeftArm')[0]*1.05;ext=lo-(yh-.55)
        t[:,1]-=ext*k*ax
        return t
    side=jn('LeftArm')[0]
    def fs(c,d):
        l=np.linalg.norm(d,axis=1);hor=np.sqrt(d[:,0]**2+d[:,2]**2)/np.maximum(l,1e-6);arm=np.abs(c[:,0])>side*1.02;down=np.clip((ys-c[:,1])/(ys-yh),0,1)
        return np.where(arm,1.09+0*hor,1+hor*(.035+.115*down)+.022*(1-hor))
    pin=lambda B:((B[:,1]>ys+.62)&(np.abs(B[:,0])<side*.62)).astype(float)
    # le short sert de corps au maillot
    def fh(c,d):
        l=np.linalg.norm(d,axis=1);hor=np.sqrt(d[:,0]**2+d[:,2]**2)/np.maximum(l,1e-6);down=np.clip((yh+.6-c[:,1])/2.2,0,1);return 1+hor*(.02+.07*down)+.012*(1-hor)
    top=st[np.array(shorts.src)][:,1].max();pinh=lambda B:np.clip((B[:,1]-(top-.35))/.25,0,1)
    H,mh=run(key+'h',st,shorts,shorts1,fh,body,bn,pinh,.09,steps=100)
    hx,hk,hn=HI[key+'h'][3],HI[key+'h'][4],HI[key+'h'][5]
    col=np.concatenate([body,hx+hn*.03]);cn=np.concatenate([bn,hn])
    keep=~((np.arange(len(col))<len(body))&(col[:,1]<top)&(np.abs(col[:,0])<side));Sx,ms=run(key+'s',sk,shirt,shirt1,fs,col[keep],cn[keep],pin,.075,prep=tight)
    HI['last']=(key,);print('  tissu',key,'%d/%d sommets'%(len(HI[key+'s'][0]),len(Sx[0])),end=' ',flush=True)
    KEEP[key]=(ms,mh,shirt1,shorts1);return Sx,H,None
KEEP={}
def raster(img,uv,I,A,fn):
    S=img.shape[0]
    for t in I:
        p=uv[t]*S;x0,y0=np.floor(p.min(0)-1).astype(int);x1,y1=np.ceil(p.max(0)+1).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,S);y1=min(y1,S)
        if x1<=x0 or y1<=y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(d)<1e-9:continue
        a=((p[1,1]-p[2,1])*(gx-p[2,0])+(p[2,0]-p[1,0])*(gy-p[2,1]))/d;b=((p[2,1]-p[0,1])*(gx-p[2,0])+(p[0,0]-p[2,0])*(gy-p[2,1]))/d;c=1-a-b;m=(a>-.06)&(b>-.06)&(c>-.06)
        if m.any():img[y0:y1,x0:x1][m]=fn(t,a[m],b[m],c[m])
def bake_normal(key='as',S=1024,fn='/home/claude/proclub/tex/kit_n.jpg'):
    """plis fins : normale du tissu simulé exprimée dans le repère du maillage affiché"""
    ms,mh,p1,p2=KEEP[key];img=np.zeros((S,S,3));img[:]=[0,0,1]
    for part,m,kk in((p1,ms,'s'),(p2,mh,'h')):
        x,K,n,xm,J,nm=HI[key+kk];uv=np.array(part.uv);I=np.array(part.idx).reshape(-1,3)
        # sous-triangles : positions hautes par recherche du point du tissu fin le plus proche
        T=cKDTree(x)
        def f(t,a,b,c):
            P=a[:,None]*xm[m[t[0]]]+b[:,None]*xm[m[t[1]]]+c[:,None]*xm[m[t[2]]];N=a[:,None]*nm[m[t[0]]]+b[:,None]*nm[m[t[1]]]+c[:,None]*nm[m[t[2]]];N/=np.linalg.norm(N,axis=1,keepdims=True)
            d,j=T.query(P,k=6);w=1/(d+.01)**2;H=(n[j]*w[:,:,None]).sum(1);H/=np.linalg.norm(H,axis=1,keepdims=True)
            e1=xm[m[t[1]]]-xm[m[t[0]]];e2=xm[m[t[2]]]-xm[m[t[0]]];u1=uv[t[1]]-uv[t[0]];u2=uv[t[2]]-uv[t[0]];D=u1[0]*u2[1]-u2[0]*u1[1]
            if abs(D)<1e-12:return np.tile([0,0,1.],(len(a),1))
            Tt=(e1*u2[1]-e2*u1[1])/D;Bt=(e2*u1[0]-e1*u2[0])/D;Tt=Tt/np.linalg.norm(Tt);Bt=Bt/np.linalg.norm(Bt)
            return np.stack([H@Tt,H@Bt,np.maximum(.05,(H*N).sum(1))],1)
        raster(img,uv,I,None,f)
    np.save('/tmp/kitn.npy',img)
    return img
def aobake(P,N,idx,P2,idx2,gy,nr=48):
    from embreex import rtcore_scene as rs;from embreex.mesh_construction import TriangleMesh
    I=np.asarray(idx).reshape(-1,3);I2=np.asarray(idx2).reshape(-1,3)+len(P);V=np.concatenate([P,P2]).astype(np.float32);F=np.concatenate([I,I2]);sc=rs.EmbreeScene();TriangleMesh(sc,V[F])
    g=np.arange(nr)+.5;ph=g*2.39996;z=np.sqrt(1-g/nr);rr=np.sqrt(g/nr);loc=np.stack([rr*np.cos(ph),rr*np.sin(ph),z],1)
    a=np.where(np.abs(N[:,:1])<.8,[[1.,0,0]],[[0,1.,0]]);t=np.cross(a,N);t/=np.maximum(np.linalg.norm(t,axis=1,keepdims=True),1e-6);b=np.cross(N,t)
    occ=np.zeros(len(P))
    for l in loc:
        d=t*l[0]+b*l[1]+N*l[2];h=sc.run((P+N*.035+d*.02).astype(np.float32),d.astype(np.float32),query='DISTANCE');occ+=np.where(h<6,np.clip(1-h/3.2,0,1)**.6,0)+0.0*(h>1e6)
    return np.clip((1-occ/nr*1.15)*255,20,255).astype(np.uint8)

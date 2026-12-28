import json,numpy as np
from base import *
O=json.load(open('det.json'));ID=A(H['id']).reshape(H['K'],-1,3).astype(np.float32);S_=np.array(H['idS'])
nx=len(P);face=X[(np.array(A(H['src']))[X]<9409).all(1)]
def shape(c):return P+np.tensordot(np.array(c)*S_,ID,1)
def bary(a,b,c,p):
    d=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]);d=np.where(abs(d)<1e-12,1e-12,d)
    v=((p[0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(p[1]-a[:,1]))/d;w=((b[:,0]-a[:,0])*(p[1]-a[:,1])-(p[0]-a[:,0])*(b[:,1]-a[:,1]))/d;return np.stack([1-v-w,v,w],1)
UV=[];Z=[];SH=[]
for o in O:
    V=shape(o['c']);p=np.array(o['v'][0]).reshape(-1,3)[:478];k=28/900;x=np.stack([(p[:,0]-450)*k,-(p[:,1]-450)*k-1],1)
    n=np.cross(V[face[:,1]]-V[face[:,0]],V[face[:,2]]-V[face[:,0]]);F=face[n[:,2]>0];a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]];u=[]
    for i,q in enumerate(x[:468]):
        w=bary(a,b,c,q);m=w.min(1);ok=np.where(m>-1e-6)[0]
        if len(ok):j=ok[((np.stack([a[ok,2],b[ok,2],c[ok,2]],1))*w[ok]).sum(1).argmax()];ww=w[j]
        else:
            wc=np.clip(w,0,None);wc/=wc.sum(1,keepdims=True);qq=a*wc[:,:1]+b*wc[:,1:2]+c*wc[:,2:];j=np.hypot(*(qq[:,:2]-q).T).argmin();ww=wc[j]
        u.append((U[F[j]]*ww[:,None]).sum(0))
    UV.append(u);SH.append(V)
UV=np.array(UV);med=np.median(UV,0);e=np.abs(UV-med).max(2)*1024;print('dispersion uv px/1024 : moyenne',e.mean().round(1),'p95',np.percentile(e,95).round(1))
I=[];B=[];ua,ub,uc=U[face[:,0]],U[face[:,1]],U[face[:,2]]
for q in med:
    w=bary(ua,ub,uc,q);m=w.min(1);j=m.argmax()
    ww=np.clip(w[j],0,None);I.append(face[j]);B.append(ww/ww.sum())
I=np.array(I);B=np.array(B)
# contrôle : résidu 2D et biais
R=[]
for o,V in zip(O,SH):
    p=np.array(o['v'][0]).reshape(-1,3)[:468];k=28/900;x=np.stack([(p[:,0]-450)*k,-(p[:,1]-450)*k-1],1);R.append(x-(V[I]*B[...,None]).sum(1)[:,:2])
R=np.array(R);bi=R.mean(0);print('résidu mm',np.abs(R).mean()*10,'biais',np.abs(bi).mean()*10,'reste',np.abs(R-bi).mean()*10,'précision par point (écart type mm) min/max',(R-bi).std(0).mean(1).min()*10,(R-bi).std(0).mean(1).max()*10)
sd=(R-bi).std(0).mean(1)
json.dump({'tri':I.flatten().tolist(),'poids':(B*1000).round().astype(int).flatten().tolist(),'biais':(bi*1000).round().astype(int).flatten().tolist(),'conf':np.clip(.05/np.maximum(sd,.02),.2,2.5).round(2).tolist()},open('carte2.json','w'))

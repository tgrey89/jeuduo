"""Correspondance entre les 468 points du repère et le maillage de tête (triangle + barycentres), et biais moyen du repère en profondeur."""
from rd import *
s=h['parts']['skin'];uv=arr(s['uv']).reshape(-1,2).astype(float);T=arr(s['idx']).reshape(-1,3).astype(int)
hd=(uv[:,0]>.636)&(uv[:,1]>.14)&(uv[:,1]<.83);TH=T[hd[T].all(1)]
C=json.load(open('calib.json'));UV=[];mesh={};mp={}
def P(k):return arr(h['chars'][k]['skin']).reshape(-1,3)/8000.
def bary(a,b,c,p):
    d=(b[...,0]-a[...,0])*(c[...,1]-a[...,1])-(c[...,0]-a[...,0])*(b[...,1]-a[...,1]);d=np.where(abs(d)<1e-14,1e-14,d)
    v=((p[0]-a[...,0])*(c[...,1]-a[...,1])-(c[...,0]-a[...,0])*(p[1]-a[...,1]))/d;w=((b[...,0]-a[...,0])*(p[1]-a[...,1])-(p[0]-a[...,0])*(b[...,1]-a[...,1]))/d
    return np.stack([1-v-w,v,w],-1)
def loc(A,p,front=None,z=None):
    b=bary(A[TH[:,0]],A[TH[:,1]],A[TH[:,2]],p);m=b.min(1);
    if front is not None:m=np.where(front,m,-9)
    ok=np.where(m>-1e-6)[0]
    if len(ok):
        i=ok[np.argmax((z[TH[ok]]*b[ok]).sum(1))] if z is not None else ok[0];return i,b[i]
    bc=np.clip(b,0,None);bc/=bc.sum(1,keepdims=True);q=(A[TH]*bc[...,None]).sum(1);d=np.hypot(*(q[:,:2]-p).T)
    if front is not None:d=np.where(front,d,9)
    i=d.argmin();return i,bc[i]
for c in 'abcd':
    o=C[c+'0'];A=P(c+'_s');t=np.array(o['t']);q=np.array(o['r']['p']).reshape(-1,3)[:468]
    # le squelette du Figure place l'os 'Head' au même endroit que la géométrie au repos
    k=2*o['h']/768;x=np.stack([t[0]+(q[:,0]-384)*k,t[1]-(q[:,1]-384)*k,-q[:,2]*k],1);mp[c]=x
    n=np.cross(A[TH[:,1]]-A[TH[:,0]],A[TH[:,2]]-A[TH[:,0]]);fr=n[:,2]>0;u=[]
    for p in x:
        i,b=loc(A[:,:2],p[:2],fr,A[:,2]);u.append((uv[TH[i]]*b[:,None]).sum(0))
    UV.append(u)
UV=np.array(UV);med=np.median(UV,0);print('écart uv entre têtes (px/1024)',np.abs(UV-med).max(2).mean()*1024,np.percentile(np.abs(UV-med).max(2)*1024,95))
I=[];B=[]
for p in med:
    i,b=loc(uv,p);I.append(TH[i]);B.append(b)
I=np.array(I);B=np.array(B)
def sim(a,b):
    ma,mb=a.mean(0),b.mean(0);U,S,V=np.linalg.svd((b-mb).T@(a-ma));D=np.diag([1,1,np.sign(np.linalg.det(U@V))]);R=U@D@V;s=(S*np.diag(D)).sum()/((a-ma)**2).sum();return s,R,mb-s*R@ma
res=[]
for c in 'abcd':
    m=(P(c+'_s')[I]*B[...,None]).sum(1);s_,R,t=sim(mp[c],m);e=(s_*(R@mp[c].T).T+t)-m;res.append(e);print(c,'échelle',s_.round(3),'résidu mm',(np.abs(e)*1000).mean(0).round(2))
bi=np.mean(res,0);print('après biais',[(np.abs(e-bi)*1000).mean().round(2) for e in res],'biais max',np.abs(bi).max()*1000)
def biaisv(j):
    R=[]
    for c in 'abcd':
        o=C[c+str(j)];q=np.array(o['r']['p']).reshape(-1,3)[:468]*[1,-1,-1];m=(P(c+'_s')[I]*B[...,None]).sum(1);s_,Q,t=sim(q,m);R.append((s_*(Q@q.T).T+t)-m)
    b=np.mean(R,0);print('vue',j,'biais moyen mm',np.abs(b).mean()*1000,'reste',[(np.abs(r-b)*1000).mean().round(2) for r in R]);return (b*1e5).round().astype(int).flatten().tolist()
bg,bd=biaisv(1),biaisv(2)
# ancres fixes : sommets loin des points
A=P('a_s');m=(A[I]*B[...,None]).sum(1);d=np.sqrt(((A[:,None]-m[None])**2).sum(2)).min(1)
cand=[i for i in np.where(hd)[0] if d[i]>.05];sel=[cand[0]]
while len(sel)<70:
    dd=np.min(np.sqrt(((A[cand][:,None]-A[sel][None])**2).sum(2)),1);sel.append(cand[int(dd.argmax())])
print('ancres',len(sel),len(cand))
json.dump({'note':"Pour chacun des 468 points : 3 sommets du maillage de peau, 3 poids (1/1000) ; biais moyen du repère en 1/100 mm ; ancres : sommets du crâne et du cou qui ne bougent pas",'tri':I.flatten().tolist(),'poids':(B*1000).round().astype(int).flatten().tolist(),'biais':(bi*1e5).round().astype(int).flatten().tolist(),'biaisG':bg,'biaisD':bd,'ancres':[int(i) for i in sel]},open('/home/claude/proclub/scan/carte.json','w'),ensure_ascii=False)

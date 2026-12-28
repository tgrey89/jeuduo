"""Gestes ponctuels tirés des captures CMU, ajoutés à anims.bin (lecture seule des clips existants)."""
import sys;sys.path.insert(0,'/home/claude/build')
from retarget import *
import base64
P_='/home/claude/proclub/'
# nom : fichier, début, fin, contact (s dans la capture), lissage, garder le recul (0..1)
G=dict(
 tete=('13_39',1.15,2.30,None,1.0),
 tete2=('75_02',.36,1.40,None,1.0),
 releve=('85_07',5.72,6.95,None,1.0),
 roue=('49_07',.55,2.55,None,1.0),
 salto=('90_08',1.10,2.70,None,1.0),
 poulet=('20_01',2.0,6.5,None,1.0),
 joie=('79_69',1.9,5.0,None,1.0),
 joie2=('02_04',.42,2.05,None,1.0))
def geste(f,a,b,c,sg):
    B=BVH('/home/claude/assets/cmu/%s.bvh'%f);W,P=retarget(B);i0,i1=int(a/B.dt),min(B.n-2,int(b/B.dt));y=P[i0:i1,1]
    k=i0+int(y.argmax()) if c is None else int(c/B.dt)
    fw=W[i0:i0+int(.2/B.dt),0,:,2].mean(0);d=P[min(i1,i0+int(.5/B.dt))]-P[i0]
    if np.hypot(d[0],d[2])>1.0:fw=d
    Y=yaw([fw[0],fw[2]]);W2=Y@W;P2=(P-P[i0])@Y.T;P2[:,1]=P[:,1]
    m=round((i1-i0)*B.dt*30)+1;Q,p=resamp(local(W2),P2,i0,i1,m,B.dt)
    return dict(q=Q,p=p,dur=(i1-i0)*B.dt,contact=(k-i0)*B.dt,speed=0,loop=False)
def chute():
    a=geste('90_17',2.95,4.05,None,1.0);b=geste(*G['releve']);n=len(a['q']);y=a['p'][:,1];k=np.clip(np.arange(n)/n/.75,0,1);k=k*k*(3-2*k);y=y-k*(y[-1]-.17);y=np.maximum(y,.17)   # matelas de la capture retiré
    m=9;q0=a['q'][-1];Q=b['q'].copy();yb=b['p'][:,1].copy();q0=q0*np.sign((q0*Q[0]).sum(-1,keepdims=True)+1e-9)
    T=[];Y=[]
    for i in range(1,m):                                     # du dos à l'assise
        u=i/m;u=u*u*(3-2*u);q=q0*(1-u)+Q[0]*u;T.append(q/np.linalg.norm(q,axis=-1,keepdims=True));Y.append(y[-1]*(1-u)+yb[0]*u)
    q=np.concatenate([a['q'],np.array(T),Q]);p=np.zeros((len(q),3));p[:,1]=np.concatenate([y,Y,yb])
    return dict(q=q,p=p,dur=(len(q)-1)/30,contact=.35,speed=0,loop=False)
def ajoute(noms,dest):
    r=open('/home/claude/build/anims_v28.bin','rb').read();n=struct.unpack('<I',r[:4])[0];h=json.loads(r[4:4+n]);blob=bytearray(r[4+n:]);blob+=b'\0'*(-len(blob)%4)
    for k in noms:
        c=chute() if k=='chute' else geste(*G[k]);Q=np.round(c['q']*32767).astype('<i2');p=c['p'].copy();tr=p.copy();p[:,[0,2]]=0
        o={x:c[x] for x in('dur','contact','speed','loop')};o['n']=len(Q);o['q']=len(blob);blob+=Q.tobytes();o['p']=len(blob);blob+=np.round(p*1000).astype('<i2').tobytes();blob+=b'\0'*(-len(blob)%4);h['clips'][k]=o
        print(k,'n',len(Q),'dur',round(c['dur'],2),'pic',round(c['contact'],2),'bassin',p[:,1].min().round(2),p[:,1].max().round(2),'déplacement',tr[-1,[0,2]].round(2))
    hh=json.dumps(h).encode();hh+=b' '*((-len(hh)-4)%4);r=struct.pack('<I',len(hh))+hh+bytes(blob);open(dest+'anims.bin','wb').write(r);json.dump({'base64':base64.b64encode(r).decode()},open(dest+'anims.json','w'));print(len(r)//1024,'Ko')
if __name__=='__main__':ajoute(sys.argv[1].split(',') if len(sys.argv)>1 else ['tete','tete2','chute','releve','joie','joie2','roue','salto','poulet'],P_)

"""Base de déplacements pour le motion matching : prises CMU + foulées construites, 30 i/s.
Sortie proclub/pas.json : {base64: gzip(entête JSON + blocs)}"""
import sys,json,struct,gzip,base64,numpy as np
from multiprocessing import Pool
sys.path.insert(0,'/home/claude/build')
from retarget import *
from scipy.ndimage import gaussian_filter1d as gf,minimum_filter1d as mf
A='/home/claude/assets/cmu/'
# prise : (début, fin) en secondes, None = tout ; t : 0 foot, 1 défense
L={}
for s in '104_02 104_04 104_06 104_08 104_09 104_10 104_37 104_48 104_53 104_54 104_55 104_56 104_57 127_03 127_04 127_05 127_06 127_07 127_08 127_09 127_10 127_11 127_12 127_13 127_14 127_15 127_16 127_17 127_18 127_19 127_20 128_02 128_03 139_12 139_13 143_02 143_03 143_04 143_42 141_03 16_08 16_11 16_13 16_17 16_19 16_33 16_34 16_36 16_37 16_38 16_39 16_40 16_41 16_42 16_43 16_44 16_46 16_48 16_49 16_50 16_51 16_52 16_53 16_54 16_55 16_56 16_57 102_05 102_06 102_07 102_08 102_10 38_03 35_17 35_18 35_20 35_22 09_12 141_01 141_02 143_01 09_01 09_04 02_03 141_31 143_39 111_01'.split():L[s]=None
L.update({'102_22':None,'102_24':None,'102_25':None,'102_26':None,'102_27':None,'102_28':None,'102_29':None,'40_02':(1,14),'41_02':(1,15),'69_36':(1,9),'69_46':(1,11)})
nb=len(BO);ix=BO.index
def pin(x,s):  # lissage qui garde la vitesse aux bords
    n=len(x);k=int(4*s)+1;k=min(k,n-1);m=min(6,n-1);v0=(x[m]-x[0])/m;v1=(x[-1]-x[-1-m])/m
    e=np.concatenate([x[0]+v0*np.arange(-k,0)[:,None],x,x[-1]+v1*np.arange(1,k+1)[:,None]]);return gf(e,s,axis=0)[k:k+n]
def semelles(W,root):
    o=[]
    for S in('Left','Right'):
        p=root.copy()
        for a,b in(('Hips',S+'UpLeg'),(S+'UpLeg',S+'Leg'),(S+'Leg',S+'Foot')):p=p+np.einsum('nij,j->ni',W[:,ix(a)],JT[ix(b)]-JT[ix(a)])
        a=JT[ix(S+'Foot')];t=JT[ix(S+'ToeBase')];F=W[:,ix(S+'Foot')]
        o+=[p+F@np.array([t[0]-a[0],-a[1],t[2]-a[2]]),p+F@np.array([0,-a[1],-.055])]
    return o
def prise(a):
    f,r=a;b=BVH(A+f+'.bvh');W,root=retarget(b);st=round(1/b.dt/30)
    W=W[2::st];root=root[2::st]
    if r:i,j=int(r[0]*30),int(r[1]*30);W=W[i:j];root=root[i:j]
    so=np.stack(semelles(W,root));low=so[...,1].min(0);k=mf(low,17,mode='nearest');k=pin(k[:,None],5)[:,0];root[:,1]-=k
    so[...,1]-=k;g=[]
    h=W[:,0]@np.array([0,0,1.]);ya=np.unwrap(np.arctan2(h[:,0],h[:,2]));ya=pin(ya[:,None],5)[:,0]
    xz=pin(root[:,[0,2]],3.6);n=len(W);c,s=np.cos(-ya),np.sin(-ya);Ry=np.zeros((n,3,3));Ry[:,0,0]=c;Ry[:,0,2]=s;Ry[:,1,1]=1;Ry[:,2,0]=-s;Ry[:,2,2]=c
    q=local(np.einsum('nij,nkjl->nkil',Ry,W));d=root[:,[0,2]]-xz;off=np.stack([c*d[:,0]+s*d[:,1],-s*d[:,0]+c*d[:,1]],1)
    q=gf(q,.55,axis=0);q/=np.linalg.norm(q,axis=-1,keepdims=True)
    # glissement des pieds posés, m/s
    sk=[]
    for z in(0,1,2,3):
        v=np.linalg.norm(np.gradient(so[z][:,[0,2]],axis=0),axis=1)*30;m=so[z][:,1]<.02;sk+=list(v[m])
    e=xz-xz[0];a0=ya[0];e=np.stack([e[:,0]*np.cos(a0)-e[:,1]*np.sin(a0),e[:,0]*np.sin(a0)+e[:,1]*np.cos(a0)],1)
    # mains plus hautes que le menton : gestes étrangers au jeu, on coupe la prise
    bad=np.zeros(len(W),bool)
    for S in('Left','Right'):
        p=root.copy()
        for a_,b_ in(('Hips','Spine'),('Spine','Spine1'),('Spine1','Spine2'),('Spine2',S+'Shoulder'),(S+'Shoulder',S+'Arm'),(S+'Arm',S+'ForeArm'),(S+'ForeArm',S+'Hand')):p=p+np.einsum('nij,j->ni',W[:,ix(a_)],JT[ix(b_)]-JT[ix(a_)])
        bad|=p[:,1]>root[:,1]+.48
    global MAUV;MAUV=bad
    return f,q,np.stack([off[:,0],root[:,1],off[:,1]],1),e,ya-ya[0],float(np.median(sk)) if sk else -1,low.min(),bad
def cycles():
    b=open('/home/claude/proclub/anims.bin','rb').read();n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);D=b[4+n:]
    for k in('walk','jog','run','fast','sprint'):
        c=h['clips'][k];m=c['n'];Q=np.frombuffer(D,'<i2',m*nb*4,c['q']).reshape(m,nb,4)/32767.;R=np.frombuffer(D,'<i2',m*3,c['p']).reshape(m,3)/1000.
        T=c['dur'];N=round(3*T*30);t=np.arange(N)/30/T%1*m;i=t.astype(int);f=t-i;j=(i+1)%m;a,bb=Q[i],Q[j].copy();s=(a*bb).sum(-1)<0;bb[s]*=-1;q=a*(1-f)[:,None,None]+bb*f[:,None,None];q/=np.linalg.norm(q,axis=-1,keepdims=True)
        for g in range(1,N):
            s=(q[g]*q[g-1]).sum(-1)<0;q[g][s]*=-1
        r=R[i]*(1-f)[:,None]+R[j]*f[:,None];z=np.arange(N)/30*c['speed'];yield '*'+k,q,r,np.stack([z*0,z],1),z*0,0.,0.,np.zeros(N,bool)
if __name__=='__main__':
    with Pool() as p:O=p.map(prise,L.items())
    O+=list(cycles());D=[]
    for f,q,r,xz,ya,sk,lo,bad in O:
        i=0;n=len(q)
        while i<n:
            if bad[i]:i+=1;continue
            j=i
            while j<n and not bad[j]:j+=1
            if j-i>=(33 if f[0]!='*' else 18):D.append((f,q[i:j],r[i:j],xz[i:j],ya[i:j],sk,lo))
            i=j
        if bad.any():print('coupé',f,int(bad.sum()))
    O=D;blob=bytearray();C=[];tot=0
    for f,q,r,xz,ya,sk,lo in O:
        n=len(q);print(f,n,'glisse %.2f bas %.2f v %.1f'%(sk,lo,np.linalg.norm(np.diff(xz,axis=0),axis=1).max()*30),end=' | ')
        C.append(dict(f=f,n=n,o=tot));tot+=n
    Q=np.concatenate([np.round(o[1]*32767).astype('<i2') for o in O]);R=np.concatenate([np.round(np.c_[o[2]*1000,o[3]*1000,(o[4]+np.pi)%(2*np.pi)*5000-np.pi*5000]).astype('<i2') for o in O])
    # par canal, en différences : se compresse bien mieux
    dq=np.diff(Q.reshape(tot,-1),axis=0,prepend=0).astype('<i2').T.copy();dr=np.diff(R,axis=0,prepend=0).astype('<i2').T.copy()
    sp=lambda a:np.frombuffer(a.tobytes(),np.uint8).reshape(-1,2).T.copy().tobytes()
    H_=json.dumps(dict(n=tot,bones=BO,clips=C)).encode();raw=struct.pack('<I',len(H_))+H_+sp(dq)+sp(dr);z=gzip.compress(raw,9)
    json.dump({'base64':base64.b64encode(z).decode()},open('/home/claude/proclub/pas.json','w'));print('\nimages',tot,'secondes',tot/30,'Mo',len(z)*4/3/1e6)

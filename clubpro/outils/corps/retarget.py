"""Captures CMU -> clips sur le squelette des joueurs. Sortie anims.bin : quaternions locaux int16, hauteur/lateral bassin, 30 i/s."""
import sys,json,struct,numpy as np
sys.path.insert(0,'.')
from bvh import *
U=0.0254/0.45
raw=open('/home/claude/proclub/players.bin','rb').read();n=struct.unpack('<I',raw[:4])[0];H=json.loads(raw[4:4+n]);BO=H['bones'];PA=H['parent'];JT=np.array(H['chars']['a_s']['joints'])
SRC={'Hips':'Hips','Spine':'LowerBack','Spine1':'Spine','Spine2':'Spine1','Neck':'Neck','Head':'Head'}
for s in('Left','Right'):
    for b in('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'):SRC[s+b]=s+b
CH={'Arm':'ForeArm','ForeArm':'Hand','UpLeg':'Leg','Leg':'Foot','Foot':'ToeBase'}
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def retarget(b):
    W=np.zeros((b.n,len(BO),3,3))
    for j,nm in enumerate(BO):
        s=SRC[nm];i=b.i[s];A=np.eye(3)
        for side in('Left','Right'):
            if nm.startswith(side):
                k=nm[len(side):]
                if k=='Hand':k='ForeArm'
                if k in CH:
                    if k=='ForeArm' : p,q=side+'ForeArm',side+'Hand'
                    else:p,q=side+k,side+CH[k]
                    td=JT[BO.index(q)]-JT[BO.index(p)];sd=b.P[b.i[SRC[q]]][0]-b.P[b.i[SRC[p]]][0];A=align(td,sd)
                if k=='ToeBase':
                    p,q=side+'Foot',side+'ToeBase';td=JT[BO.index(q)]-JT[BO.index(p)];sd=b.P[b.i[q]][0]-b.P[b.i[p]][0];A=align(td,sd)
        W[:,j]=b.R[i]@b.R[i][0].T@A
    leg=lambda X,a,b,c:np.linalg.norm(X(b)-X(a))+np.linalg.norm(X(c)-X(b))
    k=leg(lambda n:JT[BO.index(n)],'LeftUpLeg','LeftLeg','LeftFoot')/leg(lambda n:b.P[b.i[n]][0]*U,'LeftUpLeg','LeftLeg','LeftFoot')
    return W,b.P[0]*U*k
def yaw(d):  # rotation Y amenant d (x,z) sur +z
    a=-np.arctan2(d[0],d[1]);c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def quat(R):
    q=np.zeros(R.shape[:-2]+(4,));m=R
    t=np.stack([1+m[...,0,0]-m[...,1,1]-m[...,2,2],1-m[...,0,0]+m[...,1,1]-m[...,2,2],1-m[...,0,0]-m[...,1,1]+m[...,2,2],1+m[...,0,0]+m[...,1,1]+m[...,2,2]],-1);k=t.argmax(-1)
    c=[np.stack([t[...,0],m[...,1,0]+m[...,0,1],m[...,0,2]+m[...,2,0],m[...,2,1]-m[...,1,2]],-1),np.stack([m[...,1,0]+m[...,0,1],t[...,1],m[...,2,1]+m[...,1,2],m[...,0,2]-m[...,2,0]],-1),np.stack([m[...,0,2]+m[...,2,0],m[...,2,1]+m[...,1,2],t[...,2],m[...,1,0]-m[...,0,1]],-1),np.stack([m[...,2,1]-m[...,1,2],m[...,0,2]-m[...,2,0],m[...,1,0]-m[...,0,1],t[...,3]],-1)]
    for i in range(4):q[k==i]=c[i][k==i]
    return q/np.linalg.norm(q,axis=-1,keepdims=True)
def local(W):
    L=W.copy()
    for j,p in enumerate(PA):
        if p>=0:L[:,j]=np.swapaxes(W[:,p],-1,-2)@W[:,j]
    q=quat(L)
    for f in range(1,len(q)):
        s=(q[f]*q[f-1]).sum(-1)<0;q[f][s]*=-1
    return q
def resamp(q,p,t0,t1,m,dt):
    t=(t0+(t1-t0)*np.arange(m)/m) if m>0 else None
    i=np.clip(np.floor(t).astype(int),0,len(q)-2);f=(t-i)[:,None,None];a=q[i]*(1-f)+q[i+1]*f;a/=np.linalg.norm(a,axis=-1,keepdims=True)
    f=f[:,:,0];return a,p[i]*(1-f)+p[i+1]*f
CL={};SB='t_143_01'
def feet(W,root):  # position avant du pied droit relative au bassin
    def ch(names):
        p=root*0;j=0
        for a,b in zip(names[:-1],names[1:]):
            ia,ib=BO.index(a),BO.index(b);p=p+np.einsum('nij,j->ni',W[:,ia],JT[ib]-JT[ia])
        return p
    return ch(['Hips','RightUpLeg','RightLeg','RightFoot','RightToeBase']),ch(['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase'])

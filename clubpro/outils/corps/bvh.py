import numpy as np
def Rx(a,ax):
    c,s=np.cos(a),np.sin(a);R=np.zeros(a.shape+(3,3))
    i,j,k={'X':(0,1,2),'Y':(1,2,0),'Z':(2,0,1)}[ax]
    R[...,i,i]=1;R[...,j,j]=c;R[...,k,k]=c;R[...,j,k]=-s;R[...,k,j]=s;return R
class BVH:
    def __init__(s,f):
        L=open(f).read().split('MOTION');s.names=[];s.par=[];s.off=[];s.ch=[];st=[];cur=-1;end=False
        for l in L[0].splitlines():
            t=l.split()
            if not t:continue
            if t[0] in('ROOT','JOINT'):s.names.append(t[1]);s.par.append(cur);s.off.append(None);s.ch.append([]);new=len(s.names)-1;end=False
            elif t[0]=='End':end=True
            elif t[0]=='{':
                st.append(cur);
                if not end:cur=new
            elif t[0]=='}':cur=st.pop();end=False
            elif t[0]=='OFFSET' and not end:s.off[cur]=[float(x) for x in t[1:4]]
            elif t[0]=='CHANNELS':s.ch[cur]=t[2:]
        m=L[1].strip().splitlines();s.dt=float(m[1].split()[-1]);D=np.array([[float(x) for x in r.split()] for r in m[2:] if r.strip()]);s.n=len(D)
        k=0;s.R=[];s.P=[];s.off=np.array(s.off)
        for j in range(len(s.names)):
            R=np.tile(np.eye(3),(s.n,1,1));p=np.tile(s.off[j],(s.n,1))
            for c in s.ch[j]:
                v=D[:,k];k+=1
                if c.endswith('position'):p[:,'XYZ'.index(c[0])]=v+(0 if j==0 else 0)
                else:R=R@Rx(np.radians(v),c[0])
            if s.par[j]<0:s.R.append(R);s.P.append(p)
            else:
                q=s.par[j];s.R.append(s.R[q]@R);s.P.append(s.P[q]+np.einsum('nij,nj->ni',s.R[q],p))
        s.i={n:j for j,n in enumerate(s.names)}

# mesure des prises : vitesse, durée, virage, saccade
import sys,glob,numpy as np
from multiprocessing import Pool
sys.path.insert(0,'/home/claude/build')
from retarget import *
from scipy.ndimage import gaussian_filter1d as gf
def go(f):
    try:
        b=BVH(f);W,root=retarget(b);fps=round(1/b.dt);st=max(1,round(fps/30));W=W[1::st];root=root[1::st]
        h=W[:,0]@np.array([0,0,1.]);v=np.gradient(gf(root[:,[0,2]],3,axis=0),axis=0)*30;s=np.linalg.norm(v,axis=1);fa=np.unwrap(np.arctan2(h[:,0],h[:,2]));fa=gf(fa,4);tr=np.degrees(np.gradient(fa)*30);u=np.stack([np.sin(fa),np.cos(fa)],1);fw=(v*u).sum(1);la=v[:,0]*u[:,1]-v[:,1]*u[:,0]
        return f[-10:-4],fps,len(W)/30,s.mean(),s.max(),np.abs(tr).max(),fw.min(),fw.max(),np.abs(la).max(),root[:,1].min(),root[:,1].max()
    except Exception as e:return f,str(e)
if __name__=='__main__':
    F=sorted(glob.glob('/home/claude/assets/cmu/*.bvh'))
    with Pool() as p:
        for r in p.imap(go,F):print(*(x if isinstance(x,str) else '%.2f'%x if isinstance(x,float) else str(x) for x in r))

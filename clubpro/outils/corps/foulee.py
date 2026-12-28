"""Foulées de course par allure, construites sur le squelette des joueurs à partir de repères biomécaniques
(cadence, temps d'appui, angles de hanche, genou, cheville, bras). Pendant l'appui, la plante du pied recule exactement
à la vitesse de course : aucun glissement par construction. Remplace jog, run, sprint et ajoute fast dans anims.bin."""
import json,struct,sys,numpy as np
from scipy.interpolate import CubicSpline,PchipInterpolator
from scipy.spatial.transform import Rotation as Ro
P='/home/claude/proclub/'
raw=open(P+'players.bin','rb').read();n=struct.unpack('<I',raw[:4])[0];H=json.loads(raw[4:4+n]);BO=H['bones'];PA=H['parent'];JT=np.array(H['chars']['a_s']['joints']);ix=BO.index;D=np.pi/180
def al(a,b):
    a=np.array(a,float);b=np.array(b,float);a/=np.linalg.norm(a);b/=np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
Rx=lambda a:Ro.from_euler('x',a).as_matrix();Ry=lambda a:Ro.from_euler('y',a).as_matrix();Rz=lambda a:Ro.from_euler('z',a).as_matrix()
"""v allure, T cycle (s), tc appui (s), th cuisse max avant (°) et instant, kn genou max et instant, km genou à mi-appui, av/ar part de l'appui devant,
   tr buste, ép (épaule milieu, amplitude), co (coude milieu, amplitude), pit pose du pied, lev bascule du pied au décollage"""
A=dict(
 jog =dict(v=3.2,T=.735,tc=.245,th=(34,.80),kn=(78,.62),km=41,av=.43,tr=5,ep=(-16,20),co=(94,8),pit=7,lev=62,yaw=5,D=1.35),
 run =dict(v=4.7,T=.665,tc=.178,th=(45,.755),kn=(98,.575),km=42,av=.43,tr=6.5,ep=(-15,29),co=(96,14),pit=4,lev=66,yaw=7,D=1.25),
 fast=dict(v=6.3,T=.575,tc=.136,th=(57,.71),kn=(112,.535),km=41,av=.43,tr=8,ep=(-16,38),co=(98,20),pit=0,lev=70,yaw=8.5,D=1.15),
 sprint=dict(v=8.0,T=.482,tc=.105,th=(68,.665),kn=(124,.50),km=38,av=.44,tr=8,ep=(-14,46),co=(98,26),pit=-5,lev=72,yaw=9.5,D=1.0))
g=9.81;N=28
def cycle(a):
    v,T,tc=a['v'],a['T'],a['tc'];tf=T/2-tc;vy=g*tf/2;Dp=vy*tc/np.pi*a['D'];sc=tc/T
    def py(t):                                     # hauteur du bassin, deux appuis par cycle ; t=0 : pose du pied droit
        s=t%(T/2);return -Dp*np.sin(np.pi*s/tc) if s<tc else vy*(s-tc)-g*(s-tc)**2/2
    legs={}
    for sd,S in((-1,'Right'),(1,'Left')):
        h,k,an,to=[JT[ix(S+b)] for b in('UpLeg','Leg','Foot','ToeBase')];l1,l2=np.linalg.norm(k-h),np.linalg.norm(an-k);bl=np.array([-an[1],to[2]-an[2]]) # (y,z) plante / cheville
        legs[S]=(h,k,an,to,l1,l2,bl)
    h,k,an,to,l1,l2,bl=legs['Right']
    def ank(pit,z):                                # cheville quand la plante est en z au sol ; pit>0 pointe relevée (le talon touche alors)
        c,s=np.cos(pit),np.sin(pit)
        if pit>0:                                  # roule sur le talon
            by,bz=bl[0],-.055;y=-(by*c+bz*s);return y,z-(bl[1]*c-bl[0]*s)
        y=-(bl[0]*c+bl[1]*s);return y,z-(bl[1]*c-bl[0]*s)
    ts=np.linspace(0,1,15);pit=PchipInterpolator([0,.22,.5,.78,1],[a['pit'],0,-4 if v>5 else 0,-a['lev']*.36,-a['lev']])(ts)*D
    zt=v*tc*(a['av']-ts)
    ya,za=np.array([ank(p,z) for p,z in zip(pit,zt)]).T
    def ik(hy,y,z):                                # hanche en (hy,0) -> cuisse, genou
        dy,dz=hy-y,z;r=np.hypot(dy,dz);r=min(r,(l1+l2)*.9995);kn=np.pi-np.arccos(np.clip((l1*l1+l2*l2-r*r)/(2*l1*l2),-1,1));al_=np.arctan2(dz,dy);be=np.arccos(np.clip((l1*l1+r*r-l2*l2)/(2*l1*r),-1,1));return al_+be,kn
    # hauteur de hanche : genou voulu à mi-appui, puis abaissée si la jambe serait trop courte à la pose ou au décollage
    km=a['km']*D;r=np.sqrt(l1*l1+l2*l2+2*l1*l2*np.cos(km));m=7;hy0=ya[m]+np.sqrt(r*r-za[m]**2)-py(ts[m]*tc)
    for i in range(15):
        mx=(l1+l2)*.9985;hy0=min(hy0,ya[i]+np.sqrt(max(1e-4,mx*mx-za[i]**2))-py(ts[i]*tc))
    th,kn=np.array([ik(hy0+py(t*tc),y,z) for t,y,z in zip(ts,ya,za)]).T
    sp=lambda x,y:CubicSpline(np.r_[x,x[0]+1],np.r_[y,y[0]],bc_type='periodic')
    pk,tk=a['th'];qk,uk=a['kn']
    st=ts*sc
    TH=sp(np.r_[st,sc+.055,tk,.93],np.r_[th,min(th[-1],th.min())-1.5*D,pk*D,th[0]+(5+.09*pk)*D])
    pp=lambda x,y:(lambda f,x0:(lambda t:f(x0+(np.asarray(t)-x0)%1)))(PchipInterpolator(np.r_[x[-3:]-1,x,x[:3]+1],np.r_[y[-3:],y,y[:3]]),0.)
    KN=pp(np.r_[st,uk,.915],np.r_[kn,qk*D,max(10*D,kn[0]-6*D)])
    fo=th*0+pit                                    # tangage du pied dans le monde
    ph=np.linspace(0,1,400,endpoint=False)
    # en vol : cheville proche du neutre, pointe un peu tombante puis relevée avant la pose
    an_=lambda x,y:x
    AN=sp(np.r_[st,sc+.10,uk,.80,.95],np.r_[pit-(th-kn),-18*D,2*D,6*D,(pit[0]-(th[0]-kn[0]))])
    out=np.zeros((N,len(BO),3,3));root=np.zeros((N,3))
    # phase 0 du jeu : pied droit le plus en avant du bassin
    f=ph;zz=l1*np.sin(TH(f))+l2*np.sin(TH(f)-KN(f));p0=f[zz.argmax()]
    for i in range(N):
        u=(i/N+p0)%1;t=u*T
        c1=np.cos(2*np.pi*(u-p0))                  # +1 : jambe droite devant
        s2=np.sin(np.pi*2*(u-sc/2)+np.pi/2)        # +1 : milieu de l'appui droit
        yw=a['yaw']*D*c1;W=np.repeat(np.eye(3)[None],len(BO),0)
        pel=Ry(yw)@Rz(-3.6*D*s2)@Rx(7*D);W[ix('Hips')]=pel      # hanche droite avancée quand la jambe droite est devant ; bassin qui tombe côté jambe libre
        tr=a['tr']*D;sh=-1.25*yw                   # épaules à l'opposé du bassin
        W[ix('Spine')]=Ry(yw*.45)@Rz(-1.2*D*s2)@Rx(tr*.6+2*D);W[ix('Spine1')]=Ry(yw*.45+(sh-yw*.45)*.5)@Rz(1.2*D*s2)@Rx(tr*.95);W[ix('Spine2')]=Ry(sh)@Rz(2*D*s2)@Rx(tr*1.15)
        W[ix('Neck')]=Ry(sh*.45)@Rx(tr*.8);W[ix('Head')]=Ry(sh*.1)@Rx(tr*.25+1*D)
        for sd,S,uu in((-1,'Right',u),(1,'Left',(u+.5)%1)):
            h,k,an,to,_,_,_=legs[S];x,q,w=TH(uu),KN(uu),AN(uu)
            ad=sd*(-2.6-.22*v)*D                   # les pieds se rapprochent de l'axe avec la vitesse
            fl=np.array([np.sin(ad),-np.cos(ad),0]);M=lambda e:Rz(ad*0)@Rx(-e)
            W[ix(S+'UpLeg')]=M(x)@al(k-h,fl);W[ix(S+'Leg')]=M(x-q)@al(an-k,fl);W[ix(S+'Foot')]=Ry(sd*5*D)@M(x-q+w);W[ix(S+'ToeBase')]=W[ix(S+'Foot')]@Rx(-max(0,-(x-q+w)-8*D)*.75) if uu<sc else W[ix(S+'Foot')]
            # bras : opposé à la jambe du même côté
            c=np.cos(2*np.pi*(uu-p0)+.12);sa=(a['ep'][0]-a['ep'][1]*c)*D;ce=(a['co'][0]+a['co'][1]*(-.6*c+.5*np.sin(2*np.pi*(uu-p0)+.12)))*D    # coude : se ferme devant, s'ouvre quand le bras redescend
            B0=Ry(sh);ab=(15+.6*v)*D
            up=B0@np.array([sd*np.sin(ab),-np.cos(ab)*np.cos(sa),np.cos(ab)*np.sin(sa)]);
            e=sa+ce;inn=(9+7*np.clip(np.sin(sa)+.45,0,1))*D
            fo_=B0@np.array([-sd*np.sin(inn)*np.sin(np.clip(ce,0,1.6)),-np.cos(e)*np.cos(inn),np.sin(e)*np.cos(inn)])
            s_,e_,h_=[JT[ix(S+b)] for b in('Arm','ForeArm','Hand')];W[ix(S+'Shoulder')]=W[ix('Spine2')]@Ry(-sd*sa*.12)
            W[ix(S+'Arm')]=al(e_-s_,up);W[ix(S+'ForeArm')]=al(h_-e_,fo_);W[ix(S+'Hand')]=W[ix(S+'ForeArm')]
        out[i]=W;root[i]=[.012*np.sin(2*np.pi*(u-sc/2)+np.pi/2)*-1,hy0+py(t)+(JT[0][1]-JT[ix('RightUpLeg')][1]),0]
    L=out.copy()
    for j,p in enumerate(PA):
        if p>=0:L[:,j]=np.swapaxes(out[:,p],-1,-2)@out[:,j]
    q=Ro.from_matrix(L.reshape(-1,3,3)).as_quat().reshape(N,len(BO),4)
    for f in range(1,N):
        s=(q[f]*q[f-1]).sum(-1)<0;q[f][s]*=-1
    tt=TH(ph)/D;kk=KN(ph)/D
    print('v %.1f cadence %.0f foulée %.2f appui %.0f%% | cuisse %.0f à %.0f, genou %.0f à %.0f (pose %.0f, mi %.0f, fin %.0f) bassin %.1f cm hanche %.3f'%(v,120/T,v*T,sc*100,tt.min(),tt.max(),kk.min(),kk.max(),kn[0]/D,kn[7]/D,kn[-1]/D,(max(py(t) for t in ph*T)+Dp)*100,hy0))
    if v<3.5:print('jambe',l1,l2,'cheville',an[1])
    return dict(q=q,p=root,dur=T,speed=v,dir=[0,v],loop=True)
if __name__=='__main__':
    b=open('/home/claude/build/anims_cmu.bin','rb').read() if len(sys.argv)<2 else None
    n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);old=b[4+n:];C={};blob=bytearray()
    nb=len(BO)
    for k,c in h['clips'].items():
        c=dict(c);c['Q']=np.frombuffer(old,'<i2',c['n']*nb*4,c['q']).reshape(-1,nb,4);c['P']=np.frombuffer(old,'<i2',c['n']*3,c['p']).reshape(-1,3);C[k]=c
    from scipy.ndimage import gaussian_filter1d
    for k,sg in(('idle',5),('ready',.8),('walk',.9),('back',.9),('shuf',.7)):      # lisser : le bruit de capture se voyait à l'arrêt
        c=C[k];Q=c['Q'].astype(float)
        for f in range(1,len(Q)):
            m=(Q[f]*Q[f-1]).sum(-1)<0;Q[f][m]*=-1
        Q=gaussian_filter1d(Q,sg,axis=0,mode='wrap');Q/=np.linalg.norm(Q,axis=-1,keepdims=True);c['Q']=np.round(Q*32767).astype('<i2');c['P']=np.round(gaussian_filter1d(c['P'].astype(float),sg,axis=0,mode='wrap')).astype('<i2')
    for k,a in A.items():
        c=cycle(a);C[k]=dict({x:c[x] for x in('dur','speed','dir','loop')},n=N,Q=np.round(c['q']*32767).astype('<i2'),P=np.round(c['p']*1000).astype('<i2'))
    out={}
    for k,c in C.items():
        o={x:y for x,y in c.items() if x not in('Q','P','q','p')};o['q']=len(blob);blob+=c['Q'].astype('<i2').tobytes();o['p']=len(blob);blob+=c['P'].astype('<i2').tobytes();blob+=b'\0'*(-len(blob)%4);out[k]=o
    hh=json.dumps({'bones':BO,'clips':out}).encode();hh+=b' '*((-len(hh)-4)%4);r=struct.pack('<I',len(hh))+hh+bytes(blob);open(P+'anims.bin','wb').write(r)
    import base64;json.dump({'base64':base64.b64encode(r).decode()},open(P+'anims.json','w'))

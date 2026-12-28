"""Gestes de football : animations de Gameplay Football (domaine public, dépôt google-research/football) -> clips du jeu.
Usage : python football.py <dossier animations> <anims.json en entrée> <anims.json en sortie>
Relançable : les clips déjà présents sous les mêmes noms sont remplacés.
Source : clés rares à 100 i/s, z vers le haut, le joueur regarde vers -y. Jeu : y vers le haut, regard vers +z, gauche en +x."""
import sys,os,json,struct,base64,numpy as np
def gaussian_filter1d(x,s,axis=0,mode='nearest'):
    r=int(4*s+.5);k=np.exp(-.5*(np.arange(-r,r+1)/s)**2);k/=k.sum();n=len(x);i=np.clip(np.arange(n)[:,None]+np.arange(-r,r+1),0,n-1);return np.einsum('ij...,j->i...',x[i],k)
def pchip(T,V,t):                                           # courbe lisse qui ne dépasse jamais les clés (Fritsch-Carlson)
    h=np.diff(T)[:,None];d=np.diff(V,axis=0)/h;m=np.zeros_like(V)
    if len(T)>2:
        w1=2*h[1:]+h[:-1];w2=h[1:]+2*h[:-1];ok=d[:-1]*d[1:]>0
        with np.errstate(divide='ignore',invalid='ignore'):m[1:-1]=np.where(ok,(w1+w2)/(w1/d[:-1]+w2/d[1:]),0)
    m[0]=d[0];m[-1]=d[-1];i=np.clip(np.searchsorted(T,t,side='right')-1,0,len(T)-2);H=h[i];u=((t-T[i])[:,None])/H
    return (1+2*u)*(1-u)**2*V[i]+u*(1-u)**2*H*m[i]+u*u*(3-2*u)*V[i+1]+u*u*(u-1)*H*m[i+1]
IPS=40
LEVE_DOS='movement_special/idle/special/000_stand_up_from_back';LEVE_VENTRE='movement_special/idle/special/000_stand_up_from_front'
# nom : source, suite (relevé) ou None, attente au sol (s)
CLIPS=dict(
 tacle=('sliding/sprint/000',LEVE_DOS,.06),
 tacle2=('sliding/walk/000',LEVE_DOS,.06),
 retourne=('shot/idle/180_bicycle',LEVE_DOS,.30),
 plongeante=('shot/sprint/000_headerdive',LEVE_VENTRE,.22),
 volee=('shot/dribble/090_zidane',None,0),
 poitrine=('trap/idle/highballs/000_chest',None,0),
 chute2=('trip/trip_t3/sprint/000',LEVE_VENTRE,.55),
 g_sol=('deflect/idle/090_ground_deflect_far',None,0),
 g_solp=('deflect/idle/090_ground_holdball_close',None,0),
 g_mi=('deflect/idle/090_midheight_deflect_far',None,0),
 g_mip=('deflect/idle/090_midheight_holdball_close',None,0),
 g_buste=('deflect/idle/090_trunk_deflect_far',None,0),
 g_haut=('deflect/idle/090_high_deflect_far',None,0),
 g_bas=('deflect/idle/000_ground_holdball',None,0),
 g_genou=('deflect/idle/000_kneeheight_holdball',None,0),
 g_face=('deflect/idle/000_trunk_holdball',None,0),
 g_prise=('deflect/idle/000_high_holdball',None,0),
 g_boxe=('deflect/idle/000_high_deflect_far',None,0),
 g_leve=(LEVE_VENTRE,None,0))
SRC={'body':None,'middle':'body','neck':'middle'}
for s in('left','right'):SRC.update({s+'_shoulder':'middle',s+'_elbow':s+'_shoulder',s+'_thigh':'body',s+'_knee':s+'_thigh',s+'_ankle':s+'_knee'})
def lire(f):
    P={};ballon=None
    for l in open(f):
        q=[x for x in l.strip().split(',') if x!='']
        if len(q)<5:continue
        if q[0]=='extension':ballon=(int(q[2]),[float(x) for x in q[3:6]]);continue
        n=3 if q[0]=='player' else 4
        if q[0]!='player' and q[0] not in SRC:continue
        v=q[1:];P[q[0]]=[(int(float(v[i])),np.array([float(x) for x in v[i+1:i+1+n]])) for i in range(0,len(v)-n,n+1)]
    return P,ballon
def axe(v):v=np.asarray(v);return np.stack([v[...,0],v[...,2],-v[...,1]],-1)
def qmul(a,b):
    ax,ay,az,aw=np.moveaxis(a,-1,0);bx,by,bz,bw=np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def inv(q):return q*np.array([-1,-1,-1,1.])
def rot(q,v):
    v=np.broadcast_to(np.concatenate([np.asarray(v,float),[0]]),q.shape);return qmul(qmul(q,v),inv(q))[...,:3]
def norm(q):return q/np.linalg.norm(q,axis=-1,keepdims=True)
def suivi(q):
    q=q.copy()
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0:q[i]*=-1
    return q
def part(q,k):                                              # fraction k d'une rotation
    q=q*np.where(q[...,3:]<0,-1,1);a=np.arccos(np.clip(q[...,3:],-1,1));s=np.sin(a);u=np.where(s>1e-6,q[...,:3]/np.maximum(s,1e-9),0);return np.concatenate([u*np.sin(a*k),np.cos(a*k)],-1)
def align(a,b):                                             # quaternion amenant a sur b
    a=np.array(a)/np.linalg.norm(a);b=np.array(b)/np.linalg.norm(b);return norm(np.append(np.cross(a,b),1+a@b))
def courbe(cles,t,quat):
    T=np.array([c[0] for c in cles],float)/100;V=np.array([c[1] for c in cles])
    V=axe(V) if not quat else np.concatenate([axe(V[:,:3]),V[:,3:]],-1)
    if quat:V=suivi(norm(V))
    if len(T)==1:return np.repeat(V,len(t),0)
    v=pchip(T,V,np.clip(t,T[0],T[-1]));return norm(v) if quat else v
def fusion(A,B,trou):                                       # A puis B, reliés en `trou` secondes
    n=max(2,round(trou*IPS));o={}
    for k in SRC:
        a,b=A[k][-1],B[k][0]
        if a@b<0:b=-b
        u=np.arange(1,n)/n;u=(u*u*(3-2*u))[:,None];o[k]=np.concatenate([A[k],norm(a*(1-u)+b*u),B[k]*(1 if B[k][0]@b>0 else -1)])
    a=A['player'][-1];b=B['player'].copy();b[:,[0,2]]+=a[[0,2]]-b[0,[0,2]];u=np.arange(1,n)/n;u=(u*u*(3-2*u))[:,None];o['player']=np.concatenate([A['player'],a*(1-u)+b[0]*u,b]);return o
def echant(rep,nom):
    P,ballon=lire(os.path.join(rep,nom+'.anim'));fin=max(c[-1][0] for c in P.values())/100;t=np.arange(round(fin*IPS)+1)/IPS
    return {k:courbe(P[k],t,k!='player') for k in ['player',*SRC]},ballon,fin
class Corps:
    def __init__(s,H):
        s.BO=H['bones'];s.PA=H['parent'];s.J=np.array(H['chars']['a_s']['joints']);s.i={b:k for k,b in enumerate(s.BO)}
    def monde(s,S):                                         # rotations du corps source, dans le monde
        W={}
        for k,p in SRC.items():W[k]=S[k] if p is None else qmul(W[p],S[k])
        return W
    def convertit(s,S):
        n=len(S['body']);W=s.monde(S);J=s.J;I=s.i;G=np.zeros((n,len(s.BO),4));G[...,3]=1;id_=G[:,0].copy();bas=[0,-1,0]
        G[:,0]=W['body']
        for b,k in(('Spine',.34),('Spine1',.67),('Spine2',1)):G[:,I[b]]=qmul(W['body'],part(S['middle'],k))
        G[:,I['Neck']]=qmul(W['middle'],part(S['neck'],.45));G[:,I['Head']]=W['neck']
        for c,C in(('left','Left'),('right','Right')):
            m=1 if c=='left' else -1
            def seg(a,b):return J[I[C+b]]-J[I[C+a]]
            # la clavicule accompagne le bras quand il monte
            dloc=qmul(inv(W['middle']),W[c+'_shoulder']);h=rot(dloc,bas)[:,1];e=np.clip((h+.1)/1.1,0,1)[:,None]*.42*m
            cl=np.concatenate([np.zeros((n,2)),np.sin(e/2),np.cos(e/2)],-1);G[:,I[C+'Shoulder']]=qmul(W['middle'],cl)
            A=align(seg('Arm','ForeArm'),bas);G[:,I[C+'Arm']]=qmul(W[c+'_shoulder'],np.repeat(A[None],n,0))
            F=align(seg('ForeArm','Hand'),bas);G[:,I[C+'ForeArm']]=qmul(W[c+'_elbow'],np.repeat(F[None],n,0));G[:,I[C+'Hand']]=G[:,I[C+'ForeArm']]
            U=align(seg('UpLeg','Leg'),bas);G[:,I[C+'UpLeg']]=qmul(W[c+'_thigh'],np.repeat(U[None],n,0))
            L=align(seg('Leg','Foot'),bas);G[:,I[C+'Leg']]=qmul(W[c+'_knee'],np.repeat(L[None],n,0))
            G[:,I[C+'Foot']]=W[c+'_ankle'];G[:,I[C+'ToeBase']]=W[c+'_ankle']
        Lq=np.zeros_like(G)
        for j,p in enumerate(s.PA):Lq[:,j]=suivi(norm(G[:,j] if p<0 else qmul(inv(G[:,p]),G[:,j])))
        return Lq,G
    def points(s,G,hip):
        n=len(G);P=np.zeros((n,len(s.BO),3));P[:,0]=hip
        for j,p in enumerate(s.PA):
            if p>=0:P[:,j]=P[:,p]+rot(G[:,p],s.J[j]-s.J[p])
        return P
# demi-épaisseur du corps autour de chaque os : personne ne s'enfonce dans l'herbe
EP=dict(Hips=.125,Spine1=.12,Spine2=.13,Head=.10,LeftArm=.07,RightArm=.07,LeftForeArm=.045,RightForeArm=.045,LeftHand=.05,RightHand=.05,LeftLeg=.055,RightLeg=.055,LeftFoot=.055,RightFoot=.055,LeftToeBase=.03,RightToeBase=.03)
def angle(q):return np.degrees(2*np.arccos(np.clip(np.abs(q[...,3]),0,1)))
def fabrique(rep,C,nom):
    src,suite,trou=CLIPS[nom];S,ballon,fin=echant(rep,src)
    if suite:S=fusion(S,echant(rep,suite)[0],trou)
    if ballon is None:ballon=(0,[0,0,0])
    bl=axe(ballon[1]);miroir=nom.startswith('g_') and bl[0]<-.6     # plongeons : toujours vers la gauche du gardien
    if miroir:
        T={};ech=lambda k:k.replace('left','#').replace('right','left').replace('#','right')
        for k in SRC:T[ech(k)]=S[k]*np.array([1,-1,-1,1.])
        T['player']=S['player']*np.array([-1,1,1]);S=T;bl=bl*[-1,1,1]
    for k in SRC:S[k]=norm(gaussian_filter1d(suivi(S[k]),.8,axis=0,mode='nearest'))
    Lq,G=C.convertit(S);k=C.J[0][1]/.96;hip=S['player']*k;hip[:,1]=(S['player'][:,1]+.96)*k
    P=C.points(G,hip);bas=np.min([P[:,C.i[b],1]-r for b,r in EP.items()],0);lift=gaussian_filter1d(np.maximum(0,-bas),1.2,mode='nearest');lift=np.maximum(lift,np.maximum(0,-bas));hip[:,1]+=lift;P[...,1]+=lift[:,None]
    ct=ballon[0]/100;i=min(len(P)-1,round(ct*IPS));w=C.i
    mains=(P[i,w['LeftHand']]+P[i,w['RightHand']])/2-hip[i];pied={c:P[i,w[c+'ToeBase']]-hip[i] for c in('Left','Right')};tete=P[i,w['Head']]-hip[i]
    q=lambda b:angle(Lq[:,w[b]])
    genou=max(q('LeftLeg').max(),q('RightLeg').max());print(f"{nom:11} {len(Lq):3} im  {(len(Lq)-1)/IPS:.2f}s contact {ct:.2f} genou {genou:.0f} coude {max(q('LeftForeArm').max(),q('RightForeArm').max()):.0f} hanche {max(q('LeftUpLeg').max(),q('RightUpLeg').max()):.0f} épaule {max(q('LeftArm').max(),q('RightArm').max()):.0f} relevé du sol {lift.max():.2f} bassin {hip[:,1].min():.2f}..{hip[:,1].max():.2f}  ballon-bassin {np.round(bl*k-hip[i]*[1,0,1]-[0,hip[i,1],0],2)} tête {np.round(tete,2)} mains {np.round(mains,2)} pieds G {np.round(pied['Left'],2)} D {np.round(pied['Right'],2)}")
    return dict(q=Lq,y=hip[:,1],dur=(len(Lq)-1)/IPS,contact=ct,tr=hip)
def ouvre(f):r=base64.b64decode(json.load(open(f))['base64']);n=struct.unpack('<I',r[:4])[0];return json.loads(r[4:4+n]),r[4+n:]
if __name__=='__main__':
    rep,entree,sortie=sys.argv[1:4];C=Corps(ouvre(os.path.join(os.path.dirname(os.path.abspath(entree)),'players.json'))[0]);h,b=ouvre(entree);N=len(h['bones']);assert h['bones']==C.BO
    blob=bytearray();clips={}
    for k,c in h['clips'].items():                          # clips d'origine recopiés tels quels
        if k in CLIPS:continue
        o=dict(c);o['q']=len(blob);blob+=b[c['q']:c['q']+c['n']*N*8];o['p']=len(blob);blob+=b[c['p']:c['p']+c['n']*6];blob+=b'\0'*(-len(blob)%4);clips[k]=o
    for k in CLIPS:
        c=fabrique(rep,C,k);n=len(c['q']);p=np.zeros((n,3));p[:,1]=c['y'];o=dict(dur=c['dur'],contact=c['contact'],speed=0,loop=False,n=n,q=len(blob));blob+=np.round(c['q']*32767).astype('<i2').tobytes();o['p']=len(blob);blob+=np.round(p*1000).astype('<i2').tobytes();blob+=b'\0'*(-len(blob)%4);clips[k]=o
    h['clips']=clips;hh=json.dumps(h).encode();hh+=b' '*((-len(hh)-4)%4);r=struct.pack('<I',len(hh))+hh+bytes(blob);json.dump({'base64':base64.b64encode(r).decode()},open(sortie,'w'));print(len(clips),'clips,',len(r)//1024,'Ko')

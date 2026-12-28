import json,sys,numpy as np
from mh import *
S=0.1  # dm -> m
rig=json.load(open(M+'rigs/standard/rig.mixamo.json'))['bones'];wj=json.load(open(M+'rigs/standard/weights.mixamo.json'))['weights']
ALL=list(rig)
MAIN=['Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase']
PAR={'Hips':None,'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck'}
for s in('Left','Right'):
    PAR.update({s+'Shoulder':'Spine2',s+'Arm':s+'Shoulder',s+'ForeArm':s+'Arm',s+'Hand':s+'ForeArm',s+'UpLeg':'Hips',s+'Leg':s+'UpLeg',s+'Foot':s+'Leg',s+'ToeBase':s+'Foot'})
V0,VT,F0=base();NV=len(V0)
WA=np.zeros((NV,len(ALL)))
for j,b in enumerate(ALL):
    for i,w in wj[b]:WA[i,j]=w
WA/=np.maximum(WA.sum(1,keepdims=True),1e-9)
CUBE={};_g=None
for _l in open(M+'3dobjs/base.obj'):
    if _l[:2]=='g ':_g=_l.split()[1]
    elif _l[:2]=='f ' and _g.startswith('joint'):CUBE.setdefault(_g,set()).update(int(t.split('/')[0])-1 for t in _l.split()[1:])
def jpos(b,e,V):
    d=rig[b][e];return V[list(CUBE[d['cube_name']]) if d['strategy']=='CUBE' else d['vertex_indices']].mean(0)
def rodr(ax,a):
    ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def curl(V):                       # doigts à demi fermés, figés avant l'export
    out=V.copy();T={}
    for s,sg in(('Left',1),('Right',-1)):
        H='mixamorig:%sHand'%s
        a=jpos('mixamorig:%sHandIndex1'%s,'head',V);b=jpos('mixamorig:%sHandPinky1'%s,'head',V);ax=(a-b)*sg
        for f in('Index','Middle','Ring','Pinky','Thumb'):
            R=np.eye(3);t=np.zeros(3)
            for k in(1,2,3):
                n='mixamorig:%sHand%s%d'%(s,f,k);p=jpos(n,'head',V);r=rodr(ax,sg*(.12 if f=='Thumb' else .5)*(1))
                t=t+R@(p-r@p);R=R@r;T[ALL.index(n)]=(R,t)
    for j,(R,t) in T.items():
        w=WA[:,j:j+1];out+=w*((V@R.T+t)-V)
    return out
MI=np.zeros((len(ALL),len(MAIN)))
for j,b in enumerate(ALL):
    n=b.split(':')[1]
    if n not in MAIN:n=('Left' if n.startswith('Left') else 'Right')+'Hand'
    MI[j,MAIN.index(n)]=1
WM=WA@MI
CH={ # variantes : morphologie, tête, peau, coiffure
 'a':dict(t=[('macrodetails/caucasian-male-young',1),('head/head-oval',.5),('chin/chin-width-incr',.4),('nose/nose-hump-incr',.3)],m=.45,hair='hair_short02'),
 'b':dict(t=[('macrodetails/african-male-young',1),('head/head-rectangular',.4)],m=.7,hair='hair_afro01'),
 'c':dict(t=[('macrodetails/caucasian-male-young',.6),('macrodetails/african-male-young',.4),('head/head-square',.6),('chin/chin-prominent-incr',.4)],m=.6,hair='hair_short04'),
 'd':dict(t=[('macrodetails/caucasian-male-young',1),('head/head-invertedtriangular',.6),('nose/nose-scale-vert-incr',.5),('chin/chin-height-incr',.3)],m=.3,hair='hair_short01'),
}
CH['f']=dict(t=[('macrodetails/caucasian-female-young',.8),('macrodetails/african-female-young',.2)],m=.5,hair='hair_short02',sexe='female')
BUILD={ # gabarits : taille, muscle, poids, proportions
 'v':dict(h=-.17,m=.45,fat=.35,ideal=.55,x=[('torso/torso-scale-horiz-decr',.12)]),
 's':dict(h=0.0,m=.62,fat=.6,ideal=.7,x=[('torso/torso-vshape-incr',.15)]),
 'p':dict(h=.15,m=.92,fat=.85,ideal=.6,x=[('torso/torso-vshape-incr',.3),('torso/measure-shoulder-dist-incr',.25)])}
ATH={'v':.75,'s':1.0,'p':1.15}
def body(c,b='s',ath=True):
    V=V0.copy();X_=c.get('sexe','male');fem=X_=='female'
    for n,w in c['t']:add(V,n,w)
    B_=BUILD[b];m=min(1,max(0,B_['m']+(c['m']-.5)*.3))
    for mu,w in(('average',1-m),('max',m)):
        for we,k in(('average',B_['fat']),('min',1-B_['fat'])):
            if w*k<=0:continue
            add(V,'macrodetails/universal-SX-young-%smuscle-%sweight'.replace('SX',X_)%(mu,we),w*k)
            add(V,'macrodetails/proportions/SX-young-%smuscle-%sweight-idealproportions'.replace('SX',X_)%(mu,we),w*k*B_['ideal'])
            if B_['h']:add(V,'macrodetails/height/SX-young-%smuscle-%sweight-%sheight'.replace('SX',X_)%(mu,we,'max' if B_['h']>0 else 'min'),w*k*abs(B_['h']))
    for n,w in B_['x']:add(V,n,w*(.35 if fem else 1))
    if fem:
        for we,k in(('average',B_['fat']),('min',1-B_['fat'])):add(V,'breast/female-young-averagemuscle-%sweight-mincup-maxfirmness'%we,k*.55)
    if ath:                                      # athlète : deltoïdes, bras, avant-bras, pectoraux, dos, cuisses, mollets, cou
        q=ATH[b]*(.42 if fem else 1)
        for sd in 'lr':
            for n,w in(('arms/%s-upperarm-shoulder-muscle-incr',.55),('arms/%s-upperarm-muscle-incr',.60),('arms/%s-lowerarm-muscle-incr',.55),('legs/%s-upperleg-muscle-incr',.45),('legs/%s-lowerleg-muscle-incr',.60)):add(V,n%sd,w*q)
        for n,w in(('torso/torso-muscle-pectoral-incr',.45),('torso/torso-muscle-dorsi-incr',.40),('torso/torso-vshape-incr',.18),('neck/measure-neck-circ-incr',.16),('torso/measure-shoulder-dist-incr',.10)):add(V,n,w*q)
    return curl(V)
BP=pack('proxies/body_male1591.pack');SP=pack('proxies/outfit_male_casualsuit04.pack');SH=pack('proxies/shoes_shoes03.pack');EY=pack('proxies/eyes_low-poly.pack')
def pw(P):
    r=P['refs'].reshape(-1,3);w=np.abs(P['weights'].reshape(-1,3));w=w/np.maximum(w.sum(1,keepdims=True),1e-9);return (WM[r]*w[:,:,None]).sum(1)
def tri(F):
    return [[f[0],f[i],f[i+1]] for f in F for i in range(1,len(f)-1)]
class Part(object):
    def __init__(s):s.map={};s.src=[];s.uv=[];s.idx=[]
    def v(s,i,uv):
        k=(i,round(uv[0],5),round(uv[1],5))
        if k not in s.map:s.map[k]=len(s.src);s.src.append(i);s.uv.append(uv)
        return s.map[k]
B=MAIN.index
Vr=body(CH['a'],ath=False);J=lambda n,V=Vr:jpos('mixamorig:'+n,'head',V)
yk=J('LeftLeg')[1];yh=J('LeftUpLeg')[1];ya=J('LeftFoot')[1];HEM=yk+.75;SOCK=yk-.75
print('knee',yk,'hip',yh,'ankle',ya)
bx=fit(BP,Vr);bw=pw(BP);buv=BP['uvs'].reshape(-1,2);dom=bw.argmax(1)
sx=fit(SP,Vr);sw=pw(SP);suv=SP['uvs'].reshape(-1,2)
arm=[J('LeftArm'),J('LeftForeArm')]
def hidden(i):
    d=MAIN[dom[i]];p=bx[i]
    if d in('Hips','Spine','Spine1','Spine2'):return p[1]<5.35 
    if 'Shoulder' in d:return p[1]<5.3
    if 'UpLeg' in d:return p[1]>HEM+.5
    if d.endswith('Arm') and 'Fore' not in d:
        q=p.copy();q[0]=abs(q[0]);ax=arm[1]-arm[0];return (q-arm[0])@ax/(ax@ax)<.25
    if 'Foot' in d or 'Toe' in d:return True
    if d.endswith('Leg'):return p[1]<SOCK-.35
    return False
skin=Part();sock=Part();shirt=Part();shorts=Part();shoes=Part();eyes=Part()
for t in tri(faces(BP)):
    ii=[a for a,_ in t]
    if not all(hidden(i) for i in ii):skin.idx+= [skin.v(a,tuple(buv[u])) for a,u in t]
    if all('Leg' in MAIN[dom[i]] or 'Foot' in MAIN[dom[i]] for i in ii) and max(bx[i][1] for i in ii)<SOCK+.3 and min(bx[i][1] for i in ii)>ya-.25:
        uv=[]
        for i in ii:
            s=1 if bx[i][0]>0 else -1;c=J('LeftLeg')*[s,1,1]*.5+J('LeftFoot')*[s,1,1]*.5
            uv.append([np.arctan2(bx[i][0]-c[0],bx[i][2]-c[2])/6.28318+.5,(bx[i][1]-(ya-.6))/(SOCK+.3-ya+.6)])
        us=[q[0] for q in uv]
        if max(us)-min(us)>.5:
            for q in uv:q[0]+= 1 if q[0]<.5 else 0
        sock.idx+=[sock.v(i,(.82+.08*q[0],.36+.2*q[1])) for i,q in zip(ii,uv)]
for t in tri(faces(SP)):
    ii=[a for a,_ in t];uv=[tuple(suv[u]) for _,u in t]
    if min(q[1] for q in uv)>.585: shirt.idx+=[shirt.v(i,q) for i,q in zip(ii,uv)]
    elif max(sx[i][1] for i in ii)>HEM: shorts.idx+=[shorts.v(i,q) for i,q in zip(ii,uv)]
shu=SH['uvs'].reshape(-1,2)
SX=fit(SH,Vr)
for t in tri(faces(SH)):
  if max(SX[a][1] for a,_ in t)<ya+.12:shoes.idx+=[shoes.v(a,(.70+.28*shu[u][0],.02+.28*shu[u][1])) for a,u in t]
eu=EY['uvs'].reshape(-1,2)
for t in tri(faces(EY)):eyes.idx+=[eyes.v(a,(.86+.13*eu[u][0],.865+.13*eu[u][1])) for a,u in t]
HP={k:pack('proxies/%s.pack'%c['hair']) for k,c in CH.items()}
hair={}
for k,P in HP.items():
    h=Part();hu=P['uvs'].reshape(-1,2)
    for t in tri(faces(P)):h.idx+=[h.v(a,tuple(hu[u])) for a,u in t]
    hair[k]=h
def shortsfit(X,V):
    X=X.copy();ax={s:(jpos('mixamorig:%sUpLeg'%n,'head',V),jpos('mixamorig:%sLeg'%n,'head',V)) for s,n in((1,'Left'),(-1,'Right'))}
    k=ax[1][1][1];h=ax[1][0][1];hem=k+.75
    # ourlet : tout ce qui dépasse sous la coupe est ramené sur le plan
    X[:,1]=np.maximum(X[:,1],hem)
    for i in range(len(X)):
        s=1 if X[i,0]>0 else -1;a,b=ax[s];t=np.clip((h+.3-X[i,1])/(h+.3-hem),0,1)
        if t<=0:continue
        c=a+(b-a)*np.clip((a[1]-X[i,1])/(a[1]-b[1]),0,1)
        d=X[i]-c;d[1]=0;f=1+.30*t**.8;q=c+d*f+np.array([0,0,-.05*t]);X[i,0]=q[0];X[i,2]=q[2]
        if X[i,0]*s<.06:X[i,0]=.06*s
    return X
def normals(X,I):
    I=np.array(I).reshape(-1,3);n=np.cross(X[I[:,1]]-X[I[:,0]],X[I[:,2]]-X[I[:,0]]);N=np.zeros_like(X)
    for k in range(3):np.add.at(N,I[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def wn(X,part):  # normales lissées par sommet source
    I=[part.src[i] for i in part.idx];return normals(X,I)[part.src]
blob=bytearray();head={'bones':MAIN,'parent':[-1 if PAR[b] is None else B(PAR[b]) for b in MAIN],'chars':{},'parts':{}}
def put(a):
    a=np.ascontiguousarray(a)
    while len(blob)%4:blob.append(0)
    o=len(blob);blob.extend(a.tobytes());return [o,a.size,{'float32':'f32','uint16':'u16','uint8':'u8','int16':'i16'}[a.dtype.name]]
from cloth import *
def skinw(W,src):
    w=W[src];k=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,k,1);v/=v.sum(1,keepdims=True)
    q=np.round(v*255).astype(int);q[:,0]+=255-q.sum(1);return k.astype(np.uint8),q.astype(np.uint8)
def up(part):                                   # niveau affiché : chaque triangle en 4, uv comprises
    P=Part();P.src=list(part.src);P.uv=list(part.uv);mid={};P.par=[(i,i) for i in range(len(part.src))]
    def m(a,b):
        k=(min(a,b),max(a,b))
        if k not in mid:mid[k]=len(P.src);P.src.append(-1);P.uv.append(tuple((np.array(part.uv[a])+np.array(part.uv[b]))/2));P.par.append(k)
        return mid[k]
    for t in range(0,len(part.idx),3):
        a,b,c=part.idx[t:t+3];ab,bc,ca=m(a,b),m(b,c),m(c,a);P.idx+=[a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca]
    P.par=np.array(P.par);return P
shirt1=up(shirt);shorts1=up(shorts)
sw_=sw.copy()
def join(ps): # kit = maillot+short+chaussettes+chaussures dans un seul maillage
    idx=[];uv=[];o=0
    for p in ps:idx+=[i+o for i in p.idx];uv+=p.uv;o+=len(p.src)
    return idx,uv
shw=pw(SH);ew=np.zeros((EY['meta']['vertexCount'],len(MAIN)));ew[:,B('Head')]=1
def smoothw(W):return W
kidx,kuv=join([shirt1,shorts1,sock,shoes]);sidx,suv2=join([skin,eyes])
mix=lambda W,P,p:(W[np.array(p.src)[P.par[:,0]]]+W[np.array(p.src)[P.par[:,1]]])/2
# bas du maillot : suit le short (et la cuisse) au lieu de la seule colonne
_hipy=J('LeftUpLeg')[1];_sy=sx[:,1];_lo=_sy[np.array(shirt.src)].min();_ss=np.array(sorted(set(shorts.src)));_T=cKDTree(sx[_ss]);sws=sw.copy()
_y2=_sy-(_lo-(_hipy-.55))*np.clip((J('Spine')[1]+1.2-_sy)/(J('Spine')[1]+1.2-_lo),0,1);_q=sx.copy();_q[:,1]=_y2;_d,_j=_T.query(_q,k=4);_k=np.clip((_hipy+1.15-_y2)/.9,0,1)[:,None]
sws=sw*(1-_k)+sw[_ss[_j]].mean(1)*_k
kw=np.concatenate([mix(sws,shirt1,shirt),mix(sw,shorts1,shorts),bw[sock.src],shw[shoes.src]]);skw=np.concatenate([bw[skin.src],ew[eyes.src]])
for n,(idx,uv,W) in{'kit':(kidx,kuv,kw),'skin':(sidx,suv2,skw)}.items():
    ji,jw=skinw(W,np.arange(len(W)));head['parts'][n]={'idx':put(np.array(idx,np.uint16)),'uv':put(np.array(uv,np.float32)),'ji':put(ji),'jw':put(jw)};print(n,len(uv),'v',len(idx)//3,'t')
def sleeve(X,V):                 # manches moins bouffantes : resserrées autour du bras
    X=X.copy();arm_=sw[:,[B('LeftArm'),B('RightArm')]]
    for q,n in((0,'Left'),(1,'Right')):
        a=jpos('mixamorig:%sArm'%n,'head',V);b=jpos('mixamorig:%sForeArm'%n,'head',V);u=(b-a)/np.linalg.norm(b-a);d=X-a;t=d@u;r=d-t[:,None]*u;k=arm_[:,q:q+1]*np.clip((t[:,None]+.15)/.6,0,1)
        X-=r*.17*k
    return X
def boot(X,V):                  # chaussure basse à semelle plate, pointe affinée
    X=X.copy();g=X[:,1].min();h=X[:,1]-g;X[:,1]=g+np.where(h<.32,h*.45,h-.176)
    for q in(1,-1):
        m=X[:,0]*q>0;c=X[m,0].mean();z0,z1=X[m,2].min(),X[m,2].max();t=(X[m,2]-z0)/(z1-z0);X[m,0]=c+(X[m,0]-c)*(.95-.13*np.clip((t-.6)/.4,0,1)-.06*np.clip((.3-t)/.3,0,1))
    return X
Q=lambda X:np.clip(np.round(X*8000),-32767,32767).astype(np.int16)
N8=lambda X:np.clip(np.round(X*127),-127,127).astype(np.int8)
_p=put
def put(a):
    if a.dtype==np.int8:
        while len(blob)%4:blob.append(0)
        o=len(blob);blob.extend(np.ascontiguousarray(a).tobytes());return [o,a.size,'i8']
    return _p(a)
head['hair']={}
for k,c in [('f',CH['f'])]:
    h=hair[k];hw=pw(HP[k]);hw[:]=0;hw[:,B('Head')]=1;ji,jw=skinw(hw,h.src)
    head['hair'][k]={'uv':put(np.array(h.uv,np.float32)),'idx':put(np.array(h.idx,np.uint16)),'ji':put(ji),'jw':put(jw)}
    for bd in BUILD:
        V=body(c,bd);bxk=fit(BP,V);sk=sleeve(fit(SP,V),V);shk=boot(fit(SH,V),V);ek=fit(EY,V)
        nb=normals(bxk,[a for t in tri(faces(BP)) for a,_ in t]);sockp=bxk+nb*(.09*np.clip((bxk[:,1:2]-(ya-.1))/.8,.45,1));st=shortsfit(sk,V);nsh=normals(sk,[a for t in tri(faces(SP)) for a,_ in t]);skl=sk+nsh*.05
        gy=shk[:,1].min()
        jn=lambda n:jpos('mixamorig:'+n,'head',V)
        SM,SHm,_=garments(k+bd,bxk,nb,sk,st,shirt,shorts,sw,jn,shirt1,shorts1)
        kp=np.concatenate([SM[0],SHm[0],sockp[sock.src],shk[shoes.src]]);kn=np.concatenate([SM[1],SHm[1],wn(sockp,sock),wn(shk,shoes)])
        sp=np.concatenate([bxk[skin.src],ek[eyes.src]]);sn=np.concatenate([nb[skin.src],wn(ek,eyes)]);hx=fit(HP[k],V);g=np.array([0,gy,0]);jo=np.array([(jpos('mixamorig:'+b,'head',V)-g)*S for b in MAIN],np.float32);f=lambda X:Q((X-g)*S)
        top=float((V[:13380,1].max()-gy)*S)
        head['chars'][k+'_'+bd]={'joints':jo.round(5).tolist(),'headTop':top,'kit':put(f(kp)),'kitN':put(N8(kn)),'skin':put(f(sp)),'skinN':put(N8(sn)),'kitA':put(aobake(kp,kn,kidx,sp,sidx,gy)),'skinA':put(aobake(sp,sn,sidx,kp,kidx,gy)),'hair':[put(f(hx[h.src])),put(N8(wn(hx,h)))]}
        sho=np.linalg.norm(jo[MAIN.index('LeftArm')]-jo[MAIN.index('RightArm')]);print(k,bd,'taille',round(top,3),'jambe',round(float(jo[MAIN.index('LeftUpLeg')][1]),2),'epaules',round(float(sho),2))
_n0=len(shirt1.src);_n1=_n0+len(shorts1.src);_n2=_n1+len(sock.src)
lod=list(shirt.idx)+[i+_n0 for i in shorts.idx]+[i+_n1 for i in sock.idx]+[i+_n2 for i in shoes.idx];head['parts']['kit']['idx0']=put(np.array(lod,np.uint16));print('leger',len(lod)//3,'t')
hj=json.dumps(head).encode();hj+=b' '*((-len(hj)-4)%4)
open('/tmp/femme.bin','wb').write(struct.pack('<I',len(hj))+hj+bytes(blob));print('taille fichier',len(blob)+len(hj))


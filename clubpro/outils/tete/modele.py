"""ICT-FaceKit (MIT) -> modèle compact : tête + cou, yeux, cils ; K formes d'identité sur 8 bits ; patron de texture commun."""
import numpy as np,json,struct,sys,os
from concurrent.futures import ProcessPoolExecutor
D='/tmp/ext/ict/FaceXModel/'
def V(f):return np.array([l.split()[1:4] for l in open(D+f) if l[:2]=='v '],float)
if not os.path.exists('ict.npz'):
    with ProcessPoolExecutor(2) as p:I=np.array(list(p.map(V,['identity%03d.obj'%i for i in range(100)])),np.float32)
    ex=['eyeBlink_L','eyeBlink_R','jawOpen','mouthSmile_L','mouthSmile_R','browInnerUp_L','browInnerUp_R','browDown_L','browDown_R','mouthPucker','mouthClose','cheekSquint_L','cheekSquint_R']
    E=np.array([V(e+'.obj') for e in ex],np.float32);n=V('generic_neutral_mesh.obj');np.savez('ict.npz',n=n,I=I-n,E=E-n,ex=ex)
z=np.load('ict.npz');n,I,E=z['n'],z['I'],z['E']
L=open(D+'generic_neutral_mesh.obj').read().split('\n');vt=np.array([l.split()[1:3] for l in L if l[:3]=='vt '],float);mat=None;F={}
for l in L:
    if l[:7]=='usemtl ':mat=l[7:].strip()
    elif l[:2]=='f ':
        t=[tuple(int(x)-1 for x in q.split('/')) for q in l.split()[1:]];F.setdefault(mat,[]).extend([t[0],t[i],t[i+1]] for i in range(1,len(t)-1))
print({k:len(v) for k,v in F.items()});e=np.linalg.norm(I,axis=2);print('ampleur par forme (cm)',e.mean(1)[[0,1,5,10,20,40,60,99]].round(3))
for k in F:
    u=np.array([vt[q[1]] for t in F[k] for q in t]);print(k,u.min(0).round(2),u.max(0).round(2))
# ----- assemblage -----
K=40;T={'M_Face':lambda u:(u[0]*.72,.28+.72*u[1]),'M_BackHead':lambda u:(.72+.28*(u[0]-1),.28+.72*u[1])}
for i,m in enumerate(('M_ScleraLeft','M_ScleraRight')):T[m]=lambda u,i=i:(.01+.23*u[0]+.25*i,.01+.25*u[1])
for i,m in enumerate(('M_IrisLeft','M_IrisRight')):T[m]=lambda u,i=i:(.51+.23*u[0],.01+.25*u[1])
T['M_EyeLashes']=lambda u:(.76+.23*(u[0]-6),.01+.25*u[1])
src=[];uv=[];key={};parts={}
for nm,ms in(('peau',['M_Face','M_BackHead']),('yeux',['M_ScleraLeft','M_IrisLeft','M_ScleraRight','M_IrisRight']),('cils',['M_EyeLashes'])):
    idx=[]
    for m in ms:
        for t in F[m]:
            for a,b in t:
                q=T[m](vt[b]);k=(a,round(q[0],5),round(q[1],5))
                if k not in key:key[k]=len(src);src.append(a);uv.append(q)
                idx.append(key[k])
    parts[nm]=np.array(idx,np.uint32)
src=np.array(src);uv=np.array(uv,np.float32);nf=(src<9409).sum()
iris=[key_ for key_ in range(len(src)) if (22221<=src[key_]<=23020)or(23791<=src[key_]<=24590)]
N=n[src].astype(np.float32);print('sommets',len(src),{k:len(v)//3 for k,v in parts.items()})
blob=bytearray();H={'K':K,'ex':[str(x) for x in z['ex']],'n':len(src)}
def put(a):
    while len(blob)%4:blob.append(0)
    o=len(blob);blob.extend(np.ascontiguousarray(a).tobytes());return [o,a.size,{'float32':'f32','uint16':'u16','int16':'i16','int8':'i8','uint8':'u8'}[a.dtype.name]]
H['pos']=put(np.round(N*1000).astype(np.int16));H['uv']=put(np.round(uv*65535).astype(np.uint16));H['src']=put(src.astype(np.uint16));H['idx']={k:put(v.astype(np.uint16)) for k,v in parts.items()}
def comp(A):
    s=np.abs(A).max((1,2))/127;return s.tolist(),put(np.round(A/s[:,None,None]).astype(np.int8))
H['idS'],H['id']=comp(I[:K][:,src]);H['exS'],H['exp']=comp(E[:,src])
lm=json.load(open(D+'vertex_indices.json'))['idx_to_landmark_verts'];inv={}
for i,a in enumerate(src):inv.setdefault(int(a),i)
H['l68']=[inv[a] for a in lm]
import gzip,base64
h=json.dumps(H).encode();h+=b' '*(-(len(h)+4)%4);raw=struct.pack('<I',len(h))+h+bytes(blob);open('tete.bin','wb').write(raw);g=gzip.compress(raw,9);json.dump({'base64':base64.b64encode(g).decode()},open('tete.json','w'));print('brut',len(raw)//1024,'Ko, compressé',len(g)//1024,'Ko')

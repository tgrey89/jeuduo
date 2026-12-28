"""Lecture des données MakeHuman (CC0) : maillage, cibles, proxys, rig."""
import gzip,json,struct,numpy as np
M='/home/claude/assets/x/anny/anny/data/mpfb2/';A='/home/claude/assets/x/ara3d-data/package/assets/'
def base():
    V=[];VT=[];F=[];g=None
    for l in open(M+'3dobjs/base.obj'):
        s=l.split()
        if not s: continue
        if s[0]=='v':V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':VT.append([float(x) for x in s[1:3]])
        elif s[0]=='g':g=s[1]
        elif s[0]=='f' and g=='body':F.append([[int(i)-1 for i in t.split('/')[:2]] for t in s[1:]])
    return np.array(V),np.array(VT),F
def target(name):
    d=[]
    for l in gzip.open(M+'targets/'+name+'.target.gz','rt'):
        if l[0]=='#' or not l.strip():continue
        s=l.split();d.append([float(x) for x in s[:4]])
    d=np.array(d).reshape(-1,4);return d[:,0].astype(int),d[:,1:]
def add(V,name,w):
    i,d=target(name);V[i]+=d*w
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read());n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);o={'meta':h['meta']}
    p=8+n;p+=(-p)%4
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Int32Array':'<i4','Uint16Array':'<u2','Int16Array':'<i2'}
    for a in h['arrays']:o[a['name']]=np.frombuffer(b,T[a['type']],a['length'],p+a['offset'])
    return o
def fit(P,V):
    r=P['refs'].reshape(-1,3);w=P['weights'].reshape(-1,3);o=P['offsets'].reshape(-1,3).astype(float)
    s=[abs(V[a][k]-V[b][k])/c for k,(a,b,c) in enumerate(P['meta']['scale'])]
    return (V[r]*w[:,:,None]).sum(1)+o*np.array(s)
def faces(P):
    F=[];k=0
    for n in map(int,P["faceSizes"]):
        F.append([[int(P['faceVerts'][k+i]),int(P['faceUVs'][k+i])] for i in range(n)]);k+=n
    return F

"""Buste, tête et bras des foulées : mélange des repères biomécaniques avec le haut du corps des courses capturées (CMU), même phase."""
import struct,json,base64,numpy as np,sys
def lire(f):
    r=open(f,'rb').read();n=struct.unpack('<I',r[:4])[0];return json.loads(r[4:4+n]),bytearray(r[4+n:])
P='/home/claude/proclub/';h,b=lire(P+'anims.bin');hc,bc=lire('/home/claude/build/anims_cmu.bin');BO=h['bones'];nb=len(BO)
def Q(h,b,k):
    c=h['clips'][k];return np.frombuffer(bytes(b),'<i2',c['n']*nb*4,c['q']).reshape(-1,nb,4).astype(float)/32767
W={}
for i,n in enumerate(BO):
    if n in('Spine','Spine1','Spine2'):W[i]=.5
    elif n in('Neck','Head'):W[i]=.25
    elif 'Shoulder' in n:W[i]=.6
    elif n.endswith('ForeArm') or n.endswith('Arm'):W[i]=.55
    elif n.endswith('Hand'):W[i]=.5
orig,ob=lire('/home/claude/build/anims_v28.bin')
for k,src in(('jog','jog'),('run','run'),('fast','sprint'),('sprint','sprint')):
    a=Q(orig,ob,k);c=Q(hc,bc,src);n=len(a);m=len(c);out=a.copy()
    for f in range(n):
        t=f/n*m;i=int(t)%m;j=(i+1)%m;u=t-int(t);q0=c[i];q1=c[j]*np.sign((c[j]*c[i]).sum(-1,keepdims=True)+1e-9);q=q0*(1-u)+q1*u;q/=np.linalg.norm(q,axis=-1,keepdims=True)
        for x,w in W.items():
            w2=w*(.75 if k=='sprint' else 1);y=q[x]*np.sign((q[x]*a[f,x]).sum()+1e-9);r=a[f,x]*(1-w2)+y*w2;out[f,x]=r/np.linalg.norm(r)
    e=2*np.degrees(np.arccos(np.clip(np.abs((out*a).sum(-1)),0,1)));print(k,'écart moyen bras %.0f°'%e[:,[BO.index('LeftArm'),BO.index('RightArm')]].mean())
    o=h['clips'][k]['q'];d=np.round(out*32767).astype('<i2').tobytes();b[o:o+len(d)]=d
hh=json.dumps(h).encode();hh+=b' '*((-len(hh)-4)%4);r=struct.pack('<I',len(hh))+hh+bytes(b);open(P+'anims.bin','wb').write(r);json.dump({'base64':base64.b64encode(r).decode()},open(P+'anims.json','w'))

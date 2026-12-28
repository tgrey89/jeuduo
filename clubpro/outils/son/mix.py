import subprocess,numpy as np,json,base64,os
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly,spectrogram
SR=32000;rng=np.random.default_rng(4)
E1='d/etw-data/usr/share/games/etw/';T='d/tuxfootball/usr/share/games/tuxfootball/sound/';G='n/game-sound-effects-0.2.6/package/public/sounds/';K=G+'impact-sounds/'
def load(f,ch=1,sr=SR):
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',str(ch),'-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(b,np.float32).astype(float);return x if ch==1 else x.reshape(-1,2)
def filt(x,kind,f,o=2):return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x,axis=0)
def pitch(x,r):n=int(len(x)/r);return np.interp(np.arange(n)*r,np.arange(len(x)),x)
def norm(x,db):return x/np.sqrt(np.mean(x**2)+1e-12)*10**(db/20)
def lim(x,c=.92):return np.tanh(x/c)*c
# acoustique d'une enceinte : échos des tribunes d'en face puis traîne diffuse, aigus vite amortis
def ir(L=1.5,seed=1,wet=1):
    r=np.random.default_rng(seed);n=int(L*SR);t=np.arange(n)/SR;o=[]
    for c in(0,1):
        h=r.standard_normal(n)*np.exp(-t/.34)*np.clip(t/.05,0,1);lo=filt(h,'low',1400);hi=filt(h,'low',5000)*np.exp(-t/.13);h=lo+.5*hi;h/=np.sqrt((h**2).sum());h*=.75*wet
        for d,g in((.062,.35),(.105,.3),(.171,.24),(.246,.16)):h[int((d+r.uniform(-.006,.006))*SR)]+=g*wet
        h[0]=1;o.append(h)
    return o
IR=ir()
def room(x):
    if x.ndim==1:x=np.stack([x,x],1)
    return np.stack([fftconvolve(x[:,c],IR[c]) for c in(0,1)],1)
# foule : plusieurs exemplaires décalés, légèrement désaccordés, placés dans les tribunes
def mass(x,n=5,sp=.045,det=.012,wide=.8,seed=0):
    r=np.random.default_rng(seed);out=np.zeros((int(len(x)*1.05)+int(sp*SR)+10,2))
    for i in range(n):
        y=pitch(x,1+(r.uniform(-det,det) if i else 0));d=int(r.uniform(0,sp)*SR) if i else 0;p=r.uniform(-wide,wide) if i else 0;g=1 if i==0 else .75
        if i:y=filt(y,'low',r.uniform(2500,6000))
        out[d:d+len(y),0]+=g*y*np.sqrt((1-p)/2);out[d:d+len(y),1]+=g*y*np.sqrt((1+p)/2)
    return out
def loop(x,L,f=1.2):
    n=int(L*SR);k=int(f*SR);y=x[:n+k].copy();w=np.linspace(0,1,k)[:,None];y[:k]=y[:k]*np.sqrt(w)+y[n:n+k]*np.sqrt(1-w);return y[:n]
def tile(x,L,seed,k=.7):                                             # texture continue à partir d'extraits pris au hasard
    r=np.random.default_rng(seed);n=int(L*SR);out=np.zeros(n+SR*8);p=0;g=int(2.6*SR);w=np.hanning(g)
    while p<n+2*SR:
        s=r.integers(0,max(1,len(x)-g*1.06));y=pitch(x[s:s+int(g*1.06)],r.uniform(.97,1.03))[:g];out[p:p+len(y)]+=y*w[:len(y)];p+=g//3
    return out[SR:]
S={}
c=lambda i:load(E1+f'crowd/crowd{i:02d}.wav')
talk=load(G+'opengameart/crowd-1.mp3');whis=load('d/scorched3d-data/usr/share/games/scorched3d/data/globalmods/apoc/data/wav/misc/cheeringloop.wav')[:SR*17];clp=load(G+'opengameart/applause-1.mp3');roar=load('d/dustracing2d-data/usr/share/games/dustracing2d/sounds/cheering.ogg',2);ooh=load('d/foobillardplus-data/usr/share/games/foobillardplus/data/ooh.wav',2)
L=22
def bed(parts,seed):
    out=np.zeros((int((L+3)*SR),2))
    for i,(x,db,lp) in enumerate(parts):
        for ch in(0,1):
            y=tile(x,L+4,seed*31+i*7+ch)[:len(out)];y=filt(y,'low',lp);out[:,ch]+=norm(y,db)
    return room(out)[int(.5*SR):]
S['amb']=(loop(bed([(c(7),-24,3500),(c(12),-27,4200),(load(E1+'snd/fondo.wav'),-27,5000),(talk,-25,9000),(clp,-42,9000)],3),L),-21)
S['tension']=(loop(bed([(c(12),-20,6000),(whis,-25,7000),(roar[:int(4.6*SR),0],-22,6500),(clp,-34,9000)],5),L),-17)
for k,i,n in(('chant1',5,5),('chant2',14,5),('chant3',9,6),('chant4',8,5),('chant5',1,5),('chant6',4,5)):
    x=c(i);x=filt(x,'high',70);S[k]=(room(mass(x,n,seed=i)),-17)
hi=filt(clp[:int(7*SR)],'high',2500)
r2=np.concatenate([roar,np.zeros((SR,2))]);m=r2.copy()
for j,(d,p) in enumerate(((.05,.97),(.13,1.04),(.3,.93),(.7,1.02))):
    for ch in(0,1):
        y=pitch(roar[:,(ch+j)%2],p);a=int(d*SR);y=y[:len(m)-a];m[a:a+len(y),ch]+=.7*y
t=np.arange(len(m))/SR;m*=(np.clip(t/.09,0,1)*np.interp(t,[0,1,3.5,7],[1,1,.8,.35]))[:,None];S['but']=(room(m),-10)
o=np.zeros((int(2.9*SR),2))
for j in range(7):
    y=pitch(ooh[:,j%2],rng.uniform(.9,1.07));a=int((.02 if j==0 else rng.uniform(0,.16))*SR);p=rng.uniform(-.8,.8);y=y[:len(o)-a];o[a:a+len(y),0]+=y*np.sqrt((1-p)/2);o[a:a+len(y),1]+=y*np.sqrt((1+p)/2)
S['ooh']=(room(o),-14)
S['appl']=(room(np.stack([norm(clp[:int(5*SR)],-20)+.35*norm(whis[:int(5*SR)],-20),norm(clp[int(6*SR):int(11*SR)],-20)+.35*norm(whis[int(6*SR):int(11*SR)],-20)],1)*np.interp(np.arange(int(5*SR))/SR,[0,.5,3,5],[0,1,.8,0])[:,None]),-18)
b=load(T+'crowdboo.wav');S['boo']=(room(mass(filt(b,'low',7000),4,.2,.04,seed=9)+0),-18)
# ---- terrain : son direct, sec ; la page ajoute la distance et l'écho
def short(parts,n,fade=.03):
    out=np.zeros(int(n*SR))
    for f,g,p,d,flt in parts:
        x=load(f);x=pitch(x,p);x=x/abs(x).max()*g
        if flt:x=filt(x,*flt)
        a=int(d*SR);x=x[:len(out)-a];out[a:a+len(x)]+=x
    k=int(fade*SR);out[-k:]*=np.linspace(1,0,k);return out
kick=T+'kick.wav'
M={}
for i in range(4):M[f'passe{i}']=short([(kick,.55,1.12+.06*i,0,('low',5200)),(K+f'impactSoft_medium_00{i}.mp3',.7,1.05,0,None),(K+f'footstep_grass_00{i}.mp3',.16,1.4,.004,('high',900))],.26)
for i in range(3):M[f'tir{i}']=short([(kick,.95,.86+.05*i,0,None),(K+f'impactPunch_heavy_00{i}.mp3',.55,1.05,0,('low',2600)),(K+f'impactSoft_heavy_00{i}.mp3',.6,.9,0,None),(K+f'footstep_grass_00{i}.mp3',.22,1.1,.01,('high',700))],.42)
M['rebond']=short([(T+'bounce.wav',.6,1,0,('low',4200)),(K+'impactSoft_medium_004.mp3',.6,.8,0,None),(K+'footstep_grass_002.mp3',.2,1.3,.005,None)],.3)
M['gants']=short([(K+'impactPunch_medium_001.mp3',.8,1.05,0,('low',4000)),(K+'impactSoft_heavy_003.mp3',.7,1.1,0,None)],.34)
M['corps']=short([(K+'impactSoft_heavy_002.mp3',.9,.85,0,('low',1800)),(K+'impactPunch_medium_003.mp3',.35,.8,0,('low',1500))],.4)
M['glisse']=short([(K+'footstep_grass_000.mp3',.7,.62,0,('high',500)),(K+'footstep_grass_003.mp3',.7,.55,.13,('high',500)),(K+'footstep_grass_001.mp3',.5,.6,.32,('high',500))],.9,.3)
n=int(.75*SR);tt=np.arange(n)/SR;nz=filt(filt(rng.standard_normal(n),'high',1800),'low',7800);sw=nz*(np.exp(-tt/.11)*np.clip(tt/.012,0,1)+.35*np.exp(-((tt-.24)/.09)**2));sw*=1+.5*np.sin(2*np.pi*31*tt+3*np.sin(9*tt))
M['filet']=sw/abs(sw).max()*.5+short([(K+'footstep_grass_004.mp3',.5,.9,0,('high',900)),(K+'impactSoft_heavy_001.mp3',.4,.8,0,None)],.75)
M['poteau']=short([(K+'impactMetal_heavy_001.mp3',.6,.62,0,None),(K+'impactMetal_medium_000.mp3',.4,.5,0,None),(kick,.6,.9,0,('low',3000))],.7)
q=sum(a*np.exp(-np.arange(len(M['poteau']))/SR/d)*np.sin(2*np.pi*f*np.arange(len(M['poteau']))/SR) for f,a,d in((412,.3,.22),(1105,.2,.14),(2130,.09,.07)));M['poteau']+=q
for i in range(4):M[f'pas{i}']=short([(K+f'footstep_grass_00{i}.mp3',.5,1.0,0,('low',5000)),(K+f'impactSoft_medium_00{i}.mp3',.25,.7,0,('low',600))],.3)
for a,f in(('sifc','short'),('sifl','long'),('sif2','twice'),('siff','end')):M[a]=load(T+f'refwhistle{f}.wav')
OUT={};tot=0;os.makedirs('out',exist_ok=True)
def enc(k,x,sr,br):
    f=f'out/{k}.mp3';ch=1 if x.ndim==1 else 2
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac',str(ch),'-i','-','-ar',str(sr),'-b:a',br,f],input=x.astype(np.float32).tobytes(),check=True);d=open(f,'rb').read();OUT[k]=base64.b64encode(d).decode();return len(d)
for k,(x,db) in S.items():x=lim(norm(x,db));x=np.concatenate([x,x[:int(.4*SR)]]) if k in('amb','tension') else x;tot+=enc(k,x,32000,'72k');print(k,f'{len(x)/SR:.1f}s crête {abs(x).max():.2f}')
for k,x in M.items():
    if k[:3] in('pas','tir','reb','gan','cor') and k[:4]!='pas' or k.startswith('passe'):                     # petit haut-parleur : claquement 900-3500 Hz relevé, infra-graves retirés
        x=filt(x,'high',95);x=x+2.6*filt(filt(x,'high',850),'low',4200)
    x=x/abs(x).max()*.92;tot+=enc(k,x,32000,'56k');print(k,f'{len(x)/SR:.2f}s',end=' ')
json.dump(OUT,open('/home/claude/proclub/sons.json','w'));print('\ntotal',tot//1024,'ko json',os.path.getsize('/home/claude/proclub/sons.json')//1024)

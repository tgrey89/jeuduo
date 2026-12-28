import subprocess,numpy as np,glob,sys
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from scipy.signal import spectrogram
E1='d/etw-data/usr/share/games/etw/';T='d/tuxfootball/usr/share/games/tuxfootball/sound/';G='n/game-sound-effects-0.2.6/package/public/sounds/'
F=['out/%s.mp3'%k for k in 'amb tension chant1 chant2 chant3 chant4 chant5 chant6 but ooh appl boo passe0 passe2 tir0 tir1 rebond gants corps glisse filet poteau pas0 sifc sifl sif2 siff'.split()]
def load(f,sr=22050):
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout;return np.frombuffer(b,np.float32)
fig,ax=plt.subplots(6,5,figsize=(20,20));
for a,f in zip(ax.flat,F):
    x=load(f);fr,t,s=spectrogram(x,22050,nperseg=1024 if len(x)>40000 else 256,noverlap=200);k=fr<8000
    a.pcolormesh(t,fr[k],10*np.log10(s[k]+1e-11),vmin=-90,vmax=-35,cmap='magma');rms=np.sqrt(np.mean(x**2));a.set_title(f"{'/'.join(f.split('/')[-2:])[-26:]} {len(x)/22050:.1f}s rms{20*np.log10(rms+1e-9):.0f} pk{abs(x).max():.2f}",fontsize=9);a.tick_params(labelsize=6)
plt.tight_layout();plt.savefig('spec2.png',dpi=62)

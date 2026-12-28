"""Sourcils et ligne de cils dessinés poil par poil sur les quatre peaux (front vers la gauche de l'image)."""
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,shutil,os
T='/home/claude/proclub/tex/';B='/home/claude/build/skin0/'
if not os.path.exists(B):
    os.makedirs(B)
    for k in 'abcd':shutil.copy(T+f'skin_{k}.jpg',B)
COL=dict(a=(52,35,23),b=(20,14,11),c=(34,24,17),d=(26,19,14));K=4
for k in 'abcd':
    im=Image.open(B+f'skin_{k}.jpg').convert('RGB');r=np.random.default_rng(ord(k));base=im.getpixel((300,560))
    d=ImageDraw.Draw(im);d.rectangle((258,652,348,864),fill=base) if 0 else None
    x0,y0,x1,y1=790,440,890,620;c=im.crop((x0,y0,x1,y1)).resize(((x1-x0)*K,(y1-y0)*K),Image.LANCZOS);L=Image.new('L',c.size,0);g=ImageDraw.Draw(L)
    for s,ye in((-1,490),(1,566)):                       # s : sens vers la tempe
        for i in range(1100):
            t=r.random();y=ye+s*(-19+t*44);arch=np.sin(np.pi*min(1,t*1.02))*3.6-1.5*t;w=(2.7*(1-t)**.5+.9)*(1 if t>.06 else t/.06)
            x=838.5-arch+r.uniform(-w,w);l=r.uniform(3.2,6);a=(.25+.9*t)+r.uniform(-.25,.25)
            p=((x-x0)*K,(y-y0)*K);q=((x-x0-l*np.cos(a)*.8)*K,(y-y0+s*l*np.sin(a))*K);g.line([p,q],fill=int(r.uniform(70,190)),width=int(r.integers(1,3)))
    L=L.filter(ImageFilter.GaussianBlur(1.1));c.paste(Image.new('RGB',c.size,COL[k]),(0,0),L.point(lambda v:min(255,int(v*1.0))))
    im.paste(c.resize((x1-x0,y1-y0),Image.LANCZOS),(x0,y0));im.save(T+f'skin_{k}.jpg',quality=90)

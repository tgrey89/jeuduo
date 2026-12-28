"""Textures joueurs : peau (yeux + sourcils incrustés), cheveux, normales du tissu, normales pelouse."""
from PIL import Image,ImageFilter,ImageEnhance
import os,sys
A='/home/claude/assets/x/ara3d-data/package/assets/textures/';O='/home/claude/proclub/tex/';os.makedirs(O,exist_ok=True)
for k,s,e in(('a','skin_young_caucasian_male.jpg','eyes_brown.png'),('b','skin_young_african_male.jpg','eyes_darkbrown.png'),('c','skin_young_asian_male.jpg','eyes_darkbrown.png'),('d','skin_young_caucasian_male2.jpg','eyes_blue.png')):
    im=Image.open(A+s).convert('RGB');W=2048
    ey=Image.open(A+e).convert('RGB').resize((int(.13*W),int(.13*W)),Image.LANCZOS)
    im.paste(ey,(int(.86*W),int((1-.995)*W)))
    im.resize((1024,1024),Image.LANCZOS).save(O+'skin_%s.jpg'%k,quality=86)
for k,h in(('a','hair_short02'),('b','hair_afro01'),('c','hair_short04'),('d','hair_short01')):
    im=Image.open(A+h+'.png').convert('RGBA').resize((512,512),Image.LANCZOS);im.save(O+'hair_%s.webp'%k,quality=80);print(k,os.path.getsize(O+'hair_%s.webp'%k))
Image.open(A+'outfit_male_casualsuit04_normal.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS).save(O+'kit_n.jpg',quality=82)
im=Image.open(A+'outfit_shoes03.jpg').convert('RGB');im.resize((512,512)).save('/home/claude/test/shoe.jpg')
os.system('ls -la '+O)

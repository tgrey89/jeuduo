from PIL import Image
D='/tmp/ext/sfhq/images/SFHQ_';k=3664/1512;H=851*1512/1600
def t(f,x0,y0,x1,y1,n):
    off=n*H;return Image.open(D+f+'.jpg').convert('RGB').crop(tuple(int(v*k) for v in(x0,y0-off,x1,y1-off)))
L=[('sample_4x8',382,14,565,196,0),('sample_4x8',194,214,377,396,0),('sample_4x8',758,214,941,396,0),('sample_3x6',5,822,251,1064,1),('sample_3x6',1010,1088,1256,1330,1),('sample_3x6',5,1354,251,1597,1),('variability_ethnicity',238,1921,347,2027,2),('variability_ethnicity',1281,1671,1390,1777,2)]
c=Image.new('RGB',(1600,800))
for i,(f,*a) in enumerate(L):
    im=t(f,*a);im=im.resize((600,600),Image.LANCZOS) if im.width<560 else im;im.save('/home/claude/tete/bot%d.jpg'%(i+8),quality=95);c.paste(im.resize((400,400)),((i%4)*400,i//4*400))
c.save('/tmp/s.jpg')

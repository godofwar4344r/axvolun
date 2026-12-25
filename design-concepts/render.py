from PIL import Image, ImageDraw, ImageFont, ImageOps
import numpy as np
from pathlib import Path
import math

OUT=Path(__file__).parent
W,H=1600,900
FONTS=Path('C:/Windows/Fonts')
def font(size,bold=False):
    return ImageFont.truetype(str(FONTS/('segoeuib.ttf' if bold else 'segoeui.ttf')),size)
def rgb(h):
    h=h.lstrip('#')
    return tuple(int(h[i:i+2],16) for i in (0,2,4))
def mix(a,b,t):
    return np.array(a)*(1-t[...,None])+np.array(b)*t[...,None]
def art(kind,palette,seed):
    n=520
    rng=np.random.default_rng(seed)
    y,x=np.mgrid[-1:1:complex(n),-1:1:complex(n)]
    a,b,c,d=[rgb(v) for v in palette]
    t=np.clip((y+1)/2,0,1)
    arr=mix(a,b,t)
    if kind=='dunes':
        glow=np.exp(-((x-.30)**2+(y+.26)**2)*3)
        arr=arr*(1-glow[...,None]*.48)+np.array(c)*glow[...,None]*.48
        sun=((x-.32)**2+(y+.27)**2)<.205**2
        arr[sun]=c
        for j in range(6):
            ridge=-.02+j*.19+.18*np.sin(x*(2.2+j*.19)+j*1.4)+.07*x
            mask=y>ridge
            shade=np.clip(.25+.45*(y-ridge)+.12*np.cos(x*9+j),0,1)
            col=mix(b,d,shade)
            arr[mask]=col[mask]
            edge=np.exp(-np.abs(y-ridge)*100)*.38
            arr=arr*(1-edge[...,None])+np.array(c)*edge[...,None]
    elif kind=='orb':
        r=np.sqrt((x+.10)**2+(y+.12)**2)
        glow=np.exp(-r*r*2.2)
        arr=arr*(1-glow[...,None]*.45)+np.array(c)*glow[...,None]*.45
        rad=.57
        xx=(x+.10)/rad; yy=(y+.12)/rad
        rr=xx*xx+yy*yy
        z=np.sqrt(np.clip(1-rr,0,1))
        light=np.clip(-.46*xx-.58*yy+.70*z,0,1)
        spec=np.clip(-.24*xx-.34*yy+.91*z,0,1)**26
        col=mix(d,c,np.clip(light*.85,0,1))
        col+=spec[...,None]*np.array([110,105,90])
        mask=rr<1
        arr[mask]=col[mask]
        ring=np.abs(np.sqrt(((x+.1)*.91)**2+((y+.12)*2.85+(x+.1)*.42)**2)-.69)
        m=(ring<.018)&(y>-.18)
        arr[m]=c
    elif kind=='ribbon':
        arr=mix(a,b,np.clip((x+y+2)/4,0,1))
        for j in range(90):
            k=j/89
            line=.75*np.sin(2.5*x+1.7*k)+.50*(k-.5)
            dist=np.abs(y-line)
            strength=np.exp(-dist*110)*(.45+.5*np.sin(k*np.pi))
            arr=arr*(1-strength[...,None])+np.array(c)*strength[...,None]
    else:
        r=np.sqrt((x+.12)**2+(y-.10)**2)
        rings=np.exp(-np.abs(np.sin(r*37))*16)
        glow=np.exp(-r*r*1.6)
        arr=arr*(1-glow[...,None]*.35)+np.array(c)*glow[...,None]*.35
        arr=arr*(1-rings[...,None]*.65)+np.array(d)*rings[...,None]*.65
        mask=r<.16
        arr[mask]=c
    noise=rng.normal(0,2.1,(n,n,1))
    return Image.fromarray(np.uint8(np.clip(arr+noise,0,255)),'RGB')

palettes=[
 ('dunes',['#1d2243','#704d75','#ffb783','#1b263c']),
 ('orb',['#151e30','#34356b','#d8b7fa','#242344']),
 ('ribbon',['#143d43','#101e2c','#83e7c0','#123638']),
 ('vinyl',['#49233c','#15182a','#ff715c','#fa9d76']),
 ('dunes',['#173b48','#316d75','#ffe2a0','#142c3d']),
 ('orb',['#322339','#67304d','#ff9f83','#3e2441']),
 ('ribbon',['#202854','#273a66','#91b8ff','#272150']),
 ('vinyl',['#433421','#232531','#e7c478','#ffcb6c']),
 ('dunes',['#36525b','#a2a38e','#fbe0a7','#52666a']),
 ('orb',['#b0c8b3','#587c75','#f8ddb2','#264b4b']),
 ('ribbon',['#c99882','#734f54','#ffe4bf','#a96d64']),
 ('vinyl',['#617f7e','#253e43','#e5bd7d','#efc68b']),
]
arts=[art(k,p,i+15) for i,(k,p) in enumerate(palettes)]
def rect(im,box,color,r=0,outline=None,width=1):
    d=ImageDraw.Draw(im)
    d.rounded_rectangle(tuple(map(int,box)),radius=r,fill=color,outline=outline,width=width)
def txt(im,xy,s,size=16,color='#ffffff',bold=False):
    ImageDraw.Draw(im).text(xy,s,font=font(size,bold),fill=color,anchor='lt')
def line(im,points,color,width=2):
    ImageDraw.Draw(im).line(points,fill=color,width=width,joint='curve')
def paste(im,a,box,r=10):
    x,y,w,h=box
    pic=ImageOps.fit(a,(w,h),method=Image.Resampling.LANCZOS,centering=(.5,.42))
    mask=Image.new('L',(w,h));ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),radius=r,fill=255)
    im.paste(pic,(x,y),mask)
def icon(im,name,x,y,c='#ffffff',s=20):
    d=ImageDraw.Draw(im)
    def pt(a,b):return (x+a*s/24,y+b*s/24)
    def ln(p,w=2):d.line([pt(a,b) for a,b in p],fill=c,width=max(1,round(w*s/24)),joint='curve')
    def ellipse(b,fill=None):d.ellipse((*pt(b[0],b[1]),*pt(b[2],b[3])),outline=c,fill=fill,width=max(1,round(2*s/24)))
    def poly(p):d.polygon([pt(a,b) for a,b in p],fill=c)
    if name=='search':ellipse((3,3,16,16));ln([(15,15),(21,21)])
    elif name=='play':poly([(7,3),(21,12),(7,21)])
    elif name=='pause':rect(im,(*pt(6,4),*pt(10,20)),c,1);rect(im,(*pt(14,4),*pt(18,20)),c,1)
    elif name=='next':poly([(3,4),(17,12),(3,20)]);ln([(19,4),(19,20)],3)
    elif name=='prev':poly([(21,4),(7,12),(21,20)]);ln([(5,4),(5,20)],3)
    elif name=='heart':
        d.polygon([pt(a,b) for a,b in [(12,21),(3,12),(2,8),(4,4),(8,3),(12,6),(16,3),(20,4),(22,8),(21,12)]],fill=c)
    elif name=='home':
        poly([(2,11),(12,2),(22,11),(20,11),(20,21),(14,21),(14,15),(10,15),(10,21),(4,21),(4,11)])
    elif name=='plus':ln([(12,4),(12,20)]);ln([(4,12),(20,12)])
    elif name=='queue':ln([(3,5),(20,5)]);ln([(3,11),(16,11)]);ln([(3,17),(12,17)]);ln([(18,15),(18,22),(14,19)]);ln([(18,22),(22,19)])
    elif name=='shuffle':ln([(3,6),(7,6),(17,18),(21,18),(18,15)]);ln([(3,18),(7,18),(17,6),(21,6),(18,3)])
    elif name=='repeat':ln([(4,10),(4,6),(20,6),(17,3)]);ln([(20,6),(17,9)]);ln([(20,14),(20,18),(4,18),(7,21)]);ln([(4,18),(7,15)])
    elif name=='volume':poly([(2,9),(7,9),(12,4),(12,20),(7,15),(2,15)]);ln([(16,8),(19,10),(19,14),(16,16)])
    elif name=='library':ln([(4,4),(4,20)]);ln([(10,4),(10,20)]);ln([(15,5),(21,19)])
    elif name=='spark':poly([(12,1),(15,9),(23,12),(15,15),(12,23),(9,15),(1,12),(9,9)])
    elif name=='grid':
        for a in [3,13]:
            for b in [3,13]:rect(im,(*pt(a,b),*pt(a+7,b+7)),c,2)
def circle_icon(im,x,y,r,bg,name,fg,sz=20):
    rect(im,(x-r,y-r,x+r,y+r),bg,r)
    icon(im,name,x-sz/2,y-sz/2,fg,sz)
def pill(im,x,y,label,bg,fg,sz=15):
    width=int(font(sz,True).getlength(label))+30
    rect(im,(x,y,x+width,y+34),bg,17);txt(im,(x+15,y+8),label,sz,fg,True)
    return width
def cover(im,i,x,y,w,h=None):
    paste(im,arts[i],(x,y,w,h or w),10)
def progress(im,x,y,w,accent,base,frac=.38):
    rect(im,(x,y,x+w,y+5),base,3);rect(im,(x,y,x+w*frac,y+5),accent,3)
    rect(im,(x+w*frac-5,y-3,x+w*frac+5,y+8),accent,6)
def player(im,theme,fg,muted,accent,base):
    rect(im,(0,800,W,H),theme)
    cover(im,0,30,818,64)
    txt(im,(110,824),'Night Drive',19,fg,True);txt(im,(110,851),'Midnight Radio',15,muted)
    icon(im,'heart',270,838,accent,20)
    for x,name in [(650,'shuffle'),(710,'prev'),(860,'next'),(915,'repeat')]:icon(im,name,x,821,muted,23)
    circle_icon(im,798,834,24,accent,'pause',theme,21)
    txt(im,(572,864),'0:53',13,muted);progress(im,614,871,365,accent,base);txt(im,(990,864),'3:42',13,muted)
    icon(im,'queue',1305,833,muted,22);icon(im,'volume',1355,833,muted,22);progress(im,1390,842,130,fg,base,.74)
def card(im,i,x,y,w,title,sub,fg,muted):
    cover(im,i,x,y,w)
    txt(im,(x,y+w+12),title,19,fg,True)
    txt(im,(x,y+w+40),sub,15,muted)

def concept_a():
    im=Image.new('RGB',(W,H),'#101414')
    fg='#f4f5ee'; muted='#a4b1a9'; accent='#c8f36a'
    rect(im,(0,0,W,76),'#141918')
    circle_icon(im,45,38,20,accent,'shuffle','#172318',21)
    txt(im,(76,20),'Sonora',27,fg,True)
    rect(im,(270,16,785,60),'#242c29',22)
    icon(im,'search',290,27,muted,22);txt(im,(325,29),'Search songs, artists, albums',17,muted)
    for x,label in [(850,'Home'),(932,'Discover'),(1030,'Radio')]:txt(im,(x,30),label,17,accent if label=='Home' else muted,label=='Home')
    circle_icon(im,1548,38,21,'#425347','library',fg,19)
    rect(im,(20,94,270,780),'#1a211e',16)
    txt(im,(40,117),'Your library',21,fg,True);circle_icon(im,237,128,15,'#303b34','plus',fg,16)
    pill(im,40,158,'Playlists','#344135',accent)
    for j,(title,sub,idx) in enumerate([('Liked songs','128 songs',1),('Night Drive','Playlist',0),('Soft Focus','Playlist',2),('Daily Rotation','Playlist',3),('Weekend Mix','Playlist',4),('After Hours','Album',5)]):
        y=219+j*84
        cover(im,idx,39,y,58);txt(im,(108,y+7),title,17,fg,True);txt(im,(108,y+33),sub,14,muted)
    rect(im,(288,94,1212,780),'#1b2320',16)
    paste(im,arts[0],(303,109,894,237),12)
    # readable left-side gradient overlay
    overlay=Image.new('RGBA',(894,237)); px=np.zeros((237,894,4),dtype=np.uint8)
    px[:,:,:3]=[21,29,26];px[:,:,3]=np.uint8(235*np.clip(1-np.arange(894)/700,0,1))[None,:]
    overlay=Image.fromarray(px);im.paste(overlay,(303,109),overlay)
    txt(im,(328,128),'FEATURED PLAYLIST',13,accent,True)
    txt(im,(325,155),'Late Night Drive',44,fg,True)
    txt(im,(328,213),'A cinematic mix for the long way home.',17,'#e0e5df')
    rect(im,(328,252,434,292),accent,20);icon(im,'play',345,262,'#19241b',18);txt(im,(371,261),'Play',17,'#19241b',True)
    circle_icon(im,464,272,19,'#38463e','heart',fg,18)
    txt(im,(309,369),'Made for your rotation',25,fg,True);txt(im,(1096,376),'View all',15,accent,True)
    for j,(title,sub) in enumerate([('Afterglow','Ambient · 36 tracks'),('Velvet Signal','Electronic · 42 tracks'),('Deep Current','Chill · 28 tracks'),('Golden Hour','Indie · 31 tracks')]):
        card(im,j+1,310+j*224,411,197,title,sub,fg,muted)
    txt(im,(309,692),'Recently played',21,fg,True)
    for j,(title,artist) in enumerate([('Night Drive','Midnight Radio'),('Slow Motion','Dorian Concept')]):
        y=728+j*27;txt(im,(312,y),title,15,fg,True);txt(im,(523,y),artist,15,muted);txt(im,(1122,y),'3:42' if j==0 else '2:32',14,muted)
    rect(im,(1230,94,1580,780),'#1a211e',16)
    txt(im,(1252,116),'Now playing',21,fg,True);icon(im,'queue',1532,119,muted,21)
    cover(im,0,1252,157,306)
    txt(im,(1252,480),'Night Drive',26,fg,True);txt(im,(1252,515),'Midnight Radio',17,muted)
    rect(im,(1252,554,1558,555),'#344138')
    txt(im,(1252,573),'Up next',19,fg,True)
    for j,(name,idx) in enumerate([('Neon Horizons',6),('Desert Light',4)]):
        y=611+j*70;cover(im,idx,1252,y,50);txt(im,(1314,y+5),name,16,fg,True);txt(im,(1314,y+27),'Midnight Radio',13,muted)
    player(im,'#101514',fg,muted,accent,'#354039')
    return im

def concept_b():
    im=Image.new('RGB',(W,H),'#17121e')
    fg='#fff1f7';muted='#b7a5bc';accent='#ff9b9d'
    rect(im,(0,0,W,73),'#211827')
    circle_icon(im,42,36,20,'#ff9b9d','spark','#392132',21)
    txt(im,(74,19),'Velvet',27,fg,True)
    rect(im,(260,15,738,58),'#332739',22)
    icon(im,'search',279,26,muted,20);txt(im,(312,27),'Find your next sound',17,muted)
    txt(im,(815,27),'Explore',17,accent,True);txt(im,(910,27),'Library',17,muted)
    txt(im,(1400,27),'Studio account',15,muted);circle_icon(im,1552,36,18,'#7d4d6d','heart',fg,16)
    rect(im,(18,92,90,782),'#251b2c',20)
    for j,name in enumerate(['home','search','library','heart','queue']):
        circle_icon(im,54,134+j*65,22,'#54354f' if j==0 else '#251b2c',name,accent if j==0 else muted,23)
    rect(im,(108,92,1126,782),'#211928',20)
    paste(im,arts[5],(119,103,995,265),14)
    px=np.zeros((265,995,4),dtype=np.uint8);px[:,:,:3]=[44,24,44];px[:,:,3]=np.uint8(240*np.clip(1-np.arange(995)/730,0,1))[None,:]
    ov=Image.fromarray(px);im.paste(ov,(119,103),ov)
    txt(im,(146,129),'CURATED SESSION',13,accent,True)
    txt(im,(143,157),'Velvet Hours',47,fg,True)
    txt(im,(146,220),'Warm textures. Deep rhythms. No interruptions.',17,'#ead8e8')
    rect(im,(145,269,268,311),accent,21);icon(im,'play',160,280,'#352132',19);txt(im,(188,279),'Listen',17,'#352132',True)
    txt(im,(140,392),'Explore your moods',25,fg,True)
    for j,(title,sub) in enumerate([('Soft Focus','Focus · 28 tracks'),('Rose Static','Indie · 34 tracks'),('Electric Blue','Electronic · 41 tracks'),('Amber Room','Jazz · 22 tracks')]):
        card(im,[2,5,6,7][j],140+j*242,431,215,title,sub,fg,muted)
    txt(im,(140,731),'Your saved collections',19,fg,True)
    rect(im,(1144,92,1580,782),'#281d30',20)
    txt(im,(1170,115),'Listening now',21,fg,True)
    cover(im,0,1170,156,384,296)
    txt(im,(1170,471),'Night Drive',28,fg,True);txt(im,(1170,507),'Midnight Radio',17,muted)
    rect(im,(1170,543,1554,544),'#52384f')
    txt(im,(1170,560),'Queue',20,fg,True)
    for j,(name,idx) in enumerate([('After Hours',3),('Blue Window',6),('Still Water',4)]):
        y=600+j*54;cover(im,idx,1170,y,43);txt(im,(1225,y+1),name,16,fg,True);txt(im,(1225,y+23),'Radio edit',13,muted)
    player(im,'#1b1422',fg,muted,accent,'#51354e')
    return im

def concept_c():
    im=Image.new('RGB',(W,H),'#f3eee3')
    fg='#233a38';muted='#647471';accent='#176e65'
    rect(im,(0,0,W,76),'#e9e5d9')
    circle_icon(im,43,38,20,accent,'shuffle','#fff6e5',21)
    txt(im,(75,19),'Luma Audio',25,fg,True)
    rect(im,(280,16,761,60),'#f8f4eb',22,outline='#d2d3c7')
    icon(im,'search',300,27,muted,21);txt(im,(332,28),'Search your music',17,muted)
    for x,label in [(820,'Home'),(906,'Browse'),(1010,'Your library')]:txt(im,(x,29),label,17,accent if label=='Home' else muted,label=='Home')
    circle_icon(im,1548,38,20,'#d5ddd0','heart',accent,18)
    rect(im,(22,95,284,780),'#e4e1d4',18)
    txt(im,(42,119),'Collection',21,fg,True);circle_icon(im,250,130,15,'#d2d8c8','plus',accent,16)
    for j,(title,sub,idx) in enumerate([('Liked songs','128 songs',1),('Night Drive','Playlist',0),('Sunday Slow','Playlist',8),('Studio Sessions','Album',9),('Golden Hour','Playlist',10),('Quiet Places','Album',11)]):
        y=173+j*96;cover(im,idx,42,y,65);txt(im,(119,y+9),title,17,fg,True);txt(im,(119,y+35),sub,14,muted)
    txt(im,(315,105),'Your listening space',30,fg,True)
    txt(im,(316,146),'Fresh selections and familiar favorites.',17,muted)
    paste(im,arts[8],(315,181,790,254),16)
    px=np.zeros((254,790,4),dtype=np.uint8);px[:,:,:3]=[35,57,52];px[:,:,3]=np.uint8(218*np.clip(1-np.arange(790)/600,0,1))[None,:]
    ov=Image.fromarray(px);im.paste(ov,(315,181),ov)
    txt(im,(339,202),'EDITOR’S PICK',13,'#e6f0ce',True)
    txt(im,(337,230),'Sunday Slow',40,'#fff9e9',True)
    txt(im,(339,283),'An easygoing collection for unhurried days.',16,'#f2eee0')
    rect(im,(339,337,443,378),'#eff3dc',20);icon(im,'play',354,348,accent,18);txt(im,(380,347),'Play',17,accent,True)
    txt(im,(315,461),'Collections for you',24,fg,True);txt(im,(1005,468),'View all',15,accent,True)
    for j,(title,sub) in enumerate([('Soft Focus','Focus · 28 tracks'),('Linen Skies','Ambient · 35 tracks'),('Warm Current','Soul · 30 tracks'),('Analog Days','Jazz · 24 tracks')]):
        card(im,[9,8,10,11][j],315+j*201,502,178,title,sub,fg,muted)
    rect(im,(1140,95,1578,780),'#e4e1d4',18)
    txt(im,(1165,119),'Now playing',21,fg,True)
    cover(im,0,1165,159,388)
    txt(im,(1165,565),'Night Drive',26,fg,True);txt(im,(1165,599),'Midnight Radio',17,muted)
    circle_icon(im,1529,583,17,accent,'heart','#fff9e9',17)
    txt(im,(1165,647),'Up next',19,fg,True)
    for j,(name,idx) in enumerate([('Neon Horizons',6),('Desert Light',4)]):
        y=681+j*43;cover(im,idx,1165,y,36);txt(im,(1214,y+7),name,15,fg,True)
    player(im,'#dcded0',fg,muted,accent,'#bdc9bb')
    return im

for name,fn in [('01-sonora-graphite',concept_a),('02-velvet-studio',concept_b),('03-luma-light',concept_c)]:
    fn().save(OUT/(name+'.png'),optimize=True)

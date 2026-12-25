from PIL import Image, ImageDraw, ImageFont, ImageOps
from pathlib import Path
import numpy as np
import math

P=Path(__file__).parent
F=Path('C:/Windows/Fonts')
W,H=1600,900
def color(s): return tuple(bytes.fromhex(s.lstrip('#')))
def mix(a,b,t): return np.array(a)*(1-t[...,None])+np.array(b)*t[...,None]
def font(n,b=False,serif=False):
    return ImageFont.truetype(str(F/('georgiab.ttf' if b and serif else 'georgia.ttf' if serif else 'segoeuib.ttf' if b else 'segoeui.ttf')),n)
def box(im,xy,c,r=0,edge=None):
    ImageDraw.Draw(im).rounded_rectangle(xy,radius=r,fill=c,outline=edge,width=1)
def text(im,xy,s,n,c,b=False,serif=False):
    ImageDraw.Draw(im).text(xy,s,font=font(n,b,serif),fill=c,anchor='lt')
def line(im,pts,c,w=2):
    ImageDraw.Draw(im).line(pts,fill=c,width=w,joint='curve')
def artwork(w,h,kind,pal,seed):
    dark,mid,light,shine=[color(c) for c in pal]
    y,x=np.mgrid[-1:1:complex(h),-1:1:complex(w)]
    rng=np.random.default_rng(seed)
    a=mix(dark,mid,np.clip((y+1)*.34,0,1))
    halo=np.exp(-((x-.43)**2*2+(y+.35)**2*3))
    a=a*(1-halo[...,None]*.55)+np.array(light)*halo[...,None]*.55
    if kind==0:
        for j in range(8):
            ridge=-.02+j*.15+.20*np.sin(x*(2.0+j*.19)+j*1.22)+.08*x
            dist=y-ridge;mask=dist>0
            shading=np.clip(.13+.54*np.exp(-dist*3)+.12*np.cos(x*8+j),0,1)
            col=mix(dark,mid,shading)
            edge=np.exp(-np.abs(dist)*54)*(.4 if j<5 else .22)
            col=col*(1-edge[...,None])+np.array(light)*edge[...,None]
            a[mask]=col[mask]
    elif kind==1:
        for j in range(7):
            ridge=-.05+j*.17+.20*np.sin(x*(4+j*.4)+j*1.7)+.09*np.sin(x*10+j)
            dist=y-ridge;mask=dist>0
            shade=np.clip(.18+.5*np.exp(-dist*6)+.20*np.cos(x*14+j),0,1)
            col=mix(dark,light,shade)
            a[mask]=col[mask]
    elif kind==2:
        for j in range(135):
            k=j/134
            curve=.52*np.sin(x*2.7+1.9*k)+.58*(k-.5)
            intensity=np.exp(-np.abs(y-curve)*100)*(.3+.7*np.sin(k*np.pi))
            a=a*(1-intensity[...,None])+np.array(light)*intensity[...,None]
    else:
        xx=(x-.22)/.62;yy=(y+.06)/.72
        rr=xx*xx+yy*yy;z=np.sqrt(np.clip(1-rr,0,1))
        diffuse=np.clip(-.4*xx-.5*yy+.7*z,0,1)
        gloss=np.clip(-.25*xx-.4*yy+.88*z,0,1)**32
        col=mix(dark,light,diffuse*.85)+gloss[...,None]*np.array(shine)*.65
        a[rr<1]=col[rr<1]
        for k in range(3):
            r=np.sqrt(((x-.22)*.9)**2+((y+.06)*2.8+(x-.22)*.34)**2)
            m=np.exp(-np.abs(r-(.72+k*.045))*150)*(y>-.22)
            a=a*(1-m[...,None]*.8)+np.array(light)*m[...,None]*.8
    noise=rng.normal(0,1.5,(h,w,1))
    return Image.fromarray(np.uint8(np.clip(a+noise,0,255)))
def paste(im,img,xy,r=10):
    x,y,w,h=xy;pic=ImageOps.fit(img,(w,h),method=Image.Resampling.LANCZOS)
    mask=Image.new('L',(w,h));ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),r,fill=255)
    im.paste(pic,(x,y),mask)
def glyph(im,name,x,y,c,sz=22):
    d=ImageDraw.Draw(im);scale=sz/24
    def pts(p):return [(x+a*scale,y+b*scale) for a,b in p]
    def ln(p,w=2):d.line(pts(p),fill=c,width=max(1,round(w*scale)),joint='curve')
    def el(b):d.ellipse((x+b[0]*scale,y+b[1]*scale,x+b[2]*scale,y+b[3]*scale),outline=c,width=max(1,round(2*scale)))
    def poly(p):d.polygon(pts(p),fill=c)
    if name=='search':el((3,3,16,16));ln([(15,15),(21,21)])
    elif name=='play':poly([(7,3),(21,12),(7,21)])
    elif name=='pause':poly([(6,4),(10,4),(10,20),(6,20)]);poly([(14,4),(18,4),(18,20),(14,20)])
    elif name=='next':poly([(3,4),(17,12),(3,20)]);ln([(19,4),(19,20)],3)
    elif name=='prev':poly([(21,4),(7,12),(21,20)]);ln([(5,4),(5,20)],3)
    elif name=='heart':poly([(12,21),(3,12),(2,8),(5,4),(9,4),(12,7),(15,4),(19,4),(22,8),(21,12)])
    elif name=='queue':ln([(3,5),(20,5)]);ln([(3,11),(16,11)]);ln([(3,17),(11,17)]);ln([(18,14),(18,22),(15,19)]);ln([(18,22),(21,19)])
    elif name=='shuffle':ln([(3,6),(7,6),(17,18),(21,18),(18,15)]);ln([(3,18),(7,18),(17,6),(21,6),(18,3)])
    elif name=='repeat':ln([(4,10),(4,6),(20,6),(17,3)]);ln([(20,6),(17,9)]);ln([(20,14),(20,18),(4,18),(7,21)]);ln([(4,18),(7,15)])
    elif name=='volume':poly([(2,9),(7,9),(12,4),(12,20),(7,15),(2,15)]);ln([(16,8),(19,10),(19,14),(16,16)])
    elif name=='plus':ln([(12,4),(12,20)]);ln([(4,12),(20,12)])
    elif name=='library':ln([(4,4),(4,20)]);ln([(10,4),(10,20)]);ln([(15,5),(21,19)])
def circle(im,x,y,r,c,icon=None,fg=None,sz=20):
    box(im,(x-r,y-r,x+r,y+r),c,r)
    if icon:glyph(im,icon,x-sz/2,y-sz/2,fg,sz)
def rule(im,x,y,w,c):line(im,[(x,y),(x+w,y)],c,1)

themes=[
 dict(name='Aureon',label='SAPPHIRE NOIR',bg='080f20',panel='101c32',panel2='14243e',border='253754',fg='f2f6ff',muted='9cacc6',accent='80b9ff',deep='315eaa',art=['101a39','244d91','6ca9f2','d7eaff'],kind=0,hero='Midnight Tides',desc='An immersive selection of deep, flowing sound.',style=0),
 dict(name='Aureon',label='GLACIER BLUE',bg='e8f0f8',panel='f4f8fe',panel2='dce8f5',border='c5d5e7',fg='1d3351',muted='536b87',accent='2866b0',deep='c5dcf4',art=['324c70','739dc5','bbd9f2','edf7ff'],kind=1,hero='Alpine Silence',desc='Airy textures and spacious instrumentals.',style=1),
 dict(name='Aureon',label='COBALT LOUNGE',bg='0a1029',panel='141c3c',panel2='1a2850',border='293b66',fg='f3f5ff',muted='a4b3d6',accent='789dff',deep='354fb5',art=['12183d','304eb0','8daaff','e3dcff'],kind=2,hero='Cobalt Sessions',desc='A polished after-dark electronic collection.',style=2),
 dict(name='Aureon',label='OCEAN PEARL',bg='081b27',panel='102b3b',panel2='173747',border='284a5c',fg='eaf8ff',muted='94b5c8',accent='73d3ef',deep='246982',art=['0a263b','17566b','68bbd2','d6f5ff'],kind=3,hero='Ocean Pearl',desc='Liquid soundscapes for quiet listening.',style=3),
]
names=['Blue Reverie','Silver Hours','Deep Signal','Northern Lights','Azure Drift','Velvet Waves','After Midnight','Glass Horizon']
subs=['Ambient · 36 tracks','Focus · 28 tracks','Electronic · 42 tracks','Chill · 31 tracks','Instrumental','Deep house','Late night','Soundscapes']
def render(t,num):
    bg,p,p2,edge,fg,mut,accent,deep=[t[k] for k in ['bg','panel','panel2','border','fg','muted','accent','deep']]
    im=Image.new('RGB',(W,H),'#'+bg)
    def c(s):return '#'+s
    # Individual cover art in a restrained tonal family.
    covers=[]
    for i in range(8):
        pal=t['art'] if i%2==0 else [t['art'][0],t['art'][1],t['art'][3],t['art'][2]]
        covers.append(artwork(420,420,(i+t['kind'])%4,pal,100+i+num*20))
    box(im,(0,0,1600,76),c(p))
    circle(im,43,38,21,c(deep))
    for r in [8,12,16]:
        ImageDraw.Draw(im).arc((43-r,38-r,43+r,38+r),205,505,fill=c(accent),width=2)
    text(im,(76,18),t['name'],28,c(fg),False,True)
    box(im,(260,16,758,60),c(p2),22,c(edge))
    glyph(im,'search',280,27,c(mut),21);text(im,(315,29),'Search music, artists, albums',17,c(mut))
    box(im,(704,25,742,51),c(p),6,c(edge));text(im,(711,28),'⌘ K',13,c(mut))
    for x,s in [(815,'Home'),(904,'Discover'),(1018,'Radio')]:
        text(im,(x,29),s,17,c(accent if s=='Home' else mut),s=='Home')
    circle(im,1542,38,21,c(deep));text(im,(1534,26),'A',20,c(fg),True)
    # Library
    box(im,(20,94,279,782),c(p),16,c(edge))
    text(im,(40,117),'Your library',21,c(fg),True)
    circle(im,246,130,15,c(p2),'plus',c(mut),16)
    box(im,(40,160,130,193),c(p2),17,c(edge));text(im,(54,168),'Playlists',14,c(accent),True)
    for i,(name,sub) in enumerate([('Liked songs','128 songs'),('Blue Reverie','Playlist'),('Silver Hours','Playlist'),('Deep Signal','Album'),('Northern Lights','Playlist'),('Azure Drift','Album')]):
        y=218+i*85
        paste(im,covers[(i+1)%8],(40,y,58,58),8)
        text(im,(109,y+7),name,16,c(fg),True);text(im,(109,y+32),sub,14,c(mut))
    # Central editorial area
    box(im,(295,94,1218,782),c(p),16,c(edge))
    hero=artwork(1100,340,t['kind'],t['art'],900+num)
    paste(im,hero,(310,109,893,244),12)
    # Soft gradient for legibility over the hero.
    overlay=np.zeros((244,893,4),dtype=np.uint8)
    overlay[:,:,:3]=color(t['art'][0])
    overlay[:,:,3]=np.uint8(230*np.clip(1-np.arange(893)/720,0,1))[None,:]
    ov=Image.fromarray(overlay);im.paste(ov,(310,109),ov)
    text(im,(336,130),t['label'],12,'#'+t['art'][3],True)
    text(im,(333,155),t['hero'],43,'#f6f9ff',False,True)
    text(im,(336,218),t['desc'],17,'#e0edff')
    box(im,(336,263,443,305),c(accent),21)
    glyph(im,'play',352,274,c(bg if num!=2 else 'ffffff'),19)
    text(im,(379,273),'Play',17,c(bg if num!=2 else 'ffffff'),True)
    circle(im,473,284,20,c(p2),'heart',c(accent),18)
    text(im,(316,378),'Curated collections',26,c(fg),False,True)
    text(im,(1109,385),'View all',15,c(accent),True)
    for i in range(4):
        x=316+i*223
        paste(im,covers[i],(x,422,195,195),10)
        text(im,(x,630),names[i],19,c(fg),True)
        text(im,(x,657),subs[i],14,c(mut))
    text(im,(316,699),'Recently played',20,c(fg),False,True)
    for i,(s,artist) in enumerate([('Night Drive','Midnight Radio'),('Blue Reverie','Aureon Studio')]):
        y=732+i*25
        text(im,(317,y),s,15,c(fg),True);text(im,(530,y),artist,15,c(mut));text(im,(1122,y),'3:42' if i==0 else '4:08',14,c(mut))
    # Now-playing panel, large art and quiet queue.
    box(im,(1234,94,1580,782),c(p2),16,c(edge))
    text(im,(1254,116),'Now playing',21,c(fg),False,True)
    glyph(im,'queue',1530,118,c(mut),21)
    paste(im,covers[0],(1254,158,306,306),12)
    text(im,(1254,480),'Night Drive',27,c(fg),False,True)
    text(im,(1254,518),'Midnight Radio',17,c(mut))
    glyph(im,'heart',1534,487,c(accent),20)
    rule(im,1254,556,306,c(edge))
    text(im,(1254,575),'Up next',20,c(fg),False,True)
    for i,s in enumerate(['Azure Drift','Silver Hours']):
        y=615+i*67
        paste(im,covers[i+4],(1254,y,48,48),7)
        text(im,(1314,y+3),s,16,c(fg),True);text(im,(1314,y+26),'Aureon Studio',13,c(mut))
    # Player dock
    box(im,(0,800,1600,900),c(p))
    rule(im,0,800,1600,c(edge))
    paste(im,covers[0],(28,817,64,64),9)
    text(im,(108,823),'Night Drive',19,c(fg),True);text(im,(108,850),'Midnight Radio',15,c(mut))
    glyph(im,'heart',275,838,c(accent),19)
    for x,icon in [(649,'shuffle'),(708,'prev'),(859,'next'),(915,'repeat')]:
        glyph(im,icon,x,822,c(mut),23)
    circle(im,798,834,24,c(accent),'pause',c(bg if num!=2 else 'ffffff'),21)
    text(im,(574,863),'0:53',13,c(mut))
    box(im,(615,870,980,875),c(edge),3);box(im,(615,870,754,875),c(accent),3)
    circle(im,754,872,5,c(accent))
    text(im,(992,863),'3:42',13,c(mut))
    glyph(im,'queue',1305,833,c(mut),21);glyph(im,'volume',1355,833,c(mut),21)
    box(im,(1390,840,1520,845),c(edge),3);box(im,(1390,840,1488,845),c(accent),3)
    return im
for i,t in enumerate(themes,1):
    render(t,i).save(P/('luxury-blue-'+str(i)+'.png'),optimize=True)

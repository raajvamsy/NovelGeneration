import math
from PIL import Image
W=H=32
INK=(43,30,63,255)
C={
 'H':'#F39A84','h':'#E8735A','d':'#B84E3E','D2':'#7E3530',
 'L':'#D29A74','s':'#B9805E','S':'#8E5C40','b':'#E07F6A','e':'#2B1E3F','w':'#F7EBDD',
 'T':'#8CC7C4','t':'#5A9AA3','D':'#3E7480','X':'#2F5D6B',
 'A':'#EADBC6','a':'#D9CBB8','q':'#B8A795','Q':'#8F7F70',
 'B':'#4E3446','P':'#55407A','p':'#3D2C5C','o':'#6B4A5E','O':'#4E3446',
 'm':'#4E2230','r':'#9A4438','R':'#6E2E2C','g':'#FFD9B8','G':'#8F7F70','n':'#9C8BD8',
}
def rgb(k):
    v=C[k].lstrip('#'); return tuple(int(v[i:i+2],16) for i in (0,2,4))+(255,)
HEAD={}
base=[
"..hhhhhh...",
".hHHHHHhh..",
"hhHHhhhhhh.",
"hhhhhhhhhhh",
"dhhhLLLLLs.",
"dhhsLLLLeL.",
"dhSSsLLLeLL",
"dhhSSbLLLL.",
".dRrrrrrrr.",
"..RrrrrrR..",
"...RrrrR...",
]
HEAD['idle']=base
HEAD['blink']=base[:5]+["dhhsLLLLLL."]+base[6:]
HEAD['joy']=base[:8]+[".dRrrrmmrr.","..RrrmmrR..","...RrrrR..."]
TORSO=[
"...SsS....",
".DtttttT..",
"DDttaaaTT.",
"DDtaAAaaT.",
"DDtaAAAaT.",
"BBBBBBBBB.",
"DDqaAAAa..",
".DqaAAaa..",
".Dqaaaaq..",
]
def new(): return [[None]*W for _ in range(H)]
def put(g,x,y,col):
    if 0<=x<W and 0<=y<H and col: g[y][x]=col
def blit(g,rows,x0,y0):
    for y,r in enumerate(rows):
        for x,ch in enumerate(r):
            if ch!='.': put(g,x0+x,y0+y,rgb(ch))
def line(x0,y0,x1,y1):
    pts=[];n=max(abs(x1-x0),abs(y1-y0),1)
    for i in range(n+1):
        pts.append((round(x0+(x1-x0)*i/n),round(y0+(y1-y0)*i/n)))
    return pts
def leg(g,hx,hy,dx,lift,back):
    fy=29-lift; fx=hx+dx
    hi,mid=('p','p') if back else ('P','p')
    for (x,y) in line(hx,hy,fx,fy-1):
        put(g,x,y,rgb(mid)); put(g,x+1,y,rgb(hi)); put(g,x+2,y,rgb(mid if back else 'P'))
    bc,bs=('O','O') if back else ('o','O')
    for x in range(fx,fx+4): put(g,x,fy-1,rgb(bc)); put(g,x,fy,rgb(bs))
    put(g,fx+3,fy-1,rgb(bs) if back else rgb('o'))
def arm(g,sx,sy,hx,hy,back,hammer=False):
    c1,c2=('X','D') if back else ('t','T')
    for (x,y) in line(sx,sy,hx,hy-1):
        put(g,x,y,rgb(c1)); put(g,x+1,y,rgb(c2))
    sk='S' if back else 's'
    put(g,hx,hy,rgb(sk)); put(g,hx+1,hy,rgb('L' if not back else sk)); put(g,hx,hy+1,rgb(sk)); put(g,hx+1,hy+1,rgb(sk))
    if hammer:
        # handle up from hand, head on top
        for y in range(hy-5,hy): put(g,hx+1,y,rgb('o'))
        for x in range(hx-1,hx+4): put(g,x,hy-6,rgb('n')); put(g,x,hy-7,rgb('n'))
        put(g,hx-1,hy-7,rgb('G')); put(g,hx+3,hy-6,rgb('G'))
def hammer_belt(g,x,y):
    for yy in range(y,y+5): put(g,x,yy,rgb('o'))
    put(g,x-1,y+4,rgb('n')); put(g,x,y+4,rgb('n')); put(g,x+1,y+4,rgb('n'))
def outline(g):
    out=[r[:] for r in g]
    for y in range(H):
        for x in range(W):
            if g[y][x] is None:
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    xx,yy=x+dx,y+dy
                    if 0<=xx<W and 0<=yy<H and g[yy][xx] is not None:
                        out[y][x]=INK;break
    return out
def shadow(g,w=11):
    cx=16
    for x in range(cx-w//2,cx+w//2+1):
        for y in (30,31):
            if y==31 and abs(x-cx)>w//2-2: continue
            if g[y][x] is None: g[y][x]=(43,30,63,90)
def frame(bob=0,legs=((0,0),(0,0)),arms=((-1,6),(1,6)),head='idle',hammer=False,lift=0,crouch=0,armup=False):
    g=new()
    ty=15+bob+crouch-lift; hipY=23+bob+crouch-lift
    # back arm
    bsx,bsy=13,ty+2
    if armup: arm(g,bsx-1,bsy,bsx-4,bsy-6,True)
    else: arm(g,bsx,bsy,bsx+arms[0][0],bsy+arms[0][1],True)
    # back leg
    leg(g,13,hipY,legs[0][0],legs[0][1]+lift,True)
    blit(g,TORSO,11,ty)
    if not hammer: hammer_belt(g,12,ty+5)
    leg(g,16,hipY,legs[1][0],legs[1][1]+lift,False)
    # re-draw apron bottom over front leg top
    for y,r in enumerate(TORSO[6:],start=6):
        for x,ch in enumerate(r):
            if ch in 'aAq': put(g,11+x,ty+y,rgb(ch))
    blit(g,HEAD[head],11,ty-10)
    fsx,fsy=17,ty+2
    if armup: arm(g,fsx+2,fsy,fsx+5,fsy-6,False,hammer)
    else: arm(g,fsx,fsy,fsx+arms[1][0],fsy+arms[1][1],False,hammer)
    g=outline(g); shadow(g,11 if lift==0 else max(5,11-lift*2))
    return g
frames={'idle':[],'walk':[],'cheer':[]}
for i,b in enumerate([0,0,0,-1,-1,-1,0,0]):
    frames['idle'].append(frame(bob=0,crouch=0 if b==0 else 0,head='blink' if i==6 else 'idle',
        arms=((-1,6),(1,6+(0 if b==0 else -1)))) if False else None)
# idle: breathing = torso/head up 1px on frames 3-5, arms stay
frames['idle']=[frame(bob=b,head='blink' if i==6 else 'idle') for i,b in enumerate([0,0,0,-1,-1,-1,0,0])]
for i in range(6):
    p=i/6*2*math.pi
    ax=round(3*math.cos(p)); bx=-ax
    al=1 if math.sin(p)>0.3 else 0; bl=1 if math.sin(p)<-0.3 else 0
    bob=-1 if abs(math.cos(p))<0.6 else 0
    frames['walk'].append(frame(bob=bob,legs=((bx,bl),(ax,al)),arms=((ax,6),(bx,6))))
cheer=[dict(crouch=1),dict(crouch=1,head='joy'),dict(lift=3,armup=True,hammer=True,head='joy',legs=((-1,0),(1,0))),
       dict(lift=4,armup=True,hammer=True,head='joy',legs=((-1,1),(1,1))),dict(lift=2,armup=True,hammer=True,head='joy'),dict(crouch=1,head='joy')]
frames['cheer']=[frame(**c) for c in cheer]
def img(g):
    im=Image.new('RGBA',(W,H),(0,0,0,0))
    for y in range(H):
        for x in range(W):
            if g[y][x]: im.putpixel((x,y),g[y][x])
    return im
order=['idle','walk','cheer']; cols=8
sheet=Image.new('RGBA',(W*cols,H*len(order)),(0,0,0,0))
meta={}
for r,k in enumerate(order):
    meta[k]={'row':r,'frames':len(frames[k])}
    for c,g in enumerate(frames[k]): sheet.paste(img(g),(c*W,r*H))
import json,sys
out=sys.argv[1]
sheet.save(out+'/bram-sheet.png')
json.dump({'frame':[W,H],'fps':8,'anims':meta},open(out+'/bram-sheet.json','w'),indent=1)
# preview: big sheet on dusk bg
bg=(61,44,92,255)
big=Image.new('RGBA',sheet.size,bg); big.alpha_composite(sheet)
big.resize((sheet.width*8,sheet.height*8),Image.NEAREST).save(out+'/bram-sheet-x8.png')
print(meta)

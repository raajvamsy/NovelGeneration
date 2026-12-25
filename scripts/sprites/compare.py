from PIL import Image, ImageDraw, ImageFont
import json
BG=(61,44,92,255); PW,PH=240,300
F=ImageFont.load_default(16); F2=ImageFont.load_default(12)
code=Image.open('out/bram-sheet.png'); cm=json.load(open('out/bram-sheet.json'))['anims']
def code_f(k,i):
    a=cm[k]; i%=a['frames']; c=code.crop((i*32,a['row']*32,i*32+32,a['row']*32+32))
    return c.resize((32*7,32*7),Image.NEAREST)
flowrow={'idle':0,'walk':1,'cheer':2}
def flow_f(k,i):
    c=Image.open(f'flow/cell_{flowrow[k]*4+i%4}.png'); return c.resize((240,240),Image.LANCZOS)
def vec_f(k,i):
    n={'idle':8,'walk':8,'cheer':6}[k]; c=Image.open(f'vecframes/{k}_{i%n}.png').convert('RGBA'); return c.resize((int(176*.8),int(280*.8)),Image.LANCZOS)
cols=[('1. Pixel art in code',code_f),('2. Flow pixel sheet',flow_f),('3. Flow image, vector cut-out',vec_f)]
plan=[('idle',8),('idle',8),('walk',8),('walk',8),('cheer',6),('cheer',6)]
frames=[]
t=0
for k,n in plan:
    for i in range(n):
        im=Image.new('RGBA',(PW*3,PH+28),BG); d=ImageDraw.Draw(im)
        for c,(label,fn) in enumerate(cols):
            f=fn(k,i)
            x=c*PW+(PW-f.width)//2; y=PH-f.height-4
            d.ellipse((c*PW+80,PH-14,c*PW+160,PH-2),fill=(43,30,63,255))
            im.alpha_composite(f,(x,y))
            d.text((c*PW+PW//2,PH+14),label,fill=(247,235,221,255),font=F2,anchor='mm')
        d.text((8,6),k,fill=(255,179,138,255),font=F)
        frames.append(im.convert('RGB').convert('P',palette=Image.ADAPTIVE,colors=255))
frames[0].save('out/bram-three-ways.gif',save_all=True,append_images=frames[1:],duration=125,loop=0)
# still comparison: one frame each anim
st=Image.new('RGBA',(PW*3,(PH)*3+28),BG); d=ImageDraw.Draw(st)
for r,(k,i) in enumerate([('idle',0),('walk',1),('cheer',2)]):
    for c,(label,fn) in enumerate(cols):
        f=fn(k,i); st.alpha_composite(f,(c*PW+(PW-f.width)//2,r*PH+PH-f.height-4))
for c,(label,_) in enumerate(cols): d.text((c*PW+PW//2,PH*3+14),label,fill=(247,235,221,255),font=F2,anchor='mm')
st.save('out/bram-three-ways.png'); print(len(frames))

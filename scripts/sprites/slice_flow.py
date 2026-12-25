import numpy as np, json, sys
from PIL import Image
from scipy import ndimage
D='/home/claude/sprites/flow/'
frames=[]
for r in range(3):
    im=np.array(Image.open(D+f'row{r}.png').convert('RGB')).astype(int)
    H,W,_=im.shape; cw=W//4
    for c in range(4):
        a=im[:,c*cw:(c+1)*cw]
        R,G,B=a[...,0],a[...,1],a[...,2]
        bg=(R>150)&(B>150)&(G<130)&(np.abs(R-B)<90)
        fg=~bg
        lab,n=ndimage.label(fg)
        sizes=ndimage.sum(fg,lab,range(1,n+1))
        keep=np.isin(lab,1+np.where(sizes>=0.02*sizes.max())[0])
        # remove anything touching right/bottom edges far from body (watermark) - drop comps not overlapping main bbox column
        main=1+int(np.argmax(sizes))
        ys,xs=np.where(lab==main)
        x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
        keep&=False|keep
        lab2,n2=ndimage.label(keep)
        for k in range(1,n2+1):
            yy,xx=np.where(lab2==k)
            if xx.min()>x1+8 or xx.max()<x0-8: keep[lab2==k]=False
        # despill magenta at edges
        rgba=np.zeros((H,cw,4),np.uint8); rgba[...,:3]=a; rgba[...,3]=keep*255
        edge=keep & ~ndimage.binary_erosion(keep)
        spill=edge & (R>G+40) & (B>G+40)
        rgba[spill,3]=0
        ys,xs=np.where(rgba[...,3]>0)
        frames.append(dict(img=Image.fromarray(rgba),bbox=(xs.min(),ys.min(),xs.max(),ys.max())))
# align: feet on a baseline, head center x per row smoothed: use head (top 35%) center
CELL=300
out=[]
for f in frames:
    x0,y0,x1,y1=f['bbox']; im=f['img']
    a=np.array(im)[...,3]>0
    ht=y1-y0; band=a[y0:y0+int(ht*0.35)]
    hx=np.where(band.any(0))[0]; cx=(hx.min()+hx.max())/2
    cell=Image.new('RGBA',(CELL,CELL),(0,0,0,0))
    cell.alpha_composite(im,(int(CELL/2-cx),int(CELL-12-y1)))
    out.append(cell); cell.save(D+f"cell_{len(out)-1}.png")
S=128
sheet=Image.new('RGBA',(S*8,S*3),(0,0,0,0))
for i,c in enumerate(out):
    r,cc=divmod(i,4)
    sheet.alpha_composite(c.resize((S,S),Image.LANCZOS),(cc*S,r*S))
sheet.save(sys.argv[1])
print('ok',[f['bbox'] for f in frames][:4])

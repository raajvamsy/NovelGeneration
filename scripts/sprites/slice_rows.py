import numpy as np, sys, os
from PIL import Image
from scipy import ndimage
def slice_rows(rows, outdir, cols=4, CELL=300, scale=1.0):
    os.makedirs(outdir,exist_ok=True); frames=[]
    for p in rows:
        im=np.array(Image.open(p).convert('RGB')).astype(int); H,W,_=im.shape; cw=W//cols
        for c in range(cols):
            a=im[:,c*cw:(c+1)*cw]; R,G,B=a[...,0],a[...,1],a[...,2]
            bg=(R>150)&(B>150)&(G<130)&(np.abs(R-B)<90); fg=~bg
            lab,n=ndimage.label(fg); sizes=ndimage.sum(fg,lab,range(1,n+1)); main=1+int(np.argmax(sizes))
            ys,xs=np.where(lab==main); x0,x1=xs.min(),xs.max()
            keep=np.isin(lab,1+np.where(sizes>=0.02*sizes.max())[0])
            lab2,n2=ndimage.label(keep)
            for k in range(1,n2+1):
                yy,xx=np.where(lab2==k)
                if xx.min()>x1+8 or xx.max()<x0-8 or len(yy)<0.05*sizes.max(): keep[lab2==k]=False
            rgba=np.zeros((H,cw,4),np.uint8); rgba[...,:3]=a; rgba[...,3]=keep*255
            edge=keep&~ndimage.binary_erosion(keep); rgba[edge&(R>G+40)&(B>G+40),3]=0
            frames.append(Image.fromarray(rgba))
    out=[]
    for i,im in enumerate(frames):
        al=np.array(im)[...,3]>0; ys,xs=np.where(al); y0,y1=ys.min(),ys.max()
        band=al[y0:y0+int((y1-y0)*0.35)]; hx=np.where(band.any(0))[0]; cx=(hx.min()+hx.max())/2
        if scale!=1.0:
            im=im.resize((int(im.width*scale),int(im.height*scale)),Image.LANCZOS); cx*=scale; y1=int(y1*scale)
        cell=Image.new('RGBA',(CELL,CELL),(0,0,0,0)); cell.alpha_composite(im,(int(CELL/2-cx),int(CELL-12-y1)))
        cell.save(f'{outdir}/cell_{i}.png'); out.append(f'{outdir}/cell_{i}.png')
    return out
if __name__=='__main__':
    outdir=sys.argv[1]; scale=float(sys.argv[2]); rows=sys.argv[3:]
    print(' '.join(slice_rows(rows,outdir,scale=scale)))

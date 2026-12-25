import sys, os, numpy as np, shutil, subprocess
from PIL import Image
sys.path.insert(0,'.')
from slice_rows import slice_rows
TARGET={'bram':235,'mira':205,'juno':225,'pip':178,'you':228}
name=sys.argv[1]; V='vill/'; T=TARGET[name]
def height(p):
    a=np.array(Image.open(p))[...,3]>0; ys=np.where(a.any(1))[0]; return ys.max()-ys.min()
def defringe(p):
    a=np.array(Image.open(p).convert('RGBA')).astype(int); R,G,B=a[...,0],a[...,1],a[...,2]
    m=(R>190)&(B>G+45)&(B>130)&(a[...,3]>0); a[m,3]=0; Image.fromarray(a.astype(np.uint8)).save(p)
def run(rows,out):
    tmp=slice_rows(rows,out+'_raw',CELL=460)
    for p in tmp: defringe(p)
    h=np.median([height(p) for p in tmp[:4]])
    s=T/h
    fs=slice_rows(rows,out,scale=s)
    for p in fs: defringe(p)
    return fs
a=run([V+f'{name}_a0.png',V+f'{name}_a1.png'],V+f'{name}_a')
w=run([V+f'{name}_w0.png',V+f'{name}_w1.png'],V+f'{name}_w')
# Flow's sparkle mark sits in the last cell: replace it with a matching clean frame
shutil.copy(w[3],w[7]); shutil.copy(a[4],a[7])
r=subprocess.run(['python3','legcheck.py']+w,capture_output=True,text=True); print(r.stdout.strip().splitlines()[-1])
S=128; sheet=Image.new('RGBA',(S*8,S*3),(0,0,0,0))
for r_,fs in enumerate([a[:4],w,a[4:]]):
    for c,f in enumerate(fs): sheet.alpha_composite(Image.open(f).resize((S,S),Image.LANCZOS),(c*S,r_*S))
sheet.save(f'out/{name}-sheet.png'); print(name,'ok')

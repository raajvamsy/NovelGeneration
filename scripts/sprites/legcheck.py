# Fails when legs barely move between walk frames.
# Looks at the bottom 28% of the character in each frame, compares leg masks frame to frame,
# and measures how far apart the two feet are (stride).
import sys, numpy as np
from PIL import Image
def leg_mask(p):
    a=np.array(Image.open(p).convert('RGBA'))[...,3]>128
    ys,xs=np.where(a); y0,y1=ys.min(),ys.max()
    top=y1-int((y1-y0)*0.28)
    m=a[top:y1+1]; return m
def stride(m):
    row=m[-max(3,len(m)//6):].any(0); xs=np.where(row)[0]
    return xs.max()-xs.min() if len(xs) else 0
files=sys.argv[1:]
ms=[leg_mask(f) for f in files]
h=min(m.shape[0] for m in ms); ms=[m[-h:] for m in ms]
diffs=[]
for i in range(len(ms)):
    a,b=ms[i],ms[(i+1)%len(ms)]
    inter=(a&b).sum(); uni=(a|b).sum(); diffs.append(1-inter/uni)
strides=[stride(m) for m in ms]
print('leg change per frame:',[round(d,2) for d in diffs])
print('foot spread px:',strides)
mn,mx=min(strides),max(strides)
passing=mn<=0.6*mx                      # a passing pose: feet close together
# a full cycle has two passing poses (one per leg): count dips in spread
dips=sum(1 for i in range(len(strides)) if strides[i]<=strides[i-1] and strides[i]<=strides[(i+1)%len(strides)] and strides[i]<=mn+0.25*(mx-mn))
moving=min(diffs)>=0.15
print('passing pose:',passing,'| dips:',dips,'| every frame changes:',moving)
ok=passing and dips>=2 and moving
print('PASS' if ok else 'FAIL: legs barely move')
sys.exit(0 if ok else 1)

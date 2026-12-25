import numpy as np, vtracer, re, os
from PIL import Image
D='flow/'; O='tracepoly/'; os.makedirs(O,exist_ok=True)
cells=[np.array(Image.open(D+f'cell_{i}.png').convert('RGBA')) for i in range(12)]
px=np.concatenate([c[c[...,3]>128][:,:3] for c in cells]).astype(float)
rng=np.random.default_rng(0); sample=px[rng.choice(len(px),min(40000,len(px)),replace=False)]
K=24
cent=sample[rng.choice(len(sample),K,replace=False)]
for _ in range(25):
    d=((sample[:,None,:]-cent[None])**2).sum(-1); l=d.argmin(1)
    cent=np.array([sample[l==k].mean(0) if (l==k).any() else cent[k] for k in range(K)])
cent=cent.round().astype(int)
hexes=['#%02x%02x%02x'%tuple(c) for c in cent]
print('palette',hexes)
sizes=[]
for i,c in enumerate(cells):
    rgb=c[...,:3].astype(float); a=c[...,3]>128
    d=((rgb[...,None,:]-cent[None,None])**2).sum(-1); q=cent[d.argmin(-1)]
    out=np.zeros_like(c); out[...,:3]=q; out[...,3]=a*255
    Image.fromarray(out.astype(np.uint8)).save(O+f'q_{i}.png')
    cfg=vtracer.Config(); cfg.color_precision=8; cfg.layer_difference=1; cfg.filter_speckle=2; cfg.path_precision=1; cfg.mode='polygon'; cfg.corner_threshold=80; cfg.hierarchical='stacked'
    cfg.convert_file(O+f'q_{i}.png',O+f'f_{i}.svg')
    sizes.append(os.path.getsize(O+f'f_{i}.svg'))
print(sizes, sum(sizes))

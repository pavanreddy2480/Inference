# usage: python3 scripts/sheet.py <lesson>__<chapter>  -> /tmp/shots/sheet-<lesson>__<chapter>.png (all figures, 2 columns)
import sys, glob
from PIL import Image
pre=sys.argv[1]
fs=sorted([f for f in glob.glob(f'/tmp/shots/{pre}-fig*.png') if f.split('-fig')[1][:-4].isdigit()], key=lambda f:int(f.split('-fig')[1][:-4]))
ims=[Image.open(f) for f in fs]
cols=[[],[]]; hs=[0,0]
for im in ims:
    k=0 if hs[0]<=hs[1] else 1
    cols[k].append(im); hs[k]+=im.height+10
W=max(i.width for i in ims)
o=Image.new('RGB',(2*W+10,max(hs)),'white')
for k in range(2):
    y=0
    for im in cols[k]: o.paste(im,(k*(W+10),y)); y+=im.height+10
o.save(f'/tmp/shots/sheet-{pre}.png'); print(o.size, len(ims))

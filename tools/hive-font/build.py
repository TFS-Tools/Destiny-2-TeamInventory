import sys, glob, os
import numpy as np, potrace
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
HERE=os.path.dirname(os.path.abspath(__file__))
D=sys.argv[1] if len(sys.argv)>1 else HERE
OUT=sys.argv[2] if len(sys.argv)>2 else os.path.join(HERE,'..','..','Dev','fonts','hive_runes.ttf')
SCALE={4:6.0}  # font units per source pixel (one scale per slide keeps relative sizes)
UPM=1000; MID=330; SB=60

def contours_for(bm, scale, dx, dy):
    """trace -> list of contours, each a list of ('L',pt) / ('C',c1,c2,pt), starting point first"""
    path=potrace.Bitmap(~bm).trace(turdsize=4, alphamax=0.9, opticurve=True, opttolerance=0.2)
    T=lambda p:(round(p.x*scale+dx), round(-p.y*scale+dy))  # flip y (image y goes down)
    res=[]
    for curve in path:
        segs=[('M',T(curve.start_point))]
        for s in curve.segments:
            if s.is_corner: segs+= [('L',T(s.c)),('L',T(s.end_point))]
            else: segs.append(('C',T(s.c1),T(s.c2),T(s.end_point)))
        res.append(segs)
    return res

def poly(segs):
    pts=[segs[0][1]]
    for s in segs[1:]: pts.append(s[-1])
    return pts
def area(pts): return sum(x0*y1-x1*y0 for (x0,y0),(x1,y1) in zip(pts,pts[1:]+pts[:1]))/2
def inside(pt,pts):
    x,y=pt; c=False
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]+pts[:1]):
        if (y0>y)!=(y1>y) and x < (x1-x0)*(y-y0)/(y1-y0)+x0: c=not c
    return c
def reverse(segs):
    pts=[segs[0][1]]; out=[]
    # rebuild as a list of (start,seg) to reverse
    cur=segs[0][1]; items=[]
    for s in segs[1:]:
        items.append((cur,s)); cur=s[-1]
    new=[('M',cur)]
    for start,s in reversed(items):
        if s[0]=='L': new.append(('L',start))
        else: new.append(('C',s[2],s[1],start))
    return new

names={}; glyphs={}; metrics={}
order=['.notdef','space']
cmap={32:'space'}
files=sorted(glob.glob(f'{D}/work/*.npy'))
import json; boxes=json.load(open(f'{D}/work/boxes.json'))
for f in files:
    key=os.path.basename(f)[1:-4]; bm=np.load(f)
    ys,xs=np.nonzero(bm); bm=bm[ys.min():ys.max()+1, xs.min():xs.max()+1]
    sc=SCALE[boxes[key]['slide']]; h,w=bm.shape
    pad=np.zeros((h+4,w+4),bool); pad[2:-2,2:-2]=bm
    dx=SB-2*sc; dy=MID+(h/2+2)*sc
    cs=contours_for(pad, sc, dx, dy)
    polys=[poly(c) for c in cs]
    pen=TTGlyphPen(None); qp=Cu2QuPen(pen, max_err=2, reverse_direction=False)
    for i,c in enumerate(cs):
        depth=sum(1 for j,p in enumerate(polys) if j!=i and inside(polys[i][0],p))
        a=area(polys[i])
        want_cw = depth%2==0   # TrueType: outer contours clockwise, holes counter-clockwise
        if (a<0)!=want_cw: c=reverse(c)
        qp.moveTo(c[0][1])
        for s in c[1:]:
            if s[0]=='L': qp.lineTo(s[1])
            else: qp.curveTo(s[1],s[2],s[3])
        qp.closePath()
    gname=('hive_'+key) if key.isalpha() else 'hive_'+{'1':'one','2':'two','3':'three','4':'four','5':'five'}[key]
    glyphs[gname]=pen.glyph(); metrics[gname]=(int(round(w*sc+2*SB)), SB)
    cmap[ord(key)]=gname; order.append(gname)

empty=TTGlyphPen(None).glyph()
glyphs['.notdef']=empty; glyphs['space']=empty; metrics['.notdef']=(500,0); metrics['space']=(400,0)
fb=FontBuilder(UPM, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics); fb.setupHorizontalHeader(ascent=850, descent=-250)
fb.setupNameTable({'familyName':'Hive Runes','styleName':'Regular','uniqueFontIdentifier':'HiveRunes-Regular-1.0',
  'fullName':'Hive Runes Regular','psName':'HiveRunes-Regular','version':'Version 1.0',
  'description':'Hive runes of Destiny, traced from the community "Hive Language Project" by Certainpersonio (slides 4 and 6). Fan work, not affiliated with Bungie.'})
fb.setupOS2(sTypoAscender=850, sTypoDescender=-250, usWinAscent=900, usWinDescent=300)
fb.setupPost(); fb.save(OUT)
print('glyphs', len(order)-2, 'keys', ''.join(chr(c) for c in sorted(cmap) if c!=32))

import sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from gear import gear
OUT=sys.argv[1]
f=TTFont(sys.argv[2])
gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
def text_path(s,x,y,size,track=-0.03):
    sc=size/upm; parts=[]
    for ch in s:
        g=cmap[ord(ch)]
        pen=SVGPathPen(gs); tp=TransformPen(pen,(sc,0,0,-sc,x,y)); gs[g].draw(tp)
        parts.append(pen.getCommands()); x+=gs[g].width*sc+track*size
    return ' '.join(p for p in parts if p), x
G=gear(60,68,34,27,10)
def mark(id):
    return (f'<defs><linearGradient id="{id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f63f0"/><stop offset="1" stop-color="#7a4bea"/></linearGradient></defs>'
     f'<rect width="120" height="120" rx="28" fill="url(#{id})"/>'
     f'<g transform="translate(0,6)"><path d="{G}" fill="#fff"/><circle cx="60" cy="68" r="15" fill="url(#{id})"/></g>'
     f'<path d="M60 18 L98 33 L60 48 L22 33 Z" fill="#fff" stroke="url(#{id})" stroke-width="4" stroke-linejoin="round"/>'
     f'<path d="M90 36 L90 50" stroke="#fff" stroke-width="4" stroke-linecap="round"/>')
X='xmlns="http://www.w3.org/2000/svg"'
open(f'{OUT}/logo-mark.svg','w').write(f'<svg {X} width="512" height="512" viewBox="0 0 120 120" role="img" aria-label="Course Factory">{mark("cfg")}</svg>\n')
for name,fg,acc in [('light','#17171b','#2f63f0'),('dark','#f3f3f5','#6b97ff')]:
    p1,x=text_path('Course',168,97,68)
    p2,x2=text_path('Factory',x+0.26*68,97,68)
    w=int(x2+40)
    open(f'{OUT}/logo-{name}.svg','w').write(
     f'<svg {X} width="{w}" height="150" viewBox="0 0 {w} 150" role="img" aria-label="Course Factory">'
     f'<g transform="translate(40 25) scale(.8333)">{mark("cfg")}</g>'
     f'<path d="{p1}" fill="{fg}"/><path d="{p2}" fill="{acc}"/></svg>\n')
print('ok',w)

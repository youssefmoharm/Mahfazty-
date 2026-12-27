# outline wordmarks with HarfBuzz shaping
import uharfbuzz as hb, json
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
def outline(file,text,axes=None,track=0):
    t=TTFont('fonts/'+file)
    if axes: t=instantiateVariableFont(t,axes); t.save('/tmp/w/_i.ttf'); path='/tmp/w/_i.ttf'
    else: path='fonts/'+file
    font=hb.Font(hb.Face(hb.Blob.from_file_path(path))); b=hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(font,b)
    gs=t.getGlyphSet(); order=t.getGlyphOrder(); u=t['head'].unitsPerEm; k=100/u
    pen=SVGPathPen(gs,lambda v:f'{v:.1f}'.rstrip('0').rstrip('.')); bp=BoundsPen(gs); x=0
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        for q in (pen,bp): gs[order[i.codepoint]].draw(TransformPen(q,(k,0,0,-k,(x+p.x_offset)*k,-p.y_offset*k)))
        x+=p.x_advance+track*u
    return dict(d=pen.getCommands(),b=[round(v,1) for v in bp.bounds])
W={}
ar='محفظتي'
for n,(fl,ax) in dict(plex=('plexar-b.ttf',None),alex=('alexandria.ttf',{'wght':700}),noto=('notoar.ttf',{'wght':700,'wdth':100}),taj=('tajawal.ttf',None),kufi=('kufi.ttf',{'wght':700}),readex=('readex.ttf',{'wght':600,'HEXP':0})).items(): W[n]=outline(fl,ar,ax)
for n,(fl,ax) in dict(inter=('inter.ttf',{'wght':600,'opsz':32}),alex=('alexandria.ttf',{'wght':600}),manrope=('manrope.ttf',{'wght':700}),dm=('dm.ttf',{'wght':600,'opsz':14}),pjs=('pjs.ttf',{'wght':700}),plex=('plexar-sb.ttf',None)).items(): W['en_'+n]=outline(fl,'MAHFAZTY',ax,.08)
json.dump(W,open('wm.json','w'))
o='<body style="margin:0;padding:16px;background:#fff;display:grid;grid-template-columns:1fr 1fr;gap:10px 30px;font:12px sans-serif">'
for n,w in W.items():
    x0,y0,x1,y1=w['b'];o+=f'<div>{n}<br><svg viewBox="{x0-2} {y0-2} {x1-x0+4} {y1-y0+4}" height="{90 if n[:3]!="en_" else 34}"><path d="{w["d"]}"/></svg></div>'
open('wm.html','w').write(o)

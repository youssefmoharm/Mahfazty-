import re,json
exec(open('wm.py').read().split('W={}')[0])
def split(w,lim=26):
    cs=re.findall(r'M[^M]*',w['d']);info=[]
    for c in cs:
        # approximate area/bbox from on/off points, tracking H and V commands
        pts=[];x=y=0
        for cmd,arg in re.findall(r'([MLHVQCZ])([^MLHVQCZ]*)',c):
            n=[float(v) for v in re.findall(r'-?\d*\.?\d+',arg)]
            if cmd=='H':
                for v in n:x=v;pts.append((x,y))
            elif cmd=='V':
                for v in n:y=v;pts.append((x,y))
            else:
                for i in range(0,len(n)-1,2):x,y=n[i],n[i+1];pts.append((x,y))
        a=sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(pts,pts[1:]+pts[:1]))/2
        info.append((c,a,max(p[0] for p in pts)-min(p[0] for p in pts),max(p[1] for p in pts)-min(p[1] for p in pts),min(p[1] for p in pts),max(p[1] for p in pts)))
    big=max(info,key=lambda i:abs(i[1]))[1]
    dots=[i[0] for i in info if i[1]*big>0 and i[2]<lim and i[3]<lim and (i[5]<-34 or i[4]>8)]
    return ''.join(c for c,*_ in info if c not in dots),''.join(dots),len(dots)
def word(f,t,ax=None,lim=26,track=0):
    w=outline(f,t,ax,track);b,d,n=split(w,lim) if lim else (w['d'],'',0);print(f,t,'dots',n);return dict(b=w['b'],body=b,dots=d)
G=dict(ruqaa=word('aref.ttf','محفظتي',None,34),ruqaaM=word('arefb.ttf','م',None,0),reemM=word('reem.ttf','م',{'wght':500},0),reem=word('reem.ttf','محفظتي',{'wght':500}),mess=word('elmessiri.ttf','محفظتي',{'wght':500}),alex=word('alexandria.ttf','محفظتي',{'wght':400}),
 marc=word('marcellus.ttf','MAHFAZTY',None,0,.14),jost=word('jost.ttf','MAHFAZTY',{'wght':400},0,.2),tenor=word('tenor.ttf','MAHFAZTY',None,0,.12))
json.dump(G,open('r2.json','w'))
RX,RY=66,47
def art(k,h,ink,gold,pad=0):
    g=G[k];x0,y0,x1,y1=g['b'];return f'<svg viewBox="{x0} {y0} {x1-x0} {y1-y0}" height="{h}" width="{h*(x1-x0)/(y1-y0):.1f}"><path d="{g["body"]}" fill="{ink}"/><path d="{g["dots"]}" fill="{gold}"/></svg>'
def glyph(k,H,cx,cy,c):
    g=G[k];x0,y0,x1,y1=g['b'];z=min(H/(y1-y0),88/(x1-x0));return f'<g transform="translate({cx-(x0+x1)/2*z:.2f} {cy-(y0+y1)/2*z:.2f}) scale({z:.3f})"><path d="{g["body"]}" fill="{c}"/></g>'
def sym(k,s,ink,gold,bg):
    if k=='ruqaa': i=glyph('ruqaaM',88,48,48,gold)
    elif k=='line': i=f'<path d="M57 65.900 C44 66.500 31 64 23 71 C16 77 15 85 13.500 94 C8 80 9 67 18 59.500 C26 53 37 55 46 55 Z" fill="{gold}"/><path fill-rule="evenodd" d="M58 4 a31 31 0 1 0 .01 0 Z M63 11 a19.500 19.500 0 1 1 -.01 0 Z" fill="{ink}"/>'
    elif k=='reem': i=glyph('reemM',80,48,48,ink)+f'<path d="M{RX} {RY-11} l11 11 -11 11 -11 -11 Z" fill="{gold}"/>'
    else: i=f'<path d="M20 14 H76 a6 6 0 0 1 6 6 V40 H14 V20 a6 6 0 0 1 6 -6 Z" fill="{gold}" opacity=".55"/><path d="M15 25 H81 a6 6 0 0 1 6 6 V46 H9 V31 a6 6 0 0 1 6 -6 Z" fill="{gold}" stroke="{bg}" stroke-width="3"/><path d="M4 36 C24 50 72 50 92 36 V74 a11 11 0 0 1 -11 11 H15 A11 11 0 0 1 4 74 Z" fill="{ink}" stroke="{bg}" stroke-width="3"/>'
    return f'<svg viewBox="0 0 96 96" width="{s}" height="{s}">{i}</svg>'
K='#171717';O='#FAFAF8';C='#C6A66B';C2='#A98647'
def row(k,wa,la,nm):
    def lock(ink,gold,bg,h):
        a=art(wa,h,ink,gold);l=art(la,h*.17,ink,gold)
        w=f'<div style="display:grid;gap:{h*.2:.0f}px;justify-items:center">{a}{l}</div>'
        return f'<div style="display:flex;align-items:center;gap:{h*.4:.0f}px">{w}{sym(k,h*1.25,ink,gold,bg)}</div>'
    return f'<section id="{k}" style="display:grid;grid-template-columns:1.25fr 1fr;width:1160px;height:330px"><div style="background:{K};display:grid;place-items:center">{lock(O,C,K,104)}</div><div style="background:{O};display:grid;place-items:center;gap:0">{lock(K,C2,O,66)}<div style="display:flex;gap:22px;align-items:center"><span style="background:{K};border-radius:18px;padding:14px;display:flex">{sym(k,52,O,C,K)}</span><span style="background:{C};border-radius:18px;padding:14px;display:flex">{sym(k,52,K,O if k!="line" else K,C)}</span>{sym(k,32,K,C2,O)}{sym(k,16,K,C2,O)}</div></div></section>'
open('r2.html','w').write('<body style="margin:0;display:grid;gap:14px;background:#888">'+row('ruqaa','ruqaa','marc','1')+row('line','alex','jost','2')+row('reem','reem','tenor','3')+row('pocket','mess','jost','4'))

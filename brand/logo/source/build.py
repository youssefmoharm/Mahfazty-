"""Redraws the Mahfazty logo as SVG. Run from this folder: python3 build.py (needs skia-pathops)."""
import os,pathops
from mk import mark,flat,svg
from word import S,D,en_
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
import re
def outlined():
 u=pathops.Path()
 for s in S:
  p=pathops.Path();pen=p.getPen()
  t=re.findall(r'[MCHV]|-?[\d.]+',s);i=0;cur=(0,0);op=False
  while i<len(t):
   c=t[i];i+=1
   n={'M':2,'C':6,'H':1,'V':1}[c];v=list(map(float,t[i:i+n]));i+=n
   if c=='M':
    if op: pen.endPath()
    cur=tuple(v);pen.moveTo(cur);op=True
   elif c=='C': pen.curveTo(tuple(v[:2]),tuple(v[2:4]),tuple(v[4:]));cur=tuple(v[4:])
   else: cur=(v[0],cur[1]) if c=='H' else (cur[0],v[0]);pen.lineTo(cur)
  pen.endPath();p.stroke(18.6,pathops.LineCap.BUTT_CAP,pathops.LineJoin.ROUND_JOIN,4);p.convertConicsToQuads()
  u=pathops.op(u,p,pathops.PathOp.UNION)
 f=lambda *q:' '.join(f'{x:.2f} {y:.2f}' for x,y in q);o=''
 for v,q in u.segments:
  o+={'moveTo':'M','lineTo':'L','qCurveTo':'Q','curveTo':'C','closePath':'Z','endPath':'Z'}[v] if v!='qCurveTo' else ''
  if v=='qCurveTo':
   q=list(q)
   for k in range(len(q)-1):
    e=q[-1] if k==len(q)-2 else ((q[k][0]+q[k+1][0])/2,(q[k][1]+q[k+1][1])/2);o+='Q'+f(q[k],e)
  else:o+=f(*q)
 return o
AR=outlined()
ar=lambda c:f'<path d="{AR}" fill="{c}"/>'+''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>' for x,y,r in D)
N,W,B,G='#3A2430','#F6F4F1','#DAB3C3','#D4AF6B'
def w(n,b,box):open(os.path.join(OUT,n+'.svg'),'w').write(svg(b,box))
g=lambda t,b:f'<g transform="{t}">{b}</g>'
bar=lambda x,c:f'<rect x="{x}" y="10" width="3.500" height="198" fill="{c}"/>'
M='10.500 11 280.500 199'
for th,c in(('light',N),('dark',W)):
 m=mark(th)
 w(f'mark-{th}',m,M)
 w(f'wordmark-{th}',ar(c)+en_(c),'7 11 530 182')
 w(f'logo-full-{th}',m+bar(350,c)+g('translate(400 0)',ar(c)+g('translate(0 -3)',en_(c))),'10.500 10 926.500 200')
 w(f'logo-compact-ltr-{th}',m+bar(341,c)+g('translate(384 39)',ar(c)),'10.500 10 910.500 200')
 w(f'logo-compact-rtl-{th}',g('translate(-7 39)',ar(c))+bar(576,c)+g('translate(617 0)',m),'0 10 908 200')
w('mark-flat-light',flat(N,G,N),M);w('mark-flat-dark',flat(B,G,G),M)
w('mark-one-color-aubergine',flat(N,N,N),M);w('mark-one-color-white',flat(W,W,W),M)
w('mark-small-light',flat(N,G,N,True),M);w('mark-small-dark',flat(B,G,G,True),M)
for th,bg in(('light','#FFFFFF'),('dark',N)): w(f'app-icon-{th}',f'<rect width="512" height="512" rx="116" fill="{bg}"/>'+g('translate(80 129) scale(1.168)',mark(th)),'0 0 512 512')

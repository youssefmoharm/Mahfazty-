import json,logos,pal
W=json.load(open('wm.json'));PJ=json.load(open('pal.json'))
C={}
for p in PJ:
    t=PJ[p]['t'];C[p]={k:round(min(pal.cr(t[k],t['bg']),pal.cr(t[k],t['sf'])),1) for k in ('tx','t2','ok','wr','dn','in')};C[p]['btn']=round(pal.cr(t['pr'],t['on']),1)
L={k:v for k,v in logos.L.items()}
open('site/data.js','w').write('// Generated from the logo geometry, outlined wordmarks and validated colour tokens.\nconst MARKS='+json.dumps(L,indent=0)+';\nconst WM='+json.dumps(W,indent=0)+';\nconst PAL='+json.dumps(PJ)+';\nconst CONTRAST='+json.dumps(C)+';\n')
print(json.dumps(C))

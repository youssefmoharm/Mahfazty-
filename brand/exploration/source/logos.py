import math
def P(d,c='p',extra=''): return f'<path d="{d}" fill="{{{c}}}"{extra}/>'
def R(x,y,w,h,r=0,c='p'): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{{{c}}}"/>'
f=lambda pts:'M'+' L'.join(f'{x:.2f} {y:.2f}' for x,y in pts)+' Z'
L={}
# A: eight-point star (two squares) held in the space between four tiles
def tilesA(R0=33,g=3.6,o=4):
    r=R0*math.cos(math.pi/4)/math.cos(math.pi/8)
    c=48
    v=lambda ang,rad:(c+rad*math.cos(ang),c+rad*math.sin(ang))
    # quadrant bottom-right: star vertices from angle 0 to 90deg; star edge meets the gap line y=c+g
    a0,a1=v(0,R0),v(math.pi/8,r); t=(c+g-a0[1])/(a1[1]-a0[1]); s0=(a0[0]+t*(a1[0]-a0[0]),c+g)
    s1=(s0[1],s0[0])
    e=96-o
    q=[s0,v(math.pi/8,r),v(math.pi/4,R0),v(3*math.pi/8,r),s1,(c+g,e),(e,e),(e,c+g)]
    fx=lambda p:(96-p[0],p[1]); fy=lambda p:(p[0],96-p[1])
    return [[fy(p) for p in q],q,[fx(p) for p in q],[fx(fy(p)) for p in q]]
L['A']=''.join(P(f(t),'a' if i==0 else 'p') for i,t in enumerate(tilesA()))
# B: a frame with two full-radius corners, holding one whole disc
L['B']=P('M4 4 H48 A44 44 0 0 1 92 48 V92 H48 A44 44 0 0 1 4 48 Z M16 16 V48 A32 32 0 0 0 48 80 H80 V48 A32 32 0 0 0 48 16 Z','p',' fill-rule="evenodd"')+'<circle cx="48" cy="48" r="17" fill="{a}"/>'
# C: naos, battered walls under a cavetto cornice, sheltering a core
L['C']=P('M6 5 H90 V13 Q77 15 77.6 27 L85 92 H70.5 L64.2 39 H31.8 L25.5 92 H11 L18.4 27 Q19 15 6 13 Z')+P(f([(39.4,48),(56.6,48),(61.8,92),(34.2,92)]),'a')
# D: gnomon
L['D']=R(4,66,26,26,0,'a')+P('M4 38 H58 V92 H40 V56 H4 Z')+P('M4 4 H92 V92 H70 V26 H4 Z')
# E: square Kufic meem, 11-unit grid, u=8
u=8;X=lambda v:4+v*u
L['E']=P(f'M{X(3)} {X(0)} H{X(11)} V{X(8)} H{X(2)} V{X(11)} H{X(0)} V{X(6)} H{X(3)} Z M{X(5)} {X(2)} V{X(6)} H{X(9)} V{X(2)} Z','p',' fill-rule="evenodd"')+R(X(6),X(3),16,16,0,'a')
_x=P(f'M{X(3)} {X(4)} A32 32 0 0 1 {X(11)} {X(4)} V{X(8)} H{X(2)} V{X(11)} H{X(0)} V{X(6)} H{X(3)} Z M{X(5)} {X(6)} H{X(9)} V{X(4)} A16 16 0 0 0 {X(5)} {X(4)} Z','p',' fill-rule="evenodd"')
# F: four equal columns, one level read across them
def lev(x):
    t=(x-4)/88
    return 70-46*t-9*math.sin(2*math.pi*t)
def F():
    o='';w=18;g=16/3;h=4.6
    for i in range(4):
        x=4+i*(w+g);xs=[x+w*k/8 for k in range(9)]
        o+=P(f([(x,4),(x+w,4)]+[(q,lev(q)-h) for q in xs[::-1]]),'a' if i==3 else 'p')+P(f([(q,lev(q)+h) for q in xs]+[(x+w,92),(x,92)]))
    return o
L['F']=F()

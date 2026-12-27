import pal,itertools,subprocess,glob,json
from concurrent.futures import ThreadPoolExecutor
V=glob.glob('/tmp/claude-0/bundled-skills/2.1.358/*/dataviz/scripts/validate_palette.js')[0]
# non-gold hues per palette (light, dark), index 1 stays gold
H={'A':('BC8A22',['2A62A8','149478','8A55BD','D2653E'],'BF8F2C',['4A88D0','22A587','A578D6','DA6F4C']),
'B':('C07C08',['2563EB','0C96CF','7A4FD8','D64F80'],'C98A18',['4C82F5','1AA0DA','9478EE','DB6294']),
'C':('B9822A',['1C7D5A','2279B5','9C55A2','CB6038'],'BF8D30',['2F9E74','3A8FCC','B36DB9','D37350']),
'D':('B5842B',['2F6DAA','2E8F5E','8F5BAC','C45E40'],'BB8A35',['4A88C6','3AA36F','A877C4','CF7354'])}
def run(c,m,sf):
    r=subprocess.run(['node',V,','.join('#'+x for x in c),'--mode',m,'--surface','#'+sf],capture_output=True,text=True).stdout
    return [x.strip() for x in r.splitlines() if 'FAIL]' in x or 'WARN]' in x]
def job(a):
    p,q=a;gl,l,gd,d=H[p];mk=lambda g,h:[h[q[0]],g]+[h[i] for i in q[1:]]
    cl,cd=mk(gl,l),mk(gd,d)
    A=run(cl,'light',pal.T[p]['l'].split()[1]);B=run(cd,'dark',pal.T[p]['d'].split()[1])
    return sum('FAIL' in x for x in A+B)*10+len(A+B),p,cl,cd,A,B
with ThreadPoolExecutor(4) as ex: R=list(ex.map(job,[(p,q) for p in H for q in itertools.permutations(range(4))]))
best={p:min((r for r in R if r[1]==p),key=lambda r:r[0]) for p in H}
for p,b in best.items(): print(p,*b[2:],sep='\n  ')
o=json.load(open('pal.json'))
G={'l':'8C949C','d':'9AA3AB'}
for p,b in best.items(): o[p+'l']['c']=b[2]+[G['l']];o[p+'d']['c']=b[3]+[G['d']]
json.dump(o,open('pal.json','w'))

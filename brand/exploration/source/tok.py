import pal,srch_lib as S,itertools,json,os
L=dict(background='FAFAF8',surface='FFFFFF',elevated='FFFFFF',sunken='F1F0EC',border='E2E1DC',**{'border-strong':'85847E','text-primary':'171717','text-secondary':'5F5F5C','text-muted':'6E6D69','text-link':'171717','primary':'171717','primary-hover':'333332','primary-pressed':'404040','on-primary':'FAFAF8','selected':'F4EDDD','disabled':'E9E8E4','on-disabled':'8F8E89','focus':'171717','accent':'C6A66B','accent-text':'7E6230','success':'2B7048','success-soft':'E8F1EB','warning':'8A5D12','warning-soft':'F8EFDC','danger':'AD3B2E','danger-soft':'F9EAE7','information':'3A6391','information-soft':'E8EEF5','grid':'E9E8E4'})
D=dict(background='171717',surface='222221',elevated='2C2C2A',sunken='101010',border='3A3A38',**{'border-strong':'7F7F7A','text-primary':'FAFAF8','text-secondary':'B8B8B4','text-muted':'A7A7A7','text-link':'D8BC87','primary':'C6A66B','primary-hover':'D4B982','primary-pressed':'B39459','on-primary':'171717','selected':'39332A','disabled':'323230','on-disabled':'7C7C78','focus':'E3CB9C','accent':'C6A66B','accent-text':'D8BC87','success':'7CC598','success-soft':'23332A','warning':'E2B65E','warning-soft':'372F1E','danger':'EE8F80','danger-soft':'3B2825','information':'8DB8E2','information-soft':'243140','grid':'333331'})
bad=[];low={}
for n,t in (('light',L),('dark',D)):
    pairs=[(f,b,4.5) for f in ('text-primary','text-secondary','text-muted','text-link','accent-text') for b in ('background','surface','elevated','sunken')]
    pairs+=[('text-primary','selected',4.5)]+[(s,b,4.5) for s in ('success','warning','danger','information') for b in ('background','surface','elevated',s+'-soft')]
    pairs+=[('on-primary',b,4.5) for b in ('primary','primary-hover','primary-pressed')]+[(f,b,3) for f in ('focus','border-strong') for b in ('background','surface','elevated')]
    r=[(pal.cr(t[a],t[b]),a,b,m) for a,b,m in pairs]
    bad+=[(n,)+x for x in r if x[0]<x[3]];low[n]=(len(r),min(x for x in r if x[3]==4.5))
print('contrast failures',bad,low)
# charts: gold stays gold; try hue variants
best=[]
for st in itertools.product(['2F6DAA','2563A8'],['178A8F','0F8C7E','2E8F5E'],['8F5BAC','8A4FB0'],['C45E40','CC5A3A']):
    for q in itertools.permutations(range(4)):
        c=[st[q[0]],'B5842B']+[st[i] for i in q[1:]]
        best.append((c,q))
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(4) as ex: R=list(ex.map(lambda a:S.run(a[0],'light','FFFFFF'),best))
okL=[b for b,r in zip(best,R) if not r];print(len(okL),okL[:4])
DM={'2F6DAA':'4A88C6','2563A8':'4A88D0','178A8F':'2C9FA5','0F8C7E':'22A392','2E8F5E':'3AA36F','8F5BAC':'A877C4','8A4FB0':'A86FD0','C45E40':'CF7354','CC5A3A':'D87150','B5842B':'BB8A35'}
for c,q in okL:
    d=[DM[x] for x in c];r=S.run(d,'dark','222221')
    if not r: print('BOTH',c,d);break
else: raise SystemExit('none')
json.dump(dict(light=L,dark=D,cl=c+['8A8984'],cd=d+['9C9C97']),open('tokD.json','w'))

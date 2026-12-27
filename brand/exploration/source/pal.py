import json,itertools,subprocess,glob
K='bg sf tx t2 bd pr on ac ok wr dn in'.split()
T={
'A':dict(l='F4F6F8 FFFFFF 101D2C 526475 D9E0E6 1E3448 FFFFFF D9B979 1B7A64 8F5F12 B4472F 2F679C',d='101D2C 182A3C F4F6F8 A3B3C2 2A3F54 D9B979 101D2C 39B99B 4CC7A8 E3B062 F08E76 7DB4E6'),
'B':dict(l='F4F7FB FFFFFF 172554 51607D E2E8F0 2563EB FFFFFF 38BDF8 117A54 935B08 C0362C 1D5FD1',d='0D1533 172554 F3F7FF A9B8DA 2C3D77 38BDF8 0D1533 2563EB 4ADE9F F6BE4F FF9387 7CC4FF'),
'C':dict(l='F5F3EC FFFEFA 102B26 52665E DDD8C8 245B48 FFFFFF D8C9A7 1D6A86 8A5A14 A8442C 56549A',d='102B26 183A33 F5F3EC A9C0B4 2B5248 D8C9A7 102B26 70A98B 7CC7E0 E5BC6B F0957A B7B4EE'),
'D':dict(l='FAFAF8 FFFFFF 171717 5F5F5C E2E1DC 171717 FAFAF8 C6A66B 2B7048 8A5D12 AD3B2E 3A6391',d='171717 222221 FAFAF8 A7A7A7 3A3A38 C6A66B 171717 C6A66B 7CC598 E2B65E EE8F80 8DB8E2')}
# chart: real estate, gold, stocks, funds, cash, silver
C={
'A':dict(l='2F5F96 C08F2E 1F9C80 8A5BB5 D0704A 5E86B8',d='4F86C6 C99A3C 2FA98C A27BD0 D67C56 6E9BD0'),
'B':dict(l='2563EB D08A12 0E9FD6 7A4FD8 D9588A 1FA487',d='4C82F5 CF9020 1BA0D8 9478EE DB6294 25A98C'),
'C':dict(l='2F7A5E BF8A2A 2F7FA8 9A5C9E CB6A45 5C83C9',d='3F9C79 C2933A 4093BE B074B4 D37A55 6C93D6'),
'D':dict(l='3D6E9E B98A33 3F8F66 8C62A8 C2674C 5A8FC4',d='5488BC BF933F 4FA277 A37BC0 CE7860 6A9FD4')}
def lum(h):
    v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    v=[x/12.92 if x<=.03928 else ((x+.055)/1.055)**2.4 for x in v];return .2126*v[0]+.7152*v[1]+.0722*v[2]
def cr(a,b):
    a,b=sorted((lum(a),lum(b)),reverse=True);return (a+.05)/(b+.05)
if __name__=='__main__':
    V=glob.glob('/tmp/claude-0/bundled-skills/2.1.358/*/dataviz/scripts/validate_palette.js')[0]
    out={}
    for p in T:
        for m in 'ld':
            t=dict(zip(K,T[p][m].split()));c=C[p][m].split();out[p+m]=dict(t=t,c=c)
            low=[(k,b,round(cr(t[k],t[b]),2)) for k in ('tx','t2','ok','wr','dn','in') for b in ('bg','sf') if cr(t[k],t[b])<4.5]+([('btn',round(cr(t['pr'],t['on']),2))] if cr(t['pr'],t['on'])<4.5 else [])
            r=subprocess.run(['node',V,','.join('#'+x for x in c),'--mode','light' if m=='l' else 'dark','--surface','#'+t['sf']],capture_output=True,text=True).stdout
            print(p+m,'text fails',low,'\n'.join(x for x in r.splitlines() if 'FAIL' in x or 'WARN' in x))
    json.dump(out,open('pal.json','w'))

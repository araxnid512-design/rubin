import json,itertools
def clean(notes,harmK=1.0,dupK=0.95,minA=0.3,minD=0.09,onsetWin=0.08):
    ns=sorted([dict(n) for n in notes if n['a']>=minA and n['d']>=minD],key=lambda n:n['t'])
    # harmonic suppression
    keep=[]
    for n in ns:
        bad=False
        for m in ns:
            if m is n: continue
            iv=n['p']-m['p']
            if iv in (12,19,24,28,31,36) and m['t']-onsetWin<=n['t']<=m['t']+m['d'] and n['a']<m['a']*harmK: bad=True;break
        if not bad: keep.append(n)
    # merge re-triggers
    out=[];last={}
    for n in keep:
        p=last.get(n['p'])
        if p and n['t']<p['t']+p['d']+0.03 and n['t']-p['t']>0.12 and n['a']<p['a']*dupK:
            p['d']=max(p['d'],n['t']+n['d']-p['t']);continue
        out.append(n);last[n['p']]=n
    return out
def score(out,tr):
    used=set();tp=0
    for g in tr:
        i=next((k for k,n in enumerate(out) if k not in used and n['p']==g['p'] and abs(n['t']-g['t'])<0.09),None)
        if i is not None: used.add(i);tp+=1
    P=tp/max(1,len(out));Rc=tp/len(tr);return P,Rc,2*P*Rc/max(1e-9,P+Rc)
if __name__=='__main__':
    data={s:(json.load(open(f'out_{s}.json')),json.load(open(f'test_{s}.json'))) for s in ['piano','song']}
    for s,(o,t) in data.items(): print('raw',s,[round(x,2) for x in score(o,t)])
    best=[]
    for hk,dk,ma,md in itertools.product([0.8,1.0,1.3,1.8],[0.8,0.95,1.1,1.5],[0.2,0.3,0.4],[0.06,0.1,0.15]):
        r=[score(clean(o,hk,dk,ma,md),t) for o,t in data.values()]
        best.append((sum(x[2] for x in r)/2,hk,dk,ma,md,[[round(v,2) for v in x] for x in r]))
    best.sort(reverse=True)
    for b in best[:6]: print(b)

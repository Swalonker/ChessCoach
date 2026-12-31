import json,statistics as S
R=json.load(open('exp1.json')); n=len(R); print('n',n,'legal mean',S.mean(r['legal'] for r in R),'median',S.median(r['legal'] for r in R),'loud moves avail',S.mean(r['loudn'] for r in R))
def pc(x): return round(100*sum(x)/len(x),1)
fin=[r['hist'][str(max(map(int,r['hist'])))][0] for r in R]
print('loud best',pc([r['loud'] for r in R]))
rank=[[m for m,_ in r['shallow']].index(f)+1 for r,f in zip(R,fin)]
for k in (1,2,3,4,5,8,10): print('in first',k,pc([x<=k for x in rank]))
print('beyond 10 & loud?',sum(1 for x,r in zip(rank,R) if x>10 and not r['loud']),sum(x>10 for x in rank))
def seq(r,a=1): return [r['hist'][k][0] for k in sorted(r['hist'],key=int) if int(k)>=a]
ch=[len(set(seq(r)))>1 for r in R]; print('changed mind d1-18',pc(ch))
nchg=[sum(a!=b for a,b in zip(seq(r),seq(r)[1:])) for r in R]; print('mean changes',S.mean(nchg),'median',S.median(nchg))
def back(r):
    s=[seq(r)[0]]
    for x in seq(r)[1:]:
        if x!=s[-1]: s.append(x)
    return len(s)!=len(set(s))
print('went back to a dropped move',pc([back(r) for r in R]))
def finalback(r):
    s=[seq(r)[0]]
    for x in seq(r)[1:]:
        if x!=s[-1]: s.append(x)
    return s[-1] in s[:-1]
print('final choice had been dropped earlier',pc([finalback(r) for r in R]))
for a in (1,2,4,6,8,10,12): print('depth',a,'best = final',pc([r['hist'].get(str(a),['?'])[0]==f for r,f in zip(R,fin)]))
for t in (20,30,50): 
    c=[sum(r['top'][0][1]-s<=t for _,s in r['top']) for r in R]; print('good within',t,'mean',S.mean(c),'only one',pc([x==1 for x in c]),'3+',pc([x>=3 for x in c]),'5+',pc([x>=5 for x in c]))
c=[r['top'][0][1]-r['top'][1][1] for r in R]; print('gap >=100',pc([x>=100 for x in c]),'>=200',pc([x>=200 for x in c]))
pl=[r['played']==f for r,f in zip(R,fin)]; print('human played best',pc(pl)); 
print('human in top',pc([r['played'] in [m for m,_ in r['top'][:3]] for r in R]))

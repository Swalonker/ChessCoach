import random,json,sys,chess,chess.engine,pyarrow.parquet as p,collections
from concurrent.futures import ProcessPoolExecutor
from eng import *
def w(a):
    seed,n=a; random.seed(500+seed); T=p.read_table('n%d.parquet'%seed); m,r=T['m'],T['r']; e=eng(); o=[]
    while len(o)<n:
        i=random.randrange(len(m)); s=m[i].as_py().split()
        if len(s)<50 or r[i].as_py() not in('1-0','0-1','1/2-1/2'): continue
        b=chess.Board()
        try:
            for x in s[:48]: b.push_san(x)
        except Exception: continue
        c=e.analyse(b,chess.engine.Limit(depth=13),game=object())['score'].white().score(mate_score=10000); o.append((c,{'1-0':1,'0-1':0}.get(r[i].as_py(),.5)))
    e.quit(); return o
with ProcessPoolExecutor(4) as x: O=sum(x.map(w,[(s,600) for s in range(4)]),[])
json.dump(O,open('exp3.json','w')); d=collections.defaultdict(list)
for c,s in O:
    if c<0: c,s=-c,1-s
    k='0-0.5' if c<50 else '0.5-1.5' if c<150 else '1.5-2.5' if c<250 else '2.5-4' if c<400 else '4+'
    d[k].append(s)
for k in sorted(d): v=d[k]; print(k,len(v),'score',round(sum(v)/len(v),3),'win',round(sum(x==1 for x in v)/len(v),3),'loss',round(sum(x==0 for x in v)/len(v),3))

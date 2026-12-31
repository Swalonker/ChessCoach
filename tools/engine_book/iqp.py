import random,chess,chess.engine,pyarrow.parquet as p
from concurrent.futures import ProcessPoolExecutor
from eng import *
def w(seed):
    random.seed(900+seed); T=p.read_table('n%d.parquet'%seed); m,r=T['m'],T['r']; e=eng(); A,Z=[],[]
    import time; t0=time.time()
    while (len(A)<70 or len(Z)<70) and time.time()-t0<100:
        s=m[random.randrange(len(m))].as_py().split()
        if len(s)<44: continue
        b=chess.Board(); got=None
        try:
            for i,x in enumerate(s[:80]):
                b.push_san(x)
                if i<25 or i%6: continue
                P=lambda c:set(b.pieces(chess.PAWN,c)); fl=lambda c:{chess.square_file(q) for q in P(c)}
                for c in (True,False):
                    d=chess.D4 if c else chess.D5; o=not c
                    if d in P(c) and not fl(c)&{2,4} and 3 not in {f for f in fl(o)} and len(P(c))==len(P(o)):
                        cnt=lambda c:(len(b.pieces(2,c))+len(b.pieces(3,c)),len(b.pieces(4,c)),len(b.pieces(5,c)))
                        x1,x2=cnt(c),cnt(o)
                        if x1!=x2: continue
                        if x1[0]>=3 and x1[1]==2 and x1[2]==1 and len(A)<70: got=(A,c)
                        elif x1[0]<=1 and x1[1]<=1 and x1[2]==0 and len(Z)<70: got=(Z,c)
                if got: break
        except Exception: continue
        if got:
            v=e.analyse(b,chess.engine.Limit(depth=12),game=object())['score'].pov(got[1]).score(mate_score=2000)
            if abs(v)<150: got[0].append((v,b.fen()))
    e.quit(); return A,Z
if __name__=='__main__':
    with ProcessPoolExecutor(4) as x: R=list(x.map(w,range(4)))
    import statistics as S,json
    for n,k in (('many',0),('few',1)):
        v=[a for r in R for a,_ in r[k]]; print(n,len(v),'avg',S.mean(v),'median',S.median(v),'better for owner>=20',sum(x>=20 for x in v)/len(v),'worse',sum(x<=-20 for x in v)/len(v),'|<20|',sum(abs(x)<20 for x in v)/len(v))
    json.dump(R,open('iqp.json','w'))

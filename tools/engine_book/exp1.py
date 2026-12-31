# random positions: list rank, changes of mind, how many good moves
import random,json,sys,chess,chess.engine,pyarrow.parquet as p
from concurrent.futures import ProcessPoolExecutor
from eng import *
def sample(n,seed):
    random.seed(seed); out=[]
    t=p.read_table('n%d.parquet'%(seed%5))['m']; L=len(t)
    while len(out)<n:
        s=t[random.randrange(L)].as_py().split()
        if len(s)<50 or len(s)>240: continue
        k=random.randrange(20,min(len(s)-1,90)); b=chess.Board()
        try:
            for x in s[:k]: b.push_san(x)
            m=b.parse_san(s[k])
        except Exception: continue
        if b.is_check() or b.legal_moves.count()<8: continue
        out.append((b.fen(),m.uci(),k))
    return out
def loud(b,m): return b.is_capture(m) or b.gives_check(m) or bool(m.promotion)
def work(a):
    L,_=a; e=eng(); R=[]
    for fen,pl,k in L:
        b=chess.Board(fen); r=dict(fen=fen,played=pl,ply=k,legal=b.legal_moves.count())
        e.configure({"Clear Hash":None}) if "Clear Hash" in e.options else None
        l=e.analyse(b,chess.engine.Limit(depth=2),multipv=100,game=object()); r['shallow']=[(i['pv'][0].uci(),i['score'].relative.score(mate_score=10000)) for i in l]
        hist={}
        with e.analysis(b,chess.engine.Limit(depth=18),game=object()) as an:
            for i in an:
                if 'pv' in i and 'depth' in i and i.get('multipv',1)==1 and 'lowerbound' not in i and 'upperbound' not in i: hist[i['depth']]=(i['pv'][0].uci(),i['score'].relative.score(mate_score=10000))
        r['hist']=hist
        l=e.analyse(b,chess.engine.Limit(depth=14),multipv=6,game=object()); r['top']=[(i['pv'][0].uci(),i['score'].relative.score(mate_score=10000)) for i in l]
        bm=chess.Move.from_uci(hist[max(hist)][0]); r['loud']=loud(b,bm); r['loudn']=sum(loud(b,m) for m in b.legal_moves)
        R.append(r)
    e.quit(); return R
if __name__=="__main__":
    n=int(sys.argv[1]); S=[]
    for s in range(4): S.append(sample(n//4,s))
    with ProcessPoolExecutor(4) as x: R=sum(x.map(work,[(s,0) for s in S]),[])
    json.dump(R,open('exp1.json','w')); print(len(R))

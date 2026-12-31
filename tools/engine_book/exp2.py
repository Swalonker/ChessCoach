# whole games: where do slips happen, what punishes them
import random,json,sys,chess,chess.engine,pyarrow.parquet as p
from concurrent.futures import ProcessPoolExecutor
from eng import *
def loud(b,m): return b.is_capture(m) or b.gives_check(m) or bool(m.promotion)
def work(a):
    seed,n=a; random.seed(100+seed); T=p.read_table('n%d.parquet'%seed); t=T['m']; e=eng(); R=[]; g=0
    while g<n:
        ix=random.randrange(len(t)); s=t[ix].as_py().split(); res=T['r'][ix].as_py()
        if not 50<=len(s)<=160: continue
        b=chess.Board(); g+=1; pre=None; prevloud=False
        try:
            for k,x in enumerate(s):
                m=b.parse_san(x)
                if k<20: b.push(m); continue
                if pre is None:
                    i=e.analyse(b,chess.engine.Limit(depth=13),game=g); pre=(i['score'].relative.score(mate_score=10000),i['pv'][0])
                l=loud(b,m); fen=b.fen(); bm=pre[1]; bl=loud(b,bm); back=(lambda f,t: (t<f) if b.turn else (t>f))(chess.square_rank(bm.from_square),chess.square_rank(bm.to_square)); pt=b.piece_type_at(bm.from_square)
                b.push(m)
                if b.is_game_over(): break
                i=e.analyse(b,chess.engine.Limit(depth=13),game=g); sc=i['score'].relative.score(mate_score=10000); r=i['pv'][0]
                R.append(dict(g=(seed,g),res=res,white=b.turn==chess.BLACK,k=k,fen=fen,m=m.uci(),pre=pre[0],post=-sc,best=bm.uci(),bl=bl,back=back,pt=pt,l=l,rl=loud(b,r),reply=r.uci(),after_cap=prevloud))
                prevloud=l; pre=(sc,r)
        except ValueError: pass
    e.quit(); return R
if __name__=="__main__":
    n=int(sys.argv[1])
    with ProcessPoolExecutor(4) as x: R=sum(x.map(work,[(s,n//4) for s in range(4)]),[])
    json.dump(R,open('exp2.json','w')); print(len(R))

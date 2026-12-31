import random,json,sys,chess,chess.engine,time,pyarrow.parquet as p
from concurrent.futures import ProcessPoolExecutor
from eng import *
def w(seed):
    random.seed(9200+seed); T=p.read_table('n%d.parquet'%seed); m=T['m']; e=eng(); o=[]; t0=time.time(); n=0
    L=chess.engine.Limit
    while time.time()-t0<62:
        s=m[random.randrange(len(m))].as_py().split()
        if len(s)<50: continue
        b=chess.Board()
        try:
            for x in s[:random.randrange(28,min(len(s),76))]: b.push_san(x)
        except Exception: continue
        if b.is_check() or b.legal_moves.count()<12: continue
        n+=1; i=e.analyse(b,L(depth=11),multipv=3,game=object()); a=[x['score'].relative.score(mate_score=5000) for x in i]
        if len(a)<3 or a[0]-a[1]<80 or a[0]<-90 or a[0]>330: continue
        mv=i[0]['pv'][0]
        if b.is_capture(mv) or b.gives_check(mv): continue
        i=e.analyse(b,L(depth=17),multipv=3,game=object()); a=[x['score'].relative.score(mate_score=5000) for x in i]
        if i[0]['pv'][0]!=mv or a[0]-a[1]<100 or a[0]<-60: continue
        o.append((b.piece_at(mv.from_square).symbol().upper(),a,b.fen(),b.variation_san(i[0]['pv'][:6]),b.san(i[1]['pv'][0]),b.san(b.parse_san(s[len(b.move_stack)])),b.peek().uci()))
    e.quit(); return n,o
if __name__=='__main__':
    with ProcessPoolExecutor(4) as x: R=list(x.map(w,range(4)))
    print(sum(r[0] for r in R)); O=sorted(sum([r[1] for r in R],[])); json.dump(O,open('mine5.json','w'))
    for q in O: print(q[0],q[1],q[2],'|',q[3],'| 2nd',q[4],'| played',q[5],'| last',q[6])

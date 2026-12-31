import chess,chess.engine
from eng import *
from concurrent.futures import ProcessPoolExecutor
base='3rr1k1/pp2qppp/1n3b2/2p1p3/4P3/2P1B2P/PP2QPP1/3RR1K1 w - - 0 1'
def f(s):
    b=chess.Board(base); b.set_piece_at(chess.parse_square(s),chess.Piece(chess.KNIGHT,True)); b.turn=False
    if not b.is_valid(): return s,None
    e=eng(); r=e.analyse(b,chess.engine.Limit(depth=17,time=9)); e.quit(); return s,r['score'].white().score(),b.variation_san(r['pv'][:5]),b.fen()
def g(a):
    n,fen=a; b=chess.Board(fen); e=eng(); r=e.analyse(b,chess.engine.Limit(depth=18,time=12)); e.quit(); return n,str(r['score'].white()),b.variation_san(r['pv'][:6])
if __name__=='__main__':
    print(chess.Board(base))
    with ProcessPoolExecutor(4) as x:
        for r in x.map(f,'a1 h1 a3 c2 b3 f1 f3 g3 c4 d5 f5 h5'.split()): print(*r)

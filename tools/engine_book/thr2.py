import json,chess,chess.engine
from eng import *
C=lambda v:max(-1500,min(1500,v))
R=json.load(open('exp2.json')); s=[r for r in R if C(r['pre'])-C(r['post'])>=300 and -100<r['pre']<250 and not r['l']]
e=eng(); n=0
for r in s:
    b=chess.Board(r['fen']); 
    if b.is_check() or len(b.piece_map())>26: continue
    t=b.copy(); t.push(chess.Move.null()); m=chess.Move.from_uci(r['reply'])
    if m not in t.legal_moves: continue
    t=chess.Board(t.fen()); i=e.analyse(t,chess.engine.Limit(depth=15)); 
    if i['pv'][0]!=m or C(i['score'].relative.score(mate_score=10000))+r['pre']<250: continue
    bb=b.copy(); sl=bb.san(chess.Move.from_uci(r['m'])); bb.push(chess.Move.from_uci(r['m'])); j=e.analyse(bb,chess.engine.Limit(depth=16)); q=e.analyse(b,chess.engine.Limit(depth=16),multipv=3)
    print('---',r['fen'],'| played',sl,'| punished',bb.variation_san(j['pv'][:6]),j['score'].white(),'| threat',t.variation_san(i['pv'][:5]),'| good:',[(b.san(x['pv'][0]),str(x['score'].white())) for x in q]); print('\n'.join('  '+x for x in str(b).split('\n'))); n+=1
    if n>=13: break
e.quit()

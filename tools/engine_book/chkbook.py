# every line of the book: legal? and what does Stockfish 19 think of each move (both sides)
import re,chess,chess.engine,sys
from concurrent.futures import ProcessPoolExecutor
from eng import *
D=int(sys.argv[1]) if len(sys.argv)>1 else 0; only=sys.argv[2] if len(sys.argv)>2 else ''
def cl(v): return max(-1200,min(1200,v))
def parse():
    ch='';out=[]
    cur=None
    for l in open('/home/user/chesscoach/tools/courses/47-book-engine.txt'):
        l=l.rstrip('\n')
        if l.startswith('part:'): ch=l.split('|')[1].strip(); cur=None
        elif l.startswith('# '): cur=None
        elif l.startswith('## '): cur={'t':ch+' '+l[3:],'mv':[],'alt':{}}; out.append(cur)
        elif l.startswith('fen:'): cur['fen']=l[5:].strip()
        elif re.match(r'\d+\.',l):
            for x in re.findall(r'\{[^}]*\}|\([^)]*\)|[^\s{}()]+',l):
                if x[0]=='{': continue
                if x[0]=='(': cur['alt'][len(cur['mv'])-1]=x[1:-1].split(); continue
                x=re.sub(r'^\d+\.+','',x)
                if x: cur['mv'].append(x)
        elif l.startswith('|?'):
            p=[x.strip() for x in l[2:].split(';')]
            at=re.sub(r'^[wb] ','',p[0]); mv=p[1].split() if len(p)>1 else []
            if at[0]=='@':
                n=int(at[1:]); out.append({'t':f"{cur['t']} side@{n}",'base':cur,'n':n,'mv':mv,'alt':{}})
            elif mv: out.append({'t':ch+' diagram','fen':at,'mv':mv,'alt':{}})
    for o in out:
        if 'base' in o:
            b=chess.Board(o['base']['fen']); [b.push_san(x) for x in o['base']['mv'][:o['n']]]; o['fen']=b.fen(); del o['base']
    return out
def run(o):
    r=[]; b=chess.Board(o['fen']); e=eng(48) if D else None; pre=None
    sc=lambda b:e.analyse(b,chess.engine.Limit(depth=D,time=6))
    for i,s in enumerate(o['mv']):
        try: m=b.parse_san(s)
        except Exception as x: r.append(f'ILLEGAL {s} in {b.fen()}'); break
        if s.endswith('#') : 
            c=b.copy(); c.push(m)
            if not c.is_checkmate(): r.append('NOT MATE '+s)
        if D:
            pre=pre or sc(b); t=b.turn; bs=b.san(pre['pv'][0]); a=cl(pre['score'].pov(t).score(mate_score=10000)); al=''
            for q in o['alt'].get(i,[]):
                c=b.copy(); c.push_san(q); al+=f" alt {q} loss {a-cl(sc(c)['score'].pov(t).score(mate_score=10000))}"
            lab=f"{b.fullmove_number}{'.' if t else '...'}{s}"; b.push(m)
            if b.is_game_over(): r.append(f'{lab} over{al}'); break
            pre=sc(b); z=cl(pre['score'].pov(t).score(mate_score=10000)); 
            r.append(f"{lab}[{'+' if (z if t else -z)>0 else ''}{(z if t else -z)/100:.1f}{' LOSS %.1f best %s'%((a-z)/100,bs) if a-z>40 else ''}{al}]")
        else: b.push(m)
    if e: e.quit()
    return o['t'],r
if __name__=='__main__':
    P=[o for o in parse() if o['t'].startswith(only)]
    if not D:
        for o in P:
            t,r=run(o)
            if r: print(t,r)
        print(len(P),'lines')
    else:
        with ProcessPoolExecutor(4) as x:
            for t,r in x.map(run,P): print('##',t,'|',' '.join(r))

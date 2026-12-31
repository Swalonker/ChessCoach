import json,collections
R=json.load(open('exp2.json')); print(len(R),'moves',len({tuple(r['g']) for r in R}),'games')
def pc(x): return round(100*sum(x)/max(1,len(x)),1)
C=lambda v:max(-1500,min(1500,v))
for r in R: r['loss']=C(r['pre'])-C(r['post'])
for t in (100,200,300): print('loss>=',t,sum(r['loss']>=t for r in R),pc([r['loss']>=t for r in R]))
sl=[r for r in R if r['loss']>=200 and abs(r['pre'])<700]
print('slips>=2 with pre<7:',len(sl))
print('reply loud',pc([r['rl'] for r in sl]),'missed best was loud',pc([r['bl'] for r in sl]),'slip itself loud',pc([r['l'] for r in sl]),'all moves loud',pc([r['l'] for r in R]),'all replies loud',pc([r['rl'] for r in R]))
# error rate per state
b=collections.defaultdict(list)
for r in R:
    p=r['pre']; k='lost' if p<-300 else 'worse' if p<-100 else 'level' if p<=100 else 'better' if p<=300 else 'winning' if p<=700 else 'crushing'; b[k].append(r['loss']>=150)
for k,v in b.items(): print(k,len(v),'slip>=1.5:',pc(v))
G=collections.defaultdict(list)
for r in R: G[tuple(r['g'])].append(r)
# games in which a side with >=+3 let it drop below +1
w=0;d=0
for g,l in G.items():
    for side in (True,False):
        a=[r for r in l if r['white']==side]
        if any(r['pre']>=300 for r in a): w+=1; d+=any(r['pre']>=300 and r['post']<100 for r in a)
print('sides that were winning',w,'let it slip',d)
print('games with a slip>=2',sum(any(r['loss']>=200 and abs(r['pre'])<700 for r in l) for l in G.values()))
# mutual: slip not punished
n=0;m=0
for l in G.values():
    for x,y in zip(l,l[1:]):
        if x['loss']>=200 and abs(x['pre'])<700: m+=1; n+= y['loss']>=150
print('slips followed by a slip back',n,m)
# result vs eval at move 30 (k 58..61)
res=collections.defaultdict(list)
for l in G.values():
    for r in l:
        if r['k'] in (50,51):
            p=r['pre'] if r['white'] else -r['pre']; s={'1-0':1,'0-1':0,'1/2-1/2':.5}.get(r['res']); 
            if s is not None: res[max(-4,min(4,round(p/100)))].append(s)
for k in sorted(res): print(k,len(res[k]),round(sum(res[k])/len(res[k]),2))
print('best move backward, missed',pc([r['back'] for r in sl]),'overall',pc([r['back'] for r in R]))
print('best=played',pc([r['m']==r['best'] for r in R]))
# move after capture

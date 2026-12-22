import json,glob,collections
A={}
for f in glob.glob('/home/user/nytt-ui/granska/rap*.json'): A.update(json.load(open(f)))
T=collections.defaultdict(lambda:collections.defaultdict(set))
for n,F in A.items():
    for k,v in F.items():
        for e in v: T[k][e].add(n)
print(len(A),'rutor')
for k,v in T.items():
    print('\n##',k,len(v)); print(' | '.join(f"{e} ({', '.join(sorted(s)[:2])}{'+%d'%(len(s)-2) if len(s)>2 else ''})" for e,s in sorted(v.items(),key=lambda x:-len(x[1]))[:26]))

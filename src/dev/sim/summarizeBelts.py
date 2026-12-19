import json,sys,statistics as st,math
def q(xs,p):
    xs=sorted(xs); 
    if not xs: return None
    k=(len(xs)-1)*p; f=math.floor(k); c=math.ceil(k); return xs[f]+(xs[c]-xs[f])*(k-f)
for f in sys.argv[1:]:
    D=[json.loads(l) for l in open(f)]
    n=len(D); won=[d for d in D if d['won']]
    pl=[d['plies'] for d in won]
    wf=sum(1 for d in won if d['winnerWasFirst']); p1=sum(1 for d in won if d['winner']=='P1')
    def ci(k,n):
        p=k/n; z=1.96; d=1+z*z/n; c=p+z*z/(2*n); r=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n)); return ((c-r)/d,(c+r)/d)
    caps=[d['captures']['P1']+d['captures']['P2'] for d in D]
    passes=[d['passes']['P1']+d['passes']['P2'] for d in D]
    eg=[d['endgame'] for d in won if d['endgame'] is not None]
    print(f"== {f.split('/')[-1]} n={n} terminadas={len(won)} cortadas={n-len(won)} porRegresoMara={sum(d['winByMaraReturn'] for d in D)}")
    print(f"  lances: mediana={st.median(pl)} p10={q(pl,.1):.0f} p90={q(pl,.9):.0f} max={max(pl)}")
    print(f"  gana quien sale: {wf}/{len(won)} = {wf/len(won):.2f} IC95 {ci(wf,len(won))[0]:.2f}-{ci(wf,len(won))[1]:.2f}; gana P1: {p1/len(won):.2f} IC {ci(p1,len(won))[0]:.2f}-{ci(p1,len(won))[1]:.2f}")
    print(f"  capturas/partida mediana={st.median(caps)} ; Bruno capturado mediana={st.median([d['brunoCaptured'] for d in D])}")
    print(f"  pases totales={sum(passes)} partidas con pase={sum(1 for x in passes if x)}")
    print(f"  final desde 5/6: mediana={st.median(eg)} p90={q(eg,.9):.0f}; retrocesos desde 5/6 mediana={st.median([d['regress5'] for d in D])}")
    print(f"  presencia del perdedor mediana={st.median([d['loserPresence'] for d in won])} ; cambios de lider mediana={st.median([d['leadChanges'] for d in D])}")
    print(f"  rebaño: casillas distintas medias={st.mean([d['herdSquaresAvg'] for d in D]):.2f} ; tramo sin evento max mediana={st.median([d['longestQuiet'] for d in D])} max={max(d['longestQuiet'] for d in D)}")
    print(f"  Avatares en Mara (media por jugada, ambos)={st.mean([d['maraPlies']/d['plies'] for d in D]):.2f}")

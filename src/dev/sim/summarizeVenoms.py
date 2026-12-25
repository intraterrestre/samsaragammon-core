# Índice de dilema y uso de Venenos por configuración (jugadores con 2 Venenos).
import json, glob, os, sys
rows=[]
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.jsonl"))):
    D=[json.loads(l) for l in open(f)]
    if not D or "venomStats" not in D[0]: continue
    cfg=D[0]["config"]
    agg={"decisions":0,"dilemmas":0,"absDiffSum":0,"use":{},"useDilemma":{},"useThreat":{},"useCalm":{}}
    for d in D:
        for p in ("P1","P2"):
            v=d["venomStats"][p]
            if v["decisions"]==0 and not v["use"]: continue
            for k in ("decisions","dilemmas","absDiffSum"): agg[k]+=v[k]
            for k in ("use","useDilemma","useThreat","useCalm"):
                for x,n in v[k].items(): agg[k][x]=agg[k].get(x,0)+n
    def snake(o):
        t=sum(o.values()); return f'{o.get("snake",0)/t:.0%}' if t else "-"
    def dep(o):
        t=sum(o.values()); return f'{max(o.values())/t:.0%}' if t else "-"
    n=agg["decisions"]
    rows.append([cfg, n, f'{agg["dilemmas"]/n:.0%}' if n else "-", round(agg["absDiffSum"]/n,1) if n else "-",
                 snake(agg["use"]), snake(agg["useDilemma"]), snake(agg["useThreat"]), snake(agg["useCalm"]), dep(agg["use"])])
h=["config","turnos con los dos Venenos","dilema (±10)","diferencia media","Serpiente: uso total","Serpiente: en dilema","Serpiente: bajo amenaza","Serpiente: sin amenaza","dependencia (Veneno más usado)"]
print("| "+" | ".join(h)+" |"); print("|"+"---|"*len(h))
for r in rows: print("| "+" | ".join(map(str,r))+" |")

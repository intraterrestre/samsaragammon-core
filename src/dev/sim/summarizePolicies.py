# 25 dic 2026 — compara políticas del bot (v2 / táctico) con las mismas semillas.
#   python3 src/dev/sim/summarizePolicies.py carpeta/
import json, glob, math, os, statistics as st, sys

def ci(k, n):
    if n == 0: return (0, 0)
    p = k / n; z = 1.96; d = 1 + z*z/n; c = p + z*z/(2*n); r = z*math.sqrt(p*(1-p)/n + z*z/(4*n*n))
    return ((c-r)/d, (c+r)/d)

def med(xs):
    xs = [x for x in xs if x is not None]
    return st.median(xs) if xs else None

SIDE = {  # quién es quién en cada configuración
    "margot-vs-bruno": ("Margot", "Bruno"), "bruno-vs-margot": ("Bruno", "Margot"),
    "margot-vs-margot": ("Margot", "Margot"), "bruno-cochino-rayo": ("Bruno", "Bruno"),
    "flechazo": ("Flechazo", "Flechazo"),
    "margotR-vs-bruno": ("Margot sin renacer en morado", "Bruno"), "bruno-vs-margotR": ("Bruno", "Margot sin renacer en morado"),
}
rows = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.jsonl"))):
    D = [json.loads(l) for l in open(f)]
    if not D: continue
    cfg = D[0]["config"]; pol = D[0]["policy"]
    w = [d for d in D if d["won"]]
    n = len(w); k1 = sum(d["winner"] == "P1" for d in w); lo, hi = ci(k1, n)
    plies = sum(d["plies"] for d in D)
    rows.append({
        "config": cfg, "P1": f'{SIDE.get(cfg, ("P1",))[0]} ({pol["P1"]})', "P2": f'{SIDE.get(cfg, ("", "P2"))[1]} ({pol["P2"]})',
        "n": len(D), "terminadas": n,
        "gana P1": f"{k1/n:.0%} ({lo:.0%}-{hi:.0%})" if n else "-",
        "gana quien sale": f'{sum(1 for d in w if d["winnerWasFirst"])/n:.0%}' if n else "-",
        "capturas/100 lances P1": round(100*sum(d["captures"]["P1"] for d in D)/plies, 1),
        "capturas/100 lances P2": round(100*sum(d["captures"]["P2"] for d in D)/plies, 1),
        "cambios de liderazgo (media)": round(st.mean(d["leadChanges"] for d in D), 2),
        "remontadas (ganador iba 2+ detrás)": f'{sum(1 for d in w if (d["winnerMaxBehind"] or 0) >= 2)/n:.0%}' if n else "-",
        "lances 5/6→6/6 ganador (mediana)": med(d["winnerEndgame"] for d in w),
        "Avatares del perdedor en su destino (mediana)": med(d["loserPresence"] for d in w),
        "lances (mediana)": med(d["plies"] for d in D),
        "tiradas (mediana)": med(d["rolls"] for d in D),
    })
keys = list(rows[0].keys())
print("| " + " | ".join(keys) + " |"); print("|" + "---|" * len(keys))
for r in rows: print("| " + " | ".join(str(r[k]) for k in keys) + " |")

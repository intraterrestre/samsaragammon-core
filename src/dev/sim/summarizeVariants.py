#!/usr/bin/env python3
# 5 dic 2026 — premortem: compara variantes de reglas (ruleVariants.sim.test.ts).
# Uso: python3 src/dev/sim/summarizeVariants.py CARPETA_CON_JSONL
import json, sys, os, statistics as st

ORDER = ["control", "pase", "666-6turnos", "666-cualquiera", "777-sinWhitman",
         "777-cualquierReino", "777-lotoFuera", "nidana-quedaEnHumanos"]

def load(p):
    with open(p) as f:
        return [json.loads(l) for l in f if l.strip()]

def med(xs):
    xs = [x for x in xs if x is not None]
    return st.median(xs) if xs else None

def mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None

def f(x, d=0):
    return "—" if x is None else f"{x:.{d}f}"

d = sys.argv[1]
rows = {}
for v in ORDER:
    p = os.path.join(d, f"{v}.jsonl")
    if os.path.exists(p):
        rows[v] = load(p)

print("| Variante | N | Terminan | Lances (mediana) | 5/6→Nirvana (mediana) | ≤200 | Retrocesos desde 5/6 | Capturas de Avatar | Cumplidos capturados | Acontec./10 lances | Racha muerta máx (med.) |")
print("|---|---|---|---|---|---|---|---|---|---|---|")
for v, g in rows.items():
    n = len(g); won = [r for r in g if r["won"]]
    print(f"| {v} | {n} | {f(100*len(won)/n)} % | {f(med([r['turns'] for r in won]))} | {f(med([r['endgame'] for r in won]))} | "
          f"{f(100*sum(1 for r in won if r['turns']<=200)/n)} % | {f(mean([r['regress5'] for r in g]),1)} | {f(mean([r['avatarCaptures'] for r in g]),1)} | "
          f"{f(mean([r['fulfilledCaptured'] for r in g]),1)} | {f(10*sum(r['events'] for r in g)/sum(r['turns'] for r in g),1)} | {f(med([r['longestDead'] for r in g]))} |")
print()
print("| Variante | Tensión: gana quien llegó 2.º a 5/6 | Progreso del perdedor (media) | Cambios de líder | Pases | 666 pedidos/ganados/perdidos | 777 ocasiones/usados/ganadores | Escudos de Nidana |")
print("|---|---|---|---|---|---|---|---|")
for v, g in rows.items():
    won = [r for r in g if r["won"]]
    comeback = [not r["winnerWasFirstTo5"] for r in won if r["winnerWasFirstTo5"] is not None]
    print(f"| {v} | {f(100*sum(comeback)/len(comeback) if comeback else None)} % | {f(mean([r['loserProgress'] for r in won]),1)} | "
          f"{f(mean([r['leadChanges'] for r in g]),1)} | {f(mean([r['passes'] for r in g]),1)} | "
          f"{f(mean([r['bet']['requested'] for r in g]),1)}/{f(mean([r['bet']['won'] for r in g]),1)}/{f(mean([r['bet']['lost'] for r in g]),1)} | "
          f"{f(mean([r['d777']['opp'] for r in g]),1)}/{f(mean([r['d777']['used'] for r in g]),1)}/{f(mean([r['d777']['usedWin'] for r in g]),2)} | "
          f"{f(mean([r['shieldSaves'] for r in g]),1)} |")

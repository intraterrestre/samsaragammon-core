#!/usr/bin/env python3
# 5 dic 2026 — premortem: resume las salidas .jsonl de botCompare.sim.test.ts.
# Uso: python3 src/dev/sim/summarize.py CARPETA_CON_JSONL
import json, sys, glob, os, statistics as st

def load(path):
    with open(path) as f:
        return [json.loads(l) for l in f if l.strip()]

def med(xs):
    xs = [x for x in xs if x is not None]
    return st.median(xs) if xs else None

def mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None

def fmt(x, d=0):
    return "—" if x is None else (f"{x:.{d}f}")

PACES = ["actual", "6-7", "4-5", "3-4", "2-3"]
NAMES = {"actual": "ACTUAL (Génesis, 6/7)", "6-7": "Bruno ya + 6/7", "4-5": "Bruno ya + 4/5", "3-4": "Bruno ya + 3/4", "2-3": "Bruno ya + 2/3"}

d = sys.argv[1]
rows = []
for pace in PACES:
    for bot in ("v1", "v2"):
        p = os.path.join(d, f"{bot}_{pace}.jsonl")
        if not os.path.exists(p):
            continue
        g = load(p)
        n = len(g)
        won = [r for r in g if r["won"]]
        cum = {k: 100 * sum(1 for r in won if r["turns"] <= k) / n for k in (100, 200, 300, 500, 900)}
        rows.append({
            "pace": NAMES[pace], "bot": bot.upper(), "n": n,
            "win": 100 * len(won) / n,
            "turnsMed": med([r["turns"] for r in won]),
            "endMed": med([r["endgame"] for r in won]),
            "cum": cum,
            "dChosen": mean([r["dropsChosen"] for r in g]),
            "dForced": mean([r["dropsForced"] for r in g]),
            "dCapture": mean([r["dropsCapture"] for r in g]),
            "fTradable": mean([r["f"]["tradable"] for r in g]),
            "fProposed": mean([r["f"]["proposed"] for r in g]),
            "fAccepted": mean([r["f"]["accepted"] for r in g]),
            "fRefused": mean([r["f"]["refused"] for r in g]),
            "k666opp": mean([r["k666"]["opp"] for r in g]),
            "k666req": mean([r["k666"]["requested"] for r in g]),
            "k666won": mean([r["k666"]["won"] for r in g]),
            "k666lost": mean([r["k666"]["lost"] for r in g]),
            "k777opp": mean([r["k777"]["opp"] for r in g]),
            "k777used": mean([r["k777"]["used"] for r in g]),
        })

print("| Ritmo | Bot | N | Terminan | Turnos (mediana) | De 5/6 a Nirvana | ≤100 | ≤200 | ≤300 | ≤500 | ≤900 |")
print("|---|---|---|---|---|---|---|---|---|---|---|")
for r in rows:
    c = r["cum"]
    print(f"| {r['pace']} | {r['bot']} | {r['n']} | {fmt(r['win'])} % | {fmt(r['turnsMed'])} | {fmt(r['endMed'])} | {fmt(c[100])} % | {fmt(c[200])} % | {fmt(c[300])} % | {fmt(c[500])} % | {fmt(c[900])} % |")
print()
print("| Ritmo | Bot | Pérdidas en Humanos: elegidas / obligadas / por captura | Fandango: ocasiones / propuestos / aceptados / rechazados | 666: ocasiones / pedidos / ganados / perdidos | 777: ocasiones / usados |")
print("|---|---|---|---|---|---|")
for r in rows:
    print(f"| {r['pace']} | {r['bot']} | {fmt(r['dChosen'],1)} / {fmt(r['dForced'],1)} / {fmt(r['dCapture'],1)} | {fmt(r['fTradable'],1)} / {fmt(r['fProposed'],1)} / {fmt(r['fAccepted'],1)} / {fmt(r['fRefused'],1)} | {fmt(r['k666opp'],1)} / {fmt(r['k666req'],1)} / {fmt(r['k666won'],1)} / {fmt(r['k666lost'],1)} | {fmt(r['k777opp'],1)} / {fmt(r['k777used'],1)} |")

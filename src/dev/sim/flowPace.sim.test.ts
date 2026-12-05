// 5 dic 2026 — premortem «que fluya». Bots contra bots con distintos ritmos
// de nacimiento de Avatares, para elegir uno que no produzca atascos.
// Ejecutar: npx vitest run src/dev/sim/flowPace.sim.test.ts
import { it, beforeAll, afterAll } from "vitest";
import { reducer } from "../../game/state/reducer";
import { initialState } from "../../game/state/state";
import { chooseBotMove, applyBotAction, botProposeTrade, botAnswersTrade, type BotLevel } from "../../game/bot/buddhaBot";
import type { GameState, PlayerId } from "../../game/types";

const out = (m: string) => (globalThis as any).process.stdout.write(m);
const orig = { log: console.log, warn: console.warn, info: console.info };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; console.info = () => {}; });
afterAll(() => Object.assign(console, orig));

type Pace = { name: string; brunoAtStart: boolean; pace?: { early: number; late: number } };
const N = Number((globalThis as any).process.env.SIM_N ?? 40);
const MAX_TURNS = 900;

function start(p: Pace): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "sim" } as GameState;
  s = reducer(s, { type: "SET_TUTORIAL_MODE", on: true } as never);
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  if (p.brunoAtStart) s = reducer(s, { type: "TESTER_SKIP_TO_STEP", step: 1 } as never);
  if (p.pace) s = { ...s, evolutionPace: p.pace };
  return s;
}

function inMara(s: GameState): number {
  let n = 0;
  for (const pl of ["P1", "P2"] as PlayerId[]) {
    for (const x of Object.values(s.pieces[pl] ?? {})) if (x && ((x as any).inLimbo || (x as any).maraLevel != null)) n++;
    for (const x of Object.values(s.realmPieces[pl] ?? {})) if (x && (x as any).unlocked && ((x as any).inLimbo || (x as any).maraLevel != null)) n++;
  }
  return n;
}

function play(p: Pace, levels: Record<PlayerId, BotLevel>) {
  let s = start(p);
  let turns = 0, passes = 0, passesLate = 0, lateTurns = 0, forced = 0, captures = 0;
  let trades = 0, refusals = 0, jesus = 0;
  const streak = { P1: 0, P2: 0 };
  const reach: Record<number, number> = {};
  let longestPassRun = 0, passRun = 0, maraSum = 0, bestHumans = 0;
  while (!s.winner && turns < MAX_TURNS) {
    const pl = s.turn;
    const opp: PlayerId = pl === "P1" ? "P2" : "P1";
    // Fandango: el bot propone un trato a veces; el rival responde.
    if (s.realmProgress[pl].currentRealmStep >= 3 && Math.random() < 0.25) {
      const t = botProposeTrade(s, pl);
      if (t) {
        s = reducer(s, { type: "SEND_TRADE_OFFER", player: pl, offer: t.offer, want: t.want } as never);
        if (s.pendingTrade) {
          if (botAnswersTrade(levels[opp], s, opp) === "accept") { s = reducer(s, { type: "ACCEPT_TRADE_OFFER", by: opp } as never); trades++; }
          else { s = reducer(s, { type: "REFUSE_TRADE_OFFER", by: opp } as never); refusals++; }
        }
      }
    }
    const allBorn = s.realmProgress.P1.currentRealmStep >= 6 && s.realmProgress.P2.currentRealmStep >= 6;
    if (allBorn) lateTurns++;
    s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
    const before = inMara(s);
    const choice = chooseBotMove(s, pl, levels[pl]);
    if (!choice) {
      s = reducer(s, { type: "PASS_NO_MOVES", player: pl } as never);
      passes++; if (allBorn) passesLate++;
      passRun++; longestPassRun = Math.max(longestPassRun, passRun);
    } else {
      passRun = 0;
      if ((chooseBotMove as any) && choice.score === 0 && levels[pl] !== "easy") { /* forced o aleatoria */ }
      s = applyBotAction(s, pl, choice.action);
      if (inMara(s) > before) captures++;
      const usedSnake = s.lastMove?.player === pl && s.lastMove?.venomUsed === "snake";
      streak[pl] = usedSnake ? streak[pl] + 1 : 0;
      if (s.realmProgress[pl].currentRealmStep >= 3 && streak[pl] >= 2) { jesus++; streak[pl] = 0; }
    }
    turns++;
    maraSum += inMara(s);
    for (const q of ["P1","P2"] as PlayerId[]) bestHumans = Math.max(bestHumans, Object.values((s as any).consolidatedAvatars?.[q] ?? {}).filter(Boolean).length);
    const st = Math.min(s.realmProgress.P1.currentRealmStep, s.realmProgress.P2.currentRealmStep);
    for (let k = 1; k <= st; k++) if (reach[k] == null) reach[k] = turns;
  }
  void forced;
  return { maraAvg: maraSum / Math.max(1, turns), bestHumans, winner: s.winner, turns, passes, passesLate, lateTurns, captures, trades, refusals, jesus, reach, longestPassRun };
}

const PACES: Pace[] = [
  { name: "ACTUAL (Génesis, 6/7)", brunoAtStart: false },
  { name: "Bruno ya + 6/7", brunoAtStart: true },
  { name: "Bruno ya + 4/5", brunoAtStart: true, pace: { early: 4, late: 5 } },
  { name: "Bruno ya + 3/4", brunoAtStart: true, pace: { early: 3, late: 4 } },
  { name: "Bruno ya + 2/3", brunoAtStart: true, pace: { early: 2, late: 3 } },
];

const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

it("ritmos de nacimiento", () => {
  const levels: Record<PlayerId, BotLevel> = { P1: "normal", P2: "easy" };
  out(`\nN=${N} partidas por ritmo, normal vs fácil, tope ${MAX_TURNS} turnos\n`);
  out(`ritmo | gana% | turnos med | Oriol | Rufus | Whitman | pases% | pases% con 6 | racha pases máx | capturas/100t | fichas en Mara (media) | mejor consolidados | Fandangos (sí/no) | Jesús/100t\n`);
  for (const p of PACES) {
    const rs = Array.from({ length: N }, () => play(p, levels));
    const fin = rs.filter((r) => r.winner);
    const f = (k: number) => med(rs.map((r) => r.reach[k]).filter((x) => x != null));
    out(`${p.name} | ${(100 * fin.length / N).toFixed(0)} | ${med(fin.map((r) => r.turns))} | ${f(3)} | ${f(5)} | ${f(6)} | ` +
      `${(100 * avg(rs.map((r) => r.passes / r.turns))).toFixed(1)} | ${(100 * avg(rs.filter(r=>r.lateTurns).map((r) => r.passesLate / r.lateTurns))).toFixed(1)} | ` +
      `${Math.max(...rs.map((r) => r.longestPassRun))} | ${avg(rs.map((r) => 100*r.captures/r.turns)).toFixed(1)} | ${avg(rs.map((r) => r.maraAvg)).toFixed(1)} | ${avg(rs.map((r) => r.bestHumans)).toFixed(1)} | ` +
      `${avg(rs.map((r) => r.trades)).toFixed(1)}/${avg(rs.map((r) => r.refusals)).toFixed(1)} | ${avg(rs.map((r) => 100*r.jesus/r.turns)).toFixed(1)}\n`);
  }
}, 3_600_000);

// 5 dic 2026 — premortem «que fluya»: ¿por qué no terminan las partidas?
// Mismo arnés que flowPace.sim.test.ts (normal vs fácil) pero registra, en
// cada partida, qué impide llegar al Nirvana. NO cambia ninguna regla.
// Ejecutar: SIM_N=30 npx vitest run src/dev/sim/stallDiag.sim.test.ts
import { it, beforeAll, afterAll } from "vitest";
import { reducer } from "../../game/state/reducer";
import { initialState } from "../../game/state/state";
import {
  chooseBotMove, applyBotAction, applyLegalMove, botProposeTrade, botAnswersTrade,
  type BotLevel,
} from "../../game/bot/buddhaBot";
import { getAllLegalMoves } from "../../game/rules/legalMoves";
import { countNirvanaFormationProgress } from "../../game/victory/nirvana";
import { realmFromPos } from "../../UI/realm";
import { REALM_PIECE_ORDER, type GameState, type PlayerId } from "../../game/types";

const out = (m: string) => (globalThis as any).process.stdout.write(m);
const orig = { log: console.log, warn: console.warn, info: console.info };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; console.info = () => {}; });
afterAll(() => Object.assign(console, orig));

const N = Number((globalThis as any).process.env.SIM_N ?? 30);
const MAX_TURNS = 900;
const PLAYERS: PlayerId[] = ["P1", "P2"];
const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

type Pace = { name: string; brunoAtStart: boolean; pace?: { early: number; late: number } };

function start(p: Pace): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "diag" } as GameState;
  s = reducer(s, { type: "SET_TUTORIAL_MODE", on: true } as never);
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  if (p.brunoAtStart) s = reducer(s, { type: "TESTER_SKIP_TO_STEP", step: 1 } as never);
  if (p.pace) s = { ...s, evolutionPace: p.pace };
  return s;
}

const prog = (s: GameState, p: PlayerId) => countNirvanaFormationProgress(s, p);

// Avatares que ya no pueden ganar loto por llegada limpia (capturados antes
// de tenerlo): solo 666 (los bots no lo piden) o 777 los recuperan.
function lostLotus(s: GameState, p: PlayerId): number {
  return REALM_PIECE_ORDER.filter((k) => {
    const pc = s.realmPieces[p]?.[k];
    return pc?.unlocked && pc.everCaptured && !s.consolidatedAvatars[p]?.[k];
  }).length;
}
function inHumans(s: GameState, p: PlayerId): number {
  return REALM_PIECE_ORDER.filter((k) => {
    const pc = s.realmPieces[p]?.[k];
    return pc?.unlocked && !pc.inLimbo && realmFromPos(pc.pos) === "HUMAN";
  }).length;
}
function hash(s: GameState): string {
  const parts: string[] = [s.turn];
  for (const p of PLAYERS) {
    for (const [k, v] of Object.entries(s.pieces[p] ?? {})) parts.push(`${p}${k}${(v as any)?.pos}${(v as any)?.inLimbo ? "L" : ""}`);
    for (const [k, v] of Object.entries(s.realmPieces[p] ?? {})) if ((v as any)?.unlocked) parts.push(`${p}${k}${(v as any).pos}${(v as any).inLimbo ? "L" : ""}`);
  }
  return parts.join("|");
}

type G = {
  won: boolean; turns: number;
  maxProg: number; firstAt5: number | null; turnsAt5: number;
  dropsOwnForced: number; dropsOwnChosen: number; chosenNormal: number; chosenEasy: number; dropsByCapture: number;
  lost: number; inHumansEnd: number; leaderProgEnd: number;
  dharma: number; repeatRatioLate: number; capturesLate: number; lateWindow: number;
  bothWhitman: number | null;
};

function play(pace: Pace, levels: Record<PlayerId, BotLevel>): G {
  let s = start(pace);
  let turns = 0, turnsAt5 = 0, firstAt5: number | null = null;
  let chosenNormal = 0, chosenEasy = 0, dropsOwnForced = 0, dropsOwnChosen = 0, dropsByCapture = 0, dharma = 0, capturesLate = 0;
  let bothWhitman: number | null = null;
  const seen = new Map<string, number>();
  let lateRepeats = 0, lateWindow = 0;
  while (!s.winner && turns < MAX_TURNS) {
    const pl = s.turn, opp = other(pl);
    if (s.realmProgress[pl].currentRealmStep >= 3 && Math.random() < 0.25) {
      const t = botProposeTrade(s, pl);
      if (t) {
        s = reducer(s, { type: "SEND_TRADE_OFFER", player: pl, offer: t.offer, want: t.want } as never);
        if (s.pendingTrade) {
          s = botAnswersTrade(levels[opp], s, opp) === "accept"
            ? reducer(s, { type: "ACCEPT_TRADE_OFFER", by: opp } as never)
            : reducer(s, { type: "REFUSE_TRADE_OFFER", by: opp } as never);
        }
      }
    }
    s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
    const myBefore = prog(s, pl), oppBefore = prog(s, opp);
    const choice = chooseBotMove(s, pl, levels[pl]);
    if (!choice) {
      s = reducer(s, { type: "PASS_NO_MOVES", player: pl } as never);
    } else {
      // ¿La jugada elegida le hace perder progreso? ¿Había otra que no?
      const rolled = s;
      if (choice.action.kind === "dharma777") dharma++;
      s = applyBotAction(rolled, pl, choice.action);
      if (prog(s, pl) < myBefore) {
        const alt = getAllLegalMoves(rolled, pl).some((m) => prog(applyLegalMove(rolled, pl, m), pl) >= myBefore);
        if (alt) { dropsOwnChosen++; if (levels[pl] === "easy") chosenEasy++; else chosenNormal++; } else dropsOwnForced++;
      }
      if (prog(s, opp) < oppBefore) dropsByCapture++;
    }
    turns++;
    if (bothWhitman == null && PLAYERS.every((p) => s.realmProgress[p].currentRealmStep >= 6)) bothWhitman = turns;
    const best = Math.max(prog(s, "P1"), prog(s, "P2"));
    if (best >= 5) { turnsAt5++; if (firstAt5 == null) firstAt5 = turns; }
    if (bothWhitman != null) {
      lateWindow++;
      const h = hash(s);
      if (seen.has(h)) lateRepeats++;
      seen.set(h, turns);
    }
  }
  // capturas tardías: aproximación por caídas de progreso del rival ya contadas
  capturesLate = dropsByCapture;
  const leader: PlayerId = prog(s, "P1") >= prog(s, "P2") ? "P1" : "P2";
  return {
    won: !!s.winner, turns,
    maxProg: Math.max(prog(s, "P1"), prog(s, "P2")),
    firstAt5, turnsAt5, dropsOwnForced, dropsOwnChosen, chosenNormal, chosenEasy, dropsByCapture,
    lost: lostLotus(s, "P1") + lostLotus(s, "P2"),
    inHumansEnd: inHumans(s, leader), leaderProgEnd: prog(s, leader),
    dharma, repeatRatioLate: lateWindow ? lateRepeats / lateWindow : 0, capturesLate, lateWindow, bothWhitman,
  };
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "—");

it("diagnóstico de partidas que no terminan", () => {
  const levels: Record<PlayerId, BotLevel> = { P1: "normal", P2: "easy" };
  const paces: Pace[] = [
    { name: "ACTUAL (Génesis, 6/7)", brunoAtStart: false },
    { name: "Bruno ya + 3/4", brunoAtStart: true, pace: { early: 3, late: 4 } },
  ];
  for (const pace of paces) {
    const rs = Array.from({ length: N }, () => play(pace, levels));
    for (const [label, g] of [["TERMINAN", rs.filter((r) => r.won)], ["NO TERMINAN", rs.filter((r) => !r.won)]] as const) {
      out(`\n${pace.name} — ${label}: ${g.length}/${N}\n`);
      if (!g.length) continue;
      out(`  llegaron a 5/6 alguna vez: ${g.filter((r) => r.firstAt5 != null).length}/${g.length}; turnos en 5/6 (media): ${f1(avg(g.map((r) => r.turnsAt5)))}\n`);
      out(`  ambos con Whitman en el turno (media): ${f1(avg(g.map((r) => r.bothWhitman ?? NaN).filter(Number.isFinite)))}\n`);
      out(`  pérdidas de progreso por partida — jugada propia OBLIGADA: ${f1(avg(g.map((r) => r.dropsOwnForced)))} · propia ELEGIDA (había otra): ${f1(avg(g.map((r) => r.dropsOwnChosen)))} [bot normal ${f1(avg(g.map((r) => r.chosenNormal)))} / fácil ${f1(avg(g.map((r) => r.chosenEasy)))}] · por captura rival: ${f1(avg(g.map((r) => r.dropsByCapture)))}\n`);
      out(`  al final: Avatares sin loto ya capturados (ambos jugadores): ${f1(avg(g.map((r) => r.lost)))} · líder con ${f1(avg(g.map((r) => r.leaderProgEnd)))} lotos en Humanos y ${f1(avg(g.map((r) => r.inHumansEnd)))} fichas en Humanos\n`);
      out(`  Dharma 777 usados: ${f1(avg(g.map((r) => r.dharma)))} · estados repetidos tras Whitman: ${f1(100 * avg(g.map((r) => r.repeatRatioLate)))}%\n`);
    }
  }
}, 3_600_000);

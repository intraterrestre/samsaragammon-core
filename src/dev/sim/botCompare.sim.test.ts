// 5 dic 2026 — premortem: bot V1 (congelado) contra bot V2 (mejorado), con
// distintos ritmos de nacimiento y las MISMAS semillas aleatorias.
// No cambia ninguna regla ni probabilidad del juego.
//
// Uso (una configuración por proceso; escribe una línea JSON por partida):
//   SIM_BOT=v2 SIM_PACE=3/4 SIM_N=100 SIM_OUT=/ruta/salida.jsonl \
//     npx vitest run src/dev/sim/botCompare.sim.test.ts
// SIM_PACE: "actual" (Génesis + 6/7) o "early/late" con Bruno desde el inicio.
import { it, beforeAll, afterAll } from "vitest";
import { reducer } from "../../game/state/reducer";
import { initialState } from "../../game/state/state";
import * as V2 from "../../game/bot/buddhaBot";
import * as V1 from "../../game/bot/buddhaBotV1";
import { getAllLegalMoves } from "../../game/rules/legalMoves";
import type { GameState, PlayerId } from "../../game/types";

const { appendFileSync } = (globalThis as any).process.getBuiltinModule("fs") as { appendFileSync: (p: string, d: string) => void };
const env = (globalThis as any).process.env as Record<string, string | undefined>;
const BOT = env.SIM_BOT === "v1" ? "v1" : "v2";
const PACE = env.SIM_PACE ?? "3/4";
const N = Number(env.SIM_N ?? 20);
const SEED0 = Number(env.SIM_SEED0 ?? 1000);
const OUT = env.SIM_OUT ?? "/dev/stdout";
const MAX_TURNS = 900;
// SIM_LEVELS="normal,easy" (por defecto) o "normal,normal" (el Buddha único).
const [L1, L2] = (env.SIM_LEVELS ?? "normal,easy").split(",") as V2.BotLevel[];
const LEVELS: Record<PlayerId, V2.BotLevel> = { P1: L1, P2: L2 };
const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

const orig = { log: console.log, warn: console.warn, info: console.info, random: Math.random };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; console.info = () => {}; });
afterAll(() => { Object.assign(console, { log: orig.log, warn: orig.warn, info: orig.info }); Math.random = orig.random; });

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function start(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "cmp" } as GameState;
  s = reducer(s, { type: "SET_TUTORIAL_MODE", on: true } as never);
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  if (PACE !== "actual") {
    const [early, late] = PACE.split("/").map(Number);
    s = reducer(s, { type: "SET_FLOW_START", pace: { early, late } } as never);
  }
  return s;
}

const prog = V2.formationProgress;

function play(seed: number) {
  Math.random = mulberry32(seed);
  const bot = BOT === "v1" ? V1 : V2;
  let s = start();
  let turns = 0, firstAt5: number | null = null;
  let dropsForced = 0, dropsChosen = 0, dropsCapture = 0;
  const f = { tradable: 0, proposed: 0, accepted: 0, refused: 0 };
  const k666 = { opp: 0, requested: 0, won: 0, lost: 0 };
  const k777 = { opp: 0, used: 0 };
  const lastProposal: Record<PlayerId, number> = { P1: -99, P2: -99 };
  const refused: Record<PlayerId, Set<string>> = { P1: new Set(), P2: new Set() };

  while (!s.winner && turns < MAX_TURNS) {
    const pl = s.turn, opp = other(pl);

    // Respuestas pendientes del rival, en su turno (como en la app).
    if (s.pendingTrade && s.pendingTrade.fromPlayer !== pl) {
      const t = s.pendingTrade;
      if (bot.botAnswersTrade(LEVELS[pl], s, pl) === "accept") {
        s = reducer(s, { type: "ACCEPT_TRADE_OFFER", by: pl } as never); f.accepted++;
      } else {
        s = reducer(s, { type: "REFUSE_TRADE_OFFER", by: pl } as never); f.refused++;
        refused[t.fromPlayer].add(`${t.offer}|${t.want}`);
      }
    }
    if (s.pendingSnakeBet && s.pendingSnakeBet.byPlayer !== pl) {
      s = reducer(s, { type: "ACCEPT_SNAKE_BET", by: pl } as never);
    }

    // Fandango: misma cadencia que la app (como mucho 1 cada 3 turnos propios).
    if (!s.pendingTrade) {
      const prop = bot.botProposeTrade(s, pl, refused[pl]);
      if (prop) {
        f.tradable++;
        if (s.turnIndex - lastProposal[pl] >= 6) {
          lastProposal[pl] = s.turnIndex;
          s = reducer(s, { type: "SEND_TRADE_OFFER", player: pl, offer: prop.offer, want: prop.want } as never);
          if (s.pendingTrade) f.proposed++;
        }
      }
    }

    // 666: oportunidad (consulta pura) y uso (solo V2 sabe pedirlo).
    if (V2.snakeBetOpportunity(s, pl)) {
      k666.opp++;
      if (BOT === "v2") {
        const want = V2.botWantsSnakeBet(s, pl, LEVELS[pl]);
        if (want) {
          s = reducer(s, { type: "REQUEST_SNAKE_BET", player: pl, targetAvatar: want.targetAvatar, stake: want.stake } as never);
          if (s.pendingSnakeBet) k666.requested++;
        }
      }
    }

    const betBefore = s.snakeBet;
    s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
    const myBefore = prog(s, pl), oppBefore = prog(s, opp);
    const actions = bot.getBotActions(s, pl);
    if (actions.some((a) => a.kind === "dharma777")) k777.opp++;
    const choice = bot.chooseBotMove(s, pl, LEVELS[pl]);
    if (!choice) {
      s = reducer(s, { type: "PASS_NO_MOVES", player: pl } as never);
    } else {
      const rolled = s;
      if (choice.action.kind === "dharma777") k777.used++;
      s = bot.applyBotAction(rolled, pl, choice.action as never);
      if (prog(s, pl) < myBefore) {
        const alt = getAllLegalMoves(rolled, pl).some((m) => prog(V2.applyLegalMove(rolled, pl, m), pl) >= myBefore);
        if (alt) dropsChosen++; else dropsForced++;
      }
      if (prog(s, opp) < oppBefore) dropsCapture++;
    }
    // Cierre de una apuesta 666 (ganada si el objetivo ya tiene loto).
    const bet = betBefore ?? s.snakeBet;
    if (bet && betBefore && !s.snakeBet) {
      if (s.consolidatedAvatars[bet.byPlayer]?.[bet.targetAvatar]) k666.won++; else k666.lost++;
    }
    turns++;
    if (firstAt5 == null && Math.max(prog(s, "P1"), prog(s, "P2")) >= 5) firstAt5 = turns;
  }
  return {
    bot: BOT, pace: PACE, seed, won: !!s.winner, winner: s.winner ?? null, turns, firstAt5,
    endgame: s.winner && firstAt5 != null ? turns - firstAt5 : null,
    dropsForced, dropsChosen, dropsCapture, f, k666, k777,
  };
}

it(`bot ${BOT} ritmo ${PACE}`, () => {
  for (let i = 0; i < N; i++) appendFileSync(OUT, JSON.stringify(play(SEED0 + i)) + "\n");
}, 7_200_000);

// 5 dic 2026 — premortem: autopsia del tramo final (5/6 → Nirvana) entre
// dos Buddhas (bot V2, nivel normal). Mismas semillas que botCompare, así
// que reproduce las mismas partidas y añade instrumentación lance a lance.
// No cambia ninguna regla ni probabilidad: solo observa.
//
//   SIM_N=50 SIM_SEED0=1000 SIM_OUT=/ruta/autopsia.jsonl \
//     npx vitest run src/dev/sim/endgameAutopsy.sim.test.ts
import { it, beforeAll, afterAll } from "vitest";
import { reducer } from "../../game/state/reducer";
import { initialState } from "../../game/state/state";
import * as V2 from "../../game/bot/buddhaBot";
import { getAllLegalMoves } from "../../game/rules/legalMoves";
import { canonicalRealmFromPos, realmFromPos } from "../../UI/realm";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind } from "../../game/types";

const { appendFileSync } = (globalThis as any).process.getBuiltinModule("fs") as { appendFileSync: (p: string, d: string) => void };
const env = (globalThis as any).process.env as Record<string, string | undefined>;
const PACE = env.SIM_PACE ?? "3/4";
// 6 dic 2026 — variante de reglas opcional (mismos nombres que ruleVariants):
// SIM_VARIANT=origen → { d777HomeRealm: true }, libre → { d777AnyRealm: true }.
const VARIANT = env.SIM_VARIANT ?? "clasico";
const VARIANT_RULES: Record<string, object | undefined> = {
  clasico: undefined, origen: { d777HomeRealm: true }, libre: { d777AnyRealm: true },
};
const N = Number(env.SIM_N ?? 10);
const SEED0 = Number(env.SIM_SEED0 ?? 1000);
const OUT = env.SIM_OUT ?? "/dev/stdout";
const MAX_TURNS = 900;
const LEVELS: Record<PlayerId, V2.BotLevel> = { P1: "normal", P2: "normal" };
const PLAYERS: PlayerId[] = ["P1", "P2"];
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
  let s = { ...initialState, gameStartedAt: 1, gameId: "autopsy" } as GameState;
  s = reducer(s, { type: "SET_TUTORIAL_MODE", on: true } as never);
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  if (PACE !== "actual") {
    const [early, late] = PACE.split("/").map(Number);
    s = reducer(s, { type: "SET_FLOW_START", pace: { early, late } } as never);
  }
  const rv = VARIANT_RULES[VARIANT];
  return rv ? ({ ...s, ruleVariants: rv } as GameState) : s;
}

const prog = V2.formationProgress;
const isHuman = (pos: number) => realmFromPos(pos) === "HUMAN";
const fulfilled = (s: GameState, p: PlayerId, k: RealmPieceKind) => {
  const a = s.realmPieces[p]?.[k];
  return !!a && a.unlocked && !a.inLimbo && isHuman(a.pos) && !!s.consolidatedAvatars[p]?.[k];
};
function inMara(s: GameState): number {
  let n = 0;
  for (const pl of PLAYERS) {
    for (const x of Object.values(s.pieces[pl] ?? {})) if (x && (x as any).inLimbo) n++;
    for (const x of Object.values(s.realmPieces[pl] ?? {})) if (x && (x as any).unlocked && (x as any).inLimbo) n++;
  }
  return n;
}
function lotusCount(s: GameState): number {
  return PLAYERS.reduce((n, p) => n + Object.values(s.consolidatedAvatars[p] ?? {}).filter(Boolean).length, 0);
}
// Categoría del Avatar que falta cuando el jugador está en 5/6.
function missingCategory(s: GameState, p: PlayerId): { cat: string; realm: string } | null {
  const k = REALM_PIECE_ORDER.find((kk) => !fulfilled(s, p, kk));
  if (!k) return null;
  const a = s.realmPieces[p]?.[k];
  if (!a?.unlocked) return { cat: "sin nacer", realm: "-" };
  const lotus = !!s.consolidatedAvatars[p]?.[k];
  if (a.inLimbo) return { cat: lotus ? "Mara (con loto)" : a.everCaptured ? "Mara (sin loto, capturado)" : "Mara", realm: "mara" };
  const realm = canonicalRealmFromPos(a.pos) as string;
  if (isHuman(a.pos)) return { cat: "en Humanos sin loto (necesita 666/777)", realm };
  if (lotus) return { cat: "fuera con loto (solo debe entrar)", realm };
  if (a.everCaptured) return { cat: "fuera sin loto, capturado (entrar + 666/777)", realm };
  return { cat: "fuera sin loto, limpio (entrar le da loto)", realm };
}
function stackedShare(s: GameState, p: PlayerId): number {
  const ks = REALM_PIECE_ORDER.filter((k) => fulfilled(s, p, k));
  if (!ks.length) return NaN;
  const pos = ks.map((k) => s.realmPieces[p]![k]!.pos);
  return ks.filter((_, i) => pos.filter((x) => x === pos[i]).length >= 2).length / ks.length;
}

// Las comprobaciones hipotéticas usan su propio azar: así observar no
// cambia el curso de la partida.
const altRng = mulberry32(424242);
function quiet<T>(fn: () => T): T {
  const r = Math.random; Math.random = altRng;
  try { return fn(); } finally { Math.random = r; }
}

function play(seed: number) {
  Math.random = mulberry32(seed);
  let s = start();
  let turns = 0;
  let firstAt5Any: number | null = null;
  const firstAt5: Record<PlayerId, number | null> = { P1: null, P2: null };
  const R = {
    regress5: { capture: 0, ownForced: 0, ownBest: 0 },
    turnsAt5: 0, turnsEndgameBelow5: 0,
    missing: {} as Record<string, number>, missingRealm: {} as Record<string, number>,
    fulfilledCaptured: 0, fulfilledCapturedInEndgame: 0,
    stackedShareSum: 0, stackedShareN: 0,
    k666: { oppAt5: 0, requestedAt5: 0, betTurns: 0, betTurnsWithWin: 0, won: 0, lost: 0, oppTotal: 0 },
    k777: { opp: 0, oppAt5: 0, oppWouldWin: 0, used: 0, usedAt5: 0, notUsedChoseCapture: 0, eligibleTurnsAt5: 0 },
    // 6 dic 2026 — qué pasa DENTRO del tramo final (desde el primer 5/6).
    endEv: { captures: 0, trades: 0, tradesAccepted: 0, nidanas: 0, bets: 0, betsWon: 0, d777: 0, lotus: 0, leadChanges: 0, regress: 0, events: 0 },
    preEv: { captures: 0, trades: 0, tradesAccepted: 0, nidanas: 0, bets: 0, betsWon: 0, d777: 0, lotus: 0, leadChanges: 0, regress: 0, events: 0 },
    events: 0, longestDead: 0, deadTurns10: 0, endgameTurns: 0, endgameDead10: 0, longestDeadEndgame: 0,
  };
  const lastProposal: Record<PlayerId, number> = { P1: -99, P2: -99 };
  const lastBet: Record<PlayerId, number> = { P1: -99, P2: -99 };
  let dead = 0, deadEnd = 0;
  const deadRun: number[] = [];

  while (!s.winner && turns < MAX_TURNS) {
    const pl = s.turn, opp = other(pl);
    let event = false;

    if (s.pendingTrade && s.pendingTrade.fromPlayer !== pl) {
      const acc = V2.botAnswersTrade(LEVELS[pl], s, pl) === "accept";
      s = acc
        ? reducer(s, { type: "ACCEPT_TRADE_OFFER", by: pl } as never)
        : reducer(s, { type: "REFUSE_TRADE_OFFER", by: pl } as never);
      if (acc) (firstAt5Any != null ? R.endEv : R.preEv).tradesAccepted++;
      event = true;
    }
    if (s.pendingSnakeBet && s.pendingSnakeBet.byPlayer !== pl) {
      s = reducer(s, { type: "ACCEPT_SNAKE_BET", by: pl } as never);
      event = true;
    }
    if (!s.pendingTrade && s.turnIndex - lastProposal[pl] >= 6) {
      const prop = V2.botProposeTrade(s, pl);
      if (prop) {
        lastProposal[pl] = s.turnIndex;
        s = reducer(s, { type: "SEND_TRADE_OFFER", player: pl, offer: prop.offer, want: prop.want } as never);
        event = true; (firstAt5Any != null ? R.endEv : R.preEv).trades++;
      }
    }
    // 666 con la misma cadencia que la app (1 cada 3 turnos propios).
    const at5 = prog(s, pl) === 5;
    if (quiet(() => V2.snakeBetOpportunity(s, pl))) {
      R.k666.oppTotal++;
      if (at5) R.k666.oppAt5++;
      if (s.turnIndex - lastBet[pl] >= 6) {
        const want = V2.botWantsSnakeBet(s, pl, LEVELS[pl]);
        if (want) {
          s = reducer(s, { type: "REQUEST_SNAKE_BET", player: pl, targetAvatar: want.targetAvatar, stake: want.stake } as never);
          if (s.pendingSnakeBet) { lastBet[pl] = s.turnIndex; event = true; if (at5) R.k666.requestedAt5++; (firstAt5Any != null ? R.endEv : R.preEv).bets++; }
        }
      }
    }
    if (at5) {
      // ¿Tiene en Humanos un Avatar propio sin loto (candidato a 777)?
      const eligible = REALM_PIECE_ORDER.some((k) => {
        const a = s.realmPieces[pl]?.[k];
        return a?.unlocked && !a.inLimbo && isHuman(a.pos) && !s.consolidatedAvatars[pl]?.[k];
      });
      if (eligible) R.k777.eligibleTurnsAt5++;
    }

    const betBefore = s.snakeBet;
    const maraBefore = inMara(s), lotusBefore = lotusCount(s);
    const nidBefore = PLAYERS.reduce((n, p) => n + Object.values(s.avatarNidana[p] ?? {}).filter(Boolean).length, 0);
    const PH = firstAt5Any != null ? R.endEv : R.preEv;
    const leadBefore = Math.sign(prog(s, "P1") - prog(s, "P2"));
    const stepBefore = s.realmProgress.P1.currentRealmStep + s.realmProgress.P2.currentRealmStep;
    s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
    const myBefore = prog(s, pl), oppBefore = prog(s, opp);
    const fulfilledOppBefore = REALM_PIECE_ORDER.filter((k) => fulfilled(s, opp, k));

    // Apuesta viva del jugador en turno: ¿existe alguna jugada que la gane?
    if (s.snakeBet && s.snakeBet.byPlayer === pl) {
      R.k666.betTurns++;
      const bet = s.snakeBet;
      const wins = quiet(() => getAllLegalMoves(s, pl).some((m) => {
        const after = V2.applyLegalMove(s, pl, m);
        return !!after.consolidatedAvatars[pl]?.[bet.targetAvatar];
      }));
      if (wins) R.k666.betTurnsWithWin++;
    }

    const actions = V2.getBotActions(s, pl);
    const dharmas = actions.filter((a) => a.kind === "dharma777");
    if (dharmas.length) {
      R.k777.opp++;
      if (myBefore === 5) R.k777.oppAt5++;
      if (quiet(() => dharmas.some((a) => V2.applyBotAction(s, pl, a).winner === pl))) R.k777.oppWouldWin++;
    }
    const choice = V2.chooseBotMove(s, pl, LEVELS[pl]);
    if (!choice) {
      s = reducer(s, { type: "PASS_NO_MOVES", player: pl } as never);
    } else {
      const rolled = s;
      if (choice.action.kind === "dharma777") { R.k777.used++; PH.d777++; if (myBefore === 5) R.k777.usedAt5++; event = true; }
      else if (dharmas.length) R.k777.notUsedChoseCapture++;
      s = V2.applyBotAction(rolled, pl, choice.action);
      const myAfter = prog(s, pl);
      if (myBefore >= 5 && myAfter <= 4) {
        const alt = quiet(() => getAllLegalMoves(rolled, pl).some((m) => prog(V2.applyLegalMove(rolled, pl, m), pl) >= myBefore));
        if (alt) R.regress5.ownBest++; else R.regress5.ownForced++;
      }
      if (oppBefore >= 5 && prog(s, opp) <= 4) R.regress5.capture++;
      // ¿Capturé un Avatar rival que ya había cumplido (loto + Humanos)?
      const lost = fulfilledOppBefore.filter((k) => s.realmPieces[opp]?.[k]?.inLimbo).length;
      R.fulfilledCaptured += lost;
      if (firstAt5[opp] != null) R.fulfilledCapturedInEndgame += lost;
    }

    // Cierre de apuesta.
    if (betBefore && !s.snakeBet) {
      if (s.consolidatedAvatars[betBefore.byPlayer]?.[betBefore.targetAvatar]) { R.k666.won++; PH.betsWon++; } else R.k666.lost++;
      event = true;
    }
    if (inMara(s) > maraBefore) PH.captures += inMara(s) - maraBefore;
    if (lotusCount(s) > lotusBefore) PH.lotus += lotusCount(s) - lotusBefore;
    const nidAfter = PLAYERS.reduce((n, p) => n + Object.values(s.avatarNidana[p] ?? {}).filter(Boolean).length, 0);
    if (nidAfter > nidBefore) PH.nidanas += nidAfter - nidBefore;
    const leadAfter = Math.sign(prog(s, "P1") - prog(s, "P2"));
    if (leadBefore !== 0 && leadAfter !== 0 && leadAfter !== leadBefore) PH.leadChanges++;
    if ((myBefore >= 5 && prog(s, pl) <= 4) || (oppBefore >= 5 && prog(s, opp) <= 4)) PH.regress++;
    if (inMara(s) > maraBefore || lotusCount(s) !== lotusBefore) event = true;
    if (s.realmProgress.P1.currentRealmStep + s.realmProgress.P2.currentRealmStep !== stepBefore) event = true;
    if (prog(s, pl) !== myBefore || prog(s, opp) !== oppBefore) event = true;

    turns++;
    for (const p of PLAYERS) if (firstAt5[p] == null && prog(s, p) >= 5) firstAt5[p] = turns;
    if (firstAt5Any == null && (firstAt5.P1 != null || firstAt5.P2 != null)) firstAt5Any = turns;

    // Tramo final: cuenta por jugador que ya llegó alguna vez a 5/6.
    for (const p of PLAYERS) {
      if (firstAt5[p] == null) continue;
      if (prog(s, p) === 5) {
        R.turnsAt5++;
        const m = missingCategory(s, p);
        if (m) { R.missing[m.cat] = (R.missing[m.cat] ?? 0) + 1; R.missingRealm[m.realm] = (R.missingRealm[m.realm] ?? 0) + 1; }
      } else if (prog(s, p) < 5) R.turnsEndgameBelow5++;
      const sh = stackedShare(s, p);
      if (Number.isFinite(sh)) { R.stackedShareSum += sh; R.stackedShareN++; }
    }

    // Lances muertos (sin progreso ni acontecimiento).
    const inEnd = firstAt5Any != null;
    if (inEnd) R.endgameTurns++;
    if (event) {
      R.events++; PH.events++;
      if (dead >= 10) deadRun.push(dead);
      dead = 0; deadEnd = 0;
    } else {
      dead++; if (dead === 10) R.deadTurns10 += 10; else if (dead > 10) R.deadTurns10++;
      R.longestDead = Math.max(R.longestDead, dead);
      if (inEnd) {
        deadEnd++;
        if (deadEnd === 10) R.endgameDead10 += 10; else if (deadEnd > 10) R.endgameDead10++;
        R.longestDeadEndgame = Math.max(R.longestDeadEndgame, deadEnd);
      }
    }
  }
  return {
    variant: VARIANT, seed, won: !!s.winner, winner: s.winner ?? null, turns, firstAt5Any, firstAt5,
    endFrac: firstAt5Any != null ? (turns - firstAt5Any) / turns : null,
    ...R,
  };
}

it(`autopsia ${PACE}`, () => {
  for (let i = 0; i < N; i++) appendFileSync(OUT, JSON.stringify(play(SEED0 + i)) + "\n");
}, 7_200_000);

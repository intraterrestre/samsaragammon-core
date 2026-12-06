// 5 dic 2026 — premortem: variantes MÍNIMAS de mecánicas existentes (666,
// 777, escudo de Nidana, obligación de mover) contra las reglas actuales.
// Buddha V2 contra Buddha V2, ritmo 3/4, semillas 1000-1099.
// Las variantes viven en state.ruleVariants: el juego público nunca las activa.
//
//   SIM_VARIANT=control SIM_N=100 SIM_OUT=/ruta/x.jsonl \
//     npx vitest run src/dev/sim/ruleVariants.sim.test.ts
import { it, beforeAll, afterAll } from "vitest";
import { reducer } from "../../game/state/reducer";
import { initialState } from "../../game/state/state";
import * as V2 from "../../game/bot/buddhaBot";
import { getAllLegalMoves } from "../../game/rules/legalMoves";
import { realmFromPos } from "../../UI/realm";
import { nidanaLinkLows } from "../../game/rules/nidanaLink";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind, type RuleVariants } from "../../game/types";

const { appendFileSync } = (globalThis as any).process.getBuiltinModule("fs") as { appendFileSync: (p: string, d: string) => void };
const env = (globalThis as any).process.env as Record<string, string | undefined>;
const VARIANT = env.SIM_VARIANT ?? "control";
const N = Number(env.SIM_N ?? 10);
const SEED0 = Number(env.SIM_SEED0 ?? 1000);
const OUT = env.SIM_OUT ?? "/dev/stdout";
const MAX_TURNS = 900;
const LEVELS: Record<PlayerId, V2.BotLevel> = { P1: "normal", P2: "normal" };
const PLAYERS: PlayerId[] = ["P1", "P2"];
const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

export const VARIANTS: Record<string, RuleVariants | undefined> = {
  control: undefined,
  pase: { passToKeepFormation: true },
  "666-6turnos": { bet666Rounds: 6 },
  "666-cualquiera": { bet666AnyCapture: true },
  "777-sinWhitman": { d777NoWhitman: true },
  "777-cualquierReino": { d777AnyRealm: true },
  "777-lotoFuera": { d777TargetAnywhere: true },
  "nidana-quedaEnHumanos": { shieldKeepsHumans: true },
  // 5 dic 2026, tarde — tanda «perdón»:
  "777-libre": { d777AnyRealm: true },
  "777-libre+666-cualquiera": { d777AnyRealm: true, bet666AnyCapture: true },
  "777-reinoDeOrigen": { d777HomeRealm: true },
  "777-libre-unaVez": { d777AnyRealm: true, d777OncePerAvatar: true },
  // 6 dic 2026 (noche) — tanda «último loto», todas sobre perdón de origen:
  "A-origen": { d777HomeRealm: true },
  "B-origen+666final": { d777HomeRealm: true, final666: true },
  "C-origen+777final": { d777HomeRealm: true, final777: true },
  "D2-origen+nidanas2": { d777HomeRealm: true, nidanaRedeem: 2 },
  "D3-origen+nidanas3": { d777HomeRealm: true, nidanaRedeem: 3 },
  "BD3-origen+666final+nidanas3": { d777HomeRealm: true, final666: true, nidanaRedeem: 3 },
  "BD3f-origen+666final+nidanas3en5": { d777HomeRealm: true, final666: true, nidanaRedeem: 3, nidanaRedeemAt5Only: true },
};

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
const altRng = mulberry32(424242);
function quiet<T>(fn: () => T): T {
  const r = Math.random; Math.random = altRng;
  try { return fn(); } finally { Math.random = r; }
}

function start(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "variants" } as GameState;
  s = reducer(s, { type: "SET_TUTORIAL_MODE", on: true } as never);
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  s = reducer(s, { type: "SET_FLOW_START", pace: { early: 3, late: 4 } } as never);
  return VARIANTS[VARIANT] ? { ...s, ruleVariants: VARIANTS[VARIANT] } : s;
}

const prog = V2.formationProgress;
const isHuman = (pos: number) => realmFromPos(pos) === "HUMAN";
const fulfilled = (s: GameState, p: PlayerId, k: RealmPieceKind) => {
  const a = s.realmPieces[p]?.[k];
  return !!a && a.unlocked && !a.inLimbo && isHuman(a.pos) && !!s.consolidatedAvatars[p]?.[k];
};
const avatarsInMara = (s: GameState) =>
  PLAYERS.reduce((n, p) => n + REALM_PIECE_ORDER.filter((k) => s.realmPieces[p]?.[k]?.unlocked && s.realmPieces[p]?.[k]?.inLimbo).length, 0);
const lotusCount = (s: GameState) =>
  PLAYERS.reduce((n, p) => n + Object.values(s.consolidatedAvatars[p] ?? {}).filter(Boolean).length, 0);

function play(seed: number) {
  Math.random = mulberry32(seed);
  let s = start();
  let turns = 0;
  const firstAt5: Record<PlayerId, number | null> = { P1: null, P2: null };
  const R = {
    regress5: 0, regressCapture: 0, regressForced: 0, passes: 0,
    avatarCaptures: 0, fulfilledCaptured: 0, shieldSaves: 0,
    bet: { requested: 0, won: 0, lost: 0 }, d777: { opp: 0, used: 0, usedWin: 0 },
    trades: 0, events: 0, longestDead: 0, dead10: 0, leadChanges: 0,
    // Riqueza: lo que un jugador llega a experimentar antes del final.
    tradesAccepted: 0, tradesRefused: 0, buddhaOffers: 0, jesus: 0,
    nidanaPickups: 0, linkTurns: 0, linkMaraShort: 0, betsWon: 0, redeems: 0, redeemWins: 0,
    seen: {} as Record<string, boolean>,
  };
  const snakeStreak: Record<PlayerId, number> = { P1: 0, P2: 0 };
  const nidanasHeld = (st: GameState) =>
    PLAYERS.reduce((n, p) => n + Object.values(st.avatarNidana[p] ?? {}).filter(Boolean).length, 0);
  const lastProposal: Record<PlayerId, number> = { P1: -99, P2: -99 };
  const lastBet: Record<PlayerId, number> = { P1: -99, P2: -99 };
  let dead = 0;
  let leader: PlayerId | null = null;

  while (!s.winner && turns < MAX_TURNS) {
    const pl = s.turn, opp = other(pl);
    let event = false;
    if (s.pendingTrade && s.pendingTrade.fromPlayer !== pl) {
      if (V2.botAnswersTrade(LEVELS[pl], s, pl) === "accept") {
        s = reducer(s, { type: "ACCEPT_TRADE_OFFER", by: pl } as never); R.tradesAccepted++; R.seen.fandango = true;
      } else {
        s = reducer(s, { type: "REFUSE_TRADE_OFFER", by: pl } as never); R.tradesRefused++;
      }
      event = true;
    }
    if (s.pendingSnakeBet && s.pendingSnakeBet.byPlayer !== pl) {
      s = reducer(s, { type: "ACCEPT_SNAKE_BET", by: pl } as never);
    }
    if (!s.pendingTrade && s.turnIndex - lastProposal[pl] >= 6) {
      const prop = V2.botProposeTrade(s, pl);
      if (prop) {
        lastProposal[pl] = s.turnIndex;
        s = reducer(s, { type: "SEND_TRADE_OFFER", player: pl, offer: prop.offer, want: prop.want } as never);
        R.trades++; event = true;
        // Ofertas que Buddha (negras) le haría a un humano: cada una es una
        // ocasión de contestar con una Señal del cielo si la rechaza.
        if (pl === "P2") R.buddhaOffers++;
      }
    }
    if (s.turnIndex - lastBet[pl] >= 6) {
      const want = V2.botWantsSnakeBet(s, pl, LEVELS[pl]);
      if (want) {
        s = reducer(s, { type: "REQUEST_SNAKE_BET", player: pl, targetAvatar: want.targetAvatar, stake: want.stake } as never);
        if (s.pendingSnakeBet) { lastBet[pl] = s.turnIndex; R.bet.requested++; event = true; }
      }
    }

    // Variante D: si puede pagar Nidanas por el loto de un Avatar propio
    // que está en Humanos sin loto, el bot lo hace (al empezar su turno).
    if (s.ruleVariants?.nidanaRedeem) {
      for (const k of REALM_PIECE_ORDER) {
        const a = s.realmPieces[pl]?.[k];
        if (a?.unlocked && !a.inLimbo && isHuman(a.pos) && !s.consolidatedAvatars[pl]?.[k]) {
          const before = s;
          s = reducer(s, { type: "REDEEM_LOTUS_NIDANAS", player: pl, avatar: k } as never);
          if (s !== before) { R.redeems++; R.seen.redime = true; event = true; if (s.winner === pl) R.redeemWins++; }
          break;
        }
      }
      if (s.winner) break;
    }
    const betBefore = s.snakeBet;
    const nidBefore = nidanasHeld(s);
    const tradedThisTurn = R.tradesAccepted;
    const maraBefore = avatarsInMara(s), lotusBefore = lotusCount(s);
    const stepBefore = s.realmProgress.P1.currentRealmStep + s.realmProgress.P2.currentRealmStep;
    s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
    const myBefore = prog(s, pl), oppBefore = prog(s, opp);
    const fulfilledOppBefore = REALM_PIECE_ORDER.filter((k) => fulfilled(s, opp, k));
    const oppNidanasBefore = Object.values(s.avatarNidana[opp] ?? {}).filter(Boolean).length;

    // Variante «pase»: si todas las jugadas reducirían mi 6/6, paso.
    let passed = false;
    if (s.ruleVariants?.passToKeepFormation && myBefore > 0) {
      const moves = getAllLegalMoves(s, pl);
      const allDrop = moves.length > 0 && quiet(() => moves.every((m) => prog(V2.applyLegalMove(s, pl, m), pl) < myBefore));
      if (allDrop) {
        s = reducer(s, { type: "PASS_NO_MOVES", player: pl, keepFormation: true } as never);
        passed = true; R.passes++;
      }
    }
    if (!passed) {
      const actions = V2.getBotActions(s, pl);
      if (actions.some((a) => a.kind === "dharma777")) R.d777.opp++;
      const choice = V2.chooseBotMove(s, pl, LEVELS[pl]);
      if (!choice) {
        s = reducer(s, { type: "PASS_NO_MOVES", player: pl } as never);
      } else {
        const rolled = s;
        s = V2.applyBotAction(rolled, pl, choice.action);
        if (choice.action.kind === "dharma777") { R.d777.used++; R.seen.d777 = true; if (s.winner === pl) R.d777.usedWin++; event = true; }
        // Jesús FBI: mismo jugador usa la Serpiente dos veces seguidas, desde Oriol (como GameShell).
        const usedSnake = s.lastMove?.player === pl && s.lastMove?.venomUsed === "snake";
        snakeStreak[pl] = usedSnake ? snakeStreak[pl] + 1 : 0;
        if (s.realmProgress[pl].currentRealmStep >= 3 && snakeStreak[pl] >= 2) { R.jesus++; R.seen.jesus = true; snakeStreak[pl] = 0; }
        if (myBefore >= 5 && prog(s, pl) <= 4) { R.regress5++; R.regressForced++; }
        const lost = fulfilledOppBefore.filter((k) => s.realmPieces[opp]?.[k]?.inLimbo).length;
        R.fulfilledCaptured += lost;
        if (oppBefore >= 5 && prog(s, opp) <= 4) { R.regress5++; R.regressCapture++; }
        const oppNidanasAfter = Object.values(s.avatarNidana[opp] ?? {}).filter(Boolean).length;
        if (oppNidanasAfter < oppNidanasBefore && avatarsInMara(s) === maraBefore) { R.shieldSaves++; R.seen.escudo = true; }
      }
    }
    if (avatarsInMara(s) > maraBefore) {
      R.avatarCaptures += avatarsInMara(s) - maraBefore; event = true; R.seen.captura = true;
      for (const p of PLAYERS) for (const k of REALM_PIECE_ORDER) {
        const a = s.realmPieces[p]?.[k];
        if (a?.inLimbo && a.maraLink != null && a.maraLevel === 4) { R.linkMaraShort++; R.seen.enlace = true; }
      }
    }
    if (R.tradesAccepted === tradedThisTurn && nidanasHeld(s) > nidBefore) { R.nidanaPickups += nidanasHeld(s) - nidBefore; R.seen.nidana = true; }
    for (const p of PLAYERS) if (nidanaLinkLows(s.avatarNidana[p]).length) { R.linkTurns++; break; }
    if (betBefore && !s.snakeBet) {
      R.seen.k666 = true;
      if (s.consolidatedAvatars[betBefore.byPlayer]?.[betBefore.targetAvatar]) R.bet.won++; else R.bet.lost++;
      event = true;
    }
    if (lotusCount(s) !== lotusBefore) event = true;
    if (s.realmProgress.P1.currentRealmStep + s.realmProgress.P2.currentRealmStep !== stepBefore) event = true;
    if (prog(s, pl) !== myBefore || prog(s, opp) !== oppBefore) event = true;

    turns++;
    for (const p of PLAYERS) if (firstAt5[p] == null && prog(s, p) >= 5) firstAt5[p] = turns;
    const a = prog(s, "P1"), b = prog(s, "P2");
    const lead: PlayerId | null = a > b ? "P1" : b > a ? "P2" : leader;
    if (leader && lead && lead !== leader) R.leadChanges++;
    leader = lead;
    if (event) { R.events++; dead = 0; }
    else { dead++; R.longestDead = Math.max(R.longestDead, dead); if (dead === 10) R.dead10 += 10; else if (dead > 10) R.dead10++; }
  }
  const firstAny = [firstAt5.P1, firstAt5.P2].filter((x): x is number => x != null);
  const first5 = firstAny.length ? Math.min(...firstAny) : null;
  const firstTo5: PlayerId | null = first5 == null ? null : firstAt5.P1 === first5 ? "P1" : "P2";
  const loser = s.winner ? other(s.winner as PlayerId) : null;
  return {
    variant: VARIANT, seed, won: !!s.winner, winner: s.winner ?? null, turns, first5,
    endgame: s.winner && first5 != null ? turns - first5 : null,
    winnerWasFirstTo5: s.winner ? s.winner === firstTo5 : null,
    loserProgress: loser ? prog(s, loser) : null,
    ...R,
    nidanasActivated: s.nidanasActivated.P1 + s.nidanasActivated.P2,
    variety: Object.keys(R.seen).length,
  };
}

it(`variante ${VARIANT}`, () => {
  for (let i = 0; i < N; i++) appendFileSync(OUT, JSON.stringify(play(SEED0 + i)) + "\n");
}, 7_200_000);

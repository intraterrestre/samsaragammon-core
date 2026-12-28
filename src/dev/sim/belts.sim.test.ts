// 19 dic 2026 — Samsara Matrix, fase 1: Bruno contra Bruno.
// Buddha V2 (normal) contra Buddha V2 con perfil de cinta. El 777 de
// referencia es el «libre» de hoy en local (no interviene en Bruno).
// Alterna quién sale primero (semillas pares: P1; impares: P2).
//
//   SIM_BELTS=bruno-base SIM_N=200 SIM_OUT=/ruta/x.jsonl \
//     npx vitest run src/dev/sim/belts.sim.test.ts
import { it, beforeAll, afterAll } from "vitest";
import { reducer } from "../../game/state/reducer";
import { initialState } from "../../game/state/state";
import * as V2 from "../../game/bot/buddhaBot";
import { BELTS, isDestination, presenceProgress as presenceOnly, venomsOf, type BeltProfile } from "../../game/belts/belts";
import { countNirvanaFormationProgress } from "../../game/victory/nirvana";
import { REALM_PIECE_ORDER, type GameState, type PlayerId } from "../../game/types";
// 28 dic 2026 — progreso según la cinta: presencia (Bruno, Margot) o Avatares
// con loto en Humanos (Oriol en adelante). Para las cintas de presencia es lo mismo.
const presenceProgress = (s: GameState, p: PlayerId) =>
  s.belts?.[p]?.victory === "presence" ? presenceOnly(s, p) : countNirvanaFormationProgress(s, p);

const { appendFileSync } = (globalThis as any).process.getBuiltinModule("fs") as { appendFileSync: (p: string, d: string) => void };
const env = (globalThis as any).process.env as Record<string, string | undefined>;
const CONFIG = env.SIM_BELTS ?? "bruno-base";
const N = Number(env.SIM_N ?? 10);
const SEED0 = Number(env.SIM_SEED0 ?? 1000);
const OUT = env.SIM_OUT ?? "/dev/stdout";
const MAX_PLIES = 600;
const LEVEL: V2.BotLevel = (env.SIM_LEVEL as V2.BotLevel) ?? "normal";
const PLAYERS: PlayerId[] = ["P1", "P2"];
// 25 dic 2026 — política de cada lado: SIM_POLICY=tactico | v2 | tactico:v2 (P1:P2).
const POL = (env.SIM_POLICY ?? "v2").split(":") as V2.BotPolicy[];
const POLICY: Record<PlayerId, V2.BotPolicy> = { P1: POL[0], P2: POL[1] ?? POL[0] };
// Sin perfil de cinta: el Flechazo de control (mismo arranque que la app).
const NO_BELTS = CONFIG === "flechazo";
// SIM_TACTIC='{"def":0.3}' — afinar pesos de la política táctica.
if (env.SIM_TACTIC) Object.assign(V2.TACTIC, JSON.parse(env.SIM_TACTIC));
const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

export const ORIOL_HB: BeltProfile = { ...BELTS.oriol, venomBackward: { pig: ["MIN"] }, backwardAvatars: ["hungry_ghost"] };
const CONFIGS: Record<string, { P1: BeltProfile; P2: BeltProfile }> = {
  "bruno-base": { P1: BELTS.bruno, P2: BELTS.bruno },
  "bruno-cochino": { P1: { ...BELTS.bruno, impulses: ["PIG"] }, P2: { ...BELTS.bruno, impulses: ["PIG"] } },
  // 20 dic 2026 — El Rayo de Bruno (experimental).
  "bruno-rayo": { P1: { ...BELTS.bruno, lightning: true }, P2: { ...BELTS.bruno, lightning: true } },
  // 22 dic 2026 — Federico (Bruno completo) contra Buddha-Margot.
  "bruno-vs-margot": { P1: { ...BELTS.bruno, impulses: ["PIG"], lightning: true }, P2: BELTS.margot },
  "margot-vs-bruno": { P1: BELTS.margot, P2: { ...BELTS.bruno, impulses: ["PIG"], lightning: true } },
  // 22 dic 2026 — idea de Federico: a Margot la comida por Bruno tarda 4 lances en Mara.
  "bruno-vs-margot4": { P1: { ...BELTS.bruno, impulses: ["PIG"], lightning: true }, P2: { ...BELTS.margot, maraRolls: 4 } },
  "margot4-vs-bruno": { P1: { ...BELTS.margot, maraRolls: 4 }, P2: { ...BELTS.bruno, impulses: ["PIG"], lightning: true } },
  "bruno-cochino-rayo": { P1: { ...BELTS.bruno, impulses: ["PIG"], lightning: true }, P2: { ...BELTS.bruno, impulses: ["PIG"], lightning: true } },
  // 23 dic 2026 — paso 1: Margot contra Margot, sin cambiar reglas; paso 2: más Mara.
  "margot-vs-margot": { P1: BELTS.margot, P2: BELTS.margot },
  "margot4-vs-margot4": { P1: { ...BELTS.margot, maraRolls: 4 }, P2: { ...BELTS.margot, maraRolls: 4 } },
  "margot5-vs-margot5": { P1: { ...BELTS.margot, maraRolls: 5 }, P2: { ...BELTS.margot, maraRolls: 5 } },
  "margot6-vs-margot6": { P1: { ...BELTS.margot, maraRolls: 6 }, P2: { ...BELTS.margot, maraRolls: 6 } },
  // 25 dic 2026 — hipótesis: Margot no renace en el morado (Bruno igual).
  "margotR-vs-bruno": { P1: { ...BELTS.margot, rebirthAvoidsDestination: true }, P2: { ...BELTS.bruno, impulses: ["PIG"], lightning: true } },
  "bruno-vs-margotR": { P1: { ...BELTS.bruno, impulses: ["PIG"], lightning: true }, P2: { ...BELTS.margot, rebirthAvoidsDestination: true } },
  // 25 dic 2026 — Venenos con dados propios (Margot). «claude»: Cochino A o B,
  // Serpiente A, B o A+B. «alt» (ChatGPT): Cochino como siempre, Serpiente solo A+B.
  "margotDc-vs-margotDc": { P1: { ...BELTS.margot, venomDice: { pig: ["A", "B"] } }, P2: { ...BELTS.margot, venomDice: { pig: ["A", "B"] } } },
  "margotDa-vs-margotDa": { P1: { ...BELTS.margot, venomDice: { snake: ["AB"] } }, P2: { ...BELTS.margot, venomDice: { snake: ["AB"] } } },
  "margotDc-vs-bruno": { P1: { ...BELTS.margot, venomDice: { pig: ["A", "B"] } }, P2: { ...BELTS.bruno, impulses: ["PIG"], lightning: true } },
  "margotDa-vs-bruno": { P1: { ...BELTS.margot, venomDice: { snake: ["AB"] } }, P2: { ...BELTS.bruno, impulses: ["PIG"], lightning: true } },
  "bruno-vs-margotDc": { P1: { ...BELTS.bruno, impulses: ["PIG"], lightning: true }, P2: { ...BELTS.margot, venomDice: { pig: ["A", "B"] } } },
  "bruno-vs-margotDa": { P1: { ...BELTS.bruno, impulses: ["PIG"], lightning: true }, P2: { ...BELTS.margot, venomDice: { snake: ["AB"] } } },
  // 27 dic 2026 — Rayo de Bruno contra Margot (Serpiente solo A+B, como juega Federico).
  //   rayo3: Rayo desde 3/6 · escudo1: Rayo desde 1/6 y protege la cueva · escudo3: idem desde 3/6.
  ...(() => {
    const M = { ...BELTS.margot, venomDice: { snake: ["AB" as const] } };
    const MHB: BeltProfile = { ...BELTS.margot, venomBackward: { pig: ["MIN"] }, backwardAvatars: ["hungry_ghost"] };
    const B = { ...BELTS.bruno, impulses: ["PIG" as const], lightning: true };
    const V: Record<string, BeltProfile> = {
      rayo5: B,
      rayo3: { ...B, lightningFrom: 3 },
      escudo1: { ...B, lightningFrom: 1, lightningShield: true },
      escudo3: { ...B, lightningFrom: 3, lightningShield: true },
      // 27 dic 2026 — Bruno puede retroceder con A o B (no con la suma).
      atras: { ...B, lightning: false, venomBackward: { pig: ["A", "B"] } },
      atrasRayo: { ...B, venomBackward: { pig: ["A", "B"] } },
      // 27 dic 2026 — retroceder solo con el dado menor / solo para caer en el negro. Sin Rayo.
      atrasMenor: { ...B, lightning: false, venomBackward: { pig: ["MIN"] } },
      atrasCasa: { ...B, lightning: false, venomBackward: { pig: ["A", "B"] }, backwardOnlyHome: true },
    };
    const out: Record<string, Record<PlayerId, BeltProfile>> = {};
    for (const [k, b] of Object.entries(V)) {
      out[`bruno_${k}-vs-margotDa`] = { P1: b, P2: M };
      out[`margotDa-vs-bruno_${k}`] = { P1: M, P2: b };
      out[`bruno_${k}-vs-bruno_${k}`] = { P1: b, P2: b };
      // 27 dic 2026 — Homo Holográfico: el Bruno de Margot conserva el retroceso (dado menor).
      out[`bruno_${k}-vs-margotHB`] = { P1: b, P2: MHB };
      out[`margotHB-vs-bruno_${k}`] = { P1: MHB, P2: b };
      // Margot de siempre (sin variante de dados).
      out[`bruno_${k}-vs-margot`] = { P1: b, P2: BELTS.margot };
      out[`margot-vs-bruno_${k}`] = { P1: BELTS.margot, P2: b };
    }
    out["margotHB-vs-margotHB"] = { P1: MHB, P2: MHB };
    return out;
  })(),
  // 28 dic 2026 — cinta de Oriol (sistema completo, destino Humanos con loto),
  // con el Bruno interior que conserva el retroceso con el dado menor.
  "oriol-vs-oriol": { P1: ORIOL_HB, P2: ORIOL_HB },
  "oriol0-vs-oriol0": { P1: BELTS.oriol, P2: BELTS.oriol },
  "bruno-regreso": { P1: { ...BELTS.bruno, rebirthAvoidsDestination: true }, P2: { ...BELTS.bruno, rebirthAvoidsDestination: true } },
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

function start(first: PlayerId): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "belts" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  if (!NO_BELTS) s = reducer(s, { type: "SET_BELT_GAME", profiles: CONFIGS[CONFIG] } as never);
  return { ...s, ruleVariants: { d777AnyRealm: true }, turn: first };
}

const inMara = (s: GameState, p: PlayerId) =>
  REALM_PIECE_ORDER.filter((k) => s.realmPieces[p]?.[k]?.inLimbo).length;
const squares = (s: GameState, p: PlayerId) =>
  new Set(REALM_PIECE_ORDER.map((k) => s.realmPieces[p]?.[k]).filter((a) => a && !a.inLimbo).map((a) => a!.pos)).size;

function play(seed: number) {
  // 25 dic 2026 — dados (y todo el azar del motor) con una semilla y el
  // azar propio del bot con otra: así las dos políticas ven la misma
  // secuencia de dados mientras la partida no se separe.
  Math.random = mulberry32(seed);
  const botRand = mulberry32(seed ^ 0x5eed5eed);
  const maxBehind: Record<PlayerId, number> = { P1: 0, P2: 0 };
  // 27 dic 2026 — retrocesos: turnos en que podía retroceder / veces que lo eligió.
  const BK: Record<PlayerId, { avail: number; chosen: number }> = { P1: { avail: 0, chosen: 0 }, P2: { avail: 0, chosen: 0 } };
  const first: PlayerId = seed % 2 === 0 ? "P1" : "P2";
  let s = start(first);
  let plies = 0;
  const firstAt5: Record<PlayerId, number | null> = { P1: null, P2: null };
  const R = {
    passes: { P1: 0, P2: 0 } as Record<PlayerId, number>,
    captures: { P1: 0, P2: 0 } as Record<PlayerId, number>,
    brunoCaptured: 0, // el gruñido: capturan a un Bruno
    maraPlies: 0, // suma, por jugada, de Avatares fuera en Mara (los dos jugadores)
    regress5: 0, // alguien estaba en 5/6 y retrocede
    leadChanges: 0,
    longestQuiet: 0, // jugadas seguidas sin captura ni cambio de presencia
    squaresSum: 0, // dispersión media del rebaño (casillas distintas ocupadas)
    winByMaraReturn: false,
    rayos: 0, // jugadas del Cochino solo (El Rayo de Bruno)
    pigCaptured: 0, // Cochinos cazados («¡barbacoa en Mara!»)
    stuckPlies: 0, // jugadas con 5/6 en el destino de quien juega
    homeLosses: 0, // Avatares comidos DENTRO de su destino («Margot teme perder su casa»)
    maraTurnsOut: 0, // turnos propios que un Avatar capturado pasó fuera (suma)
  };
  let quiet = 0;
  let leader: PlayerId | null = null;
  // 25 dic 2026 — índice de dilema (solo para quien tiene 2+ Venenos).
  // «Comparable» = la mejor jugada con cada Veneno vale lo mismo ±DILEMMA.
  const DILEMMA = 10;
  const mk = () => ({ decisions: 0, dilemmas: 0, absDiffSum: 0, use: {} as Record<string, number>,
    useDilemma: {} as Record<string, number>, useThreat: {} as Record<string, number>, useCalm: {} as Record<string, number> });
  const VS: Record<PlayerId, ReturnType<typeof mk>> = { P1: mk(), P2: mk() };
  const bump = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };

  // 28 dic 2026 — herramientas kármicas (Oriol en adelante).
  const KT = {
    lotus: { P1: { llegada: 0, "666": 0, "777": 0 }, P2: { llegada: 0, "666": 0, "777": 0 } } as Record<PlayerId, Record<string, number>>,
    bets: { P1: 0, P2: 0 } as Record<PlayerId, number>, betsAccepted: { P1: 0, P2: 0 } as Record<PlayerId, number>,
    betsWon: { P1: 0, P2: 0 } as Record<PlayerId, number>, nidanaPick: { P1: 0, P2: 0 } as Record<PlayerId, number>,
    lotusLost: { P1: 0, P2: 0 } as Record<PlayerId, number>,
  };
  const lotusN = (x: GameState, p: PlayerId) => Object.values(x.consolidatedAvatars?.[p] ?? {}).filter(Boolean).length;
  const nidN = (x: GameState, p: PlayerId) => Object.values(x.avatarNidana?.[p] ?? {}).filter(Boolean).length;
  let lastBet: Record<PlayerId, number> = { P1: -99, P2: -99 };
  while (!s.winner && plies < MAX_PLIES) {
    const pl = s.turn, opp = other(pl);
    // El bot propone el 666 como en la app (cada 6 turnos como mucho).
    if (!s.pendingSnakeBet && !s.snakeBet && s.turnIndex - lastBet[pl] >= 6) {
      const bet = V2.botWantsSnakeBet({ ...s, phase: "idle" } as GameState, pl, LEVEL, botRand);
      if (bet) {
        lastBet[pl] = s.turnIndex;
        const nx = reducer(s, { type: "REQUEST_SNAKE_BET", player: pl, targetAvatar: bet.targetAvatar, stake: bet.stake } as never);
        if (nx.pendingSnakeBet) {
          KT.bets[pl]++;
          const acc = V2.botAnswersSnakeBet(nx, opp) === "accept";
          s = reducer(nx, { type: acc ? "ACCEPT_SNAKE_BET" : "REFUSE_SNAKE_BET", by: opp } as never);
          if (acc) KT.betsAccepted[pl]++;
        }
      }
    }
    const kBefore = { lotus: { P1: lotusN(s, "P1"), P2: lotusN(s, "P2") }, nid: nidN(s, pl), bet: s.snakeBet ? s.snakeBet.byPlayer : null };
    if (s.pendingSnakeBet && s.pendingSnakeBet.byPlayer !== pl) {
      s = reducer(s, { type: V2.botAnswersSnakeBet(s, pl) === "accept" ? "ACCEPT_SNAKE_BET" : "REFUSE_SNAKE_BET", by: pl } as never);
    }
    const pigOppBefore = !!s.pieces[opp]?.pig?.inLimbo;
    if (presenceProgress(s, pl) >= 5) R.stuckPlies++;
    const homeOpp = REALM_PIECE_ORDER.filter((k) => { const a = s.realmPieces[opp]?.[k]; return a && !a.inLimbo && isDestination(s, opp, a.pos); });
    R.maraTurnsOut += inMara(s, pl);
    const before = { me: presenceProgress(s, pl), opp: presenceProgress(s, opp), maraOpp: inMara(s, opp), brunoOpp: !!s.realmPieces[opp]?.hungry_ghost?.inLimbo };
    s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
    if (s.winner) { R.winByMaraReturn = true; plies++; break; }
    let isDilemma = false;
    let threatened = false;
    const twoVenoms = venomsOf(s, pl).length >= 2;
    if (twoVenoms) {
      const best: Record<string, number> = {};
      for (const a of V2.getBotActions(s, pl)) {
        if (a.kind !== "move" || !a.move.venom || !a.move.avatar) continue;
        const v = V2.evaluate(V2.applyBotAction(s, pl, a), pl, POLICY[pl]);
        best[a.move.venom] = Math.max(best[a.move.venom] ?? -Infinity, v);
      }
      const vals = Object.values(best);
      if (vals.length >= 2) {
        VS[pl].decisions++;
        const d = Math.max(...vals) - Math.min(...vals);
        VS[pl].absDiffSum += Math.min(d, 200);
        if (d <= DILEMMA) { VS[pl].dilemmas++; isDilemma = true; }
      }
      threatened = V2.exposedAvatars(s, pl) > 0;
    }
    const backAvail = V2.getBotActions(s, pl).some((a) => a.kind === "move" && a.move.option.backward);
    const choice = V2.chooseBotMove(s, pl, LEVEL, botRand, POLICY[pl]);
    if (backAvail) BK[pl].avail++;
    if (choice && choice.action.move.option.backward) BK[pl].chosen++;
    if (twoVenoms && choice && choice.action.move.avatar && choice.action.move.venom) {
      const v = choice.action.move.venom;
      bump(VS[pl].use, v);
      if (isDilemma) bump(VS[pl].useDilemma, v);
      bump(threatened ? VS[pl].useThreat : VS[pl].useCalm, v);
    }
    if (!choice) {
      s = reducer(s, { type: "PASS_NO_MOVES", player: pl } as never);
      R.passes[pl]++;
    } else {
      if (choice.action.kind === "move" && choice.action.move.avatar === null && s.belts) R.rayos++;
      s = V2.applyBotAction(s, pl, choice.action);
    }
    {
      // ¿De dónde salió cada loto nuevo? ¿Se perdió alguno?
      for (const p of PLAYERS) {
        const d = lotusN(s, p) - kBefore.lotus[p];
        if (d > 0) {
          const src = choice?.action.kind === "dharma777" && p === pl ? "777" : kBefore.bet === p && !s.snakeBet ? "666" : "llegada";
          KT.lotus[p][src] += d;
          if (src === "666") KT.betsWon[p]++;
        } else if (d < 0) KT.lotusLost[p] += -d;
      }
      const dn = nidN(s, pl) - kBefore.nid;
      if (dn > 0) KT.nidanaPick[pl] += dn;
    }
    if (!pigOppBefore && s.pieces[opp]?.pig?.inLimbo) R.pigCaptured++;
    let event = false;
    if (inMara(s, opp) > before.maraOpp) { R.captures[pl] += inMara(s, opp) - before.maraOpp; event = true; }
    if (!before.brunoOpp && s.realmPieces[opp]?.hungry_ghost?.inLimbo) R.brunoCaptured++;
    R.homeLosses += homeOpp.filter((k) => s.realmPieces[opp]?.[k]?.inLimbo).length;
    const me = presenceProgress(s, pl), op = presenceProgress(s, opp);
    if (me !== before.me || op !== before.opp) event = true;
    if (before.opp >= 5 && op < 5) R.regress5++;
    if (before.me >= 5 && me < 5) R.regress5++;
    R.maraPlies += inMara(s, "P1") + inMara(s, "P2");
    R.squaresSum += squares(s, "P1") + squares(s, "P2");
    plies++;
    for (const p of PLAYERS) if (firstAt5[p] == null && presenceProgress(s, p) >= 5) firstAt5[p] = plies;
    const a = presenceProgress(s, "P1"), b = presenceProgress(s, "P2");
    maxBehind.P1 = Math.max(maxBehind.P1, b - a);
    maxBehind.P2 = Math.max(maxBehind.P2, a - b);
    const lead: PlayerId | null = a > b ? "P1" : b > a ? "P2" : leader;
    if (leader && lead && lead !== leader) R.leadChanges++;
    leader = lead;
    if (event) quiet = 0; else { quiet++; R.longestQuiet = Math.max(R.longestQuiet, quiet); }
  }
  const at5 = [firstAt5.P1, firstAt5.P2].filter((x): x is number => x != null);
  const first5 = at5.length ? Math.min(...at5) : null;
  const loser = s.winner ? other(s.winner as PlayerId) : null;
  return {
    config: CONFIG, level: LEVEL, policy: POLICY, seed,
    // Remontada: el ganador llegó a ir 2+ Avatares por detrás en el destino.
    winnerMaxBehind: s.winner ? maxBehind[s.winner as PlayerId] : null,
    // Lances del propio ganador entre su 5/6 y el 6/6.
    winnerEndgame: s.winner && firstAt5[s.winner as PlayerId] != null ? plies - firstAt5[s.winner as PlayerId]! : null,
    firstAt5,
    venomStats: VS,
    karma: KT,
    backward: BK, first, won: !!s.winner, winner: s.winner ?? null,
    winnerWasFirst: s.winner ? s.winner === first : null,
    plies, rolls: s.globalRollCount, first5,
    endgame: s.winner && first5 != null ? plies - first5 : null,
    loserPresence: loser ? presenceProgress(s, loser) : null,
    ...R,
    herdSquaresAvg: plies ? R.squaresSum / plies / 2 : null,
    nidanasOnBoard: Object.values(s.boardNidanas ?? {}).filter(Boolean).length,
    presenceEnd: { P1: presenceProgress(s, "P1"), P2: presenceProgress(s, "P2") },
    // Dónde quedó cada Avatar (-1 = Mara): para leer los atascos.
    endPos: Object.fromEntries(PLAYERS.map((p) => [p, REALM_PIECE_ORDER.map((k) => (s.realmPieces[p]?.[k]?.inLimbo ? -1 : s.realmPieces[p]?.[k]?.pos))])),
  };
}

it(`cintas ${CONFIG}`, () => {
  for (let i = 0; i < N; i++) appendFileSync(OUT, JSON.stringify(play(SEED0 + i)) + "\n");
}, 7_200_000);

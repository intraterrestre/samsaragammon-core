// 30 dic 2026 — LAS DOS PARTIDAS GEMELAS (idea de Codex). Prueba permanente.
//
// Una partida continua y otra que se cierra y se recupera, con el mismo azar.
// Se compara TODO lo que recuerda el juego, no solo quién gana: estado, diario,
// Vestigium, tiempos, memoria de Buddha y contadores. Si al cambiar el juego
// esta prueba falla, algo que importa se está perdiendo al cerrar.
//
// Usa las mismas piezas que la app: reducer, observador, TimeKeeper, side.ts,
// caminos y cierre. Lo único imitado es el orden en que GameShell las llama.
import { describe, expect, it, vi } from "vitest";
import { FakeStorage, MemoryVault } from "./memoryVault";
import { openPath, revive, savePath, timelessState, withoutTimes } from "../paths";
import { TRACE_KEY, completePath } from "../trace";
import { refusedOffer, reopenDharma, type PathSide } from "../side";
import { finalInsight, newObserver, observe, packObserver, reviveObserver, type Observer } from "../../observer";
import { TimeKeeper } from "../../time/timeKeeper";
import { mergeTimeConfig } from "../../time/timeConfig";
import { buildFinalVestigium } from "../../Vestigium";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { BELTS } from "../../belts/belts";
import { applyBotAction, botAnswersTrade, botProposeTrade, botWantsSnakeBet, chooseBotMove } from "../../bot/buddhaBot";
import { countNirvanaFormationProgress } from "../../victory/nirvana";
import type { GameState, PendingTrade, PlayerId } from "../../types";

const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const HB = { venomBackward: { pig: ["MIN" as const] }, backwardAvatars: ["hungry_ghost" as const] };
const bruno = { ...BELTS.bruno, impulses: ["PIG" as const], lightning: true };
const oriol = { ...BELTS.oriol, ...HB };
const CONFIGS = {
  flechazo: null,
  bruno: { P1: bruno, P2: bruno },
  "bruno-margot": { P1: bruno, P2: BELTS.margot },
  margot: { P1: BELTS.margot, P2: BELTS.margot },
  oriol: { P1: oriol, P2: oriol },
};
type Mode = "continua" | "cada paso" | "cada paso, avisando";
const tally = { games: 0, closes: 0, bets: 0, liveBet: 0, refused: 0, trades: 0, forgiven: 0, myForgiven: 0, passes: 0, rayoWins: 0 };

async function play(name: keyof typeof CONFIGS, seed: number, mode: Mode) {
  Math.random = mulberry(seed);
  const rand = mulberry(seed ^ 0x5eed);
  const human = mulberry(seed ^ 0xabc);
  const vault = new MemoryVault();
  const cfg = mergeTimeConfig({ turnBudgetMs: 30_000, onTurnExpire: "notify" });
  let clock = 1_767_000_000_000; // reloj de presencia
  const now = () => clock;
  const ME: PlayerId = "P1", BUDDHA: PlayerId = "P2";

  let s: GameState = { ...initialState, gameId: "g", gameStartedAt: Date.now() };
  // Lo que GameShell recuerda fuera del estado.
  let obs: Observer | null = null;
  let keeper = new TimeKeeper(cfg, [ME], now);
  let trade: PendingTrade | null = null;
  let refused = new Set<string>();
  let proposal = -99, bet = -99;
  let rev = 0, lease = "L0", n = 0, closes = 0;
  // Lo que el jugador hizo DE VERDAD al no mover: tirada a tirada.
  const truth: string[] = [];

  const effects = () => {
    const r = refusedOffer(trade, s, BUDDHA);
    if (r) refused.add(r);
    trade = s.pendingTrade;
    const lotus = { P1: countNirvanaFormationProgress(s, "P1"), P2: countNirvanaFormationProgress(s, "P2") };
    keeper.frame({
      running: !s.winner, activePlayer: s.winner ? null : s.turn, phase: s.phase, turnIndex: s.turnIndex, rollCount: s.globalRollCount,
      lostPieces: { P1: s.maraVisits.P1, P2: s.maraVisits.P2 }, behind: { P1: lotus.P1 < lotus.P2, P2: lotus.P2 < lotus.P1 },
    });
    if (s.belts) {
      obs ??= newObserver(s, ME);
      observe(obs, s, ME, { asking: false, now: clock });
    }
  };
  const side = (): PathSide => ({
    gameId: "g", time: keeper.snapshot(), trade, dharma: null, bot: { proposal, bet, refused: [...refused] }, insight: obs ? packObserver(obs, clock) : null,
  });
  const save = () =>
    savePath(vault, name, lease, { rules: 1, buddha: 1, config: "", gameId: "g", rev: ++rev, activeMs: 0, state: withoutTimes(timelessState(s)), side: withoutTimes(side()) });
  const close = async () => {
    closes++;
    // La ausencia no avanza este reloj: es el de presencia (ver activeClock.test.ts).
    const r = await openPath(vault, name, (lease = `L${++n}`));
    if (r.kind !== "ok") throw new Error(r.kind);
    s = revive(r.game);
    rev = r.game.rev;
    const x = r.game.side!;
    keeper = new TimeKeeper(cfg, [ME], now, x.time);
    trade = x.trade;
    refused = new Set(x.bot.refused);
    ({ proposal, bet } = x.bot);
    obs = x.insight ? reviveObserver("g", x.insight, clock) : null;
  };
  /** Una acción, como en la app: guardar (con la huella del paso anterior) → [cierre] → mostrar. */
  const set = async (next: GameState) => {
    if (next === s) return;
    s = next;
    if (s.globalRollCount > 0) {
      await save();
      if (mode !== "continua") await close();
    }
    effects();
  };
  const act = (a: object) => set(reducer(s, a as never));
  /** El jugador piensa; en un modo, bloquea el teléfono a mitad. */
  const think = async (ms: number) => {
    clock += Math.floor(ms / 2);
    if (mode === "cada paso, avisando" && s.globalRollCount > 0) {
      await save();
      await close();
      effects();
    }
    clock += ms - Math.floor(ms / 2);
  };

  await openPath(vault, name, lease);
  await act({ type: "SET_GENESIS_UI_COMPLETE" });
  await act({ type: "SET_RULE_VARIANTS", variants: { d777AnyRealm: true } });
  await act(CONFIGS[name] ? { type: "SET_BELT_GAME", profiles: CONFIGS[name] } : { type: "SET_FLOW_START", pace: { early: 3, late: 4 } });
  for (let ply = 0; !s.winner && ply < 600; ply++) {
    const p = s.turn;
    await think(200 + Math.floor(human() * 40_000));
    if (s.pendingTrade && s.pendingTrade.fromPlayer !== p) {
      const yes = p === ME ? human() < 0.3 : botAnswersTrade("normal", s, BUDDHA) === "accept";
      if (mode === "continua") tally.trades++;
      await act({ type: yes ? "ACCEPT_TRADE_OFFER" : "REFUSE_TRADE_OFFER", by: p });
    }
    if (s.pendingSnakeBet && s.pendingSnakeBet.byPlayer !== p) {
      await act({ type: human() < 0.8 ? "ACCEPT_SNAKE_BET" : "REFUSE_SNAKE_BET", by: p });
      if (s.snakeBet && mode === "continua") tally.bets++;
    }
    if (s.snakeBet && mode === "continua") tally.liveBet++;
    if (p === BUDDHA && s.turnIndex - proposal >= 6) {
      const o = botProposeTrade(s, BUDDHA, refused);
      if (o) {
        proposal = s.turnIndex;
        await act({ type: "SEND_TRADE_OFFER", player: BUDDHA, offer: o.offer, want: o.want });
      }
    }
    if (!s.pendingSnakeBet && !s.snakeBet && (p === ME || s.turnIndex - bet >= 6)) {
      const b = botWantsSnakeBet(s, p, "normal", rand);
      if (b) {
        if (p === BUDDHA) bet = s.turnIndex;
        await act({ type: "REQUEST_SNAKE_BET", player: p, targetAvatar: b.targetAvatar, stake: b.stake });
      }
    }
    await act({ type: "ROLL" });
    if (s.winner) break;
    await think(300 + Math.floor(human() * 45_000));
    const c = chooseBotMove(s, p, "normal", rand);
    if (!c) {
      if (p === ME) truth.push(`${s.globalRollCount} pass`);
      if (mode === "continua" && p === ME) tally.passes++;
      await act({ type: "PASS_NO_MOVES", player: p });
    } else {
      if (c.action.kind === "dharma777") {
        if (p === ME) truth.push(`${s.globalRollCount} forgive`);
        if (mode === "continua") tally.forgiven++;
        if (mode === "continua" && p === ME && s.belts) tally.myForgiven++;
      }
      await set(applyBotAction(s, p, c.action));
    }
  }
  const o = obs as Observer | null;
  const insight = o ? finalInsight(o, s, ME) : null;
  // 30 dic 2026 — el perdón se recuerda como perdón y el pase como pase.
  if (insight) {
    const still = insight.diary!.filter((e) => e.chose === "pass" || e.chose === "forgive");
    expect(still.map((e) => `${e.r} ${e.chose}`), `${name} ${seed} ${mode}`).toEqual(truth);
    for (const e of still) {
      if (e.chose === "forgive") expect(e.spared && e.lotus && e.av && e.to && e.opts.cap > 0).toBeTruthy();
      else expect(e.forced).toBe("pass");
    }
  }
  const v = {
    ...buildFinalVestigium(s, ME, null, insight ? { insight, gameNumber: 1, beltWins: 0 } : null),
    durationMs: 0, time: keeper.playerData(ME) as never,
  };
  if (mode === "continua") {
    tally.games++;
    tally.refused += refused.size;
    if (insight?.decisive.kind === "rayoWin") tally.rayoWins++;
  } else tally.closes += closes;
  await completePath(vault, { v, belt: insight?.belt ?? null, won: s.winner === ME }, name, lease, "fin");
  const saved = vault.data.get(TRACE_KEY);
  expect(JSON.stringify([...vault.data])).not.toMatch(/\d{12,}/);
  // Prueba de timelessState: la defensa por tamaño no encuentra nada que él no quitara.
  expect(withoutTimes(timelessState(s))).toEqual(timelessState(s));
  return { state: timelessState(s), insight, refused: [...refused].sort(), proposal, bet, saved };
}

describe("partidas gemelas", () => {
  it("una partida interrumpida es la misma partida", async () => {
    const random = Math.random;
    const log = console.log;
    console.log = () => {};
    vi.stubGlobal("localStorage", new FakeStorage());
    try {
      for (const name of Object.keys(CONFIGS) as (keyof typeof CONFIGS)[]) {
        for (let seed = 1; seed <= (name === "oriol" ? 18 : name === "flechazo" ? 10 : 4); seed++) {
          const a = await play(name, seed, "continua");
          for (const mode of ["cada paso", "cada paso, avisando"] as const) {
            const b = await play(name, seed, mode);
            expect(b, `${name} ${seed} ${mode}`).toEqual(a);
          }
        }
      }
    } finally {
      Math.random = random;
      console.log = log;
    }
    log("GEMELAS", JSON.stringify(tally));
    // La prueba solo vale si de verdad pasó por lo delicado.
    expect(tally.bets).toBeGreaterThan(5);
    expect(tally.refused).toBeGreaterThan(5);
    expect(tally.passes).toBeGreaterThan(0);
    expect(tally.forgiven).toBeGreaterThan(5);
    expect(tally.myForgiven).toBeGreaterThan(5);
  }, 900_000);

  it("F2-05: rechazar a Buddha y cerrar en ese instante no se olvida", () => {
    const offer: PendingTrade = { fromPlayer: "P2", offer: "FEELING" as never, want: "CONTACT" as never };
    const after = { ...initialState, pendingTrade: null, avatarNidana: { P1: {}, P2: { hell: offer.offer } } } as GameState;
    expect(refusedOffer(offer, after, "P2")).toBe("FEELING|CONTACT");
    // Aceptada (Buddha ya no la tiene), o todavía sobre la mesa: no es un rechazo.
    expect(refusedOffer(offer, { ...after, avatarNidana: { P1: {}, P2: {} } } as GameState, "P2")).toBeNull();
    expect(refusedOffer(offer, { ...after, pendingTrade: offer } as GameState, "P2")).toBeNull();
  });

  it("F2-08: el 777 abierto vuelve abierto; si ya no es legal, no", async () => {
    const { applyLegalMove } = await import("../../bot/buddhaBot");
    const { getAllLegalMoves } = await import("../../rules/legalMoves");
    const { getMoveOptionsForPlayer } = await import("../../rules/getMoveOptionsForPlayer");
    const { getDharma777Opportunity, getDharma777EligibleTargets } = await import("../../dharma777");
    const random = Math.random;
    let found = 0;
    try {
      for (let seed = 1; seed <= 12 && found < 15; seed++) {
        Math.random = mulberry(seed);
        const rand = mulberry(seed ^ 7);
        let s = reducer({ ...initialState, gameId: "g" }, { type: "SET_BELT_GAME", profiles: CONFIGS.oriol } as never);
        s = reducer(s, { type: "SET_RULE_VARIANTS", variants: { d777AnyRealm: true } } as never);
        for (let i = 0; i < 200 && !s.winner; i++) {
          s = reducer(s, { type: "ROLL" } as never);
          if (s.winner) break;
          for (const m of getAllLegalMoves(s, s.turn)) {
            if (!m.avatar) continue;
            const sel = { ...s, selectedPiece: { ...s.selectedPiece, [s.turn]: m.avatar }, selectedVenom: { ...s.selectedVenom, [s.turn]: m.venom ?? null } } as GameState;
            const option = getMoveOptionsForPlayer(sel, sel.turn).find((o) => o.toPos === m.option.toPos && getDharma777Opportunity(sel, sel.turn, o));
            const eligibleTargets = getDharma777EligibleTargets(sel, sel.turn);
            if (!option || !eligibleTargets.length) continue;
            found++;
            const saved = structuredClone({ option, eligibleTargets });
            const back = JSON.parse(JSON.stringify(timelessState(sel))) as GameState;
            expect(reopenDharma(back, saved)).toEqual({ option, eligibleTargets, allOptions: getMoveOptionsForPlayer(sel, sel.turn) });
            expect(reopenDharma({ ...back, phase: "idle" }, saved)).toBeNull();
            expect(reopenDharma(applyLegalMove(s, s.turn, m), saved)).toBeNull();
          }
          const c = chooseBotMove(s, s.turn, "normal", rand);
          s = c ? applyBotAction(s, s.turn, c.action) : reducer(s, { type: "PASS_NO_MOVES", player: s.turn } as never);
        }
      }
    } finally {
      Math.random = random;
    }
    expect(found).toBeGreaterThan(5);
  }, 120_000);
});

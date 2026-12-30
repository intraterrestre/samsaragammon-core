// 30 dic 2026 — caminos: aislados, sin horas, sin retroceso, y el Nirvana una vez.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryVault } from "./memoryVault";
import { PathConflict, openPath, pathKey, removePath, revive, savePath, withoutTimes, type SavedPath } from "../paths";
import { TRACE_KEY, completeGame, syncTraces } from "../trace";
import { startedAtFor } from "../../time/activeClock";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { BELTS } from "../../belts/belts";
import { applyBotAction, botWantsSnakeBet, chooseBotMove } from "../../bot/buddhaBot";
import type { FinalVestigium } from "../../Vestigium";
import type { GameState, PlayerId } from "../../types";

const ls = new Map<string, string>();
beforeEach(() => {
  ls.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => ls.get(k) ?? null,
    setItem: (k: string, v: string) => void ls.set(k, v),
    removeItem: (k: string) => void ls.delete(k),
  });
});

const rolled = (gameId: string): GameState =>
  reducer(reducer({ ...initialState, gameId, gameStartedAt: Date.now() }, { type: "SET_FLOW_START", pace: { early: 3, late: 4 } } as never), { type: "ROLL" } as never);
const rec = (path: string, state: GameState, rev = 1, owner = "A"): SavedPath => ({
  format: 1, rules: 1, path, config: path, gameId: state.gameId, rev, owner, activeMs: 1000, state: { ...withoutTimes(state), gameStartedAt: 0 }, side: null,
});
const fin = (gameId: string, extra = {}): FinalVestigium => ({
  version: 2, gameId, playerId: "P1", result: "nirvano", rolls: 50, captures: 1, nidanasActivated: 0, maraVisits: 0, avatarsInHumans: 6, durationMs: 1000, ...extra,
});

describe("caminos guardados", () => {
  it("cien cierres sobre la misma tirada: los mismos dados, y no se puede volver a tirar", async () => {
    const v = new MemoryVault();
    const s = rolled("g");
    await savePath(v, rec("bruno", s));
    for (let i = 0; i < 100; i++) {
      const r = await openPath(v, "bruno", `p${i}`);
      if (r.kind !== "ok") throw new Error(r.kind);
      const back = revive(r.saved);
      expect(back.rollOptions).toEqual(s.rollOptions);
      expect(reducer(back, { type: "ROLL" } as never)).toBe(back);
    }
  });

  it("lo que pasa en una cinta no toca las demás", async () => {
    const v = new MemoryVault();
    for (const p of ["flechazo", "bruno", "oriol"]) await savePath(v, rec(p, rolled(p)));
    const before = new Map([...v.data].map(([k, x]) => [k, JSON.stringify(x)]));
    await savePath(v, rec("margot", rolled("margot")));
    v.broken = "write";
    await expect(savePath(v, rec("margot", rolled("margot"), 2))).rejects.toThrow();
    v.broken = null;
    await removePath(v, "margot");
    await completeGame(v, fin("bruno"), "bruno", true, pathKey("bruno"));
    for (const p of ["flechazo", "oriol"]) expect(JSON.stringify(v.data.get(pathKey(p)))).toBe(before.get(pathKey(p)));
    expect(v.data.has(pathKey("bruno"))).toBe(false);
  });

  it("una revisión antigua o una segunda ventana no pisan el camino", async () => {
    const v = new MemoryVault();
    const s = rolled("g");
    await savePath(v, rec("bruno", s, 5));
    await expect(savePath(v, rec("bruno", s, 4))).rejects.toBeInstanceOf(PathConflict);
    await expect(savePath(v, rec("bruno", s, 5))).rejects.toBeInstanceOf(PathConflict);
    await openPath(v, "bruno", "B");
    await expect(savePath(v, rec("bruno", s, 6, "A"))).rejects.toBeInstanceOf(PathConflict);
    await savePath(v, rec("bruno", s, 6, "B"));
    // Terminada en B: la ventana A no la resucita.
    await completeGame(v, fin("g"), "bruno", false, pathKey("bruno"));
    await expect(savePath(v, rec("bruno", s, 7, "A"))).rejects.toBeInstanceOf(PathConflict);
  });

  it("dañado o de otra versión: lo dice y no lo borra", async () => {
    const v = new MemoryVault();
    const good = rec("bruno", rolled("g"));
    const bad: unknown[] = [
      { ...good, format: 99 }, { ...good, rules: 99 }, { ...good, state: null }, { ...good, gameId: "otro" }, "x",
      { ...good, state: { ...good.state, rollOptions: null } },
    ];
    for (const b of bad) {
      v.data.set(pathKey("bruno"), b);
      expect((await openPath(v, "bruno", "A")).kind).toBe("unreadable");
      expect(v.data.get(pathKey("bruno"))).toEqual(b);
    }
  });

  it("no guarda ninguna hora", async () => {
    const v = new MemoryVault();
    let s = rolled("g");
    const c = chooseBotMove(s, s.turn, "normal", () => 0.5)!;
    s = applyBotAction(s, s.turn, c.action);
    expect(s.lastMove!.at).toBeGreaterThan(1e12);
    await savePath(v, rec("bruno", s));
    expect(JSON.stringify([...v.data])).not.toMatch(/\d{12,}/);
  });

  it("tiempo jugado: 38 min + 17 h fuera + 22 min = 60 min", () => {
    const now = Date.now();
    const M = 60_000;
    // La ausencia ocurrió antes de recuperar, en esta misma página (menú abierto).
    const away = (t: number) => Math.max(0, now - 5 * M - Math.max(t, now - 25 * M));
    const start = startedAtFor(38 * M, now, away);
    expect(now - start - away(start)).toBe(38 * M);
    expect(now + 22 * M - start - away(start)).toBe(60 * M);
    expect(startedAtFor(38 * M, now, () => 0)).toBe(now - 38 * M);
  });
});

describe("el último instante del Nirvana", () => {
  const trace = (v: MemoryVault) => v.data.get(TRACE_KEY) as { finals: FinalVestigium[]; games: number; wins: Record<string, number> };

  it("todo o nada, y repetirlo no cuenta dos veces", async () => {
    const v = new MemoryVault();
    await savePath(v, rec("bruno", rolled("g")));
    for (let i = 0; i < 3; i++) await completeGame(v, fin("g"), "bruno", true, pathKey("bruno"));
    expect(trace(v)).toMatchObject({ games: 1, wins: { bruno: 1 } });
    expect(trace(v).finals).toHaveLength(1);
    expect(v.data.has(pathKey("bruno"))).toBe(false);
    expect(ls.get("samsara_games_completed_v1")).toBe("1");
  });

  it("cierre entre la victoria guardada y su Vestigium: al volver se completa una vez", async () => {
    const v = new MemoryVault();
    await savePath(v, rec("bruno", { ...rolled("g"), winner: "P1" }));
    const r = await openPath(v, "bruno", "B");
    expect(r.kind === "ok" && r.saved.state.winner).toBe("P1");
    await completeGame(v, fin("g"), "bruno", true, pathKey("bruno"));
    expect(trace(v).games).toBe(1);
    expect((await openPath(v, "bruno", "C")).kind).toBe("none");
  });

  it("la bóveda falla al final: no se pierde y al arrancar pasa a ella, una vez", async () => {
    const v = new MemoryVault();
    await savePath(v, rec("bruno", { ...rolled("g"), winner: "P1" }));
    v.broken = "write";
    await completeGame(v, fin("g"), "bruno", true, pathKey("bruno"));
    await completeGame(v, fin("g"), "bruno", true, pathKey("bruno"));
    expect(ls.get("samsara_games_completed_v1")).toBe("1");
    v.broken = null;
    await syncTraces(v);
    await completeGame(v, fin("g"), "bruno", true, pathKey("bruno")); // el camino volvió a abrirse
    expect(trace(v)).toMatchObject({ games: 1, wins: { bruno: 1 } });
    expect(v.data.has(pathKey("bruno"))).toBe(false);
  });

  it("conserva los Vestigia anteriores y los repone si localStorage pierde lo último", async () => {
    const old = [fin("a"), fin("b", { rolls: 77 })];
    ls.set("samsara_final_vestigia_v1", JSON.stringify(old));
    ls.set("samsara_games_completed_v1", "14");
    ls.set("samsara_belt_wins_v1", '{"bruno":4}');
    const v = new MemoryVault();
    await syncTraces(v);
    expect(trace(v)).toEqual({ finals: old, games: 14, wins: { bruno: 4 } });
    await completeGame(v, fin("c"), "margot", true, null);
    ls.set("samsara_final_vestigia_v1", JSON.stringify(old)); // cierre brusco
    ls.set("samsara_games_completed_v1", "14");
    await syncTraces(v);
    expect(JSON.parse(ls.get("samsara_final_vestigia_v1")!).map((x: FinalVestigium) => x.gameId)).toEqual(["a", "b", "c"]);
    expect(ls.get("samsara_games_completed_v1")).toBe("15");
  });
});

describe("partidas enteras cerradas y recuperadas en cada paso", () => {
  const mulberry = (a: number) => () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const HB = { venomBackward: { pig: ["MIN" as const] }, backwardAvatars: ["hungry_ghost" as const] };
  const bruno = { ...BELTS.bruno, impulses: ["PIG" as const], lightning: true };
  const CONFIGS = {
    flechazo: null,
    bruno: { P1: bruno, P2: bruno },
    margot: { P1: BELTS.margot, P2: BELTS.margot },
    oriol: { P1: { ...BELTS.oriol, ...HB }, P2: { ...BELTS.oriol, ...HB } },
  };

  async function play(name: keyof typeof CONFIGS, seed: number, close: boolean) {
    Math.random = mulberry(seed);
    const botRand = mulberry(seed ^ 0x5eed);
    const v = new MemoryVault();
    let s: GameState = { ...initialState, gameId: "g", gameStartedAt: Date.now() };
    let rev = 0, liveBet = 0, bets = 0, won = 0, lastBet = -9, plies = 0;
    const set = async (next: GameState) => {
      s = next;
      if (!close || s.globalRollCount === 0) return;
      await savePath(v, rec(name, s, ++rev, `p${rev - 1}`));
      const r = await openPath(v, name, `p${rev}`);
      if (r.kind !== "ok") throw new Error(r.kind);
      s = revive(r.saved);
    };
    const act = (a: object) => set(reducer(s, a as never));
    await act({ type: "SET_GENESIS_UI_COMPLETE" });
    await act({ type: "SET_RULE_VARIANTS", variants: { d777AnyRealm: true } });
    await act(CONFIGS[name] ? { type: "SET_BELT_GAME", profiles: CONFIGS[name] } : { type: "SET_FLOW_START", pace: { early: 3, late: 4 } });
    while (!s.winner && plies++ < 500) {
      const me: PlayerId = s.turn;
      if (s.pendingSnakeBet && s.pendingSnakeBet.byPlayer !== me) {
        await act({ type: "ACCEPT_SNAKE_BET", by: me });
        if (s.snakeBet) bets++;
      } else if (!s.pendingSnakeBet && !s.snakeBet && s.turnIndex - lastBet >= 4) {
        const b = botWantsSnakeBet(s, me, "normal", botRand);
        if (b) {
          lastBet = s.turnIndex;
          await act({ type: "REQUEST_SNAKE_BET", player: me, targetAvatar: b.targetAvatar, stake: b.stake });
        }
      }
      if (s.snakeBet) liveBet++;
      const had = s.snakeBet;
      await act({ type: "ROLL" });
      if (s.winner) break;
      const c = chooseBotMove(s, s.turn, "normal", botRand);
      if (c) await set(applyBotAction(s, s.turn, c.action));
      else await act({ type: "PASS_NO_MOVES", player: s.turn });
      if (had && !s.snakeBet && s.consolidatedAvatars[had.byPlayer]?.[had.targetAvatar]) won++;
    }
    return { s: { ...withoutTimes(s), gameStartedAt: 0 }, liveBet, bets, won };
  }

  it("terminan exactamente igual, también con 666 aceptados y en curso", async () => {
    const random = Math.random;
    const log = console.log;
    console.log = () => {};
    const tot = { live: 0, bets: 0, won: 0, games: 0 };
    try {
      for (const name of Object.keys(CONFIGS) as (keyof typeof CONFIGS)[]) {
        const n = name === "oriol" || name === "flechazo" ? 14 : 4;
        for (let seed = 1; seed <= n; seed++) {
          const a = await play(name, seed, false);
          const b = await play(name, seed, true);
          expect(b).toEqual(a);
          tot.live += b.liveBet; tot.bets += b.bets; tot.won += b.won; tot.games++;
        }
      }
    } finally {
      Math.random = random;
      console.log = log;
    }
    console.info("666 en partidas recuperadas:", tot);
    expect(tot.bets).toBeGreaterThan(5);
    expect(tot.live).toBeGreaterThan(20);
  }, 240_000);
});

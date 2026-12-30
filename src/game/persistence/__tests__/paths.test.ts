// 30 dic 2026 — un camino, un único pasado válido (F2-01, F2-04, F2-09, F2-11).
import { describe, expect, it } from "vitest";
import { MemoryVault } from "./memoryVault";
import { PathConflict, openPath, pathKey, retirePath, revive, savePath, timelessState, type SavedGame } from "../paths";
import { completePath, type Completion } from "../trace";
import { startedAtFor } from "../../time/activeClock";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import type { FinalVestigium } from "../../Vestigium";
import type { GameState } from "../../types";

const rolled = (gameId: string, dice?: [number, number]): GameState => {
  const s = reducer(
    reducer({ ...initialState, gameId, gameStartedAt: Date.now() }, { type: "SET_FLOW_START", pace: { early: 3, late: 4 } } as never),
    { type: "ROLL" } as never
  );
  return dice ? { ...s, rollOptions: dice } : s;
};
const game = (state: GameState, rev = 1, extra: Partial<SavedGame> = {}): SavedGame => ({
  rules: 1, buddha: 1, config: "bruno", gameId: state.gameId, rev, activeMs: 1000, state: timelessState(state), side: null, ...extra,
});
const end = (gameId: string): Completion => ({ v: { version: 2, gameId, result: "nirvano" } as FinalVestigium, belt: "bruno", won: true });
const dice = async (v: MemoryVault, path = "bruno") => ((v.data.get(pathKey(path)) as { game: SavedGame | null }).game?.state.rollOptions ?? null);

describe("vigencia", () => {
  it("cien aperturas sobre la misma tirada: los mismos dados, y no se puede volver a tirar", async () => {
    const v = new MemoryVault();
    const s = rolled("g");
    await openPath(v, "bruno", "0");
    await savePath(v, "bruno", "0", game(s));
    for (let i = 1; i <= 100; i++) {
      const r = await openPath(v, "bruno", `${i}`);
      if (r.kind !== "ok") throw new Error(r.kind);
      const back = revive(r.game);
      expect(back.rollOptions).toEqual(s.rollOptions);
      expect(reducer(back, { type: "ROLL" } as never)).toBe(back);
    }
  });

  it("F2-01a: una ventana antigua no resucita un camino retirado", async () => {
    const v = new MemoryVault();
    await openPath(v, "bruno", "A");
    await savePath(v, "bruno", "A", game(rolled("X"), 1));
    await openPath(v, "bruno", "B");
    await savePath(v, "bruno", "B", game(rolled("X", [1, 2]), 2));
    await retirePath(v, "bruno", "B", "B2");
    await expect(savePath(v, "bruno", "A", game(rolled("X", [5, 5]), 3))).rejects.toBeInstanceOf(PathConflict);
    expect(await dice(v)).toBeNull();
    // Tampoco después de que B empiece y abandone otras.
    await savePath(v, "bruno", "B2", game(rolled("Y")));
    await retirePath(v, "bruno", "B2", "B3");
    await expect(savePath(v, "bruno", "A", game(rolled("X", [5, 5]), 99))).rejects.toBeInstanceOf(PathConflict);
  });

  it("F2-01b: «seguir sin guardar» no puede retirar lo que confirmó otra ventana", async () => {
    const v = new MemoryVault();
    await openPath(v, "bruno", "A");
    await savePath(v, "bruno", "A", game(rolled("X"), 1));
    v.broken = "write";
    await expect(savePath(v, "bruno", "A", game(rolled("X", [6, 6]), 2))).rejects.toThrow("Quota");
    v.broken = null;
    await openPath(v, "bruno", "B");
    await savePath(v, "bruno", "B", game(rolled("X", [1, 2]), 2));
    await expect(retirePath(v, "bruno", "A", "A2")).rejects.toBeInstanceOf(PathConflict);
    expect(await dice(v)).toEqual([1, 2]);
  });

  it("F2-04: una partida terminada no vuelve ni cuenta otra vez, aunque pasen treinta finales", async () => {
    const v = new MemoryVault();
    await openPath(v, "bruno", "A");
    await savePath(v, "bruno", "A", game({ ...rolled("X"), winner: "P1" }));
    await completePath(v, end("X"), "bruno", "A", "n0");
    for (let i = 0; i < 30; i++) {
      await savePath(v, "bruno", `n${i}`, game({ ...rolled(`g${i}`), winner: "P1" }));
      await completePath(v, end(`g${i}`), "bruno", `n${i}`, `n${i + 1}`);
    }
    await expect(completePath(v, end("X"), "bruno", "A", "zz")).rejects.toBeInstanceOf(PathConflict);
    await expect(savePath(v, "bruno", "A", game(rolled("X"), 50))).rejects.toBeInstanceOf(PathConflict);
    expect(v.data.get("trace")).toMatchObject({ games: 31, wins: { bruno: 31 } });
  });

  it("una revisión antigua no pisa una nueva", async () => {
    const v = new MemoryVault();
    await openPath(v, "bruno", "A");
    await savePath(v, "bruno", "A", game(rolled("g"), 5));
    await expect(savePath(v, "bruno", "A", game(rolled("g"), 4))).rejects.toBeInstanceOf(PathConflict);
    await expect(savePath(v, "bruno", "A", game(rolled("g"), 5))).rejects.toBeInstanceOf(PathConflict);
  });

  it("dos ventanas en cintas distintas, con fallos y finales: ninguna toca a la otra", async () => {
    const v = new MemoryVault();
    for (const p of ["flechazo", "oriol", "bruno", "margot"]) {
      await openPath(v, p, p);
      await savePath(v, p, p, game(rolled(p)));
    }
    const before = JSON.stringify([v.data.get(pathKey("flechazo")), v.data.get(pathKey("oriol"))]);
    v.broken = "write";
    await expect(savePath(v, "margot", "margot", game(rolled("margot"), 2))).rejects.toThrow();
    v.broken = null;
    await retirePath(v, "margot", "margot", "m2");
    await completePath(v, end("bruno"), "bruno", "bruno", "b2");
    expect(JSON.stringify([v.data.get(pathKey("flechazo")), v.data.get(pathKey("oriol"))])).toBe(before);
  });

  it("F2-11: si guardó pero dijo que falló, se reconoce el éxito y no se repite", async () => {
    const v = new MemoryVault();
    v.broken = "silent";
    expect((await openPath(v, "bruno", "A")).kind).toBe("none");
    v.broken = "silent";
    await savePath(v, "bruno", "A", game({ ...rolled("g"), winner: "P1" }));
    v.broken = "silent";
    await completePath(v, end("g"), "bruno", "A", "B");
    expect(v.data.get("trace")).toMatchObject({ games: 1, wins: { bruno: 1 } });
    v.broken = "silent";
    await retirePath(v, "bruno", "B", "C");
    await savePath(v, "bruno", "C", game(rolled("h")));
  });
});

describe("lo que se puede recuperar", () => {
  it("F2-09: lo incoherente, dañado o de otra versión se rechaza sin tocarlo", async () => {
    const v = new MemoryVault();
    const side = { gameId: "g", time: { version: 1, players: {} }, bot: { proposal: 0, bet: 0, refused: [] }, trade: null, dharma: null, insight: null };
    const ok = game(rolled("g"), 1, { side } as never);
    const st = (x: object) => ({ ...ok, state: { ...ok.state, ...x } });
    const bad: unknown[] = [
      st({ rollOptions: [0, 99] }), st({ rollOptions: [3] }), st({ rollOptions: null }), st({ rollOptions: [1.5, 2] }), st({ phase: "otra" }), st({ turn: "P3" }),
      st({ snakeBet: { byPlayer: "P1", targetAvatar: "hell" } }), st({ snakeBet: { byPlayer: "P9", targetAvatar: "hell", roundsLeft: 2, stake: ["a", "b"] } }),
      st({ pendingTrade: { fromPlayer: "P1" } }), st({ gameId: "otra" }), st({ globalRollCount: -1 }),
      { ...ok, rev: -1 }, { ...ok, activeMs: NaN }, { ...ok, activeMs: -5 }, { ...ok, rules: 99 }, { ...ok, state: null },
      { ...ok, side: { ...side, gameId: "otra" } }, { ...ok, side: {} }, { ...ok, side: { ...side, bot: {} } },
    ];
    const slots = [...bad.map((g) => ({ format: 2, lease: "L", game: g })), { format: 99, lease: "L", game: ok }, "x", null];
    for (const slot of slots) {
      v.data.set(pathKey("bruno"), slot);
      const r = await openPath(v, "bruno", "A");
      expect(r.kind).toBe("unreadable");
      expect(v.data.get(pathKey("bruno"))).toEqual(slot);
      // El jugador puede decidir empezar otro, y solo entonces se retira.
      await retirePath(v, "bruno", r.lease, "N");
      expect((await openPath(v, "bruno", "A")).kind).toBe("none");
    }
    v.data.set(pathKey("bruno"), { format: 2, lease: "L", game: ok });
    expect((await openPath(v, "bruno", "A")).kind).toBe("ok");
  });

  it("una partida guardada con 289249d se abre igual, sin t0, y su ventana vieja ya no escribe", async () => {
    const v = new MemoryVault();
    const s = rolled("g");
    v.data.set(pathKey("bruno"), {
      format: 1, rules: 1, path: "bruno", config: "bruno||||", gameId: "g", rev: 7, owner: "vieja", activeMs: 5000, state: timelessState(s),
      side: {
        gameId: "g", time: { version: 1, players: {} }, bot: { proposal: 3, bet: -99, refused: ["a|b"] },
        insight: { data: { version: 1, belt: "bruno", diary: [{ r: 1, chose: "pass", ms: 5, t0: 0 }] }, seenTurn: 2, lastMove: "", presence: { P1: 1, P2: 0 }, mara: [], pending: { entry: { r: 3, t0: 0, turnIndex: 2 }, elapsedMs: 800 } },
      },
    });
    const r = await openPath(v, "bruno", "A");
    if (r.kind !== "ok") throw new Error(r.kind);
    expect([r.game.state.rollOptions, r.game.rev, r.game.config, r.game.side!.bot.refused]).toEqual([s.rollOptions, 7, "bruno|||||", ["a|b"]]);
    expect(JSON.stringify(r.game.side!.insight!.data)).not.toContain("t0");
    expect(r.game.side!.insight!.pending).toMatchObject({ r: 3, elapsedMs: 800 });
    await savePath(v, "bruno", "A", { ...r.game, rev: 8 });
    expect((v.data.get(pathKey("bruno")) as { owner?: string }).owner).toBeUndefined();
  });

  it("tiempo jugado: 38 min + 17 h fuera + 22 min = 60 min", () => {
    const now = Date.now();
    const M = 60_000;
    const away = (t: number) => Math.max(0, now - 5 * M - Math.max(t, now - 25 * M));
    const start = startedAtFor(38 * M, now, away);
    expect(now - start - away(start)).toBe(38 * M);
    expect(now + 22 * M - start - away(start)).toBe(60 * M);
    expect(startedAtFor(38 * M, now, () => 0)).toBe(now - 38 * M);
  });
});

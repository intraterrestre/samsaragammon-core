// 30 dic 2026 — el Nirvana y el historial (F2-02, F2-03, C02, C03, C04).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStorage, MemoryVault } from "./memoryVault";
import { openPath, savePath, timelessState, type SavedGame } from "../paths";
import { PENDING_PREFIX, TRACE_KEY, completeLoose, completePath, syncTraces, type Completion, type Trace } from "../trace";
import { setTraceView } from "../traceCache";
import { loadFinalVestigia, type FinalVestigium } from "../../Vestigium";
import { beltWinsBefore, gamesCompletedBefore } from "../../insight";
import { initialState } from "../../state/state";
import { reducer } from "../../state/reducer";

const F = "samsara_final_vestigia_v1", G = "samsara_games_completed_v1", W = "samsara_belt_wins_v1", A = "sg.fanAdviceShown";
const T = 1767000000000;
let ls: FakeStorage;
beforeEach(() => {
  ls = new FakeStorage();
  vi.stubGlobal("localStorage", ls);
  setTraceView(null);
});
const fin = (gameId: string, extra = {}) =>
  ({ version: 2, gameId, playerId: "P1", result: "nirvano", rolls: 50, captures: 1, nidanasActivated: 0, maraVisits: 0, avatarsInHumans: 6, durationMs: 1000, ...extra }) as FinalVestigium;
const end = (gameId: string, belt = "bruno", won = true): Completion => ({ v: fin(gameId), belt, won });
const T0 = (v: MemoryVault) => v.data.get(TRACE_KEY) as Trace;
const sum = (v: MemoryVault) => [T0(v).finals.map((f) => f.gameId).join(), T0(v).games, T0(v).wins];
const legacy = (ids: string[], games = ids.length, wins: object = { bruno: games }) => {
  ls.m.set(F, JSON.stringify(ids.map((x) => fin(x))));
  ls.m.set(G, String(games));
  ls.m.set(W, JSON.stringify(wins));
};
const won = async (v: MemoryVault, id: string, lease: string) => {
  const s = reducer(reducer({ ...initialState, gameId: id }, { type: "SET_FLOW_START", pace: { early: 3, late: 4 } } as never), { type: "ROLL" } as never);
  await savePath(v, "bruno", lease, { rules: 1, buddha: 1, config: "", gameId: id, rev: 1, activeMs: 0, state: timelessState({ ...s, winner: "P1" }), side: null } as SavedGame);
};

describe("el último instante del Nirvana", () => {
  it("F2-02: falle lo que falle y cuantas veces sea, una victoria cuenta una vez", async () => {
    for (const fail of ["write", "all"] as const) {
      for (const lsFail of [[], [F], [G], [W], [F, G, W]]) {
        ls = new FakeStorage();
        vi.stubGlobal("localStorage", ls);
        const v = new MemoryVault();
        await openPath(v, "bruno", "A");
        await won(v, "g", "A");
        v.broken = fail;
        ls.failSet = new Set(lsFail);
        for (let i = 0; i < 3; i++) await expect(completePath(v, end("g"), "bruno", "A", "B")).rejects.toThrow();
        // Nada a medias: ni contadores ni huellas fuera de la bóveda.
        expect(ls.m.size).toBe(0);
        v.broken = null;
        await syncTraces(v);
        // El estado ganador sigue ahí y basta para terminar.
        const r = await openPath(v, "bruno", "C");
        expect(r.kind === "ok" && r.game.state.winner).toBe("P1");
        await completePath(v, end("g"), "bruno", "C", "D");
        await completePath(v, end("g"), "bruno", "C", "D");
        expect(sum(v)).toEqual(["g", 1, { bruno: 1 }]);
        expect((await openPath(v, "bruno", "E")).kind).toBe("none");
      }
    }
  });
});

describe("el historial", () => {
  it("F2-03: bóveda con A y B, copia local con A y C: quedan A, B y C", async () => {
    const v = new MemoryVault();
    v.data.set(TRACE_KEY, { finals: [fin("A"), fin("B")], games: 2, wins: { bruno: 2 } }); // 289249d
    ls.m.set(F, JSON.stringify([fin("A"), fin("C", { insight: { belt: "bruno", diary: [] } })]));
    ls.m.set(G, "2");
    ls.m.set(W, '{"bruno":2}');
    ls.m.set("samsara_trace_ahead", "1");
    for (let i = 0; i < 3; i++) await syncTraces(v);
    expect(sum(v)).toEqual(["A,B,C", 3, { bruno: 3 }]);
    expect(ls.m.size).toBe(0);
  });

  it("al actualizar desde 289249d, la copia local no se suma otra vez", async () => {
    for (const break_ of [[], [G], [F], [W]]) {
      ls = new FakeStorage();
      vi.stubGlobal("localStorage", ls);
      const v = new MemoryVault();
      v.data.set(TRACE_KEY, { finals: [fin("A"), fin("B")], games: 20, wins: { bruno: 7 } });
      legacy(["A", "B"], 20, { bruno: 7 });
      ls.failGet = new Set(break_);
      await syncTraces(v);
      ls.failGet.clear();
      await syncTraces(v);
      expect(sum(v)).toEqual(["A,B", 20, { bruno: 7 }]);
    }
  });

  it("C02: ilegible no es vacío. No se importa, no se toca, y cuando se puede leer entra delante", async () => {
    const good = JSON.stringify([fin("a"), fin("b")]);
    for (const how of ["dañado", "falla la lectura"]) {
      ls = new FakeStorage();
      vi.stubGlobal("localStorage", ls);
      legacy(["a", "b"], 9, { bruno: 3 });
      if (how === "dañado") ls.m.set(F, good.slice(0, -3));
      else ls.failGet.add(F);
      const v = new MemoryVault();
      await syncTraces(v);
      expect(ls.m.get(F)).toBe(how === "dañado" ? good.slice(0, -3) : good);
      await completeLoose(v, end("c"));
      expect(sum(v)).toEqual(["c", 10, { bruno: 4 }]);
      expect(loadFinalVestigia().map((f) => f.gameId)).toEqual(["c"]);
      ls.m.set(F, good);
      ls.failGet.clear();
      for (let i = 0; i < 3; i++) await syncTraces(v);
      expect(sum(v)).toEqual(["a,b,c", 10, { bruno: 4 }]);
      expect([gamesCompletedBefore(), beltWinsBefore("bruno"), ls.m.has(F)]).toEqual([10, 4, false]);
    }
  });

  it("un historial dañado DENTRO de la bóveda se aparta, no se destruye", async () => {
    const v = new MemoryVault();
    v.data.set(TRACE_KEY, "roto");
    await syncTraces(v);
    expect(v.data.get(`${TRACE_KEY}:unreadable`)).toBe("roto");
    await completeLoose(v, end("c"));
    expect(sum(v)[0]).toBe("c");
  });

  it("sin bóveda no se toca el buzón y se sigue leyendo de él", async () => {
    legacy(["a", "b"], 9);
    const before = [...ls.m];
    const v = new MemoryVault();
    v.broken = "all";
    await syncTraces(v);
    expect([...ls.m]).toEqual(before);
    expect([loadFinalVestigia().length, gamesCompletedBefore()]).toEqual([2, 9]);
  });

  it("importa todo una vez, aunque se corte entre confirmar y retirar", async () => {
    legacy(["a", "b"], 14, { bruno: 4, margot: 2 });
    const v = new MemoryVault();
    let cut = true;
    ls.onRemove = () => {
      if (cut) throw new Error("cierre");
    };
    await syncTraces(v);
    await syncTraces(v);
    cut = false;
    await syncTraces(v);
    await syncTraces(v);
    expect(sum(v)).toEqual(["a,b", 14, { bruno: 4, margot: 2 }]);
    expect(ls.m.size).toBe(0);
  });

  it("C04: una pestaña con la versión anterior termina antes, durante o después: no se pierde ni se duplica", async () => {
    // Así escribía 95620fa: leer lista → añadir → escribir, y sumar 1.
    const oldTab = (id: string) => {
      const all = JSON.parse(ls.m.get(F) ?? "[]");
      ls.m.set(F, JSON.stringify([...all, fin(id)].slice(-12)));
      ls.m.set(G, String(Number(ls.m.get(G) ?? "0") + 1));
      const w = JSON.parse(ls.m.get(W) ?? "{}");
      ls.m.set(W, JSON.stringify({ ...w, bruno: (w.bruno ?? 0) + 1 }));
    };
    legacy(["a", "b"], 5);
    const v = new MemoryVault();
    oldTab("antes");
    const write = v.write.bind(v);
    let n = 0;
    v.write = async (w) => {
      const r = await write(w);
      if (n++ === 0) oldTab("durante"); // confirmado, sin retirar aún
      return r;
    };
    await syncTraces(v);
    await syncTraces(v);
    oldTab("despues");
    await syncTraces(v);
    await syncTraces(v);
    expect(sum(v)).toEqual(["a,b,antes,durante,despues", 8, { bruno: 8 }]);
    // Veinte partidas nuevas después, lo recogido no reaparece como nuevo.
    for (let i = 0; i < 20; i++) await completeLoose(v, end(`n${i}`));
    await syncTraces(v);
    expect(T0(v).games).toBe(28);
  });

  it("dos ventanas nuevas terminan a la vez: las dos cuentan", async () => {
    const v = new MemoryVault();
    let chain = Promise.resolve() as Promise<unknown>;
    const write = v.write.bind(v);
    v.write = ((w: never) => (chain = chain.then(() => write(w)))) as never; // IndexedDB las pone en fila
    await Promise.all([syncTraces(v), completeLoose(v, end("x")), completeLoose(v, end("y")), syncTraces(v)]);
    expect(sum(v)).toEqual(["x,y", 2, { bruno: 2 }]);
  });

  it("la primera partida que termina antes de importar no tapa el historial", async () => {
    legacy(["a", "b"], 14);
    const v = new MemoryVault();
    await completeLoose(v, end("c"));
    await syncTraces(v);
    expect(sum(v)).toEqual(["a,b,c", 15, { bruno: 15 }]);
  });

  it("partidas sin camino y sin bóveda: una clave cada una, y entran una sola vez aunque se corte", async () => {
    const v = new MemoryVault();
    v.broken = "all";
    await completeLoose(v, end("x"));
    await completeLoose(v, end("y", "margot", false));
    await completeLoose(v, end("x"));
    expect([...ls.m.keys()]).toEqual([PENDING_PREFIX + "x", PENDING_PREFIX + "y"]);
    v.broken = null;
    let cut = true;
    ls.onRemove = () => {
      if (cut) throw new Error("cierre");
    };
    await syncTraces(v);
    for (let i = 0; i < 15; i++) await completeLoose(v, end(`n${i}`)); // x e y salen de los doce últimos
    await syncTraces(v);
    cut = false;
    await syncTraces(v);
    expect([T0(v).games, T0(v).wins, ls.m.size]).toEqual([17, { bruno: 16 }, 0]);
  });

  it("C01: t0 desaparece también de lo que ya estaba en la bóveda", async () => {
    const pass = { r: 3, chose: "pass", ms: 9000, t0: T + 5 };
    const v = new MemoryVault();
    v.data.set(TRACE_KEY, { finals: [fin("a", { insight: { belt: "bruno", diary: [pass] } })], games: 1, wins: {} });
    ls.m.set(F, JSON.stringify([fin("b", { version: 1, completedAt: T, insight: { belt: "bruno", diary: [pass] } })]));
    await syncTraces(v);
    await completeLoose(v, { v: fin("c", { insight: { belt: "bruno", diary: [pass] } }), belt: "bruno", won: true });
    expect(JSON.stringify([...v.data])).not.toMatch(/\d{12,}|t0/);
    expect(T0(v).finals.every((f) => f.insight!.diary![0].ms === 9000)).toBe(true);
  });

  it("C03: el consejo de Fandango sigue a su partida, se corte donde se corte", async () => {
    const old = `local_${T}_ab1`;
    for (const cutAt of ["nada", "consejo", "retirar"]) {
      ls = new FakeStorage();
      vi.stubGlobal("localStorage", ls);
      ls.m.set(F, JSON.stringify([fin(old, { version: 1 }), fin("z")]));
      ls.m.set(A, old);
      if (cutAt === "consejo") ls.failSet.add(A);
      if (cutAt === "retirar") ls.onRemove = () => { throw new Error("cierre"); };
      const v = new MemoryVault();
      await syncTraces(v);
      ls.failSet.clear();
      ls.onRemove = null;
      await syncTraces(v);
      await syncTraces(v);
      expect(ls.m.get(A)).toBe(T0(v).finals[0].gameId);
      expect(T0(v).finals).toHaveLength(2);
      expect(JSON.stringify([...v.data, ...ls.m])).not.toMatch(/\d{12,}/);
    }
  });
});

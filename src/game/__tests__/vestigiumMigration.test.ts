// 30 dic 2026 — «el derecho al silencio»: lo guardado no lleva horas.
import { describe, expect, it } from "vitest";
import { migrateStoredTimes } from "../vestigiumMigration";
import { buildFinalVestigium, makeGameId } from "../Vestigium";
import { initialState } from "../state/state";
import { TimeKeeper } from "../time/timeKeeper";
import { mergeTimeConfig } from "../time/timeConfig";

const T = 1767000000000;
const oldId = (n: number) => `local_${T + n}_abc${n}`;
const FINAL = "samsara_final_vestigia_v1";
const old = (n: number, extra = {}) => ({
  time: { version: 1, moves: n }, insight: { version: 1, belt: "oriol", diary: [{ r: n, ms: 9000, chose: "pair" }] },
  version: 1, gameId: oldId(n), playerId: "P1", result: "nirvano", rolls: 60 + n, captures: 3,
  nidanasActivated: 1, maraVisits: 2, avatarsInHumans: 6, durationMs: 500000, completedAt: T + n, ...extra,
});

function store(data: Record<string, string>, full = false) {
  const m = new Map(Object.entries(data));
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error("QuotaExceededError");
      m.set(k, v);
    },
  };
}
/** Cualquier número o texto que contenga una fecha en milisegundos de 2020–2033. */
const hasTime = (s: string) => /1[5-9]\d{11}/.test(s);

describe("migración de lo guardado", () => {
  it("quita las horas y conserva resultados, decisiones y orden", () => {
    const s = store({ [FINAL]: JSON.stringify([old(1), old(2), old(3)]) });
    migrateStoredTimes(s);
    const raw = s.m.get(FINAL)!;
    expect(hasTime(raw)).toBe(false);
    const v = JSON.parse(raw);
    expect(v.map((x: { rolls: number }) => x.rolls)).toEqual([61, 62, 63]);
    expect(v[0]).toEqual({ ...old(1), version: 2, gameId: v[0].gameId, completedAt: undefined });
    expect(v[1].insight.diary).toEqual([{ r: 2, ms: 9000, chose: "pair" }]);
  });

  it("mantiene la relación entre registros de una misma partida", () => {
    const s = store({
      [FINAL]: JSON.stringify([old(1), old(1, { playerId: "P2" }), old(2)]),
      "sg.fanAdviceShown": oldId(2),
    });
    migrateStoredTimes(s);
    const [a, b, c] = JSON.parse(s.m.get(FINAL)!);
    expect(a.gameId).toBe(b.gameId);
    expect(a.gameId).not.toBe(c.gameId);
    expect(s.m.get("sg.fanAdviceShown")).toBe(c.gameId);
  });

  it("limpia huellas periódicas y diagnóstico", () => {
    const s = store({
      samsara_vestigia_v0: JSON.stringify([{ at: T, rolls: 30, level: 1 }]),
      samsara_stall: JSON.stringify({
        v: "diag2", rolls: 9, log: [{ t: T, kind: "stall", msg: `${oldId(1)}|4|idle|9` }],
        prev: { rolls: 5, log: [{ t: T, kind: "x", msg: "y" }], prev: { rolls: 1 } },
      }),
    });
    migrateStoredTimes(s);
    expect(hasTime([...s.m.values()].join())).toBe(false);
    expect(JSON.parse(s.m.get("samsara_vestigia_v0")!)).toEqual([{ rolls: 30, level: 1 }]);
    const d = JSON.parse(s.m.get("samsara_stall")!);
    expect([d.rolls, d.prev.rolls, d.prev.prev]).toEqual([9, 5, undefined]);
  });

  it("repetirla no cambia nada", () => {
    const s = store({ [FINAL]: JSON.stringify([old(1), old(2)]), "sg.fanAdviceShown": oldId(1) });
    migrateStoredTimes(s);
    const once = [...s.m];
    migrateStoredTimes(s);
    expect([...s.m]).toEqual(once);
  });

  it("datos rotos o sin espacio: lo guardado se queda como estaba", () => {
    const data = { [FINAL]: "{roto", samsara_vestigia_v0: '"x"', samsara_stall: "null" };
    const s = store(data);
    migrateStoredTimes(s);
    expect(Object.fromEntries(s.m)).toEqual(data);
    const full = store({ [FINAL]: JSON.stringify([old(1)]) }, true);
    expect(() => migrateStoredTimes(full)).not.toThrow();
    expect(JSON.parse(full.m.get(FINAL)!)).toEqual([old(1)]);
  });
});

describe("lo nuevo nace sin horas", () => {
  it("identificadores opacos y distintos, también sin randomUUID", () => {
    const uuid4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const real = globalThis.crypto;
    const ids = Array.from({ length: 200 }, makeGameId);
    try {
      Object.defineProperty(globalThis, "crypto", { configurable: true, value: { getRandomValues: real.getRandomValues.bind(real) } });
      ids.push(...Array.from({ length: 200 }, makeGameId));
      Object.defineProperty(globalThis, "crypto", { configurable: true, value: undefined });
      ids.push(...Array.from({ length: 200 }, makeGameId));
    } finally {
      Object.defineProperty(globalThis, "crypto", { configurable: true, value: real });
    }
    expect(ids.every((x) => uuid4.test(x))).toBe(true);
    expect(new Set(ids).size).toBe(600);
  });

  it("Vestigium final y reloj de decisiones", () => {
    const v = buildFinalVestigium({ ...initialState, gameId: makeGameId(), gameStartedAt: Date.now() - 60_000, winner: "P1" }, "P1");
    expect(v).not.toHaveProperty("completedAt");
    expect(v.durationMs).toBeGreaterThanOrEqual(60_000);
    let t = T;
    const k = new TimeKeeper(mergeTimeConfig({ turnBudgetMs: 1000, onTurnExpire: "notify" }), ["P1"], () => t);
    const f = { running: true, activePlayer: "P1" as const, turnIndex: 1, rollCount: 1, lostPieces: {}, behind: {} };
    k.frame({ ...f, phase: "rolled" });
    t += 5000;
    k.frame({ ...f, phase: "idle", rollCount: 2 });
    const snap = k.snapshot();
    expect(snap.players.P1!.events).toHaveLength(1);
    // Ningún número del guardado es una hora.
    const nums = JSON.stringify(snap).match(/\d{12,}/g);
    expect(nums).toBeNull();
  });
});

// 30 dic 2026 — «el derecho al silencio»: lo guardado no lleva horas.
import { describe, expect, it } from "vitest";
import { cleanFinal, cleanLocalTimes } from "../vestigiumMigration";
import { buildFinalVestigium, makeGameId, type FinalVestigium } from "../Vestigium";
import { initialState } from "../state/state";
import { TimeKeeper } from "../time/timeKeeper";
import { mergeTimeConfig } from "../time/timeConfig";

const T = 1767000000000;
function store(data: Record<string, string>) {
  const m = new Map(Object.entries(data));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("Vestigia", () => {
  it("C01: desaparece t0 de los pases y se conserva ms y todo lo demás", () => {
    const pass = { r: 3, chose: "pass", ms: 9000, t0: T, turnIndex: 4 };
    const v = { version: 2, gameId: "x", rolls: 5, completedAt: T, insight: { belt: "bruno", moves: 4, diary: [pass, { r: 5, chose: "pair", ms: 1200 }] } };
    const c = cleanFinal(v as unknown as FinalVestigium);
    expect(c).toEqual({
      version: 2, gameId: "x", rolls: 5,
      insight: { belt: "bruno", moves: 4, diary: [{ r: 3, chose: "pass", ms: 9000, turnIndex: 4 }, { r: 5, chose: "pair", ms: 1200 }] },
    });
    expect(cleanFinal(c)).toEqual(c);
  });

  it("el método de medición es aparte de la versión: lo antiguo queda sin declarar", () => {
    expect(cleanFinal({ version: 1, gameId: "x" } as unknown as FinalVestigium)).not.toHaveProperty("clock");
    expect(buildFinalVestigium({ ...initialState, gameId: "y", winner: "P1" }, "P1").clock).toBe("active");
  });
});

describe("lo que sigue en localStorage", () => {
  it("C05: del diagnóstico se va la hora y se quedan los segundos relativos, cien veces", () => {
    const s = store({
      samsara_vestigia_v0: JSON.stringify([{ at: T, rolls: 30, level: 1 }]),
      samsara_stall: JSON.stringify({
        rolls: 9, log: [{ t: T, kind: "a", msg: `local_${T}_ab|4` }, { t: 12, kind: "b", msg: "m" }, { t: 0, kind: "c", msg: "m" }],
        prev: { rolls: 5, log: [{ t: 7, kind: "x", msg: "y" }], prev: { rolls: 1 } },
      }),
    });
    for (let i = 0; i < 100; i++) cleanLocalTimes(s);
    expect([...s.m.values()].join()).not.toMatch(/\d{12,}/);
    expect(JSON.parse(s.m.get("samsara_vestigia_v0")!)).toEqual([{ rolls: 30, level: 1 }]);
    const d = JSON.parse(s.m.get("samsara_stall")!);
    expect(d.log.map((e: { t?: number }) => e.t)).toEqual([undefined, 12, 0]);
    expect(d.prev).toEqual({ rolls: 5, log: [{ t: 7, kind: "x", msg: "y" }] });
  });

  it("datos rotos, o cambiados por otra pestaña a mitad: no se pisan", () => {
    const data = { samsara_vestigia_v0: "{roto", samsara_stall: "null" };
    const s = store(data);
    cleanLocalTimes(s);
    expect(Object.fromEntries(s.m)).toEqual(data);
    const mine = JSON.stringify([{ at: T, rolls: 30 }]);
    const theirs = JSON.stringify([{ at: T, rolls: 30 }, { rolls: 60 }]);
    let reads = 0;
    const set: string[] = [];
    cleanLocalTimes({ getItem: (k) => (k === "samsara_vestigia_v0" ? (reads++ ? theirs : mine) : null), setItem: (_k, v) => void set.push(v) });
    expect(set).toEqual([]);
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
});

describe("F2-06: la decisión abierta", () => {
  const f = (phase: string, rollCount: number) => ({ running: true, activePlayer: "P1" as const, phase, turnIndex: 1, rollCount, lostPieces: { P1: 0 }, behind: {} });
  const cfg = mergeTimeConfig({ turnBudgetMs: 20_000, onTurnExpire: "notify" });
  it("19 s + cierre + 2 s = 21 s, igual que sin cerrar, y sin ninguna hora", () => {
    const run = (close: boolean) => {
      let t = T;
      let k = new TimeKeeper(cfg, ["P1"], () => t);
      k.frame(f("rolled", 1));
      t += 19_000;
      if (close) {
        const snap = k.snapshot();
        expect(JSON.stringify(snap)).not.toMatch(/\d{12,}/);
        t += 50_000_000; // fuera
        k = new TimeKeeper(cfg, ["P1"], () => t, JSON.parse(JSON.stringify(snap)));
        k.frame(f("rolled", 1));
      }
      t += 2_000;
      k.frame(f("idle", 2));
      return k.playerData("P1");
    };
    expect(run(true)).toEqual(run(false));
    expect(run(true)!.decisions[0]).toMatchObject({ voluntaryMs: 21_000, overBudget: true });
  });
});

// 30 dic 2026 — calcular una vez → guardar → confirmar → mostrar.
import { describe, expect, it } from "vitest";
import { TransitionQueue } from "../transitions";

type S = { turn: number; rolled: number | null; log: string[] };
type A = { type: "ROLL" | "MOVE" | "SET" };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function setup(over: { mustSave?: boolean } = {}) {
  const T = { calls: 0, saved: [] as S[], shown: [] as S[], stuck: 0, fail: false, gate: Promise.resolve() };
  const q = new TransitionQueue<S, A>({ turn: 0, rolled: null, log: [] }, {
    reduce: (s, a) => {
      T.calls++;
      if (a.type === "ROLL") return s.rolled !== null ? s : { ...s, rolled: Math.random(), log: [...s.log, "roll"] };
      if (a.type === "MOVE") return s.rolled === null ? s : { ...s, turn: s.turn + 1, rolled: null, log: [...s.log, "move"] };
      return { ...s, log: [...s.log, "set"] };
    },
    mustSave: () => over.mustSave ?? true,
    save: async (s) => {
      await T.gate;
      if (T.fail) throw new Error("full");
      T.saved.push(s);
    },
    show: (s) => T.shown.push(s),
    turnOf: (s) => String(s.turn),
    plays: (a) => a.type !== "SET",
    onStuck: () => T.stuck++,
  });
  return { T, q };
}

describe("TransitionQueue", () => {
  it("no muestra nada hasta que consta guardado, y muestra exactamente lo guardado", async () => {
    const { T, q } = setup();
    let open = () => {};
    T.gate = new Promise<void>((r) => (open = r));
    q.send({ type: "ROLL" });
    await tick(20);
    expect(T.shown).toHaveLength(0);
    open();
    await tick();
    expect(T.shown[0]).toBe(T.saved[0]);
    expect(T.calls).toBe(1);
  });

  it("toques repetidos mientras se guarda: una sola tirada y una sola jugada", async () => {
    const { T, q } = setup();
    let open = () => {};
    T.gate = new Promise<void>((r) => (open = r));
    expect(q.send({ type: "ROLL" })).toBe(true);
    expect(q.send({ type: "ROLL" })).toBe(false);
    open();
    await tick();
    T.gate = new Promise<void>((r) => (open = r));
    expect(q.send({ type: "MOVE" })).toBe(true);
    expect(q.send({ type: "MOVE" })).toBe(false);
    // Un toque de dados sobre la pantalla vieja no tira por el rival.
    expect(q.send({ type: "ROLL" })).toBe(false);
    open();
    await tick();
    expect(T.shown.at(-1)!.log).toEqual(["roll", "move"]);
  });

  it("F2-07, lupa: tocar → guardar → confirmar → alejarse → mover, aunque guardar tarde", async () => {
    const { T, q } = setup();
    q.send({ type: "ROLL" });
    await tick();
    const order: string[] = [];
    let open = () => {};
    T.gate = new Promise<void>((r) => (open = r));
    expect(q.send({ type: "MOVE" }, { ms: 60, onConfirmed: () => order.push(`confirmada, guardadas ${T.saved.length}, visibles ${T.shown.length}`) })).toBe(true);
    // Un segundo toque durante el guardado o la animación no juega ni mueve la cámara.
    expect(q.send({ type: "MOVE" }, { ms: 60, onConfirmed: () => order.push("otra vez") })).toBe(false);
    await tick(200);
    expect(order).toEqual([]);
    expect(T.shown.at(-1)!.log).toEqual(["roll"]);
    open();
    await tick(20);
    expect(order).toEqual(["confirmada, guardadas 2, visibles 1"]);
    expect(T.shown.at(-1)!.log).toEqual(["roll"]);
    await tick(80);
    expect(T.shown.at(-1)!.log).toEqual(["roll", "move"]);
    expect(order).toHaveLength(1);
  });

  it("si el guardado falla, la cámara no se mueve; al reintentar, sí", async () => {
    const { T, q } = setup();
    q.send({ type: "ROLL" });
    await tick();
    T.fail = true;
    let moved = 0;
    q.send({ type: "MOVE" }, { ms: 10, onConfirmed: () => moved++ });
    await tick(30);
    expect([moved, T.stuck, q.settled()]).toEqual([0, 1, false]);
    T.fail = false;
    q.retry();
    await tick(30);
    expect([moved, T.shown.at(-1)!.log.length, q.settled()]).toEqual([1, 2, true]);
  });

  it("si falla, no enseña el resultado; al reintentar guarda EL MISMO", async () => {
    const { T, q } = setup();
    T.fail = true;
    q.send({ type: "ROLL" });
    await tick();
    expect([T.stuck, T.shown.length]).toEqual([1, 0]);
    const hidden = q.current().rolled;
    expect(q.send({ type: "SET" })).toBe(false);
    q.retry();
    await tick();
    expect(T.stuck).toBe(2);
    T.fail = false;
    q.retry();
    await tick();
    expect(T.shown[0].rolled).toBe(hidden);
    expect(T.calls).toBe(1);
  });

  it("otra partida descarta lo pendiente de la anterior", async () => {
    const { T, q } = setup();
    let open = () => {};
    T.gate = new Promise<void>((r) => (open = r));
    q.send({ type: "ROLL" });
    const fresh = { turn: 9, rolled: null, log: ["nueva"] };
    q.adopt(fresh);
    open();
    await tick(10);
    expect(T.shown).toEqual([fresh]);
    q.send({ type: "ROLL" });
    await tick();
    expect(T.shown.at(-1)!.log).toEqual(["nueva", "roll"]);
  });

  it("sin guardado (en línea) publica en el acto, como antes", () => {
    const { T, q } = setup({ mustSave: false });
    q.send({ type: "ROLL" });
    expect(T.shown).toHaveLength(1);
  });
});

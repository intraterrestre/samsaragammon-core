// 11 dic 2026 — sistema temporal central: reparto del tiempo, presupuestos
// y huella del Vestigium, con un reloj simulado (sin esperas reales).
import { describe, expect, it } from "vitest";
import { TimeKeeper, type TimeFrame } from "../timeKeeper";
import { mergeTimeConfig, DEFAULT_TIME_CONFIG } from "../timeConfig";
import { buildTimeTrace, timeObservations } from "../timeTrace";

function setup(over?: Parameters<typeof mergeTimeConfig>[0], opts?: { online?: boolean }) {
  let t = 1_000_000;
  const clock = { advance: (ms: number) => (t += ms), now: () => t };
  const k = new TimeKeeper(mergeTimeConfig(over, opts), ["P1"], clock.now);
  let turnIndex = 0;
  let rolls = 0;
  let lost = 0;
  const frame = (f: Partial<TimeFrame> = {}) =>
    k.frame({
      running: true,
      activePlayer: "P1",
      phase: "idle",
      turnIndex,
      rollCount: rolls,
      lostPieces: { P1: lost, P2: 0 },
      behind: {},
      ...f,
    });
  /** Un turno completo de P1: piensa la tirada y la jugada, luego juega P2. */
  const turn = (rollMs: number, moveMs: number) => {
    frame({ phase: "idle" });
    clock.advance(rollMs);
    rolls += 1;
    frame({ phase: "rolled" });
    clock.advance(moveMs);
    turnIndex += 1;
    frame({ activePlayer: "P2", phase: "idle" });
    clock.advance(5000); // turno del rival: no cuenta
  };
  return { k, clock, frame, turn, loseOne: () => (lost += 1), get turnIndex() { return turnIndex; } };
}

describe("TimeKeeper: reparto del tiempo", () => {
  it("cuenta el tablero por decisión y no el turno del rival", () => {
    const { k, turn } = setup();
    turn(1000, 8000);
    turn(2000, 4000);
    const d = k.playerData("P1")!;
    expect(d.decisions.map((x) => [x.kind, x.voluntaryMs])).toEqual([
      ["roll", 1000],
      ["move", 8000],
      ["roll", 2000],
      ["move", 4000],
    ]);
    expect(d.voluntaryMs.board).toBe(15000);
  });

  it("el tiempo impuesto por el juego no es del jugador", () => {
    const { k, clock, frame } = setup();
    frame({ phase: "rolled" });
    clock.advance(3000);
    k.setImposed("video", true);
    clock.advance(10000);
    k.setImposed("video", false);
    clock.advance(2000);
    frame({ activePlayer: "P2" });
    const d = k.playerData("P1")!;
    expect(d.imposedMs.video).toBe(10000);
    expect(d.decisions[0].voluntaryMs).toBe(5000);
    expect(d.decisions[0].imposedMs).toBe(10000);
  });

  it("la Big Head School y el Espejo tienen su propia cuenta y cuentan para el turno", () => {
    const { k, clock, frame } = setup();
    frame({ phase: "rolled" });
    clock.advance(1000);
    k.setContext("bigHeadSchool", "P1");
    clock.advance(4000);
    k.setContext("mirror", "P1"); // el Espejo, dentro de la consulta
    clock.advance(6000);
    k.setContext("mirror", null);
    k.setContext("bigHeadSchool", null);
    clock.advance(2000);
    frame({ activePlayer: "P2" });
    const d = k.playerData("P1")!;
    expect(d.voluntaryMs.bigHeadSchool).toBe(4000);
    expect(d.voluntaryMs.mirror).toBe(6000);
    expect(d.voluntaryMs.board).toBe(3000);
    expect(d.decisions[0].voluntaryMs).toBe(13000);
    expect(d.visits.bigHeadSchool).toBe(1);
  });

  it("sin contar para el turno en local, la consulta no suma al turno; a distancia siempre suma", () => {
    const over = { contexts: { bigHeadSchool: { countsTowardTurn: false } } };
    for (const online of [false, true]) {
      const { k, clock, frame } = setup(over, { online });
      frame({ phase: "rolled" });
      k.setContext("bigHeadSchool", "P1");
      clock.advance(60_000);
      k.setContext("bigHeadSchool", null);
      frame({ activePlayer: "P2" });
      expect(k.playerData("P1")!.decisions[0].voluntaryMs).toBe(online ? 60_000 : 0);
    }
  });

  it("partida parada (Genesis, ganador): no se mide nada", () => {
    const { k, clock, frame } = setup();
    frame({ running: false });
    clock.advance(30_000);
    frame({ running: false });
    expect(k.playerData("P1")!.voluntaryMs.board).toBe(0);
    expect(k.playerData("P1")!.decisions).toHaveLength(0);
  });
});

describe("TimeKeeper: presupuestos (sin penalización)", () => {
  it("registra el exceso del turno y avisa solo con notify", () => {
    const { k, clock, frame } = setup({ turnBudgetMs: 10_000, onTurnExpire: "notify" });
    const heard: string[] = [];
    k.on((e) => heard.push(e.type));
    frame({ phase: "rolled" });
    clock.advance(9_500);
    k.tick();
    expect(heard).toEqual([]);
    clock.advance(1_000);
    k.tick();
    clock.advance(5_000);
    k.tick(); // una sola vez por decisión
    frame({ activePlayer: "P2" });
    const dec = k.playerData("P1")!.decisions[0];
    expect(heard).toEqual(["turnBudgetExceeded"]);
    expect(dec.overBudget).toBe(true);
    expect(dec.nearLimit).toBe(true);
  });

  it("con 'none' registra pero no avisa; por defecto no hay límites", () => {
    const quiet = setup({ turnBudgetMs: 1000 });
    const heard: string[] = [];
    quiet.k.on((e) => heard.push(e.type));
    quiet.frame({ phase: "rolled" });
    quiet.clock.advance(5000);
    quiet.k.tick();
    expect(heard).toEqual([]);
    expect(quiet.k.playerData("P1")!.events).toHaveLength(1);
    expect(DEFAULT_TIME_CONFIG.turnBudgetMs).toBeNull();
  });

  it("presupuesto propio de la Big Head School, por visita", () => {
    const { k, clock, frame } = setup({ contexts: { bigHeadSchool: { budgetMs: 20_000, onExpire: "notify" } } });
    const heard: string[] = [];
    k.on((e) => heard.push(e.type === "contextBudgetExceeded" ? e.context : e.type));
    frame({ phase: "rolled" });
    k.setContext("bigHeadSchool", "P1");
    clock.advance(25_000);
    k.tick();
    k.setContext("bigHeadSchool", null);
    k.setContext("bigHeadSchool", "P1"); // nueva visita, nuevo presupuesto
    clock.advance(5_000);
    k.tick();
    expect(heard).toEqual(["bigHeadSchool"]);
  });
});

describe("Huella temporal del Vestigium", () => {
  it("detecta el cambio de ritmo después de perder una ficha", () => {
    const s = setup();
    for (let i = 0; i < 4; i++) s.turn(1000, 4000);
    for (let i = 0; i < 2; i++) {
      s.loseOne(); // el rival captura antes de este turno
      s.turn(1000, 20_000);
    }
    const trace = buildTimeTrace(s.k.playerData("P1")!);
    expect(trace.afterLoss).toEqual({ moves: 2, medianMs: 20_000 });
    const keys = timeObservations(trace).map((o) => o.key);
    expect(keys).toContain("time.obs.afterLossSlower");
  });

  it("observa sin juzgar: lento, rápido, Big Head School", () => {
    const slow = setup();
    for (let i = 0; i < 4; i++) slow.turn(1000, 30_000);
    expect(timeObservations(buildTimeTrace(slow.k.playerData("P1")!)).map((o) => o.key)).toContain("time.obs.slow");
    const fast = setup();
    for (let i = 0; i < 4; i++) fast.turn(500, 1500);
    expect(timeObservations(buildTimeTrace(fast.k.playerData("P1")!)).map((o) => o.key)).toContain("time.obs.fast");
  });

  it("sobrevive a una recarga (snapshot)", () => {
    const a = setup();
    a.turn(1000, 7000);
    const snap = a.k.snapshot();
    const b = new TimeKeeper(mergeTimeConfig(), ["P1"], () => 0, JSON.parse(JSON.stringify(snap)));
    expect(b.playerData("P1")!.voluntaryMs.board).toBe(8000);
  });
});

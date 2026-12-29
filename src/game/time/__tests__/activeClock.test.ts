// 29 dic 2026 — el teléfono bloqueado no es tiempo de reflexión.
import { describe, expect, it } from "vitest";
import { ActiveClock, BEAT_MS } from "../activeClock";
import { TimeKeeper } from "../timeKeeper";
import { DEFAULT_TIME_CONFIG } from "../timeConfig";
import { buildTimeTrace } from "../timeTrace";

const HOUR = 3_600_000;
function setup() {
  let t = 1_000_000;
  const clock = new ActiveClock(() => t);
  /** Tiempo con la app a la vista: con sus latidos. */
  const awake = (ms: number) => {
    for (let left = ms; left > 0; left -= BEAT_MS) {
      t += Math.min(left, BEAT_MS);
      clock.beat();
    }
  };
  return { clock, awake, asleep: (ms: number) => (t += ms), wall: () => t };
}

describe("ActiveClock", () => {
  it("con la app a la vista avanza como el reloj normal", () => {
    const { clock, awake } = setup();
    const a = clock.now();
    awake(47_300);
    expect(clock.now() - a).toBe(47_300);
  });

  it("se detiene mientras está oculta, también si se consulta entonces", () => {
    const { clock, awake, asleep } = setup();
    const a = clock.now();
    awake(4_000);
    clock.hide();
    asleep(HOUR);
    expect(clock.now() - a).toBe(4_000);
    clock.show();
    awake(6_000);
    expect(clock.now() - a).toBe(10_000);
  });

  it("detecta el equipo dormido aunque el navegador no avise", () => {
    const { clock, awake, asleep } = setup();
    const a = clock.now();
    awake(10_000);
    asleep(HOUR);
    expect(clock.now() - a).toBe(10_000 + BEAT_MS);
  });

  it("avisos repetidos de ocultar o mostrar no descuentan dos veces", () => {
    const { clock, awake, asleep } = setup();
    const a = clock.now();
    clock.hide();
    clock.hide();
    asleep(HOUR);
    clock.show();
    clock.show();
    awake(2_000);
    expect(clock.now() - a).toBe(2_000);
  });

  it("nunca va hacia atrás", () => {
    const { clock, awake, asleep } = setup();
    let last = clock.now();
    const check = () => {
      const n = clock.now();
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    };
    for (let i = 0; i < 20; i++) {
      awake(1_234 * (i + 1)); check();
      if (i % 2) clock.hide();
      asleep(20_000 * i); check();
      clock.show(); check();
    }
  });

  it("awaySince solo cuenta la ausencia posterior al inicio de la partida", () => {
    const { clock, awake, asleep, wall } = setup();
    clock.hide(); asleep(HOUR); clock.show();
    const start = wall();
    awake(5_000);
    clock.hide(); asleep(60_000);
    expect(clock.awaySince(start)).toBe(60_000);
    clock.show(); awake(5_000);
    expect(wall() - start - clock.awaySince(start)).toBe(10_000);
  });
});

it("huella: 10 s pensando + 1 h de llamada = 10 s de decisión", () => {
  const { clock, awake, asleep } = setup();
  const k = new TimeKeeper(DEFAULT_TIME_CONFIG, ["P1"], () => clock.now());
  const f = (phase: string, rollCount: number) => ({
    running: true, activePlayer: "P1" as const, phase, turnIndex: 1, rollCount, lostPieces: {}, behind: {},
  });
  k.frame(f("rolled", 1));
  awake(4_000);
  clock.hide(); asleep(HOUR); clock.show();
  awake(6_000);
  k.frame(f("idle", 2));
  expect(buildTimeTrace(k.playerData("P1")!).longestMoveMs).toBe(10_000);
});

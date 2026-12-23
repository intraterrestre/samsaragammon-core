// 23 dic 2026 — lecturas del diario: libertad efectiva y comparaciones.
import { describe, expect, it } from "vitest";
import { computeReadings, huntChoice } from "../mirrorReadings";
import type { DiaryEntry } from "../decisionDiary";

const E = (p: Partial<DiaryEntry>): DiaryEntry => ({
  r: 1, dice: [1, 2], opts: { n: 4, cap: 1, pair: 1, alone: 2, rayo: 0 }, forced: "free",
  chose: "alone", intoDest: false, me: 0, rival: 0, mara: 0, asked: false, ms: 1000, ...p,
});

describe("diario: libertad efectiva", () => {
  it("cinco jugadas que obligan a comer no son una elección", () => {
    expect(huntChoice(E({ opts: { n: 5, cap: 5, pair: 0, alone: 0, rayo: 0 } }))).toBe(false);
    expect(huntChoice(E({ forced: "impulse" }))).toBe(false);
    expect(huntChoice(E({}))).toBe(true);
  });
  it("la contradicción compara ganando y perdiendo", () => {
    const d = [
      ...[1, 2, 3, 4, 5].map((r) => E({ r, me: 4, rival: 1, chose: r === 1 ? "capture" : "pair" })),
      ...[6, 7, 8, 9, 10].map((r) => E({ r, me: 1, rival: 4, chose: r <= 9 ? "capture" : "alone" })),
    ];
    const R = computeReadings([d]);
    expect(R.contradiction.ahead).toMatchObject({ taken: 1, of: 5, pct: 20 });
    expect(R.contradiction.behind).toMatchObject({ taken: 4, of: 5, pct: 80 });
    expect(R.hunter.of).toBe(10);
  });
  it("el superviviente compara con y sin fichas en Mara", () => {
    const d = [
      ...[1, 2, 3].map((r) => E({ r, mara: 2, chose: "pair" })),
      ...[4, 5, 6].map((r) => E({ r, mara: 0, chose: "alone" })),
    ];
    const R = computeReadings([d]);
    expect(R.survivor.withMara.pct).toBe(100);
    expect(R.survivor.whole.pct).toBe(0);
  });
});

describe("el espejo madura", () => {
  it("indicio, tendencia, patrón y transformación", async () => {
    const { stageOf, rollRichness } = await import("../mirrorReadings");
    const many = (n: number, chose: DiaryEntry["chose"]) => Array.from({ length: n }, (_, i) => E({ r: i, chose }));
    expect(stageOf(computeReadings([many(4, "capture")]).hunter, 1).stage).toBe("hint");
    expect(stageOf(computeReadings([many(8, "capture")]).hunter, 1).stage).toBe("trend");
    expect(stageOf(computeReadings([many(16, "capture")]).hunter, 1).stage).toBe("pattern");
    const ch = stageOf(computeReadings([many(6, "capture"), many(6, "pair")]).hunter, 2);
    expect(ch).toMatchObject({ stage: "change", before: 100, now: 0 });
    expect(rollRichness(E({ opts: { n: 0, cap: 0, pair: 0, alone: 0, rayo: 0 } }))).toBe(0);
  });
});

describe("el superviviente: juntarse, dentro o fuera", () => {
  it("cuenta parejas dentro del destino y por el camino", () => {
    const d = [
      E({ r: 1, chose: "pair", to: "hungry_ghost" }),
      E({ r: 2, chose: "pair", to: "animals" }),
      E({ r: 3, chose: "alone", to: "animals" }),
      E({ r: 4, chose: "pair", to: "hungry_ghost" }),
    ];
    const R = computeReadings([d], "hungry_ghost");
    expect(R.survivor.all).toMatchObject({ taken: 3, of: 4 });
    expect(R.survivor.pairsIn).toBe(2);
    expect(R.survivor.pairsOut).toBe(1);
  });
});

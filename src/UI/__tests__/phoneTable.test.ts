import { describe, expect, it } from "vitest";
import { fitsPhoneTable, phoneTableLayout } from "../tableLayout";
import { clearOfTarget } from "../RebornHint";
import { tableStep } from "../tableStep";
import { buildTesterScenario } from "../../game/tester/scenarios";
import { initialState } from "../../game/state/state";
import { getAllLegalMoves, isPhase2 } from "../../game/rules/legalMoves";
import { getMoveOptionsForPlayer } from "../../game/rules/getMoveOptionsForPlayer";
import type { GameState } from "../../game/types";

const rolled = (dice: [number, number]): GameState =>
  ({ ...buildTesterScenario(initialState, "777"), turn: "P1", phase: "rolled", rollOptions: dice }) as GameState;

describe("mesa de móvil: distribución", () => {
  it("solo en teléfonos apaisados", () => {
    expect(fitsPhoneTable(844, 390)).toBe(true);
    expect(fitsPhoneTable(844, 308)).toBe(true);
    expect(fitsPhoneTable(390, 844)).toBe(false);
    expect(fitsPhoneTable(1180, 820)).toBe(false);
    expect(fitsPhoneTable(1440, 800)).toBe(false);
  });

  it("la rueda cabe entera, a la derecha, y deja sitio para decidir", () => {
    for (const [w, h, safe] of [[844, 390, 47], [844, 308, 47], [667, 375, 0], [932, 430, 59]] as const) {
      const l = phoneTableLayout(w, h, safe);
      const cx = w / 2 + l.dx + l.scale * (772 - 550);
      const r = 296 * l.scale;
      expect(cx + r).toBeLessThanOrEqual(w);
      expect(r * 2).toBeLessThanOrEqual(h);
      expect(l.panelRight).toBeCloseTo(cx - r);
      expect(l.panelRight).toBeGreaterThan(260);
      // Más grande que la escena completa de siempre.
      expect(l.scale).toBeGreaterThan(Math.min(w / 1116, h / 636));
    }
  });
});

describe("cartel de renacimiento", () => {
  it("nunca tapa la ficha que señala", () => {
    const target = { x: 424, r: 21 };
    const w = clearOfTarget(172, 230, target);
    expect(172 + w).toBeLessThan(target.x - target.r);
    expect(clearOfTarget(172, 230, { x: 700, r: 21 })).toBe(230);
    expect(clearOfTarget(172, 230, null)).toBe(230);
  });
});

describe("mesa de móvil: pasos", () => {
  it("en Fase 2 pregunta Avatar, Veneno y destino, y solo ofrece lo que acepta el motor", () => {
    const s = rolled([2, 1]);
    const moves = getAllLegalMoves(s, "P1");
    const base = { moves, phase2: isPhase2(s, "P1") };
    expect(base.phase2).toBe(true);
    const a = tableStep({ ...base, selected: "pig", venom: null, confirmed: false });
    if (a.kind !== "piece") throw new Error(a.kind);
    let n = 0;
    for (const piece of a.pieces) {
      const b = tableStep({ ...base, selected: piece, venom: null, confirmed: true });
      if (b.kind !== "venom") throw new Error(b.kind);
      for (const venom of b.venoms) {
        const c = tableStep({ ...base, selected: piece, venom, confirmed: true });
        if (c.kind !== "target") throw new Error(c.kind);
        const real = getMoveOptionsForPlayer(
          { ...s, selectedPiece: { ...s.selectedPiece, P1: piece }, selectedVenom: { ...s.selectedVenom, P1: venom } },
          "P1"
        );
        expect(c.all).toEqual(real);
        expect(new Set(c.options.map((o) => o.toPos))).toEqual(new Set(real.map((o) => o.toPos)));
        n += c.options.length;
      }
    }
    expect(n).toBeGreaterThan(3);
  });

  it("si solo puede moverse el que acaba de volver, no hace elegir ficha", () => {
    const s = { ...rolled([2, 1]), justReturnedFromMara: { P1: { hell: true }, P2: {} } } as GameState;
    const moves = getAllLegalMoves(s, "P1");
    expect(new Set(moves.map((m) => m.avatar))).toEqual(new Set(["hell"]));
    const step = tableStep({ moves, phase2: true, selected: "hell", venom: null, confirmed: false });
    expect(step).toMatchObject({ kind: "venom", piece: "hell", canGoBack: false });
  });

  it("sin jugadas no pregunta nada", () => {
    expect(tableStep({ moves: [], phase2: true, selected: "hell", venom: null, confirmed: true })).toEqual({ kind: "none" });
  });
});

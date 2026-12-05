import { describe, it, expect, beforeAll } from "vitest";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { lotusVisualState, lotusLeaveWarning } from "../lotusVisual";
import { getAllLegalMoves } from "../../rules/legalMoves";
import { applyLegalMove, formationProgress } from "../../bot/buddhaBot";
import { REALM_PIECE_ORDER, type GameState, type RealmPieceKind } from "../../types";

beforeAll(() => { console.log = () => {}; console.info = () => {}; console.warn = () => {}; });

function finalScenario(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "lv" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  return reducer(s, { type: "TESTER_SCENARIO", name: "final" } as never);
}

describe("estados visuales del loto (A, B, D)", () => {
  it("A: con loto y en Humanos → fulfilled", () => {
    const s = finalScenario();
    expect(lotusVisualState(s, "P1", "humans")).toBe("fulfilled");
  });
  it("B: con loto pero fuera de Humanos → waiting (también en Mara)", () => {
    const s = finalScenario();
    const out = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, humans: { ...s.realmPieces.P1.humans!, pos: 5 } } } } as GameState;
    expect(lotusVisualState(out, "P1", "humans")).toBe("waiting");
    const mara = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, humans: { ...s.realmPieces.P1.humans!, inLimbo: true } } } } as GameState;
    expect(lotusVisualState(mara, "P1", "humans")).toBe("waiting");
  });
  it("D: capturado sin loto → lost; nunca capturado sin loto → nada", () => {
    const s = finalScenario();
    const noLotus = { ...s, consolidatedAvatars: { ...s.consolidatedAvatars, P1: { ...s.consolidatedAvatars.P1, humans: false } } } as GameState;
    expect(lotusVisualState(noLotus, "P1", "humans")).toBe(null);
    const captured = { ...noLotus, realmPieces: { ...noLotus.realmPieces, P1: { ...noLotus.realmPieces.P1, humans: { ...noLotus.realmPieces.P1.humans!, everCaptured: true } } } } as GameState;
    expect(lotusVisualState(captured, "P1", "humans")).toBe("lost");
  });
});

describe("aviso C (el halo late)", () => {
  it("se enciende solo si las jugadas del elegido lo sacan de Humanos y existe otra que no", () => {
    const base = finalScenario();
    let on = 0, off = 0, checked = 0;
    for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
      const rolled = { ...base, phase: "rolled", rollOptions: [a, b] } as GameState;
      for (const kind of REALM_PIECE_ORDER as readonly RealmPieceKind[]) {
        if (lotusVisualState(rolled, "P1", kind) !== "fulfilled") continue;
        const s = { ...rolled, selectedPiece: { ...rolled.selectedPiece, P1: kind } } as GameState;
        const before = formationProgress(s, "P1");
        const moves = getAllLegalMoves(s, "P1");
        const keeps = (m: (typeof moves)[number]) => formationProgress(applyLegalMove(s, "P1", m), "P1") >= before;
        const mine = moves.filter((m) => (m.avatar ?? m.option.pieceKind) === kind);
        const expected = mine.length > 0 && !mine.some(keeps) && moves.some(keeps);
        const w = lotusLeaveWarning(s);
        expect(!!w).toBe(expected);
        if (w) { on++; expect(w).toEqual({ player: "P1", kind }); } else off++;
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(on).toBeGreaterThan(0); // existe al menos una tirada que lo dispara
    expect(off).toBeGreaterThan(0);
    (globalThis as any).process.stdout.write(`aviso C: ${on} encendidos / ${off} apagados en ${checked} casos\n`);
  });
  it("antes de tirar no avisa (no se conocen los dados)", () => {
    const s = finalScenario();
    expect(lotusLeaveWarning({ ...s, selectedPiece: { ...s.selectedPiece, P1: "humans" } } as GameState)).toBe(null);
  });
});

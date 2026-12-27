// 27 dic 2026 — experimento: el Rayo protege la cueva (solo con lightningShield).
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { getAllLegalMoves } from "../../rules/legalMoves";
import { BELTS, lightningAvailable } from "../belts";
import type { GameState, PlayerId, RealmPieceKind } from "../../types";

const orig = { log: console.log, warn: console.warn };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; });
afterAll(() => { console.log = orig.log; console.warn = orig.warn; });

const bruno = { ...BELTS.bruno, impulses: ["PIG" as const], lightning: true, lightningFrom: 1, lightningShield: true };
function game(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "cs" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  return reducer(s, { type: "SET_BELT_GAME", profiles: { P1: bruno, P2: BELTS.margot } } as never);
}
const place = (s: GameState, p: PlayerId, k: RealmPieceKind, pos: number): GameState => ({
  ...s, realmPieces: { ...s.realmPieces, [p]: { ...s.realmPieces[p], [k]: { ...s.realmPieces[p][k]!, pos, inLimbo: false } } },
});

describe("Rayo que protege la cueva", () => {
  it("con 1 Avatar en el negro ya se puede invocar", () => {
    const s = place(game(), "P1", "deva", 10);
    expect(lightningAvailable(s, "P1")).toBe(true);
  });
  it("con el escudo activo, Margot no puede pisar un Bruno solo dentro del negro", () => {
    // Margot (P2) con su Cochino en 12 y tirada 1-1: alcanza la 11.
    let s = place(game(), "P1", "deva", 11);
    s = { ...s, pieces: { ...s.pieces, P2: { ...s.pieces.P2, pig: { ...s.pieces.P2.pig, pos: 12 } } } };
    s = { ...s, turn: "P2", phase: "rolled", rollOptions: [1, 1] } as GameState;
    const hits = (x: GameState) => getAllLegalMoves(x, "P2").filter((m) => m.option.toPos === 11).length;
    expect(hits(s)).toBeGreaterThan(0);
    expect(hits({ ...s, beltShield: { P1: true } })).toBe(0);
  });
});

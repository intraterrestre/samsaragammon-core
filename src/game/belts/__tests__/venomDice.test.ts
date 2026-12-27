// 25 dic 2026 — experimento: dados admitidos por cada Veneno (solo si el perfil lo define).
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { getAllLegalMoves } from "../../rules/legalMoves";
import { BELTS, type BeltProfile } from "../belts";
import type { GameState } from "../../types";

const orig = { log: console.log, warn: console.warn };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; });
afterAll(() => { console.log = orig.log; console.warn = orig.warn; });

function game(p1: BeltProfile): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "vd" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  s = reducer(s, { type: "SET_BELT_GAME", profiles: { P1: p1, P2: BELTS.bruno } } as never);
  return { ...s, turn: "P1", phase: "rolled", rollOptions: [2, 5] } as GameState;
}
const choicesBy = (s: GameState, venom: string) =>
  new Set(getAllLegalMoves(s, "P1").filter((m) => m.venom === venom).map((m) => m.option.choice));

describe("dados por Veneno", () => {
  it("sin definir, cada Veneno admite A, B y A+B (Margot de hoy)", () => {
    const s = game(BELTS.margot);
    expect(choicesBy(s, "pig")).toEqual(new Set(["A", "B", "AB"]));
    expect(choicesBy(s, "snake")).toEqual(new Set(["A", "B", "AB"]));
  });
  it("Cochino A o B: desaparece la suma solo para el Cochino", () => {
    const s = game({ ...BELTS.margot, venomDice: { pig: ["A", "B"] } });
    expect(choicesBy(s, "pig")).toEqual(new Set(["A", "B"]));
    expect(choicesBy(s, "snake")).toEqual(new Set(["A", "B", "AB"]));
  });
  it("Serpiente solo A+B", () => {
    const s = game({ ...BELTS.margot, venomDice: { snake: ["AB"] } });
    expect(choicesBy(s, "snake")).toEqual(new Set(["AB"]));
    expect(choicesBy(s, "pig")).toEqual(new Set(["A", "B", "AB"]));
  });
});

describe("hacia atrás (experimento)", () => {
  it("el Cochino con venomBackward A/B añade destinos hacia atrás, sin la suma", () => {
    const s = game({ ...BELTS.bruno, venomBackward: { pig: ["A", "B"] } });
    const back = getAllLegalMoves(s, "P1").filter((m) => m.venom === "pig" && m.option.backward);
    expect(new Set(back.map((m) => m.option.choice))).toEqual(new Set(["A", "B"]));
    const pig = s.pieces.P1.pig.pos;
    // P1 gira en sentido horario: hacia atrás = restar.
    expect(new Set(back.map((m) => m.option.toPos))).toEqual(new Set([(pig - 2 + 24) % 24, (pig - 5 + 24) % 24]));
  });
  it("sin el perfil no hay jugadas hacia atrás", () => {
    const s = game(BELTS.margot);
    expect(getAllLegalMoves(s, "P1").some((m) => m.option.backward)).toBe(false);
  });
});

describe("retroceso solo con el dado menor (experimento)", () => {
  it("con 2 y 5, solo retrocede 2", () => {
    const s = game({ ...BELTS.bruno, venomBackward: { pig: ["MIN"] } });
    const back = getAllLegalMoves(s, "P1").filter((m) => m.option.backward);
    const pig = s.pieces.P1.pig.pos;
    expect(new Set(back.map((m) => m.option.toPos))).toEqual(new Set([(pig - 2 + 24) % 24]));
  });
});

describe("solo el Bruno de Margot retrocede (experimento)", () => {
  it("retrocede Bruno, no los otros cinco", () => {
    const s = game({ ...BELTS.margot, venomBackward: { pig: ["MIN"] }, backwardAvatars: ["hungry_ghost"] });
    const back = getAllLegalMoves(s, "P1").filter((m) => m.option.backward);
    expect(back.length).toBeGreaterThan(0);
    expect(new Set(back.map((m) => m.avatar))).toEqual(new Set(["hungry_ghost"]));
  });
});

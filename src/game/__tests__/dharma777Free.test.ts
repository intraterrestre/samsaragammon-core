// 5 dic 2026 — premortem «perdonar»: el 777 en cualquier reino solo existe
// si ruleVariants.d777AnyRealm está activo; sin él, la regla es la actual.
import { describe, it, expect, beforeAll } from "vitest";
import { reducer } from "../state/reducer";
import { initialState } from "../state/state";
import { getDharma777Opportunity } from "../dharma777";
import { getAllLegalMoves } from "../rules/legalMoves";
import { realmFromPos, canonicalRealmFromPos } from "../../UI/realm";
import type { GameState } from "../types";

beforeAll(() => { console.log = () => {}; console.info = () => {}; console.warn = () => {}; });

function scenario(name: string): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "d777" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  return reducer(s, { type: "TESTER_SCENARIO", name } as never);
}

function outsideHumansDharma(base: GameState) {
  let found = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const s = { ...base, phase: "rolled", rollOptions: [a, b] } as GameState;
    for (const m of getAllLegalMoves(s, s.turn)) {
      if (realmFromPos(m.option.toPos) !== "HUMAN" && getDharma777Opportunity(s, s.turn, m.option)) found++;
    }
  }
  return found;
}

describe("777 en cualquier reino (variante experimental)", () => {
  it("con la regla actual nunca se ofrece fuera de Humanos", () => {
    for (const name of ["final", "777", "666", "fandango"]) {
      expect(outsideHumansDharma(scenario(name))).toBe(0);
    }
  });
  it("con la variante se ofrece también fuera de Humanos", () => {
    let total = 0;
    for (const name of ["final", "777", "666", "fandango"]) {
      const s = reducer(scenario(name), { type: "SET_RULE_VARIANTS", variants: { d777AnyRealm: true } } as never);
      total += outsideHumansDharma(s);
    }
    expect(total).toBeGreaterThan(0);
  });
  it("reino de origen: solo fuera de Humanos si es el reino del perdonado", () => {
    let total = 0;
    for (const name of ["final", "777", "666", "fandango"]) {
      const base = reducer(scenario(name), { type: "SET_RULE_VARIANTS", variants: { d777HomeRealm: true } } as never);
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
        const s = { ...base, phase: "rolled", rollOptions: [a, b] } as GameState;
        for (const m of getAllLegalMoves(s, s.turn)) {
          const spared = getDharma777Opportunity(s, s.turn, m.option);
          if (spared && realmFromPos(m.option.toPos) !== "HUMAN") {
            expect(canonicalRealmFromPos(m.option.toPos)).toBe(spared);
            total++;
          }
        }
      }
    }
    expect(total).toBeGreaterThan(0);
  });
  it("la variante se conserva al reiniciar la partida", () => {
    const s = reducer(scenario("final"), { type: "SET_RULE_VARIANTS", variants: { d777AnyRealm: true } } as never);
    expect(reducer(s, { type: "RESET" } as never).ruleVariants).toEqual({ d777AnyRealm: true });
  });
});

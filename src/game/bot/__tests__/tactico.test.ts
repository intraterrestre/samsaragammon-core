// 25 dic 2026 — política táctica del bot: solo valora distinto, nunca
// cambia reglas ni el Flechazo.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { BELTS } from "../../belts/belts";
import { chooseBotMove, defaultPolicy, evaluate, tacticalMode } from "../buddhaBot";
import type { GameState, PlayerId, RealmPieceKind } from "../../types";

const orig = { log: console.log, warn: console.warn };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; });
afterAll(() => { console.log = orig.log; console.warn = orig.warn; });

function base(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "t" } as GameState;
  return reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
}
const margotBruno = () =>
  reducer(base(), { type: "SET_BELT_GAME", profiles: { P1: BELTS.margot, P2: BELTS.bruno } } as never);
function place(s: GameState, p: PlayerId, k: RealmPieceKind, pos: number): GameState {
  return { ...s, realmPieces: { ...s.realmPieces, [p]: { ...s.realmPieces[p], [k]: { ...s.realmPieces[p][k]!, pos, inLimbo: false, maraLevel: null } } } };
}

describe("bot táctico", () => {
  it("las cintas usan la política táctica; el Flechazo sigue con v2", () => {
    expect(defaultPolicy(margotBruno())).toBe("tactico");
    expect(defaultPolicy(base())).toBe("v2");
  });

  const toMara = (s: GameState, p: PlayerId, k: RealmPieceKind): GameState => ({
    ...s, realmPieces: { ...s.realmPieces, [p]: { ...s.realmPieces[p], [k]: { ...s.realmPieces[p][k]!, inLimbo: true, maraLevel: 1 } } },
  });

  it("comer a un Avatar lejos de su destino vale menos que para v2 (renace al azar, a menudo más cerca)", () => {
    // Bruno (P2) va a Preta (9–12) girando al revés: desde 13 le falta casi una vuelta.
    const far = place(margotBruno(), "P2", "deva", 13);
    const eaten = toMara(far, "P2", "deva");
    const gain = (pol: "v2" | "tactico") => evaluate(eaten, "P1", pol) - evaluate(far, "P1", pol);
    expect(gain("tactico")).toBeLessThan(gain("v2"));
  });

  it("comer a un Avatar que ya está en su destino sigue valiendo", () => {
    const home = place(margotBruno(), "P2", "deva", 10);
    const eaten = toMara(home, "P2", "deva");
    expect(evaluate(eaten, "P1", "tactico")).toBeGreaterThan(evaluate(home, "P1", "tactico"));
  });

  it("igualdad al empezar", () => {
    expect(tacticalMode(margotBruno(), "P1")).toBe("igual");
  });

  it("no toca el azar del juego: con su propio generador, Math.random no se usa", () => {
    let s = { ...margotBruno(), phase: "rolled", rollOptions: [3, 5], turn: "P1" } as GameState;
    const real = Math.random;
    let calls = 0;
    Math.random = () => { calls++; return 0.5; };
    try {
      let r = 0.3;
      chooseBotMove(s, "P1", "normal", () => (r = (r * 9301 + 49297) % 1), "tactico");
    } finally { Math.random = real; }
    expect(calls).toBe(0);
  });
});

// 7 dic 2026 — entregar 3 monedas Nidana ELEGIDAS por el loto del último Avatar.
import { describe, it, expect } from "vitest";
import { initialState } from "../state/state";
import { reducer } from "../state/reducer";
import { NIDANA_LIST } from "../nidanas";
import { REALM_PIECE_ORDER, type GameState } from "../types";
import { botRedeemStake, redeemConsequences } from "../finalAttachment";

const N = (n: number) => NIDANA_LIST[n - 1];
function setup(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "t" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  s = reducer(s, { type: "TESTER_SKIP_TO_STEP", step: 5 } as never);
  const pos = [0, 21, 22, 23, 0, 22];
  const rp: any = { ...s.realmPieces.P1 };
  REALM_PIECE_ORDER.forEach((k, i) => (rp[k] = { ...(rp[k] ?? {}), unlocked: true, inLimbo: false, pos: pos[i], everCaptured: k === "deva" }));
  const cons: any = {};
  REALM_PIECE_ORDER.forEach((k) => (cons[k] = k !== "deva"));
  return {
    ...s,
    turn: "P1",
    realmPieces: { ...s.realmPieces, P1: rp },
    consolidatedAvatars: { ...s.consolidatedAvatars, P1: cons },
    avatarNidana: { P1: { hungry_ghost: N(2), hell: N(3), animals: N(6), humans: N(9), asura: N(11) } as any, P2: {} as any },
    boardNidanas: {},
    ruleVariants: { d777HomeRealm: true, final666: true, nidanaRedeem: 3, nidanaRedeemAt5Only: true },
  } as GameState;
}

describe("REDEEM_LOTUS_NIDANAS con monedas elegidas", () => {
  it("entrega exactamente las elegidas y da el loto", () => {
    const s = setup();
    const n = reducer(s, { type: "REDEEM_LOTUS_NIDANAS", player: "P1", avatar: "deva", stake: [N(6), N(9), N(11)] } as never);
    expect(n.consolidatedAvatars.P1.deva).toBe(true);
    expect(n.avatarNidana.P1.hungry_ghost).toBe(N(2));
    expect(n.avatarNidana.P1.hell).toBe(N(3));
    expect(n.avatarNidana.P1.animals).toBeUndefined();
    expect(Object.values(n.boardNidanas).filter(Boolean).length).toBe(3);
  });
  it("rechaza selecciones inválidas", () => {
    const s = setup();
    const bad = [
      [N(6), N(9)],
      [N(6), N(6), N(9)],
      [N(6), N(9), N(12)],
    ];
    for (const st of bad) expect(reducer(s, { type: "REDEEM_LOTUS_NIDANAS", player: "P1", avatar: "deva", stake: st } as never)).toBe(s);
  });
  it("no deja usar monedas apostadas en un 666 vivo", () => {
    const s = { ...setup(), snakeBet: { byPlayer: "P1", targetAvatar: "deva", roundsLeft: 3, stake: [N(6), N(9)] } } as any as GameState;
    expect(reducer(s, { type: "REDEEM_LOTUS_NIDANAS", player: "P1", avatar: "deva", stake: [N(6), N(9), N(11)] } as never)).toBe(s);
  });
  it("consecuencias y elección de Buddha conservan el enlace 2+3", () => {
    const s = setup();
    const c = redeemConsequences(s, "P1", [N(2), N(6), N(9)]);
    expect(c.linksBroken).toEqual([2]);
    expect(c.loseShield).toEqual(["hungry_ghost", "animals", "humans"]);
    const pick = botRedeemStake(s, "P1", "deva")!;
    expect(pick.sort()).toEqual([N(6), N(9), N(11)].sort());
    expect(redeemConsequences(s, "P1", pick).linksKept).toEqual([2]);
  });
});

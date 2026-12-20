// 19 dic 2026 — Samsara Matrix: pruebas del perfil de cinta.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { reducer } from "../../state/reducer";
import { initialState } from "../../state/state";
import { getMoveOptionsForPlayer } from "../../rules/getMoveOptionsForPlayer";
import { getAllLegalMoves } from "../../rules/legalMoves";
import { applyLegalMove, getBotActions } from "../../bot/buddhaBot";
import { checkNirvana } from "../../victory/nirvana";
import { BELTS, beltStartPos, type BeltProfile } from "../belts";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind } from "../../types";
import { muralZoneFromPos } from "../../../UI/realm";

const orig = { log: console.log, warn: console.warn };
beforeAll(() => { console.log = () => {}; console.warn = () => {}; });
afterAll(() => { console.log = orig.log; console.warn = orig.warn; });

function base(): GameState {
  let s = { ...initialState, gameStartedAt: 1, gameId: "belts" } as GameState;
  s = reducer(s, { type: "SET_GENESIS_UI_COMPLETE" } as never);
  return s;
}
function belt(p1: BeltProfile = BELTS.bruno, p2: BeltProfile = BELTS.bruno): GameState {
  return reducer(base(), { type: "SET_BELT_GAME", profiles: { P1: p1, P2: p2 } } as never);
}
function place(s: GameState, p: PlayerId, k: RealmPieceKind, pos: number): GameState {
  return {
    ...s,
    realmPieces: { ...s.realmPieces, [p]: { ...s.realmPieces[p], [k]: { ...s.realmPieces[p][k]!, pos, inLimbo: false, maraLevel: null } } },
  };
}
function placeVenom(s: GameState, p: PlayerId, pos: number, v: "pig" | "snake" = "pig"): GameState {
  return { ...s, pieces: { ...s.pieces, [p]: { ...s.pieces[p], [v]: { ...s.pieces[p][v], pos, inLimbo: false, maraLevel: null } } } };
}
const rolled = (s: GameState, a: number, b: number, turn: PlayerId = "P1"): GameState =>
  ({ ...s, turn, phase: "rolled", rollOptions: [a, b] }) as GameState;
const sel = (s: GameState, p: PlayerId, k: RealmPieceKind, v: "pig" | "snake" = "pig"): GameState =>
  ({ ...s, selectedPiece: { ...s.selectedPiece, [p]: k }, selectedVenom: { ...s.selectedVenom, [p]: v } }) as GameState;
/** Saca del camino todos los Avatares de un jugador (a casillas lejanas, de dos en dos). */
function park(s: GameState, p: PlayerId, squares: number[]): GameState {
  REALM_PIECE_ORDER.forEach((k, i) => { s = place(s, p, k, squares[Math.floor(i / 2)]); });
  return s;
}

describe("perfil de cinta", () => {
  it("sin perfil, el juego no cambia: el Flechazo no define belts", () => {
    expect(base().belts).toBeUndefined();
  });

  it("Bruno empieza con los seis Avatares y solo el Cochino, en la etapa de Whitman", () => {
    const s = belt();
    for (const p of ["P1", "P2"] as PlayerId[]) {
      expect(REALM_PIECE_ORDER.every((k) => s.realmPieces[p][k]?.unlocked && !s.realmPieces[p][k]?.inLimbo)).toBe(true);
      expect(s.pieces[p].pig.inLimbo).toBe(false);
      expect(s.pieces[p].snake.inLimbo).toBe(true);
      expect(s.pieces[p].rooster.inLimbo).toBe(true);
      expect(s.realmProgress[p].currentRealmStep).toBe(6);
    }
  });

  it("en la cinta negra nadie recibe lotos al empezar, aunque Bruno salga de Humanos", () => {
    const s = belt();
    expect(Object.values(s.consolidatedAvatars.P1).filter(Boolean)).toHaveLength(0);
    expect(Object.values(s.consolidatedAvatars.P2).filter(Boolean)).toHaveLength(0);
  });

  it("los dos jugadores empiezan a 12 casillas de su destino", () => {
    // Con la pintura recolocada (19 dic): negro 9–12, frente a Humanos.
    expect(beltStartPos(BELTS.bruno, "P1")).toBe(21);
    expect(beltStartPos(BELTS.bruno, "P2")).toBe(0);
    expect(beltStartPos(BELTS.margot, "P1")).toBe(1);
    expect(beltStartPos(BELTS.margot, "P2")).toBe(4);
    expect(beltStartPos(BELTS.oriol, "P1")).toBe(9);
    expect(beltStartPos(BELTS.oriol, "P2")).toBe(12);
  });

  it("solo se calcula desde los Venenos de la cinta", () => {
    const s = rolled(belt(), 2, 5);
    const moves = getAllLegalMoves(s, "P1");
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every((m) => m.venom === "pig")).toBe(true);
  });

  it("un espíritu nunca captura; Bruno sí", () => {
    let s = belt();
    s = park(s, "P1", [5, 6, 7]);
    s = park(s, "P2", [20, 21, 22]);
    s = placeVenom(s, "P1", 5);
    s = place(s, "P2", "deva", 8); // ficha rival sola a 3 del Cochino de P1
    s = rolled(s, 3, 6);
    const spirit = getMoveOptionsForPlayer(sel(s, "P1", "hell"), "P1");
    expect(spirit.some((o) => o.toPos === 8)).toBe(false);
    const bruno = getMoveOptionsForPlayer(sel(s, "P1", "hungry_ghost"), "P1");
    const cap = bruno.find((o) => o.toPos === 8);
    expect(cap?.meaning).toBe("IMPACT");
    const after = applyLegalMove(s, "P1", { avatar: "hungry_ghost", venom: "pig", option: cap! });
    expect(after.realmPieces.P2.deva?.inLimbo).toBe(true);
  });

  it("dos espíritus apilados bloquean a Bruno", () => {
    let s = belt();
    s = park(s, "P1", [5, 6, 7]);
    s = park(s, "P2", [8, 21, 22]); // hungry_ghost y hell de P2 en la 8
    s = placeVenom(s, "P1", 5);
    s = rolled(s, 3, 6);
    const bruno = getMoveOptionsForPlayer(sel(s, "P1", "hungry_ghost"), "P1");
    expect(bruno.some((o) => o.toPos === 8)).toBe(false);
  });

  it("Bruno pasa sobre una Nidana sin recogerla y la Nidana sigue allí", () => {
    let s = belt();
    s = park(s, "P1", [5, 6, 7]);
    s = park(s, "P2", [20, 21, 22]);
    s = placeVenom(s, "P1", 5);
    // casilla 8 = Deva (5-8, blanco): el Avatar que podría recogerla es deva
    s = { ...s, boardNidanas: { 8: "IGNORANCE" } } as GameState;
    s = rolled(s, 3, 6);
    const opt = getMoveOptionsForPlayer(sel(s, "P1", "deva"), "P1").find((o) => o.toPos === 8)!;
    const after = applyLegalMove(s, "P1", { avatar: "deva", venom: "pig", option: opt });
    expect(after.realmPieces.P1.deva?.pos).toBe(8);
    expect(after.boardNidanas[8]).toBe("IGNORANCE");
    expect(Object.values(after.avatarNidana.P1).filter(Boolean)).toHaveLength(0);
  });

  it("Mara: 2 lances devuelven la ficha en la tirada del rival; 3, en la propia", () => {
    for (const [rolls, expectBackAt] of [[2, 2], [3, 3]] as const) {
      const prof = { ...BELTS.bruno, maraRolls: rolls };
      let s = belt(prof, prof);
      s = { ...s, realmPieces: { ...s.realmPieces, P2: { ...s.realmPieces.P2, deva: { ...s.realmPieces.P2.deva!, pos: -1, inLimbo: true, maraLevel: 1 } } } };
      let back = 0;
      for (let r = 1; r <= 4 && !back; r++) {
        s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
        if (!s.realmPieces.P2.deva?.inLimbo) back = r;
      }
      expect(back).toBe(expectBackAt);
    }
  });

  it("el regreso de Mara evita el destino si la cinta lo pide", () => {
    const prof = { ...BELTS.bruno, rebirthAvoidsDestination: true };
    for (let i = 0; i < 30; i++) {
      let s = belt(prof, prof);
      s = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, deva: { ...s.realmPieces.P1.deva!, pos: -1, inLimbo: true, maraLevel: 2 } } } };
      s = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
      const pos = s.realmPieces.P1.deva!.pos;
      expect(muralZoneFromPos(pos)).not.toBe("PRETA");
      expect(muralZoneFromPos(pos)).not.toBe("HUMAN");
    }
  });

  it("seis Avatares caben en el negro y ganan por presencia, sin lotos", () => {
    let s = belt();
    s = park(s, "P1", [9, 10, 11]);
    expect(checkNirvana(s, "P1")).toBe(true);
    s = place(s, "P1", "deva", 5);
    expect(checkNirvana(s, "P1")).toBe(false);
  });

  it("victoria inmediata si el regreso de Mara completa la formación", () => {
    let s = belt();
    s = park(s, "P1", [9, 10, 11]);
    s = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, deva: { ...s.realmPieces.P1.deva!, pos: -1, inLimbo: true, maraLevel: 2 } } } };
    // El regreso cae al azar en una casilla libre fuera de Humanos: se repite
    // la tirada desde el mismo estado hasta que caiga en el negro.
    let won = false;
    for (let i = 0; i < 200 && !won; i++) {
      const r = reducer({ ...s, phase: "idle", rollOptions: null } as GameState, { type: "ROLL" } as never);
      const pos = r.realmPieces.P1.deva!.pos;
      if (!r.realmPieces.P1.deva!.inLimbo && muralZoneFromPos(pos) === "PRETA") {
        expect(r.winner).toBe("P1");
        won = true;
      } else if (!r.realmPieces.P1.deva!.inLimbo) {
        expect(r.winner ?? null).toBe(null);
      }
    }
    expect(won).toBe(true);
  });

  it("si no queda jugada legal, el pase funciona", () => {
    let s = belt();
    // Todos los Avatares de P1 en la 5 con el Cochino; P2 bloquea la 7 y la 11 con pilas.
    s = park(s, "P1", [5, 5, 5]);
    s = placeVenom(s, "P1", 5);
    s = park(s, "P2", [7, 11, 20]);
    s = rolled(s, 2, 6); // 5+2=7 bloqueada, 5+6=11 bloqueada, 5+8=13 libre (AB)
    const level2 = { ...s, level: 2 } as GameState; // sin suma A+B
    expect(getAllLegalMoves(level2, "P1")).toHaveLength(0);
    const after = reducer(level2, { type: "PASS_NO_MOVES", player: "P1" } as never);
    expect(after.turn).toBe("P2");
  });

  it("sin Nidanas no hay 666, 777 ni Fandango", () => {
    let s = belt();
    s = { ...s, avatarNidana: { P1: { hungry_ghost: "IGNORANCE", hell: "FORMATIONS" }, P2: { hungry_ghost: "CONSCIOUSNESS" } } } as GameState;
    const bet = reducer(s, { type: "REQUEST_SNAKE_BET", player: "P1", targetAvatar: "humans" } as never);
    expect(bet.pendingSnakeBet ?? null).toBe(null);
    const trade = reducer(s, { type: "SEND_TRADE_OFFER", player: "P1", offer: "IGNORANCE", want: "CONSCIOUSNESS" } as never);
    expect(trade.pendingTrade ?? null).toBe(null);
  });

  it("Whitman canónico (preparado): perdona sin poder capturar, y esa jugada nunca se ejecuta", () => {
    const w: BeltProfile = { ...BELTS.whitman, capturers: ["hungry_ghost", "hell"], forgivers: [...REALM_PIECE_ORDER], impulses: [] };
    let s = belt(w, w);
    s = park(s, "P1", [21, 22, 5]); // dos en Humanos (21), dos en 22, dos en 5
    s = place(s, "P1", "humans", 21);
    s = place(s, "P1", "asura", 5);
    s = place(s, "P1", "deva", 6); // deva sola en 6 para poder moverse sin impulsos
    s = placeVenom(s, "P1", 5);
    s = { ...s, pieces: { ...s.pieces, P1: { ...s.pieces.P1, snake: { ...s.pieces.P1.snake, pos: 5 }, rooster: { ...s.pieces.P1.rooster, pos: 5 } } } };
    s = park(s, "P2", [15, 16, 17]);
    s = place(s, "P2", "deva", 8);
    s = { ...s, ruleVariants: { d777AnyRealm: true } }; // el 777 «libre» de referencia
    s = rolled(s, 3, 6);
    const asSpirit = sel(s, "P1", "asura");
    expect(getMoveOptionsForPlayer(asSpirit, "P1").some((o) => o.toPos === 8)).toBe(false);
    const forgive = getMoveOptionsForPlayer(asSpirit, "P1", { includeForgiveOnly: true }).find((o) => o.toPos === 8);
    expect(forgive?.forgiveOnly).toBe(true);
    const actions = getBotActions(s, "P1");
    expect(actions.some((a) => a.kind === "dharma777" && a.move.avatar === "asura")).toBe(true);
    const moved = reducer(asSpirit, { type: "CONSCIOUS_MOVE", option: forgive!, allOptions: [] } as never);
    expect(moved).toBe(asSpirit);
  });
});

// 20 dic 2026 — playtest de Federico: con la rueda nueva la cueva de Bruno
// está en Humanos y al empezar salía «ALL IN HUMANS… BUT NO LOTUS».
import { finalAttachmentInfo } from "../../finalAttachment";
describe("cintas sin lotos: sin panel del último apego", () => {
  it("Bruno en la cueva (Humanos) no ve el panel", () => {
    const s = belt();
    for (const p of ["P1", "P2"] as PlayerId[]) {
      expect(muralZoneFromPos(beltStartPos(BELTS.bruno, p, s.trackSize))).toBe("HUMAN");
      expect(finalAttachmentInfo(s, p)).toBeNull();
    }
  });
  it("Margot tampoco", () => {
    const s = belt(BELTS.margot, BELTS.margot);
    expect(finalAttachmentInfo(s, "P1")).toBeNull();
    expect(finalAttachmentInfo(s, "P2")).toBeNull();
  });
  it("el Flechazo sigue mostrándolo con los seis en Humanos sin loto", () => {
    let s = base();
    s = { ...s, realmProgress: { P1: { ...s.realmProgress.P1, currentRealmStep: 6 }, P2: { ...s.realmProgress.P2, currentRealmStep: 6 } } } as GameState;
    for (const k of REALM_PIECE_ORDER) {
      s = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, [k]: { ...(s.realmPieces.P1[k] ?? { id: `P1-${k}`, kind: k }), pos: 0, inLimbo: false, maraLevel: null, unlocked: true } } } } as GameState;
    }
    expect(s.belts).toBeFalsy();
    expect(finalAttachmentInfo(s, "P1")).not.toBeNull();
  });
});

// 20 dic 2026 — El Rayo de Bruno (experimental).
import { lightningAvailable } from "../belts";
describe("El Rayo de Bruno", () => {
  const RAYO = { ...BELTS.bruno, lightning: true };
  /** P1: cinco en la 12 con el Cochino, Margot en Mara. P2 lejos (casilla 3). */
  function fiveIn(profile: BeltProfile = RAYO): GameState {
    let s = belt(profile, profile);
    for (const k of REALM_PIECE_ORDER) s = place(s, "P1", k, 12);
    s = placeVenom(s, "P1", 12);
    s = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, hell: { ...s.realmPieces.P1.hell!, inLimbo: true, pos: -1 } } } } as GameState;
    s = park(s, "P2", [3, 3, 3]);
    s = placeVenom(s, "P2", 3);
    return s;
  }
  const pigAlone = (s: GameState, p: PlayerId = "P1") => getAllLegalMoves(s, p).filter((m) => m.avatar === null);

  it("con 5 en el negro, el Cochino puede moverse solo y nadie sale del reino", () => {
    const s = rolled(fiveIn(), 3, 4);
    expect(lightningAvailable(s, "P1")).toBe(true);
    const moves = pigAlone(s);
    expect(moves.length).toBeGreaterThan(0);
    const after = applyLegalMove(s, "P1", moves[0]);
    expect(after.pieces.P1.pig.pos).not.toBe(12);
    for (const k of REALM_PIECE_ORDER.filter((k) => k !== "hell")) expect(after.realmPieces.P1[k]!.pos).toBe(12);
  });
  it("sin la variante, o con solo 4 en el negro, no hay Rayo", () => {
    expect(pigAlone(rolled(fiveIn(BELTS.bruno), 3, 4))).toHaveLength(0);
    const four = place(fiveIn(), "P1", "animals", 20);
    expect(pigAlone(rolled(four, 3, 4))).toHaveLength(0);
  });
  it("el Cochino del Rayo no captura", () => {
    let s = fiveIn();
    s = place(s, "P2", "humans", 15); // sola en 12+3
    const moves = pigAlone(rolled(s, 3, 4));
    expect(moves.some((m) => m.option.toPos === 15)).toBe(false);
  });
  it("si cazan al Cochino solo, nadie está obligado a salir del negro; al volver, el Rayo sigue", () => {
    let s = fiveIn();
    s = placeVenom(s, "P1", 16); // el Cochino salió con el Rayo
    // Bruno negro (P2, sentido decreciente) sale desde su Cochino en 19: con un 3 cae en 16.
    s = place(s, "P2", "hungry_ghost", 3);
    s = placeVenom(s, "P2", 19);
    const cap = getAllLegalMoves(sel(rolled(s, 3, 5, "P2"), "P2", "hungry_ghost"), "P2").find(
      (m) => m.avatar === "hungry_ghost" && m.option.toPos === 16
    );
    expect(cap).toBeTruthy();
    const after = applyLegalMove(rolled(s, 3, 5, "P2"), "P2", cap!);
    expect(after.pieces.P1.pig.inLimbo).toBe(true);
    // Sin motor: P1 no tiene ninguna jugada que saque a un Avatar del negro.
    const p1 = getAllLegalMoves(rolled({ ...after, turn: "P1" } as GameState, 1, 2), "P1");
    expect(p1).toHaveLength(0);
    // Vuelve el Cochino (a la 5): el Rayo sigue disponible.
    const back = placeVenom({ ...after, turn: "P1" } as GameState, "P1", 5);
    expect(lightningAvailable(back, "P1")).toBe(true);
    expect(pigAlone(rolled(back, 1, 2)).length).toBeGreaterThan(0);
  });
  it("el impulso del Cochino tiene prioridad: el Avatar recién vuelto de Mara juega primero", () => {
    const prof = { ...RAYO, impulses: ["PIG" as const] };
    // Cinco en el negro; Oriol acaba de volver de Mara y renació en la 20.
    let s = fiveIn(prof);
    s = place(s, "P1", "hell", 12);
    s = place(s, "P1", "animals", 20);
    s = { ...s, justReturnedFromMara: { ...(s.justReturnedFromMara ?? {}), P1: { animals: true } } } as GameState;
    const moves = getAllLegalMoves(rolled(s, 3, 4), "P1");
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every((m) => m.avatar === "animals")).toBe(true);
  });
});

describe("El Rayo de Bruno: selección", () => {
  it("tocar el Cochino lo elige solo y la jugada se ejecuta como en la pantalla", () => {
    const RAYO = { ...BELTS.bruno, lightning: true };
    let s = belt(RAYO, RAYO);
    for (const k of REALM_PIECE_ORDER) s = place(s, "P1", k, 12);
    s = placeVenom(s, "P1", 12);
    s = { ...s, realmPieces: { ...s.realmPieces, P1: { ...s.realmPieces.P1, hell: { ...s.realmPieces.P1.hell!, inLimbo: true, pos: -1 } } } } as GameState;
    s = park(s, "P2", [3, 3, 3]);
    s = placeVenom(s, "P2", 3);
    s = rolled(s, 2, 5);
    // Primero un Avatar (el Cochino queda elegido con él), luego el Cochino: queda solo.
    s = reducer(s, { type: "SELECT_PIECE", player: "P1", piece: "hungry_ghost" } as never);
    expect(s.selectedVenom.P1).toBe("pig");
    s = reducer(s, { type: "SELECT_PIECE", player: "P1", piece: "pig" } as never);
    expect(s.selectedPiece.P1).toBe("pig");
    const opts = getMoveOptionsForPlayer(s, "P1");
    expect(opts.length).toBeGreaterThan(0);
    expect(opts.every((o) => o.pieceKind === "pig")).toBe(true);
    const after = reducer(s, { type: "CONSCIOUS_MOVE", option: opts[0], allOptions: opts } as never);
    expect(after.pieces.P1.pig.pos).toBe(opts[0].toPos);
    expect(after.turn).toBe("P2");
  });
});

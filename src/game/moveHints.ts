// src/game/moveHints.ts — 23 dic 2026 (Federico: «es casi imposible que sepas
// las casillas por numeración; el color es más fácil»). En las cintas, cada
// destino posible del Avatar elegido lleva un símbolo:
//   ⚔️ come · 🛡️ forma pareja (queda protegido) · ⚠️ queda solo y el rival
//   puede comérselo con alguna tirada.
// No cambia reglas: simula la jugada con el mismo reducer y prueba las 21
// tiradas posibles del rival.

import { applyLegalMove } from "./bot/buddhaBot";
import { getAllLegalMoves, type LegalMove } from "./rules/legalMoves";
import { REALM_PIECE_ORDER } from "./types";
import type { GameState, MoveOption, PlayerId } from "./types";

export type MoveHint = "capture" | "pair" | "danger" | null;

const ROLLS: [number, number, number][] = [];
for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push([a, b, a === b ? 1 : 2]);

/** ⚠️ solo si el rival se lo come con al menos esta parte de las 36 tiradas. */
export const DANGER_MIN = 9 / 36;

const same = (a: MoveOption, b: MoveOption) =>
  a.pieceKind === b.pieceKind && a.choice === b.choice && a.toPos === b.toPos && a.fromPos === b.fromPos && a.value === b.value;

export function hintFor(state: GameState, p: PlayerId, opt: MoveOption, legal: LegalMove[]): MoveHint {
  if (opt.meaning === "IMPACT") return "capture";
  const m = legal.find((x) => same(x.option, opt));
  if (!m || !m.avatar) return null;
  let after: GameState;
  try {
    after = applyLegalMove(state, p, m);
  } catch {
    return null;
  }
  const me = after.realmPieces[p]?.[m.avatar];
  if (!me || me.inLimbo) return null;
  const pos = me.pos;
  const mates = REALM_PIECE_ORDER.filter((k) => {
    const a = after.realmPieces[p]?.[k];
    return a && a.unlocked && !a.inLimbo && a.pos === pos;
  }).length;
  if (mates >= 2) return "pair";
  const opp: PlayerId = p === "P1" ? "P2" : "P1";
  let hits = 0;
  for (const [a, b, w] of ROLLS) {
    const rolled = { ...after, turn: opp, phase: "rolled", rollOptions: [a, b] } as GameState;
    try {
      if (getAllLegalMoves(rolled, opp).some((x) => x.option.meaning === "IMPACT" && x.option.toPos === pos)) hits += w;
    } catch {
      return null;
    }
  }
  if (hits / 36 >= DANGER_MIN) return "danger";
  return null;
}

export function moveHints(state: GameState, p: PlayerId, options: MoveOption[]): Map<MoveOption, MoveHint> {
  const out = new Map<MoveOption, MoveHint>();
  if (!options.length) return out;
  const legal = getAllLegalMoves(state, p);
  for (const o of options) out.set(o, hintFor(state, p, o, legal));
  return out;
}

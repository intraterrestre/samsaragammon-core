// src/UI/tableStep.ts — 30 dic 2026: qué pregunta toca en la mesa de móvil.
// Puro y sin reglas propias: solo ordena las jugadas legales en pasos.
import type { BasePieceKind, MoveOption, PieceKind } from "../game/types";
import type { LegalMove } from "../game/rules/legalMoves";

export type TableStep =
  | { kind: "none" }
  | { kind: "piece"; pieces: PieceKind[] }
  | { kind: "venom"; piece: PieceKind; venoms: BasePieceKind[]; canGoBack: boolean }
  | {
      kind: "target";
      piece: PieceKind;
      options: MoveOption[];
      /** La lista completa que espera el motor junto a la opción elegida. */
      all: MoveOption[];
      showVenom: boolean;
      canGoBack: boolean;
    };

const uniq = <T,>(xs: T[]) => [...new Set(xs)];

export function tableStep(p: {
  moves: LegalMove[];
  phase2: boolean;
  selected: PieceKind | undefined;
  venom: BasePieceKind | null;
  /** La ficha elegida se eligió en ESTA tirada. */
  confirmed: boolean;
}): TableStep {
  if (!p.moves.length) return { kind: "none" };
  const pieces = uniq(p.moves.map((m) => m.option.pieceKind));
  const chosen = p.selected && pieces.includes(p.selected) ? p.selected : null;
  // Con una sola ficha posible no se pregunta, pero solo si ya está elegida en
  // el juego: si no, tocarla es lo que la elige.
  if (!chosen || (!p.confirmed && pieces.length > 1)) return { kind: "piece", pieces };

  const mine = p.moves.filter((m) => m.option.pieceKind === chosen);
  const canGoBack = pieces.length > 1;
  if (p.phase2) {
    const venoms = uniq(mine.map((m) => m.venom).filter((v): v is BasePieceKind => !!v));
    if (!p.venom || !venoms.includes(p.venom)) return { kind: "venom", piece: chosen, venoms, canGoBack };
    const all = mine.filter((m) => m.venom === p.venom).map((m) => m.option);
    return { kind: "target", piece: chosen, options: dedupe(all), all, showVenom: false, canGoBack: true };
  }
  const options = dedupe(mine.map((m) => m.option));
  return {
    kind: "target",
    piece: chosen,
    options,
    all: p.moves.map((m) => m.option),
    // Antes de Oriol, un Avatar va con un Veneno distinto según el destino.
    showVenom: options.some((o) => !!o.venomId),
    canGoBack,
  };
}

/** Dos dados que llevan al mismo sitio con el mismo Veneno son la misma jugada. */
function dedupe(options: MoveOption[]): MoveOption[] {
  const seen = new Set<string>();
  return options.filter((o) => {
    const k = `${o.toPos}|${o.venomId ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

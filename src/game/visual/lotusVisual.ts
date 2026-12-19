// src/game/visual/lotusVisual.ts — 5 dic 2026, premortem «el tablero comunica».
// Estado visual del loto de cada Avatar (solo presentación, ninguna regla):
//   "fulfilled" A — loto + en Humanos: cuenta para el 6/6 (halo dorado).
//   "waiting"   B — loto ganado pero fuera de Humanos: no cuenta (loto apagado).
//   "lost"      D — capturado antes de ganar su loto: solo 666/777 (loto vacío).
//   null          — ni loto ni captura previa: nada que mostrar.
// Y el aviso C: eliges un Avatar cumplido cuyas jugadas lo sacarían de
// Humanos teniendo otra jugada que no — el halo late. No prohíbe nada.
import type { GameState, PlayerId, RealmPieceKind } from "../types";
import { realmFromPos } from "../../UI/realm";
import { getAllLegalMoves } from "../rules/legalMoves";
import { applyLegalMove, formationProgress } from "../bot/buddhaBot";

export type LotusVisual = "fulfilled" | "waiting" | "lost" | null;

export function lotusVisualState(s: GameState, p: PlayerId, k: RealmPieceKind): LotusVisual {
  const a = s.realmPieces[p]?.[k];
  if (!a?.unlocked) return null;
  // 19 dic 2026 — cintas por presencia: sin lotos que mostrar.
  if (s.belts?.[p]?.victory === "presence") return null;
  if (s.consolidatedAvatars[p]?.[k]) {
    return !a.inLimbo && realmFromPos(a.pos) === "HUMAN" ? "fulfilled" : "waiting";
  }
  return a.everCaptured ? "lost" : null;
}

export function lotusLeaveWarning(s: GameState): { player: PlayerId; kind: RealmPieceKind } | null {
  const player = s.turn;
  if (s.phase !== "rolled" || s.winner) return null;
  const kind = s.selectedPiece[player] as RealmPieceKind | undefined;
  if (!kind || lotusVisualState(s, player, kind) !== "fulfilled") return null;
  const before = formationProgress(s, player);
  const moves = getAllLegalMoves(s, player);
  const keeps = (m: (typeof moves)[number]) =>
    formationProgress(applyLegalMove(s, player, m), player) >= before;
  const mine = moves.filter((m) => (m.avatar ?? m.option.pieceKind) === kind);
  if (mine.length === 0 || mine.some(keeps)) return null;
  return moves.some(keeps) ? { player, kind } : null;
}

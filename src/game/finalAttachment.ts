// src/game/finalAttachment.ts
//
// 6 dic 2026 (noche) — premortem «el último apego» (?ultimo=nidanas).
// Lectura pura del GameState para explicar al jugador, cuando está en 5/6
// y a su último Avatar le falta el loto, sus TRES caminos de liberación
// y qué condición le falta a cada uno:
//   666 · el riesgo     — apostar 2 Nidanas (Chat Fandango)
//   777 · la compasión  — perdonar una captura
//   ×3  · la previsión  — pagar 3 Nidanas (REDEEM_LOTUS_NIDANAS)
// No cambia nada del juego: usa las mismas condiciones que el reducer.
import { humansRevealed } from "./rules/humansReveal";
import { countNirvanaFormationProgress } from "./victory/nirvana";
import { realmFromPos } from "../UI/realm";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind } from "./types";
import type { NidanaId } from "./nidanas";

export const lastAttachmentActive = (s: GameState) =>
  !!s.ruleVariants?.nidanaRedeem && !!s.ruleVariants?.nidanaRedeemAt5Only;

const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

/** Nidanas que el jugador porta y puede usar (no apostadas en su 666 vivo). */
export function freeNidanas(s: GameState, p: PlayerId): NidanaId[] {
  const locked: readonly NidanaId[] = s.snakeBet?.byPlayer === p ? s.snakeBet.stake ?? [] : [];
  return Object.values(s.avatarNidana[p] ?? {}).filter((id): id is NidanaId => !!id && !locked.includes(id));
}

export type FinalAttachmentInfo = {
  missing: RealmPieceKind;
  inHumans: boolean;
  inMara: boolean;
  wasCaptured: boolean;
  nidanas: number; // libres
  cost: number;
  bet: "available" | "needNidanas" | "running" | "pending";
  betTurns: number;
  d777: "ready" | "needHumans" | "needWhitman";
  redeem: "available" | "needHumans" | "needNidanas";
};

/** null si el jugador NO está en su último apego (5/6 y al que falta le falta el loto). */
export function finalAttachmentInfo(s: GameState, p: PlayerId): FinalAttachmentInfo | null {
  if (!lastAttachmentActive(s) || s.winner) return null;
  if (countNirvanaFormationProgress(s, p) !== 5) return null;
  const missing = REALM_PIECE_ORDER.find((k) => {
    const a = s.realmPieces[p]?.[k];
    return !(a?.unlocked && !a.inLimbo && realmFromPos(a.pos) === "HUMAN" && s.consolidatedAvatars[p]?.[k]);
  });
  if (!missing) return null;
  if (s.consolidatedAvatars[p]?.[missing]) return null; // tiene loto: solo le falta volver a Humanos
  const a = s.realmPieces[p]?.[missing];
  if (!a?.unlocked) return null;
  const inMara = !!a.inLimbo;
  const inHumans = !inMara && realmFromPos(a.pos) === "HUMAN" && humansRevealed(s);
  const cost = s.ruleVariants?.nidanaRedeem ?? 3;
  const nid = freeNidanas(s, p).length;
  const bet =
    s.snakeBet?.byPlayer === p ? "running" : s.pendingSnakeBet?.byPlayer === p ? "pending" : nid >= 2 ? "available" : "needNidanas";
  const d777 = !inHumans ? "needHumans" : s.realmProgress[other(p)].currentRealmStep !== 6 ? "needWhitman" : "ready";
  const redeem = !inHumans ? "needHumans" : nid < cost ? "needNidanas" : "available";
  return {
    missing, inHumans, inMara, wasCaptured: !!a.everCaptured, nidanas: nid, cost,
    bet, betTurns: s.snakeBet?.byPlayer === p ? s.snakeBet.roundsLeft : 0, d777, redeem,
  };
}

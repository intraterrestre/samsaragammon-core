// src/game/finalAttachment.ts
//
// 6 dic 2026 (noche) — premortem «el último apego». Lectura pura del
// GameState para explicar al jugador por qué todavía no gana y cuáles son
// sus caminos para conseguir los lotos que faltan:
//   666 · el riesgo     — apostar 2 Nidanas (Chat Fandango)
//   777 · la compasión  — perdonar una captura
//   ×3  · la previsión  — pagar 3 Nidanas (solo con ?ultimo=nidanas y en 5/6)
//
// 7 dic 2026 — playtest de Federico: tenía los seis Avatares en Humanos,
// no ganaba y no sabía por qué (no estaba en 5/6: le faltaban DOS lotos).
// Ahora también se activa cuando los seis están en Humanos sin ser 6/6,
// con o sin el parámetro. No cambia nada del juego.
import { humansRevealed } from "./rules/humansReveal";
import { countNirvanaFormationProgress, isVictoryEnabled } from "./victory/nirvana";
import { realmFromPos } from "../UI/realm";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind } from "./types";
import type { NidanaId } from "./nidanas";

/** Variante de reglas «el último apego» (?ultimo=nidanas). */
export const lastAttachmentActive = (s: GameState) =>
  !!s.ruleVariants?.nidanaRedeem && !!s.ruleVariants?.nidanaRedeemAt5Only;

const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

/** Nidanas que el jugador porta y puede usar (no apostadas en su 666 vivo). */
export function freeNidanas(s: GameState, p: PlayerId): NidanaId[] {
  const locked: readonly NidanaId[] = s.snakeBet?.byPlayer === p ? s.snakeBet.stake ?? [] : [];
  return Object.values(s.avatarNidana[p] ?? {}).filter((id): id is NidanaId => !!id && !locked.includes(id));
}

export type FinalAttachmentInfo = {
  progress: number; // cuántos cuentan ya para el 6/6
  atFive: boolean;
  /** Avatares que NO tienen loto todavía (lo que de verdad falta). */
  lotusless: RealmPieceKind[];
  missing: RealmPieceKind; // el principal: el primero sin loto que esté en Humanos
  inHumans: boolean;
  inMara: boolean;
  wasCaptured: boolean;
  nidanas: number; // libres
  cost: number;
  variant: boolean;
  bet: "available" | "needNidanas" | "running" | "pending";
  betTurns: number;
  d777: "ready" | "needHumans" | "needWhitman";
  redeem: "available" | "needHumans" | "needNidanas" | "need5" | "off";
};

/**
 * null si no hace falta explicar nada. Si no, el jugador está atascado
 * por los lotos: o está en 5/6 y al que falta le falta el loto, o tiene
 * a los seis en Humanos y aun así no es 6/6.
 */
export function finalAttachmentInfo(s: GameState, p: PlayerId): FinalAttachmentInfo | null {
  if (s.winner || !isVictoryEnabled(s, p)) return null;
  const progress = countNirvanaFormationProgress(s, p);
  if (progress >= 6) return null;
  const pieces = REALM_PIECE_ORDER.map((k) => ({ k, a: s.realmPieces[p]?.[k] }));
  if (pieces.some(({ a }) => !a?.unlocked)) return null;
  const inH = (k: RealmPieceKind) => {
    const a = s.realmPieces[p]?.[k];
    return !!a && !a.inLimbo && realmFromPos(a.pos) === "HUMAN";
  };
  const allInHumans = REALM_PIECE_ORDER.every(inH);
  const lotusless = REALM_PIECE_ORDER.filter((k) => !s.consolidatedAvatars[p]?.[k]);
  if (lotusless.length === 0) return null; // todos tienen loto: solo falta volver a Humanos
  if (!(progress === 5 || allInHumans)) return null;
  const missing = lotusless.find(inH) ?? lotusless[0];
  const a = s.realmPieces[p]![missing]!;
  const inMara = !!a.inLimbo;
  const inHumans = inH(missing) && humansRevealed(s);
  const variant = lastAttachmentActive(s);
  const cost = s.ruleVariants?.nidanaRedeem ?? 3;
  const nid = freeNidanas(s, p).length;
  const bet =
    s.snakeBet?.byPlayer === p ? "running" : s.pendingSnakeBet?.byPlayer === p ? "pending" : nid >= 2 ? "available" : "needNidanas";
  const d777 = !inHumans ? "needHumans" : s.realmProgress[other(p)].currentRealmStep !== 6 ? "needWhitman" : "ready";
  const redeem = !variant
    ? "off"
    : progress !== 5
      ? "need5"
      : !inHumans
        ? "needHumans"
        : nid < cost
          ? "needNidanas"
          : "available";
  return {
    progress, atFive: progress === 5, lotusless, missing, inHumans, inMara,
    wasCaptured: !!a.everCaptured, nidanas: nid, cost, variant,
    bet, betTurns: s.snakeBet?.byPlayer === p ? s.snakeBet.roundsLeft : 0, d777, redeem,
  };
}

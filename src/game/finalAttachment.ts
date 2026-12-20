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
import { nidanaLinkLows } from "./rules/nidanaLink";
import { beltOf } from "./belts/belts";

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
  // 20 dic 2026 — en las cintas sin lotos (Bruno, Margot: victoria por
  // presencia) no hay último apego. Con la rueda nueva la cueva de Bruno
  // está en Humanos y el panel salía al empezar.
  const belt = beltOf(s, p);
  if (belt && belt.victory !== "lotus") return null;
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

// 7 dic 2026 — elegir las 3 monedas del último apego: qué pasa con cada
// selección (escudos que se pierden, enlaces que se rompen o se quedan).
export function redeemConsequences(s: GameState, p: PlayerId, stake: readonly NidanaId[]) {
  const carried = s.avatarNidana[p] ?? {};
  const after: Partial<Record<RealmPieceKind, NidanaId>> = {};
  const loseShield: RealmPieceKind[] = [];
  for (const k of REALM_PIECE_ORDER) {
    const id = carried[k];
    if (!id) continue;
    if (stake.includes(id)) loseShield.push(k);
    else after[k] = id;
  }
  const before = nidanaLinkLows(carried);
  const kept = nidanaLinkLows(after);
  return { loseShield, linksKept: kept, linksBroken: before.filter((n) => !kept.includes(n)) };
}

/**
 * Buddha (bot): elige las 3 monedas que menos le cuestan. Romper un enlace
 * pesa 3; dejar sin escudo a un Avatar que ya cuenta (loto + en Humanos)
 * pesa 2; a cualquier otro, 1. El Avatar que recibe el loto no cuenta.
 */
export function botRedeemStake(s: GameState, p: PlayerId, target: RealmPieceKind): NidanaId[] | null {
  const free = freeNidanas(s, p);
  const cost = s.ruleVariants?.nidanaRedeem ?? 3;
  if (free.length < cost) return null;
  let best: NidanaId[] | null = null;
  let bestScore = Infinity;
  const pick = (start: number, cur: NidanaId[]) => {
    if (cur.length === cost) {
      const c = redeemConsequences(s, p, cur);
      let score = c.linksBroken.length * 3;
      for (const k of c.loseShield) {
        if (k === target) continue;
        const a = s.realmPieces[p]?.[k];
        const counts = !!a && !a.inLimbo && realmFromPos(a.pos) === "HUMAN" && !!s.consolidatedAvatars[p]?.[k];
        score += counts ? 2 : 1;
      }
      if (score < bestScore) { bestScore = score; best = [...cur]; }
      return;
    }
    for (let i = start; i < free.length; i++) pick(i + 1, [...cur, free[i]]);
  };
  pick(0, []);
  return best;
}

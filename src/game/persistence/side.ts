// src/game/persistence/side.ts — 30 dic 2026, Fase 2 y 2.1.
//
// Lo que hace falta para continuar y no vive en GameState: la huella de
// Vestigium, la memoria de negociación de Buddha y la elección que estaba
// abierta. Se guarda JUNTO a cada acción, pero describe el paso anterior: su
// última consecuencia se deduce al recuperar. Por eso lleva también lo que
// hace falta para deducirla (`trade`: la oferta que había antes).
import type { GameState, LastMove, PendingTrade, PlayerId, RealmPieceKind } from "../types";
import type { MoveOption } from "../types";
import type { TimeKeeperSnapshot } from "../time/timeKeeper";
import type { PackedObserver } from "../observer";
import { getMoveOptionsForPlayer } from "../rules/getMoveOptionsForPlayer";
import { getDharma777EligibleTargets, getDharma777Opportunity } from "../dharma777";

export type PathSide = {
  gameId: string;
  time: TimeKeeperSnapshot;
  bot: { proposal: number; bet: number; refused: string[] };
  trade: PendingTrade | null;
  /** 777: destino ya elegido, a la espera de capturar o perdonar. */
  dharma: { option: MoveOption; eligibleTargets: RealmPieceKind[] } | null;
  insight: PackedObserver | null;
};

/** Identidad de una jugada que sobrevive a guardarse (el objeto y su hora, no). */
export const moveKeyOf = (m: LastMove | null | undefined): string =>
  m ? [m.turnIndex, m.player, m.pieceKind, m.fromPos, m.toPos].join("|") : "";

/**
 * Una oferta de Buddha que ya no está y no se hizo (Buddha conserva lo que
 * ofrecía): la recuerda para no insistir. Devuelve la pareja, o null.
 */
export function refusedOffer(before: PendingTrade | null, state: GameState, buddha: PlayerId): string | null {
  if (!before || state.pendingTrade || before.fromPlayer !== buddha) return null;
  const stillHas = Object.values(state.avatarNidana[buddha] ?? {}).includes(before.offer);
  return stillHas ? `${before.offer}|${before.want}` : null;
}

/** La elección del 777 que quedó abierta, solo si sigue siendo legal en este momento. */
export function reopenDharma(state: GameState, saved: PathSide["dharma"]) {
  if (!saved || state.phase !== "rolled" || state.winner) return null;
  const allOptions = getMoveOptionsForPlayer(state, state.turn);
  const o = saved.option;
  const option = allOptions.find(
    (x) => x.pieceKind === o.pieceKind && x.venomId === o.venomId && x.toPos === o.toPos && x.fromPos === o.fromPos && x.choice === o.choice
  );
  if (!option || !getDharma777Opportunity(state, state.turn, option)) return null;
  const eligibleTargets = getDharma777EligibleTargets(state, state.turn);
  return eligibleTargets.length ? { option, allOptions, eligibleTargets } : null;
}

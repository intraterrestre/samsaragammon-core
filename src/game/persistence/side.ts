// src/game/persistence/side.ts — 30 dic 2026, Fase 2.
//
// Lo que hace falta para continuar y no vive en GameState: la huella que
// Vestigium lleva anotada y la memoria de negociación de Buddha (sin ella,
// cerrar y abrir serviría para que repitiera una oferta ya rechazada).
import type { LastMove } from "../types";
import type { GameInsight } from "../insight";
import type { TimeKeeperSnapshot } from "../time/timeKeeper";

export type PathSide = {
  gameId: string;
  time: TimeKeeperSnapshot;
  bot: { proposal: number; bet: number; refused: string[] };
  insight: {
    data: GameInsight;
    seenTurn: number;
    lastMove: string;
    presence: { P1: number; P2: number };
    mara: boolean[];
    pending: { entry: unknown; elapsedMs: number } | null;
  } | null;
};

/** Identidad de una jugada que sobrevive a guardarse (el objeto y su hora, no). */
export const moveKeyOf = (m: LastMove | null | undefined): string =>
  m ? [m.turnIndex, m.player, m.pieceKind, m.fromPos, m.toPos].join("|") : "";

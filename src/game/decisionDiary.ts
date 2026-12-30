// src/game/decisionDiary.ts — 23 dic 2026, «primero la memoria, después el espejo».
//
// Diario de decisiones: una entrada compacta por cada decisión propia del
// jugador humano en las partidas de cintas. Responde a las cuatro preguntas
// del inventario (docs/VESTIGIUM_INVENTARIO.md):
//   · lo que ocurrió por AZAR         → dice
//   · lo que PODÍA hacer              → opts
//   · lo que estaba OBLIGADO a hacer  → forced
//   · lo que HIZO                     → chose
// y el contexto para comparar circunstancias semejantes (ventaja, Mara,
// consulta al Buda Azul, tiempo). Principios: Libertad, Coherencia,
// Transformación y Contradicción — se observan decisiones, no se
// diagnostica a la persona. No toca reglas ni el motor: se llena desde la
// pantalla (GameShell) y se guarda dentro del FinalVestigium.

import type { LegalMove } from "./rules/legalMoves";
import type { GameState, PlayerId, RealmPieceKind } from "./types";
import { REALM_PIECE_ORDER } from "./types";
import { mustMoveDueToPig } from "./rules/venomImpulse";

export type ChoiceKind =
  | "capture" // comió
  | "pair" // terminó junto a otro Avatar propio
  | "alone" // dejó al Avatar movido solo
  | "rayo" // movió al Cochino solo (El Rayo de Bruno)
  // 30 dic 2026 (Federico) — un perdón NO es un pase. Pase: no podía actuar.
  // Perdón: podía capturar y renunció. Vestigium anota la renuncia; el motivo
  // no se deduce ni se nombra.
  | "forgive" // Dharma 777: perdonó en vez de capturar
  | "pass"; // no había jugada

export type Forced =
  | "free" // podía elegir entre varias jugadas distintas
  | "only" // solo había una jugada posible
  | "impulse" // el impulso del Cochino le obligaba a jugar con un Avatar
  | "pass"; // ninguna jugada: pasó

export type DiaryEntry = {
  /** Tirada global (globalRollCount) */
  r: number;
  /** Dados de la tirada */
  dice: [number, number];
  /** Lo que podía hacer: total de jugadas y cuántas de cada tipo */
  opts: { n: number; cap: number; pair: number; alone: number; rayo: number };
  forced: Forced;
  chose: ChoiceKind;
  /** El Avatar movido entró en su destino con esta jugada */
  intoDest: boolean;
  /** Avatares propios en el destino, antes de jugar (yo / rival) */
  me: number;
  rival: number;
  /** Fichas propias esperando en Mara antes de jugar */
  mara: number;
  /** Consultó al Buda Azul en este turno antes de jugar */
  asked: boolean;
  /** Milisegundos entre ver los dados y jugar, con la app a la vista (activeClock) */
  ms: number;
  /** 23 dic 2026 — para contarlo con nombres y colores, no con números: */
  /** pieza movida (Avatar o "pig" con el Rayo) */
  av?: string;
  /** reino de llegada (hungry_ghost, hell, animals, humans, asura, deva) */
  to?: string;
  /** Avatar propio con el que quedó en pareja */
  mate?: string;
  /** Avatar rival que se comió */
  ate?: string;
  /** 30 dic 2026 — perdón 777: Avatar rival perdonado, y Avatar propio que recibió el loto. */
  spared?: string;
  lotus?: string;
  /** 25 dic 2026 — Veneno con el que movió (pig / snake…) */
  ven?: string;
  /** cuántos Venenos distintos daban alguna jugada este turno */
  vOpts?: number;
  /** tenía algún Avatar propio suelto al alcance del rival antes de jugar */
  exp?: boolean;
  /**
   * 28 dic 2026 — si pudo juntarse y no lo hizo, por qué (hechos, no intenciones):
   * better = su jugada valía igual o más que la mejor pareja, según Buddha;
   * risk = fue a una casilla con ⚠️ teniendo una pareja sin ⚠️;
   * other = ninguna de las dos (sin aviso de peligro y valiendo menos).
   */
  why?: "better" | "risk" | "other";
};

/**
 * 2 = 30 dic 2026: distingue el perdón del pase. En los diarios 1 un perdón
 * quedó escrito como "pass" y NO se corrige: el registro no dice que lo fuera.
 */
export const DIARY_VERSION = 2;

/**
 * Un «pase» que no pudo serlo: había jugadas. Solo ocurre en diarios antiguos.
 * Sabemos que no fue falta de opciones; no sabemos, por el registro, qué fue.
 */
export const unclearPass = (e: DiaryEntry) => e.chose === "pass" && e.forced !== "pass";

function ownAvatarsAt(state: GameState, p: PlayerId, pos: number, except?: RealmPieceKind | null): number {
  let n = 0;
  for (const k of REALM_PIECE_ORDER) {
    if (k === except) continue;
    const q = state.realmPieces[p]?.[k];
    if (q && !q.inLimbo && q.pos === pos) n++;
  }
  return n;
}

/** Clasifica una jugada posible (antes de jugarla). */
export function classifyMove(state: GameState, p: PlayerId, m: LegalMove): ChoiceKind {
  if (m.avatar === null) return "rayo";
  if (m.option.meaning === "IMPACT") return "capture";
  return ownAvatarsAt(state, p, m.option.toPos, m.avatar) >= 1 ? "pair" : "alone";
}

/** Lo que podía hacer y si estaba obligado, con los dados ya tirados. */
export function snapshotOptions(
  state: GameState,
  p: PlayerId,
  legal: LegalMove[]
): { opts: DiaryEntry["opts"]; forced: Forced } {
  const opts = { n: legal.length, cap: 0, pair: 0, alone: 0, rayo: 0 };
  for (const m of legal) {
    const k = classifyMove(state, p, m);
    if (k === "capture") opts.cap++;
    else if (k === "pair") opts.pair++;
    else if (k === "alone") opts.alone++;
    else if (k === "rayo") opts.rayo++;
  }
  let forced: Forced = "free";
  if (legal.length === 0) forced = "pass";
  else if (legal.some((m) => m.avatar && mustMoveDueToPig(state, p, m.avatar))) forced = "impulse";
  else {
    const distinct = new Set(legal.map((m) => `${m.avatar ?? "pig"}>${m.option.toPos}`));
    if (distinct.size === 1) forced = "only";
  }
  return { opts, forced };
}

/** Lo que hizo, leído del estado DESPUÉS de jugar. */
export function classifyChosen(after: GameState, p: PlayerId): ChoiceKind {
  const m = after.lastMove;
  if (!m) return "pass";
  if (m.didCapture) return "capture";
  if (m.pieceKind === "pig" || m.pieceKind === "snake" || m.pieceKind === "rooster") return "rayo";
  return ownAvatarsAt(after, p, m.toPos) >= 2 ? "pair" : "alone";
}

/* ---------- lecturas futuras (el espejo): utilidades para comparar ---------- */

/** Proporción de capturas elegidas cuando había captura y libertad de elegir. */
export function captureRate(entries: DiaryEntry[], filter: (e: DiaryEntry) => boolean = () => true) {
  const pool = entries.filter((e) => e.forced === "free" && e.opts.cap > 0 && filter(e));
  return { chances: pool.length, taken: pool.filter((e) => e.chose === "capture").length };
}

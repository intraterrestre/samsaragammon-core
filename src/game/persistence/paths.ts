// src/game/persistence/paths.ts — 30 dic 2026, Fase 2.
//
// Un camino = la partida en curso contra Buddha de una cinta (la del jugador
// humano) o del Flechazo. Cada uno vive en su propia clave: nada de lo que
// pase en Margot toca el guardado de Bruno. Hay UN estado por camino, sin
// copia anterior: una copia anterior sería una manera de repetir una tirada.
import type { GameState } from "../types";
import type { Vault, VaultTx } from "./vault";
import { startedAtFor, awayMsSince } from "../time/activeClock";
import { TRACE_KEY, hasFinal } from "./trace";

/** Forma del registro. Si cambia, hay que migrar los anteriores. */
export const SAVE_FORMAT = 1;
/**
 * Versión de las reglas. Súbela SOLO si un cambio del motor hace imposible
 * continuar una partida empezada antes. Los perfiles de cinta y las variantes
 * ya van dentro del estado: una partida empezada conserva los suyos.
 */
export const RULES_VERSION = 1;

export type SavedPath = {
  format: number;
  rules: number;
  path: string;
  /** Rival y variantes con los que se empezó (ver App: configOf). */
  config: string;
  gameId: string;
  rev: number;
  /** Página que lo está jugando: solo una puede escribir. */
  owner: string;
  /** Tiempo jugado con la app a la vista. No hay hora de comienzo. */
  activeMs: number;
  state: GameState;
  /** Lo que Vestigium y Buddha recuerdan fuera del estado (ver GameShell). */
  side: unknown;
};

export class PathConflict extends Error {
  constructor() {
    super("path: open elsewhere");
    this.name = "PathConflict";
  }
}

export const pathKey = (path: string) => `path:${path}`;

const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Copia sin horas («el derecho al silencio»). El estado usa Date.now() como
 * señal de «esto es nuevo» (lastMove.at…): guardada, solo diría cuándo jugó.
 */
export function withoutTimes<T>(value: T): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === "number") return v >= 1e12 ? 0 : v;
    if (Array.isArray(v)) return v.map(walk);
    if (isRec(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}

export const activeMsOf = (s: GameState) =>
  Math.max(0, Date.now() - s.gameStartedAt - awayMsSince(s.gameStartedAt));

export async function savePath(vault: Vault, rec: SavedPath): Promise<void> {
  await vault.write(async (tx) => {
    const cur = (await tx.get(pathKey(rec.path))) as SavedPath | undefined;
    if (cur) {
      // Otra ventana lo tomó, o hay algo más nuevo: no se pisa.
      if (cur.owner !== rec.owner) throw new PathConflict();
      if (cur.gameId === rec.gameId && cur.rev >= rec.rev) throw new PathConflict();
    } else if (hasFinal(await tx.get(TRACE_KEY), rec.gameId)) {
      // Esta partida ya terminó en otra ventana: no resucita.
      throw new PathConflict();
    }
    tx.put(pathKey(rec.path), rec);
  });
}

export type LoadResult = { kind: "none" } | { kind: "unreadable" } | { kind: "ok"; saved: SavedPath };

function isPlayable(v: unknown, path: string): v is SavedPath {
  if (!isRec(v) || v.format !== SAVE_FORMAT || v.rules !== RULES_VERSION || v.path !== path) return false;
  const s = v.state;
  if (!isRec(s) || typeof v.gameId !== "string" || s.gameId !== v.gameId || !Number.isInteger(v.rev)) return false;
  const both = (x: unknown) => isRec(x) && isRec(x.P1) && isRec(x.P2);
  if (!both(s.pieces) || !both(s.realmPieces) || !both(s.realmProgress) || !isRec(s.cosmicClock)) return false;
  if (s.turn !== "P1" && s.turn !== "P2") return false;
  // Dados pendientes sin dados sería una puerta para volver a tirar.
  if (s.phase === "rolled" && !(Array.isArray(s.rollOptions) && s.rollOptions.length === 2)) return false;
  return Number.isInteger(s.globalRollCount) && typeof v.activeMs === "number";
}

/** Lee el camino y lo toma para esta página. No borra nada, aunque no se pueda leer. */
export async function openPath(vault: Vault, path: string, owner: string): Promise<LoadResult> {
  return vault.write(async (tx): Promise<LoadResult> => {
    const v = await tx.get(pathKey(path));
    if (v === undefined) return { kind: "none" };
    if (!isPlayable(v, path)) return { kind: "unreadable" };
    const saved = { ...v, owner };
    tx.put(pathKey(path), saved);
    return { kind: "ok", saved };
  });
}

/** El estado listo para jugar: con una referencia de comienzo que respeta el tiempo jugado. */
export const revive = (saved: SavedPath): GameState => ({
  ...saved.state,
  gameStartedAt: startedAtFor(saved.activeMs),
});

export const removePath = (vault: Vault, path: string) =>
  vault.write(async (tx: VaultTx) => tx.delete(pathKey(path)));

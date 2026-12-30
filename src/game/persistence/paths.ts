// src/game/persistence/paths.ts — 30 dic 2026, Fase 2 y 2.1.
//
// Un camino = la partida en curso contra Buddha de una cinta (la del jugador
// humano) o del Flechazo. Cada uno vive en su propia clave. Hay UN estado por
// camino, sin copia anterior: sería una manera de repetir una tirada.
//
// «Cada camino tiene un único pasado válido» (Codex, F2-01 y F2-04). La clave
// de un camino no se borra nunca: al retirarlo o terminarlo queda vacía con
// otra VIGENCIA (`lease`), un identificador opaco. Abrir también la cambia.
// Solo escribe, retira o termina quien tiene la vigencia actual, así que una
// ventana antigua no puede hacer nada, pase el tiempo que pase, y no hace falta
// recordar qué partidas se abandonaron.
import type { GameState, LastMove } from "../types";
import type { Vault, VaultTx } from "./vault";
import { startedAtFor, awayMsSince } from "../time/activeClock";
import { cleanInsight } from "../vestigiumMigration";
import type { PathSide } from "./side";

/** Forma del registro. 1 = 289249d (sin vigencia); se convierte al abrir. */
export const SAVE_FORMAT = 2;
/**
 * Contrato de reglas. Súbelo SOLO si un cambio del motor hace imposible
 * continuar una partida empezada antes: dejaría de poder abrirse. Los perfiles
 * de cinta y las variantes ya van dentro del estado.
 */
export const RULES_VERSION = 1;
/** Política de Buddha con la que se guardó. Solo informativa: no impide abrir. */
export const BUDDHA_VERSION = 1;

export type SavedGame = {
  rules: number;
  buddha: number;
  /** Rival y variantes con los que se empezó (ver App: pathConfig). */
  config: string;
  gameId: string;
  rev: number;
  /** Tiempo jugado con la app a la vista. No hay hora de comienzo. */
  activeMs: number;
  state: GameState;
  /** Lo que Vestigium y Buddha recuerdan fuera del estado (side.ts). */
  side: PathSide | null;
};
export type PathSlot = { format: number; lease: string; game: SavedGame | null };

export class PathConflict extends Error {
  constructor() {
    super("path: no longer ours");
    this.name = "PathConflict";
  }
}

export const pathKey = (path: string) => `path:${path}`;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);

/* ---------------- sin horas ---------------- */

/** Última defensa: cualquier número con tamaño de hora en milisegundos. */
export function withoutTimes<T>(value: T): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === "number") return v >= 1e12 ? 0 : v;
    if (Array.isArray(v)) return v.map(walk);
    if (isRec(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}

/**
 * El estado sin horas, campo a campo. El motor usa Date.now() como señal de
 * «esto es nuevo»; guardada, solo diría cuándo se jugó. Si añades otra, va
 * aquí: hay una prueba que falla si `withoutTimes` encuentra algo que esto no.
 */
export function timelessState(s: GameState): GameState {
  const move = (m: LastMove | null) => (m ? { ...m, at: 0 } : m);
  return {
    ...s,
    gameStartedAt: 0,
    emojiEvents: s.emojiEvents.map((e) => ({ ...e, at: 0 })),
    lastMove: move(s.lastMove),
    lastMoveByPlayer: { P1: move(s.lastMoveByPlayer.P1), P2: move(s.lastMoveByPlayer.P2) },
    realmAscension: s.realmAscension ? { ...s.realmAscension, at: 0 } : s.realmAscension,
    skySign: s.skySign ? { ...s.skySign, at: 0 } : s.skySign,
    budaFreeLookOffer: s.budaFreeLookOffer ? { ...s.budaFreeLookOffer, expiresAt: 0 } : s.budaFreeLookOffer,
  };
}

export const activeMsOf = (s: GameState) =>
  Math.max(0, Date.now() - s.gameStartedAt - awayMsSince(s.gameStartedAt));

/* ---------------- leer ---------------- */

/** Un registro de 289249d (Fase 2) como casilla con vigencia. */
function upgrade(v: unknown): unknown {
  if (!isRec(v) || v.format !== 1 || !isRec(v.state)) return v;
  const { rules, config, gameId, rev, activeMs, state } = v;
  let side = v.side;
  if (isRec(side) && isRec(side.insight)) {
    const i = side.insight as Rec;
    const p = i.pending as { entry?: Rec; elapsedMs?: number } | null;
    side = {
      ...side,
      trade: null,
      dharma: null,
      insight: {
        ...i,
        data: cleanInsight(i.data),
        pending: p?.entry ? { ...p.entry, t0: undefined, elapsedMs: p.elapsedMs ?? 0 } : null,
      },
    };
  } else if (isRec(side)) side = { ...side, trade: null, dharma: null };
  // Se empezó antes de que la firma distinguiera ?flujo.
  return { format: SAVE_FORMAT, lease: null, game: { rules, buddha: 1, config: `${String(config)}|`, gameId, rev, activeMs, state, side } };
}

const PHASES = ["idle", "rolled"];
const both = (x: unknown) => isRec(x) && isRec(x.P1) && isRec(x.P2);
const isPlayer = (x: unknown) => x === "P1" || x === "P2";
const isMs = (x: unknown) => typeof x === "number" && Number.isFinite(x) && x >= 0;
const isStake = (x: unknown) => Array.isArray(x) && x.length === 2 && x.every((n) => typeof n === "string");

/**
 * ¿Se puede continuar sin inventar nada? Comprueba la forma y lo que, si
 * faltara, regalaría una tirada o borraría una obligación. No repite reglas.
 */
function isPlayable(v: unknown): v is SavedGame {
  if (!isRec(v) || v.rules !== RULES_VERSION || typeof v.config !== "string") return false;
  if (typeof v.gameId !== "string" || !v.gameId || !Number.isInteger(v.rev) || (v.rev as number) < 0 || !isMs(v.activeMs)) return false;
  const s = v.state;
  if (!isRec(s) || s.gameId !== v.gameId || !isPlayer(s.turn) || !PHASES.includes(s.phase as string)) return false;
  if (!both(s.pieces) || !both(s.realmPieces) || !both(s.realmProgress) || !both(s.avatarNidana) || !both(s.consolidatedAvatars)) return false;
  if (!isRec(s.cosmicClock) || !isRec(s.boardNidanas) || !Number.isInteger(s.trackSize)) return false;
  if (!Number.isInteger(s.globalRollCount) || (s.globalRollCount as number) < 0 || !Number.isInteger(s.turnIndex)) return false;
  const dice = s.rollOptions;
  const legalDice = Array.isArray(dice) && dice.length === 2 && dice.every((d) => Number.isInteger(d) && d >= 1 && d <= 6);
  if (s.phase === "rolled" ? !legalDice : dice !== null && dice !== undefined && !legalDice) return false;
  const bet = s.snakeBet;
  if (bet && !(isRec(bet) && isPlayer(bet.byPlayer) && typeof bet.targetAvatar === "string" && Number.isInteger(bet.roundsLeft) && isStake(bet.stake))) return false;
  const ask = s.pendingSnakeBet;
  if (ask && !(isRec(ask) && isPlayer(ask.byPlayer) && typeof ask.targetAvatar === "string")) return false;
  const trade = s.pendingTrade;
  if (trade && !(isRec(trade) && isPlayer(trade.fromPlayer) && typeof trade.offer === "string" && typeof trade.want === "string")) return false;
  if (v.side === null) return true;
  const side = v.side;
  return (
    isRec(side) && side.gameId === v.gameId && isRec(side.time) && isRec(side.time.players) &&
    isRec(side.bot) && Array.isArray(side.bot.refused) && Number.isInteger(side.bot.proposal) && Number.isInteger(side.bot.bet) &&
    (side.insight === null || (isRec(side.insight) && isRec(side.insight.data) && Array.isArray(side.insight.mara) && isRec(side.insight.presence)))
  );
}

const leaseOf = (v: unknown): string | null => (isRec(v) && typeof v.lease === "string" ? v.lease : null);

/**
 * Si el almacenamiento falla SIN decir si llegó a guardar (iOS puede suspender
 * la app entre la confirmación y el aviso), se pregunta antes de darlo por
 * perdido.
 */
async function orConfirm<T>(vault: Vault, path: string, op: Promise<T>, done: (slot: unknown) => T | undefined): Promise<T> {
  try {
    return await op;
  } catch (e) {
    if (e instanceof PathConflict) throw e;
    const seen = await vault.read(pathKey(path)).then(done, () => undefined);
    if (seen !== undefined) return seen;
    throw e;
  }
}

export type OpenResult =
  | { kind: "none"; lease: string }
  /** No se ha tocado. `lease` es la que tenía, para poder retirarlo si el jugador lo decide. */
  | { kind: "unreadable"; lease: string | null }
  | { kind: "ok"; lease: string; game: SavedGame };

/** Abre el camino y toma su vigencia. Lo que no se puede leer no se toca. */
export function openPath(vault: Vault, path: string, nextLease: string): Promise<OpenResult> {
  const read = (slot: unknown): OpenResult | undefined => {
    if (leaseOf(slot) !== nextLease) return undefined;
    const game = (slot as PathSlot).game;
    return game ? { kind: "ok", lease: nextLease, game } : { kind: "none", lease: nextLease };
  };
  const op = vault.write(async (tx): Promise<OpenResult> => {
    const raw = await tx.get(pathKey(path));
    const v = upgrade(raw);
    if (v !== undefined && !(isRec(v) && v.format === SAVE_FORMAT && (v.game === null || isPlayable(v.game)))) {
      return { kind: "unreadable", lease: leaseOf(v) };
    }
    const slot: PathSlot = { format: SAVE_FORMAT, lease: nextLease, game: v ? (v as PathSlot).game : null };
    tx.put(pathKey(path), slot);
    return read(slot)!;
  });
  return orConfirm(vault, path, op, read);
}

/* ---------------- escribir ---------------- */

/** ¿Seguimos siendo quien recorre este camino? Si no existe la casilla, el navegador lo borró todo: no hay otro pasado. */
export async function requireLease(tx: VaultTx, path: string, lease: string): Promise<PathSlot | null> {
  const cur = await tx.get(pathKey(path));
  if (cur === undefined) return null;
  if (leaseOf(cur) !== lease) throw new PathConflict();
  return cur as PathSlot;
}

export function savePath(vault: Vault, path: string, lease: string, game: SavedGame): Promise<void> {
  const op = vault.write(async (tx) => {
    const cur = await requireLease(tx, path, lease);
    if (cur?.game?.gameId === game.gameId && cur.game.rev >= game.rev) throw new PathConflict();
    tx.put(pathKey(path), { format: SAVE_FORMAT, lease, game } satisfies PathSlot);
  });
  return orConfirm(vault, path, op.then(() => true as const), (slot) =>
    leaseOf(slot) === lease && (slot as PathSlot).game?.gameId === game.gameId && (slot as PathSlot).game?.rev === game.rev ? true : undefined
  ).then(() => undefined);
}

/**
 * Retira la partida y cambia la vigencia. `lease` null solo sirve para un
 * registro ilegible que no tenía ninguna.
 */
export function retirePath(vault: Vault, path: string, lease: string | null, nextLease: string): Promise<void> {
  const op = vault.write(async (tx) => {
    const cur = await tx.get(pathKey(path));
    if (cur !== undefined && leaseOf(cur) !== lease) throw new PathConflict();
    tx.put(pathKey(path), { format: SAVE_FORMAT, lease: nextLease, game: null } satisfies PathSlot);
  });
  return orConfirm(vault, path, op.then(() => true as const), (slot) => (leaseOf(slot) === nextLease ? true : undefined)).then(() => undefined);
}

/** El estado listo para jugar: con una referencia de comienzo que respeta el tiempo jugado. */
export const revive = (saved: SavedGame): GameState => ({
  ...saved.state,
  gameStartedAt: startedAtFor(saved.activeMs),
});

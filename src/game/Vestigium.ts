// src/game/Vestigium.ts
//
// v68 (27 agosto 2026) — pedido de Federico (con revisión de Chaty):
// este archivo estaba duplicado — la lógica real de los stamps
// periódicos ("VESTIGIUM TUUM" cada 30 tiradas, ver TurnDock.tsx)
// vivía copiada a mano dentro de App.tsx (VestigiumSnapshot/
// loadVestigia/saveVestigium locales), y este módulo quedaba sin
// importar en ningún lado — código muerto. App.tsx ahora importa todo
// esto de acá; no queda una segunda copia.
//
// Ese v0 (los stamps cada 30 tiradas) y el FinalVestigium de abajo son
// DOS COSAS DISTINTAS a propósito, no se mezclan:
//   - VestigiumSnapshot = huella periódica DURANTE la partida (rastro
//     histórico interno, hasta 12 guardados).
//   - FinalVestigium = un único resumen al TERMINAR la partida ("SEE
//     YOUR TRACE" en el cartel de cierre).
import type { GameState, PlayerId } from "./types";
import type { TimeTrace } from "./time/timeTrace";
import { awayMsSince } from "./time/activeClock";
import { traceView } from "./persistence/traceCache";
import type { GameInsight } from "./insight";
import { countNirvanaFormationProgress } from "./victory/nirvana";

/* =========================================================
 * Vestigium v0 — huella periódica (cada 30 tiradas)
 * ========================================================= */

export type VestigiumSnapshot = {
  rolls: number;
  level: number;
  turn: PlayerId;
  pos: { P1: number; P2: number };
  captures: { P1: number; P2: number };
};

const SNAPSHOT_KEY = "samsara_vestigia_v0";
const SNAPSHOT_LIMIT = 12;

export function loadVestigia(): VestigiumSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVestigium(snapshot: VestigiumSnapshot): void {
  try {
    const all = loadVestigia();
    all.push(snapshot);
    localStorage.setItem(
      SNAPSHOT_KEY,
      JSON.stringify(all.slice(-SNAPSHOT_LIMIT))
    );
  } catch {
    // localStorage puede fallar (privado, cuota llena, etc.) — un
    // stamp perdido no es crítico, no vale la pena romper la partida.
  }
}

/* =========================================================
 * Identidad de partida — compartida entre gameStartedAt y gameId
 * (reducer.ts case "RESET", App.tsx primer render).
 * ========================================================= */

// 30 dic 2026 — identificador opaco (UUID v4). Antes era
// `local_${Date.now()}_${random}`: llevaba dentro la hora de comienzo.
export function makeGameId(): string {
  const c = globalThis.crypto;
  // randomUUID solo existe en páginas seguras (https o localhost).
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  if (typeof c?.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* =========================================================
 * FinalVestigium v1 — resumen único de fin de partida
 * ========================================================= */

// v68 — pedido de Federico/Chaty: objeto serializable y "backend-ready"
// desde ya, aunque por ahora solo se guarde en localStorage. `version`
// como literal permite migrar la forma más adelante sin romper los
// FinalVestigium ya guardados (mismo espíritu que
// RunExport.version="runexport_v1"). Deliberadamente SIN "most used
// poison", personalidad, estilo de decisión ni predicción — eso queda
// afuera hasta que el juego lo mida bien de verdad.
export type FinalVestigium = {
  // 2 = 30 dic 2026: sin hora de finalización (ver vestigiumMigration.ts).
  version: 2;
  gameId: string;
  playerId: PlayerId;
  result: "nirvano" | "not_nirvano";
  rolls: number;
  captures: number;
  nidanasActivated: number;
  maraVisits: number;
  avatarsInHumans: number; // 0-6
  durationMs: number;
  // 11 dic 2026 — huella temporal (src/game/time/timeTrace.ts). Opcional:
  // los Vestigium guardados antes no la tienen, y solo existe si este
  // dispositivo midió a ese jugador.
  time?: TimeTrace;
  /**
   * 30 dic 2026 — con qué reloj se midió el tiempo. "active" = sin ausencias
   * (activeClock). Si falta, no se sabe: pudo contar el teléfono bloqueado como
   * reflexión, y su ritmo NO se compara con el de otras partidas. Es distinto
   * de `version`, que solo dice la forma del registro.
   */
  clock?: "active";
  // 23 dic 2026 — «el espejo que se va aclarando» (src/game/insight.ts).
  // Solo en partidas de cintas. gameNumber/beltWins cuentan esta partida.
  insight?: GameInsight;
  gameNumber?: number;
  beltWins?: number;
};

// Construye el FinalVestigium de UN jugador a partir del estado real
// del juego — no toca el reducer ni ninguna regla, solo lee. Se llama
// una vez por jugador cuando state.winner deja de ser null (mismo
// gatillo que ya usa VictoryScreen).
export function buildFinalVestigium(
  state: GameState,
  playerId: PlayerId,
  time?: TimeTrace | null,
  extra?: { insight: GameInsight; gameNumber: number; beltWins: number } | null
): FinalVestigium {
  return {
    ...(time ? { time } : {}),
    ...(extra ? extra : {}),
    version: 2,
    clock: "active",
    gameId: state.gameId,
    playerId,
    result: state.winner === playerId ? "nirvano" : "not_nirvano",
    rolls: state.globalRollCount,
    captures: state.captures[playerId],
    nidanasActivated: state.nidanasActivated[playerId],
    maraVisits: state.maraVisits[playerId],
    avatarsInHumans: countNirvanaFormationProgress(state, playerId),
    // 29 dic 2026 — sin las ausencias (app oculta, teléfono bloqueado).
    durationMs: Math.max(0, Date.now() - state.gameStartedAt - awayMsSince(state.gameStartedAt)),
  };
}

export const FINAL_KEY = "samsara_final_vestigia_v1";
export const FINAL_LIMIT = 12;

// v68 — mismo criterio de "no un archivo/imagen por partida" que pidió
// Federico: guarda solo el objeto de datos (pocos KB), no una imagen
// ni un PDF. localStorage por ahora; el shape ya es el que viajaría a
// un backend el día que haya cuenta de jugador (gameId/playerId como
// clave natural).
// 30 dic 2026 — Fase 2.1: la verdad está en la bóveda (persistence/trace.ts).
// localStorage solo se lee si la bóveda no responde.
export function loadFinalVestigia(): FinalVestigium[] {
  const confirmed = traceView();
  if (confirmed) return confirmed.finals;
  try {
    const raw = localStorage.getItem(FINAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

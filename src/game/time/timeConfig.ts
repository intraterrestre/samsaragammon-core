// src/game/time/timeConfig.ts
//
// 11 dic 2026 — pedido de Federico: un único sistema temporal para todo el
// juego, en vez de un reloj por componente. Este archivo define QUÉ se mide
// (los contextos) y CUÁNTO tiempo tiene cada uno (los presupuestos). No
// mide nada: eso lo hace timeKeeper.ts.
//
// Principios (decisiones de Federico, 11 dic 2026):
//   · Tiempo VOLUNTARIO = el que el jugador decide usar (pensar en el
//     tablero, consultar la Big Head School, mirar el Espejo, negociar en
//     el Fandango, decidir un 666 o un 777).
//   · Tiempo IMPUESTO = el que pone el propio juego (vídeos, ceremonias,
//     lecciones de Buddha, animación de los dados, presentación inicial).
//     Nunca cuenta como tiempo del jugador.
//   · Sin penalizaciones ni cierres automáticos todavía. Al agotarse un
//     presupuesto, como mucho se registra y se avisa ("notify"). La
//     arquitectura deja sitio para experimentar más adelante.
//   · La Big Head School cuenta SIEMPRE dentro del tiempo del turno en
//     partidas a distancia: consultar no puede detener el reloj de la
//     partida indefinidamente.
//   · Samsara Matrix podrá fijar estos valores por partida (state.timeConfig).
//     Hoy todo está abierto: sin límites por defecto.
import type { GameState } from "../types";

/** Lugares donde el jugador emplea tiempo voluntariamente. */
export type TimeContextId =
  | "board" // pensar la tirada o la jugada en el tablero
  | "bigHeadSchool" // consulta al Buda Azul (lo que acabas de hacer)
  | "mirror" // la lectura del Espejo dentro de la consulta
  | "fandango" // ventana del Fandango (tratos, preparar un 666)
  | "decision666" // responder a una apuesta Square Karma 666
  | "decision777"; // elegir qué Avatar consolidar en un Round Dharma 777

export const TIME_CONTEXTS: TimeContextId[] = [
  "board",
  "bigHeadSchool",
  "mirror",
  "fandango",
  "decision666",
  "decision777",
];

/** Origen del tiempo que impone el juego. */
export type ImposedSource =
  | "intro" // presentación, Genesis, cartel inicial
  | "video" // vídeos de Avatar, Jesús FBI, Señales del cielo
  | "ceremony" // ceremonias de Buda DJ
  | "lesson" // carteles y lecciones de Buddha
  | "animation"; // dados rodando, splash de la Big Head School

export const IMPOSED_SOURCES: ImposedSource[] = ["intro", "video", "ceremony", "lesson", "animation"];

/** Qué hacer cuando se agota un presupuesto. Solo registrar o avisar, por ahora. */
export type ExpireAction = "none" | "notify";

export type ContextBudget = {
  /** Tiempo máximo de una visita a este contexto. null = sin límite. */
  budgetMs: number | null;
  /** Si el tiempo aquí se descuenta del tiempo del turno. */
  countsTowardTurn: boolean;
  onExpire: ExpireAction;
};

export type TimeConfig = {
  /** Tiempo voluntario por decisión (tirar o mover). null = sin límite. */
  turnBudgetMs: number | null;
  onTurnExpire: ExpireAction;
  /** Margen final que cuenta como "al límite" (por defecto, el último 10 %). */
  nearLimitFraction: number;
  contexts: Record<TimeContextId, ContextBudget>;
  /** Ventanas temporales que ya existían sueltas en el reducer. */
  windows: {
    /** Mirada gratis del rival tras una consulta al Buda Azul (antes 15000 fijo). */
    buddhaFreeLookMs: number;
  };
};

const open = (countsTowardTurn = true): ContextBudget => ({
  budgetMs: null,
  countsTowardTurn,
  onExpire: "none",
});

export const DEFAULT_TIME_CONFIG: TimeConfig = {
  turnBudgetMs: null,
  onTurnExpire: "none",
  nearLimitFraction: 0.1,
  contexts: {
    board: open(),
    bigHeadSchool: open(),
    mirror: open(),
    fandango: open(),
    decision666: open(),
    decision777: open(),
  },
  windows: { buddhaFreeLookMs: 15000 },
};

/** Lo que Samsara Matrix (o un parámetro de prueba) puede sobrescribir. */
export type TimeConfigOverrides = {
  turnBudgetMs?: number | null;
  onTurnExpire?: ExpireAction;
  nearLimitFraction?: number;
  contexts?: Partial<Record<TimeContextId, Partial<ContextBudget>>>;
  windows?: Partial<TimeConfig["windows"]>;
};

export function mergeTimeConfig(over?: TimeConfigOverrides | null, opts?: { online?: boolean }): TimeConfig {
  const base = DEFAULT_TIME_CONFIG;
  const contexts = { ...base.contexts };
  for (const id of TIME_CONTEXTS) {
    contexts[id] = { ...base.contexts[id], ...(over?.contexts?.[id] ?? {}) };
  }
  // A distancia, consultar no detiene el tiempo del turno (pedido de Federico).
  if (opts?.online) {
    contexts.bigHeadSchool = { ...contexts.bigHeadSchool, countsTowardTurn: true };
    contexts.mirror = { ...contexts.mirror, countsTowardTurn: true };
  }
  return {
    turnBudgetMs: over?.turnBudgetMs !== undefined ? over.turnBudgetMs : base.turnBudgetMs,
    onTurnExpire: over?.onTurnExpire ?? base.onTurnExpire,
    nearLimitFraction: over?.nearLimitFraction ?? base.nearLimitFraction,
    contexts,
    windows: { ...base.windows, ...(over?.windows ?? {}) },
  };
}

/** Configuración efectiva de una partida. */
export function resolveTimeConfig(state: Pick<GameState, "timeConfig">, opts?: { online?: boolean }): TimeConfig {
  return mergeTimeConfig(state.timeConfig ?? null, opts);
}

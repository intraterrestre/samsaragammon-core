// src/game/time/timeTrace.ts
//
// 11 dic 2026 — la huella temporal del Vestigium. Resume lo que midió el
// TimeKeeper y lo convierte en observaciones que el jugador lee al final
// ("Jugaste lento", "Tu ritmo cambió después de perder una ficha").
//
// Regla de Federico: el juego observa, no juzga. Las observaciones
// describen el ritmo y, como mucho, preguntan; nunca atribuyen intenciones
// (la lentitud puede ser reflexión, duda, estrategia o distracción) ni
// miden el autocontrol real de la persona. Los umbrales de abajo son
// PROVISIONALES: las métricas definitivas quedan abiertas al brainstorming.
import type { DecisionRecord, PlayerTimeData } from "./timeKeeper";
import type { ImposedSource, TimeContextId } from "./timeConfig";

export type TimeTrace = {
  version: 1;
  /** Decisiones de mover medidas (las de tirar se cuentan aparte). */
  moves: number;
  moveMedianMs: number | null;
  moveMeanMs: number | null;
  longestMoveMs: number | null;
  rollMedianMs: number | null;
  /** Tiempo voluntario por contexto, ganara o perdiera. */
  voluntaryMs: Record<TimeContextId, number>;
  visits: Record<TimeContextId, number>;
  /** Tiempo que impuso el juego (no es del jugador). */
  imposedMs: Record<ImposedSource, number>;
  imposedTotalMs: number;
  /** Solo con presupuestos activos (Samsara Matrix o ?reloj). */
  overTurnBudget: number;
  nearLimit: number;
  overContextBudget: Partial<Record<TimeContextId, number>>;
  afterLoss: { moves: number; medianMs: number } | null;
  behind: { moves: number; medianMs: number } | null;
  firstHalfMedianMs: number | null;
  secondHalfMedianMs: number | null;
};

// ---- umbrales provisionales (abiertos al brainstorming)
export const SLOW_MOVE_MS = 15_000;
export const FAST_MOVE_MS = 3_000;
/** Un cambio de ritmo cuenta si es al menos un 50 % más lento o más rápido. */
export const RHYTHM_CHANGE_RATIO = 1.5;
/** Muestras mínimas para comparar dos momentos. */
export const MIN_SAMPLES = 3;

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

const moveTimes = (ds: DecisionRecord[]) => ds.filter((d) => d.kind === "move").map((d) => d.voluntaryMs);

export function buildTimeTrace(data: PlayerTimeData): TimeTrace {
  const moves = data.decisions.filter((d) => d.kind === "move");
  const times = moveTimes(data.decisions);
  const rolls = data.decisions.filter((d) => d.kind === "roll").map((d) => d.voluntaryMs);
  const subset = (pred: (d: DecisionRecord) => boolean) => {
    const xs = moves.filter(pred).map((d) => d.voluntaryMs);
    return xs.length ? { moves: xs.length, medianMs: median(xs) ?? 0 } : null;
  };
  const half = Math.floor(times.length / 2);
  const overContextBudget: Partial<Record<TimeContextId, number>> = {};
  for (const e of data.events) {
    if (e.type === "contextBudgetExceeded") overContextBudget[e.context] = (overContextBudget[e.context] ?? 0) + 1;
  }
  const imposedTotalMs = Object.values(data.imposedMs).reduce((a, b) => a + b, 0);
  return {
    version: 1,
    moves: times.length,
    moveMedianMs: median(times),
    moveMeanMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    longestMoveMs: times.length ? Math.max(...times) : null,
    rollMedianMs: median(rolls),
    voluntaryMs: { ...data.voluntaryMs },
    visits: { ...data.visits },
    imposedMs: { ...data.imposedMs },
    imposedTotalMs,
    overTurnBudget: data.decisions.filter((d) => d.overBudget).length,
    nearLimit: data.decisions.filter((d) => d.nearLimit).length,
    overContextBudget,
    afterLoss: subset((d) => d.afterLoss),
    behind: subset((d) => d.behind),
    firstHalfMedianMs: times.length >= MIN_SAMPLES * 2 ? median(times.slice(0, half)) : null,
    secondHalfMedianMs: times.length >= MIN_SAMPLES * 2 ? median(times.slice(half)) : null,
  };
}

/** Claves de texto (src/i18n) de las observaciones posibles. */
export type TimeObservationKey =
  | "time.obs.slow"
  | "time.obs.fast"
  | "time.obs.afterLossSlower"
  | "time.obs.afterLossFaster"
  | "time.obs.behindSlower"
  | "time.obs.behindFaster"
  | "time.obs.slowedDown"
  | "time.obs.spedUp"
  | "time.obs.bigHead"
  | "time.obs.nearLimit"
  | "time.obs.overBudget"
  | "time.obs.rivalFaster"
  | "time.obs.rivalSlower";

export type TimeObservation = { key: TimeObservationKey; vars?: Record<string, string | number> };

/** "más lento" (1), "más rápido" (-1) o ninguno (0), comparando con el ritmo general. */
function direction(sample: number, base: number): -1 | 0 | 1 {
  if (base <= 0 || sample <= 0) return 0;
  if (sample >= base * RHYTHM_CHANGE_RATIO) return 1;
  if (sample * RHYTHM_CHANGE_RATIO <= base) return -1;
  return 0;
}

export function formatSeconds(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Observaciones de la huella temporal, de la más a la menos llamativa.
 * rival = la huella del otro jugador, solo si también se midió en este
 * dispositivo (partida local de dos personas).
 */
export function timeObservations(trace: TimeTrace, rival?: TimeTrace | null, max = 3): TimeObservation[] {
  const out: TimeObservation[] = [];
  const base = trace.moveMedianMs;
  if (base !== null && trace.moves >= MIN_SAMPLES) {
    if (trace.afterLoss && trace.afterLoss.moves >= 2) {
      const d = direction(trace.afterLoss.medianMs, base);
      if (d) out.push({ key: d > 0 ? "time.obs.afterLossSlower" : "time.obs.afterLossFaster" });
    }
    if (trace.behind && trace.behind.moves >= MIN_SAMPLES) {
      const d = direction(trace.behind.medianMs, base);
      if (d) out.push({ key: d > 0 ? "time.obs.behindSlower" : "time.obs.behindFaster" });
    }
    if (trace.firstHalfMedianMs !== null && trace.secondHalfMedianMs !== null) {
      const d = direction(trace.secondHalfMedianMs, trace.firstHalfMedianMs);
      if (d) out.push({ key: d > 0 ? "time.obs.slowedDown" : "time.obs.spedUp" });
    }
    if (base >= SLOW_MOVE_MS) out.push({ key: "time.obs.slow", vars: { time: formatSeconds(base) } });
    else if (base <= FAST_MOVE_MS) out.push({ key: "time.obs.fast", vars: { time: formatSeconds(base) } });
    if (rival?.moveMedianMs && rival.moves >= MIN_SAMPLES) {
      const d = direction(rival.moveMedianMs, base);
      if (d) out.push({ key: d > 0 ? "time.obs.rivalSlower" : "time.obs.rivalFaster" });
    }
  }
  if (trace.overTurnBudget > 0) out.push({ key: "time.obs.overBudget", vars: { n: trace.overTurnBudget } });
  else if (trace.nearLimit > 0) out.push({ key: "time.obs.nearLimit", vars: { n: trace.nearLimit } });
  const bhs = trace.voluntaryMs.bigHeadSchool + trace.voluntaryMs.mirror;
  if (bhs >= 1000) out.push({ key: "time.obs.bigHead", vars: { time: formatSeconds(bhs) } });
  return out.slice(0, max);
}

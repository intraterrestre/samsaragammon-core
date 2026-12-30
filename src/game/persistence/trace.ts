// src/game/persistence/trace.ts — 30 dic 2026, Fase 2.
//
// Los Vestigia terminados y los contadores. La bóveda es la verdad;
// localStorage queda como copia de lectura inmediata, porque el Espejo y los
// contadores ya leen de ahí.
//
// «El último instante del Nirvana» (hallazgo de Codex): guardar el Vestigium,
// sumar los contadores y retirar el camino ocurre en UNA transacción, y el
// identificador de la partida impide que cuente dos veces.
import { FINAL_KEY, FINAL_LIMIT, loadFinalVestigia, saveFinalVestigium, type FinalVestigium } from "../Vestigium";
import { BELT_WINS_KEY, GAMES_KEY, recordGameCompleted } from "../insight";
import type { Vault } from "./vault";
import type { SavedPath } from "./paths";

export const TRACE_KEY = "trace";
/** localStorage tiene algo que la bóveda no (se terminó una partida sin poder usarla). */
const AHEAD_KEY = "samsara_trace_ahead";

type Trace = { finals: FinalVestigium[]; games: number; wins: Record<string, number> };

const isTrace = (v: unknown): v is Trace =>
  !!v && typeof v === "object" && Array.isArray((v as Trace).finals) && typeof (v as Trace).games === "number";

export const hasFinal = (trace: unknown, gameId: string) =>
  isTrace(trace) && trace.finals.some((f) => f?.gameId === gameId);

function fromLocal(): Trace {
  let games = 0;
  let wins: Record<string, number> = {};
  try {
    games = Math.max(0, Number(localStorage.getItem(GAMES_KEY) ?? "0") || 0);
    const w: unknown = JSON.parse(localStorage.getItem(BELT_WINS_KEY) ?? "{}");
    if (w && typeof w === "object" && !Array.isArray(w)) wins = w as Record<string, number>;
  } catch {
    // ilegible: se empieza de lo que haya
  }
  return { finals: loadFinalVestigia(), games, wins };
}

function toLocal(t: Trace) {
  try {
    localStorage.setItem(FINAL_KEY, JSON.stringify(t.finals));
    localStorage.setItem(GAMES_KEY, String(t.games));
    localStorage.setItem(BELT_WINS_KEY, JSON.stringify(t.wins));
    localStorage.removeItem(AHEAD_KEY);
  } catch {
    // copia de lectura: la verdad sigue en la bóveda
  }
}

const isAhead = () => {
  try {
    return localStorage.getItem(AHEAD_KEY) === "1";
  } catch {
    return false;
  }
};

/** Al arrancar: la primera vez lleva a la bóveda lo que ya había; después, repone la copia. */
export async function syncTraces(vault: Vault): Promise<void> {
  try {
    const trace = await vault.write(async (tx) => {
      const cur = await tx.get(TRACE_KEY);
      if (isTrace(cur) && !isAhead()) return cur;
      const local = fromLocal();
      tx.put(TRACE_KEY, local);
      return local;
    });
    toLocal(trace);
  } catch {
    // Sin bóveda: se sigue con localStorage, como hasta ahora.
  }
}

/** Fin de partida. Se puede repetir: la segunda vez no cambia nada. */
export async function completeGame(
  vault: Vault,
  v: FinalVestigium,
  belt: string | null,
  won: boolean,
  pathKeyOrNull: string | null
): Promise<void> {
  try {
    const trace = await vault.write(async (tx) => {
      const cur = await tx.get(TRACE_KEY);
      let t: Trace = isTrace(cur) && !isAhead() ? cur : fromLocal();
      if (!hasFinal(t, v.gameId)) {
        const wins = { ...t.wins };
        if (belt && won) wins[belt] = (wins[belt] ?? 0) + 1;
        t = { finals: [...t.finals, v].slice(-FINAL_LIMIT), games: t.games + 1, wins };
      }
      tx.put(TRACE_KEY, t);
      if (pathKeyOrNull) {
        const p = (await tx.get(pathKeyOrNull)) as SavedPath | undefined;
        if (p?.gameId === v.gameId) tx.delete(pathKeyOrNull);
      }
      return t;
    });
    toLocal(trace);
  } catch {
    // La bóveda no responde: se anota aquí y se llevará a ella al próximo arranque.
    if (loadFinalVestigia().some((f) => f?.gameId === v.gameId)) return;
    saveFinalVestigium(v);
    recordGameCompleted(belt, won);
    try {
      localStorage.setItem(AHEAD_KEY, "1");
    } catch {
      // sin almacenamiento de ningún tipo
    }
  }
}

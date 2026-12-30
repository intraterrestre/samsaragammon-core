// src/game/vestigiumMigration.ts
//
// 30 dic 2026 — «el derecho al silencio»: lo guardado no lleva horas.
// Transformaciones puras y explícitas, campo a campo. Los Vestigia se limpian
// al entrar en la bóveda (persistence/trace.ts); aquí solo se reescriben en
// localStorage las dos cosas que siguen viviendo allí.
import type { FinalVestigium } from "./Vestigium";
import type { GameInsight } from "./insight";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);

/** Identificador antiguo: local_<hora>_<azar>. */
export const isTimedId = (v: unknown): v is string => typeof v === "string" && /^local_\d{10,}_/.test(v);
const TIMED_IDS = /local_\d{10,}_[0-9a-f]*/g;

const without = <T>(r: T, ...fields: string[]): T => {
  const y = { ...r } as Rec;
  for (const f of fields) delete y[f];
  return y as T;
};

/** Huella sin horas: los pases arrastraban `t0`, el instante en que se vieron los dados (C01). `ms` se queda. */
export function cleanInsight<T>(insight: T): T {
  if (!isRec(insight) || !Array.isArray(insight.diary)) return insight;
  return { ...insight, diary: (insight.diary as GameInsight["diary"])!.map((e) => (isRec(e) ? without(e, "t0") : e)) } as T;
}

/**
 * Vestigium sin horas. No marca con qué reloj se midió: si no lo dice
 * (`clock`), no se sabe, y su ritmo no se compara con el de otros.
 */
export function cleanFinal(v: FinalVestigium): FinalVestigium {
  const y = without(v, "completedAt");
  return { ...y, version: 2, ...(y.insight ? { insight: cleanInsight(y.insight) } : {}) };
}

type Store = Pick<Storage, "getItem" | "setItem">;
function rewrite(store: Store, key: string, change: (value: unknown) => unknown): void {
  try {
    const raw = store.getItem(key);
    if (!raw) return;
    const next = JSON.stringify(change(JSON.parse(raw)));
    // Si otra pestaña lo cambió mientras tanto, se deja para el próximo arranque.
    if (next !== undefined && next !== raw && store.getItem(key) === raw) store.setItem(key, next);
  } catch {
    // Dato ilegible o sin espacio: se queda como estaba.
  }
}

export function cleanLocalTimes(store: Store): void {
  // Huellas periódicas (cada 30 tiradas).
  rewrite(store, "samsara_vestigia_v0", (v) => (Array.isArray(v) ? v.map((x) => (isRec(x) ? without(x, "at") : x)) : v));
  // Diagnóstico de atascos. C05: `t` era una hora (13 cifras) y ahora son
  // segundos desde que se abrió la página; solo se retira la hora.
  rewrite(store, "samsara_stall", (v) => {
    const clean = (r: unknown): unknown => {
      if (!isRec(r)) return r;
      const y: Rec = { ...r };
      if (Array.isArray(y.log)) y.log = y.log.map((e) => (isRec(e) && typeof e.t === "number" && e.t >= 1e12 ? without(e, "t") : e));
      if (isRec(y.prev)) y.prev = clean(without(y.prev, "prev"));
      return y;
    };
    return JSON.parse(JSON.stringify(clean(v)).replace(TIMED_IDS, "partida-anterior"));
  });
}

// src/game/vestigiumMigration.ts
//
// 30 dic 2026 — Fase 1, «el derecho al silencio» (consenso Federico, Codex,
// ChatGPT y Claude). El Vestigium guardaba a qué hora terminaba cada partida,
// y el identificador de la partida llevaba dentro la hora de comienzo. Nada
// en el juego usaba esas horas y con ellas se podía reconstruir cuándo juega
// una persona. El formato nuevo no las tiene; esto limpia lo ya guardado.
//
// Garantías:
//   · Resultados, decisiones y huellas se conservan enteros, en su orden.
//   · Dos registros de una misma partida siguen compartiendo identificador.
//   · No se guarda ninguna tabla de equivalencias entre el viejo y el nuevo.
//   · Se comprueba el contenido nuevo antes de sustituir el anterior; si algo
//     no cuadra, o no hay espacio, lo guardado se queda como estaba.
//   · Repetirla no cambia nada.
import { makeGameId } from "./Vestigium";

type Store = Pick<Storage, "getItem" | "setItem">;
type Rec = Record<string, unknown>;

/** Identificador antiguo: local_<hora>_<azar>. */
const OLD_ID = /local_\d{10,}_[0-9a-f]*/g;
const isOldId = (v: unknown): v is string => typeof v === "string" && /^local_\d{10,}_/.test(v);
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);

function rewrite(store: Store, key: string, change: (value: unknown) => unknown): void {
  try {
    const raw = store.getItem(key);
    if (!raw) return;
    const next = JSON.stringify(change(JSON.parse(raw)));
    if (next !== undefined && next !== raw) store.setItem(key, next);
  } catch {
    // Dato ilegible o sin espacio: se queda como estaba.
  }
}

const without = (r: Rec, field: string): Rec => {
  const { [field]: _gone, ...rest } = r;
  void _gone;
  return rest;
};

export function migrateStoredTimes(store: Store): void {
  const ids = new Map<string, string>();
  const opaque = (id: string) => {
    if (!ids.has(id)) ids.set(id, makeGameId());
    return ids.get(id)!;
  };

  // Vestigium final (v1 → v2).
  rewrite(store, "samsara_final_vestigia_v1", (v) => {
    if (!Array.isArray(v)) return v;
    const next = v.map((x) => {
      if (!isRec(x)) return x;
      const y = without(x, "completedAt");
      if (y.version === 1) y.version = 2;
      if (isOldId(y.gameId)) y.gameId = opaque(y.gameId);
      return y;
    });
    // Comprobación: salvo esos tres campos, todo es idéntico al original.
    const rest = (x: unknown) =>
      JSON.stringify(isRec(x) ? without(without(without(x, "completedAt"), "version"), "gameId") : x);
    return next.length === v.length && next.every((x, i) => rest(x) === rest(v[i])) ? next : v;
  });

  // Huellas periódicas (cada 30 tiradas).
  rewrite(store, "samsara_vestigia_v0", (v) =>
    Array.isArray(v) ? v.map((x) => (isRec(x) ? without(x, "at") : x)) : v
  );

  // Diagnóstico de atascos: horas del registro e identificadores en los textos.
  rewrite(store, "samsara_stall", (v) => {
    const clean = (r: unknown): unknown => {
      if (!isRec(r)) return r;
      const y: Rec = { ...r };
      if (Array.isArray(y.log)) y.log = y.log.map((e) => (isRec(e) ? without(e, "t") : e));
      if (isRec(y.prev)) y.prev = clean(without(y.prev, "prev"));
      return y;
    };
    return JSON.parse(JSON.stringify(clean(v)).replace(OLD_ID, "partida-anterior"));
  });

  // Partida en la que ya se dio el consejo de Fandango (texto suelto, no JSON).
  try {
    const seen = store.getItem("sg.fanAdviceShown");
    if (isOldId(seen)) store.setItem("sg.fanAdviceShown", opaque(seen));
  } catch {
    // igual que arriba
  }
}

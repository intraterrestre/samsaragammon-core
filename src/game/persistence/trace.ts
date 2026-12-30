// src/game/persistence/trace.ts — 30 dic 2026, Fase 2 y 2.1.
//
// Los Vestigia terminados y los contadores viven en la bóveda, y solo ahí.
// localStorage ya no es una segunda verdad: es un BUZÓN de entrada. Lo que
// dejaron versiones anteriores, u otra pestaña con una versión vieja, se
// recoge, se confirma y se retira. Nunca se sustituye una colección por otra:
// solo se añade lo que falta (Codex, F2-02, F2-03, C02 y C04).
import { FINAL_KEY, FINAL_LIMIT, makeGameId, type FinalVestigium } from "../Vestigium";
import { BELT_WINS_KEY, GAMES_KEY } from "../insight";
import { cleanFinal, isTimedId } from "../vestigiumMigration";
import { SAVE_FORMAT, pathKey, requireLease, PathConflict, type PathSlot } from "./paths";
import { setTraceView, type TraceView } from "./traceCache";
import type { Vault, VaultTx } from "./vault";

export const TRACE_KEY = "trace";
const ADVICE_KEY = "sg.fanAdviceShown";
/** 289249d: «localStorage va por delante». Solo se lee, para recoger lo que dejara. */
const OLD_AHEAD_KEY = "samsara_trace_ahead";
/** Una clave por partida terminada sin poder usar la bóveda: añadir una no puede dañar otra. */
export const PENDING_PREFIX = "samsara_pending_final:";

/** Lo del buzón que ya está dentro, por si se corta antes de retirarlo. */
type Taken = { finals: string[]; games: number; wins: Record<string, number> };
export type Trace = TraceView & {
  taken: Taken;
  /** Ya se pudo leer el historial anterior a la bóveda (o consta que no había). */
  imported?: boolean;
  /** Pendientes ya sumados cuya clave quizá no se llegó a retirar. */
  settled: string[];
  /** Identificador nuevo del consejo de Fandango, hasta que conste escrito. */
  advice?: string;
};
export type Completion = { v: FinalVestigium; belt: string | null; won: boolean };

const nothing = (): Taken => ({ finals: [], games: 0, wins: {} });
const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Huella corta de un registro: reconoce «este ya lo tengo» sin guardar nada de él. */
function print(x: unknown): string {
  const s = JSON.stringify(x);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/* ---------------- el buzón ---------------- */

// «No hay nada» y «no se puede leer» son cosas distintas (C02): lo segundo no
// se importa, no se borra y se vuelve a intentar en el siguiente arranque.
type Mail<T> = { kind: "absent" } | { kind: "unreadable" } | { kind: "ok"; raw: string; value: T };

function mail<T>(key: string, parse: (raw: string) => T | null): Mail<T> {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { kind: "absent" };
    const value = parse(raw);
    return value === null ? { kind: "unreadable" } : { kind: "ok", raw, value };
  } catch {
    return { kind: "unreadable" };
  }
}
const count = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0;

const readMail = () => ({
  finals: mail<Record<string, unknown>[]>(FINAL_KEY, (r) => {
    const v: unknown = JSON.parse(r);
    return Array.isArray(v) ? v.filter((x) => isRec(x) && typeof x.gameId === "string") : null;
  }),
  games: mail<number>(GAMES_KEY, (r) => (r.trim() !== "" && count(Number(r)) ? Number(r) : null)),
  wins: mail<Record<string, number>>(BELT_WINS_KEY, (r) => {
    const v: unknown = JSON.parse(r);
    return isRec(v) && Object.values(v).every(count) ? (v as Record<string, number>) : null;
  }),
  pending: pendingMail(),
});

function pendingMail(): { key: string; raw: string; value: Completion }[] {
  const out: { key: string; raw: string; value: Completion }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PENDING_PREFIX)) continue;
      const m = mail<Completion>(key, (r) => {
        const v = JSON.parse(r) as Completion;
        return typeof v?.v?.gameId === "string" ? v : null;
      });
      if (m.kind === "ok") out.push({ key, raw: m.raw, value: m.value });
    }
  } catch {
    // sin almacenamiento: nada pendiente que recoger
  }
  return out;
}

/** Retira una carta solo si nadie la ha cambiado desde que se leyó. */
function discard(key: string, raw: string) {
  try {
    if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
  } catch {
    // se retirará en el próximo arranque; `taken` evita sumarla otra vez
  }
}

/* ---------------- sumar ---------------- */

function asTrace(v: unknown): { t: Trace; old: boolean } | null {
  if (!isRec(v) || !Array.isArray(v.finals) || !count(v.games)) return null;
  const x = v as unknown as Trace;
  return {
    old: !isRec(v.taken),
    t: { ...x, finals: x.finals.map(cleanFinal), wins: isRec(x.wins) ? x.wins : {}, taken: x.taken ?? nothing(), settled: x.settled ?? [] },
  };
}
/** El historial de la bóveda. Si estuviera dañado, se aparta sin destruirlo y se empieza otro. */
async function openTrace(tx: VaultTx): Promise<{ t: Trace; old: boolean }> {
  const raw = await tx.get(TRACE_KEY);
  if (raw === undefined) return { t: empty(), old: false };
  const cur = asTrace(raw);
  if (cur) return cur;
  tx.put(`${TRACE_KEY}:unreadable`, raw);
  return { t: empty(), old: false };
}
const empty = (): Trace => ({ finals: [], games: 0, wins: {}, taken: nothing(), settled: [] });
const has = (t: Trace, id: string) => t.finals.some((f) => f.gameId === id);

function add(t: Trace, c: Completion) {
  t.finals = [...t.finals, cleanFinal(c.v)].slice(-FINAL_LIMIT);
  t.games += 1;
  if (c.belt && c.won) t.wins = { ...t.wins, [c.belt]: (t.wins[c.belt] ?? 0) + 1 };
}

const view = (t: Trace): TraceView => ({ finals: t.finals, games: t.games, wins: t.wins });

/** Al arrancar: recoge el buzón. Se puede repetir e interrumpir en cualquier punto. */
export async function syncTraces(vault: Vault): Promise<void> {
  const box = readMail();
  let ahead = false;
  let advice: string | null = null;
  try {
    ahead = localStorage.getItem(OLD_AHEAD_KEY) === "1";
    advice = localStorage.getItem(ADVICE_KEY);
  } catch {
    // sin localStorage
  }
  let t: Trace;
  try {
    t = await vault.write(async (tx) => {
      const { t, old } = await openTrace(tx);
      const ids = new Map<string, string>();
      const finals = box.finals.kind === "ok" ? box.finals.value : [];
      const clean = (f: Record<string, unknown>) => {
        const y = cleanFinal(f as unknown as FinalVestigium);
        if (!isTimedId(y.gameId)) return y;
        if (!ids.has(y.gameId)) ids.set(y.gameId, makeGameId());
        return { ...y, gameId: ids.get(y.gameId)! };
      };
      if (old) {
        // Bóveda de 289249d: allí localStorage era una COPIA de lo que ya está
        // dentro. Solo cuenta lo que se terminó después de la última copia.
        if (ahead) {
          const last = finals.map((f) => has(t, f.gameId as string)).lastIndexOf(true);
          for (const f of finals.slice(last + 1)) {
            const v = clean(f);
            add(t, { v, belt: v.insight?.belt ?? null, won: v.result === "nirvano" });
          }
        }
        t.taken = {
          finals: finals.map(print),
          games: box.games.kind === "ok" ? box.games.value : t.games,
          wins: box.wins.kind === "ok" ? box.wins.value : t.wins,
        };
      }
      // Vestigia que faltan. Si la primera importación no pudo leerlos, son
      // anteriores a los que ya hay.
      const fresh = finals.filter((f) => !t.taken.finals.includes(print(f)) && !has(t, f.gameId as string)).map(clean);
      t.finals = (t.imported || old ? [...t.finals, ...fresh] : [...fresh, ...t.finals]).slice(-FINAL_LIMIT);
      if (box.finals.kind !== "unreadable") {
        t.taken.finals = finals.map(print);
        t.imported = true;
      }
      // Contadores: lo que el buzón ha crecido desde la última vez.
      if (box.games.kind !== "unreadable") {
        const n = box.games.kind === "ok" ? box.games.value : 0;
        t.games += Math.max(0, n - t.taken.games);
        t.taken.games = n;
      }
      if (box.wins.kind !== "unreadable") {
        const w = box.wins.kind === "ok" ? box.wins.value : {};
        const wins = { ...t.wins };
        for (const [k, n] of Object.entries(w)) wins[k] = (wins[k] ?? 0) + Math.max(0, n - (t.taken.wins[k] ?? 0));
        t.wins = wins;
        t.taken.wins = w;
      }
      // Partidas que terminaron sin bóveda.
      for (const p of box.pending) {
        if (!has(t, p.value.v.gameId) && !t.settled.includes(p.value.v.gameId)) add(t, p.value);
      }
      t.settled = box.pending.map((p) => p.value.v.gameId);
      // C03: el consejo de Fandango sigue a su partida, aunque se corte aquí.
      if (advice !== null && isTimedId(advice)) {
        if (box.finals.kind !== "unreadable") t.advice = ids.get(advice) ?? t.advice ?? makeGameId();
      } else delete t.advice;
      tx.put(TRACE_KEY, t);
      return t;
    });
  } catch {
    return; // Sin bóveda: el buzón queda intacto y se lee de él, como antes.
  }
  setTraceView(view(t));
  // Ya consta dentro: ahora sí se retira.
  if (box.finals.kind === "ok") discard(FINAL_KEY, box.finals.raw);
  if (box.games.kind === "ok") discard(GAMES_KEY, box.games.raw);
  if (box.wins.kind === "ok") discard(BELT_WINS_KEY, box.wins.raw);
  for (const p of box.pending) discard(p.key, p.raw);
  try {
    if (ahead) localStorage.removeItem(OLD_AHEAD_KEY);
    if (t.advice && advice !== null && localStorage.getItem(ADVICE_KEY) === advice) localStorage.setItem(ADVICE_KEY, t.advice);
  } catch {
    // próximo arranque
  }
  // Buzón vacío: lo que otra pestaña vieja deje a partir de aquí es nuevo.
  await vault
    .write(async (tx) => {
      const cur = asTrace(await tx.get(TRACE_KEY));
      if (!cur) return;
      const now = readMail();
      const taken = { ...cur.t.taken };
      if (now.finals.kind === "absent") taken.finals = [];
      if (now.games.kind === "absent") taken.games = 0;
      if (now.wins.kind === "absent") taken.wins = {};
      tx.put(TRACE_KEY, { ...cur.t, taken, settled: now.pending.map((p) => p.value.v.gameId) });
    })
    .catch(() => undefined);
}

/* ---------------- terminar ---------------- */

/**
 * «El último instante del Nirvana»: guardar el Vestigium, sumar los contadores
 * y retirar el camino, en UNA transacción. Quien autoriza a contar no es el
 * historial (guarda 12), sino la vigencia: al terminar cambia, y ninguna
 * repetición posterior la tiene.
 *
 * Si falla, NO se anota nada en ningún otro sitio: el estado ganador sigue
 * guardado en su camino y es la garantía de que falta terminar. Se reintenta.
 */
export async function completePath(vault: Vault, c: Completion, path: string, lease: string, nextLease: string): Promise<void> {
  const op = async () => {
    const t = await vault.write(async (tx) => {
      const slot = (await tx.get(pathKey(path))) as PathSlot | undefined;
      const { t } = await openTrace(tx);
      // Ya se hizo y no nos llegó la respuesta.
      if (slot?.lease === nextLease) return t;
      const cur = await requireLease(tx, path, lease);
      if (cur ? cur.game?.gameId === c.v.gameId : !has(t, c.v.gameId)) add(t, c);
      tx.put(TRACE_KEY, t);
      tx.put(pathKey(path), { format: SAVE_FORMAT, lease: nextLease, game: null } satisfies PathSlot);
      return t;
    });
    setTraceView(view(t));
  };
  try {
    await op();
  } catch (e) {
    if (e instanceof PathConflict) throw e;
    // ¿Falló, o se confirmó sin avisar? La segunda vez lo aclara sin repetir nada.
    await op();
  }
}

/** Partidas sin camino guardado (en línea, dos personas, «seguir sin guardar»). */
export async function completeLoose(vault: Vault, c: Completion): Promise<void> {
  try {
    const t = await vault.write(async (tx) => {
      const { t } = await openTrace(tx);
      if (!has(t, c.v.gameId)) add(t, c);
      tx.put(TRACE_KEY, t);
      return t;
    });
    setTraceView(view(t));
  } catch {
    try {
      localStorage.setItem(PENDING_PREFIX + c.v.gameId, JSON.stringify({ ...c, v: cleanFinal(c.v) }));
    } catch {
      // Sin ningún almacenamiento: esta partida no deja huella.
    }
  }
}

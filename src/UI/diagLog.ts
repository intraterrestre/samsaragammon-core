// src/UI/diagLog.ts — 20 dic 2026. Registro mínimo para el botón 🔧 de
// diagnóstico (partidas congeladas en premortem): guarda los últimos
// errores de la página y los últimos clics de dados / acciones enviadas.
// No cambia nada del juego.
// t = segundos desde que se abrió la página (30 dic 2026: ya no la hora).
type Entry = { t: number; kind: string; msg: string };
const MAX = 30;
const log: Entry[] = [];
export function diagPush(kind: string, msg: string): void {
  log.push({ t: Math.round(performance.now() / 1000), kind, msg: msg.slice(0, 400) });
  if (log.length > MAX) log.shift();
}
export function diagEntries(): Entry[] {
  return log.slice();
}
/**
 * 29 dic 2026 — Bloque 0: el informe anterior, SIN el que él llevaba dentro.
 * Antes cada atasco guardaba el anterior entero, y ese el suyo: el dato
 * crecía sin límite y podía llenar el almacenamiento del navegador, con lo
 * que el Vestigium dejaba de guardarse sin avisar.
 */
export function previousStall(raw?: string | null): Record<string, unknown> | null {
  try {
    const text = raw === undefined ? localStorage.getItem("samsara_stall") : raw;
    const last: unknown = JSON.parse(text ?? "null");
    if (!last || typeof last !== "object" || Array.isArray(last)) return null;
    const { prev: _older, ...own } = last as Record<string, unknown>;
    void _older;
    return own;
  } catch {
    return null;
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("error", (e) => diagPush("error", `${e.message} @${e.filename}:${e.lineno}`));
  window.addEventListener("unhandledrejection", (e) => diagPush("reject", String((e as PromiseRejectionEvent).reason)));
  const orig = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      diagPush("console", args.map((a) => (a instanceof Error ? `${a.message} ${a.stack ?? ""}` : String(a))).join(" "));
    } catch {
      /* nada */
    }
    orig(...args);
  };
}

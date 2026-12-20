// src/UI/diagLog.ts — 20 dic 2026. Registro mínimo para el botón 🔧 de
// diagnóstico (partidas congeladas en premortem): guarda los últimos
// errores de la página y los últimos clics de dados / acciones enviadas.
// No cambia nada del juego.
type Entry = { t: number; kind: string; msg: string };
const MAX = 30;
const log: Entry[] = [];
export function diagPush(kind: string, msg: string): void {
  log.push({ t: Date.now(), kind, msg: msg.slice(0, 400) });
  if (log.length > MAX) log.shift();
}
export function diagEntries(): Entry[] {
  return log.slice();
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

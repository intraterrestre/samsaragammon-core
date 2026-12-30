// src/game/time/activeClock.ts
//
// 29 dic 2026 — Bloque 0 (auditoría de Codex + revisión de Claude, decisión
// de Federico): el tiempo que el teléfono pasa bloqueado, la app oculta o el
// equipo dormido NO es tiempo de reflexión.
//
// Principio de Federico para el Vestigium y el futuro Dharma Lab: «no
// interpretar como comportamiento psicológico aquello que pueda explicarse
// por una circunstancia técnica o ambiental».
//
// Un único reloj de "presencia": avanza como Date.now() mientras la página
// está a la vista y se queda quieto mientras no lo está. Lo usan el
// TimeKeeper, el diario de decisiones y la duración de la partida.
// No toca el motor ni las reglas: solo mide.
//
// Detecta la ausencia de dos maneras:
//   1. visibilitychange / pagehide / pageshow: cambio de app, bloqueo, pestaña.
//   2. Un latido cada 5 s: si entre dos señales de vida pasan más de 15 s, el
//      equipo estuvo dormido aunque el navegador no avisara (por ejemplo, al
//      cerrar la tapa del portátil). Se cuenta como mucho un latido.
//
// Límite: no sabe si alguien deja el teléfono encendido sobre la mesa. Eso
// sigue contando como tiempo en pantalla.

export const BEAT_MS = 5_000;
export const GAP_MS = 15_000;

type Away = { from: number; to: number };

export class ActiveClock {
  private wall: () => number;
  private lastSeen: number;
  private hiddenAt: number | null = null;
  private away: Away[] = [];
  private awayTotal = 0;

  constructor(wall: () => number = Date.now) {
    this.wall = wall;
    this.lastSeen = wall();
  }

  private addAway(from: number, to: number) {
    if (to <= from) return;
    this.away.push({ from, to });
    this.awayTotal += to - from;
  }

  /** Señal de vida: descuenta el hueco si el equipo estuvo dormido sin avisar. */
  beat(): void {
    const t = this.wall();
    if (this.hiddenAt === null && t - this.lastSeen > GAP_MS) {
      this.addAway(this.lastSeen + BEAT_MS, t);
    }
    this.lastSeen = t;
  }

  /** La página deja de estar a la vista. */
  hide(): void {
    if (this.hiddenAt !== null) return;
    this.beat();
    this.hiddenAt = this.lastSeen;
  }

  /** La página vuelve a estar a la vista. */
  show(): void {
    if (this.hiddenAt === null) return;
    const t = this.wall();
    this.addAway(this.hiddenAt, t);
    this.hiddenAt = null;
    this.lastSeen = t;
  }

  /** Como Date.now(), pero sin avanzar durante las ausencias. */
  now(): number {
    this.beat();
    return (this.hiddenAt ?? this.lastSeen) - this.awayTotal;
  }

  /** Milisegundos de ausencia desde un instante de reloj normal (Date.now()). */
  awaySince(since: number): number {
    this.beat();
    let ms = 0;
    for (const a of this.away) ms += Math.max(0, a.to - Math.max(a.from, since));
    if (this.hiddenAt !== null) ms += Math.max(0, this.lastSeen - Math.max(this.hiddenAt, since));
    return ms;
  }
}

const clock = new ActiveClock();

if (typeof document !== "undefined" && typeof window !== "undefined") {
  const sync = () => (document.visibilityState === "hidden" ? clock.hide() : clock.show());
  sync();
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => clock.hide());
  window.addEventListener("pageshow", sync);
  window.setInterval(() => clock.beat(), BEAT_MS);
}

/** Reloj de presencia de esta página. Para medir al jugador, nunca para reglas. */
export const activeNow = (): number => clock.now();
/** Ausencia acumulada desde un Date.now() anterior. */
export const awayMsSince = (since: number): number => clock.awaySince(since);
/**
 * 30 dic 2026 — comienzo que corresponde a un tiempo ya jugado, al recuperar
 * una partida. Las ausencias anteriores de esta misma página no lo acortan.
 */
export function startedAtFor(activeMs: number, now = Date.now(), away: (t: number) => number = awayMsSince): number {
  let start = now - activeMs;
  for (let i = 0; i < 50; i++) {
    const next = now - activeMs - away(start);
    if (next === start) break;
    start = next;
  }
  return start;
}

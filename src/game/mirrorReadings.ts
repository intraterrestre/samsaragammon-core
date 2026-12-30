// src/game/mirrorReadings.ts — 23 dic 2026, las tres primeras lecturas del
// diario de decisiones: El cazador, El superviviente y La contradicción.
//
// Reglas (Federico + ChatGPT, 23 dic):
//  · Libertad EFECTIVA: una decisión solo cuenta si había jugadas de tipos
//    distintos (p. ej. comer u otra cosa). Cinco jugadas que obligan a comer
//    no son una elección.
//  · Solo se compara dentro de la misma partida o entre situaciones
//    semejantes («ibas ganando» = más Avatares en tu destino que el rival en
//    el suyo); no se suman progresos de cintas distintas como si fueran lo
//    mismo.
//  · Cada lectura se abre cuando hay suficientes decisiones comparables, y
//    enseña las jugadas que la sostienen para que el jugador lo compruebe.
//  · Se observan decisiones; no se diagnostica a la persona.

import { unclearPass, type DiaryEntry } from "./decisionDiary";

export const MIN_SAMPLE = 3;

/** Una decisión con el juego que la rodeaba (para enseñarla como prueba). */
export type Evidence = { game: number; e: DiaryEntry; hit?: boolean };

/** Había al menos dos TIPOS de jugada y el jugador no estaba obligado. */
export function realChoice(e: DiaryEntry): boolean {
  if (e.forced !== "free") return false;
  const kinds = [e.opts.cap, e.opts.pair, e.opts.alone, e.opts.rayo].filter((n) => n > 0).length;
  return kinds >= 2;
}
/** Podía comer y también hacer otra cosa. */
export function huntChoice(e: DiaryEntry): boolean {
  return realChoice(e) && e.opts.cap > 0 && e.opts.cap < e.opts.n;
}
/**
 * 30 dic 2026 (Federico) — «muchas veces no capturo simplemente porque no vi la
 * oportunidad». Había captura y no se aprovechó: es TODO lo que se sabe.
 * Vestigium no sabe si el jugador la vio, así que esto nunca es una renuncia.
 * Fuera quedan el perdón 777 (ahí sí hubo elección explícita) y los registros
 * antiguos que no permiten distinguirlo.
 */
export function missedCapture(e: DiaryEntry): boolean {
  return e.opts.cap > 0 && e.chose !== "capture" && e.chose !== "forgive" && !unclearPass(e);
}
/** Podía formar pareja y también dejar un Avatar solo / otra cosa. */
export function shieldChoice(e: DiaryEntry): boolean {
  return realChoice(e) && e.opts.pair > 0 && e.opts.pair < e.opts.n;
}

export type Rate = { taken: number; of: number; pct: number; evidence: Evidence[] };

/** 23 dic 2026 — el espejo madura: indicio → tendencia → patrón → transformación. */
export type Stage = "hint" | "trend" | "pattern" | "change";
export const TREND_AT = 6;
export const PATTERN_AT = 15;

/**
 * Madurez de una lectura. «Transformación»: con partidas anteriores y esta
 * partida, cada una con al menos 5 decisiones, el porcentaje cambió 30 puntos
 * o más.
 */
export function stageOf(r: Rate, currentGame: number): { stage: Stage; before?: number; now?: number } {
  const past = r.evidence.filter((x) => x.game !== currentGame);
  const cur = r.evidence.filter((x) => x.game === currentGame);
  if (past.length >= 5 && cur.length >= 5) {
    const hit = (l: Evidence[]) => Math.round((l.filter((x) => x.hit).length / l.length) * 100);
    const before = hit(past);
    const now = hit(cur);
    if (Math.abs(before - now) >= 30) return { stage: "change", before, now };
  }
  if (r.of >= PATTERN_AT) return { stage: "pattern" };
  if (r.of >= TREND_AT) return { stage: "trend" };
  return { stage: "hint" };
}

/**
 * Lo que ofreció el azar en una tirada: cuántos TIPOS de jugada abrió
 * (no si los números eran altos o bajos: un 2 puede salvarte y un 6
 * deshacer tu formación). 0 = pase, 1 = sin elección real, 2+ = elección.
 */
export function rollRichness(e: DiaryEntry): number {
  return [e.opts.cap, e.opts.pair, e.opts.alone, e.opts.rayo].filter((n) => n > 0).length;
}

function rate(list: Evidence[], pool: (e: DiaryEntry) => boolean, hit: (e: DiaryEntry) => boolean): Rate {
  const ev = list.filter((x) => pool(x.e)).map((x) => ({ ...x, hit: hit(x.e) }));
  const taken = ev.filter((x) => x.hit).length;
  return { taken, of: ev.length, pct: ev.length ? Math.round((taken / ev.length) * 100) : 0, evidence: ev };
}

export type Readings = {
  hunter: Rate; // ¿comes cuando podrías hacer otra cosa?
  survivor: { withMara: Rate; whole: Rate; all: Rate; pairsIn: number; pairsOut: number }; // ¿te juntas? ¿dónde?
  contradiction: { ahead: Rate; behind: Rate }; // ¿comes distinto ganando que perdiendo?
  games: number;
};

/**
 * Lecturas a partir de los diarios disponibles (la partida actual y las
 * guardadas en este navegador). `games` = cuántas partidas aportan datos.
 */
export function computeReadings(diaries: DiaryEntry[][], destRealm?: string): Readings {
  const all: Evidence[] = [];
  diaries.forEach((d, i) => d.forEach((e) => all.push({ game: i + 1, e })));
  const ate = (e: DiaryEntry) => e.chose === "capture";
  const paired = (e: DiaryEntry) => e.chose === "pair";
  return {
    hunter: rate(all, huntChoice, ate),
    survivor: {
      withMara: rate(all, (e) => shieldChoice(e) && e.mara > 0, paired),
      whole: rate(all, (e) => shieldChoice(e) && e.mara === 0, paired),
      // 23 dic 2026 — Federico: «debo enfocarme en si logro unirme dentro de
      // mi reino o fuera». Todo depende del dado; lo que cuenta es juntarse.
      all: rate(all, shieldChoice, paired),
      // Solo parejas elegidas pudiendo otra cosa, para que cuadre con el % de arriba.
      pairsIn: all.filter((x) => shieldChoice(x.e) && x.e.chose === "pair" && x.e.to && x.e.to === destRealm).length,
      pairsOut: all.filter((x) => shieldChoice(x.e) && x.e.chose === "pair" && x.e.to && x.e.to !== destRealm).length,
    },
    contradiction: {
      ahead: rate(all, (e) => huntChoice(e) && e.me > e.rival, ate),
      behind: rate(all, (e) => huntChoice(e) && e.me < e.rival, ate),
    },
    games: diaries.filter((d) => d.length > 0).length,
  };
}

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

import type { DiaryEntry } from "./decisionDiary";

export const MIN_SAMPLE = 3;

/** Una decisión con el juego que la rodeaba (para enseñarla como prueba). */
export type Evidence = { game: number; e: DiaryEntry };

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
/** Podía formar pareja y también dejar un Avatar solo / otra cosa. */
export function shieldChoice(e: DiaryEntry): boolean {
  return realChoice(e) && e.opts.pair > 0 && e.opts.pair < e.opts.n;
}

export type Rate = { taken: number; of: number; pct: number; evidence: Evidence[] };

function rate(list: Evidence[], pool: (e: DiaryEntry) => boolean, hit: (e: DiaryEntry) => boolean): Rate {
  const ev = list.filter((x) => pool(x.e));
  const taken = ev.filter((x) => hit(x.e)).length;
  return { taken, of: ev.length, pct: ev.length ? Math.round((taken / ev.length) * 100) : 0, evidence: ev };
}

export type Readings = {
  hunter: Rate; // ¿comes cuando podrías hacer otra cosa?
  survivor: { withMara: Rate; whole: Rate }; // ¿proteges más con fichas en Mara?
  contradiction: { ahead: Rate; behind: Rate }; // ¿comes distinto ganando que perdiendo?
  games: number;
};

/**
 * Lecturas a partir de los diarios disponibles (la partida actual y las
 * guardadas en este navegador). `games` = cuántas partidas aportan datos.
 */
export function computeReadings(diaries: DiaryEntry[][]): Readings {
  const all: Evidence[] = [];
  diaries.forEach((d, i) => d.forEach((e) => all.push({ game: i + 1, e })));
  const ate = (e: DiaryEntry) => e.chose === "capture";
  const paired = (e: DiaryEntry) => e.chose === "pair";
  return {
    hunter: rate(all, huntChoice, ate),
    survivor: {
      withMara: rate(all, (e) => shieldChoice(e) && e.mara > 0, paired),
      whole: rate(all, (e) => shieldChoice(e) && e.mara === 0, paired),
    },
    contradiction: {
      ahead: rate(all, (e) => huntChoice(e) && e.me > e.rival, ate),
      behind: rate(all, (e) => huntChoice(e) && e.me < e.rival, ate),
    },
    games: diaries.filter((d) => d.length > 0).length,
  };
}

// src/game/insight.ts — 23 dic 2026, «el espejo que se va aclarando».
//
// Federico: el Vestigium como gancho para el novato — una revelación real
// sobre su manera de jugar al terminar, y cartas cerradas que se abren
// jugando más. Regla: solo prometer lo que el juego mide DE VERDAD.
//
// Algunos contadores viejos (decisionSignature) no sirven en las cintas
// (las huellas de Veneno quedan a 0 y las «ocasiones vistas» se cuentan
// distinto que las capturas), así que esta huella se mide aparte, desde la
// pantalla, solo para quien mira (el humano). No toca reglas ni el reducer.

import type { DiaryEntry } from "./decisionDiary";

export type DecisiveMoment =
  | { kind: "brokeFive"; roll: number; avatar: string } // tú deshiciste el 5/6 del rival
  | { kind: "wasBroken"; roll: number; avatar: string } // el rival deshizo tu 5/6
  | { kind: "rayoWin"; roll: number } // ganaste después de invocar el Rayo
  | { kind: "firstCapture"; roll: number; avatar: string } // tu primera captura
  | { kind: "none" };

export type GameInsight = {
  version: 1;
  belt: string; // "bruno", "margot"…
  presence: number; // Avatares propios en su destino al terminar (0-6)
  moves: number; // jugadas propias
  opportunities: number; // turnos en los que podías comer
  capturesMade: number;
  timesCaptured: number; // fichas propias que fueron a Mara
  loneMoves: number; // jugadas tras las que quedó algún Avatar propio solo
  rayos: number; // jugadas del Rayo de Bruno
  venoms: Record<string, number>; // con qué Veneno moviste
  decisive: DecisiveMoment;
  /** 23 dic 2026 — diario de decisiones (src/game/decisionDiary.ts). */
  diaryVersion?: number;
  diary?: DiaryEntry[];
  /** Cinta del rival (para comparar «contra Bruno» / «contra Margot»…). */
  rivalBelt?: string;
  /** 25 dic 2026 — variante de reglas (p. ej. «dados-cochino»); sin ella, la cinta tal cual. */
  variant?: string;
};

export function emptyInsight(belt: string): GameInsight {
  return {
    version: 1,
    belt,
    presence: 0,
    moves: 0,
    opportunities: 0,
    capturesMade: 0,
    timesCaptured: 0,
    loneMoves: 0,
    rayos: 0,
    venoms: {},
    decisive: { kind: "none" },
    diaryVersion: 1,
    diary: [],
  };
}

const PRIORITY: Record<DecisiveMoment["kind"], number> = {
  none: 0,
  firstCapture: 1,
  wasBroken: 2,
  rayoWin: 3,
  brokeFive: 4,
};

/** Se queda con el momento más dramático; a igualdad, el más reciente. */
export function pickDecisive(cur: DecisiveMoment, next: DecisiveMoment): DecisiveMoment {
  return PRIORITY[next.kind] >= PRIORITY[cur.kind] ? next : cur;
}

/* ---------------- contadores de por vida (este navegador) ---------------- */

export const GAMES_KEY = "samsara_games_completed_v1";
export const BELT_WINS_KEY = "samsara_belt_wins_v1";

function readNum(key: string): number {
  try {
    return Math.max(0, Number(localStorage.getItem(key) ?? "0") || 0);
  } catch {
    return 0;
  }
}
function readWins(): Record<string, number> {
  try {
    const o = JSON.parse(localStorage.getItem(BELT_WINS_KEY) ?? "{}");
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
}

/** Partidas terminadas antes de esta (para numerar la actual). */
export function gamesCompletedBefore(): number {
  return readNum(GAMES_KEY);
}
export function beltWinsBefore(belt: string): number {
  return readWins()[belt] ?? 0;
}
/** Se llama una sola vez por partida terminada. */
export function recordGameCompleted(belt: string | null, won: boolean): void {
  try {
    localStorage.setItem(GAMES_KEY, String(readNum(GAMES_KEY) + 1));
    if (belt && won) {
      const w = readWins();
      w[belt] = (w[belt] ?? 0) + 1;
      localStorage.setItem(BELT_WINS_KEY, JSON.stringify(w));
    }
  } catch {
    /* sin almacenamiento: la huella se ve igual, sin desbloqueos */
  }
}

/* ---------------- desbloqueos ---------------- */

export const UNLOCK_INSTINCT_GAME = 3;
export const UNLOCK_DECISIVE_GAME = 5;

// src/game/bot/buddhaBot.ts — el cerebro de Buddha cuando juega contra ti
// en JUEGA CON BUDDHA (15 nov 2026, pedido de Federico: "que el bot sea
// Buddha, así va más natural").
//
// Cómo decide: pide al motor TODAS las jugadas legales (getAllLegalMoves,
// la misma fuente que valida CONSCIOUS_MOVE), aplica cada una con el
// reducer real sobre una copia del estado y puntúa el resultado. No hay
// trampas: no ve dados futuros ni toca el azar, solo elige entre lo que
// el jugador humano también podría elegir.
//
// Niveles:
//   easy   — Buddha maestro: muchas veces juega algo cualquiera.
//   normal — juega con criterio, pero con margen de error.
//   hard   — siempre lo mejor que encuentra, y mira qué te deja a ti
//            (la mejor respuesta del rival con cada tirada posible).

import { analyzeTrade, nidanaLinkLows, nidanaNumber } from "../rules/nidanaLink";
import type { NidanaId } from "../nidanas";
import { reducer } from "../state/reducer";
import { getMoveOptionsForPlayer } from "../rules/getMoveOptionsForPlayer";
import { getAllLegalMoves, type LegalMove } from "../rules/legalMoves";
import { previewMove } from "../rules/preview";
import { canonicalRealmFromPos, realmFromPos } from "../../UI/realm";
import { REALM_PIECE_ORDER } from "../types";
import type { BasePieceKind, GameState, MoveOption, PlayerId, RealmPieceKind } from "../types";
import { getDharma777Opportunity, getDharma777EligibleTargets } from "../dharma777";
import {
  beltOf,
  backwardChoices,
  canCapture,
  caveShielded,
  isDestination,
  maraRollsOf,
  presenceProgress,
  rebirthForbidden,
  usesNidanas,
  venomAllowsChoice,
  venomsOf,
} from "../belts/belts";

export type BotLevel = "easy" | "normal" | "hard";
export const BOT_LEVELS: BotLevel[] = ["easy", "normal", "hard"];

const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");
const dirOf = (p: PlayerId) => (p === "P1" ? "clockwise" : "counterclockwise");
const isHuman = (pos: number) => realmFromPos(pos) === "HUMAN";

// 19 dic 2026 — cintas: el destino es el de la cinta del jugador (sin
// perfil, Humanos, como siempre).
const inDest = (s: GameState, p: PlayerId, pos: number) =>
  s.belts ? isDestination(s, p, pos) : isHuman(pos);
const lotusBelt = (s: GameState, p: PlayerId) => beltOf(s, p)?.victory !== "presence";

/** Pasos (en la dirección del jugador) hasta la primera casilla de su destino. */
function distToDest(s: GameState, pos: number, p: PlayerId, track: number): number {
  if (inDest(s, p, pos)) return 0;
  for (let k = 1; k < track; k++) {
    if (inDest(s, p, previewMove(pos, k, track, dirOf(p)))) return k;
  }
  return track;
}

/** Cuántas distancias de dado (1..6) dejan a alguna ficha rival justo encima de `pos`. */
function threatsOn(s: GameState, pos: number, owner: PlayerId): number {
  const opp = other(owner);
  // 19 dic 2026 — cintas: si ningún Avatar rival que pueda capturar está
  // en el tablero, nadie amenaza (los espíritus no capturan).
  if (s.belts && !REALM_PIECE_ORDER.some((k) => {
    const a = s.realmPieces[opp]?.[k];
    return !!a && a.unlocked && !a.inLimbo && canCapture(s, opp, k);
  })) return 0;
  // 27 dic 2026 — escudo del Rayo (experimento): dentro de la cueva, nadie amenaza.
  if (s.belts && caveShielded(s, owner, pos)) return 0;
  const origins: number[] = [];
  for (const v of venomsOf(s, opp)) {
    const pc = s.pieces[opp][v];
    if (pc && !pc.inLimbo) origins.push(pc.pos);
  }
  let hits = 0;
  for (let d = 1; d <= 6; d++) {
    if (origins.some((o) => previewMove(o, d, s.trackSize, dirOf(opp)) === pos)) hits++;
  }
  return hits;
}

function sideScore(s: GameState, p: PlayerId): number {
  let score = 0;
  const track = s.trackSize;
  const avatars = s.realmPieces[p] ?? {};
  const occupancy = new Map<number, number>();
  for (const kind of REALM_PIECE_ORDER) {
    const a = avatars[kind];
    if (a && a.unlocked && !a.inLimbo) occupancy.set(a.pos, (occupancy.get(a.pos) ?? 0) + 1);
  }

  for (const kind of REALM_PIECE_ORDER) {
    const a = avatars[kind];
    if (!a || !a.unlocked) continue;
    if (a.inLimbo) {
      score -= 35;
      continue;
    }
    if (inDest(s, p, a.pos)) {
      score += 45;
      if (lotusBelt(s, p) && s.consolidatedAvatars?.[p]?.[kind]) score += 70;
      // 5 dic 2026 (premortem) — Humanos no es refugio: un Avatar solo
      // allí puede ser capturado. Dos o más propios en la misma casilla
      // quedan protegidos (regla 2+), así que el bot aprende a apilarse.
      if ((occupancy.get(a.pos) ?? 0) >= 2) score += 12;
      else score -= threatsOn(s, a.pos, p) * 6;
      continue;
    }
    score += (track - distToDest(s, a.pos, p, track)) * 2.2;
    // 5 dic 2026 (premortem) — un loto ganado fuera de Humanos vale: le
    // basta entrar para contar. Antes no se valoraba nada.
    if (lotusBelt(s, p)) {
      if (s.consolidatedAvatars?.[p]?.[kind]) score += 30;
      else if (a.everCaptured) score -= 8; // ya no florecerá solo al llegar
    }
    const stacked = (occupancy.get(a.pos) ?? 0) >= 2;
    if (stacked) score += 6;
    else score -= threatsOn(s, a.pos, p) * 5;
  }

  for (const v of venomsOf(s, p)) {
    const pc = s.pieces[p][v];
    if (!pc) continue;
    if (pc.inLimbo) score -= 8;
    else score += (track - distToDest(s, pc.pos, p, track)) * 0.25;
  }

  // 19 dic 2026 — «Secar el pozo» (nombre de Federico): quien no usa
  // Nidanas puede impedir que el rival las consiga sentándose encima con
  // una pila (2+ propios bloquean la casilla). Solo cuenta si el rival sí
  // las usa. Una Nidana atrapada además sigue contando entre las 12 en
  // juego, así que nacen menos.
  if (s.belts && !usesNidanas(s, p) && usesNidanas(s, other(p))) {
    for (const [posStr, nid] of Object.entries(s.boardNidanas ?? {})) {
      if (nid && (occupancy.get(Number(posStr)) ?? 0) >= 2) score += 7;
    }
  }
  return score;
}

/** Avatares de `p` con loto y físicamente en Humanos (lo que cuenta para el 6/6). */
export function formationProgress(s: GameState, p: PlayerId): number {
  if (!lotusBelt(s, p)) return presenceProgress(s, p);
  return REALM_PIECE_ORDER.filter((k) => {
    const a = s.realmPieces[p]?.[k];
    return !!a && a.unlocked && !a.inLimbo && isHuman(a.pos) && !!s.consolidatedAvatars?.[p]?.[k];
  }).length;
}

// ─────────────────────────────────────────────────────────────────────
// 25 dic 2026 — Política «táctica» (pedido de Federico: «mejora la
// inteligencia táctica de Bruno de manera general, no solo contra
// Margot»). No cambia ninguna regla ni mira dados futuros: solo valora
// mejor lo que ya está en el tablero.
//   · Probabilidad real de captura: las 36 tiradas, con A, B y A+B
//     desde cada Veneno (el movimiento sale del Veneno), y solo si el
//     rival tiene en juego un Avatar que pueda capturar.
//   · Lo que cuesta perder cada Avatar: turnos en Mara (según la cinta)
//     y, sobre todo, perderlo dentro del destino; muchísimo si su dueño
//     estaba a 5/6.
//   · Riesgo propio (el rival tira justo después) contra oportunidades
//     (amenazas que el rival aún puede esquivar: pesan menos).
//   · Parejas: dos Avatares propios en la misma casilla la bloquean, así
//     que su riesgo es cero; el bot apila cuando le compensa.
//   · Estorbar el destino rival: una pareja propia sentada en una casilla
//     del destino rival le quita esa entrada (legal: 2+ bloquean).
//   · Ventaja / desventaja: con ventaja protege más, perdiendo arriesga
//     y ataca más.
//   · Rival a 5/6: vigila las entradas de su destino y dobla el valor de
//     amenazar sus Avatares.
// El Flechazo sigue con «v2» (sin perfil de cinta), intacto.
// 28 dic 2026 — «tactico» incluye la valoración kármica (lotos, Nidanas,
// 777) en las cintas con loto; «tactico-sk» es el táctico sin ella, solo
// para comparar en simulación.
export type BotPolicy = "v2" | "tactico" | "tactico-sk";
export const BOT_POLICIES: BotPolicy[] = ["v2", "tactico", "tactico-sk"];
export const defaultPolicy = (s: GameState): BotPolicy => (s.belts ? "tactico" : "v2");
/** Pesos de la política táctica (exportados para poder afinarlos en simulación). */
// Valores elegidos tras cinco rondas de simulación (25 dic 2026, 100
// partidas por variante contra v2, mismas semillas). Lo que ganó:
//   · rebirth 1 — saber que el capturado renace al azar (a menudo más
//     cerca de su destino): deja de comer por comer y de huir sin motivo.
//   · race 2 — contar los pasos que faltan a los seis.
// Lo que en simulación restó o no sumó, y queda apagado (def/atk = 0):
// el miedo a quedar suelto fuera del destino y las amenazas de ataque,
// con su ajuste por ventaja/desventaja. Bloquear y vigilar el destino
// rival quedan encendidos (neutros en las pruebas, solo actúan con el
// rival a 3+/6 y 5/6).
export const TACTIC = {
  def: 0, atk: 0, base: 20, mara: 5, home: 45, home4: 20, home5: 60, path: 1.1,
  block: 1, guard: 12, lookahead: 0, race: 2,
  // Modelo de renacer: perder un Avatar = perder su casilla y ganar la media de donde renace.
  rebirth: 1, tempo: 3, homeOnly: 0,
  // 28 dic 2026 — economía de Oriol (cintas con loto): ver karmaScore.
  karma: 1, lostLotus: 40, nid: 6, nidNeed: 14,
};

/** Probabilidad (sobre 36 tiradas) de que `attacker` pueda caer en cada casilla. */
function hitMap(s: GameState, attacker: PlayerId): Map<number, number> {
  const map = new Map<number, number>();
  if (s.realmProgress?.[attacker]?.currentRealmStep < 3) return map;
  const hasCapturer = REALM_PIECE_ORDER.some((k) => {
    const a = s.realmPieces[attacker]?.[k];
    return !!a && a.unlocked && !a.inLimbo && canCapture(s, attacker, k);
  });
  if (!hasCapturer) return map;
  const origins: { pos: number; v: BasePieceKind }[] = [];
  for (const v of venomsOf(s, attacker)) {
    const pc = s.pieces[attacker]?.[v];
    if (pc && !pc.inLimbo) origins.push({ pos: pc.pos, v });
  }
  const withSum = (s.level ?? 3) >= 3;
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      const hit = new Set<number>();
      for (const { pos: o, v } of origins) {
        // 25 dic 2026 — respeta los dados que admite cada Veneno (experimento de cintas).
        if (venomAllowsChoice(s, attacker, v, "A")) hit.add(previewMove(o, a, s.trackSize, dirOf(attacker)));
        if (venomAllowsChoice(s, attacker, v, "B")) hit.add(previewMove(o, b, s.trackSize, dirOf(attacker)));
        if (withSum && venomAllowsChoice(s, attacker, v, "AB")) hit.add(previewMove(o, a + b, s.trackSize, dirOf(attacker)));
        // 27 dic 2026 — experimento: jugadas hacia atrás.
        for (const c of backwardChoices(s, attacker, v)) {
          const d = c === "A" ? a : c === "B" ? b : c === "MIN" ? Math.min(a, b) : withSum ? a + b : 0;
          if (d) hit.add(previewMove(o, d, s.trackSize, attacker === "P1" ? "counterclockwise" : "clockwise"));
        }
      }
      for (const pos of hit) map.set(pos, (map.get(pos) ?? 0) + 1 / 36);
    }
  }
  return map;
}

const inMaraCount = (s: GameState, p: PlayerId) =>
  REALM_PIECE_ORDER.filter((k) => s.realmPieces[p]?.[k]?.inLimbo).length;

/** Valor posicional de un Avatar suelto en `pos` con la misma escala que sideScore. */
const posValue = (s: GameState, o: PlayerId, pos: number) =>
  inDest(s, o, pos) ? 45 : (s.trackSize - distToDest(s, pos, o, s.trackSize)) * 2.2;

/**
 * Media del valor de donde renacería un Avatar de `o` que sale de Mara: el
 * motor elige al azar una casilla libre fuera de Humanos (y fuera del
 * destino si la cinta lo prohíbe). Capturar a un Avatar lejos de su
 * destino puede acercarlo: el bot lo sabe en vez de suponer que siempre
 * castiga.
 */
function expectedRebirthValue(s: GameState, o: PlayerId): number {
  const occupied = new Set<number>();
  for (const pl of ["P1", "P2"] as PlayerId[]) {
    for (const v of ["pig", "snake", "rooster"] as const) {
      const pc = s.pieces[pl]?.[v];
      if (pc && !pc.inLimbo) occupied.add(pc.pos);
    }
    for (const k of REALM_PIECE_ORDER) {
      const a = s.realmPieces[pl]?.[k];
      if (a && a.unlocked && !a.inLimbo) occupied.add(a.pos);
    }
  }
  let sum = 0, n = 0;
  for (let pos = 0; pos < s.trackSize; pos++) {
    if (occupied.has(pos) || canonicalRealmFromPos(pos) === "humans") continue;
    if (rebirthForbidden(s, o, pos)) continue;
    sum += posValue(s, o, pos);
    n++;
  }
  return n ? sum / n : 0;
}

/** Cuánto pierde `o` si le capturan el Avatar `k` en `pos`. */
function lossValue(s: GameState, o: PlayerId, k: RealmPieceKind, pos: number, prog: number, reb?: number): number {
  if (TACTIC.rebirth && reb !== undefined) {
    let v = posValue(s, o, pos) + TACTIC.tempo * maraRollsOf(s, o) - reb;
    if (inDest(s, o, pos)) v += prog >= 5 ? TACTIC.home5 : prog >= 4 ? TACTIC.home4 : 0;
    return Math.max(0, v);
  }
  let v = TACTIC.base + maraRollsOf(s, o) * TACTIC.mara;
  if (inDest(s, o, pos)) {
    v += TACTIC.home;
    if (lotusBelt(s, o) && s.consolidatedAvatars?.[o]?.[k]) v += 70;
    if (prog >= 5) v += TACTIC.home5;
    else if (prog >= 4) v += TACTIC.home4;
  } else {
    v += (s.trackSize - distToDest(s, pos, o, s.trackSize)) * TACTIC.path;
  }
  return v;
}

/** Suma, sobre los Avatares sueltos de `o`, de probabilidad de captura × lo que costaría. */
function exposure(s: GameState, o: PlayerId, hits: Map<number, number>, prog: number): number {
  if (hits.size === 0) return 0;
  const occ = new Map<number, number>();
  for (const k of REALM_PIECE_ORDER) {
    const a = s.realmPieces[o]?.[k];
    if (a && a.unlocked && !a.inLimbo) occ.set(a.pos, (occ.get(a.pos) ?? 0) + 1);
  }
  let total = 0;
  const reb = TACTIC.rebirth ? expectedRebirthValue(s, o) : undefined;
  for (const k of REALM_PIECE_ORDER) {
    const a = s.realmPieces[o]?.[k];
    if (!a || !a.unlocked || a.inLimbo) continue;
    if ((occ.get(a.pos) ?? 0) >= 2) continue; // pareja: casilla bloqueada
    if (s.belts && caveShielded(s, o, a.pos)) continue; // escudo del Rayo
    if (TACTIC.homeOnly && !inDest(s, o, a.pos)) continue;
    const p = hits.get(a.pos) ?? 0;
    if (p > 0) total += p * lossValue(s, o, k, a.pos, prog, reb);
  }
  return total;
}

/** Pasos que le faltan a `o` para tener a los seis en su destino (Mara cuenta como vuelta entera). */
function raceLeft(s: GameState, o: PlayerId): number {
  let t = 0;
  for (const k of REALM_PIECE_ORDER) {
    const a = s.realmPieces[o]?.[k];
    if (!a || !a.unlocked) continue;
    t += a.inLimbo ? s.trackSize / 2 : distToDest(s, a.pos, o, s.trackSize);
  }
  return t;
}

/** Avatares de `p` sueltos (sin pareja) que el rival podría alcanzar con la próxima tirada. */
export function exposedAvatars(s: GameState, p: PlayerId): number {
  const hits = hitMap(s, other(p));
  if (hits.size === 0) return 0;
  const occ = new Map<number, number>();
  for (const k of REALM_PIECE_ORDER) {
    const a = s.realmPieces[p]?.[k];
    if (a && a.unlocked && !a.inLimbo) occ.set(a.pos, (occ.get(a.pos) ?? 0) + 1);
  }
  let n = 0;
  for (const k of REALM_PIECE_ORDER) {
    const a = s.realmPieces[p]?.[k];
    if (a && a.unlocked && !a.inLimbo && (occ.get(a.pos) ?? 0) < 2 && (hits.get(a.pos) ?? 0) > 0) n++;
  }
  return n;
}

export type TacticalMode = "ventaja" | "igual" | "atras";
export function tacticalMode(s: GameState, p: PlayerId): TacticalMode {
  const opp = other(p);
  const lead = formationProgress(s, p) - formationProgress(s, opp) + 0.5 * (inMaraCount(s, opp) - inMaraCount(s, p));
  return lead >= 2 ? "ventaja" : lead <= -2 ? "atras" : "igual";
}

function tacticalScore(s: GameState, p: PlayerId): number {
  const opp = other(p);
  const myProg = formationProgress(s, p);
  const opProg = formationProgress(s, opp);
  const mode = tacticalMode(s, p);
  const kDef = TACTIC.def * (mode === "ventaja" ? 1.25 : mode === "atras" ? 0.8 : 1);
  const kAtk = TACTIC.atk * (mode === "ventaja" ? 0.625 : mode === "atras" ? 1.375 : 1) * (opProg >= 5 ? 2 : 1);
  const oppHits = hitMap(s, opp);
  const myHits = hitMap(s, p);
  let score = -kDef * exposure(s, p, oppHits, myProg) + kAtk * exposure(s, opp, myHits, opProg);
  if (TACTIC.race) score += TACTIC.race * (raceLeft(s, opp) - raceLeft(s, p));
  // Avatares en Mara: sideScore les pone −35 fijo; con el modelo de renacer
  // valen lo que vale de media renacer, menos los lances que pasan fuera.
  if (TACTIC.rebirth) {
    const limboFix = (o: PlayerId) => {
      const n = inMaraCount(s, o);
      return n ? n * (35 + TACTIC.rebirth * (expectedRebirthValue(s, o) - TACTIC.tempo * maraRollsOf(s, o))) : 0;
    };
    score += limboFix(p) - limboFix(opp);
  }

  // Estorbar: parejas propias en casillas del destino rival.
  if (opProg >= 3) {
    const occ = new Map<number, number>();
    for (const k of REALM_PIECE_ORDER) {
      const a = s.realmPieces[p]?.[k];
      if (a && a.unlocked && !a.inLimbo) occ.set(a.pos, (occ.get(a.pos) ?? 0) + 1);
    }
    const w = TACTIC.block * (opProg >= 5 ? 14 : opProg >= 4 ? 9 : 5);
    for (const [pos, n] of occ) if (n >= 2 && inDest(s, opp, pos)) score += w;
  }
  // Rival a 5/6: vigilar las casillas de su destino (donde tendrá que
  // caer el que le falta, y donde están los que ya llegaron).
  if (opProg >= 5 && myHits.size > 0) {
    for (let pos = 0; pos < s.trackSize; pos++) {
      if (inDest(s, opp, pos)) score += (myHits.get(pos) ?? 0) * TACTIC.guard;
    }
  }
  return score;
}

// 28 dic 2026 — Federico: «el bot táctico, hecho para Bruno y Margot,
// ¿valora bien las oportunidades kármicas?». No: jugaba como si la
// economía de Oriol no existiera. Ahora, solo en cintas que ganan con loto:
//   · Un Avatar ya capturado y sin loto no florecerá al llegar: solo el
//     666 o el 777 se lo devuelven. Vale mucho menos (y comer a un Avatar
//     rival intacto le quita ese camino: por eso ahora pesa).
//   · Las Nidanas que lleva valen algo siempre, y las dos primeras valen
//     mucho más si tiene un Avatar que necesita el 666.
//   · El 777 se valora solo: el loto que da quita esa penalización.
// No cambia reglas ni mira dados: solo el criterio del bot.
function karmaScore(s: GameState, o: PlayerId): number {
  if (!lotusBelt(s, o)) return 0;
  let score = 0;
  let needs = false;
  for (const k of REALM_PIECE_ORDER) {
    const a = s.realmPieces[o]?.[k];
    if (!a || !a.unlocked) continue;
    if (a.everCaptured && !s.consolidatedAvatars?.[o]?.[k]) {
      score -= TACTIC.lostLotus;
      needs = true;
    }
  }
  if (usesNidanas(s, o)) {
    const n = Object.values(s.avatarNidana?.[o] ?? {}).filter(Boolean).length;
    score += n * TACTIC.nid + (needs ? Math.min(n, 2) * TACTIC.nidNeed : 0);
  }
  return score;
}

/** Puntuación del estado desde el punto de vista de `p` (más alto = mejor para p). */
export function evaluate(s: GameState, p: PlayerId, policy: BotPolicy = "v2"): number {
  if (s.winner === p) return 100000;
  if (s.winner === other(p)) return -100000;
  const base = sideScore(s, p) - sideScore(s, other(p));
  if (policy === "v2") return base;
  const k = policy === "tactico" && TACTIC.karma ? karmaScore(s, p) - karmaScore(s, other(p)) : 0;
  return base + tacticalScore(s, p) + k;
}

/**
 * Una acción de Buddha en su turno ya tirado: una jugada normal, o
 * Round Dharma 777 (renunciar a una captura en Humanos para que florezca
 * uno de sus Avatares) — es la única vía que Buddha tiene para consolidar
 * un Avatar que ya fue capturado alguna vez.
 */
export type BotAction =
  | { kind: "move"; move: LegalMove }
  | { kind: "dharma777"; move: LegalMove; target: RealmPieceKind };

function withSelection(s: GameState, p: PlayerId, m: LegalMove): GameState {
  return {
    ...s,
    selectedPiece: { ...s.selectedPiece, [p]: m.avatar ?? m.option.pieceKind },
    selectedVenom: { ...s.selectedVenom, [p]: m.avatar ? m.venom : null },
  };
}

/** Aplica una jugada legal igual que la UI: selección (Avatar + Veneno) y CONSCIOUS_MOVE. */
export function applyLegalMove(s: GameState, p: PlayerId, m: LegalMove): GameState {
  const selected = withSelection(s, p, m);
  const allOptions = getMoveOptionsForPlayer(selected, p);
  return reducer(selected, { type: "CONSCIOUS_MOVE", option: m.option, allOptions } as never);
}

export function applyBotAction(s: GameState, p: PlayerId, a: BotAction): GameState {
  if (a.kind === "move") return applyLegalMove(s, p, a.move);
  const selected = withSelection(s, p, a.move);
  const allOptions = getMoveOptionsForPlayer(selected, p, { includeForgiveOnly: true });
  return reducer(selected, {
    type: "DECLARE_DHARMA_777",
    player: p,
    option: a.move.option,
    allOptions,
    targetAvatar: a.target,
  } as never);
}

/** Todas las acciones posibles: cada jugada legal y, si procede, sus Dharma 777. */
export function getBotActions(s: GameState, p: PlayerId): BotAction[] {
  const actions: BotAction[] = [];
  const targets = getDharma777EligibleTargets(s, p);
  for (const move of getAllLegalMoves(s, p)) {
    actions.push({ kind: "move", move });
    if (targets.length === 0) continue;
    const selected = withSelection(s, p, move);
    if (!getDharma777Opportunity(selected, p, move.option as MoveOption)) continue;
    for (const target of targets) actions.push({ kind: "dharma777", move, target });
  }
  // 19 dic 2026 — cintas: encuentros que un Avatar puede perdonar sin
  // poder capturar (Whitman canónico). No son jugadas: solo 777.
  const belt = beltOf(s, p);
  if (targets.length > 0 && belt?.forgivers && s.rollOptions) {
    for (const avatar of belt.forgivers) {
      if (canCapture(s, p, avatar) || !s.realmPieces[p]?.[avatar]?.unlocked) continue;
      for (const venom of venomsOf(s, p)) {
        const sel = withSelection(s, p, { avatar, venom, option: null as never });
        for (const option of getMoveOptionsForPlayer(sel, p, { includeForgiveOnly: true })) {
          if (!option.forgiveOnly) continue;
          if (!getDharma777Opportunity(sel, p, option)) continue;
          const move: LegalMove = { avatar, venom, option };
          for (const target of targets) actions.push({ kind: "dharma777", move, target });
        }
      }
    }
  }
  return actions;
}

/** Antes de que nazca Bruno, el tutorial pide mover los tres animales: Buddha da ejemplo. */
function tutorialBonus(s: GameState, p: PlayerId, a: BotAction): number {
  const m = a.move;
  if (s.brunoRevealed || m.avatar) return 0;
  const sig = s.decisionSignature?.[p];
  if (!sig) return 0;
  const trace = { pig: sig.pigTrace, snake: sig.snakeTrace, rooster: sig.roosterTrace } as Record<string, number>;
  return trace[m.option.pieceKind] === 0 ? 25 : 0;
}

// Las 21 tiradas distintas, con su peso (dobles 1/36, el resto 2/36).
const ROLLS: { a: number; b: number; w: number }[] = [];
for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push({ a, b, w: a === b ? 1 : 2 });

/** Media (sobre las 36 tiradas) de la peor situación que la mejor respuesta del rival le deja a `me`. */
function opponentReply(s: GameState, me: PlayerId, policy: BotPolicy = "v2"): number {
  if (s.winner || s.turn === me) return evaluate(s, me, policy);
  const opp = s.turn;
  let total = 0;
  for (const r of ROLLS) {
    const rolled: GameState = { ...s, phase: "rolled", rollOptions: [r.a, r.b] } as GameState;
    const moves = getAllLegalMoves(rolled, opp);
    if (moves.length === 0) {
      total += r.w * evaluate(s, me, policy);
      continue;
    }
    let worst = Infinity;
    for (const m of moves) {
      worst = Math.min(worst, evaluate(applyLegalMove(rolled, opp, m), me, policy));
    }
    total += r.w * worst;
  }
  return total / 36;
}

export type BotChoice = { action: BotAction; score: number } | null;

/**
 * Elige la acción de Buddha para el estado actual (fase "rolled", turno de `p`).
 * Devuelve null si no hay ninguna jugada legal (→ PASS_NO_MOVES).
 */
export function chooseBotMove(
  s: GameState,
  p: PlayerId,
  level: BotLevel,
  rand: () => number = Math.random,
  policy: BotPolicy = defaultPolicy(s)
): BotChoice {
  const actions = getBotActions(s, p);
  if (actions.length === 0) return null;
  if (actions.length === 1) return { action: actions[0], score: 0 };

  // 5 dic 2026 (premortem) — Fácil y Normal siguen jugando a veces algo
  // cualquiera, pero entienden el objetivo: esas jugadas al azar se eligen
  // entre las que NO sacan de Humanos a un Avatar con loto (si existe
  // alguna). Antes, más de la mitad de las pérdidas de progreso venían de
  // aquí aunque hubiera otra jugada.
  // 5 dic 2026 (premortem, autopsia del final) — nunca dejar pasar una
  // victoria inmediata por una jugada al azar: antes, ~1 de cada 4
  // Dharma 777 que ganaban la partida en el acto se perdía así.
  for (const a of actions) {
    if (applyBotAction(s, p, a).winner === p) return { action: a, score: 100000 };
  }
  const before = formationProgress(s, p);
  const allPlain = actions.filter((a) => a.kind === "move");
  const keeping = allPlain.filter((a) => formationProgress(applyBotAction(s, p, a), p) >= before);
  const plainMoves = keeping.length > 0 ? keeping : allPlain;
  if (level === "easy" && rand() < 0.5) {
    return { action: plainMoves[Math.floor(rand() * plainMoves.length)], score: 0 };
  }
  // 25 dic 2026 — táctico: el 12 % de «despiste» de Normal ya no puede
  // ser cualquier cosa: se elige al azar entre las jugadas buenas (a 12
  // puntos o menos de la mejor), así nunca regala una captura ni deja
  // un Avatar colgado por sorteo.
  let normalSlip = false;
  if (level === "normal" && rand() < 0.12) {
    if (policy === "v2") {
      return { action: plainMoves[Math.floor(rand() * plainMoves.length)], score: 0 };
    }
    normalSlip = true;
  }

  const noise = level === "easy" ? 25 : level === "normal" ? 6 : 0;
  const scored = actions.map((a) => {
    const after = applyBotAction(s, p, a);
    let score = evaluate(after, p, policy) + tutorialBonus(s, p, a);
    if (noise) score += (rand() * 2 - 1) * noise;
    return { action: a, after, score };
  });
  scored.sort((x, y) => y.score - x.score);

  if (normalSlip) {
    const plainSet = new Set<BotAction>(plainMoves);
    const good = scored.filter((c) => plainSet.has(c.action) && c.score >= scored[0].score - 12);
    const pool = good.length > 0 ? good : scored;
    const pick = pool[Math.floor(rand() * pool.length)];
    return { action: pick.action, score: pick.score };
  }

  if (level !== "hard" && !(policy !== "v2" && TACTIC.lookahead > 0)) {
    return { action: scored[0].action, score: scored[0].score };
  }
  const width = level === "hard" ? 4 : TACTIC.lookahead;

  // Difícil: de las mejores 4, la que mejor aguanta la respuesta del rival.
  let best = scored[0];
  let bestValue = -Infinity;
  for (const c of scored.slice(0, width)) {
    const v =
      c.after.winner === p
        ? 100000
        : opponentReply(c.after, p, policy) + tutorialBonus(s, p, c.action);
    if (v > bestValue) {
      bestValue = v;
      best = c;
    }
  }
  return { action: best.action, score: bestValue };
}

/**
 * Buddha ante una apuesta Square Karma 666 que le pides: siempre acepta
 * (es tu vía para que florezca un Avatar capturado).
 * 19 dic 2026 — cintas: quien no usa Nidanas (Bruno, Margot) no gana nada
 * aceptando y rechazar no le cuesta nada, así que rechaza. Federico pidió
 * medir qué produce ese rechazo libre antes de tocar la regla.
 */
export function botAnswersSnakeBet(s?: GameState, bot?: PlayerId): "accept" | "refuse" {
  if (s?.belts && bot && !usesNidanas(s, bot)) return "refuse";
  return "accept";
}

/**
 * Buddha ante un trato de Nidanas en el Karma Chat Fandango (20 nov 2026,
 * estrategia sencilla aprobada por Federico; la misma de la simulación):
 *   Fácil   acepta todo.
 *   Normal  acepta si el trato no le rompe un enlace.
 *   Difícil además rechaza si el trato te da un enlace a ti y a él no.
 */
export function botAnswersTrade(
  level: BotLevel,
  s?: GameState,
  bot?: PlayerId
): "accept" | "refuse" {
  if (level === "easy" || !s || !bot || !s.pendingTrade) return "accept";
  const trade = s.pendingTrade;
  const human: PlayerId = bot === "P1" ? "P2" : "P1";
  // Buddha entrega trade.want y recibe trade.offer.
  const fx = analyzeTrade(s.avatarNidana[bot], s.avatarNidana[human], trade.want, trade.offer);
  if (fx.myLoss.length > 0) return "refuse";
  if (level === "hard" && fx.rivalGain.length > 0 && fx.myGain.length === 0) return "refuse";
  return "accept";
}

/**
 * Buddha propone un trato (en su turno, si no hay ninguno pendiente):
 * pide una Nidana tuya que le complete un enlace y que no forme parte de
 * uno tuyo, y ofrece una suya que no esté en ningún enlace suyo ni
 * apostada. null = no propone nada. `refused` = pares ya rechazados en
 * esta partida (no insiste con lo mismo).
 */
export function botProposeTrade(
  s: GameState,
  bot: PlayerId,
  refused: ReadonlySet<string> = new Set()
): { offer: NidanaId; want: NidanaId } | null {
  if (s.pendingTrade) return null;
  const human: PlayerId = bot === "P1" ? "P2" : "P1";
  const staked = new Set<NidanaId>([...(s.snakeBet?.stake ?? []), ...(s.pendingSnakeBet?.stake ?? [])]);
  const mine = Object.values(s.avatarNidana[bot] ?? {}).filter(Boolean) as NidanaId[];
  const theirs = Object.values(s.avatarNidana[human] ?? {}).filter(Boolean) as NidanaId[];
  const inLinks = (lows: number[], id: NidanaId) => lows.some((l) => nidanaNumber(id) === l || nidanaNumber(id) === l + 1);
  const myLows = nidanaLinkLows(s.avatarNidana[bot]);
  const theirLows = nidanaLinkLows(s.avatarNidana[human]);
  const myNums = new Set(mine.map(nidanaNumber));
  for (const want of theirs) {
    const wn = nidanaNumber(want);
    if (!(myNums.has(wn - 1) || myNums.has(wn + 1))) continue;
    if (inLinks(theirLows, want) || staked.has(want)) continue;
    for (const offer of mine) {
      const on = nidanaNumber(offer);
      if (inLinks(myLows, offer) || staked.has(offer)) continue;
      if (on === wn - 1 || on === wn + 1) continue;
      if (refused.has(`${offer}|${want}`)) continue;
      return { offer, want };
    }
  }
  return null;
}

/**
 * 5 dic 2026 (premortem) — Buddha pide Square Karma 666 cuando tiene en
 * Humanos un Avatar sin loto que ya fue capturado (la llegada limpia ya
 * no le da loto: solo el 666 o el 777 lo recuperan). Apuesta las 2
 * Nidanas que menos le duelen (fuera de sus enlaces si puede).
 *   Fácil  — a veces (aprovecha la oportunidad 1 de cada 3 veces).
 *   Normal/Difícil — siempre que pueda.
 * No cambia ninguna regla: solo usa la misma acción que tiene el jugador.
 * Devuelve null si no hay oportunidad.
 */
export function botWantsSnakeBet(
  s: GameState,
  bot: PlayerId,
  level: BotLevel,
  rand: () => number = Math.random
): { targetAvatar: RealmPieceKind; stake: [NidanaId, NidanaId] } | null {
  const opp = snakeBetOpportunity(s, bot);
  if (!opp) return null;
  if (level === "easy" && rand() >= 1 / 3) return null;
  return opp;
}

/** ¿Puede `p` pedir un 666 ahora mismo? (mismas condiciones que el reducer). */
export function snakeBetOpportunity(
  s: GameState,
  p: PlayerId
): { targetAvatar: RealmPieceKind; stake: [NidanaId, NidanaId] } | null {
  if (s.turn !== p || s.pendingSnakeBet || s.snakeBet) return null;
  const mine = Object.values(s.avatarNidana[p] ?? {}).filter(Boolean) as NidanaId[];
  if (mine.length < 2) return null;
  const lows = nidanaLinkLows(s.avatarNidana[p]);
  const inLink = (id: NidanaId) => lows.some((l) => nidanaNumber(id) === l || nidanaNumber(id) === l + 1);
  const ordered = [...mine.filter((id) => !inLink(id)), ...mine.filter(inLink)];
  const stake: [NidanaId, NidanaId] = [ordered[0], ordered[1]];
  for (const kind of REALM_PIECE_ORDER) {
    const a = s.realmPieces[p]?.[kind];
    if (!a?.unlocked || a.inLimbo || !a.everCaptured) continue;
    if (s.consolidatedAvatars?.[p]?.[kind]) continue;
    const next = reducer(s, { type: "REQUEST_SNAKE_BET", player: p, targetAvatar: kind, stake } as never);
    if (next.pendingSnakeBet) return { targetAvatar: kind, stake };
  }
  return null;
}

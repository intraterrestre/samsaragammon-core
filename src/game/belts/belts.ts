// src/game/belts/belts.ts — 19 dic 2026, Samsara Matrix: las seis cintas.
//
// Federico (19 dic): "Conservamos el motor y restringimos las capacidades
// de los Avatares según la cinta". Este módulo es el PERFIL DE CINTA: un
// objeto por jugador, guardado en GameState.belts, que dice qué puede
// hacer ese jugador en esta partida. Todo el motor lo consulta a través de
// las funciones de aquí, con una regla de oro: SIN PERFIL, CADA FUNCIÓN
// DEVUELVE EXACTAMENTE LO QUE EL JUEGO HACÍA ANTES. El Flechazo no define
// GameState.belts, así que no cambia.
//
// Decisiones del autor (19 dic) que este archivo refleja:
//   · Homo Holográfico: los seis Avatares están en el tablero desde el
//     principio; la cinta decide sus facultades, no su presencia.
//   · Bruno (negra): solo Cochino; solo Bruno captura; Mara 2 lances; sin
//     Nidanas; gana con los seis reunidos en el negro, sin lotos.
//   · Margot (morada): Cochino y Serpiente; capturan Bruno y Margot; Mara
//     3 lances; sin Nidanas; gana con los seis reunidos en el morado.
//   · Desde Oriol: los tres Venenos con sus impulsos, Nidanas, escudo,
//     enlace, Fandango, 666 y 777; destino Humanos con seis lotos. Quién
//     captura y cuánto dura Mara siguen "por estudiar" (aquí, valores de
//     control iguales a los de hoy, para poder medir).
//   · Los espíritus (Avatares sin permiso de captura) se mueven, se apilan,
//     protegen y pueden ser capturados: no se les ofrece ninguna jugada
//     que capture. Sin física nueva.
//   · Victoria inmediata si el regreso de Mara completa legalmente la
//     formación (cintas por presencia).
//   · El movimiento sigue calculándose desde el Veneno, como hoy.
// Pendiente y preparado, sin activar en ninguna cinta todavía: Avatares
// que pueden perdonar (777) sin poder capturar — el Whitman canónico.

import type {
  BasePieceKind,
  GameState,
  PlayerId,
  RealmPieceKind,
  RealmPieceState,
} from "../types";
import { REALM_PIECE_ORDER } from "../types";
import { muralZoneFromPos, type MuralZoneId } from "../../UI/realm";
import { getUnlockedBasePieces } from "../era";

export type BeltId = "bruno" | "margot" | "oriol" | "marino" | "rufus" | "whitman";
export type ImpulseId = "PIG" | "SNAKE" | "ROOSTER";

export type BeltProfile = {
  belt: BeltId;
  /** Venenos que existen para este jugador. Los demás quedan fuera del tablero toda la partida. */
  venoms: BasePieceKind[];
  /** Avatares que pueden ejecutar una captura. */
  capturers: RealmPieceKind[];
  /**
   * Avatares que pueden declarar un 777 sobre un encuentro. Por defecto,
   * los mismos que capturan. Uno que perdona sin capturar recibe ese
   * encuentro como `forgiveOnly` (nunca como jugada).
   */
  forgivers?: RealmPieceKind[];
  /** Lances globales en Mara (cuentan los dados de los dos jugadores). */
  maraRolls: number;
  /** Nidanas, escudo, enlace, Fandango, 666 y 777. */
  nidanas: boolean;
  /** Impulsos de los Venenos activos para este jugador. */
  impulses: ImpulseId[];
  /** Zona del mural donde se gana. */
  destination: MuralZoneId;
  /** presence = los seis a la vez en el destino; lotus = los seis en Humanos con loto (regla de hoy). */
  victory: "presence" | "lotus";
  /** El regreso de Mara evita también el destino propio (además de Humanos). */
  rebirthAvoidsDestination?: boolean;
  /**
   * 20 dic 2026 — «El Rayo de Bruno» (experimental, premortem). Con 5 de 6
   * Avatares en el destino, el jugador puede mover SOLO al Cochino con los
   * dados normales, sin sacar a nadie del reino. Sigue disponible mientras
   * haya 5 en el destino, también cuando el Cochino vuelve de Mara.
   */
  lightning?: boolean;
  /**
   * 27 dic 2026 — experimento (solo simulación): desde cuántos Avatares en
   * el destino se puede invocar el Rayo. Sin definir = 5.
   */
  lightningFrom?: number;
  /**
   * 27 dic 2026 — experimento: el Rayo protege la cueva. Al invocarlo, los
   * Avatares propios dentro del destino no pueden ser capturados (ni solos)
   * hasta el siguiente turno de su dueño.
   */
  lightningShield?: boolean;
  /**
   * 25 dic 2026 — experimento (solo simulación): qué jugadas de dados
   * admite cada Veneno como motor. Sin definir = A, B y A+B como siempre.
   * ECO (los dos dados llevan a la misma casilla) cuenta como un solo dado.
   */
  venomDice?: Partial<Record<BasePieceKind, ("A" | "B" | "AB")[]>>;
  /**
   * 27 dic 2026 — experimento (solo simulación): jugadas que este Veneno
   * puede hacer HACIA ATRÁS, además de las de siempre hacia delante.
   */
  venomBackward?: Partial<Record<BasePieceKind, ("A" | "B" | "AB" | "MIN")[]>>;
  /** 27 dic 2026 — experimento: retroceder solo si se cae dentro del destino. */
  backwardOnlyHome?: boolean;
  /** 27 dic 2026 — experimento: solo estos Avatares pueden retroceder (sin definir = todos). */
  backwardAvatars?: RealmPieceKind[];
};

/** ¿Admite este Veneno, en esta cinta, la jugada de dados `choice`? */
export function venomAllowsChoice(
  state: Pick<GameState, "belts">,
  p: PlayerId,
  venom: BasePieceKind | undefined,
  choice: "A" | "B" | "AB" | "ECO"
): boolean {
  const allowed = venom ? beltOf(state, p)?.venomDice?.[venom] : undefined;
  if (!allowed) return true;
  if (choice === "ECO") return allowed.includes("A") || allowed.includes("B");
  return allowed.includes(choice);
}

/**
 * 25 dic 2026 — nombre de la variante de reglas de una cinta, para que el
 * Vestigium no mezcle partidas jugadas con reglas distintas. undefined = la
 * cinta tal cual.
 */
export function ruleVariantOf(b: BeltProfile | undefined): string | undefined {
  const parts: string[] = [];
  const d = b?.venomDice;
  if (d) {
    const pig = d.pig?.join("+"), snake = d.snake?.join("+");
    parts.push(pig === "A+B" && !snake ? "dados-cochino" : snake === "AB" && !pig ? "dados-serpiente" : "dados");
  }
  // 27 dic 2026 — retroceso con el dado menor (?retro=1).
  if (b?.venomBackward) parts.push("retro");
  return parts.length ? parts.join("+") : undefined;
}

/** 25 dic 2026 — variantes de dados de Margot que se pueden jugar a mano (?dados=). */
export const MARGOT_DICE: Record<string, BeltProfile["venomDice"]> = {
  cochino: { pig: ["A", "B"] },
  serpiente: { snake: ["AB"] },
};

const ALL_VENOMS: BasePieceKind[] = ["pig", "snake", "rooster"];
const ALL_IMPULSES: ImpulseId[] = ["PIG", "SNAKE", "ROOSTER"];
const ALL_AVATARS: RealmPieceKind[] = [...REALM_PIECE_ORDER];

/** Puntos de partida aprobados o de control. Copiar y ajustar para cada experimento. */
export const BELTS: Record<BeltId, BeltProfile> = {
  bruno: {
    belt: "bruno",
    venoms: ["pig"],
    capturers: ["hungry_ghost"],
    maraRolls: 2,
    nidanas: false,
    impulses: [],
    destination: "PRETA",
    victory: "presence",
  },
  margot: {
    belt: "margot",
    venoms: ["pig", "snake"],
    capturers: ["hungry_ghost", "hell"],
    maraRolls: 3,
    nidanas: false,
    impulses: [],
    destination: "NARAKA",
    victory: "presence",
  },
  // Por estudiar: atacantes y Mara. Control = los valores del juego de hoy.
  oriol: {
    belt: "oriol",
    venoms: ALL_VENOMS,
    capturers: ["hungry_ghost", "hell", "animals"],
    maraRolls: 6,
    nidanas: true,
    impulses: ALL_IMPULSES,
    destination: "HUMAN",
    victory: "lotus",
  },
  marino: {
    belt: "marino",
    venoms: ALL_VENOMS,
    capturers: ["hungry_ghost", "hell", "animals", "humans"],
    maraRolls: 6,
    nidanas: true,
    impulses: ALL_IMPULSES,
    destination: "HUMAN",
    victory: "lotus",
  },
  rufus: {
    belt: "rufus",
    venoms: ALL_VENOMS,
    capturers: ["hungry_ghost", "hell", "animals", "humans", "asura"],
    maraRolls: 6,
    nidanas: true,
    impulses: ALL_IMPULSES,
    destination: "HUMAN",
    victory: "lotus",
  },
  whitman: {
    belt: "whitman",
    venoms: ALL_VENOMS,
    capturers: ALL_AVATARS,
    maraRolls: 6,
    nidanas: true,
    impulses: ALL_IMPULSES,
    destination: "HUMAN",
    victory: "lotus",
  },
};

export function beltOf(state: Pick<GameState, "belts">, p: PlayerId): BeltProfile | undefined {
  return state.belts?.[p];
}

/** Venenos que existen para `p`. Sin perfil: los de la era actual (hoy, los tres). */
export function venomsOf(state: Pick<GameState, "belts">, p: PlayerId): BasePieceKind[] {
  return beltOf(state, p)?.venoms ?? getUnlockedBasePieces(ALL_VENOMS);
}

/** Todos los Venenos que pueden estar en el tablero en esta partida (de cualquiera de los dos). */
export function venomsInPlay(state: Pick<GameState, "belts">): BasePieceKind[] {
  if (!state.belts) return getUnlockedBasePieces(ALL_VENOMS);
  const set = new Set<BasePieceKind>([...venomsOf(state, "P1"), ...venomsOf(state, "P2")]);
  return ALL_VENOMS.filter((v) => set.has(v));
}

export function canCapture(state: Pick<GameState, "belts">, p: PlayerId, avatar: RealmPieceKind): boolean {
  const b = beltOf(state, p);
  return !b || b.capturers.includes(avatar);
}

export function canForgive(state: Pick<GameState, "belts">, p: PlayerId, avatar: RealmPieceKind): boolean {
  const b = beltOf(state, p);
  if (!b) return true;
  if (!b.nidanas) return false;
  return (b.forgivers ?? b.capturers).includes(avatar);
}

export function impulseActive(state: Pick<GameState, "belts">, p: PlayerId, impulse: ImpulseId): boolean {
  const b = beltOf(state, p);
  return !b || b.impulses.includes(impulse);
}

export function usesNidanas(state: Pick<GameState, "belts">, p: PlayerId): boolean {
  return beltOf(state, p)?.nidanas ?? true;
}

/** Lances en Mara para las fichas de `p`. Sin perfil: 6, el canon de hoy. */
export function maraRollsOf(state: Pick<GameState, "belts">, p: PlayerId): number {
  return beltOf(state, p)?.maraRolls ?? 6;
}

export function destinationOf(state: Pick<GameState, "belts">, p: PlayerId): MuralZoneId {
  return beltOf(state, p)?.destination ?? "HUMAN";
}

export function isDestination(state: Pick<GameState, "belts">, p: PlayerId, pos: number): boolean {
  return muralZoneFromPos(pos) === destinationOf(state, p);
}

/** Zonas donde una ficha de `p` no puede renacer al volver de Mara. */
export function rebirthForbidden(state: Pick<GameState, "belts">, p: PlayerId, pos: number): boolean {
  const zone = muralZoneFromPos(pos);
  if (zone === "HUMAN") return true;
  const b = beltOf(state, p);
  return !!b?.rebirthAvoidsDestination && zone === b.destination;
}

/**
 * 20 dic 2026 — El Rayo de Bruno: ¿puede `p` mover ahora al Cochino solo?
 * Cinta con `lightning`, 5+ Avatares en el destino y el Cochino en el tablero.
 * El Cochino del Rayo nunca captura (mueve el motor, no ataca).
 */
export function lightningAvailable(state: GameState, p: PlayerId): boolean {
  const b = beltOf(state, p);
  if (!b?.lightning || !b.venoms.includes("pig")) return false;
  const pig = state.pieces[p]?.pig;
  if (!pig || pig.inLimbo) return false;
  return presenceProgress(state, p) >= (b.lightningFrom ?? 5);
}

/** 27 dic 2026 — jugadas hacia atrás que admite el Veneno `venom` de `p` (vacío = ninguna). */
export function backwardChoices(state: Pick<GameState, "belts">, p: PlayerId, venom: BasePieceKind | undefined): ("A" | "B" | "AB" | "MIN")[] {
  return (venom && beltOf(state, p)?.venomBackward?.[venom]) || [];
}

/** 27 dic 2026 — ¿está `pos` protegida para `owner` por el escudo del Rayo? */
export function caveShielded(state: GameState, owner: PlayerId, pos: number): boolean {
  return !!state.beltShield?.[owner] && isDestination(state, owner, pos);
}

/** Cintas que ganan por presencia: cuántos de los seis Avatares están ahora en su destino. */
export function presenceProgress(state: GameState, p: PlayerId): number {
  return REALM_PIECE_ORDER.filter((k) => {
    const a = state.realmPieces[p]?.[k];
    return !!a && a.unlocked && !a.inLimbo && isDestination(state, p, a.pos);
  }).length;
}

const dirStep = (p: PlayerId) => (p === "P1" ? 1 : -1);
const norm = (pos: number, size: number) => ((pos % size) + size) % size;

/**
 * Casilla de salida: 12 casillas antes de la primera casilla del destino,
 * en la dirección del jugador. Así los dos jugadores empiezan a la misma
 * distancia de su destino, sea el mismo o no (P1 gira en un sentido y P2
 * en el contrario). Decisión de laboratorio, no del autor: ver informe.
 */
export function beltStartPos(profile: BeltProfile, p: PlayerId, trackSize = 24): number {
  const d = dirStep(p);
  for (let pos = 0; pos < trackSize; pos++) {
    const inDest = muralZoneFromPos(pos) === profile.destination;
    const prevInDest = muralZoneFromPos(norm(pos - d, trackSize)) === profile.destination;
    if (inDest && !prevInDest) return norm(pos - 12 * d, trackSize);
  }
  return p === "P1" ? 0 : 12;
}

/**
 * Prepara una partida de cintas sobre un estado ya pasado el Genesis: los
 * seis Avatares de cada jugador, juntos en su casilla de salida ("la
 * cueva") con sus Venenos; los Venenos que su cinta no tiene, fuera del
 * tablero para toda la partida; los dos jugadores en la etapa de Whitman
 * (así el motor no espera nacimientos, permite la victoria y ve Humanos
 * destapado). No toca dados, turno ni nada más.
 */
export function startBeltGame(
  state: GameState,
  profiles: Record<PlayerId, BeltProfile>
): GameState {
  const pieces = { P1: { ...state.pieces.P1 }, P2: { ...state.pieces.P2 } };
  const realmPieces = { P1: { ...state.realmPieces.P1 }, P2: { ...state.realmPieces.P2 } };
  for (const p of ["P1", "P2"] as PlayerId[]) {
    const prof = profiles[p];
    const start = beltStartPos(prof, p, state.trackSize);
    for (const v of ALL_VENOMS) {
      pieces[p][v] = prof.venoms.includes(v)
        ? { ...pieces[p][v], pos: start, inLimbo: false, maraLevel: null }
        : { ...pieces[p][v], pos: -1, inLimbo: true, maraLevel: null };
    }
    for (const k of REALM_PIECE_ORDER) {
      const prev = realmPieces[p][k];
      const piece: RealmPieceState = {
        ...(prev ?? {}),
        id: `${p}-${k}`,
        kind: k,
        pos: start,
        inLimbo: false,
        maraLevel: null,
        unlocked: true,
        everCaptured: false,
      } as RealmPieceState;
      realmPieces[p][k] = piece;
    }
  }
  const stepTo6 = (rp: GameState["realmProgress"][PlayerId]) => ({
    ...rp,
    currentRealmStep: 6,
    stageStartedAtRoll: state.globalRollCount,
    capturesInStage: 0,
    movesInStage: 0,
  });
  return {
    ...state,
    belts: { P1: profiles.P1, P2: profiles.P2 },
    pieces,
    realmPieces,
    brunoRevealed: true,
    realmProgress: { P1: stepTo6(state.realmProgress.P1), P2: stepTo6(state.realmProgress.P2) },
    cosmicClock: {
      ...state.cosmicClock,
      era: "whitman",
      progress: 0,
      transitionSequence: Math.max(1, state.cosmicClock.transitionSequence),
    },
    consolidatedAvatars: { P1: {}, P2: {} },
    justReturnedFromMara: { P1: {}, P2: {} },
    avatarNidana: { P1: {}, P2: {} },
  };
}

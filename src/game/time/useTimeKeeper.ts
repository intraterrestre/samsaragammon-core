// src/game/time/useTimeKeeper.ts
//
// 11 dic 2026 — une el TimeKeeper (puro) con la partida en React. GameShell
// le dice qué está abierto (contextos voluntarios) y qué está imponiendo el
// juego; este hook le pasa al TimeKeeper cada cambio de la partida.
//
// · Un TimeKeeper por partida (gameId). Se guarda en sessionStorage al
//   cerrarse cada decisión, para las partidas a distancia. Contra Buddha va
//   dentro del camino guardado (30 dic 2026, `restored`).
// · 29 dic 2026 — mide con el reloj de presencia (activeClock.ts): la app
//   oculta, el teléfono bloqueado o el equipo dormido no cuentan.
// · Solo late cada segundo si hay presupuestos que vigilar (para poder
//   avisar al agotarse). Sin presupuestos no hay ningún temporizador: el
//   reparto se hace en cada cambio.
import { useEffect, useMemo, useRef } from "react";
import type { GameState, PlayerId } from "../types";
import { countNirvanaFormationProgress } from "../victory/nirvana";
import { IMPOSED_SOURCES, TIME_CONTEXTS, resolveTimeConfig, type ImposedSource, type TimeContextId } from "./timeConfig";
import { TimeKeeper, type TimeEvent, type TimeKeeperSnapshot } from "./timeKeeper";
import { buildTimeTrace, type TimeTrace } from "./timeTrace";
import { activeNow } from "./activeClock";

const STORE_PREFIX = "samsara_time_v1_";

function loadSnapshot(gameId: string): TimeKeeperSnapshot | null {
  try {
    const raw = sessionStorage.getItem(STORE_PREFIX + gameId);
    return raw ? (JSON.parse(raw) as TimeKeeperSnapshot) : null;
  } catch {
    return null;
  }
}

function saveSnapshot(gameId: string, snap: TimeKeeperSnapshot) {
  try {
    // Solo la partida en curso: se borran las huellas de partidas anteriores.
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(STORE_PREFIX) && k !== STORE_PREFIX + gameId) sessionStorage.removeItem(k);
    }
    sessionStorage.setItem(STORE_PREFIX + gameId, JSON.stringify(snap));
  } catch {
    // Sin almacenamiento (modo privado): la huella vive solo en memoria.
  }
}

export type TimeKeeperInputs = {
  state: GameState;
  /** Jugadores humanos de este dispositivo. */
  players: PlayerId[];
  online: boolean;
  /** Genesis terminado y sin ganador. */
  running: boolean;
  imposed: Record<ImposedSource, boolean>;
  /** Contexto voluntario abierto → jugador que lo usa (null = cerrado). */
  contexts: Partial<Record<TimeContextId, PlayerId | null>>;
  onEvent?: (e: TimeEvent) => void;
  /** Huella temporal de una partida recuperada (persistence/paths.ts). */
  restored?: TimeKeeperSnapshot | null;
};

export function useTimeKeeper({ state, players, online, running, imposed, contexts, onEvent, restored }: TimeKeeperInputs) {
  const config = useMemo(
    () => resolveTimeConfig(state, { online }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.timeConfig, online]
  );
  const playersKey = players.join(",");

  // Un registrador por partida. config y jugadores iniciales; los cambios
  // posteriores llegan por setConfig/setPlayers (efectos de abajo).
  const keeper = useMemo(
    () => new TimeKeeper(config, players, activeNow, restored ?? loadSnapshot(state.gameId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.gameId]
  );

  useEffect(() => keeper.setConfig(config), [keeper, config]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => keeper.setPlayers(players), [keeper, playersKey]);

  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);
  useEffect(() => keeper.on((e) => onEventRef.current?.(e)), [keeper]);

  // Foto de la partida en cada momento que importa.
  const p1Behind = countNirvanaFormationProgress(state, "P1") < countNirvanaFormationProgress(state, "P2");
  const p2Behind = countNirvanaFormationProgress(state, "P2") < countNirvanaFormationProgress(state, "P1");
  useEffect(() => {
    keeper.frame({
      running,
      activePlayer: running ? state.turn : null,
      phase: state.phase,
      turnIndex: state.turnIndex,
      rollCount: state.globalRollCount,
      lostPieces: { P1: state.maraVisits?.P1 ?? 0, P2: state.maraVisits?.P2 ?? 0 },
      behind: { P1: p1Behind, P2: p2Behind },
    });
    saveSnapshot(state.gameId, keeper.snapshot());
  }, [
    keeper,
    running,
    state.turn,
    state.phase,
    state.turnIndex,
    state.globalRollCount,
    state.maraVisits?.P1,
    state.maraVisits?.P2,
    p1Behind,
    p2Behind,
    state.gameId,
  ]);

  const imposedKey = IMPOSED_SOURCES.map((s) => (imposed[s] ? 1 : 0)).join("");
  useEffect(() => {
    for (const s of IMPOSED_SOURCES) keeper.setImposed(s, !!imposed[s]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keeper, imposedKey]);

  const contextsKey = TIME_CONTEXTS.map((c) => contexts[c] ?? "-").join(",");
  useEffect(() => {
    for (const c of TIME_CONTEXTS) keeper.setContext(c, contexts[c] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keeper, contextsKey]);

  // Latido solo con presupuestos que vigilar.
  const hasBudgets =
    config.turnBudgetMs !== null || TIME_CONTEXTS.some((c) => config.contexts[c].budgetMs !== null);
  useEffect(() => {
    if (!hasBudgets || !running) return;
    const id = window.setInterval(() => keeper.tick(), 1000);
    return () => window.clearInterval(id);
  }, [keeper, hasBudgets, running]);

  return {
    keeper,
    config,
    /** Huella temporal de un jugador medido en este dispositivo, o null. */
    traceOf: (p: PlayerId): TimeTrace | null => {
      if (!players.includes(p)) return null;
      const data = keeper.playerData(p);
      return data ? buildTimeTrace(data) : null;
    },
  };
}

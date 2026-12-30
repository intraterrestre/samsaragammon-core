// src/game/time/timeKeeper.ts
//
// 11 dic 2026 — el registrador central del tiempo (ver timeConfig.ts).
// Clase pura, sin React ni GameState: recibe "fotos" de la partida (frame),
// qué contextos voluntarios están abiertos y qué tiempo impone el juego, y
// reparte cada milisegundo en UNA sola cuenta por jugador. Así cada
// contexto alimenta el Vestigium por separado y el tiempo impuesto nunca se
// mezcla con el del jugador.
//
// Reparto, en este orden, para cada jugador medido:
//   1. partida no en marcha          → nada
//   2. el juego impone tiempo y el jugador está en juego (su turno o un
//      contexto abierto)             → impuesto (por origen)
//   3. tiene un contexto abierto     → ese contexto (el más específico)
//   4. es su turno, tirar o mover    → "board"
//   5. si no                         → nada (está esperando al rival)
//
// Solo se miden los jugadores humanos de ESTE dispositivo: a distancia,
// cada pantalla mide a su jugador; en JUEGA CON BUDDHA, solo al humano.
// No penaliza ni cierra nada: al pasar un presupuesto registra el hecho y,
// si la configuración dice "notify", avisa a quien escuche.
import type { PlayerId } from "../types";
import {
  IMPOSED_SOURCES,
  TIME_CONTEXTS,
  type ImposedSource,
  type TimeConfig,
  type TimeContextId,
} from "./timeConfig";

export type TimeFrame = {
  /** Partida en marcha (Genesis terminado, sin ganador). */
  running: boolean;
  activePlayer: PlayerId | null;
  /** "idle" = toca tirar, "rolled" = toca mover; cualquier otro valor = ninguna decisión abierta. */
  phase: string;
  turnIndex: number;
  rollCount: number;
  /** Fichas perdidas (visitas a Mara) por jugador, para detectar "después de perder". */
  lostPieces: Partial<Record<PlayerId, number>>;
  /** Si el jugador va por detrás en lotos. */
  behind: Partial<Record<PlayerId, boolean>>;
};

export type DecisionRecord = {
  kind: "roll" | "move";
  turnIndex: number;
  /** Tiempo voluntario que cuenta para el turno (tablero + contextos que cuentan). */
  voluntaryMs: number;
  /** Desglose voluntario por contexto. */
  contextMs: Partial<Record<TimeContextId, number>>;
  imposedMs: number;
  afterLoss: boolean;
  behind: boolean;
  overBudget: boolean;
  nearLimit: boolean;
};

export type TimeEvent =
  | { type: "turnBudgetExceeded"; player: PlayerId; decision: "roll" | "move" }
  | { type: "contextBudgetExceeded"; player: PlayerId; context: TimeContextId };

export type PlayerTimeData = {
  voluntaryMs: Record<TimeContextId, number>;
  imposedMs: Record<ImposedSource, number>;
  /** Visitas a cada contexto (abrirlo cuenta como una). */
  visits: Record<TimeContextId, number>;
  decisions: DecisionRecord[];
  events: TimeEvent[];
};

export type TimeKeeperSnapshot = {
  version: 1;
  players: Partial<Record<PlayerId, PlayerTimeData>>;
  /**
   * 30 dic 2026 (Codex, F2-06) — la decisión que seguía abierta, con lo que ya
   * llevaba consumido. Son duraciones; `key` dice de qué momento de la partida es.
   */
  open?: OpenDecision | null;
  /** Para reconocer «después de perder una ficha» al continuar. */
  lastLost?: Partial<Record<PlayerId, number>>;
  lossTurn?: Partial<Record<PlayerId, number>>;
};

/** Del más específico al más general: si hay dos abiertos, cuenta el primero. */
const CONTEXT_PRIORITY: TimeContextId[] = ["mirror", "bigHeadSchool", "decision777", "decision666", "fandango"];

const zeroContexts = (): Record<TimeContextId, number> =>
  Object.fromEntries(TIME_CONTEXTS.map((c) => [c, 0])) as Record<TimeContextId, number>;
const zeroImposed = (): Record<ImposedSource, number> =>
  Object.fromEntries(IMPOSED_SOURCES.map((s) => [s, 0])) as Record<ImposedSource, number>;
const emptyPlayer = (): PlayerTimeData => ({
  voluntaryMs: zeroContexts(),
  imposedMs: zeroImposed(),
  visits: zeroContexts(),
  decisions: [],
  events: [],
});

export type OpenDecision = DecisionRecord & { key: string; player: PlayerId };
type Listener = (e: TimeEvent) => void;

export class TimeKeeper {
  private config: TimeConfig;
  private players: PlayerId[];
  private now: () => number;
  private lastAt: number;
  private data: Partial<Record<PlayerId, PlayerTimeData>> = {};
  private frameNow: TimeFrame | null = null;
  private imposed = new Set<ImposedSource>();
  private contexts = new Map<TimeContextId, PlayerId>();
  /** Tiempo de la visita actual a cada contexto, por jugador. */
  private visitMs = new Map<string, number>();
  private visitFlagged = new Set<string>();
  private decision: OpenDecision | null = null;
  private lastLost: Partial<Record<PlayerId, number>> = {};
  private lossTurn: Partial<Record<PlayerId, number>> = {};
  private listeners = new Set<Listener>();

  constructor(config: TimeConfig, players: PlayerId[], now: () => number = Date.now, restore?: TimeKeeperSnapshot | null) {
    this.config = config;
    this.players = [...players];
    this.now = now;
    this.lastAt = now();
    if (restore?.version === 1) this.data = structuredClone(restore.players);
    if (restore?.version === 1) {
      this.decision = restore.open ? structuredClone(restore.open) : null;
      this.lastLost = { ...restore.lastLost };
      this.lossTurn = { ...restore.lossTurn };
    }
    for (const p of this.players) this.data[p] ??= emptyPlayer();
  }

  // ---------------------------------------------------------------- entradas

  setConfig(config: TimeConfig) {
    this.flush();
    this.config = config;
  }

  setPlayers(players: PlayerId[]) {
    this.flush();
    this.players = [...players];
    for (const p of this.players) this.data[p] ??= emptyPlayer();
  }

  /** Nueva foto de la partida. Cierra la decisión anterior si cambió el momento. */
  frame(f: TimeFrame) {
    this.flush();
    this.frameNow = f;
    const deciding = f.running && f.activePlayer && (f.phase === "idle" || f.phase === "rolled");
    const key = deciding ? `${f.activePlayer}|${f.turnIndex}|${f.phase}|${f.rollCount}` : null;
    if (this.decision && this.decision.key !== key) this.closeDecision();
    if (key && !this.decision && f.activePlayer && this.players.includes(f.activePlayer)) {
      const p = f.activePlayer;
      const lost = f.lostPieces[p] ?? 0;
      // "Después de perder una ficha": la primera decisión tras perderla y
      // todas las de ese mismo turno (tirar y mover).
      if (this.lastLost[p] !== undefined && lost > (this.lastLost[p] ?? 0)) this.lossTurn[p] = f.turnIndex;
      this.lastLost[p] = lost;
      const afterLoss = this.lossTurn[p] === f.turnIndex;
      this.decision = {
        key,
        player: p,
        kind: f.phase === "rolled" ? "move" : "roll",
        turnIndex: f.turnIndex,
        voluntaryMs: 0,
        contextMs: {},
        imposedMs: 0,
        afterLoss,
        behind: !!f.behind[p],
        overBudget: false,
        nearLimit: false,
      };
    }
  }

  /** El juego empieza o deja de imponer tiempo desde un origen. */
  setImposed(source: ImposedSource, on: boolean) {
    if (on === this.imposed.has(source)) return;
    this.flush();
    if (on) this.imposed.add(source);
    else this.imposed.delete(source);
  }

  /** Abre (player) o cierra (null) un contexto voluntario. */
  setContext(ctx: TimeContextId, player: PlayerId | null) {
    if (ctx === "board") return; // el tablero se deduce del turno
    const current = this.contexts.get(ctx) ?? null;
    if (current === player) return;
    this.flush();
    if (current) {
      this.contexts.delete(ctx);
      this.visitMs.delete(`${current}|${ctx}`);
      this.visitFlagged.delete(`${current}|${ctx}`);
    }
    if (player) {
      this.contexts.set(ctx, player);
      this.visitMs.set(`${player}|${ctx}`, 0);
      const d = this.data[player];
      if (d) d.visits[ctx] += 1;
    }
  }

  /** Llamar cada segundo solo si hay presupuestos que vigilar. */
  tick() {
    this.flush();
  }

  on(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // ---------------------------------------------------------------- lecturas

  /** Lo que lleva el jugador ahora mismo (para un indicador en pantalla). */
  current(player: PlayerId): { decisionMs: number; context: TimeContextId | null; contextMs: number } | null {
    this.flush();
    const d = this.decision && this.decision.player === player ? this.decision : null;
    const ctx = this.openContextOf(player);
    return {
      decisionMs: d?.voluntaryMs ?? 0,
      context: ctx,
      contextMs: ctx ? this.visitMs.get(`${player}|${ctx}`) ?? 0 : 0,
    };
  }

  /** Datos acumulados de un jugador (incluye la decisión abierta). */
  playerData(player: PlayerId): PlayerTimeData | null {
    this.flush();
    const d = this.data[player];
    if (!d) return null;
    const copy = structuredClone(d);
    if (this.decision && this.decision.player === player) {
      const { key: _k, player: _p, ...rec } = this.decision;
      void _k;
      void _p;
      copy.decisions.push({ ...rec, contextMs: { ...rec.contextMs } });
    }
    return copy;
  }

  snapshot(): TimeKeeperSnapshot {
    this.flush();
    return {
      version: 1,
      players: structuredClone(this.data),
      open: this.decision ? structuredClone(this.decision) : null,
      lastLost: { ...this.lastLost },
      lossTurn: { ...this.lossTurn },
    };
  }

  // ---------------------------------------------------------------- interno

  private openContextOf(player: PlayerId): TimeContextId | null {
    for (const c of CONTEXT_PRIORITY) if (this.contexts.get(c) === player) return c;
    return null;
  }

  private attribution(player: PlayerId): { imposed: ImposedSource } | { context: TimeContextId } | null {
    const f = this.frameNow;
    if (!f || !f.running) return null;
    const ctx = this.openContextOf(player);
    const inPlay = f.activePlayer === player || ctx !== null;
    if (!inPlay) return null;
    for (const s of IMPOSED_SOURCES) if (this.imposed.has(s)) return { imposed: s };
    if (ctx) return { context: ctx };
    if (f.activePlayer === player && (f.phase === "idle" || f.phase === "rolled")) return { context: "board" };
    return null;
  }

  private flush() {
    const t = this.now();
    const dt = Math.max(0, t - this.lastAt);
    this.lastAt = t;
    if (dt === 0) return;
    for (const p of this.players) {
      const a = this.attribution(p);
      const d = this.data[p];
      if (!a || !d) continue;
      const dec = this.decision && this.decision.player === p ? this.decision : null;
      if ("imposed" in a) {
        d.imposedMs[a.imposed] += dt;
        if (dec) dec.imposedMs += dt;
        continue;
      }
      const ctx = a.context;
      d.voluntaryMs[ctx] += dt;
      if (ctx !== "board") {
        const k = `${p}|${ctx}`;
        const v = (this.visitMs.get(k) ?? 0) + dt;
        this.visitMs.set(k, v);
        const budget = this.config.contexts[ctx];
        if (budget.budgetMs !== null && v > budget.budgetMs && !this.visitFlagged.has(k)) {
          this.visitFlagged.add(k);
          this.emit(d, { type: "contextBudgetExceeded", player: p, context: ctx }, budget.onExpire);
        }
      }
      if (dec) {
        dec.contextMs[ctx] = (dec.contextMs[ctx] ?? 0) + dt;
        if (this.config.contexts[ctx].countsTowardTurn) dec.voluntaryMs += dt;
        const limit = this.config.turnBudgetMs;
        if (limit !== null) {
          if (dec.voluntaryMs >= limit * (1 - this.config.nearLimitFraction)) dec.nearLimit = true;
          if (dec.voluntaryMs > limit && !dec.overBudget) {
            dec.overBudget = true;
            this.emit(d, { type: "turnBudgetExceeded", player: p, decision: dec.kind }, this.config.onTurnExpire);
          }
        }
      }
    }
  }

  private emit(d: PlayerTimeData, e: TimeEvent, action: "none" | "notify") {
    d.events.push(e);
    if (action === "notify") for (const l of this.listeners) l(e);
  }

  private closeDecision() {
    const dec = this.decision;
    this.decision = null;
    if (!dec) return;
    const d = this.data[dec.player];
    if (!d) return;
    const { key: _k, player: _p, ...rec } = dec;
    void _k;
    void _p;
    d.decisions.push(rec);
  }
}

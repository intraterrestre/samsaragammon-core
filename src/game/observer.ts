// src/game/observer.ts — 30 dic 2026, Fase 2.1.
//
// Lo que Vestigium anota durante una partida de cintas. Estaba dentro de
// GameShell; aquí no depende de React, así que se puede comprobar que una
// partida interrumpida deja LA MISMA huella que una continua.
//
// `observe` se llama tras cada cambio de la partida. Se puede llamar varias
// veces sobre el mismo estado: lo ya anotado no se repite. Solo mira: no toca
// reglas ni el estado.
import type { GameState, PlayerId, RealmPieceKind, RealmPieceState } from "./types";
import { REALM_PIECE_ORDER } from "./types";
import { classifyChosen, classifyMove, snapshotOptions, type DiaryEntry } from "./decisionDiary";
import { emptyInsight, pickDecisive, type GameInsight } from "./insight";
import { isDestination, presenceProgress, ruleVariantOf } from "./belts/belts";
import { applyLegalMove, evaluate, exposedAvatars } from "./bot/buddhaBot";
import { getAllLegalMoves } from "./rules/legalMoves";
import { moveHints } from "./moveHints";
import { REALM_AVATAR_NAME } from "./realmAvatarNames";
import { countNirvanaFormationProgress } from "./victory/nirvana";
import { canonicalRealmFromPos } from "../UI/realm";
import { moveKeyOf } from "./persistence/side";

/** La decisión que está abierta, a la espera de la jugada. */
type Pending = Omit<DiaryEntry, "chose" | "intoDest" | "ms"> & {
  /** Instante (reloj de presencia) en que se vieron los dados. Nunca se guarda. */
  t0: number;
  turnIndex: number;
  // 28 dic 2026 — para «por qué no se juntó»: valor (según Buddha) y aviso de cada jugada.
  pairBest?: number;
  pairSafe?: boolean;
  moveInfo?: Record<string, { v: number; danger: boolean }>;
};

export type Observer = {
  gameId: string;
  data: GameInsight;
  seenTurn: number;
  lastMove: string;
  presence: { P1: number; P2: number };
  mara: boolean[];
  pending: Pending | null;
};
/** Para guardar: sin el instante t0, solo cuánto llevaba. */
export type PackedObserver = Omit<Observer, "gameId" | "pending"> & {
  pending: (Omit<Pending, "t0"> & { elapsedMs: number }) | null;
};

export function newObserver(state: GameState, me: PlayerId): Observer {
  const data = emptyInsight(state.belts?.[me]?.belt ?? "?");
  data.rivalBelt = state.belts?.[me === "P1" ? "P2" : "P1"]?.belt;
  // 25 dic 2026 — no mezclar en el espejo partidas con reglas distintas.
  data.variant = ruleVariantOf(state.belts?.[me]);
  return { gameId: state.gameId, data, seenTurn: -1, lastMove: moveKeyOf(state.lastMove), presence: { P1: 0, P2: 0 }, mara: [], pending: null };
}

export function packObserver(o: Observer, now0: number): PackedObserver {
  const { gameId: _g, pending, ...rest } = o;
  void _g;
  if (!pending) return structuredClone({ ...rest, pending: null });
  const { t0, ...p } = pending;
  return structuredClone({ ...rest, pending: { ...p, elapsedMs: Math.max(0, now0 - t0) } });
}

export function reviveObserver(gameId: string, saved: PackedObserver, now0: number): Observer {
  const { pending, ...rest } = structuredClone(saved);
  if (!pending) return { gameId, ...rest, pending: null };
  const { elapsedMs, ...p } = pending;
  return { gameId, ...rest, pending: { ...p, t0: now0 - elapsedMs } };
}

export function observe(mem: Observer, state: GameState, me: PlayerId, { asking, now: now0 }: { asking: boolean; now: number }): void {
  if (!state.belts) return;
  const ins = mem.data;
  const rival: PlayerId = me === "P1" ? "P2" : "P1";
  const diary = (ins.diary ??= []);
  const pending = mem.pending;
  // Un turno propio que terminó sin jugada (pase): se cierra la entrada.
  if (pending && (state.turnIndex !== pending.turnIndex || state.turn !== me) && (!state.lastMove || moveKeyOf(state.lastMove) === mem.lastMove || state.lastMove.player !== me)) {
    // El turno se cerró sin mover: o no podía, o perdonó (30 dic 2026).
    const mercy = state.lastDharma777;
    const forgave = !!mercy && mercy.player === me && mercy.turnIndex === pending.turnIndex;
    // Solo los campos del diario: `...pending` arrastraba el instante t0 (C01).
    diary.push({
      r: pending.r, dice: pending.dice, opts: pending.opts, forced: pending.forced,
      me: pending.me, rival: pending.rival, mara: pending.mara, asked: pending.asked,
      vOpts: pending.vOpts, exp: pending.exp,
      chose: forgave ? "forgive" : "pass", intoDest: false, ms: now0 - pending.t0,
      ...(forgave
        ? {
            av: mercy.by,
            to: mercy.pos === undefined ? undefined : canonicalRealmFromPos(mercy.pos),
            spared: mercy.spared,
            lotus: mercy.avatar,
          }
        : {}),
    });
    mem.pending = null;
  }
  // Ocasiones de comer y lo que podía hacer: una vez por turno propio con los dados tirados.
  if (state.phase === "rolled" && state.turn === me && mem.seenTurn !== state.turnIndex) {
    mem.seenTurn = state.turnIndex;
    const legal = getAllLegalMoves(state, me);
    if (legal.some((m) => m.option.meaning === "IMPACT")) ins.opportunities++;
    const { opts, forced } = snapshotOptions(state, me, legal);
    mem.pending = {
      r: state.globalRollCount,
      dice: (state.rollOptions ?? [0, 0]) as [number, number],
      opts,
      forced,
      me: presenceProgress(state, me),
      rival: presenceProgress(state, me === "P1" ? "P2" : "P1"),
      mara: Object.values(state.realmPieces[me] ?? {}).filter((q) => (q as RealmPieceState | undefined)?.inLimbo).length,
      asked: false,
      // 25 dic 2026 — para la carta «tus Venenos»: ¿había elección de Veneno?
      // ¿tenía Avatares expuestos?
      vOpts: new Set(legal.filter((x) => x.avatar && x.venom).map((x) => x.venom)).size,
      exp: exposedAvatars(state, me) > 0,
      t0: now0, // reloj de presencia: el teléfono bloqueado no es pensar
      turnIndex: state.turnIndex,
    };
    // 28 dic 2026 — si hay pareja posible, Buddha valora cada jugada y el
    // juego anota si su destino lleva ⚠️ (las mismas señales que ve el jugador).
    if (opts.pair > 0) {
      try {
        const hints = moveHints(state, me, legal.map((x) => x.option));
        const info: Record<string, { v: number; danger: boolean }> = {};
        let pairBest = -Infinity;
        let pairSafe = false;
        for (const x of legal) {
          const v = evaluate(applyLegalMove(state, me, x), me, "tactico");
          const danger = hints.get(x.option) === "danger";
          const key = `${x.avatar ?? "pig"}|${x.venom ?? ""}|${x.option.toPos}`;
          if (!info[key] || info[key].v < v) info[key] = { v, danger };
          if (classifyMove(state, me, x) === "pair") {
            pairBest = Math.max(pairBest, v);
            if (!danger) pairSafe = true;
          }
        }
        mem.pending.pairBest = pairBest;
        mem.pending.pairSafe = pairSafe;
        mem.pending.moveInfo = info;
      } catch {
        /* sin valoración: la carta no clasifica esta decisión */
      }
    }
  }
  if (mem.pending && asking) mem.pending.asked = true;
  // Fichas propias que caen en Mara.
  const myAvatars = Object.values(state.realmPieces[me] ?? {}) as (RealmPieceState | undefined)[];
  const nowInMara = myAvatars.map((p) => !!p?.inLimbo);
  nowInMara.forEach((v, i) => {
    if (v && mem.mara[i] === false) ins.timesCaptured++;
  });
  mem.mara = nowInMara;
  // Jugadas.
  const m = state.lastMove;
  const prev = mem.presence;
  const now = { P1: presenceProgress(state, "P1"), P2: presenceProgress(state, "P2") };
  if (m && moveKeyOf(m) !== mem.lastMove) {
    mem.lastMove = moveKeyOf(m);
    const avatarName = (k?: string | null) => (k && REALM_AVATAR_NAME[k as RealmPieceKind]) || "";
    if (m.player === me) {
      ins.moves++;
      const pend = mem.pending;
      if (pend) {
        diary.push({
          r: pend.r, dice: pend.dice, opts: pend.opts, forced: pend.forced,
          me: pend.me, rival: pend.rival, mara: pend.mara, asked: pend.asked,
          chose: classifyChosen(state, me),
          av: m.pieceKind,
          to: canonicalRealmFromPos(m.toPos),
          mate: m.pieceKind === "pig" ? undefined : REALM_PIECE_ORDER.find((k) => k !== m.pieceKind && (() => {
            const q = state.realmPieces[me]?.[k];
            return !!q && q.unlocked && !q.inLimbo && q.pos === m.toPos;
          })()),
          ate: m.didCapture ? (m.capturedPieceKind ?? undefined) : undefined,
          ven: m.venomUsed ?? undefined,
          vOpts: pend.vOpts,
          exp: pend.exp,
          why: (() => {
            if (!pend.moveInfo || pend.pairBest === undefined || classifyChosen(state, me) === "pair") return undefined;
            const mi = pend.moveInfo[`${m.pieceKind}|${m.venomUsed ?? ""}|${m.toPos}`];
            if (!mi) return undefined;
            if (mi.v >= pend.pairBest - 2) return "better" as const;
            if (mi.danger && pend.pairSafe) return "risk" as const;
            return "other" as const;
          })(),
          intoDest: m.pieceKind !== "pig" && isDestination(state, me, m.toPos) && !isDestination(state, me, m.fromPos),
          ms: now0 - pend.t0,
        });
        mem.pending = null;
      }
      if (m.venomUsed) ins.venoms[m.venomUsed] = (ins.venoms[m.venomUsed] ?? 0) + 1;
      if (m.pieceKind === "pig" && state.belts[me]?.lightning) ins.rayos++;
      if (m.didCapture) {
        ins.capturesMade++;
        if (prev[rival] >= 5 && now[rival] < 5)
          ins.decisive = pickDecisive(ins.decisive, { kind: "brokeFive", roll: state.globalRollCount, avatar: avatarName(m.capturedPieceKind) });
        else if (ins.capturesMade === 1)
          ins.decisive = pickDecisive(ins.decisive, { kind: "firstCapture", roll: state.globalRollCount, avatar: avatarName(m.capturedPieceKind) });
      }
      // ¿Quedó algún Avatar propio solo en su casilla?
      const onBoard = myAvatars.filter((p) => p && !p.inLimbo);
      const count = new Map<number, number>();
      onBoard.forEach((p) => count.set(p!.pos, (count.get(p!.pos) ?? 0) + 1));
      if (onBoard.some((p) => (count.get(p!.pos) ?? 0) < 2)) ins.loneMoves++;
    } else if (m.didCapture && prev[me] >= 5 && now[me] < 5) {
      ins.decisive = pickDecisive(ins.decisive, { kind: "wasBroken", roll: state.globalRollCount, avatar: avatarName(m.capturedPieceKind) });
    }
  }
  mem.presence = now;
  if (state.winner === me && ins.rayos > 0)
    ins.decisive = pickDecisive(ins.decisive, { kind: "rayoWin", roll: state.globalRollCount });
  ins.presence = now[me];
}

/** La huella tal como queda en el Vestigium final. */
export function finalInsight(mem: Observer, state: GameState, viewer: PlayerId): GameInsight {
  return structuredClone({
    ...mem.data,
    // 28 dic 2026 — en las cintas con loto cuenta lo que cuenta para ganar: con loto en Humanos.
    presence:
      state.belts?.[viewer]?.victory === "lotus"
        ? countNirvanaFormationProgress(state, viewer)
        : presenceProgress(state, viewer),
  });
}

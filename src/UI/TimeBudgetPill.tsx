// src/UI/TimeBudgetPill.tsx
//
// 11 dic 2026 — indicador mínimo del sistema temporal (src/game/time). Solo
// aparece si la partida tiene presupuestos de tiempo (Samsara Matrix, o
// ?reloj=SEGUNDOS para experimentar). Muestra cuánto le queda a la decisión
// del jugador; al pasarse, cuenta hacia arriba en ámbar. No penaliza ni
// cierra nada: es para experimentar y observar cómo se juega con reloj.
import React from "react";
import type { PlayerId } from "../game/types";
import type { TimeKeeper } from "../game/time/timeKeeper";
import type { TimeConfig } from "../game/time/timeConfig";

type Props = {
  keeper: TimeKeeper;
  config: TimeConfig;
  /** Jugador de este dispositivo que está decidiendo ahora, o null. */
  player: PlayerId | null;
};

const fmt = (ms: number) => {
  const s = Math.ceil(Math.abs(ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function TimeBudgetPill({ keeper, config, player }: Props) {
  const [, setTick] = React.useState(0);
  const active = !!player;
  React.useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 500);
    return () => window.clearInterval(id);
  }, [active]);
  if (!player) return null;
  const now = keeper.current(player);
  if (!now) return null;

  // El presupuesto del contexto abierto manda; si no, el del turno.
  const ctxBudget = now.context ? config.contexts[now.context].budgetMs : null;
  const budget = ctxBudget ?? config.turnBudgetMs;
  if (budget === null) return null;
  const used = ctxBudget !== null ? now.contextMs : now.decisionMs;
  const left = budget - used;
  const over = left < 0;
  const near = !over && left <= budget * config.nearLimitFraction;

  return (
    <div
      aria-live="off"
      style={{
        position: "fixed",
        left: 12,
        bottom: 12,
        zIndex: 30,
        padding: "4px 10px",
        borderRadius: 999,
        fontFamily: "system-ui, sans-serif",
        fontSize: 14,
        fontWeight: 700,
        fontVariantNumeric: "tabular-nums",
        letterSpacing: "0.04em",
        color: over ? "#1a1206" : "#f2e8d4",
        background: over ? "#e8a838" : near ? "rgba(232,168,56,0.35)" : "rgba(0,0,0,0.45)",
        border: "1px solid rgba(242,232,212,0.25)",
        pointerEvents: "none",
      }}
    >
      ⏳ {over ? `+${fmt(left)}` : fmt(left)}
    </div>
  );
}

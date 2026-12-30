// 30 dic 2026 — lo que la bóveda ha confirmado, a mano para quien lo lee sin
// poder esperar (el Espejo, los contadores). null = todavía no se sabe: se lee
// lo que hubiera en localStorage de versiones anteriores.
import type { FinalVestigium } from "../Vestigium";

export type TraceView = { finals: FinalVestigium[]; games: number; wins: Record<string, number> };
let view: TraceView | null = null;
export const traceView = () => view;
export const setTraceView = (v: TraceView | null) => {
  view = v;
};

// src/UI/paradeOrder.ts — 6 dic 2026: separado de AvatarParade.tsx para
// que ese archivo solo exporte componentes (regla de recarga rápida).
export type ParadeRealm =
  | "hungry_ghost"
  | "hell"
  | "animals"
  | "humans"
  | "asura"
  | "deva";

// Orden de nacimiento (Bruno → Whitman).
export const PARADE_ORDER: ParadeRealm[] = [
  "hungry_ghost",
  "hell",
  "animals",
  "humans",
  "asura",
  "deva",
];

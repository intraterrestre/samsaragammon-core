// src/UI/FinalTestPreview.tsx
//
// 6 dic 2026 — atajo de PRUEBAS pedido por Federico (rama premortem):
// abrir el juego con ?final=prueba muestra directamente el cierre de
// Nirvana (nirvana_exit.mp4 → "¿Y AHORA?") sin jugar una partida
// entera. Usa un Vestigium de ejemplo que NO se guarda en ningún sitio
// (no llama a saveFinalVestigium ni toca Supabase). REENCARNAR vuelve a
// cargar la página sin el parámetro. No toca reglas ni el reducer.
import "../App.css";
import { VictoryScreen } from "./VictoryScreen";
import type { FinalVestigium } from "../game/Vestigium";

const SAMPLE: FinalVestigium = {
  version: 1,
  gameId: "prueba-final",
  playerId: "P1",
  result: "nirvano",
  rolls: 64,
  captures: 7,
  nidanasActivated: 5,
  maraVisits: 3,
  avatarsInHumans: 6,
  durationMs: 14 * 60 * 1000,
  completedAt: Date.now(),
  // 11 dic 2026 — huella temporal de ejemplo (src/game/time).
  time: {
    version: 1,
    moves: 31,
    moveMedianMs: 17_000,
    moveMeanMs: 19_400,
    longestMoveMs: 71_000,
    rollMedianMs: 2_000,
    voluntaryMs: { board: 540_000, bigHeadSchool: 48_000, mirror: 22_000, fandango: 35_000, decision666: 9_000, decision777: 6_000 },
    visits: { board: 0, bigHeadSchool: 3, mirror: 2, fandango: 4, decision666: 1, decision777: 1 },
    imposedMs: { intro: 20_000, video: 45_000, ceremony: 12_000, lesson: 60_000, animation: 30_000 },
    imposedTotalMs: 167_000,
    overTurnBudget: 0,
    nearLimit: 0,
    overContextBudget: {},
    afterLoss: { moves: 3, medianMs: 34_000 },
    behind: { moves: 12, medianMs: 18_000 },
    firstHalfMedianMs: 12_000,
    secondHalfMedianMs: 21_000,
  },
};

export default function FinalTestPreview() {
  return (
    <VictoryScreen
      winner="P1"
      finalVestigium={SAMPLE}
      onPlayAgain={() => {
        const url = new URL(window.location.href);
        url.searchParams.delete("final");
        window.location.href = url.toString();
      }}
    />
  );
}

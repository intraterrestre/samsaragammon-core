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

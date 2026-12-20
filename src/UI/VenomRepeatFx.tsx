// src/UI/VenomRepeatFx.tsx — 8 dic 2026, pedido de Federico: un sonido
// propio cuando un jugador repite el mismo Veneno dos veces seguidas, como
// Jesús FBI con la Serpiente:
//   · Gallo  → gallo.mp3 (gallina/gallo que bajó Federico)
//   · Cerdo  → cerdo.mp3 (gruñidos que bajó Federico, recortados a 2,6 s)
// La Serpiente se queda con Jesús FBI. Desde Oriol (cuando elegir Avatar +
// Veneno ya es una decisión). 8 dic 2026, tarde — Federico usaba el Gallo
// seguido y no oía nada: se callaba con cualquier cartel de Buddha y
// exigía 8 lances de espera. Ahora suena en cada repetición seguida (2.ª,
// 3.ª…), con 4 lances de respiro, hasta 5 veces por Veneno y partida, y
// solo se calla durante un vídeo de Avatar.
import React from "react";
import roosterSound from "../assets/sounds/gallo.mp3";
import pigSound from "../assets/sounds/cerdo.mp3";
import type { GameState, PlayerId } from "../game/types";
import type { VenomId } from "../game/actors/actorProfiles";
import { venomsOf } from "../game/belts/belts";

const SOUNDS: Partial<Record<VenomId, string>> = {
  rooster: roosterSound,
  pig: pigSound,
};
const MAX_PER_VENOM = 5;
const MIN_ROLLS_APART = 4;

export function VenomRepeatFx({ state, quiet }: { state: GameState; quiet: boolean }) {
  const audios = React.useRef<Partial<Record<VenomId, HTMLAudioElement>>>({});
  React.useEffect(() => {
    for (const [venom, src] of Object.entries(SOUNDS) as [VenomId, string][]) {
      const a = new Audio(src);
      a.volume = 0.8;
      audios.current[venom] = a;
    }
    // Safari: «cebar» en el primer toque para que luego suene solo.
    const prime = () => {
      for (const a of Object.values(audios.current)) {
        if (!a) continue;
        const was = a.muted;
        a.muted = true;
        a.play()
          .then(() => {
            a.pause();
            a.currentTime = 0;
            a.muted = was;
          })
          .catch(() => {
            a.muted = was;
          });
      }
      document.removeEventListener("pointerdown", prime);
    };
    document.addEventListener("pointerdown", prime);
    return () => document.removeEventListener("pointerdown", prime);
  }, []);

  const lastVenomRef = React.useRef<Record<PlayerId, VenomId | null>>({ P1: null, P2: null });
  const lastMoveRef = React.useRef(state.lastMove);
  const countRef = React.useRef<Partial<Record<VenomId, number>>>({});
  const lastRollRef = React.useRef(-999);

  React.useEffect(() => {
    const move = state.lastMove;
    if (!move || move === lastMoveRef.current) return;
    lastMoveRef.current = move;
    const player = move.player as PlayerId;
    const venom = (move.venomUsed ?? null) as VenomId | null;
    const prev = lastVenomRef.current[player];
    lastVenomRef.current[player] = venom;
    if (!venom || venom !== prev) return;
    // 20 dic 2026 — cinta negra: con un solo Veneno, repetirlo no es una
    // elección (sonaba en cada partida a la segunda jugada).
    if (state.belts && venomsOf(state, player).length <= 1) return;
    const audio = audios.current[venom];
    if (!audio || quiet) return;
    if ((state.realmProgress[player]?.currentRealmStep ?? 0) < 3) return;
    if ((countRef.current[venom] ?? 0) >= MAX_PER_VENOM) return;
    if (state.globalRollCount - lastRollRef.current < MIN_ROLLS_APART) return;
    countRef.current[venom] = (countRef.current[venom] ?? 0) + 1;
    lastRollRef.current = state.globalRollCount;
    audio.currentTime = 0;
    audio.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.lastMove]);

  return null;
}

// src/UI/CavemanGrunt.tsx — 19 dic 2026, Samsara Matrix: cinta negra.
//
// Federico: "un gruñido cavernícola o grito de guerra brevísimo únicamente
// cuando capturan la ficha de Bruno de un jugador que juega como Bruno. Los
// otros cinco Avatares no emiten ese grito. El sonido no bloquea los dados
// ni las decisiones."
//
// 20 dic 2026 — el gruñido sintetizado provisional se cambió por el grito
// que eligió Federico, y se añadieron sonidos para otros Avatares. Cada
// Avatar con sonido propio suena al ser capturado, solo en partidas de
// cintas (Bruno, solo en la cinta negra). No dibuja nada.
//
// Sonidos de Pixabay (ver docs/CREDITOS_SONIDOS.md), igualados en volumen
// con cerdo.mp3 y gallo.mp3:
//   Bruno   — grito de dolor (universfield, 567205), bajado 4 dB y recortado
//   Margot  — grito de dolor (kuzu420, 240383), bajado 3 dB
//   Oriol   — quejido de dolor (Pixabay 357971), primeros 2,2 s, subido 7 dB
//   Marino  — grito de caída (universfield, 326183), bajado 4,5 dB
//   Rufus   — grito de muerte (universfield, 352706), subido 3,5 dB y recortado
//   Whitman — reacción de sorpresa (universfield, 242637), subido 5 dB y recortado
import { useEffect, useRef } from "react";
import type { GameState, PlayerId, RealmPieceKind } from "../game/types";
import { beltOf } from "../game/belts/belts";
import brunoScreamSrc from "../assets/sounds/bruno_grito.mp3";
import margotScreamSrc from "../assets/sounds/margot_grito.mp3";
import oriolGroanSrc from "../assets/sounds/oriol_quejido.mp3";
import marinoFallSrc from "../assets/sounds/marino_caida.mp3";
import rufusScreamSrc from "../assets/sounds/rufus_grito.mp3";
import whitmanSurpriseSrc from "../assets/sounds/whitman_sorpresa.mp3";
import { playThunder } from "./thunder";

const CAPTURE_SOUNDS: Partial<Record<RealmPieceKind, string>> = {
  hungry_ghost: brunoScreamSrc,
  hell: margotScreamSrc,
  animals: oriolGroanSrc,
  humans: marinoFallSrc,
  asura: rufusScreamSrc,
  deva: whitmanSurpriseSrc,
};

const audios: Partial<Record<RealmPieceKind, HTMLAudioElement>> = {};

function playCaptureSound(kind: RealmPieceKind): void {
  const src = CAPTURE_SOUNDS[kind];
  if (!src) return;
  try {
    const a = (audios[kind] ??= new Audio(src));
    a.volume = 0.8;
    a.currentTime = 0;
    void a.play().catch(() => {});
  } catch {
    /* sin audio: no pasa nada */
  }
}

// 22 dic 2026 — manpu de Bruno: humo por las orejas cuando lo capturan
// (medio segundo largo sobre la casilla de la captura). Solo efecto visual.
const SMOKE_CSS = `
.brunoSmoke { position: fixed; pointer-events: none; z-index: 99990; width: 0; height: 0; }
.brunoSmoke span { position: absolute; top: -18px; font-size: 46px; line-height: 1; opacity: 0;
  filter: drop-shadow(0 0 2px #000) drop-shadow(0 0 6px rgba(0,0,0,.9));
  animation: brunoPuff 1.6s ease-out forwards; }
.brunoSmoke span.l { left: -70px; transform: scaleX(-1); --dx: -26px; }
.brunoSmoke span.r { left: 24px; --dx: 26px; }
.brunoSmoke span.d2 { animation-delay: .25s; top: -34px; font-size: 38px; }
.brunoSmoke span.d3 { animation-delay: .5s; top: -48px; font-size: 32px; }
@keyframes brunoPuff {
  0% { opacity: 0; translate: 0 8px; scale: .5; }
  15% { opacity: 1; }
  70% { opacity: .9; }
  100% { opacity: 0; translate: var(--dx, 0) -60px; scale: 1.6; }
}
@media (prefers-reduced-motion: reduce) { .brunoSmoke { display: none; } }
`;
function puffSmoke(pos: number | undefined): void {
  try {
    if (pos === undefined || pos < 0) return;
    if (!document.getElementById("brunoSmokeCss")) {
      const st = document.createElement("style");
      st.id = "brunoSmokeCss";
      st.textContent = SMOKE_CSS;
      document.head.appendChild(st);
    }
    const el = document.querySelector(`.realmPieceToken.realmPiece-hungry_ghost[data-pos="${pos}"], .realmPieceToken[data-pos="${pos}"]`) as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const box = document.createElement("div");
    box.className = "brunoSmoke";
    box.style.left = `${r.left + r.width / 2}px`;
    box.style.top = `${r.top + r.height * 0.25}px`;
    box.innerHTML = ["", " d2", " d3"].map((d) => `<span class="l${d}">💨</span><span class="r${d}">💨</span>`).join("");
    document.body.appendChild(box);
    window.setTimeout(() => box.remove(), 2300);
  } catch {
    /* sin efecto: no pasa nada */
  }
}

const WATCHED = Object.keys(CAPTURE_SOUNDS) as RealmPieceKind[];

export default function CavemanGrunt({ state }: { state: GameState }) {
  // El Rayo: suena cuando se juega el Cochino solo en una cinta (jugador o Buddha).
  const lastMoveRef = useRef(state.lastMove);
  useEffect(() => {
    const m = state.lastMove;
    if (!m || m === lastMoveRef.current) return;
    lastMoveRef.current = m;
    const p = m.player as PlayerId;
    if (m.pieceKind === "pig" && beltOf(state, p)?.lightning) playThunder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.lastMove]);

  const prev = useRef<Record<string, boolean> | null>(null);
  const caught: Record<string, boolean> = {};
  for (const p of ["P1", "P2"] as PlayerId[])
    for (const k of WATCHED) caught[`${p}-${k}`] = !!state.realmPieces[p]?.[k]?.inLimbo;
  const key = Object.values(caught).map(Number).join("");
  useEffect(() => {
    const before = prev.current;
    prev.current = caught;
    if (!before) return;
    for (const p of ["P1", "P2"] as PlayerId[]) {
      const belt = beltOf(state, p);
      if (!belt) continue;
      for (const k of WATCHED) {
        if (before[`${p}-${k}`] || !caught[`${p}-${k}`]) continue;
        // Bruno grita solo en la cinta negra (pedido del 19 dic).
        if (k === "hungry_ghost" && belt.belt !== "bruno") continue;
        playCaptureSound(k);
        if (k === "hungry_ghost") puffSmoke(state.lastMove?.toPos);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

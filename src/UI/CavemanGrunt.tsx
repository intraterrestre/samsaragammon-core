// src/UI/CavemanGrunt.tsx — 19 dic 2026, Samsara Matrix: cinta negra.
//
// Federico: "un gruñido cavernícola o grito de guerra brevísimo únicamente
// cuando capturan la ficha de Bruno de un jugador que juega como Bruno. Los
// otros cinco Avatares no emiten ese grito. El sonido no bloquea los dados
// ni las decisiones."
//
// Todavía no hay grabación: este gruñido se sintetiza en el navegador
// (Web Audio), medio segundo, como sonido PROVISIONAL para poder jugar.
// Cuando Federico elija o grabe el definitivo, basta con cambiar
// playGrunt() por un <audio>. No dibuja nada.
import { useEffect, useRef } from "react";
import type { GameState, PlayerId, RealmPieceKind } from "../game/types";
import { beltOf } from "../game/belts/belts";
// 20 dic 2026 — sonidos de captura por Avatar (Pixabay, ver docs/CREDITOS_SONIDOS.md),
// igualados en volumen con cerdo.mp3 y gallo.mp3:
//   Margot  — grito de dolor (kuzu420, 240383), bajado 3 dB
//   Whitman — reacción de sorpresa (universfield, 242637), subido 5 dB y recortado
import margotScreamSrc from "../assets/sounds/margot_grito.mp3";
import whitmanSurpriseSrc from "../assets/sounds/whitman_sorpresa.mp3";

const CAPTURE_SOUNDS: Partial<Record<RealmPieceKind, string>> = {
  hell: margotScreamSrc,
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

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Gruñido grave de unos 0,5 s: dos osciladores que caen de tono, con temblor y un golpe de aire. */
function playGrunt(): void {
  const ac = audioContext();
  if (!ac) return;
  const t = ac.currentTime + 0.02;
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.55, t + 0.03);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(300, t + 0.45);
  lp.connect(out);
  out.connect(ac.destination);

  // Temblor de la garganta.
  const trem = ac.createGain();
  trem.gain.value = 1;
  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  lfo.frequency.value = 28;
  lfoGain.gain.value = 0.45;
  lfo.connect(lfoGain);
  lfoGain.connect(trem.gain);
  trem.connect(lp);

  for (const [type, f0, f1] of [["sawtooth", 150, 70], ["square", 76, 52]] as const) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + 0.45);
    const g = ac.createGain();
    g.gain.value = type === "square" ? 0.35 : 0.6;
    o.connect(g);
    g.connect(trem);
    o.start(t);
    o.stop(t + 0.52);
  }

  // Golpe de aire al principio.
  const len = Math.floor(ac.sampleRate * 0.12);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const noise = ac.createBufferSource();
  noise.buffer = buf;
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 420;
  const ng = ac.createGain();
  ng.gain.value = 0.5;
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(lp);
  noise.start(t);

  lfo.start(t);
  lfo.stop(t + 0.52);
}

export default function CavemanGrunt({ state }: { state: GameState }) {
  // 20 dic 2026 — además del gruñido de Bruno (cinta negra), cada Avatar con
  // sonido propio (CAPTURE_SOUNDS) suena al ser capturado, en partidas de cintas.
  const prev = useRef<Record<string, boolean> | null>(null);
  const watched: RealmPieceKind[] = ["hungry_ghost", ...(Object.keys(CAPTURE_SOUNDS) as RealmPieceKind[])];
  const caught: Record<string, boolean> = {};
  for (const p of ["P1", "P2"] as PlayerId[])
    for (const k of watched) caught[`${p}-${k}`] = !!state.realmPieces[p]?.[k]?.inLimbo;
  const key = Object.values(caught).map(Number).join("");
  useEffect(() => {
    const before = prev.current;
    prev.current = caught;
    if (!before) return;
    for (const p of ["P1", "P2"] as PlayerId[]) {
      const belt = beltOf(state, p);
      if (!belt) continue;
      for (const k of watched) {
        if (before[`${p}-${k}`] || !caught[`${p}-${k}`]) continue;
        if (k === "hungry_ghost") {
          if (belt.belt === "bruno") playGrunt();
        } else playCaptureSound(k);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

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
import type { GameState, PlayerId } from "../game/types";
import { beltOf } from "../game/belts/belts";
// 20 dic 2026 — grito de dolor de Margot (Pixabay, kuzu420, «intense crying
// scream», 240383), bajado 3 dB para igualarlo con cerdo.mp3 y gallo.mp3.
import margotScreamSrc from "../assets/sounds/margot_grito.mp3";

let margotAudio: HTMLAudioElement | null = null;
function playMargotScream(): void {
  try {
    if (!margotAudio) {
      margotAudio = new Audio(margotScreamSrc);
      margotAudio.volume = 0.8;
    }
    margotAudio.currentTime = 0;
    void margotAudio.play().catch(() => {});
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
  // 20 dic 2026 — además del gruñido de Bruno (cinta negra), el grito de
  // Margot cuando la capturan, en cualquier partida de cintas.
  const prev = useRef<Record<string, boolean> | null>(null);
  const caught: Record<string, boolean> = {
    "P1-bruno": !!state.realmPieces.P1?.hungry_ghost?.inLimbo,
    "P2-bruno": !!state.realmPieces.P2?.hungry_ghost?.inLimbo,
    "P1-margot": !!state.realmPieces.P1?.hell?.inLimbo,
    "P2-margot": !!state.realmPieces.P2?.hell?.inLimbo,
  };
  useEffect(() => {
    const before = prev.current;
    prev.current = caught;
    if (!before) return;
    for (const p of ["P1", "P2"] as PlayerId[]) {
      if (!before[`${p}-bruno`] && caught[`${p}-bruno`] && beltOf(state, p)?.belt === "bruno") playGrunt();
      if (!before[`${p}-margot`] && caught[`${p}-margot`] && beltOf(state, p)) playMargotScream();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caught["P1-bruno"], caught["P2-bruno"], caught["P1-margot"], caught["P2-margot"]]);
  return null;
}

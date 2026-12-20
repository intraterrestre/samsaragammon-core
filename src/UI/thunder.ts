// src/UI/thunder.ts — 20 dic 2026, El Rayo de Bruno.
// Trueno (Pixabay, soundmarker33, «thunder clap», 512544), primeros 3,5 s
// con cola desvanecida, bajado 4 dB. Lo usan el anuncio del Rayo
// (BeltIntro) y la jugada del Cochino solo (CavemanGrunt).
import thunderSrc from "../assets/sounds/rayo_trueno.mp3";

let thunderAudio: HTMLAudioElement | null = null;
export function playThunder(): void {
  try {
    thunderAudio ??= new Audio(thunderSrc);
    thunderAudio.volume = 0.8;
    thunderAudio.currentTime = 0;
    void thunderAudio.play().catch(() => {});
  } catch {
    /* sin audio: no pasa nada */
  }
}

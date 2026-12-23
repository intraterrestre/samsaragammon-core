// src/UI/ChampionParty.tsx — 8 dic 2026, pedido de Federico al terminar
// una partida: «me quedé esperando el cartel de campeón… la salida es muy
// rápida, no tiene casi fiesta». El cartel «CHAMPION!! YOU BROKE THE BOX!
// NOW FEEL THE CIRCLE.» vivía dentro de champion.mp4, que se cambió por
// nirvana_exit.mp4 el 6 dic. Ahora, al terminar nirvana_exit, llega esta
// fiesta antes de «¿Y AHORA?»:
//   · el cartel del campeón, en el idioma del jugador;
//   · confeti curvista (solo círculos) con los colores de la cara de Mara;
//   · fuegos artificiales, fanfarria y vítores;
//   · algún «功德 +1» flotando, como guiño al pez de madera.
// Dura ~9 s; a partir de 2,5 s un toque (o «Continuar») pasa a «¿Y AHORA?».
import { useEffect, useMemo, useRef, useState } from "react";
import "./championParty.css";
import cheeringSound from "../assets/sounds/cheering.mp3";
import fireworksSound from "../assets/sounds/fireworks.wav";
import fanfareSound from "../assets/sounds/fanfarria 5to Avatar.mp3";
import type { PlayerId } from "../game/types";
import { useI18n } from "../i18n";

const PARTY_MS = 9000;
const SKIP_AFTER_MS = 2500;
// Colores del ascenso en la cara de Mara: negro, morado, amarillo, azul, rojo, blanco.
// Pseudoazar fijo (puro): mismas posiciones en cada render.
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const COLORS = ["#1b1b1b", "#8a3ffc", "#ffd23f", "#2e7dff", "#ff3b3b", "#ffffff"];

export function ChampionParty({ winner, winnerLabel, onDone }: { winner: PlayerId; winnerLabel?: string | null; onDone: () => void }) {
  const { t } = useI18n();
  const [canSkip, setCanSkip] = useState(false);
  const doneRef = useRef(false);
  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  useEffect(() => {
    const audios: HTMLAudioElement[] = [];
    const play = (src: string, volume: number, delay: number) => {
      const id = window.setTimeout(() => {
        const a = new Audio(src);
        a.volume = volume;
        audios.push(a);
        a.play().catch(() => {});
      }, delay);
      return id;
    };
    const timers = [
      play(fanfareSound, 0.9, 0),
      play(fireworksSound, 0.8, 300),
      play(cheeringSound, 0.8, 700),
      play(fireworksSound, 0.7, 2600),
      play(fireworksSound, 0.7, 5200),
      window.setTimeout(() => setCanSkip(true), SKIP_AFTER_MS),
      window.setTimeout(finish, PARTY_MS),
    ];
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      audios.forEach((a) => a.pause());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Confeti: posiciones al azar, fijas durante la fiesta.
  const confetti = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: rnd(i, 1) * 100,
        size: 8 + rnd(i, 2) * 16,
        delay: rnd(i, 3) * 3.5,
        dur: 3.2 + rnd(i, 4) * 2.8,
        drift: (rnd(i, 5) - 0.5) * 160,
        color: COLORS[i % COLORS.length],
      })),
    []
  );
  const bursts = useMemo(
    () =>
      [0.2, 0.9, 2.4, 3.1, 4.9, 5.6, 7.0].map((delay, i) => ({
        left: 12 + ((i * 37) % 76),
        top: 10 + ((i * 23) % 40),
        delay,
        color: COLORS[(i + 1) % COLORS.length],
      })),
    []
  );
  const merits = useMemo(
    () => [0, 1, 2, 3].map((i) => ({ left: 15 + i * 22 + rnd(i, 6) * 8, delay: 1.2 + i * 1.3 })),
    []
  );

  return (
    <div
      className="championParty"
      onClick={() => canSkip && finish()}
      role="dialog"
      aria-label={t("victory.champion")}
    >
      {bursts.map((b, i) => (
        <span
          key={`b${i}`}
          className="cpBurst"
          style={{ left: `${b.left}%`, top: `${b.top}%`, animationDelay: `${b.delay}s`, color: b.color }}
        />
      ))}
      {confetti.map((c, i) => (
        <span
          key={`c${i}`}
          className="cpConfetti"
          style={{
            left: `${c.left}%`,
            width: c.size,
            height: c.size,
            background: c.color,
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.dur}s`,
            ["--drift" as string]: `${c.drift}px`,
          }}
        />
      ))}
      {merits.map((m, i) => (
        <span key={`m${i}`} className="cpMerit" style={{ left: `${m.left}%`, animationDelay: `${m.delay}s` }}>
          功德 +1
        </span>
      ))}

      <div className="cpCard">
        <div className="cpChampion">{t("victory.champion")}</div>
        <div className="cpLine">{t("victory.brokeBox")}</div>
        <div className="cpLine cpLineSoft">{t("victory.feelCircle")}</div>
        <div className="cpWinner">{winnerLabel ?? t("victory.reached", { color: t(winner === "P1" ? "color.P1" : "color.P2") })}</div>
      </div>

      {canSkip && (
        <button
          type="button"
          className="cpContinue"
          onClick={(e) => {
            e.stopPropagation();
            finish();
          }}
        >
          {t("victory.continue")} ▸
        </button>
      )}
    </div>
  );
}

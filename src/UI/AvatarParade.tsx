// src/UI/AvatarParade.tsx
//
// 6 dic 2026 — pedido de Federico (rama premortem): en vez de los videos
// largos de cada Avatar, una "presentación" rápida sobre su rueda sideral
// (la pintura con los reinos coloreados, sobre el espacio):
//
//   · Al empezar la partida: aparecen los seis Avatares alrededor de la
//     rueda, cada uno junto a su reino (≈2,4 s, sin texto).
//   · Cada vez que nace un Avatar: se ven los que todavía esperan fuera;
//     el que nace brilla, vuela encogiéndose hasta su reino y en su lugar
//     aparece su ficha (≈1,6 s). Los que ya entraron no vuelven a salir.
//
// Un toque en cualquier parte lo salta. No toca reglas ni el reducer:
// solo se muestra encima del juego. Los videos de los Avatares siguen en
// el repo (App.tsx los deja de usar mientras USE_AVATAR_PARADE sea true).

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import sideralBg from "../assets/parade/sideral_bg.webp";
import brunoImg from "../assets/parade/bruno.webp";
import margotImg from "../assets/parade/margot.webp";
import oriolImg from "../assets/parade/oriol.webp";
import marinoImg from "../assets/parade/marino.webp";
import rufusImg from "../assets/parade/rufus.webp";
import whitmanImg from "../assets/parade/whitman.webp";
import brunoTok from "../assets/tokens/bruno_P1.webp";
import margotTok from "../assets/tokens/margot_P1.webp";
import oriolTok from "../assets/tokens/oriol_P1.webp";
import marinoTok from "../assets/tokens/marino_P1.webp";
import rufusTok from "../assets/tokens/rufus_P1.webp";
import whitmanTok from "../assets/tokens/whitman_P1.webp";
import claritySound from "../assets/sounds/clarity.mp3";

import { PARADE_ORDER, type ParadeRealm } from "./paradeOrder";

// Posiciones en % del escenario 16:9 (medidas sobre la pintura de
// Federico). x = centro de la estatua, y = pie de la estatua.
// tx/ty = centro de su reino en la rueda (adonde vuela al nacer).
type Spot = {
  img: string;
  tok: string;
  x: number;
  y: number;
  ratio: number; // ancho/alto de la estatua
  tx: number;
  ty: number;
  side: "L" | "R";
};

const SPOTS: Record<ParadeRealm, Spot> = {
  // 19 dic 2026 — casillas recolocadas en la pintura: negro arriba a la
  // izquierda (9–12), blanco a la izquierda (5–8), rojo abajo (1–4).
  // Cada estatua va junto a su reino nuevo.
  hungry_ghost: { img: brunoImg, tok: brunoTok, x: 19.5, y: 38.2, ratio: 0.869, tx: 41.5, ty: 22.2, side: "L" },
  deva: { img: whitmanImg, tok: whitmanTok, x: 15, y: 68.9, ratio: 0.667, tx: 32.5, ty: 49.8, side: "L" },
  asura: { img: rufusImg, tok: rufusTok, x: 21, y: 96, ratio: 0.667, tx: 40, ty: 80, side: "L" },
  hell: { img: margotImg, tok: margotTok, x: 81.5, y: 38.2, ratio: 0.667, tx: 63.5, ty: 23.1, side: "R" },
  animals: { img: oriolImg, tok: oriolTok, x: 86.5, y: 68.9, ratio: 0.667, tx: 69, ty: 56.9, side: "R" },
  humans: { img: marinoImg, tok: marinoTok, x: 79.5, y: 96, ratio: 0.664, tx: 56.5, ty: 84.4, side: "R" },
};

const STATUE_H = 29.3; // % de la altura del escenario
const STAGE_RATIO = 16 / 9;

type Props = {
  /** null = presentación inicial de los seis; si no, el que nace ahora. */
  entering: ParadeRealm | null;
  /** Reinos cuyo Avatar ya entró antes (no se dibujan fuera). */
  alreadyIn: ParadeRealm[];
  onDone: () => void;
};

export function AvatarParade({ entering, alreadyIn, onDone }: Props) {
  const doneRef = useRef(false);
  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  useEffect(() => {
    const total = entering ? 1700 : 2500;
    const id = window.setTimeout(finish, total);
    if (entering) {
      try {
        const a = new Audio(claritySound);
        a.volume = 0.6;
        void a.play().catch(() => {});
      } catch {
        /* sin sonido, sigue igual */
      }
    }
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = PARADE_ORDER.filter((r) => !alreadyIn.includes(r));

  return createPortal(
    <div className="sgParade" onClick={finish} role="presentation">
      <style>{CSS}</style>
      <div className="sgParade-stage">
        <img className="sgParade-bg" src={sideralBg} alt="" draggable={false} />
        {visible.map((r, i) => {
          const s = SPOTS[r];
          const isEntering = r === entering;
          const style = {
            left: `${s.x}%`,
            top: `${s.y}%`,
            height: `${STATUE_H}%`,
            aspectRatio: String(s.ratio),
            animationDelay: entering ? undefined : `${i * 0.12}s`,
            ["--x0" as string]: `${s.x}%`,
            ["--y0" as string]: `${s.y}%`,
            ["--h0" as string]: `${STATUE_H}%`,
            ["--tx" as string]: `${s.tx}%`,
            ["--ty" as string]: `${s.ty}%`,
          } as React.CSSProperties;
          return (
            <img
              key={r}
              src={s.img}
              alt=""
              draggable={false}
              className={
                "sgParade-statue " +
                (entering ? (isEntering ? "is-entering" : "is-waiting") : "is-intro")
              }
              style={style}
            />
          );
        })}
        {entering && (
          <img
            className="sgParade-token"
            src={SPOTS[entering].tok}
            alt=""
            draggable={false}
            style={{ left: `${SPOTS[entering].tx}%`, top: `${SPOTS[entering].ty}%` }}
          />
        )}
      </div>
    </div>,
    document.body
  );
}

const CSS = `
.sgParade { position: fixed; inset: 0; z-index: 2147483000; background: #02040a;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  }
.sgParade-stage { animation: sgParadeIn .18s ease-out both; position: relative; width: min(100vw, calc(100vh * ${STAGE_RATIO}));
  aspect-ratio: 16 / 9; overflow: hidden; }
.sgParade-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  user-select: none; pointer-events: none; }
.sgParade-statue { position: absolute; transform: translate(-50%, -100%); width: auto;
  user-select: none; pointer-events: none;
  filter: drop-shadow(0 6px 14px rgba(0,0,0,.7)); }
.sgParade-statue.is-intro { opacity: 0; animation: sgParadeStatueIn .45s ease-out forwards; }
.sgParade-statue.is-waiting { opacity: .92; }
.sgParade-statue.is-entering { animation: sgParadeEnter 1.35s cubic-bezier(.55,0,.35,1) forwards; }
.sgParade-token { position: absolute; height: 11%; width: auto; transform: translate(-50%, -50%) scale(0);
  opacity: 0; pointer-events: none;
  filter: drop-shadow(0 0 14px rgba(255,225,140,.9));
  animation: sgParadeToken .55s ease-out 1.05s forwards; }
@keyframes sgParadeIn { from { opacity: 0 } to { opacity: 1 } }
@keyframes sgParadeStatueIn {
  from { opacity: 0; transform: translate(-50%, -92%) scale(.92); }
  to { opacity: 1; transform: translate(-50%, -100%) scale(1); } }
@keyframes sgParadeEnter {
  0% { filter: drop-shadow(0 0 0 rgba(255,225,140,0)); }
  30% { left: var(--x0); top: var(--y0); height: var(--h0); opacity: 1;
    transform: translate(-50%, -100%); filter: drop-shadow(0 0 22px rgba(255,225,140,.95)); }
  100% { left: var(--tx); top: var(--ty); height: 3%; opacity: 0;
    transform: translate(-50%, -50%); filter: drop-shadow(0 0 22px rgba(255,225,140,.95)); } }
@keyframes sgParadeToken {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.2); }
  60% { opacity: 1; transform: translate(-50%, -50%) scale(1.15); }
  100% { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
`;

export default AvatarParade;

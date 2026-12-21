// src/UI/AsianFx.tsx — 8 dic 2026, pedido de Federico: «adornos asiáticos»
// con gracia, que se entiendan en español e inglés, ligados a momentos
// que ya existen (ninguna regla nueva, ningún cartel):
//
//  · Pez de madera «功德 +1» (muyu, meme chino del mérito): al perdonar con
//    el Round Dharma 777. Tres golpecitos de madera y «功德 +1» flotando
//    sobre el Avatar que recibe el loto, con «Mérito +1 / Merit +1».
//
//  · Triple zoom dramático (meme de las telenovelas indias, «DHAM DHAM
//    DHAM»): cuando una captura le quita a alguien su 5/6. Tres
//    acercamientos de golpe sobre la casilla, con tres tambores. Como
//    mucho 2 por partida y 10 lances entre uno y otro, para que no se gaste.
//
// Los sonidos (muyu.mp3, dham.mp3) son sintetizados; se pueden cambiar
// por grabaciones reales con el mismo nombre de archivo.
import React from "react";
import { createPortal } from "react-dom";
import "./asianFx.css";
import muyuSound from "../assets/sounds/muyu.mp3";
import dhamSound from "../assets/sounds/dham.mp3";
import type { GameState, PlayerId } from "../game/types";
import { countNirvanaFormationProgress } from "../game/victory/nirvana";
import { beltOf, presenceProgress } from "../game/belts/belts";

// 21 dic 2026 — en las cintas que ganan por presencia (Bruno, Margot) el
// 5/6 son los Avatares en su destino, no los lotos en Humanos: así el
// triple zoom salta cuando el rival te deshace la cueva de cinco.
function progressOf(state: GameState, p: PlayerId): number {
  return beltOf(state, p)?.victory === "presence"
    ? presenceProgress(state, p)
    : countNirvanaFormationProgress(state, p);
}
import { useI18n } from "../i18n";

const ZOOM_MAX_PER_GAME = 2;
const ZOOM_MIN_ROLLS_APART = 10;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function playSafely(a: HTMLAudioElement | null) {
  if (!a) return;
  a.currentTime = 0;
  a.play().catch(() => {
    window.setTimeout(() => {
      a.currentTime = 0;
      a.play().catch(() => {});
    }, 120);
  });
}

type Props = {
  state: GameState;
  /** No interrumpir vídeos de Avatar ni carteles del tutorial. */
  quiet: boolean;
};

export function AsianFx({ state, quiet }: Props) {
  const { t } = useI18n();
  const muyuAudio = React.useRef<HTMLAudioElement | null>(null);
  const dhamAudio = React.useRef<HTMLAudioElement | null>(null);

  React.useEffect(() => {
    muyuAudio.current = new Audio(muyuSound);
    muyuAudio.current.volume = 0.9;
    dhamAudio.current = new Audio(dhamSound);
    dhamAudio.current.volume = 0.85;
    // Safari: «cebar» los audios en el primer toque para que luego suenen solos.
    const prime = () => {
      for (const a of [muyuAudio.current, dhamAudio.current]) {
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

  // ---------- Pez de madera «功德 +1» (Round Dharma 777) ----------
  const [merit, setMerit] = React.useState<{ x: number; y: number; key: number } | null>(null);
  const lastDharmaRef = React.useRef(state.lastDharma777 ?? null);
  React.useEffect(() => {
    const d = state.lastDharma777;
    const prev = lastDharmaRef.current;
    lastDharmaRef.current = d ?? null;
    if (!d || (prev && prev.turnIndex === d.turnIndex && prev.player === d.player)) return;
    // Un respiro para que suene primero el sonido del 777.
    const id = window.setTimeout(() => {
      const el = document.querySelector(
        `.realmPieceToken.realmPiece-${d.avatar}.realmPiece${d.player}`
      ) as HTMLElement | null;
      const r = el?.getBoundingClientRect();
      const x = r ? r.left + r.width / 2 : window.innerWidth / 2;
      const y = r ? r.top : window.innerHeight / 2;
      setMerit({ x, y, key: Date.now() });
      playSafely(muyuAudio.current);
    }, 550);
    const off = window.setTimeout(() => setMerit(null), 550 + 2400);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(off);
    };
  }, [state.lastDharma777]);

  // ---------- Triple zoom dramático (te quitan el 5/6) ----------
  const prevProgressRef = React.useRef<Record<PlayerId, number>>({
    P1: progressOf(state, "P1"),
    P2: progressOf(state, "P2"),
  });
  const lastMoveRef = React.useRef(state.lastMove);
  const zoomCountRef = React.useRef(0);
  const zoomLastRollRef = React.useRef(-999);
  const zoomTimerRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    const now: Record<PlayerId, number> = {
      P1: progressOf(state, "P1"),
      P2: progressOf(state, "P2"),
    };
    const prev = prevProgressRef.current;
    prevProgressRef.current = now;
    const move = state.lastMove;
    if (!move || move === lastMoveRef.current) return;
    lastMoveRef.current = move;
    if (!move.didCapture) return;
    const victim: PlayerId = move.player === "P1" ? "P2" : "P1";
    if (!(prev[victim] >= 5 && now[victim] < 5)) return;
    if (quiet || prefersReducedMotion()) return;
    if (zoomCountRef.current >= ZOOM_MAX_PER_GAME) return;
    if (state.globalRollCount - zoomLastRollRef.current < ZOOM_MIN_ROLLS_APART) return;
    zoomCountRef.current += 1;
    zoomLastRollRef.current = state.globalRollCount;

    const scene = document.querySelector(".samsaraScene") as HTMLElement | null;
    if (!scene) return;
    const sr = scene.getBoundingClientRect();
    const scale = scene.offsetWidth ? sr.width / scene.offsetWidth : 1;
    const target = scene.querySelector(
      `.realmPieceToken.realmPiece${move.player}[data-pos="${move.toPos}"]`
    ) as HTMLElement | null;
    const tr = target?.getBoundingClientRect();
    const ox = tr ? (tr.left + tr.width / 2 - sr.left) / scale : scene.offsetWidth / 2;
    const oy = tr ? (tr.top + tr.height / 2 - sr.top) / scale : scene.offsetHeight / 2;
    scene.style.setProperty("--dham-origin", `${ox}px ${oy}px`);
    scene.classList.remove("dhamZoom");
    void scene.offsetWidth; // reinicia la animación
    scene.classList.add("dhamZoom");
    playSafely(dhamAudio.current);
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    zoomTimerRef.current = window.setTimeout(() => scene.classList.remove("dhamZoom"), 1900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.lastMove, state.realmPieces, state.consolidatedAvatars]);
  React.useEffect(
    () => () => {
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      document.querySelector(".samsaraScene")?.classList.remove("dhamZoom");
    },
    []
  );

  if (!merit) return null;
  return createPortal(
    <div
      key={merit.key}
      className="meritFx"
      style={{ left: merit.x, top: merit.y }}
      aria-hidden="true"
    >
      <svg className="meritFish" viewBox="0 0 120 90">
        {/* pez de madera (muyu) */}
        <ellipse cx="58" cy="52" rx="44" ry="32" fill="#9b3b1e" stroke="#4a1a0a" strokeWidth="4" />
        <path d="M22 52 Q58 64 94 52" fill="none" stroke="#3a1206" strokeWidth="5" strokeLinecap="round" />
        <circle cx="80" cy="38" r="5" fill="#f3d27a" stroke="#4a1a0a" strokeWidth="2" />
        <path d="M30 30 Q42 18 56 24" fill="none" stroke="#d98b52" strokeWidth="4" strokeLinecap="round" />
        {/* mazo */}
        <g className="meritMallet">
          <rect x="70" y="-2" width="7" height="44" rx="3" fill="#c79a5b" stroke="#4a1a0a" strokeWidth="2" transform="rotate(35 73 20)" />
          <circle cx="86" cy="8" r="9" fill="#e7c38a" stroke="#4a1a0a" strokeWidth="2" />
        </g>
      </svg>
      {[0, 1, 2].map((i) => (
        <span key={i} className="meritPlus" style={{ animationDelay: `${i * 320}ms` }}>
          功德 +1
        </span>
      ))}
      <span className="meritCaption">{t("fx.merit")}</span>
    </div>,
    document.body
  );
}

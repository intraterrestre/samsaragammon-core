// src/UI/BeltIntro.tsx — 20 dic 2026, Samsara Matrix: cinta negra.
//
// Federico, tras un rato jugando: «como soy super distraído no sabía qué
// estaba haciendo… solo movía una ficha sin propósito. Y luego recordé que
// la idea era llevar las fichas a las casillas negras». Al empezar una
// partida de cinta sale un cartel con el objetivo (con voz si el jugador
// eligió VOZ o AMBOS). Al cerrarlo queda una pastilla arriba con el
// progreso de cada color, que vuelve a abrir el cartel. No toca reglas.
import { useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";
import type { GameState } from "../game/types";
import { beltOf, presenceProgress } from "../game/belts/belts";
import { useNarration } from "./narrator";

type Props = {
  state: GameState;
  hold: boolean;
  /** 20 dic 2026 — El Rayo de Bruno: hay jugada del Cochino solo para quien juega en esta pantalla. */
  lightningReady?: boolean;
  onLightning?: () => void;
};

export function BeltIntro({ state, hold, lightningReady = false, onLightning }: Props) {
  const { t } = useI18n();
  const belt = beltOf(state, "P1")?.belt;
  // Se abre sola una vez por partida, cuando ya no hay presentación en pantalla.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const [reopen, setReopen] = useState(false);
  const gid = state.gameId;
  const open = belt === "bruno" && ((!hold && closedFor !== gid) || reopen);
  const close = () => {
    setClosedFor(gid);
    setReopen(false);
  };

  // 20 dic 2026 — Federico: la voz debe leer todo el cartel, no un resumen.
  const pigImpulse = !!beltOf(state, "P1")?.impulses.includes("PIG");
  const rayo = !!beltOf(state, "P1")?.lightning;
  // Los textos en mayúsculas (cabecera y título) se pasan a minúsculas para
  // que la voz no los deletree; los nombres propios recuperan su mayúscula.
  const calm = (x: string) =>
    x
      .toLowerCase()
      .replace(/\s*·\s*/g, ", ")
      .replace(/^\p{L}/u, (c) => c.toUpperCase())
      .replace(/\b(bruno|avatares|avatars)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
  const spoken = [
    calm(t("belt.bruno.kicker")),
    calm(t("belt.bruno.title")),
    t("belt.bruno.win"),
    t("belt.bruno.capture"),
    t("belt.bruno.venom"),
    ...(pigImpulse ? [t("belt.bruno.pig")] : []),
    ...(rayo ? [t("belt.bruno.rayo").replace("⚡", "").trim()] : []),
  ]
    .map((x) => x.replace(/[.\s]*$/, "."))
    .join(" ");
  useNarration(open ? spoken : null, { source: "lesson" });

  if (belt !== "bruno") return null;
  const pig = pigImpulse;
  const w = presenceProgress(state, "P1");
  const b = presenceProgress(state, "P2");

  return createPortal(
    <>
      <style>{CSS}</style>
      {!open && !state.winner && (
        <button type="button" className="biChip" onClick={() => setReopen(true)}>
          <span className="biDot" />
          {t("belt.bruno.chip")} · ○ {w}/6 · ● {b}/6
        </button>
      )}
      {!open && !state.winner && lightningReady && onLightning && (
        <button
          type="button"
          className={"biRayo" + (state.selectedPiece[state.turn] === "pig" ? " on" : "")}
          onClick={onLightning}
        >
          {t("belt.bruno.rayoBtn")}
        </button>
      )}
      {open && (
        <div className="biOverlay" onClick={close}>
          <div className="biCard" onClick={(e) => e.stopPropagation()}>
            <div className="biKicker">{t("belt.bruno.kicker")}</div>
            <h2 className="biTitle">{t("belt.bruno.title")}</h2>
            <ul className="biList">
              <li>{t("belt.bruno.win")}</li>
              <li>{t("belt.bruno.capture")}</li>
              <li>{t("belt.bruno.venom")}</li>
              {pig && <li>{t("belt.bruno.pig")}</li>}
              {rayo && <li>{t("belt.bruno.rayo")}</li>}
            </ul>
            <button type="button" className="biGo" onClick={close}>
              {t("belt.bruno.go")}
            </button>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}

const CSS = `
.biChip { position: fixed; top: max(10px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  z-index: 100000; display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px;
  border: 1px solid rgba(239,230,210,.6); background: rgba(10,10,12,.88); color: #efe6d2;
  font: 700 13px/1 Cinzel, Georgia, serif; letter-spacing: .06em; cursor: pointer; white-space: nowrap; }
.biRayo { position: fixed; top: calc(max(10px, env(safe-area-inset-top)) + 44px); left: 50%; transform: translateX(-50%);
  z-index: 100000; padding: 9px 18px; border-radius: 999px; border: 1px solid #ffe27a;
  background: linear-gradient(180deg, #3b3410, #15130a); color: #fff3b0; cursor: pointer; white-space: nowrap;
  font: 800 13px/1 Cinzel, Georgia, serif; letter-spacing: .06em; box-shadow: 0 0 16px rgba(255,226,122,.5);
  animation: biFlash 1.8s ease-in-out infinite; }
.biRayo.on { background: linear-gradient(180deg, #8a7417, #3b3410); animation: none; box-shadow: 0 0 26px rgba(255,226,122,.95); }
@keyframes biFlash { 50% { box-shadow: 0 0 30px rgba(255,226,122,.95); } }
.biDot { width: 12px; height: 12px; border-radius: 50%; background: #111; border: 2px solid #8a8a8a; flex: none; }
.biOverlay { position: fixed; inset: 0; z-index: 100001; background: rgba(2,4,10,.72);
  display: flex; align-items: center; justify-content: center; padding: 16px; }
.biCard { width: min(560px, 100%); max-height: 100%; overflow-y: auto; border-radius: 28px;
  background: radial-gradient(120% 90% at 50% 0%, #26262a 0%, #0a0a0c 70%); border: 1px solid rgba(239,230,210,.45);
  color: #efe6d2; padding: 20px 22px 18px; text-align: center; font-family: Georgia, 'Times New Roman', serif;
  box-shadow: 0 20px 60px rgba(0,0,0,.7); }
.biKicker { font: 700 12px/1 Cinzel, Georgia, serif; letter-spacing: .3em; color: rgba(239,230,210,.75); }
.biTitle { margin: 10px 0 12px; font: 800 clamp(20px, 3.4vw, 28px)/1.15 Cinzel, Georgia, serif; color: #fff; letter-spacing: .04em; }
.biList { margin: 0 auto 14px; padding: 0; list-style: none; text-align: left; max-width: 460px;
  display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.4; }
.biList li { padding-left: 22px; position: relative; }
.biList li::before { content: ""; position: absolute; left: 4px; top: 7px; width: 9px; height: 9px; border-radius: 50%; background: #111; border: 1.5px solid #9a9a9a; }
.biGo { border-radius: 999px; border: 1px solid rgba(239,230,210,.8); background: linear-gradient(180deg, #3a3a40, #16161a);
  color: #fff; font: 800 14px/1 Cinzel, Georgia, serif; padding: 11px 28px; cursor: pointer; letter-spacing: .1em; }
@media (max-height: 480px) {
  .biCard { padding: 12px 16px; }
  .biTitle { font-size: 18px; margin: 6px 0 8px; }
  .biList { font-size: 13px; gap: 5px; margin-bottom: 10px; }
}
`;

export default BeltIntro;

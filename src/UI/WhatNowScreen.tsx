// src/UI/WhatNowScreen.tsx
//
// v68 (27 agosto 2026) — pedido de Federico: pantalla real "WHAT NOW?"
// que reemplaza el botón placeholder de "Play again" (ver
// VictoryScreen.tsx) cuando termina champion.mp4. Instrucción explícita
// de Federico: la imagen de Uthingo es SOLO arte de personaje — nada de
// mapear zonas clicables sobre la imagen ("no debe tratar la imagen del
// personaje como un mapa de imagen con zonas clicables"). El menú
// (título, subtítulos, botones, enlaces) se construye acá como
// HTML/CSS/React real, separado de la imagen, para poder cambiar texto,
// enlaces o sonidos más adelante sin rehacer el arte.
//
// Mapeo pedido por Federico:
//   REINCARNATE     -> onPlayAgain (mismo reset que ya usaba el botón viejo)
//   SEE YOUR TRACE   -> abre el FinalVestigium (buildFinalVestigium, ver
//                       game/Vestigium.ts) en una vista propia adentro
//                       de esta misma pantalla. Visualmente el más
//                       prominente: el dedo de Uthingo lo señala.
//   ENTER CURVISM    -> www.federicogarcia.art (URL real, pasada por
//                       Federico) — se abre en pestaña nueva
//                       (rel="noopener noreferrer") por ser un sitio
//                       externo, sin abandonar la partida actual.
//   INVITE A PLAYER   -> navigator.share() con fallback a
//                       navigator.clipboard.writeText() (copiar
//                       enlace). No había ningún mecanismo de invitación
//                       por enlace en el repo, solo join-by-code manual
//                       (Lobby.tsx) — no se inventa infraestructura de
//                       backend nueva, se usan las APIs nativas del
//                       navegador.
import { useI18n } from "../i18n";
import { useState } from "react";
import uthingoImage from "../assets/intro/uthingo_what_now.webp";
import type { FinalVestigium } from "../game/Vestigium";
import { formatSeconds, timeObservations, type TimeTrace } from "../game/time/timeTrace";
import "./WhatNowScreen.css";
import { BeyondTheWheel } from "./BeyondTheWheel";
import { BeltTrace } from "./BeltTrace";

type Props = {
  finalVestigium: FinalVestigium;
  /** 11 dic 2026 — huella temporal del otro jugador, si se midió aquí. */
  rivalTime?: TimeTrace | null;
  onPlayAgain: () => void;
};

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function WhatNowScreen({ finalVestigium, rivalTime, onPlayAgain }: Props) {
  const { t } = useI18n();
  const [view, setView] = useState<"menu" | "trace">("menu");
  const [inviteStatus, setInviteStatus] = useState<"idle" | "copied">("idle");
  const [showBeyond, setShowBeyond] = useState(false);

  // 11 dic 2026 — huella temporal (src/game/time). Observa y pregunta; no
  // juzga ni puntúa. 23 dic 2026 — en las cintas es una carta que se abre.
  const timeSection = (
    <>
      {finalVestigium.time && finalVestigium.time.moves > 0 && (() => {
              const tt = finalVestigium.time;
              const consult = tt.voluntaryMs.bigHeadSchool + tt.voluntaryMs.mirror;
              const thinking = Object.values(tt.voluntaryMs).reduce((a, b) => a + b, 0);
              const notes = timeObservations(tt, rivalTime);
              return (
                <>
                  <div className="whatNowTimeTitle">{t("what.timeTitle")}</div>
                  <div className="whatNowTraceGrid">
                    {tt.moveMedianMs !== null && (
                      <div className="whatNowTraceRow">
                        <span className="whatNowTraceLabel">{t("what.pace")}</span>
                        <span className="whatNowTraceValue">{formatSeconds(tt.moveMedianMs)}</span>
                      </div>
                    )}
                    <div className="whatNowTraceRow">
                      <span className="whatNowTraceLabel">{t("what.thinking")}</span>
                      <span className="whatNowTraceValue">{formatDuration(thinking)}</span>
                    </div>
                    {consult >= 1000 && (
                      <div className="whatNowTraceRow">
                        <span className="whatNowTraceLabel">{t("what.bigHead")}</span>
                        <span className="whatNowTraceValue">{formatDuration(consult)}</span>
                      </div>
                    )}
                  </div>
                  {notes.length > 0 && (
                    <ul className="whatNowTimeNotes">
                      {notes.map((n) => (
                        <li key={n.key}>{t(n.key, n.vars)}</li>
                      ))}
                    </ul>
                  )}
                </>
              );
            })()}
    </>
  );

  const handleInvite = async () => {
    const shareData = {
      title: "Samsaragammon",
      text: "Want out of the Samsara wheel? Join me.",
      url: window.location.origin,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // El usuario canceló el share nativo, o no está disponible en
      // este navegador — cae al fallback de copiar el enlace.
    }
    try {
      await navigator.clipboard.writeText(shareData.url);
      setInviteStatus("copied");
      setTimeout(() => setInviteStatus("idle"), 2000);
    } catch {
      // clipboard también puede fallar (permisos, contexto no seguro).
      // No hay más fallback razonable — se deja como está, sin romper
      // la pantalla.
    }
  };

  if (showBeyond) return <BeyondTheWheel onBack={() => setShowBeyond(false)} />;

  return (
    <div className="whatNowOverlay">
      <div className="whatNowCharacter">
        <img
          src={uthingoImage}
          alt="Uthingo"
          className="whatNowCharacterImg"
        />
      </div>

      <div className="whatNowContent">
        {view === "menu" ? (
          <>
            <div className="whatNowHeader">{t("what.title")}</div>

            <div className="whatNowOptions">
              <button
                type="button"
                className="whatNowOption"
                onClick={onPlayAgain}
              >
                <span className="whatNowOptionTitle">{t("what.reincarnate")}</span>
                <span className="whatNowOptionSubtitle">
                  {t("what.reincarnateSub")}
                </span>
              </button>

              <button
                type="button"
                className="whatNowOption whatNowOptionPrimary"
                onClick={() => setView("trace")}
              >
                <span className="whatNowOptionTitle">{t("what.trace")}</span>
                <span className="whatNowOptionSubtitle">
                  {t("what.traceSub")}
                </span>
              </button>

              {/* 8 dic 2026 — antes ENTER CURVISM (enlace directo a
                  federicogarcia.art); ahora abre el Hub BEYOND THE WHEEL,
                  que incluye ese enlace en su puerta "The Curvist World". */}
              <button
                type="button"
                className="whatNowOption"
                onClick={() => setShowBeyond(true)}
              >
                <span className="whatNowOptionTitle">{t("what.beyond")}</span>
                <span className="whatNowOptionSubtitle">
                  {t("what.beyondSub")}
                </span>
              </button>
            </div>

            <div className="whatNowFooter">
              <div className="whatNowFooterLine">
                YOU GOT OUT. WHO'S NEXT?
              </div>
              <button
                type="button"
                className="whatNowInviteButton"
                onClick={handleInvite}
              >
                {inviteStatus === "copied" ? "LINK COPIED" : "INVITE A PLAYER"}
              </button>
            </div>
          </>
        ) : (
          <div className="whatNowTrace">
            {finalVestigium.insight ? (
              <BeltTrace
                fv={finalVestigium}
                insight={finalVestigium.insight}
                duration={formatDuration(finalVestigium.durationMs)}
                timeSection={timeSection}
              />
            ) : (
            <>
            <div className="whatNowHeader">{t("what.traceTitle")}</div>

            <div className="whatNowTraceGrid">
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.result")}</span>
                <span className="whatNowTraceValue">
                  {finalVestigium.result === "nirvano"
                    ? t("what.nirvana")
                    : t("what.notReached")}
                </span>
              </div>
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.rolls")}</span>
                <span className="whatNowTraceValue">
                  {finalVestigium.rolls}
                </span>
              </div>
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.captures")}</span>
                <span className="whatNowTraceValue">
                  {finalVestigium.captures}
                </span>
              </div>
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.nidanas")}</span>
                <span className="whatNowTraceValue">
                  {finalVestigium.nidanasActivated}
                </span>
              </div>
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.mara")}</span>
                <span className="whatNowTraceValue">
                  {finalVestigium.maraVisits}
                </span>
              </div>
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.humans")}</span>
                <span className="whatNowTraceValue">
                  {finalVestigium.avatarsInHumans}/6
                </span>
              </div>
              <div className="whatNowTraceRow">
                <span className="whatNowTraceLabel">{t("what.duration")}</span>
                <span className="whatNowTraceValue">
                  {formatDuration(finalVestigium.durationMs)}
                </span>
              </div>
            </div>

            {timeSection}
            </>
            )}

            <button
              type="button"
              className="whatNowBackButton"
              onClick={() => setView("menu")}
            >
              {t("what.back")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default WhatNowScreen;

// src/UI/VictoryScreen.tsx
// v34 (12 agosto 2026) — hueco real confirmado: state.winner ya se
// calculaba correctamente (checkNirvana, reducer.ts) pero ningún lugar
// de la interfaz lo leía — el jugador podía cumplir la condición real
// de victoria sin que el juego se lo dijera nunca. Esta pantalla es
// puramente de interfaz: no toca la regla de victoria, el reducer, ni
// checkNirvana — solo reacciona a un valor que ya existía.
// v68 (27 agosto 2026) — pedido de Federico: quitado el cartel negro
// ("Nirvana reached" / "X has completed the cycle") — en su lugar se
// reproduce el video de cierre que produjo (champion.mp4, contrapunto
// de genesis_dados.mp4: "ya pusimos el genesis... este es el
// apocalipsis"). Reutiliza el mismo patrón visual y de mute/unmute que
// ya usan los videos de entrada de Avatar (.realmIntroOverlay/
// .realmIntroVideo, ver overlays.css y activeRealmIntro en App.tsx) en
// vez de inventar uno nuevo.
// v68b (27 agosto 2026) — llegó el "cartel" real: cuando el video
// termina ya no se muestra un botón placeholder, se muestra el menú
// "WHAT NOW?" (ver WhatNowScreen.tsx) con Uthingo señalando las
// opciones. `winner` sigue en Props porque GameShell lo usa como
// gatillo de montaje ({state.winner && <VictoryScreen winner={...} />})
// — el resultado a MOSTRAR ya viene resuelto adentro de
// `finalVestigium` (buildFinalVestigium ya sabe cuál jugador ganó).
// v69 (27 agosto 2026) — BUG real reportado por Federico: el video de
// cierre salía "extremadamente grande, fuera de pantalla" y el menú
// WHAT NOW? "no se ve enmarcado en pantalla". Causa: <VictoryScreen>
// se monta desde GameShell.tsx, ADENTRO de <div className="samsaraScene">
// (ver GameShell.tsx ~línea 1039) — esa clase tiene su propio
// transform: scale(...) (ver layout.css) para escalar el "tablero
// virtual" de 1100x620 al viewport real. Cualquier ancestro con
// transform se vuelve el "containing block" de sus descendientes
// position:fixed (spec CSS) — por eso .realmIntroOverlay (inset:0,
// 100vw/100dvh) dejaba de anclarse a la pantalla real y quedaba
// recortado por el overflow:hidden de .samsaraScene, encogido/
// desplazado adentro de esa caja de 1100x620 en vez de cubrir toda la
// ventana. Los OTROS videos de entrada de Avatar (activeRealmIntro,
// App.tsx ~línea 1003) usan las mismas clases pero se montan fuera de
// .samsaraScene (directo bajo <ErrorBoundary> en App.tsx) — por eso a
// esos nunca les pasó esto. Fix: createPortal saca el DOM de
// VictoryScreen (video + WhatNowScreen) fuera del árbol de
// v-nirvana-exit (6 dic 2026) — pedido de Federico: el video de cierre
// pasa a ser nirvana_exit.mp4 (Buda DJ señala la luna → la luna se
// traga la pintura → el proceso pictórico retrocede → maderas →
// estrella → silencio → negro). champion.mp4 NO se borra, solo deja de
// usarse acá. Tres cambios de comportamiento, ninguno toca reglas:
//   1) Intenta arrancar CON sonido (el jugador ya interactuó durante
//      toda la partida, así que la mayoría de navegadores lo permiten).
//      Si el navegador lo rechaza, cae a mudo y deja el botón 🔇/🔊.
//   2) Un toque en cualquier parte del video lo salta y va directo a
//      "¿Y AHORA?" (el botón de sonido no cuenta como toque de salto).
//   3) Si el video no carga (p. ej. DuckDuckGo sin audio/video), no se
//      queda la pantalla colgada: pasa directo a "¿Y AHORA?".
import { useI18n } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import exitVideo from "../assets/video/nirvana_exit.mp4";
import type { PlayerId } from "../game/types";
import type { FinalVestigium } from "../game/Vestigium";
import type { TimeTrace } from "../game/time/timeTrace";
import { WhatNowScreen } from "./WhatNowScreen";
import { ChampionParty } from "./ChampionParty";

type Props = {
  winner: PlayerId;
  finalVestigium: FinalVestigium;
  /** 11 dic 2026 — huella temporal del otro jugador, si se midió en este dispositivo. */
  rivalTime?: TimeTrace | null;
  onPlayAgain: () => void;
};

export function VictoryScreen(props: Props) {
  const [videoEnded, setVideoEnded] = useState(false);
  // 8 dic 2026 — entre el video y «¿Y AHORA?» va la fiesta del campeón.
  const [partyDone, setPartyDone] = useState(false);
  // 23 dic 2026 — en las cintas, «Blancas salen del Samsara» confundía (Federico
  // creyó que había ganado Margot): se nombra al Avatar y se dice quién eres.
  const { t } = useI18n();
  const ins = props.finalVestigium?.insight;
  const cap = (b?: string) => (b ? b.charAt(0).toUpperCase() + b.slice(1) : "");
  const beltWinnerLabel = ins
    ? props.finalVestigium?.result === "nirvano"
      ? t("victory.beltYou", { name: cap(ins.belt) })
      : t("victory.beltRival", { name: cap(ins.rivalBelt) || "?" })
    : null;
  const [muted, setMuted] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      // Autoplay con sonido rechazado: reintenta en mudo.
      v.muted = true;
      setMuted(true);
      // 7 dic 2026 — en el iPhone de Federico (modo ahorro de batería o
      // sin toque previo) iOS no deja arrancar ni en mudo: antes se
      // saltaba el video y salía directo «¿Y AHORA?». Ahora se queda en
      // el primer fotograma con un ▶ grande: un toque y se ve.
      v.play().catch(() => setNeedsTap(true));
    });
  }, []);

  return createPortal(
    <div className="realmIntroOverlay" style={{ pointerEvents: "auto" }}>
      {!videoEnded && (
        <video
          ref={videoRef}
          className="realmIntroVideo"
          src={exitVideo}
          playsInline
          preload="auto"
          muted={muted}
          onEnded={() => setVideoEnded(true)}
          onError={() => setVideoEnded(true)}
          onClick={() => {
            if (needsTap) return;
            videoRef.current?.pause();
            setVideoEnded(true);
          }}
          style={{ cursor: "pointer" }}
        />
      )}

      {!videoEnded && needsTap && (
        <button
          type="button"
          aria-label="▶"
          onClick={(e) => {
            e.stopPropagation();
            const v = videoRef.current;
            if (!v) return;
            v.muted = false;
            setMuted(false);
            setNeedsTap(false);
            v.play().catch(() => {
              v.muted = true;
              setMuted(true);
              v.play().catch(() => setVideoEnded(true));
            });
          }}
          style={{
            position: "absolute",
            inset: 0,
            margin: "auto",
            width: 110,
            height: 110,
            borderRadius: "50%",
            border: "2px solid rgba(255,233,168,0.85)",
            background: "rgba(0,0,0,0.55)",
            color: "#ffe9a8",
            fontSize: 48,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            zIndex: 1000001,
            pointerEvents: "auto",
            paddingLeft: 8,
          }}
        >
          ▶
        </button>
      )}

      {!videoEnded && muted && !needsTap && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const v = videoRef.current;
            if (v) {
              v.muted = false;
              v.play().catch(() => {});
            }
            setMuted(false);
          }}
          aria-label="Activar sonido"
          title="Activar sonido"
          style={{
            position: "absolute",
            right: 20,
            bottom: 20,
            width: 72,
            height: 72,
            borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.7)",
            background: "rgba(0,0,0,0.55)",
            color: "#fff",
            fontSize: 36,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            backdropFilter: "blur(2px)",
            zIndex: 1000000,
            pointerEvents: "auto",
          }}
        >
          🔇
        </button>
      )}

      {videoEnded && !partyDone && (
        <ChampionParty winner={props.winner} winnerLabel={beltWinnerLabel} onDone={() => setPartyDone(true)} />
      )}

      {videoEnded && partyDone && (
        <WhatNowScreen
          finalVestigium={props.finalVestigium}
          rivalTime={props.rivalTime}
          onPlayAgain={props.onPlayAgain}
        />
      )}
    </div>,
    document.body
  );
}

export default VictoryScreen;

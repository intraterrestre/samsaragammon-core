import "./fandango.css";
import { useI18n } from "../i18n";
import karmaChatFandango from "./karma-chat-fandango.webp";

// v72 (28 agosto 2026) — pedido de Federico: activar Fandango de
// verdad. onClick ya no es un console.log stub — abre la ventana real
// (FandangoWindow, montada en GameShell.tsx junto a LedgerModal). Se
// quitó el onDoubleClick: un solo click ahora hace lo que antes hacía
// el doble click ("Open Fandango Chat"), no hace falta el paso extra.
//
// v74 (28 agosto 2026) — pedido de Federico: "no abriría Fandango
// automáticamente [...] pero cuando aparezca un link propio o una
// Nidana rival que necesitas, el logo hace un pequeño pulso". Se
// agrega hasNotification — GameShell.tsx ya calcula si
// computeOwnLinks/computeRivalOpportunities tienen algo para el
// jugador actual (mismas funciones que usa FandangoWindow) y lo pasa
// acá. Solo cambia el ícono; la ventana sigue abriéndose nada más que
// con el click, nunca sola.
//
// v75 (28 agosto 2026) — pedido de Federico: el punto solo no llamaba
// suficiente la atención — "ponle un efecto de vibración o pulsación
// o de latido [...] junto con ese sonido" (spray.mp3, ver
// fandangoSprayAudio en GameShell.tsx). Se agrega la clase
// fandangoImagePulsing sobre la imagen misma (latido en bucle vía
// CSS, ver fandango.css) mientras hasNotification siga en true; el
// sonido en sí suena una sola vez, en el flanco, desde GameShell.
//
// 8 dic 2026 — pedido de Federico: mientras suena el timbre CALLING
// NIDANAS (llamada del 666, después del spray), una flecha luminosa al
// lado de la foto señala de dónde viene el llamado (ringing).
type Props = {
  onOpen: () => void;
  hasNotification: boolean;
  ringing?: boolean;
};

export function FandangoKarma({ onOpen, hasNotification, ringing = false }: Props) {
  const { t } = useI18n();
  return (
    <div className="fandangoRoot" onClick={onOpen}>
      <img
        src={karmaChatFandango}
        alt="Karma Chat Fandango"
        className={
          hasNotification ? "fandangoImage fandangoImagePulsing" : "fandangoImage"
        }
      />

      {hasNotification && <span className="fandangoPulseDot" aria-hidden="true" />}

      {ringing && (
        <svg className="fandangoCallArrow" viewBox="0 0 120 60" aria-hidden="true">
          <path d="M8 30 L46 6 L46 20 L112 20 L112 40 L46 40 L46 54 Z" />
        </svg>
      )}

      <div className="fandangoTooltip">
        <strong>CHAT FANDANGO™</strong>

        <div className="fandangoText">
          {t("fan.subtitle")}
        </div>
      </div>
    </div>
  );
}
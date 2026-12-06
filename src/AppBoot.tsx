import { useState } from "react";
import App from "./App";
import Intro from "./UI/Intro";
import FinalTestPreview from "./UI/FinalTestPreview";

// 16 nov 2026 — quien llega con un enlace de invitación (?partida=CÓDIGO)
// entra directo a la partida: sin la intro de la rueda ni el video.
const hasInvite =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("partida");

// 6 dic 2026 — atajo de pruebas: ?final=prueba muestra solo el cierre
// de Nirvana (ver FinalTestPreview.tsx). Sin el parámetro, nada cambia.
const isFinalTest =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("final") === "prueba";

export default function AppBoot() {
  const [showIntro, setShowIntro] = useState(!hasInvite);

  if (isFinalTest) return <FinalTestPreview />;

  return showIntro ? (
    <Intro onEnd={() => setShowIntro(false)} />
  ) : (
    <App />
  );
}

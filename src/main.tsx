// Antes que nada: registra los sonidos para desbloquearlos en el iPad.
import "./UI/audioUnlock";
import "./UI/diagLog";
import ReactDOM from "react-dom/client";
import AppBoot from "./AppBoot";
import "./index.css";
import { startUpdateCheck } from "./UI/updateCheck";
import { migrateStoredTimes } from "./game/vestigiumMigration";
import { syncTraces } from "./game/persistence/trace";
import { vault } from "./game/persistence/vault";

// 30 dic 2026 — quita las horas de lo ya guardado, antes de que nadie lo lea.
try {
  migrateStoredTimes(window.localStorage);
} catch {
  // Sin almacenamiento: no hay nada que limpiar.
}
// 30 dic 2026 — Fase 2: los Vestigia y contadores pasan a la bóveda (IndexedDB).
void syncTraces(vault);

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

ReactDOM.createRoot(rootElement).render(
  <AppBoot />
);

// Solo registramos el service worker en producción. En desarrollo (npm run
// dev) el SW se queda "pegado" en el móvil y sigue sirviendo la versión
// vieja cacheada aunque el código cambie y se refresque la página.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// 21 nov 2026 — aviso "Hay una versión nueva · Actualizar" (app web).
if (import.meta.env.PROD) startUpdateCheck();
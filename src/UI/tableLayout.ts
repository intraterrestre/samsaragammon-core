// src/UI/tableLayout.ts — 30 dic 2026, MESA DE MÓVIL.
//
// Federico, jugando en su iPhone 12: «casi no distingo una cosa de otra o qué
// decisión es mejor». La escena completa (Mara + luna + rueda) deja las fichas
// en unos 26 puntos; un dedo necesita unos 44. En el móvil apaisado, mientras
// se juega, la rueda ocupa todo el alto a la derecha y las decisiones salen en
// grande a la izquierda, una cada vez: Avatar → Veneno → destino.
//
// Solo presentación: no toca reglas ni estado. En pantallas grandes, en las
// cintas (que ya tienen su lupa) y fuera de la partida, la pintura se ve entera
// como siempre.
import React from "react";

/** Medidas de la escena (ver layout.css y geometry.ts). */
const SCENE_CX = 550;
const RING_CX = 772;
/** Radio que ocupan las casillas con sus fichas, en unidades de escena. */
const WHEEL_R = 296;
const MARGIN = 5;

export type TableLayout = {
  /** Escala de la escena. */
  scale: number;
  /** Cuánto se desplaza la escena hacia la derecha (px). */
  dx: number;
  /** Borde derecho del panel de decisiones (px desde la izquierda). */
  panelRight: number;
};

export function fitsPhoneTable(w: number, h: number): boolean {
  return w > h && h < 500 && w >= 560;
}

export function phoneTableLayout(w: number, h: number, safeRight = 0): TableLayout {
  // La rueda es redonda: donde está el notch (a media altura) es donde más
  // sobresale, así que se respeta casi todo su margen.
  const right = Math.max(MARGIN, safeRight - 10);
  // El panel necesita sitio: la rueda nunca pasa del 58 % del ancho.
  const scale = Math.min((h - MARGIN * 2) / (WHEEL_R * 2), (w * 0.58) / (WHEEL_R * 2));
  const r = WHEEL_R * scale;
  const cx = w - right - r;
  return { scale, dx: cx - w / 2 - scale * (RING_CX - SCENE_CX), panelRight: cx - r };
}

/**
 * ?mesa=no la apaga y ?mesa=si la vuelve a poner; se recuerda en este aparato,
 * para poder comparar las dos pantallas.
 */
export function readTablePref(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get("mesa");
    if (q === "no" || q === "si") localStorage.setItem("samsara.mesa", q);
    return localStorage.getItem("samsara.mesa") !== "no";
  } catch {
    return true;
  }
}

function safeInset(side: "left" | "right"): number {
  try {
    const probe = document.createElement("div");
    probe.style.cssText = `position:fixed;visibility:hidden;width:env(safe-area-inset-${side},0px)`;
    document.body.appendChild(probe);
    const v = probe.getBoundingClientRect().width;
    probe.remove();
    return v;
  } catch {
    return 0;
  }
}

/** Distribución vigente, o null si toca la pantalla de siempre. */
export function usePhoneTable(allowed: boolean): TableLayout | null {
  const [pref] = React.useState(readTablePref);
  const [layout, setLayout] = React.useState<TableLayout | null>(null);
  const on = allowed && pref;
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const next = on && fitsPhoneTable(w, h) ? phoneTableLayout(w, h, safeInset("right")) : null;
      root.classList.toggle("mesaMovil", !!next);
      if (next) {
        root.style.setProperty("--mesa-scale", String(next.scale));
        root.style.setProperty("--mesa-dx", `${next.dx}px`);
        root.style.setProperty("--mesa-panel", `${next.panelRight}px`);
      }
      setLayout(next);
    };
    apply();
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      window.removeEventListener("resize", apply);
      window.removeEventListener("orientationchange", apply);
      root.classList.remove("mesaMovil");
    };
  }, [on]);
  return layout;
}

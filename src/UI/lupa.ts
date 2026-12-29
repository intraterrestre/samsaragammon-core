// 29 dic 2026 — LUPA DE JUGADA (pedido de Federico, iPhone 12 apaisado).
//
// «Perspectiva contemplativa / perspectiva de acción»: cuando el jugador
// elige un Avatar, la rueda se acerca para encuadrar la ficha y TODOS sus
// destinos legales; al elegir destino vuelve a la vista completa ANTES de
// que la ficha se mueva. Es solo presentación: no toca el motor, las
// reglas ni el estado de la partida.
//
// Cálculo puro (sin React) para poder probarlo. Coordenadas:
//  - "ring": dentro de .ringWrap (520×520, ver geometry.ts).
//  - "scene": dentro de .samsaraScene (1100×620). .ringWrap está en
//    left 512, top 50 y ya lleva scale(1.12) con origen en su centro.

import { CELL, RING_SIZE, piecePosition } from "./geometry";

export const RING_LEFT = 512;
export const RING_TOP = 50;
export const RING_BASE_SCALE = 1.12;

/** Zona de la escena donde se encuadra la jugada: a la derecha de los dados. */
export const LUPA_REGION = { x0: 400, y0: 8, x1: 1092, y1: 612 };

/** Margen alrededor de cada ficha (etiquetas de Veneno, ⚠️ encima, sombras). */
const PAD = 52;

/** Superficie táctil mínima recomendada (px CSS de pantalla). */
export const TOUCH_TARGET = 44;

export type LupaFrame = { k: number; tx: number; ty: number };

/** Centro de una casilla en coordenadas del anillo. */
export function cellCenter(pos: number, trackSize: number) {
  const s = piecePosition(pos, trackSize);
  return { x: (s.left as number) + CELL / 2, y: (s.top as number) + CELL / 2 };
}

/**
 * Encuadre para un conjunto de casillas. Devuelve null cuando acercar no
 * ayuda (la jugada ya se ve casi igual de grande que en la vista completa).
 *  - k: escala total del anillo (incluye el 1.12 de siempre).
 *  - tx, ty: traslación del anillo (px de escena), con origen en su centro.
 *
 * El acercamiento es dinámico: el mayor que encuadra todos los destinos,
 * sin pasar de lo necesario para que una casilla mida ~44 px en pantalla
 * (con un poco de holgura) ni de 3×.
 */
export function computeLupaFrame(
  positions: number[],
  trackSize: number,
  sceneScale: number,
): LupaFrame | null {
  if (!positions.length || !(sceneScale > 0)) return null;
  const pts = positions.map((p) => cellCenter(p, trackSize));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs) - PAD;
  const maxX = Math.max(...xs) + PAD;
  const minY = Math.min(...ys) - PAD;
  const maxY = Math.max(...ys) + PAD;
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const rw = LUPA_REGION.x1 - LUPA_REGION.x0;
  const rh = LUPA_REGION.y1 - LUPA_REGION.y0;
  const fit = Math.min(rw / bw, rh / bh);
  // Escala con la que una casilla llega a ~44 px en pantalla, +25 % de holgura.
  const enough = (TOUCH_TARGET / (CELL * sceneScale)) * 1.25;
  const k = Math.min(fit, Math.max(RING_BASE_SCALE, enough), 3);
  if (k < RING_BASE_SCALE * 1.08) return null;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const half = RING_SIZE / 2;
  const Rx = (LUPA_REGION.x0 + LUPA_REGION.x1) / 2;
  const Ry = (LUPA_REGION.y0 + LUPA_REGION.y1) / 2;
  return {
    k,
    tx: Rx - RING_LEFT - half - k * (cx - half),
    ty: Ry - RING_TOP - half - k * (cy - half),
  };
}

/** Punto del anillo → punto de la escena, con un encuadre dado (para pruebas). */
export function ringToScene(x: number, y: number, f: LupaFrame) {
  const half = RING_SIZE / 2;
  return { x: RING_LEFT + half + f.tx + f.k * (x - half), y: RING_TOP + half + f.ty + f.k * (y - half) };
}

// ---- Preferencia del jugador (interruptor) --------------------------------

const KEY = "samsara.lupa";

/** Por defecto: encendida en pantallas bajas (móvil apaisado), apagada en las demás. */
export function defaultLupaOn(): boolean {
  try {
    return Math.min(window.innerWidth, window.innerHeight) < 500;
  } catch {
    return false;
  }
}

export function readLupaPref(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "1") return true;
    if (v === "0") return false;
  } catch {
    /* sin almacenamiento: valor por defecto */
  }
  return defaultLupaOn();
}

export function writeLupaPref(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* sin almacenamiento: solo dura esta partida */
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Escala actual de la escena (la pone GameShell en --scene-scale). */
export function currentSceneScale(): number {
  try {
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--scene-scale"));
    return v > 0 ? v : 0.85;
  } catch {
    return 0.85;
  }
}

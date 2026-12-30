// src/UI/RebornHint.tsx — 8 dic 2026, playtest de Federico: «regresa una
// ficha de Mara y el cartel dice que debe ser esa la que debes mover, y no
// la consigo porque está tapada por el cartel». El aviso ya no va en el
// centro, sobre el tablero: va más grande, encima de la cara de Mara (de
// donde vuelve la ficha), con una flecha luminosa que señala el Avatar que
// regresó y un aro que late a su alrededor. No captura toques: la ficha se
// puede tocar a través de la flecha.
import React from "react";
import { createPortal } from "react-dom";
import "./asianFx.css";
import type { PlayerId, RealmPieceKind } from "../game/types";

type Props = {
  player: PlayerId;
  kind: RealmPieceKind;
  text: string;
};

type Geo = {
  box: { left: number; top: number; width: number };
  target: { x: number; y: number; r: number } | null;
};

/**
 * 30 dic 2026 — Federico (iPhone): «Margot llegó pero no la veo, es posible que
 * el cartel la esté tapando». En las casillas 5-9 la ficha queda junto a Mara.
 * El cartel se estrecha hasta dejarla libre.
 */
export function clearOfTarget(left: number, width: number, target: { x: number; r: number } | null): number {
  if (!target || target.x - target.r > left + width + 12) return width;
  return Math.max(120, target.x - target.r - 12 - left);
}

function measure(player: PlayerId, kind: RealmPieceKind): Geo {
  // La cara de Mara ocupa el tercio izquierdo de la pintura; encima de los
  // ojos queda la zona clara del papel: ahí va el cartel.
  const scene = document.querySelector(".samsaraScene") as HTMLElement | null;
  const sr = scene?.getBoundingClientRect();
  const vw = window.innerWidth;
  const width = sr ? Math.min(Math.max(sr.width * 0.36, 230), vw - 24) : Math.min(320, vw - 24);
  const left = sr ? Math.max(12, sr.left + sr.width * 0.03) : 12;
  const top = sr ? Math.max(8, sr.top + sr.height * 0.12) : 90;
  const token = document.querySelector(
    `.realmPieceToken.realmPiece-${kind}.realmPiece${player}`
  ) as HTMLElement | null;
  const t = token?.getBoundingClientRect();
  const target = t && t.width > 0 ? { x: t.left + t.width / 2, y: t.top + t.height / 2, r: Math.max(t.width, t.height) / 2 + 8 } : null;
  return { box: { left, top, width: clearOfTarget(left, width, target) }, target };
}

export function RebornHint({ player, kind, text }: Props) {
  const [geo, setGeo] = React.useState<Geo>(() => measure(player, kind));
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const [boxH, setBoxH] = React.useState(60);

  React.useLayoutEffect(() => {
    let raf = 0;
    const update = () => {
      setGeo(measure(player, kind));
      if (boxRef.current) setBoxH(boxRef.current.offsetHeight);
    };
    update();
    // Las fichas se animan y el tablero cambia de escala al girar o
    // redimensionar: se vuelve a medir un par de veces por segundo.
    const id = window.setInterval(update, 400);
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [player, kind]);

  const { box, target } = geo;
  // La flecha sale del borde inferior del cartel, del lado de la ficha.
  let path: string | null = null;
  let head: string | null = null;
  if (target) {
    const sx = Math.max(box.left + 30, Math.min(target.x, box.left + box.width - 30));
    const sy = box.top + boxH - 4;
    const ex = target.x;
    const ey = target.y - target.r - 4;
    const dx = ex - sx;
    const dy = ey - sy;
    const len = Math.hypot(dx, dy) || 1;
    // curva suave
    const cx = (sx + ex) / 2 + (-dy / len) * Math.min(80, len * 0.25);
    const cy = (sy + ey) / 2 + (dx / len) * Math.min(80, len * 0.25);
    path = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
    // punta: orientada según la tangente al final de la curva
    const tx = ex - cx;
    const ty = ey - cy;
    const tl = Math.hypot(tx, ty) || 1;
    const ux = tx / tl;
    const uy = ty / tl;
    const s = 16;
    head = `M ${ex} ${ey} L ${ex - ux * s - uy * s * 0.6} ${ey - uy * s + ux * s * 0.6} L ${ex - ux * s + uy * s * 0.6} ${ey - uy * s - ux * s * 0.6} Z`;
  }

  return createPortal(
    <div className="rebornHintRoot" aria-live="polite">
      <svg className="rebornHintArrow" width="100%" height="100%">
        {target && <circle className="rebornHintRing" cx={target.x} cy={target.y} r={target.r} />}
        {path && <path className="rebornHintLine" d={path} />}
        {head && <path className="rebornHintHead" d={head} />}
      </svg>
      <div
        ref={boxRef}
        className="rebornHintBox"
        style={{ left: box.left, top: box.top, width: box.width }}
      >
        {text}
      </div>
    </div>,
    document.body
  );
}

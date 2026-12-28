// src/UI/RealmWheel.tsx
// 28 dic 2026 — Federico: «dice que lleve las fichas a Humanos… ni yo
// entiendo eso. Ponle a una rueda los nombres de cada color». Rueda de los
// seis reinos con su color, su nombre y su Avatar, en la misma posición que
// en la pintura (casilla 0 abajo, sube por la izquierda). El reino de la
// meta brilla y dice META; la salida de cada jugador lleva un punto.
import { useState } from "react";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/en";

type Zone = "ASURA" | "DEVA" | "PRETA" | "NARAKA" | "ANIMAL" | "HUMAN";
const ZONES: { z: Zone; first: number; fill: string; ink: string; key: string }[] = [
  { z: "ASURA", first: 1, fill: "#c9312c", ink: "#fff", key: "rojo" },
  { z: "DEVA", first: 5, fill: "#eeeae0", ink: "#1a1a1a", key: "blanco" },
  { z: "PRETA", first: 9, fill: "#1c1c1f", ink: "#fff", key: "negro" },
  { z: "NARAKA", first: 13, fill: "#7b2fa3", ink: "#fff", key: "morado" },
  { z: "ANIMAL", first: 17, fill: "#e8c62c", ink: "#1a1a1a", key: "amarillo" },
  { z: "HUMAN", first: 21, fill: "#2a58c9", ink: "#fff", key: "azul" },
];

const R = 100, R0 = 36;
const ang = (pos: number) => ((pos * 15 + 90) * Math.PI) / 180; // como la rueda pintada
const pt = (pos: number, r: number) => [R + r * Math.cos(ang(pos)), R + r * Math.sin(ang(pos))];

function wedge(fromPos: number, toPos: number) {
  const [x1, y1] = pt(fromPos, R - 2), [x2, y2] = pt(toPos, R - 2);
  const [x3, y3] = pt(toPos, R0), [x4, y4] = pt(fromPos, R0);
  return `M${x1},${y1} A${R - 2},${R - 2} 0 0 1 ${x2},${y2} L${x3},${y3} A${R0},${R0} 0 0 0 ${x4},${y4} Z`;
}

// 28 dic 2026 — Federico: «la gente que no sabe de budismo es mucha». Al tocar
// un color, una línea en palabras de calle dice qué es ese reino (borrador
// para que Federico lo corrija jugando).
export function RealmWheel({ goal, starts }: { goal: Zone; starts?: { pos: number; light: boolean }[] }) {
  const { t } = useI18n();
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div className="realmWheelWrap">
    <svg className="realmWheel" viewBox="-18 -12 236 224" role="img" aria-label={t("wheel.aria")}>
      {ZONES.map(({ z, first, fill, ink, key }) => {
        const isGoal = z === goal;
        const mid = first + 1.5;
        const [lx, ly] = pt(mid, (R + R0) / 2);
        return (
          <g key={z} className="rwSector" onClick={() => setSel(sel === key ? null : key)}>
            <path
              d={wedge(first - 0.5, first + 3.5)}
              fill={fill}
              stroke={isGoal ? "#f5d76e" : "rgba(0,0,0,.55)"}
              strokeWidth={isGoal ? 5 : 1.5}
              opacity={isGoal ? 1 : 0.8}
            />
            <text x={lx} y={ly - 4} textAnchor="middle" fill={ink} className="rwName">
              {t(`wheel.${key}` as MessageKey)}
            </text>
            <text x={lx} y={ly + 9} textAnchor="middle" fill={ink} className="rwSub">
              {isGoal ? t("wheel.goal") : t(`wheel.${key}.who` as MessageKey)}
            </text>
          </g>
        );
      })}
      {starts?.map((s, i) => {
        const [x, y] = pt(s.pos, R0 - 9);
        return <circle key={i} cx={x} cy={y} r={5} fill={s.light ? "#fbf6ea" : "#111"} stroke="#f5d76e" strokeWidth={1.5} />;
      })}
      <text x={R} y={R + 4} textAnchor="middle" className="rwCenter">
        {t("wheel.center")}
      </text>
    </svg>
    <div className="rwMeaning">{sel ? t(`wheel.${sel}.means` as MessageKey) : t("wheel.tapHint")}</div>
    </div>
  );
}

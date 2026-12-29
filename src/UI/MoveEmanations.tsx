import type { MoveOption, PieceKind, PlayerId } from "../game/types";
import type { MoveHint } from "../game/moveHints";
import { piecePosition, RING_SIZE } from "./geometry";

type Props = {
  options: MoveOption[];
  player: PlayerId;
  trackSize: number;
  selectedPiece: PieceKind;
  onChoose: (option: MoveOption, allOptions: MoveOption[]) => void;
  onHoverOption?: (option: MoveOption | null) => void;
  /**
   * 23 dic 2026 — casilla actual del Avatar elegido. En Fase 2 el Avatar sale
   * DESDE su Veneno (el Cochino): las líneas nacen en el Cochino, no en la
   * ficha que tocaste, y Federico creía que «no salían». Si son distintas se
   * dibuja un enlace punteado Avatar → Cochino.
   */
  avatarPos?: number | null;
  /** Líneas más gruesas y brillantes (cintas). */
  bold?: boolean;
  /** 23 dic 2026 — símbolo en cada destino: ⚔️ come, 🛡️ pareja, ⚠️ peligro. */
  hints?: Map<MoveOption, MoveHint>;
  /** 25 dic 2026 — vista previa por Veneno: color fijo y emoji junto al destino. */
  colorOverride?: string;
  tag?: string;
  /** 29 dic 2026 — la lupa de jugada ya acerca la rueda. */
  zoomed?: boolean;
};

const HINT_ICON: Record<Exclude<MoveHint, null>, string> = { capture: "⚔️", pair: "🛡️", danger: "⚠️" };

function meaningColor(meaning: MoveOption["meaning"]) {
  if (!meaning) return "rgba(0, 220, 120, 0.75)";

  switch (meaning) {
    case "IMPACT":
      return "rgba(255, 60, 60, 1)";
    case "RISK":
      return "rgba(255, 170, 0, 1)";
    case "PROGRESS":
      return "rgba(0, 220, 120, 1)";
    case "SAFE":
      return "rgba(80, 180, 255, 0.9)";
    case "SAME":
      return "rgba(255, 255, 255, 0.9)";
    default:
      return "rgba(0, 220, 120, 0.75)";
  }
}

function choiceDash(choice: MoveOption["choice"]) {
  switch (choice) {
    case "A":
      return "";
    case "B":
      return "6 4";
    case "AB":
      return "";
    case "ECO":
      return "2 3";
    default:
      return "";
  }
}

function choiceWidth(choice: MoveOption["choice"]) {
  switch (choice) {
    case "AB":
      return 4;
    case "ECO":
      return 2.5;
    default:
      return 3;
  }
}

function buildCurve(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bend = 0.18
) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  const dx = x2 - x1;
  const dy = y2 - y1;

  const nx = -dy;
  const ny = dx;

  const len = Math.max(1, Math.hypot(nx, ny));
  const ux = nx / len;
  const uy = ny / len;

  const dist = Math.hypot(dx, dy);
  const strength = dist * bend;

  const cx = mx + ux * strength;
  const cy = my + uy * strength;

  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

// 29 dic 2026 — pantallas pequeñas (iPhone apaisado): el tablero se ve a ~la mitad.
const SMALL = (() => {
  try {
    return Math.min(window.innerWidth, window.innerHeight) < 500;
  } catch {
    return false;
  }
})();

export function MoveEmanations({
  options,
  player,
  trackSize,
  selectedPiece,
  onChoose,
  onHoverOption,
  avatarPos = null,
  bold = false,
  hints,
  colorOverride,
  tag,
  zoomed = false,
}: Props) {
  const filteredOptions = options.filter(
    (opt) => opt.pieceKind === selectedPiece
  );

  if (!filteredOptions.length) return null;

  const animationStyles = `
    @keyframes emanationFade {
      from { opacity: 0; }
      to { opacity: 0.92; }
    }

    @keyframes emanationPulse {
      0% { opacity: 0.72; }
      50% { opacity: 1; }
      100% { opacity: 0.72; }
    }

@keyframes emanationDot {
  0% {
    transform: scale(0.96);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.08);
    opacity: 0.9;
  }
  100% {
    transform: scale(0.96);
    opacity: 0.6;
  }
}
  `;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        width: RING_SIZE,
        height: RING_SIZE,
        pointerEvents: "none",
        zIndex: 32,
      }}
    >
      <style>{animationStyles}</style>

      <svg
        width={RING_SIZE}
        height={RING_SIZE}
        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
        style={{
          position: "absolute",
          inset: 0,
          overflow: "visible",
          pointerEvents: "none",
        }}
      >
        {avatarPos != null && avatarPos >= 0 && filteredOptions[0] && avatarPos !== filteredOptions[0].fromPos && (() => {
          const a = piecePosition(avatarPos, trackSize);
          const v = piecePosition(filteredOptions[0].fromPos, trackSize);
          return (
            <path
              d={buildCurve((a.left as number) + 18, (a.top as number) + 18, (v.left as number) + 18, (v.top as number) + 18, 0.1)}
              fill="none"
              stroke="rgba(255,255,255,0.95)"
              strokeWidth={3}
              strokeDasharray="3 6"
              strokeLinecap="round"
              style={{ pointerEvents: "none", filter: "drop-shadow(0 0 4px rgba(0,0,0,.9))" }}
            />
          );
        })()}
        {filteredOptions.map((opt, i) => {
          // 29 dic 2026 — Federico (iPhone 12): «las fichas y las líneas… es pura
          // adivinanza». En pantallas pequeñas el tablero se dibuja a la mitad:
          // líneas, zona de toque, avisos y destino más gruesos.
          // Con la lupa puesta la rueda ya está acercada: no se agranda dos veces.
          const S = SMALL && !zoomed ? 1.8 : 1;
          const from = piecePosition(opt.fromPos, trackSize);
          const to = piecePosition(opt.toPos, trackSize);

          const x1 = (from.left as number) + 18;
          const y1 = (from.top as number) + 18;
          const x2 = (to.left as number) + 18;
          const y2 = (to.top as number) + 18;

          const color = colorOverride ?? (bold && !opt.meaning ? "rgba(120, 255, 170, 1)" : meaningColor(opt.meaning));
          const dash = choiceDash(opt.choice);
          const width = (choiceWidth(opt.choice) + (bold ? 2.5 : 0)) * S;

          const d = buildCurve(
            x1,
            y1,
            x2,
            y2,
            opt.choice === "AB" ? 0.24 : 0.16
          );

          return (
            <g key={`${player}-${opt.pieceKind}-${opt.choice}-${opt.toPos}-${i}`}>
              <path
                d={d}
                fill="none"
                stroke="rgba(255,255,255,0.001)"
                strokeWidth={18 * S * 1.3}
                strokeLinecap="round"
                style={{ pointerEvents: "stroke", cursor: "pointer" }}
                onMouseEnter={() => onHoverOption?.(opt)}
                onMouseLeave={() => onHoverOption?.(null)}
                onClick={() => onChoose(opt, filteredOptions)}
              />

              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={width}
                strokeLinecap="round"
                strokeDasharray={dash}
                opacity={0.92}
                style={{
                  pointerEvents: "none",
                  filter: `drop-shadow(0 0 6px ${color})`,
                  animation:
                    "emanationFade 0.35s ease-out, emanationPulse 2.6s ease-in-out infinite",
                  transformOrigin: "50% 50%",
                }}
              />

              {hints?.get(opt) && (
                <g style={{ pointerEvents: "none" }}>
                  <circle cx={x2} cy={y2 - 26 * S} r={17 * S} fill="rgba(0,0,0,0.72)" stroke={color} strokeWidth={2 * S} />
                  <text x={x2} y={y2 - 26 * S + 9 * S} textAnchor="middle" fontSize={22 * S}>
                    {HINT_ICON[hints.get(opt)!]}
                  </text>
                </g>
              )}
              {tag && (
                <text x={x2 + 14 * S} y={y2 + 22 * S} fontSize={18 * S} style={{ pointerEvents: "none" }}>
                  {tag}
                </text>
              )}
              <circle
                cx={x2}
                cy={y2}
                r={opt.choice === "AB" ? 6 : 4.5}
                fill={color}
                opacity={0.95}
                style={{
                  pointerEvents: "none",
                  animation: "emanationDot 2s ease-in-out infinite",
                  filter: `drop-shadow(0 0 6px ${color})`,
                }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
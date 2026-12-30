// src/UI/EvolutionClockIndicator.tsx
// v81 (31 agosto 2026) — indicador visual MUY discreto del Evolution
// Clock 666→777. Componente de presentación puro: no guarda ningún
// estado propio, todo se deriva de GameState (globalRollCount,
// realmProgress[player].currentRealmStep/stageStartedAtRoll — los
// mismos campos que ya usa evaluateOrchestrator, sin contador nuevo).
// Pedido explícito: nada de barra de progreso, XP, HUD grande ni caja —
// un símbolo pequeño que se va revelando.
import React from "react";
import type { GameState, PlayerId } from "../game/types";
import { useI18n } from "../i18n";
import "./beginnerHints.css";
import { requiredRollsForNextAvatar } from "../game/orchestrator/Orchestrator";
import { PathToNirvana } from "./PathToNirvana";
import { NidanaPanel } from "./NidanaPanel";
import { NIDANA_NUMBER_IMAGE } from "../game/nidanaNumberAssets";
import { NIDANA_LIST } from "../game/nidanas";
import lotusSeal from "../assets/lotus_seal.webp";
import { nirvanaPath } from "../game/nirvanaPath";

// 7 dic 2026 — Federico: «el movimiento también es un lenguaje». El loto
// solo late cuando hay información estratégica NUEVA para ese jugador y
// todavía no la miró: cambia su progreso x/6, un Avatar pierde (o
// recupera) el loto, o se abre la entrega de 3 Nidanas. Al abrir la
// ventana deja de latir hasta la próxima novedad.
function pathSignature(state: GameState, p: PlayerId): string {
  const d = nirvanaPath(state, p);
  const lost = d.rows.filter((r) => r.status === "lostHere" || r.status === "lostAway").map((r) => r.kind).join(",");
  return `${d.progress}|${lost}|${d.redeemNow ?? ""}`;
}

export function getEvolutionClockDisplay(
  state: GameState,
  player: PlayerId
): string {
  if (!state.brunoRevealed) return "";

  const step = state.realmProgress[player].currentRealmStep;

  if (step >= 6) return "666 → 777";

  const rollsInStage =
    state.globalRollCount -
    (state.realmProgress[player].stageStartedAtRoll ?? 0);
  const required = requiredRollsForNextAvatar(step, state.evolutionPace);
  const progress = Math.max(0, Math.min(rollsInStage, required));

  if (step === 1) return `6 · ${progress} · _`;
  if (step === 2) return `6 · 6 · ${progress}`;

  if (step === 3 && progress === 0) return "666";
  if (step === 3) return `666 → ${progress} · _ · _`;
  if (step === 4) return `666 → 7 · ${progress} · _`;
  return `666 → 7 · 7 · ${progress}`;
}

type Props = {
  state: GameState;
  // 4 oct 2026 — PLAY WITH BUDDHA: flecha dorada que late mientras
  // Buddha explica el reloj (lección "evoClock").
  highlight?: boolean;
};

// 4 oct 2026 — Federico + ChatGPT: el reloj no decía de quién era cada
// línea ni qué significaba. Ahora: punto blanco/negro delante de cada
// línea (todas las partidas) y, al tocarlo o pasar el ratón, una ayuda
// breve. Primero significado; el ritmo 6→7 no se explica.
export function EvolutionClockIndicator({ state, highlight = false }: Props) {
  const { t } = useI18n();
  const [tipOpen, setTipOpen] = React.useState(false);
  // 7 dic 2026 — cada línea abre «Camino al Nirvana» de ese jugador.
  const [pathFor, setPathFor] = React.useState<PlayerId | null>(null);
  // 7 dic 2026 — la moneda con el número abre «Monedas Nidana».
  const [nidFor, setNidFor] = React.useState<PlayerId | null>(null);
  const coinCount = (pl: PlayerId) => Object.values(state.avatarNidana[pl] ?? {}).filter(Boolean).length;
  const sigNow: Record<PlayerId, string> = { P1: pathSignature(state, "P1"), P2: pathSignature(state, "P2") };
  const [seenSig, setSeenSig] = React.useState<Record<PlayerId, string>>(() => sigNow);
  const openPath = (pl: PlayerId) => {
    setPathFor(pl);
    setSeenSig((cur) => ({ ...cur, [pl]: sigNow[pl] }));
  };
  const p1 = getEvolutionClockDisplay(state, "P1");
  const p2 = getEvolutionClockDisplay(state, "P2");

  if (!p1 && !p2) return null;

  // 16 nov 2026 — Federico: un "?" visible abre la explicación completa
  // de los números (antes la ayuda solo salía tocando el reloj y nadie
  // lo sabía). Se queda abierta hasta que se toca otra vez: es larga.
  const toggleTip = () => setTipOpen((v) => !v);

  const dot = (color: "white" | "black") => (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: 12,
        height: 12,
        borderRadius: "50%",
        marginRight: 8,
        verticalAlign: "middle",
        background: color === "white" ? "#f4efe4" : "#111",
        border: color === "white" ? "1px solid rgba(0,0,0,0.6)" : "1.5px solid rgba(255,255,255,0.85)",
        boxShadow: "0 0 4px rgba(0,0,0,0.8)",
      }}
    />
  );

  return (
    <div
      className="evoClockRoot"
      style={{
        // v85 (5 septiembre 2026) — esquina superior derecha, a la altura
        // de las casillas 13-14, P1 encima de P2.
        position: "absolute",
        top: 30,
        right: 20,
        zIndex: 30,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 6,
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 4,
          pointerEvents: "auto",
          fontSize: 20,
          fontWeight: 900,
          letterSpacing: 1,
          color: "rgba(255,255,255,0.92)",
          textShadow:
            "0 0 6px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.8), 0 2px 3px rgba(0,0,0,1)",
          borderRadius: 10,
          padding: highlight ? "4px 8px" : 0,
          outline: highlight ? "2px solid #ffd24a" : "none",
          boxShadow: highlight ? "0 0 16px rgba(255,210,74,0.8)" : "none",
        }}
      >
        <span
          className="evoClockHelpBtn"
          role="button"
          tabIndex={0}
          aria-label={t("evo.tip")}
          title={t("evo.tip")}
          onClick={toggleTip}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleTip();
            }
          }}
          style={{ cursor: "help" }}
        >
          ?
        </span>
        {([["P1", p1, "white"], ["P2", p2, "black"]] as const).map(([pl, txt, col]) =>
          txt ? (
            <span key={pl} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span
              role="button"
              tabIndex={0}
              aria-label={t("path.open")}
              title={t("path.open")}
              onClick={() => openPath(pl)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openPath(pl);
                }
              }}
              style={{ cursor: "pointer", display: "inline-flex", alignItems: "center" }}
            >
              {dot(col)}
              {txt}
              <img
                className={"evoPathLotus" + (sigNow[pl] !== seenSig[pl] ? " isNew" : "")}
                src={lotusSeal}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
            </span>
            <span
              role="button"
              tabIndex={0}
              aria-label={t("nid.chip", { n: coinCount(pl) })}
              title={t("nid.chip", { n: coinCount(pl) })}
              onClick={() => setNidFor(pl)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setNidFor(pl);
                }
              }}
              className="evoNidChip"
            >
              <img src={NIDANA_NUMBER_IMAGE[NIDANA_LIST[0]]} alt="" aria-hidden="true" draggable={false} />
              <b>{coinCount(pl)}</b>
            </span>
            </span>
          ) : null
        )}
        {tipOpen && (
          <div
            className="evoClockTip evoClockHelp"
            onClick={(e) => {
              e.stopPropagation();
              setTipOpen(false);
            }}
          >
            {t("evo.help")}
            <span className="evoClockHelpClose">{t("evo.helpClose")}</span>
          </div>
        )}
      </div>
      {/* Flecha debajo, apuntando hacia arriba: a la izquierda del reloj
          quedaba tapada por las fichas de las casillas 13-15. */}
      {pathFor && <PathToNirvana state={state} player={pathFor} onClose={() => setPathFor(null)} />}
      {nidFor && <NidanaPanel state={state} player={nidFor} onClose={() => setNidFor(null)} />}
      {highlight && (
        <span className="evoClockArrow" aria-hidden="true">
          ⬆
        </span>
      )}
    </div>
  );
}

export default EvolutionClockIndicator;

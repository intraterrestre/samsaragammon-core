// src/UI/BeltTrace.tsx — 23 dic 2026, «el espejo que se va aclarando».
//
// Huella de las partidas de cintas: los datos básicos de la cinta, UNA
// revelación real sobre cómo jugaste (siempre) y cartas cerradas que se
// abren jugando más. Cada carta dice exactamente qué hace falta para
// abrirla (sin condiciones escondidas) y solo promete lo que el juego mide
// de verdad (src/game/insight.ts). Observa y pregunta; no juzga.
import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";
import type { FinalVestigium } from "../game/Vestigium";
import { UNLOCK_DECISIVE_GAME, UNLOCK_INSTINCT_GAME, type GameInsight } from "../game/insight";

const BELT_COLOR: Record<string, string> = { bruno: "realmColor.hungry_ghost", margot: "realmColor.hell" };

function pct(n: number, d: number): number {
  return d > 0 ? Math.round((n / d) * 100) : 0;
}

/** Fuerza el número de partida en premortem: ?huella=5 para ver las cartas abiertas. */
function previewGameNumber(real: number): number {
  try {
    const v = Number(new URLSearchParams(window.location.search).get("huella"));
    return v > 0 ? v : real;
  } catch {
    return real;
  }
}

type Props = {
  fv: FinalVestigium;
  insight: GameInsight;
  duration: string;
  /** La sección «TU RITMO» ya existente; se muestra cuando su carta está abierta. */
  timeSection: ReactNode;
};

export function BeltTrace({ fv, insight: ins, duration, timeSection }: Props) {
  const { t } = useI18n();
  const won = fv.result === "nirvano";
  const color = t((BELT_COLOR[ins.belt] ?? "realmColor.hungry_ghost") as MessageKey);
  const gameNo = previewGameNumber(fv.gameNumber ?? 1);
  const beltWins = Math.max(fv.beltWins ?? 0, gameNo > (fv.gameNumber ?? 1) ? 1 : 0);

  // Una captura siempre fue una ocasión (por si el turno se midió antes de
  // ver las jugadas): las dos cifras cuadran en toda la pantalla.
  const ops = Math.max(ins.opportunities, ins.capturesMade);

  // ---- La revelación (siempre abierta): la observación más llamativa y verdadera.
  let reveal: { line: string; ask: string };
  if (ops >= 2) {
    const r = ins.capturesMade / ops;
    reveal = {
      line: t("trace.rev.ops", { o: ops, m: ins.capturesMade }),
      ask: t(r < 0.4 ? "trace.ask.mercy" : r >= 0.75 ? "trace.ask.hunger" : "trace.ask.calc"),
    };
  } else if (ins.timesCaptured >= 4) {
    reveal = { line: t("trace.rev.mara", { n: ins.timesCaptured }), ask: t("trace.ask.brave") };
  } else {
    reveal = { line: t("trace.rev.trade", { m: ins.capturesMade, n: ins.timesCaptured }), ask: t("trace.ask.who") };
  }

  // ---- Cartas.
  const lonePct = pct(ins.loneMoves, ins.moves);
  const d = ins.decisive;
  const decisiveText =
    d.kind === "brokeFive"
      ? t("trace.dec.brokeFive", { roll: d.roll, avatar: d.avatar })
      : d.kind === "wasBroken"
        ? t("trace.dec.wasBroken", { roll: d.roll, avatar: d.avatar })
        : d.kind === "rayoWin"
          ? t("trace.dec.rayoWin", { roll: d.roll })
          : d.kind === "firstCapture"
            ? t("trace.dec.firstCapture", { roll: d.roll, avatar: d.avatar })
            : t("trace.dec.none");

  const cards: { key: string; title: string; open: boolean; cond: string; body: ReactNode }[] = [
    {
      key: "instinct",
      title: t("trace.card.instinct"),
      open: gameNo >= UNLOCK_INSTINCT_GAME,
      cond: t("trace.cond.game", { n: UNLOCK_INSTINCT_GAME, cur: gameNo }),
      body: (
        <>
          <p>{t("trace.instinct.hunt", { m: ins.capturesMade, o: ops })}</p>
          <p>{t("trace.instinct.lone", { p: lonePct })}</p>
          <p className="btAsk">{t(lonePct > 50 ? "trace.ask.lone" : "trace.ask.pair")}</p>
        </>
      ),
    },
    {
      key: "decisive",
      title: t("trace.card.decisive"),
      open: gameNo >= UNLOCK_DECISIVE_GAME,
      cond: t("trace.cond.game", { n: UNLOCK_DECISIVE_GAME, cur: gameNo }),
      body: <p>{decisiveText}</p>,
    },
    {
      key: "rhythm",
      title: t("trace.card.rhythm"),
      open: beltWins >= 1,
      cond: t("trace.cond.win", { color }),
      body: timeSection,
    },
    {
      key: "evolution",
      title: t("trace.card.evolution"),
      open: false,
      cond: t("trace.cond.account"),
      body: null,
    },
  ];

  return (
    <div className="beltTrace">
      <style>{CSS}</style>
      <div className="whatNowHeader">
        {t("what.traceTitle")} <span className="btGameNo">· {t("trace.gameNo", { n: gameNo })}</span>
      </div>

      <div className="whatNowTraceGrid">
        <Row label={t("what.result")} value={won ? t("trace.beltWon", { color }) : t("what.notReached")} />
        <Row label={t("what.rolls")} value={fv.rolls} />
        <Row label={t("what.captures")} value={fv.captures} />
        <Row label={t("what.mara")} value={fv.maraVisits} />
        <Row label={t("trace.inDest", { color })} value={`${ins.presence}/6`} />
        <Row label={t("what.duration")} value={duration} />
      </div>

      <div className="btReveal">
        <div className="btRevealKicker">✦ {t("trace.mirrorSaw")}</div>
        <p>{reveal.line}</p>
        <p className="btAsk">{reveal.ask}</p>
      </div>

      <div className="btCards">
        {cards.map((c) =>
          c.open ? (
            <div key={c.key} className="btCard open">
              <div className="btCardTitle">✦ {c.title}</div>
              <div className="btCardBody">{c.body}</div>
            </div>
          ) : (
            <div key={c.key} className="btCard locked">
              <span className="btLock">🔒</span>
              <span className="btCardTitle">{c.title}</span>
              <span className="btCond">{c.cond}</span>
            </div>
          )
        )}
      </div>

      <p className="btFooter">{t("trace.footer")}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="whatNowTraceRow">
      <span className="whatNowTraceLabel">{label}</span>
      <span className="whatNowTraceValue">{value}</span>
    </div>
  );
}

const CSS = `
.btGameNo { font-size: .55em; letter-spacing: .14em; opacity: .7; }
.btReveal { margin: 18px 0 14px; padding: 14px 16px; border-radius: 18px;
  border: 1px solid rgba(232,201,106,.6); background: rgba(232,201,106,.08); }
.btRevealKicker { font: 700 12px/1 Cinzel, Georgia, serif; letter-spacing: .24em; color: #e8c96a; margin-bottom: 8px; }
.btReveal p, .btCardBody p { margin: 4px 0; font-size: 16px; line-height: 1.4; }
.btAsk { font-style: italic; color: #e8c96a; }
.btCards { display: flex; flex-direction: column; gap: 8px; }
.btCard { border-radius: 14px; padding: 10px 14px; border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.03); }
.btCard.open { border-color: rgba(232,201,106,.45); }
.btCard.locked { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; opacity: .82; }
.btCardTitle { font: 700 13px/1.2 Cinzel, Georgia, serif; letter-spacing: .1em; color: #f1e6c8; }
.btCard.open .btCardTitle { color: #e8c96a; margin-bottom: 4px; }
.btCond { margin-left: auto; font-size: 13px; color: rgba(255,255,255,.65); }
.btLock { font-size: 15px; }
.btCard .whatNowTimeTitle { display: none; }
.btFooter { margin: 14px 0 4px; font-style: italic; color: rgba(255,255,255,.7); }
`;

export default BeltTrace;

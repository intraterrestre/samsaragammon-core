// src/UI/PhoneTable.tsx — 30 dic 2026, MESA DE MÓVIL: el panel de decisiones.
//
// «Decidir a la izquierda, mirar a la derecha». Una pregunta cada vez, con
// botones para el dedo. No decide nada: lista lo que devuelve getAllLegalMoves
// (lo mismo que aceptaría el motor) y llama a las mismas funciones que los
// toques en la rueda, que sigue respondiendo como siempre.
import React from "react";
import { createPortal } from "react-dom";
import "./phoneTable.css";
import type { BasePieceKind, GameState, MoveOption, PieceKind, PlayerId, RealmPieceKind } from "../game/types";
import { getAllLegalMoves, isPhase2 } from "../game/rules/legalMoves";
import { REALM_TOKEN_MAP, VENOM_TOKEN_MAP } from "../game/Board";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/en";
import { canonicalRealmFromPos, muralZoneFromPos } from "./realm";
import { CubicDie } from "./DicePopup";
import { getActiveDiceSkin } from "../game/dice/eraDiceSkins";
import { meaningColor, meaningKey } from "./MoveOptionsPanel";
import budaKarma from "../assets/tokens/buda-karma-er.webp";
import karmaChatFandango from "../fandango/karma-chat-fandango.webp";
import { tableStep } from "./tableStep";

const isVenom = (k: PieceKind): k is BasePieceKind => k === "pig" || k === "snake" || k === "rooster";

type Props = {
  state: GameState;
  /** ¿Decide quien mira esta pantalla? (no el bot, no el rival a distancia) */
  canAct: boolean;
  botTurn: boolean;
  rolling: boolean;
  a: number | null;
  b: number | null;
  avatarName: (k: RealmPieceKind) => string;
  forced: RealmPieceKind | null;
  noLegalMove: boolean;
  /** Aviso del juego que no es una lección (antes salía sobre la pintura). */
  message: string;
  onRoll: () => void;
  onSelectPiece: (k: PieceKind) => void;
  onChoose: (o: MoveOption, all: MoveOption[]) => void;
  onPass?: () => void;
  onBuddha: () => void;
  onFandango?: () => void;
  fandangoCalls: boolean;
  mirrorSrc: string | null;
  onMirror: () => void;
  onReplay?: () => void;
  clock: React.ReactNode;
  controls: React.ReactNode;
  /** Hay una lección en el panel: primero se lee, luego se decide. */
  reading: boolean;
};

export function PhoneTable(p: Props) {
  const { t } = useI18n();
  const { state } = p;
  const me = state.turn as PlayerId;
  const rollKey = `${state.gameId}|${state.turnIndex}|${state.globalRollCount}|${state.phase}`;
  // Lo que venía elegido de antes no cuenta: se pregunta en cada tirada.
  const [start, setStart] = React.useState({ key: rollKey, sel: state.selectedPiece[me] as PieceKind | undefined });
  const [picked, setPicked] = React.useState<string | null>(null);
  if (start.key !== rollKey) setStart({ key: rollKey, sel: state.selectedPiece[me] });

  const moves = React.useMemo(
    () => (p.canAct && state.phase === "rolled" ? getAllLegalMoves(state, me) : []),
    [state, me, p.canAct]
  );
  const step = tableStep({
    moves,
    phase2: isPhase2(state, me),
    selected: state.selectedPiece[me],
    venom: state.selectedVenom[me] ?? null,
    confirmed: picked === rollKey || (start.key === rollKey && state.selectedPiece[me] !== start.sel),
  });

  const pick = (k: PieceKind) => {
    setPicked(rollKey);
    p.onSelectPiece(k);
  };
  const back = () => {
    setPicked(null);
    setStart({ key: rollKey, sel: state.selectedPiece[me] });
  };
  const nameOf = (k: PieceKind) => (isVenom(k) ? t(`venom.${k}` as MessageKey) : p.avatarName(k as RealmPieceKind));
  const imgOf = (k: PieceKind) =>
    isVenom(k) ? VENOM_TOKEN_MAP[k][me] : REALM_TOKEN_MAP[k as keyof typeof REALM_TOKEN_MAP]?.[me];

  const color = me === "P1" ? "white" : "black";
  const skin = getActiveDiceSkin(undefined, me);
  const showDice = p.rolling || state.phase === "rolled";

  let title = "";
  let body: React.ReactNode = null;
  if (!p.canAct) {
    title = p.botTurn ? t("bot.thinking") : t("mesa.wait");
  } else if (p.rolling) {
    title = "";
  } else if (state.phase === "idle") {
    title = t("mesa.yourTurn");
    body = (
      <button type="button" className="ptRoll" onClick={p.onRoll}>
        {t("mesa.roll")}
      </button>
    );
  } else if (p.noLegalMove) {
    title = t("mesa.noPath");
    body = p.onPass ? (
      <button type="button" className="ptRoll" onClick={p.onPass}>
        {t("pass.button")}
      </button>
    ) : null;
  } else if (step.kind === "piece") {
    title = t("mesa.who");
    body = (
      <div className={`ptRow${step.pieces.length > 4 ? " ptMany" : ""}`}>
        {step.pieces.map((k) => (
          <button key={k} type="button" className="ptPick" onClick={() => pick(k)}>
            <img src={imgOf(k)} alt="" draggable={false} />
            <span>{nameOf(k)}</span>
          </button>
        ))}
      </div>
    );
  } else if (step.kind === "venom") {
    title = p.forced
      ? t("mesa.reborn", { name: nameOf(step.piece) })
      : t("mesa.push", { name: nameOf(step.piece) });
    body = (
      <div className="ptRow">
        {step.venoms.map((v) => (
          <button key={v} type="button" className="ptPick" onClick={() => pick(v)}>
            <img src={VENOM_TOKEN_MAP[v][me]} alt="" draggable={false} />
            <span>{nameOf(v)}</span>
          </button>
        ))}
      </div>
    );
  } else if (step.kind === "target") {
    title = t("mesa.where", { name: nameOf(step.piece) });
    body = (
      <div className={`ptRow${step.options.length > 4 ? " ptMany" : ""}`}>
        {step.options.map((o) => {
          const key = meaningKey(o.meaning);
          return (
            <button
              key={`${o.toPos}-${o.choice}-${o.venomId ?? ""}`}
              type="button"
              className={`ptTarget ptZone-${muralZoneFromPos(o.toPos)}`}
              style={{ borderColor: meaningColor(o.meaning) }}
              onClick={() => p.onChoose(o, step.all)}
            >
              <b>{o.toPos}</b>
              <span>{t(`realm.${canonicalRealmFromPos(o.toPos)}` as MessageKey)}</span>
              {key && <em style={{ color: meaningColor(o.meaning) }}>{t(key)}</em>}
              {step.showVenom && o.venomId && <img src={VENOM_TOKEN_MAP[o.venomId][me]} alt="" draggable={false} />}
            </button>
          );
        })}
      </div>
    );
  }
  const canGoBack =
    p.canAct && !p.rolling && (step.kind === "venom" || step.kind === "target") && step.canGoBack && !p.forced;
  const piece = step.kind === "venom" || step.kind === "target" ? step.piece : null;

  return createPortal(
    <section className="phoneTable" aria-label="Samsaragammon">
      <div className="ptClock">{p.clock}</div>
      <div className="ptMain" hidden={p.reading}>
        <div className="ptHead">
          {piece && p.canAct && !p.rolling && <img className="ptPiece" src={imgOf(piece)} alt="" draggable={false} />}
          {title && <h2 aria-live="polite">{title}</h2>}
          {showDice && (
            <div className="ptDice">
              <CubicDie value={p.a} rolling={p.rolling} color={color} size={44} skin={skin} />
              <CubicDie value={p.b} rolling={p.rolling} color={color} size={44} skin={skin} />
            </div>
          )}
        </div>
        {p.message && <p className="ptMessage">{p.message}</p>}
        {body}
        {canGoBack && (
          <button type="button" className="ptBack" onClick={back}>
            ↺ {t("mesa.back")}
          </button>
        )}
      </div>
      <div className="ptFoot">
        <button type="button" className="ptRound" onClick={p.onBuddha} aria-label={t("mesa.help")} title={t("mesa.help")}>
          <img src={budaKarma} alt="" draggable={false} />
        </button>
        {p.onFandango && (
          <button
            type="button"
            className={`ptRound${p.fandangoCalls ? " ptCalls" : ""}`}
            onClick={p.onFandango}
            aria-label="Fandango"
            title="Fandango"
          >
            <img className="ptFandango" src={karmaChatFandango} alt="" draggable={false} />
          </button>
        )}
        {p.mirrorSrc && (
          <button type="button" className="ptRound" onClick={p.onMirror} aria-label={t("mesa.mirror")} title={t("mesa.mirror")}>
            <img src={p.mirrorSrc} alt="" draggable={false} />
          </button>
        )}
        {p.onReplay && (
          <button type="button" className="ptRound ptIcon" onClick={p.onReplay} aria-label={t("lesson.replay")} title={t("lesson.replay")}>
            ⟲
          </button>
        )}
        {p.controls}
      </div>
    </section>,
    document.body
  );
}

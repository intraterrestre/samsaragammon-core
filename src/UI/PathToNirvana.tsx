// src/UI/PathToNirvana.tsx
//
// 7 dic 2026 — pedido de Federico (playtest Safari): «tengo todos en
// Humanos y no sé por qué no gano». Al tocar una línea del indicador
// 666 → 777 se abre esta ventana con los seis Avatares de ese jugador:
// color, nombre, estado del loto y dónde está, el progreso real (x/6) y
// una pista breve de lo que falta. Se abre y se cierra a voluntad: nunca
// aparece sola ni detiene la partida. No cambia reglas.

import { createPortal } from "react-dom";
import "./infoPanels.css";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/en";
import type { GameState, PlayerId, RealmPieceKind } from "../game/types";
import { REALM_AVATAR_NAME } from "../game/realmAvatarNames";
import { nirvanaPath, type AvatarPathStatus } from "../game/nirvanaPath";

// Colores de la escalera de Mara (negro, morado, amarillo, azul, rojo, blanco).
const AVATAR_COLOR: Record<RealmPieceKind, string> = {
  hungry_ghost: "#6b6b6b",
  hell: "#9a62c9",
  animals: "#d8c24a",
  humans: "#5b8fd9",
  asura: "#c4523f",
  deva: "#f2f0ea",
};

const STATUS_COLOR: Record<AvatarPathStatus, string> = {
  sealedHere: "#9fe0a8",
  sealedAway: "#f0cf7a",
  lostHere: "#f0a08a",
  lostAway: "#f0a08a",
  waitReveal: "#cfd6e6",
  onWay: "#cfd6e6",
  mara: "#c9a3ff",
  notBorn: "rgba(239,230,210,.45)",
};

type Props = { state: GameState; player: PlayerId; onClose: () => void };

export function PathToNirvana({ state, player, onClose }: Props) {
  const { t } = useI18n();
  const d = nirvanaPath(state, player);
  const names = (st: AvatarPathStatus[]) =>
    d.rows.filter((r) => st.includes(r.status)).map((r) => REALM_AVATAR_NAME[r.kind]);
  const list = (n: string[]) => n.join(", ");

  const hints: string[] = [];
  if (d.progress >= 6) hints.push(t("path.h.done"));
  else {
    if (!d.victoryOpen) hints.push(t("path.h.gate"));
    const lost = names(["lostHere", "lostAway"]);
    if (lost.length) {
      hints.push(t("path.h.lost", { names: list(lost) }));
      hints.push(t("path.h.ways"));
      if (d.redeemNow) hints.push(t("path.h.x3now", { name: REALM_AVATAR_NAME[d.redeemNow] }));
      else if (d.variant) hints.push(t("path.h.x3", { n: d.nidanas }));
    }
    const away = names(["sealedAway"]);
    if (away.length) hints.push(t("path.h.away", { names: list(away) }));
    const onWay = names(["onWay"]);
    if (onWay.length) hints.push(t("path.h.onWay", { names: list(onWay) }));
    const mara = names(["mara"]);
    if (mara.length) hints.push(t("path.h.mara", { names: list(mara) }));
    if (names(["waitReveal"]).length) hints.push(t("path.h.reveal"));
    const nb = names(["notBorn"]);
    if (nb.length) hints.push(t("path.h.notBorn", { names: list(nb) }));
  }

  return createPortal(
    <div className="ptnOverlay" onClick={onClose}>
      <div className="ptnCard" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t("path.title")}>
        <div className="ptnHead">
          <span>
            <span className={"ptnDot " + (player === "P1" ? "w" : "b")} />
            {t(player === "P1" ? "path.white" : "path.black")} · {t("path.title")}
          </span>
          <b>{d.progress}/6</b>
        </div>
        <ul className="ptnList">
          {d.rows.map((r) => (
            <li key={r.kind}>
              <span className="ptnName">
                <span className="ptnAv" style={{ background: AVATAR_COLOR[r.kind] }} />
                {REALM_AVATAR_NAME[r.kind]}
              </span>
              <span className="ptnSt" style={{ color: STATUS_COLOR[r.status] }}>
                {t(`path.st.${r.status}` as MessageKey)}
                {r.realm && r.status !== "sealedHere" && r.status !== "lostHere" && r.status !== "waitReveal" && (
                  <em> · {t("path.in", { name: REALM_AVATAR_NAME[r.realm] })}</em>
                )}
              </span>
            </li>
          ))}
        </ul>
        <div className="ptnNeed">{t("path.need")}</div>
        {hints.slice(0, 5).map((h, i) => (
          <p key={i} className="ptnHint">
            {h}
          </p>
        ))}
        <button type="button" className="ptnClose" onClick={onClose}>
          {t("path.close")}
        </button>
      </div>
    </div>,
    document.body
  );
}


export default PathToNirvana;

// src/UI/NidanaPanel.tsx
//
// 7 dic 2026 — pedido de Federico: «me habla de las Nidanas pero no queda
// claro qué son ni para qué sirven». Ventana que se abre tocando la moneda
// del indicador (arriba a la derecha): cuántas monedas Nidana lleva el
// jugador, TODOS sus usos reales (escudo, enlace, intercambio, apuesta
// 666 y, con ?ultimo=nidanas, recuperar un loto), cuánto cuesta cada uno,
// qué puede hacer ahora y qué le falta para lo demás, y un consejo breve.
// Nunca se abre sola. No cambia reglas.

import { createPortal } from "react-dom";
import "./infoPanels.css";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/en";
import type { GameState, PlayerId, RealmPieceKind } from "../game/types";
import { REALM_AVATAR_NAME } from "../game/realmAvatarNames";
import { nidanaUses } from "../game/nidanaUses";
import { NIDANA_NUMBER_IMAGE } from "../game/nidanaNumberAssets";

type Props = { state: GameState; player: PlayerId; onClose: () => void };

export function NidanaPanel({ state, player, onClose }: Props) {
  const { t } = useI18n();
  const u = nidanaUses(state, player);
  const names = (ks: RealmPieceKind[]) => ks.map((k) => REALM_AVATAR_NAME[k]).join(", ");

  type Row = { name: string; cost: string; what: string; status: string; ok: boolean };
  const rows: Row[] = [
    {
      name: t("nid.shield.name"),
      cost: t("nid.free"),
      what: t("nid.shield.what"),
      status:
        (u.carriedBy.length ? t("nid.shield.now", { names: names(u.carriedBy.map((c) => c.kind)) }) : t("nid.shield.none")) +
        (u.unprotected.length && u.carriedBy.length ? " " + t("nid.shield.bare", { names: names(u.unprotected) }) : ""),
      ok: u.carriedBy.length > 0,
    },
    {
      name: t("nid.link.name"),
      cost: t("nid.pair"),
      what: t("nid.link.what"),
      status: u.links.length ? t("nid.link.now", { pairs: u.links.map((n) => `${n}–${n + 1}`).join(", ") }) : t("nid.link.no"),
      ok: u.links.length > 0,
    },
    {
      name: t("nid.trade.name"),
      cost: t("nid.coin1"),
      what: t("nid.trade.what"),
      status: t(`nid.trade.${u.trade}` as MessageKey),
      ok: u.trade === "now",
    },
    {
      name: t("nid.bet.name"),
      cost: t("nid.coins", { n: 2 }),
      what: t("nid.bet.what"),
      status: t(`nid.bet.${u.bet}` as MessageKey, { names: names(u.betTargets), n: u.free }),
      ok: u.bet === "now",
    },
  ];
  if (u.redeem !== "off")
    rows.push({
      name: t("nid.redeem.name"),
      cost: t("nid.coins", { n: 3 }),
      what: t("nid.redeem.what"),
      status: t(`nid.redeem.${u.redeem}` as MessageKey, { k: u.progress, n: u.free }),
      ok: u.redeem === "now",
    });

  const advice: string[] = [];
  if (u.count === 0) advice.push(t("nid.adv.collect"));
  else {
    if (u.unprotected.length) advice.push(t("nid.adv.bare", { names: names(u.unprotected) }));
    if (u.linkByTrade && u.trade === "now") advice.push(t("nid.adv.linkNear"));
    if (u.bet === "now") advice.push(t("nid.adv.bet"));
    if (u.variant && u.redeem === "need5") advice.push(t("nid.adv.keep3"));
  }

  return createPortal(
    <div className="ptnOverlay" onClick={onClose}>
      <div className="ptnCard nidCard" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t("nid.title")}>
        <div className="ptnHead">
          <span>
            <span className={"ptnDot " + (player === "P1" ? "w" : "b")} />
            {t(player === "P1" ? "path.white" : "path.black")} · {t("nid.title")}
          </span>
          <b>{u.count}</b>
        </div>
        <div className="nidCoins">
          {u.coins.length ? (
            u.coins.map((id) => (
              <span key={id} className={"nidCoin" + (u.locked.includes(id) ? " locked" : "")}>
                <img src={NIDANA_NUMBER_IMAGE[id]} alt="" draggable={false} />
                {u.locked.includes(id) && <small>{t("nid.locked")}</small>}
              </span>
            ))
          ) : (
            <span className="nidNone">{t("nid.none")}</span>
          )}
        </div>
        <p className="nidWhat">{t("nid.what")}</p>
        <div className="ptnNeed">{t("nid.uses")}</div>
        <ul className="nidList">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="nidRowHead">
                <b>{r.name}</b>
                <span>{r.cost}</span>
              </div>
              <div className="nidRowWhat">{r.what}</div>
              <div className={"nidRowSt" + (r.ok ? " ok" : "")}>{r.status}</div>
            </li>
          ))}
        </ul>
        {advice.length > 0 && (
          <>
            <div className="ptnNeed">{t("nid.advice")}</div>
            {advice.slice(0, 3).map((a, i) => (
              <p key={i} className="ptnHint">
                {a}
              </p>
            ))}
          </>
        )}
        <button type="button" className="ptnClose" onClick={onClose}>
          {t("path.close")}
        </button>
      </div>
    </div>,
    document.body
  );
}


export default NidanaPanel;

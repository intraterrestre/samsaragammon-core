// src/UI/NidanaPanel.tsx
//
// 7 dic 2026 — pedido de Federico: «me habla de las Nidanas pero no queda
// claro qué son ni para qué sirven». Ventana que se abre tocando la moneda
// del indicador (arriba a la derecha). Versión compacta (misma tarde): tres
// grupos —PROTEGER, NEGOCIAR, RECUPERAR LOTOS—, una línea por uso con su
// estado ahora y su coste; tocando una línea se ve cómo funciona. Un solo
// consejo de Buddha. Nunca se abre sola. No cambia reglas.

import { useState } from "react";
import { createPortal } from "react-dom";
import "./infoPanels.css";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/en";
import type { GameState, PlayerId, RealmPieceKind } from "../game/types";
import { REALM_AVATAR_NAME } from "../game/realmAvatarNames";
import { nidanaUses } from "../game/nidanaUses";
import { NIDANA_NUMBER_IMAGE } from "../game/nidanaNumberAssets";

type Props = { state: GameState; player: PlayerId; onClose: () => void };
type Row = { key: string; name: string; sub: string; right: string; what: string; ok: boolean | null };

export function NidanaPanel({ state, player, onClose }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const u = nidanaUses(state, player);
  const names = (ks: RealmPieceKind[]) => ks.map((k) => REALM_AVATAR_NAME[k]).join(", ");
  const alive = u.carriedBy.length + u.unprotected.length;

  const protect: Row[] = [
    {
      key: "shield",
      name: t("nid.shield.name"),
      sub:
        t("nid.shield.short", { n: u.carriedBy.length, m: alive }) +
        (u.unprotected.length && u.carriedBy.length ? ` · ${t("nid.shield.bareShort", { names: names(u.unprotected) })}` : ""),
      right: u.carriedBy.length ? t("nid.active") : t("nid.inactive"),
      what: t("nid.shield.what"),
      ok: u.carriedBy.length > 0,
    },
    {
      key: "link",
      name: u.links.length
        ? t("nid.link.nameOn", { pairs: u.links.map((n) => `${n} + ${n + 1}`).join(", ") })
        : t("nid.link.name"),
      sub: u.links.length ? t("nid.link.short") : t("nid.link.noShort"),
      right: u.links.length ? t("nid.active") : t("nid.inactive"),
      what: t("nid.link.what"),
      ok: u.links.length > 0,
    },
  ];
  const trade: Row[] = [
    {
      key: "trade",
      name: t("nid.trade.name"),
      sub: t(`nid.trade.${u.trade}` as MessageKey),
      right: "1 ↔ 1",
      what: t("nid.trade.what"),
      ok: u.trade === "now",
    },
  ];
  const lotus: Row[] = [
    {
      key: "bet",
      name: t("nid.bet.name"),
      sub:
        u.bet === "now"
          ? `${t("nid.bet.now", { names: names(u.betTargets) })} ${t("nid.bet.short")}.`
          : t(`nid.bet.${u.bet}` as MessageKey, { n: u.free }),
      right: "2 🪙",
      what: t("nid.bet.what"),
      ok: u.bet === "now",
    },
  ];
  if (u.redeem !== "off")
    lotus.push({
      key: "redeem",
      name: t("nid.redeem.name"),
      sub:
        t(`nid.redeem.${u.redeem}` as MessageKey, { k: u.progress, n: u.free }) +
        (u.redeem === "now" && u.redeemLoses.length ? ` ${t("nid.redeem.loses", { names: names(u.redeemLoses) })}.` : ""),
      right: "3 🪙",
      what: t("nid.redeem.what"),
      ok: u.redeem === "now",
    });

  let advice = t("nid.adv.default");
  if (u.count === 0) advice = t("nid.adv.collect");
  else if (u.redeem === "now") advice = t("nid.redeem.now");
  else if (u.linkByTrade && u.trade === "now") advice = t("nid.adv.linkNear");
  else if (u.unprotected.length && u.carriedBy.length) advice = t("nid.adv.bare", { names: names(u.unprotected) });
  else if (u.variant && u.redeem === "need5") advice = t("nid.adv.keep3");

  const group = (title: string, rows: Row[]) => (
    <div className="nidGroup">
      <div className="nidGroupTitle">{title}</div>
      {rows.map((r) => (
        <button
          type="button"
          key={r.key}
          className={"nidRow" + (open === r.key ? " open" : "")}
          onClick={() => setOpen((o) => (o === r.key ? null : r.key))}
        >
          <span className="nidRowMain">
            <b>{r.name}</b>
            <span className={"nidRowSub" + (r.ok ? " ok" : r.ok === false ? " no" : "")}>{r.sub}</span>
            {open === r.key && <span className="nidRowWhat">{r.what}</span>}
          </span>
          <span className={"nidRowRight" + (r.ok ? " ok" : "")}>{r.right}</span>
        </button>
      ))}
    </div>
  );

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
            <span className="nidNone">{t("nid.what")}</span>
          )}
        </div>
        {group(t("nid.g.protect"), protect)}
        {group(t("nid.g.trade"), trade)}
        {group(t("nid.g.lotus"), lotus)}
        <div className="nidTap">{t("nid.tapHint")}</div>
        <div className="ptnNeed">{t("nid.buddha")}</div>
        <p className="ptnHint">{advice}</p>
        <button type="button" className="ptnClose" onClick={onClose}>
          {t("path.close")}
        </button>
      </div>
    </div>,
    document.body
  );
}

export default NidanaPanel;

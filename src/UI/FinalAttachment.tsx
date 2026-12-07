// src/UI/FinalAttachment.tsx
//
// 6 dic 2026 (noche) — premortem «el último apego» (?ultimo=nidanas),
// pedido de Federico tras las simulaciones (variante B + D3 solo en 5/6):
//
//   · Al recoger su primera Nidana en la partida, el jugador ve una vez
//     «GUARDA TUS NIDANAS»: tres pueden devolverle el loto a su último
//     Avatar. Así no descubre tarde que las gastó.
//   · Al llegar a 5/6 con el último Avatar sin loto se abre (una vez por
//     partida) EL ÚLTIMO APEGO: los tres caminos (666 riesgo, 777
//     compasión, ×3 previsión), cada uno con lo que le falta AHORA.
//     Después queda una pastilla «🪷 3 CAMINOS» para volver a abrirlo.
//   · El camino ×3 se usa desde aquí (botón), con la acción del reducer
//     REDEEM_LOTUS_NIDANAS. Nada de esto existe sin el parámetro.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/en";
import type { GameState, PlayerId, RealmPieceKind } from "../game/types";
import { REALM_AVATAR_NAME } from "../game/realmAvatarNames";
import { finalAttachmentInfo, freeNidanas, lastAttachmentActive, redeemConsequences } from "../game/finalAttachment";
import type { NidanaId } from "../game/nidanas";
import { NIDANA_NUMBER_IMAGE } from "../game/nidanaNumberAssets";
import { REALM_PIECE_ORDER as ORDER } from "../game/types";
import lotusSeal from "../assets/lotus_seal.webp";

type Props = {
  state: GameState;
  /** De quién es esta pantalla (Buddha: blancas; a distancia: tu color; misma pantalla: quien tiene el turno). */
  viewer: PlayerId;
  canAct: boolean;
  onRedeem: (player: PlayerId, avatar: RealmPieceKind, stake: NidanaId[]) => void;
};

export function FinalAttachment({ state, viewer, canAct, onRedeem }: Props) {
  const { t } = useI18n();
  const active = lastAttachmentActive(state);
  // 7 dic 2026 — el panel ya no depende del parámetro: también explica
  // cuando los seis están en Humanos sin ser 6/6. «Guarda tus Nidanas»
  // sigue siendo solo de la variante.
  const info = finalAttachmentInfo(state, viewer);
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  // 7 dic 2026 — selección de las 3 monedas que se entregan (null = cerrada).
  const [pickNid, setPickNid] = useState<NidanaId[] | null>(null);
  const autoOpenedRef = useRef<Record<string, boolean>>({});
  const hintShownRef = useRef<Record<string, boolean>>({});
  const gid = state.gameId;

  // Se abre solo la primera vez que el jugador entra en su último apego.
  useEffect(() => {
    if (!info) return;
    const k = `${gid}|${viewer}`;
    if (autoOpenedRef.current[k]) return;
    autoOpenedRef.current[k] = true;
    setOpen(true);
  }, [info, gid, viewer]);

  // «Guarda tus Nidanas»: la primera vez que porta una Nidana en la partida (solo variante).
  const nid = active ? freeNidanas(state, viewer).length : 0;
  useEffect(() => {
    if (!active || nid === 0) return;
    const k = `${gid}|${viewer}`;
    if (hintShownRef.current[k]) return;
    hintShownRef.current[k] = true;
    setHint(true);
    const id = window.setTimeout(() => setHint(false), 9000);
    return () => window.clearTimeout(id);
  }, [active, nid, gid, viewer]);

  if (!active && !info) return null;

  const name = info ? REALM_AVATAR_NAME[info.missing] : "";
  const many = !!info && !info.atFive;
  const names = info ? ORDER.filter((k) => info.lotusless.includes(k)).map((k) => REALM_AVATAR_NAME[k]).join(", ") : "";
  const pathStatus = (key: string, ok: boolean, vars?: Record<string, string | number>) => (
    <div className={"faStatus" + (ok ? " ok" : "")}>{t(key as MessageKey, vars)}</div>
  );

  return createPortal(
    <>
      <style>{CSS}</style>
      {hint && !open && (
        <div className="faHint" onClick={() => setHint(false)} role="status">
          <img src={lotusSeal} alt="" />
          <div>
            <b>{t("fa.hint.title")}</b>
            <span>{t("fa.hint.body")}</span>
          </div>
        </div>
      )}
      {info && !open && (
        <button type="button" className="faChip" onClick={() => setOpen(true)}>
          {t(info.redeem === "off" ? "fa.chipLotus" : "fa.chip")}
        </button>
      )}
      {info && open && (
        <div className="faOverlay" onClick={() => setOpen(false)}>
          <div className="faCard" onClick={(e) => e.stopPropagation()}>
            <div className="faKicker">{t(many ? "fa.kickerMany" : "fa.kicker")}</div>
            <h2 className="faTitle">{t(many ? "fa.titleMany" : "fa.title")}</h2>
            <p className="faLead">
              {many
                ? t("fa.many", { k: info.progress, names })
                : `${info.wasCaptured ? t((info.missing === "hell" ? "fa.lostF" : "fa.lost") as MessageKey, { name }) : ""} ${t(
                    info.inMara ? "fa.where.mara" : info.inHumans ? "fa.where.humans" : "fa.where.out"
                  )}`}
            </p>
            <p className="faIntro">{t("fa.intro")}</p>
            <div className="faPaths">
              <div className="faPath">
                <div className="faPathName">{t("fa.666.name")}</div>
                <div className="faPathWhat">{t("fa.666.what")}</div>
                {pathStatus(`fa.666.${info.bet}`, info.bet === "available" || info.bet === "running", {
                  n: info.nidanas,
                  turns: info.betTurns,
                })}
              </div>
              <div className="faPath">
                <div className="faPathName">{t("fa.777.name")}</div>
                <div className="faPathWhat">{t("fa.777.what")}</div>
                {pathStatus(`fa.777.${info.d777}`, info.d777 === "ready")}
              </div>
              {info.redeem !== "off" && <div className="faPath">
                <div className="faPathName">{t("fa.x3.name")}</div>
                <div className="faPathWhat">{t("fa.x3.what")}</div>
                {pathStatus(`fa.x3.${info.redeem}`, info.redeem === "available", { n: info.nidanas })}
                {info.redeem === "available" && canAct && pickNid === null && (
                  <button type="button" className="faRedeem" onClick={() => setPickNid([])}>
                    {t("fa.x3.choose")}
                  </button>
                )}
              </div>}
            </div>
            {pickNid !== null && info.redeem === "available" && canAct && (() => {
              const carried = state.avatarNidana[viewer] ?? {};
              const free = freeNidanas(state, viewer);
              const cost = info.cost;
              const c = redeemConsequences(state, viewer, pickNid);
              const avName = (ks: RealmPieceKind[]) => ks.map((k) => REALM_AVATAR_NAME[k]).join(", ");
              return (
                <div className="faPick">
                  <div className="faPickTitle">{t("fa.x3.pick", { name, n: cost })}</div>
                  <div className="faPickCoins">
                    {ORDER.filter((k) => carried[k]).map((k) => {
                      const id = carried[k] as NidanaId;
                      const usable = free.includes(id);
                      const sel = pickNid.includes(id);
                      return (
                        <button
                          type="button"
                          key={k}
                          disabled={!usable}
                          className={"faPickCoin" + (sel ? " sel" : "")}
                          onClick={() =>
                            setPickNid((cur) =>
                              cur === null ? cur : cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < cost ? [...cur, id] : cur
                            )
                          }
                        >
                          <img src={NIDANA_NUMBER_IMAGE[id]} alt="" draggable={false} />
                          <span>{REALM_AVATAR_NAME[k]}</span>
                          <i>{!usable ? t("nid.locked") : sel ? "✓" : ""}</i>
                        </button>
                      );
                    })}
                  </div>
                  <div className="faPickCount">
                    {t("fa.x3.selected")} <b>{pickNid.length}/{cost}</b>
                  </div>
                  {c.loseShield.length > 0 && <div className="faPickBad">{t("fa.x3.loseShield", { names: avName(c.loseShield) })}</div>}
                  {c.linksBroken.length > 0 && (
                    <div className="faPickBad">{t("fa.x3.linkBroken", { pairs: c.linksBroken.map((n) => `${n} + ${n + 1}`).join(", ") })}</div>
                  )}
                  {c.linksKept.length > 0 && (
                    <div className="faPickGood">{t("fa.x3.linkKept", { pairs: c.linksKept.map((n) => `${n} + ${n + 1}`).join(", ") })}</div>
                  )}
                  <div className="faPickBtns">
                    <button type="button" className="faClose" onClick={() => setPickNid(null)}>
                      {t("fa.x3.cancel")}
                    </button>
                    <button
                      type="button"
                      className="faRedeem"
                      disabled={pickNid.length !== cost}
                      onClick={() => {
                        onRedeem(viewer, info.missing, pickNid);
                        setPickNid(null);
                        setOpen(false);
                      }}
                    >
                      {t("fa.x3.button", { name, n: cost })}
                    </button>
                  </div>
                </div>
              );
            })()}
            <p className="faMotto">{t("fa.motto")}</p>
            <button type="button" className="faClose" onClick={() => setOpen(false)}>
              {t("fa.close")}
            </button>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}

const CSS = `
.faChip { position: fixed; top: max(10px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  z-index: 100000; padding: 8px 18px; border-radius: 999px; border: 1px solid rgba(245,215,110,.9);
  background: linear-gradient(180deg, #3a3012, #1f1906); color: #ffe9a8; font: 800 14px/1 Cinzel, Georgia, serif;
  letter-spacing: .08em; cursor: pointer; box-shadow: 0 0 18px rgba(245,215,110,.45);
  animation: faPulse 2.4s ease-in-out infinite; }
@keyframes faPulse { 50% { box-shadow: 0 0 30px rgba(245,215,110,.85); } }
.faOverlay { position: fixed; inset: 0; z-index: 100001; background: rgba(2,4,10,.78);
  display: flex; align-items: center; justify-content: center; padding: 12px; }
.faCard { width: min(860px, 100%); max-height: 100%; overflow-y: auto; border-radius: 28px;
  background: radial-gradient(120% 90% at 50% 0%, #2a2212 0%, #0d0b07 70%); border: 1px solid rgba(245,215,110,.55);
  color: #efe6d2; padding: 18px 22px 16px; text-align: center; font-family: Georgia, 'Times New Roman', serif;
  box-shadow: 0 20px 60px rgba(0,0,0,.7); }
.faKicker { font: 700 12px/1 Cinzel, Georgia, serif; letter-spacing: .3em; color: rgba(245,215,110,.85); }
.faTitle { margin: 8px 0 6px; font: 800 clamp(18px, 3.2vw, 28px)/1.15 Cinzel, Georgia, serif; color: #f5d76e;
  white-space: pre-line; letter-spacing: .04em; }
.faLead { margin: 0 auto 6px; max-width: 640px; font-size: 14px; line-height: 1.4; }
.faIntro { margin: 4px 0 10px; font-size: 14px; opacity: .9; }
.faPaths { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); grid-auto-flow: column; gap: 10px; }
.faPath { border-radius: 22px; border: 1px solid rgba(245,215,110,.3); background: rgba(255,255,255,.04);
  padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; text-align: left; }
.faPathName { font: 800 14px/1.1 Cinzel, Georgia, serif; color: #f5d76e; letter-spacing: .05em; text-align: center; }
.faPathWhat { font-size: 13px; line-height: 1.35; flex: 1; }
.faStatus { font-size: 12.5px; line-height: 1.3; padding: 6px 8px; border-radius: 12px;
  background: rgba(255,120,90,.12); color: #ffc9b8; }
.faStatus.ok { background: rgba(120,220,140,.14); color: #bff2c8; }
.faRedeem { margin-top: 2px; border-radius: 999px; border: 1px solid rgba(245,215,110,.9);
  background: linear-gradient(180deg, #5a4614, #2b220a); color: #ffe9a8; font: 800 12.5px/1.2 Cinzel, Georgia, serif;
  padding: 9px 10px; cursor: pointer; }
.faPick { margin-top: 12px; padding: 12px; border-radius: 20px; border: 1px solid rgba(245,215,110,.45); background: rgba(255,255,255,.03); }
.faPickTitle { font-size: 14px; margin-bottom: 8px; }
.faPickCoins { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.faPickCoin { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 2px; width: 70px; padding: 6px 2px;
  border-radius: 16px; background: rgba(255,255,255,.05); border: 1px solid transparent; font-size: 11.5px; }
.faPickCoin img { width: 40px; height: 40px; }
.faPickCoin.sel { background: rgba(245,215,110,.18); border-color: rgba(245,215,110,.8); }
.faPickCoin:disabled { opacity: .35; cursor: not-allowed; }
.faPickCoin i { font-style: normal; color: #f5d76e; min-height: 14px; }
.faPickCount { margin: 8px 0 4px; font-size: 13px; }
.faPickBad { font-size: 12.5px; color: #ffc9b8; margin-top: 3px; }
.faPickGood { font-size: 12.5px; color: #bff2c8; margin-top: 3px; }
.faPickBtns { display: flex; gap: 8px; justify-content: center; margin-top: 10px; flex-wrap: wrap; }
.faRedeem:disabled { opacity: .4; cursor: not-allowed; }
.faMotto { margin: 12px 0 8px; font-style: italic; font-size: 13.5px; color: rgba(245,215,110,.9); }
.faClose { border-radius: 999px; border: 1px solid rgba(239,230,210,.5); background: transparent; color: #efe6d2;
  font: 700 13px/1 Cinzel, Georgia, serif; padding: 9px 22px; cursor: pointer; letter-spacing: .1em; }
.faHint { position: fixed; left: 50%; bottom: max(14px, env(safe-area-inset-bottom)); transform: translateX(-50%);
  z-index: 100000; display: flex; gap: 10px; align-items: center; max-width: min(560px, 92vw);
  padding: 10px 16px; border-radius: 999px; background: rgba(12,10,6,.92); border: 1px solid rgba(245,215,110,.6);
  color: #efe6d2; font: 13px/1.35 Georgia, serif; cursor: pointer; animation: faIn .4s ease-out both; }
.faHint img { width: 34px; height: 34px; flex: none; }
.faHint b { display: block; color: #f5d76e; font: 800 12.5px/1.2 Cinzel, Georgia, serif; letter-spacing: .08em; }
@keyframes faIn { from { opacity: 0; transform: translate(-50%, 12px); } to { opacity: 1; transform: translate(-50%, 0); } }
@media (max-height: 480px) {
  .faCard { padding: 10px 14px 10px; border-radius: 20px; }
  .faTitle { font-size: 17px; margin: 4px 0; }
  .faLead, .faIntro { font-size: 12px; margin-bottom: 4px; }
  .faPathWhat { font-size: 11.5px; }
  .faStatus { font-size: 11px; padding: 4px 6px; }
  .faMotto { margin: 6px 0 4px; font-size: 11.5px; }
}
@media (max-width: 560px) { .faPaths { grid-auto-flow: row; grid-template-columns: 1fr; } }
`;

export default FinalAttachment;

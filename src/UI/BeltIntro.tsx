// src/UI/BeltIntro.tsx — 20 dic 2026, Samsara Matrix: cinta negra.
//
// Federico, tras un rato jugando: «como soy super distraído no sabía qué
// estaba haciendo… solo movía una ficha sin propósito. Y luego recordé que
// la idea era llevar las fichas a las casillas negras». Al empezar una
// partida de cinta sale un cartel con el objetivo (con voz si el jugador
// eligió VOZ o AMBOS). Al cerrarlo queda una pastilla arriba con el
// progreso de cada color, que vuelve a abrir el cartel. No toca reglas.
import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";
import type { GameState } from "../game/types";
import { ruleVariantOf, beltOf, presenceProgress } from "../game/belts/belts";
import { countNirvanaFormationProgress } from "../game/victory/nirvana";
import { RealmWheel } from "./RealmWheel";
import { REALM_PIECE_ORDER, type RealmPieceKind } from "../game/types";
import { useNarration } from "./narrator";
import { playThunder } from "./thunder";
import boltImg from "../assets/rayo.webp";

type Props = {
  state: GameState;
  hold: boolean;
  /** 20 dic 2026 — El Rayo de Bruno: hay jugada del Cochino solo para quien juega en esta pantalla. */
  lightningReady?: boolean;
  /** El Rayo está disponible para quien juega en esta pantalla (aún sin tirar). */
  lightningOwned?: boolean;
  /** Avatar obligado a jugar primero por el impulso del Cochino (nombre), o null. */
  pigForcedName?: string | null;
  /** 23 dic 2026 — avisa cuando un cartel de la cinta está en pantalla (pausa reloj, Buddha y AUTO). */
  onShowingChange?: (showing: boolean) => void;
  onLightning?: () => void;
  /** Partida recuperada: el cartel ya se leyó; el botón «?» lo vuelve a abrir. */
  alreadySeen?: boolean;
};

export function BeltIntro({ alreadySeen = false, state, hold, lightningReady = false, lightningOwned = false, pigForcedName = null, onLightning, onShowingChange }: Props) {
  const { t } = useI18n();
  const belt = beltOf(state, "P1")?.belt;
  // Se abre sola una vez por partida, cuando ya no hay presentación en pantalla.
  const [closedFor, setClosedFor] = useState<string | null>(alreadySeen ? state.gameId : null);
  const [reopen, setReopen] = useState(false);
  const gid = state.gameId;
  // 23 dic 2026 — también la cinta de Margot (?cinta=margot-bruno).
  // 28 dic 2026 — y la de Oriol (?cinta=oriol): sistema completo, salida por Humanos con loto.
  const known = belt === "bruno" || belt === "margot" || belt === "oriol";
  const K = (k: string) => `belt.${belt === "margot" || belt === "oriol" ? belt : "bruno"}.${k}` as MessageKey;
  const oriol = belt === "oriol";
  const open = known && ((!hold && closedFor !== gid) || reopen);
  const close = () => {
    setClosedFor(gid);
    setReopen(false);
  };

  // 20 dic 2026 — Federico: la voz debe leer todo el cartel, no un resumen.
  const pigImpulse = !!beltOf(state, "P1")?.impulses.includes("PIG");
  const rayo = !!beltOf(state, "P1")?.lightning;
  // 22 dic 2026 — rival con otra cinta (Buddha-Margot).
  // 25 dic 2026 — variante de dados por Veneno (?dados=cochino | serpiente).
  const variant = ruleVariantOf(beltOf(state, "P1"));
  const vparts = variant?.split("+") ?? [];
  const dv = vparts.find((v) => v === "dados-cochino" || v === "dados-serpiente");
  const diceKey = dv ? (`belt.${dv}` as MessageKey) : null;
  // 27 dic 2026 — ?retro=1: retroceso con el dado menor.
  const retroKey = vparts.includes("retro") ? ((belt === "margot" || belt === "oriol" ? "belt.retro.margot" : "belt.retro.bruno") as MessageKey) : null;
  const rivalMargot = belt === "bruno" && beltOf(state, "P2")?.belt === "margot";
  const mirrorMargot = belt === "margot" && beltOf(state, "P2")?.belt === "margot";
  const rivalBruno = belt === "margot" && beltOf(state, "P2")?.belt === "bruno";
  // Los textos en mayúsculas (cabecera y título) se pasan a minúsculas para
  // que la voz no los deletree; los nombres propios recuperan su mayúscula.
  const calm = (x: string) =>
    x
      .toLowerCase()
      .replace(/\s*·\s*/g, ", ")
      .replace(/^\p{L}/u, (c) => c.toUpperCase())
      .replace(/\b(bruno|avatares|avatars)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
  const spoken = [
    calm(t(K("kicker"))),
    calm(t(K("title"))),
    t("belt.youAre", { name: t(K("name")) }),
    t(K("win")),
    t("beltWin.pairTip").replace("🛡️", "").trim(),
    t(K("capture")),
    t(K("venom")),
    ...(belt === "margot" ? [t("belt.margot.how")] : []),
    ...(oriol ? [t("belt.oriol.how"), t("belt.oriol.lotus")] : []),
    ...(diceKey ? [t(diceKey)] : []),
    ...(retroKey ? [t(retroKey)] : []),
    ...(pigImpulse ? [t("belt.bruno.pig")] : []),
    ...(rayo ? [t("belt.bruno.rayo").replace("⚡", "").trim()] : []),
    ...(rivalMargot ? [t("belt.rivalMargot").split("**").join("")] : []),
    ...(rivalBruno ? [t("belt.rivalBruno").split("**").join("")] : []),
    ...(mirrorMargot ? [t("belt.rivalMargotMirror").split("**").join("")] : []),
  ]
    .map((x) => x.replace(/[.\s]*$/, "."))
    .join(" ");
  // 20 dic 2026 — Federico: el Rayo necesita presencia teatral («llegué al
  // final… no vi ninguna pista de cómo invocarlo»). La primera vez de cada
  // jugador en la partida que tiene el Rayo —antes o después de tirar— baja
  // un rayo desde arriba, suena el trueno y el cartel explica cómo se invoca.
  // Después, cada turno con el Rayo, queda arriba el botón ⚡ (o una pista
  // si todavía hay que tirar o si esa tirada no deja mover al Cochino).
  // 23 dic 2026 — Federico: «pon esta info en un cartel aparte… anti zombies».
  // Justo después del cartel de la cinta, una vez por partida: qué significan
  // ⚔️ 🛡️ ⚠️ sobre cada destino (src/game/moveHints.ts).
  const [zombieSeen, setZombieSeen] = useState<string | null>(alreadySeen ? state.gameId : null);
  const zombie = known && closedFor === gid && zombieSeen !== gid && !open && !state.winner;
  const closeZombie = () => setZombieSeen(gid);
  const [calledFor, setCalledFor] = useState<string[]>([]);
  const callKey = `${gid}|${state.turn}`;
  const calling = lightningOwned && !open && !(known && closedFor === gid && zombieSeen !== gid) && !state.winner && !calledFor.includes(callKey);
  const showing = open || calling || zombie;
  useEffect(() => {
    onShowingChange?.(showing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);
  const dismissCall = () => setCalledFor((xs) => [...xs, callKey]);
  useEffect(() => {
    if (calling) playThunder();
  }, [calling]);
  const how = state.phase === "rolled" ? (lightningReady ? "belt.rayoCall.howNow" : "belt.rayoCall.howBlocked") : "belt.rayoCall.howRoll";
  useNarration(
    open
      ? spoken
      : zombie
        ? [t("zombie.title"), t("zombie.body"), t("zombie.cap"), t("zombie.pair"), t("zombie.danger"), t("zombie.none")]
            .map((x) => ["⚔️", "🛡️", "⚠️"].reduce((y, e) => y.split(e).join(""), x).trim().replace(/[.\s]*$/, "."))
            .join(" ")
        : calling ? `${t("belt.rayoCall.title")}. ${t("belt.rayoCall.body")} ${t(how)}` : null,
    { source: "lesson" }
  );

  if (!known) return null;
  const me = beltOf(state, "P1");
  const curSel = state.selectedPiece.P1 as string;
  const avatarChosen = REALM_PIECE_ORDER.includes(curSel as RealmPieceKind);
  const twoStep =
    me && me.venoms.length > 1 && state.turn === "P1" && state.phase === "rolled" && !pigForcedName
      ? avatarChosen && !state.selectedVenom.P1
        ? t(me.venoms.length > 2 ? "belt.step.venom3" : "belt.step.venom")
        : !avatarChosen
          ? t("belt.step.avatar")
          : null
      : null;
  const pig = pigImpulse;
  const w = oriol ? countNirvanaFormationProgress(state, "P1") : presenceProgress(state, "P1");
  const b = oriol ? countNirvanaFormationProgress(state, "P2") : presenceProgress(state, "P2");

  return createPortal(
    <>
      <style>{CSS}</style>
      {/* 26 dic 2026 — Federico (móvil apaisado): «el cartel tapa el tablero».
          Píldora de progreso y avisos van juntos en una columna: arriba al
          centro en pantallas grandes, a la izquierda (sobre la pintura, fuera
          de la rueda) en móviles apaisados. */}
      <div className="biStack">
      {!open && !state.winner && (
        <button type="button" className="biChip" onClick={() => setReopen(true)}>
          <span className="biDot" />
          {oriol
            ? t("belt.chipOriol", { w, b })
            : rivalMargot
            ? t("belt.chipVsMargot", { w, b })
            : rivalBruno
              ? t("belt.chipVsBruno", { w, b })
              : mirrorMargot
                ? t("belt.chipMargotMirror", { w, b })
            : `${t("belt.bruno.chip")} · ○ ${w}/6 · ● ${b}/6`}
        </button>
      )}
      {!open && !calling && !state.winner && lightningReady && onLightning && (
        <button
          type="button"
          className={"biRayo" + (state.selectedPiece[state.turn] === "pig" ? " on" : "")}
          onClick={onLightning}
        >
          {t("belt.bruno.rayoBtn")}
        </button>
      )}
      {/* 23 dic 2026 — cintas con dos Venenos (Margot): Federico se quedó
          sin saber qué hacer. Dos pasos: Avatar y luego Veneno. */}
      {!open && !calling && !zombie && !state.winner && twoStep && (
        <div className="biRayoHint biPigHint">{twoStep}</div>
      )}
      {!open && !calling && !state.winner && pigForcedName && (
        <div className="biRayoHint biPigHint">{t("belt.pigForced", { name: pigForcedName })}</div>
      )}
      {!open && !calling && !state.winner && !pigForcedName && lightningOwned && !lightningReady && (
        <div className="biRayoHint">{t(state.phase === "rolled" ? "belt.rayoHint.blocked" : "belt.rayoHint.roll")}</div>
      )}
      </div>
      {zombie && (
        <div className="biCallOverlay" onClick={closeZombie}>
          <div className="biCallCard biZombie" onClick={(e) => e.stopPropagation()}>
            <div className="biBolt" aria-hidden>🧟</div>
            <div className="biKicker">{t("zombie.kicker")}</div>
            <h2 className="biTitle">{t("zombie.title")}</h2>
            <p className="biCallBody">{t("zombie.body")}</p>
            <ul className="biZList">
              <li><span>⚔️</span>{t("zombie.cap").replace("⚔️", "").trim()}</li>
              <li><span>🛡️</span>{t("zombie.pair").replace("🛡️", "").trim()}</li>
              <li><span>⚠️</span>{t("zombie.danger").replace("⚠️", "").trim()}</li>
              <li><span /> {t("zombie.none")}</li>
            </ul>
            <div className="biCallBtns">
              <button type="button" className="biGo" onClick={closeZombie}>
                {t("zombie.ok")}
              </button>
            </div>
          </div>
        </div>
      )}
      {calling && (
        <div className="biCallOverlay" onClick={dismissCall}>
          <div className="biFlashScreen" />
          <img className="biBoltImg" src={boltImg} alt="" aria-hidden />
          <div className="biCallCard" onClick={(e) => e.stopPropagation()}>
            <div className="biBolt" aria-hidden>⚡</div>
            <div className="biKicker">{t("belt.rayoCall.kicker")}</div>
            <h2 className="biTitle">{t("belt.rayoCall.title")}</h2>
            <p className="biCallBody">{t("belt.rayoCall.body")}</p>
            <p className="biCallHow">{t(how)}</p>
            <div className="biCallBtns">
              {lightningReady && onLightning ? (
                <>
                  <button
                    type="button"
                    className="biRayoBig"
                    onClick={() => {
                      dismissCall();
                      onLightning();
                    }}
                  >
                    {t("belt.rayoCall.invoke")}
                  </button>
                  <button type="button" className="biGo" onClick={dismissCall}>
                    {t("belt.rayoCall.notNow")}
                  </button>
                </>
              ) : (
                <button type="button" className="biGo" onClick={dismissCall}>
                  {t("belt.rayoCall.ok")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {open && (
        <div className="biOverlay" onClick={close}>
          <div className="biCard" onClick={(e) => e.stopPropagation()}>
            <div className="biKicker">{t(K("kicker"))}</div>
            <h2 className="biTitle">{t(K("title"))}</h2>
            {/* 28 dic 2026 — la rueda con los colores y sus nombres: la meta brilla. */}
            {me && (
              <RealmWheel
                goal={me.destination as "PRETA" | "NARAKA" | "HUMAN"}
                starts={[
                  { pos: state.realmPieces.P1.hungry_ghost?.pos ?? 0, light: true },
                  { pos: state.realmPieces.P2.hungry_ghost?.pos ?? 0, light: false },
                ]}
              />
            )}
            <p className="biYouAre">{t("belt.youAre", { name: t(K("name")) })}</p>
            {/* 28 dic 2026 — glosario en palabras de calle, a un toque. */}
            <details className="biGloss">
              <summary>{t("gloss.open")}</summary>
              <dl>
                {(oriol
                  ? ["samsara", "avatar", "venenos", "mara", "loto", "nidanas", "666", "777"]
                  : ["samsara", "avatar", "venenos", "mara"]
                ).map((g) => (
                  <Fragment key={g}>
                    <dt>{t(`gloss.${g}` as MessageKey)}</dt>
                    <dd>{t(`gloss.${g}.def` as MessageKey)}</dd>
                  </Fragment>
                ))}
              </dl>
            </details>

            <ul className="biList">
              <li>{t(K("win"))}</li>
              {/* 23 dic 2026 — Federico: la clave estratégica, destacada, para que
                  el novato sepa qué hacer entre tanta información. */}
              <li className="biKey">{t("beltWin.pairTip")}</li>
              <li>{t(K("capture"))}</li>
              <li>{t(K("venom"))}</li>
              {belt === "margot" && <li>{t("belt.margot.how")}</li>}
              {oriol && <li>{t("belt.oriol.how")}</li>}
              {oriol && <li className="biKey">{t("belt.oriol.lotus")}</li>}
              {diceKey && <li>{t(diceKey)}</li>}
              {retroKey && <li className="biKey">{t(retroKey)}</li>}
              {pig && <li>{t("belt.bruno.pig")}</li>}
              {rayo && <li>{t("belt.bruno.rayo")}</li>}
              {mirrorMargot && (
                <li className="biRival">
                  {t("belt.rivalMargotMirror")
                    .split("**")
                    .map((part, i) => (i % 2 ? <strong key={i} className="biPower">{part}</strong> : part))}
                </li>
              )}
              {rivalBruno && (
                <li className="biRival">
                  {t("belt.rivalBruno")
                    .split("**")
                    .map((part, i) => (i % 2 ? <strong key={i} className="biPower">{part}</strong> : part))}
                </li>
              )}
              {rivalMargot && (
                <li className="biRival">
                  {t("belt.rivalMargot")
                    .split("**")
                    .map((part, i) => (i % 2 ? <strong key={i} className="biPower">{part}</strong> : part))}
                </li>
              )}
            </ul>
            <button type="button" className="biGo" onClick={close}>
              {t(K("go"))}
            </button>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}

const CSS = `
.biStack { position: fixed; top: max(10px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  z-index: 100000; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; }
.biStack > * { pointer-events: auto; }
.biChip { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px;
  border: 1px solid rgba(239,230,210,.6); background: rgba(10,10,12,.88); color: #efe6d2;
  font: 700 13px/1 Cinzel, Georgia, serif; letter-spacing: .06em; cursor: pointer; white-space: nowrap; }
.biRayo { padding: 13px 24px; border-radius: 999px; border: 2px solid #ffe27a;
  background: linear-gradient(180deg, #3b3410, #15130a); color: #fff3b0; cursor: pointer; white-space: nowrap;
  font: 800 16px/1 Cinzel, Georgia, serif; letter-spacing: .06em; box-shadow: 0 0 16px rgba(255,226,122,.5);
  animation: biFlash 1.8s ease-in-out infinite; }
/* 26 dic 2026 — Federico (móvil): el cartel anti-zombis no cabía y no se
   podía bajar hasta «ESTOY DESPIERTO». Ahora el fondo hace scroll, la
   tarjeta nunca se corta por arriba y el botón queda siempre visible. */
.biCallOverlay { position: fixed; inset: 0; z-index: 100002; background: rgba(2,4,10,.6);
  display: flex; align-items: safe center; justify-content: center;
  padding: max(16px, env(safe-area-inset-top)) 12px max(16px, env(safe-area-inset-bottom));
  overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.biCallOverlay > .biCallCard { margin: auto 0; flex-shrink: 0; }
.biZombie .biCallBtns { position: sticky; bottom: -18px; padding: 10px 0 4px;
  background: linear-gradient(180deg, rgba(12,11,6,0), #0c0b06 40%); }
@media (max-height: 760px), (max-width: 480px) {
  .biZombie { padding: 12px 14px 14px; }
  .biZombie .biBolt { font-size: 38px; margin-bottom: 2px; }
  .biZombie .biTitle { font-size: 22px; margin: 2px 0 6px; }
  .biZombie .biCallBody { font-size: 14px; margin-bottom: 6px; }
  .biZList { margin: 6px 0 8px; }
  .biZList li { font-size: 14px; margin: 5px 0; gap: 9px; }
  .biZList li span { flex-basis: 28px; height: 28px; font-size: 16px; }
}
.biFlashScreen { position: fixed; inset: 0; pointer-events: none; background: #fffbe0;
  animation: biStrike 1.2s ease-out both; }
@keyframes biStrike { 0% { opacity: 0; } 6% { opacity: .9; } 14% { opacity: .05; } 22% { opacity: .75; } 40%, 100% { opacity: 0; } }
.biBoltImg { position: fixed; left: 50%; top: 0; height: 92vh; width: auto; transform: translate(-50%, -100%);
  pointer-events: none; filter: drop-shadow(0 0 30px rgba(140,200,255,.9));
  animation: biBoltFall 1.6s cubic-bezier(.2,.9,.3,1) both; }
@keyframes biBoltFall { 0% { transform: translate(-50%, -100%); opacity: 1; }
  22% { transform: translate(-50%, 0); opacity: 1; } 30% { opacity: .35; } 38% { opacity: 1; }
  70% { opacity: .9; } 100% { transform: translate(-50%, 0); opacity: .18; } }
.biCallHow { margin: -4px auto 14px; max-width: 440px; font-size: 15px; line-height: 1.4; font-weight: 700; color: #ffe27a; }
.biRayoHint { padding: 9px 18px; border-radius: 999px; border: 1px dashed rgba(255,226,122,.7);
  background: rgba(20,18,8,.85); color: #ffe9a0; white-space: nowrap; pointer-events: none;
  font: 700 13px/1 Cinzel, Georgia, serif; letter-spacing: .05em; }
.biPigHint { border-style: solid; border-color: rgba(255,170,190,.8); color: #ffd6e0; background: rgba(30,10,16,.88); }
.biZombie .biBolt { position: static; display: block; margin: 0 auto 6px; font-size: 54px; line-height: 1; transform: none; animation: none; }
.biYouAre { margin: -4px 0 12px; text-align: center; font-size: 17px; font-weight: 700; color: #ffd75a; letter-spacing: .04em; }
.biZList { list-style: none; margin: 10px 0 14px; padding: 0; text-align: left; }
.biZList li { display: flex; gap: 12px; align-items: flex-start; margin: 8px 0; font-size: 16px; line-height: 1.35; color: #f2e8d4; }
.biZList li span { flex: 0 0 34px; height: 34px; border-radius: 50%; background: rgba(0,0,0,.6); border: 2px solid rgba(255,255,255,.35); display: grid; place-items: center; font-size: 19px; }
.biCallCard { position: relative; width: min(520px, 100%); border-radius: 28px; padding: 18px 22px 18px; text-align: center;
  background: radial-gradient(120% 90% at 50% 0%, #3a3210 0%, #0c0b06 72%); border: 1px solid #ffe27a; color: #fff6cf;
  font-family: Georgia, 'Times New Roman', serif; box-shadow: 0 0 60px rgba(255,226,122,.45), 0 20px 60px rgba(0,0,0,.7);
  animation: biCardIn .35s ease-out .45s both, biShake .5s ease-out .8s both; }
@keyframes biCardIn { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: scale(1); } }
@keyframes biShake { 0% { transform: translate(0,0) } 20% { transform: translate(-6px,3px) } 40% { transform: translate(5px,-3px) }
  60% { transform: translate(-3px,2px) } 80% { transform: translate(2px,-1px) } 100% { transform: translate(0,0) } }
.biBolt { font-size: 64px; line-height: 1; filter: drop-shadow(0 0 18px #ffe27a); animation: biBoltPulse 1.6s ease-in-out infinite; }
@keyframes biBoltPulse { 50% { transform: scale(1.12); filter: drop-shadow(0 0 30px #fff3b0); } }
.biCallBody { margin: 0 auto 14px; max-width: 440px; font-size: 15px; line-height: 1.45; }
.biCallBtns { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.biRayoBig { border-radius: 999px; border: 1px solid #ffe27a; background: linear-gradient(180deg, #a88b1c, #4a3f10);
  color: #fff; font: 800 15px/1 Cinzel, Georgia, serif; padding: 13px 26px; cursor: pointer; letter-spacing: .08em;
  box-shadow: 0 0 24px rgba(255,226,122,.8); }
.biRayo.on { background: linear-gradient(180deg, #8a7417, #3b3410); animation: none; box-shadow: 0 0 26px rgba(255,226,122,.95); }
@keyframes biFlash { 50% { box-shadow: 0 0 30px rgba(255,226,122,.95); } }
.biRival { color: #e9c8ff; }
.biList li.biKey { color: #fff; font-weight: 700; font-size: 1.06em; background: rgba(255,226,122,.1);
  border: 1px solid rgba(255,226,122,.55); border-radius: 12px; padding: 8px 10px 8px 12px; }
.biList li.biKey::before { display: none; }
/* 23 dic 2026 — Federico: las diferencias de poder, grandes, en blanco y subrayadas. */
.biPower { color: #fff; font-size: 1.12em; font-weight: 800; text-decoration: underline;
  text-decoration-color: #c9a0ff; text-decoration-thickness: 2px; text-underline-offset: 3px; }
.biList li.biRival::before { background: #6b2fa0; border-color: #c9a0ff; }
.biDot { width: 12px; height: 12px; border-radius: 50%; background: #111; border: 2px solid #8a8a8a; flex: none; }
.biOverlay { position: fixed; inset: 0; z-index: 100001; background: rgba(2,4,10,.72);
  display: flex; align-items: center; justify-content: center; padding: 16px; }
.biCard { width: min(560px, 100%); max-height: 100%; overflow-y: auto; border-radius: 28px;
  background: radial-gradient(120% 90% at 50% 0%, #26262a 0%, #0a0a0c 70%); border: 1px solid rgba(239,230,210,.45);
  color: #efe6d2; padding: 20px 22px 18px; text-align: center; font-family: Georgia, 'Times New Roman', serif;
  box-shadow: 0 20px 60px rgba(0,0,0,.7); }
.realmWheelWrap { margin: 2px 0 6px; }
.realmWheel .rwSector { cursor: pointer; }
.rwMeaning { min-height: 2.6em; max-width: 440px; margin: 0 auto; text-align: center;
  font: italic 14.5px/1.35 Georgia, serif; color: rgba(245,215,110,.95); }
.biGloss { margin: 8px 0 4px; text-align: left; }
.biGloss summary { cursor: pointer; text-align: center; font: 800 13px/1.2 system-ui, sans-serif;
  color: #f5d76e; letter-spacing: .03em; list-style: none; padding: 6px 0; }
.biGloss summary::-webkit-details-marker { display: none; }
.biGloss dl { margin: 6px 0 0; display: grid; grid-template-columns: max-content 1fr; gap: 6px 12px;
  font: 14px/1.35 Georgia, serif; color: rgba(239,230,210,.92); }
.biGloss dt { font-weight: 800; color: #fff; }
.biGloss dd { margin: 0; }
.realmWheel { display: block; width: min(280px, 66vw); height: auto; margin: 6px auto 4px; }
.realmWheel .rwName { font: 800 12.5px/1 system-ui, sans-serif; letter-spacing: .04em; text-transform: uppercase; }
.realmWheel .rwSub { font: 700 9.5px/1 system-ui, sans-serif; opacity: .92; }
.realmWheel .rwCenter { font: 700 9px/1 Cinzel, Georgia, serif; fill: rgba(239,230,210,.8); letter-spacing: .1em; }
@media (max-height: 600px) { .realmWheel { width: min(170px, 40vw); } }
.biKicker { font: 700 12px/1 Cinzel, Georgia, serif; letter-spacing: .3em; color: rgba(239,230,210,.75); }
.biTitle { margin: 10px 0 12px; font: 800 clamp(20px, 3.4vw, 28px)/1.15 Cinzel, Georgia, serif; color: #fff; letter-spacing: .04em; }
.biList { margin: 0 auto 14px; padding: 0; list-style: none; text-align: left; max-width: 460px;
  display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.4; }
.biList li { padding-left: 22px; position: relative; }
.biList li::before { content: ""; position: absolute; left: 4px; top: 7px; width: 9px; height: 9px; border-radius: 50%; background: #111; border: 1.5px solid #9a9a9a; }
.biGo { border-radius: 999px; border: 1px solid rgba(239,230,210,.8); background: linear-gradient(180deg, #3a3a40, #16161a);
  color: #fff; font: 800 14px/1 Cinzel, Georgia, serif; padding: 11px 28px; cursor: pointer; letter-spacing: .1em; }
@media (max-height: 480px) {
  .biCard { padding: 12px 16px; }
  .biTitle { font-size: 18px; margin: 6px 0 8px; }
  .biList { font-size: 13px; gap: 5px; margin-bottom: 10px; }
}

/* 26 dic 2026 — móvil apaisado: columna a la izquierda, sobre la pintura. */
@media (orientation: landscape) and (max-height: 600px) {
  .biStack { left: max(8px, env(safe-area-inset-left)); transform: none; align-items: flex-start;
    width: min(31vw, 270px); gap: 6px; }
  .biChip, .biRayoHint, .biRayo { white-space: normal; text-align: left; max-width: 100%; }
  .biChip { font-size: 10.5px; line-height: 1.3; padding: 6px 10px; border-radius: 14px; letter-spacing: .03em; }
  .biRayoHint { font-size: 11px; line-height: 1.3; padding: 7px 10px; border-radius: 14px; letter-spacing: .02em; }
  .biRayo { font-size: 12px; line-height: 1.2; padding: 9px 14px; border-radius: 16px; }
  /* 26 dic 2026 — Federico: «antes salían unas burbujas con las casillas».
     Las burbujas de destino viven arriba a la izquierda del lienzo y la
     columna de avisos las tapaba: en móvil apaisado bajan a la parte
     baja de la pintura (sobre la boca de Mara), encima del reloj. */
  .moveOptionsPanel { top: auto !important; bottom: 64px !important; }
}
/* 29 dic 2026 — Federico (iPhone 12): tocar con el dedo era «pura adivinanza».
   En pantallas bajas las burbujas de casilla se dibujan 1,7 veces más
   grandes: son el blanco seguro para el dedo. */
@media (orientation: landscape) and (max-height: 500px) {
  .moveOptionsPanel { transform: scale(1.7); transform-origin: bottom left; }
}
/* 27 dic 2026 — Federico: «¿por qué no salían los óvalos con las casillas?».
   Estaban, pero debajo de los dados de piedra (botón a z 999999), que en
   móvil apaisado caen justo encima. Las burbujas solo aparecen después de
   tirar, cuando los dados ya no hacen falta: van por encima de todo. */
.moveOptionsPanel { z-index: 1000001 !important; }
`;

export default BeltIntro;

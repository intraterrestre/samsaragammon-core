// src/game/tutorial/help.ts
//
// PLAY WITH BUDDHA — ayuda a demanda (2 octubre 2026).
//
// Lo que Buddha responde cuando el principiante toca su icono y pregunta.
// Todo sale del GameState real y de las mismas funciones con las que el
// motor decide (legalMoves, nirvana, dharma777...): Buddha nunca puede
// decir algo que el juego no haría. Funciones puras, sin efectos: la
// ayuda no es una jugada y no toca el estado.
//
// Multilingüe: los textos viven en src/i18n (en.ts, es.ts); aquí solo se
// eligen las claves y se rellenan los datos.

import { humansRevealed } from "../rules/humansReveal";
import type { BasePieceKind, GameState, PieceKind, PlayerId, RealmPieceKind } from "../types";
import { REALM_PIECE_ORDER } from "../types";
import { REALM_AVATAR_NAME } from "../realmAvatarNames";
import { canonicalRealmFromPos } from "../../UI/realm";
import { beltOf, isDestination, maraRollsOf, presenceProgress } from "../belts/belts";
import { getAllLegalMoves, isPhase2 } from "../rules/legalMoves";
import { getPigForcedAvatar } from "../rules/getMoveOptionsForPlayer";
import { getDharma777Opportunity } from "../dharma777";
import { isVictoryEnabled, countNirvanaFormationProgress } from "../victory/nirvana";
import { finalAttachmentInfo, lastAttachmentActive } from "../finalAttachment";
import { translate, type Lang, type Vars } from "../../i18n";
import type { MessageKey } from "../../i18n/en";

export type HelpTopic = "now" | "win" | "happened";

const VENOMS: BasePieceKind[] = ["pig", "snake", "rooster"];

function make(lang: Lang) {
  const t = (key: MessageKey, vars?: Vars) => translate(lang, key, vars);
  const venom = (v: BasePieceKind) => t(`venom.${v}` as MessageKey);
  const piece = (k: PieceKind) =>
    VENOMS.includes(k as BasePieceKind)
      ? venom(k as BasePieceKind)
      : REALM_AVATAR_NAME[k as RealmPieceKind];
  const realm = (pos: number) => t(`realm.${canonicalRealmFromPos(pos)}` as MessageKey);
  const color = (p: PlayerId) => t(`color.${p}` as MessageKey);
  const list = (names: string[]) =>
    names.length <= 1
      ? names.join("")
      : `${names.slice(0, -1).join(", ")} ${t("list.or")} ${names[names.length - 1]}`;
  return { t, venom, piece, realm, color, list };
}

// ---------------------------------------------------------------- now
function whatCanIDoNow(state: GameState, player: PlayerId, lang: Lang): string[] {
  const { t, venom, piece, list, color } = make(lang);

  if (state.winner) return [t("help.gameOver", { color: color(state.winner) })];
  if (state.phase === "idle") return [t("help.roll")];

  const legal = getAllLegalMoves(state, player);
  if (legal.length === 0) return [t("help.noPath"), t("help.pressPass")];

  const lines: string[] = [];
  const [a, b] = state.rollOptions ?? [0, 0];
  const pig = getPigForcedAvatar(state, player);

  if (!isPhase2(state, player)) {
    const movable = [...new Set(legal.map((m) => m.option.pieceKind))];
    lines.push(t("help.rolled", { a, b }));
    lines.push(t("help.tapPiece", { pieces: list(movable.map(piece)) }));
  } else if (pig) {
    lines.push(t("help.pigForced", { name: REALM_AVATAR_NAME[pig] }));
    lines.push(t("help.tapPigAvatar", { name: REALM_AVATAR_NAME[pig] }));
  } else {
    const selected = state.selectedPiece[player] as RealmPieceKind;
    const avatars = [...new Set(legal.map((m) => m.avatar).filter(Boolean))] as RealmPieceKind[];
    if (!avatars.includes(selected)) {
      lines.push(t("help.tapAvatar", { names: list(avatars.map((k) => REALM_AVATAR_NAME[k])) }));
      lines.push(t("help.thenAnimal"));
    } else {
      const venoms = [
        ...new Set(legal.filter((m) => m.avatar === selected).map((m) => m.venom)),
      ].filter(Boolean) as BasePieceKind[];
      lines.push(t("help.avatarChosen", { name: REALM_AVATAR_NAME[selected] }));
      lines.push(t("help.tapVenom", { venoms: list(venoms.map(venom)) }));
    }
  }

  const captures = legal.filter((m) => m.option.meaning === "IMPACT");
  if (captures.length > 0) lines.push(t("help.redLine"));
  if (captures.some((m) => getDharma777Opportunity(state, player, m.option))) {
    lines.push(
      t(
        state.ruleVariants?.d777AnyRealm
          ? "help.dharmaFree"
          : state.ruleVariants?.d777HomeRealm
            ? "help.dharmaHome"
            : "help.dharma"
      )
    );
  }
  const collect = legal.some(
    (m) =>
      m.avatar !== null &&
      !state.avatarNidana[player]?.[m.avatar] &&
      !!state.boardNidanas[m.option.toPos] &&
      canonicalRealmFromPos(m.option.toPos) === m.avatar
  );
  if (collect) lines.push(t("help.collect"));
  const fa = finalAttachmentInfo(state, player);
  if (fa?.redeem === "available") lines.push(t("help.redeem", { name: REALM_AVATAR_NAME[fa.missing] }));
  return lines;
}

// ---------------------------------------------------------------- win
function howDoIWin(state: GameState, player: PlayerId, lang: Lang): string[] {
  const { t } = make(lang);
  // 20 dic 2026 — cintas que ganan por presencia (Bruno, Margot): sin lotos,
  // 666 ni 777. Federico leía aquí las reglas del Flechazo en la cinta negra.
  const belt = beltOf(state, player);
  if (belt && belt.victory === "presence") {
    const destPos = Array.from({ length: 24 }, (_, i) => i).find((i) => isDestination(state, player, i)) ?? 0;
    const r = canonicalRealmFromPos(destPos);
    const where = {
      realm: t(`realm.${r}` as MessageKey),
      color: t(`realmColor.${r}` as MessageKey),
      squares: realmSquares(r, t("list.and")),
    };
    const out = [
      t("beltWin.goal", where),
      t("beltWin.count", { n: presenceProgress(state, player), color: where.color }),
      // 20 dic 2026 — El Rayo de Bruno: la pista de Federico, con 5 en la cueva.
      ...(belt.lightning && presenceProgress(state, player) >= 5 ? [t("beltWin.rayo")] : []),
    ];
    // 23 dic 2026 — Federico: «lo más importante de la estrategia no lo
    // menciona el Buda»: dos Avatares propios en la misma casilla no pueden
    // ser capturados (el rival ni siquiera puede caer ahí). Consejo fijo y,
    // por Avatar, si está protegido en pareja o solo y expuesto.
    out.push(t("beltWin.pairTip"));
    const here = (pos: number) =>
      REALM_PIECE_ORDER.filter((k) => {
        const q = state.realmPieces[player]?.[k];
        return q && !q.inLimbo && q.pos === pos;
      }).length;
    for (const kind of REALM_PIECE_ORDER) {
      const p = state.realmPieces[player]?.[kind];
      const name = REALM_AVATAR_NAME[kind];
      if (!p) continue;
      if (p.inLimbo) {
        out.push(t("beltWin.inMara", { name }));
        continue;
      }
      const base = isDestination(state, player, p.pos)
        ? t("beltWin.there", { name, color: where.color })
        : t("beltWin.onWay", { name, pos: p.pos });
      out.push(`${base} · ${t(here(p.pos) >= 2 ? "beltWin.paired" : "beltWin.alone")}`);
    }
    return out;
  }
  const lines = [
    t("win.goal"),
    t("win.autoSeal"),
    t("win.revenge"),
    ...(lastAttachmentActive(state) ? [t("win.nidanaRedeem")] : []),
    t("win.count", { n: countNirvanaFormationProgress(state, player) }),
  ];
  if (!isVictoryEnabled(state, player)) lines.push(t("win.whitmanGate"));

  for (const kind of REALM_PIECE_ORDER) {
    const p = state.realmPieces[player]?.[kind];
    const name = REALM_AVATAR_NAME[kind];
    if (!p?.unlocked) {
      lines.push(t("win.notBorn", { name }));
      continue;
    }
    if (p.inLimbo) {
      lines.push(t("win.inMara", { name }));
      continue;
    }
    const sealed = !!state.consolidatedAvatars[player]?.[kind];
    const here = canonicalRealmFromPos(p.pos) === "humans";
    if (sealed && here) lines.push(t("win.sealedHere", { name }));
    else if (sealed) lines.push(t("win.sealedAway", { name }));
    else if (here && !humansRevealed(state)) lines.push(t("win.waitsReveal", { name }));
    else if (here) lines.push(t("win.hereUnsealed", { name }));
    else if (p.everCaptured) lines.push(t("win.willNeed", { name }));
    else lines.push(t("win.onWay", { name }));
  }
  return lines;
}

// ---------------------------------------------------------------- happened
/** Casillas de un reino en la rueda actual: «9–12», o «21, 22, 23 y 0» para Humanos. */
function realmSquares(r: string, and: string): string {
  const cells = Array.from({ length: 24 }, (_, i) => i).filter((i) => canonicalRealmFromPos(i) === r);
  const contiguous = cells.every((c, i) => i === 0 || c === cells[i - 1] + 1);
  if (contiguous) return `${cells[0]}–${cells[cells.length - 1]}`;
  const start = cells.findIndex((c, i) => i > 0 && c !== cells[i - 1] + 1);
  const ordered = [...cells.slice(start), ...cells.slice(0, start)];
  return `${ordered.slice(0, -1).join(", ")} ${and} ${ordered[ordered.length - 1]}`;
}
function whatJustHappened(state: GameState, lang: Lang): string[] {
  const { t, venom, piece, realm, color } = make(lang);
  const m = state.lastMove;
  if (!m) return [t("happened.nothing")];

  // 20 dic 2026 — Federico leyó «Oriol con el Cerdo de Infierno»: el
  // Veneno pegado al reino parecía su nombre. Ahora el Veneno va al final
  // y debajo se explica cada reino nombrado (color, casillas y Avatar).
  const isAvatar = REALM_PIECE_ORDER.includes(m.pieceKind as RealmPieceKind);
  const via =
    m.venomUsed && m.pieceKind !== m.venomUsed
      ? t("happened.via", { venom: venom(m.venomUsed as BasePieceKind) })
      : "";
  const lines = [
    t("happened.moved", {
      who: color(m.player),
      mover: t(isAvatar ? "happened.moverAvatar" : "happened.moverVenom", { name: piece(m.pieceKind) }),
      via,
      from: realm(m.fromPos),
      fromPos: m.fromPos,
      to: realm(m.toPos),
      toPos: m.toPos,
      value: m.chosenValue,
    }),
  ];
  const fromR = canonicalRealmFromPos(m.fromPos);
  const toR = canonicalRealmFromPos(m.toPos);
  for (const r of fromR === toR ? [fromR] : [fromR, toR]) {
    lines.push(
      t("happened.realm", {
        realm: t(`realm.${r}` as MessageKey),
        color: t(`realmColor.${r}` as MessageKey),
        squares: realmSquares(r, t("list.and")),
        avatar: REALM_AVATAR_NAME[r as RealmPieceKind],
      })
    );
  }

  if (m.didCapture && m.capturedPieceKind) {
    const rival: PlayerId = m.player === "P1" ? "P2" : "P1";
    lines.push(t("happened.captured", { victim: color(rival), piece: piece(m.capturedPieceKind) }));
    const victim = REALM_PIECE_ORDER.includes(m.capturedPieceKind as RealmPieceKind)
      ? state.realmPieces[rival]?.[m.capturedPieceKind as RealmPieceKind]
      : state.pieces[rival][m.capturedPieceKind as BasePieceKind];
    lines.push(victim && !victim.inLimbo ? t("happened.shielded") : t("happened.toMara", { n: maraRollsOf(state, rival) }));
  }
  if (m.captureWasAvailable && !m.didCapture) lines.push(t("happened.declined"));
  return lines;
}

export function getBuddhaHelp(
  state: GameState,
  player: PlayerId,
  topic: HelpTopic,
  lang: Lang = "en"
): string[] {
  if (topic === "now") return whatCanIDoNow(state, player, lang);
  if (topic === "win") return howDoIWin(state, player, lang);
  return whatJustHappened(state, lang);
}

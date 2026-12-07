// src/game/nidanaUses.ts
//
// 7 dic 2026 — pedido de Federico: «el jugador recoge Nidanas sin saber en
// qué gastarlas». Auditoría de TODOS los usos reales de las monedas Nidana
// en el código (reducer.ts, rules/nidanaLink.ts, FandangoWindow.tsx) y su
// estado AHORA para un jugador. Solo lectura; no cambia reglas.
//
//   Recoger   — cada Avatar recoge solo la moneda de SU reino, cayendo
//               exactamente en ella; lleva como mucho una.
//   Escudo    — gratis y automático: si capturan a un Avatar que lleva
//               moneda, no va a Mara; pierde la moneda (la roba el Avatar
//               atacante si va libre; si no, queda en el tablero).
//   Enlace    — dos monedas de números seguidos (3 y 4…): si capturan a
//               un Avatar tuyo sin moneda, pasa 3 lances en Mara, no 6.
//   Intercambio (Chat Fandango) — 1 por 1 con el rival, si él acepta.
//   Apuesta 666 (Chat Fandango) — 2 monedas; Avatar propio en Humanos sin
//               loto; el rival tiene que aceptarla. Si ganas, loto; si
//               pierdes, las 2 monedas vuelven al tablero.
//   Recuperar un loto (solo con ?ultimo=nidanas) — 3 monedas, en 5/6.
import { humansRevealed } from "./rules/humansReveal";
import { nidanaLinkLows, nidanaNumber } from "./rules/nidanaLink";
import { canonicalRealmFromPos } from "../UI/realm";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind } from "./types";
import type { NidanaId } from "./nidanas";
import { finalAttachmentInfo, freeNidanas, lastAttachmentActive } from "./finalAttachment";
import { countNirvanaFormationProgress } from "./victory/nirvana";

const other = (p: PlayerId): PlayerId => (p === "P1" ? "P2" : "P1");

export type NidanaUseState = "now" | "auto" | "no";

export function nidanaUses(s: GameState, p: PlayerId) {
  const carriedMap = s.avatarNidana[p] ?? {};
  const carriedBy = REALM_PIECE_ORDER.filter((k) => !!carriedMap[k]).map((k) => ({ kind: k, id: carriedMap[k] as NidanaId }));
  const coins = carriedBy.map((c) => c.id).sort((a, b) => nidanaNumber(a) - nidanaNumber(b));
  const locked: readonly NidanaId[] = s.snakeBet?.byPlayer === p ? s.snakeBet.stake ?? [] : [];
  const free = freeNidanas(s, p).length;
  const alive = REALM_PIECE_ORDER.filter((k) => {
    const a = s.realmPieces[p]?.[k];
    return a?.unlocked && !a.inLimbo;
  });
  const unprotected = alive.filter((k) => !carriedMap[k]);
  const links = nidanaLinkLows(carriedMap);
  const rivalCoins = Object.values(s.avatarNidana[other(p)] ?? {}).filter((x): x is NidanaId => !!x);
  const rivalCount = rivalCoins.length;
  // ¿Un intercambio te daría un enlace? (el rival tiene el número vecino
  // de una moneda tuya y tú tienes otra para dar a cambio)
  const linkByTrade =
    links.length === 0 &&
    coins.length >= 2 &&
    rivalCoins.some((r) => coins.some((m) => Math.abs(nidanaNumber(r) - nidanaNumber(m)) === 1));
  const betTargets: RealmPieceKind[] = humansRevealed(s)
    ? alive.filter((k) => {
        const a = s.realmPieces[p]![k]!;
        return canonicalRealmFromPos(a.pos) === "humans" && !s.consolidatedAvatars[p]?.[k];
      })
    : [];
  const betBusy = !!s.snakeBet || !!s.pendingSnakeBet;
  const fa = finalAttachmentInfo(s, p);
  // Hoy REDEEM_LOTUS_NIDANAS entrega las 3 primeras monedas libres en el
  // orden de los Avatares (Bruno→Whitman): esos Avatares pierden su escudo.
  const freeIds = freeNidanas(s, p);
  const redeemLoses = REALM_PIECE_ORDER.filter((k) => {
    const id = carriedMap[k];
    return !!id && freeIds.slice(0, 3).includes(id as NidanaId);
  });
  const variant = lastAttachmentActive(s);
  return {
    count: coins.length,
    coins,
    locked,
    carriedBy,
    unprotected,
    links,
    rivalCount,
    linkByTrade,
    trade: (s.pendingTrade ? "busy" : coins.length === 0 ? "needMine" : rivalCount === 0 ? "needRival" : "now") as
      | "now" | "busy" | "needMine" | "needRival",
    bet: (betBusy ? "busy" : free < 2 ? "needCoins" : betTargets.length === 0 ? "needTarget" : "now") as
      | "now" | "busy" | "needCoins" | "needTarget",
    betTargets,
    variant,
    redeem: (!variant ? "off" : fa?.redeem === "available" ? "now" : countNirvanaFormationProgress(s, p) < 5 ? "need5" : fa?.redeem === "needHumans" ? "needHumans" : "needCoins") as
      | "off" | "now" | "need5" | "needHumans" | "needCoins",
    redeemLoses,
    progress: countNirvanaFormationProgress(s, p),
    free,
  };
}

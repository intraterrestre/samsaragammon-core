// src/game/nirvanaPath.ts
//
// 7 dic 2026 — pedido de Federico: el indicador 666 → 777 (arriba a la
// derecha) abre «CAMINO AL NIRVANA»: los seis Avatares de un jugador, el
// estado de su loto, dónde están, el progreso real (0/6–6/6) y una pista
// breve de qué falta. Lectura pura del estado; mismas condiciones que
// countNirvanaFormationProgress y el reducer. No cambia reglas.
import { humansRevealed } from "./rules/humansReveal";
import { countNirvanaFormationProgress, isVictoryEnabled } from "./victory/nirvana";
import { canonicalRealmFromPos, realmFromPos } from "../UI/realm";
import { REALM_PIECE_ORDER, type GameState, type PlayerId, type RealmPieceKind } from "./types";
import { finalAttachmentInfo, freeNidanas, lastAttachmentActive } from "./finalAttachment";

export type AvatarPathStatus =
  | "notBorn"
  | "mara"
  | "sealedHere" // loto + en Humanos: cuenta
  | "sealedAway" // loto, pero fuera de Humanos
  | "lostHere" // capturado alguna vez, en Humanos sin loto
  | "lostAway" // capturado alguna vez, fuera de Humanos sin loto
  | "waitReveal" // limpio en Humanos, antes de que Humanos se destape (Marino)
  | "onWay"; // limpio, fuera de Humanos: al llegar gana su loto

export type AvatarPathRow = { kind: RealmPieceKind; status: AvatarPathStatus; realm: RealmPieceKind | null };

export function nirvanaPath(s: GameState, p: PlayerId) {
  const revealed = humansRevealed(s);
  const rows: AvatarPathRow[] = REALM_PIECE_ORDER.map((kind) => {
    const a = s.realmPieces[p]?.[kind];
    if (!a?.unlocked) return { kind, status: "notBorn", realm: null };
    if (a.inLimbo) return { kind, status: "mara", realm: null };
    const inHumans = realmFromPos(a.pos) === "HUMAN";
    const realm = (canonicalRealmFromPos(a.pos) as RealmPieceKind | null) ?? null;
    const sealed = !!s.consolidatedAvatars[p]?.[kind];
    let status: AvatarPathStatus;
    if (sealed) status = inHumans ? "sealedHere" : "sealedAway";
    else if (a.everCaptured) status = inHumans ? "lostHere" : "lostAway";
    else status = inHumans ? (revealed ? "lostHere" : "waitReveal") : "onWay";
    return { kind, status, realm };
  });
  const progress = countNirvanaFormationProgress(s, p);
  const victoryOpen = isVictoryEnabled(s, p);
  const fa = finalAttachmentInfo(s, p);
  return {
    rows,
    progress,
    victoryOpen,
    nidanas: freeNidanas(s, p).length,
    variant: lastAttachmentActive(s),
    redeemNow: fa?.redeem === "available" ? fa.missing : null,
  };
}

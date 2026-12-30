import React from "react";
import { createPortal } from "react-dom";

import { DicePopup } from "./DicePopup";

import { VestigiumOverlay } from "./VestigiumOverlay";
import { LedgerModal } from "./LedgerModal";

import { Board, REALM_TOKEN_MAP } from "../game/Board";
import { canonicalRealmFromPos } from "./realm";
import {
  getMoveOptionsForPlayer,
  getPigForcedAvatar,
} from "../game/rules/getMoveOptionsForPlayer";

import { RebornHint } from "./RebornHint";
import { VenomRepeatFx } from "./VenomRepeatFx";
import { AsianFx } from "./AsianFx";
import { FandangoKarma } from "../fandango/FandangoKarma";
import { FandangoWindow } from "../fandango/FandangoWindow";
import {
  fandangoIsCalling,
} from "../fandango/nidanaLinks";
import { DevNidanaTool } from "../dev/DevNidanaTool";
import { getDharma777Opportunity, getDharma777EligibleTargets } from "../game/dharma777";
import { ruleVariantOf, lightningAvailable, usesNidanas } from "../game/belts/belts";
import { mustMoveDueToPig } from "../game/rules/venomImpulse";
import { diagEntries, diagPush, previousStall } from "./diagLog";
import CavemanGrunt from "./CavemanGrunt";
import { REALM_AVATAR_NAME } from "../game/realmAvatarNames";
import type { NidanaId } from "../game/nidanas";
import { NIDANA_LIST } from "../game/nidanas";
import { NIDANA_NUMBER_IMAGE } from "../game/nidanaNumberAssets";
import { MaraPanel } from "./MaraPanel";
// Fase 2B — Buda Azul (7 septiembre 2026): función canónica única del
// Oracle (mismo consumidor que getGameDerivedState.ts) y explainPattern
// canónico (NO la función duplicada de explain.ts — ver auditoría previa).
import { getOracleKeys, getMirrorKey } from "../game/Karma/oracleKeys";
import { BuddhaSpeech } from "./BuddhaSpeech";
import { SamsaraStage } from "../samsara/SamsaraStage";
import { ReadySplash } from "./ReadySplash";
import { readySplashDone } from "./readySplashState";

import watcherVideo from "../assets/video/jesus_watch.mp4";
// 6 dic 2026 — Buda DJ "¡oh no!" se alterna con Jesús FBI (pedido de Federico).
import buddhaOhNoVideo from "../assets/video/buddha_oh_no.mp4";
import { FinalAttachment } from "./FinalAttachment";
import { BeltIntro } from "./BeltIntro";
import { botRedeemStake, finalAttachmentInfo, freeNidanas } from "../game/finalAttachment";
import { nirvanaPath } from "../game/nirvanaPath";
import buddhaOhNoStill from "../assets/master/buddha_ohno_still.webp";
import buddhaWatchingStill from "../assets/master/buddha_watching_still.webp";
import skySignVideo from "../assets/video/sky-signals.mp4";
import type { MoveOption, PieceKind, PlayerId, RealmPieceKind, RealmPieceState } from "../game/types";
import { REALM_PIECE_ORDER } from "../game/types";
import bigHeadWhite from "../assets/master/bighead-school/bighead-school-white.png";
import bigHeadBlack from "../assets/master/bighead-school/bighead-school-black.png";
import { exposedAvatars, evaluate, applyLegalMove, chooseBotMove, botAnswersSnakeBet, botAnswersTrade,
  botProposeTrade, botWantsSnakeBet, type BotLevel } from "../game/bot/buddhaBot";
import { AVATAR_ORDER } from "../game/historicalClock";
import { ACTOR_PROFILES } from "../game/actors/actorProfiles";

import cheeringSound from "../assets/sounds/cheering.mp3";
import fireworksSound from "../assets/sounds/fireworks.wav";

import claritySound from "../assets/sounds/clarity.mp3";
import distortionSound from "../assets/sounds/distortion.wav";
import tensionSound from "../assets/sounds/tension.mp3";

// v43 (13 agosto 2026) — pedido de Federico: cuando se dispara el aviso
// "ONLY ONE MORE" (5 de 6 en Humans), ademas del cartel de texto entra
// esta imagen desde la izquierda tapando a Mara un momento, con un
// scratch de DJ. Mismo evento efimero de hoy (fireDharmaEvent), no un
// sistema nuevo — ver mas abajo, withDjBuddha.
// v66 (27 agosto 2026) — Federico reemplazó el Buda DJ viejo por uno
// nuevo (colores de los Avatares, sin luna en el fondo) y borró el
// .png original; el archivo nuevo quedó como buda_dj_poster.webp.
import djBuddhaPoster from "../assets/intro/buda_dj_poster.webp";
// v52 (17 agosto 2026) — pedido de Federico: agregar "7 A one more.webp"
// como segundo frame del poster de Buda DJ, cross-fadeado adentro del
// mismo popup.
// v57 (17 agosto 2026) — revertido: Federico reportó un glitch visual
// ("intenta entrar la foto siguiente, pero se detiene a medio camino y
// se retira") con las dos imágenes apiladas + cross-fade DENTRO del
// popup que YA está siendo animado por su propio keyframe de entrada/
// salida (djBuddhaEnter / djBuddhaPosterFading, ver overlays.css) — dos
// animaciones de opacidad/transform compitiendo en el mismo layout.
// Además quedaba redundante: "7 A one more.webp" ahora se muestra en el
// MURAL de fondo (oneMoreMuralRevealed, ver más abajo), que es lo que
// Federico describió realmente ("entra la foto: 7 A one more" como
// etapa del mural, no como detalle del popup). El popup vuelve a ser
// una sola imagen fija (buda_dj_poster.png), sin segundo frame.
// v44 (13 agosto 2026) — Federico reemplazó el primer scratch por uno
// mejor/más suave. scratch_pre_win.wav queda sin usar en el repo (no
// se pudo borrar el archivo desde acá) — se puede eliminar a mano.
import scratchSound from "../assets/sounds/scratch_buda_dj.mp3";
// 8 dic 2026 — Federico: segundo sonido del Buda DJ (voxmusic), se alterna con el scratch.
import djVoxSound from "../assets/sounds/dj_vox.mp3";
// v55 (17 agosto 2026) — pedido de Federico, coreografía correcta
// (corrige v53, que la disparaba al terminar whitman_deva_intro.mp4 —
// eso confundía "Whitman ya jugable" con "formación completa" y hacía
// salir la foto de la luna antes de tiempo). La fanfarria suena cuando
// un jugador COMPLETA la formación física: 6/6 fichas en Humans. Ver el
// flanco p1FullFormation/p2FullFormation más abajo, junto a
// p1NearWin/p2NearWin.
import fanfarriaSound from "../assets/sounds/fanfarria 5to Avatar.mp3";
// v53 (17 agosto 2026) — cuando termina la fanfarria (evento 'ended',
// mismo patrón), suena esta campana tibetana sola y el mural de fondo
// pasa a "7 nirvana dj.webp" (la única de las 7 fotos con la luna ya
// destapada — antes tapada por nubes en "6 entra whitman.webp"). Ver
// nirvanaMuralRevealed más abajo.
import campanaFinalSound from "../assets/sounds/campana final.mp3";
// v75 (28 agosto 2026) — pedido de Federico: sonido que llame la
// atención cuando aparece una oportunidad de negocio en Fandango (un
// link propio o una Nidana rival que necesitas — mismo booleano
// fandangoHasNotification que ya gatilla el punto pulsante del ícono,
// ver más abajo). Suena una sola vez en el flanco false→true, mismo
// patrón que el resto de audios de este archivo (prevFullFormationRef
// etc.), no en cada render mientras la oportunidad sigue abierta.
import fandangoSpraySound from "../assets/sounds/spray.mp3";
// 7 dic 2026 — Federico: el spray se queda («llamado pícaro de la
// serpiente tentadora»). El timbre de teléfono (CALLING NIDANAS, ~3 s) es
// la llamada de atención SOLO para la ocasión de apuesta 666.
import fandangoCallSound from "../assets/sounds/fandango_llamada.mp3";
import cascabelSound from "../assets/sounds/cascabel.mp3";
// 20 nov 2026 — siseo de serpiente (generado, 1,5 s) que acompaña al
// cascabel cuando la apuesta 666 queda aceptada.
import siseoSound from "../assets/sounds/siseo.mp3";
import round777Sound from "../assets/sounds/round777.mp3";
import { SacredProgress } from "./SacredProgress";
import { countNirvanaFormationProgress } from "../game/victory/nirvana";
// v68 (27 agosto 2026) — pedido de Federico: el "cartel" WHAT NOW?
// necesita el FinalVestigium del jugador que ganó para la vista "SEE
// YOUR TRACE". Se construye una sola vez por partida (ver useMemo/
// useEffect más abajo, gatillados por state.winner) y no toca el
// reducer ni ninguna regla — solo lee game/Vestigium.ts, que ya es la
// única fuente de verdad para esto (ver ese archivo).
import { buildFinalVestigium, type FinalVestigium } from "../game/Vestigium";
import { moveKeyOf, type PathSide } from "../game/persistence/side";
import { activeNow } from "../game/time/activeClock";
import {
  beltWinsBefore,
  emptyInsight,
  gamesCompletedBefore,
  pickDecisive,
  type GameInsight,
} from "../game/insight";
import { isDestination, presenceProgress } from "../game/belts/belts";
import { classifyChosen, classifyMove, snapshotOptions, type DiaryEntry } from "../game/decisionDiary";
import { moveHints } from "../game/moveHints";
import { useTimeKeeper } from "../game/time/useTimeKeeper";
import { TimeBudgetPill } from "./TimeBudgetPill";
import { VictoryScreen } from "./VictoryScreen";
import { EvolutionClockIndicator } from "./EvolutionClockIndicator";
import { VenomBanner } from "./VenomBanner";
import { getAllLegalMoves, hasAnyLegalMove } from "../game/rules/legalMoves";
import { getBuddhaHelp, type HelpTopic } from "../game/tutorial/help";
import { useI18n, translate } from "../i18n";
import { LanguageSwitch } from "./LanguageSwitch";
import type { MessageKey } from "../i18n/en";
import { Narrate, NarratorSwitch } from "./NarratorSwitch";
import { isNarrating, narrate, getNarratorMode, stopNarration, useNarrator, type NarratorMode } from "./narrator";
import { playCoinClink } from "./coinClink";
import { markBrunoEraDone, resetLessonGate, isVideoPending } from "./lessonGate";
import { LessonCard } from "./LessonCard";
import lotusSeal from "../assets/lotus_seal.webp";
import {
  lessonKey,
  LESSONS,
  pickLesson,
  loadSeenLessons,
  saveSeenLessons,
  type LessonId,
  type SeenLessons,
} from "../game/tutorial/lessons";

type MirrorData = {
  title: string;
  body: string;
  tags: string[];
};

type Props = {
  state: any;
  a: number | null;
  b: number | null;
  activeRealmData: any;
  activeEra: string;
  oracleText: string;
  mirrorData: MirrorData;
  currentNidana: string | null;
  // 2026-08-22: se desestructuraba y se usaba (pasado a <Board>, línea
  // ~1135) pero nunca estuvo declarado en Props — TS no lo comprobaba.
  // Mismo tipo que Board.tsx espera para esta prop.
  nidanaCoinSrc?: string | null;
  nidanaCoinId: number | null;
nidanaCoinSide: "front" | "back";
  showVestigium: boolean;

  onVestigiumDone: () => void;
  onLogout: () => void;
  onRoll: () => void;
  onReset: () => void;
  // 23 nov 2026 — volver al menú principal (partidas en este aparato).
  onExitToLobby?: () => void;
  // 30 dic 2026 — Fase 2: partida guardada (src/game/persistence).
  /** El camino se está guardando: salir no lo pierde. */
  pathSaved?: boolean;
  onNewPath?: () => void;
  /** Lo que se recuerda fuera de GameState: se lee al recuperar y se entrega al guardar. */
  side?: { restored: PathSide | null; collect: { current: (() => PathSide) | null } };
  onGameCompleted: (v: FinalVestigium, belt: string | null, won: boolean) => void;
  // v11 — sonido de dados durante los clics decorativos de Genesis
  // (10 agosto 2026). onRoll solo se llama tras genesisComplete, así que
  // el sonido real (playDiceSound, App.tsx) nunca sonaba en los clics
  // decorativos — mismo patrón que ya se corrigió para el NÚMERO del
  // dado (genesisDiceA/B). Prop opcional para no romper otros usos de
  // GameShell que no la pasen.
  playDiceSound?: (player: "P1" | "P2") => void;

  onConsciousMove: (option: MoveOption, all: MoveOption[], holdMs?: number) => void;
  onGenesisUIComplete?: () => void;
  onSelectPiece: (piece: PieceKind) => void;
  onSendEmoji: (emoji: string) => void;

  onCloseLedger: () => void;

  // Fase 1 — Buda Azul (6 septiembre 2026), pedido de Federico: consumir
  // una consulta del Buda. GameShell valida contra state.consultationsRemaining
  // (que ya llega dentro de `state`, sin prop aparte) y despacha esto;
  // Board.tsx solo comunica el click (ver onConsultBuda en Board Props).
  onUseBudaConsultation: (player: PlayerId) => void;

  // Fase 2C — Buda Azul (7 septiembre 2026), pedido de Federico: cierra
  // la ventana sincronizada del splash (ver reducer.ts CLEAR_BUDA_SPLASH).
  // Se dispatchea en el mismo timer que ya cerraba el splash local — no
  // agrega un segundo timer.
  onClearBudaSplash: () => void;

  // Fase 2D — Buda Azul (7 septiembre 2026), pedido de Federico: el
  // rival consume la mirada gratis ofrecida. Ver reducer.ts
  // USE_FREE_BUDA_LOOK y GameShell.tsx handleUseFreeBudaLook.
  onUseFreeBudaLook: (player: PlayerId) => void;

  // DEV ONLY (13 agosto 2026) — atajo pedido por Federico, ver reducer.ts
  // case "DEV_SKIP_TO_RUFUS" (v54, 17 agosto 2026: renombrado — el atajo
  // se detiene en Rufus/5to Avatar, ya no en Whitman/6to, para que la
  // entrada real de Whitman se siga jugando a mano). Opcional para no
  // romper otros usos de GameShell que no la pasen.
  onDevSkipToRufus?: () => void;
  onTesterSkip?: (step: number) => void;
  // 20 nov 2026 — modo de pruebas: escenarios fijos y "silencio" (sin
  // videos ni carteles de Buddha).
  onTesterScenario?: (name: "final" | "666" | "777" | "fandango") => void;
  testerQuiet?: boolean;
  onTesterQuiet?: (on: boolean) => void;
  // DEV ONLY (27 agosto 2026) — atajo pedido por Federico, ver reducer.ts
  // case "DEV_SKIP_TO_5_HUMANS": deja al jugador activo en 5/6 fichas en
  // Humans con Whitman ya desbloqueado (dispara "ONE MORE TO GET OUT" +
  // Buda DJ + mural), sin completar el 6to a propósito — el movimiento
  // final que gana la partida se sigue jugando a mano.
  onDevSkipTo5Humans?: () => void;
  // v74 (28 agosto 2026) — DEV — FANDANGO / NIDANA TEST TOOL, pedido de
  // Federico/Chaty (ver DevNidanaTool.tsx). Opcionales por el mismo
  // motivo que los otros DEV_*: no romper otros usos de GameShell que
  // no los pasen. Solo se monta el panel si además import.meta.env.DEV
  // (ver más abajo) — no debe aparecer en producción.
  onDevSetAvatarNidana?: (
    player: PlayerId,
    realm: RealmPieceKind,
    nidana: NidanaId | null,
  ) => void;
  onDevSetAllAvatarNidanas?: (
    avatarNidana: Record<PlayerId, Partial<Record<RealmPieceKind, NidanaId>>>,
  ) => void;

  // v77 (28 agosto 2026) — Fandango: FORM DEAL, pedido de Federico.
  // Siempre pasadas, no opcionales. Ver
  // reducer.ts (SEND_TRADE_OFFER/ACCEPT_TRADE_OFFER/REFUSE_TRADE_OFFER)
  // y FandangoWindow.tsx.
  onSendTradeOffer: (player: PlayerId, offer: NidanaId, want: NidanaId) => void;
  onAcceptTrade: () => void;
  onRefuseTrade: (skySign?: boolean) => void;

  // v84 (4 septiembre 2026) — interfaz real de Square Karma 666 (Snake
  // Bet) y Round Dharma 777, pedido de Federico. Mismo criterio que
  // onSendTradeOffer arriba: siempre pasadas, no opcionales.
  // Ver reducer.ts (REQUEST_SNAKE_BET/ACCEPT_SNAKE_BET/REFUSE_SNAKE_BET/
  // DECLARE_DHARMA_777).
  onRequestSnakeBet: (player: PlayerId, targetAvatar: RealmPieceKind, stake: [NidanaId, NidanaId]) => void;
  // 6 dic 2026 — premortem «el último apego»: entregar 3 Nidanas por un loto.
  onRedeemLotus?: (player: PlayerId, avatar: RealmPieceKind, stake?: NidanaId[]) => void;
  onAcceptSnakeBet: () => void;
  onRefuseSnakeBet: (skySign?: boolean) => void;
  onDeclareDharma777: (
    player: PlayerId,
    option: MoveOption,
    allOptions: MoveOption[],
    targetAvatar: RealmPieceKind
  ) => void;

  avatarVideoPlaying?: boolean;
  // PLAY WITH BUDDHA (30 sept 2026): ver App.tsx. Solo ayuda visual.
  beginnerMode?: boolean;
  // Rule Canon Repair (30 sept 2026): terminar el turno sin jugada legal.
  onPass?: () => void;
  // 15 nov 2026 — bot Buddha: color que juega (null = nadie), su nivel, y
  // el envoltorio que marca sus acciones como "del bot" (ver App.tsx).
  botPlayer?: PlayerId | null;
  botLevel?: BotLevel;
  onBotAct?: (fn: () => void) => void;
  // 16 nov 2026 — partida a distancia: qué color juega ESTA pantalla
  // (null fuera del modo en línea). Solo presentación: avisos de color,
  // turno, dados y jugada del rival.
  onlineRole?: PlayerId | null;
  // 16 nov 2026 — "Ayudas" apagadas (ver UI/helpsPref.ts).
  helpsOff?: boolean;
  onDisableHelps?: () => void;
};

const testerBtn: React.CSSProperties = {
  fontSize: 11,
  padding: "3px 6px",
  borderRadius: 6,
  background: "rgba(245,215,110,0.12)",
  color: "#f5d76e",
  border: "1px solid rgba(245,215,110,0.35)",
  cursor: "pointer",
};

export function GameShell({
  state,
  a,
  b,
  oracleText,
  mirrorData,
  currentNidana,
  nidanaCoinSrc,
  nidanaCoinId,
  nidanaCoinSide,
  showVestigium,
  onVestigiumDone,
  onRoll,
  onReset,
  onExitToLobby,
  pathSaved = false,
  onNewPath,
  side,
  onGameCompleted,
  onDevSkipToRufus,
  onTesterSkip,
  onTesterScenario,
  testerQuiet = false,
  onTesterQuiet,
  onDevSkipTo5Humans,
  onDevSetAvatarNidana,
  onDevSetAllAvatarNidanas,
  onSendTradeOffer,
  onAcceptTrade,
  onRefuseTrade,
  onRequestSnakeBet,
  onRedeemLotus,
  onAcceptSnakeBet,
  onRefuseSnakeBet,
  onDeclareDharma777,
  playDiceSound,
  onConsciousMove,
  onGenesisUIComplete,
  onSelectPiece,
  onSendEmoji,
  onCloseLedger,
  avatarVideoPlaying = false,
  beginnerMode = false,
  onPass,
  botPlayer = null,
  botLevel = "normal",
  onBotAct,
  onlineRole = null,
  helpsOff = false,
  onDisableHelps,
  onUseBudaConsultation,
  onClearBudaSplash,
  onUseFreeBudaLook,
}: Props) {
// Multilingüe (2 oct 2026): textos de PLAY WITH BUDDHA en src/i18n.
const { t, lang } = useI18n();
const [hoveredOption, setHoveredOption] = React.useState<MoveOption | null>(null);
const [dicePopupVisible, setDicePopupVisible] = React.useState(false);
// v72 (28 agosto 2026) — abre/cierra FandangoWindow (ver
// ../fandango/FandangoWindow.tsx), disparado por un click en
// FandangoKarma más abajo.
const [fandangoOpen, setFandangoOpen] = React.useState(false);

// v74 (28 agosto 2026) — pedido de Federico: el ícono de Fandango
// pulsa cuando hay algo que vale la pena mirar (un LINK AVAILABLE
// propio, o el rival tiene lo que te falta), en vez de abrirse solo.
// Mismas funciones que ya usa FandangoWindow para calcular esas dos
// categorías — una sola fuente de verdad, no un chequeo aparte.
// 20 nov 2026 — a distancia, Fandango es siempre del dueño de este
// aparato (antes seguía a state.turn y, desde el aparato del que espera,
// se veían y se podían usar las Nidanas del rival). En la misma pantalla
// o con Buddha, sigue siendo de quien tiene el turno.
const fandangoViewer: PlayerId = onlineRole ?? state.turn;
const fandangoCanAct = !onlineRole || state.turn === onlineRole;
// 7 dic 2026 — Fandango también llama cuando una apuesta 666 empieza a
// tener sentido para ti: tienes 2 Nidanas libres y un Avatar propio en
// Humanos sin loto (fue capturado), sin apuesta en marcha. Antes el 666
// vivía escondido dentro de Fandango y nada avisaba (auditoría 6 dic).
const fandangoBetCall = React.useMemo(() => {
  if (state.snakeBet || state.pendingSnakeBet || state.winner) return false;
  if (freeNidanas(state, fandangoViewer).length < 2) return false;
  return nirvanaPath(state, fandangoViewer).rows.some((r) => r.status === "lostHere");
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.avatarNidana, state.realmPieces, state.consolidatedAvatars, state.snakeBet, state.pendingSnakeBet, state.winner, fandangoViewer]);
const fandangoHasNotification = React.useMemo(() => {
  return fandangoIsCalling(state, fandangoViewer) || fandangoBetCall;
}, [state.avatarNidana, state.turn, state.pendingTrade, fandangoViewer, fandangoBetCall]);

// v85 (6 septiembre 2026) — pedido de Federico: sonido de cascabel
// para SQUARE KARMA 666 (Snake Bet). Suena al proponer la apuesta, al
// aceptarla, y en cada lance del apostador mientras la apuesta sigue
// activa (ver useEffect de globalRollCount más abajo) — mismo patron
// de ref que el resto de los sonidos de este archivo.
const cascabelAudio = React.useRef<HTMLAudioElement | null>(null);
// v87 (6 septiembre 2026) — pedido de Federico: audio celestial propio
// para ROUND DHARMA 777, mismo patron que cascabelAudio arriba — se
// dispara en confirmDharmaSpare, mas abajo, el momento exacto en que
// el jugador confirma que va a perdonar la captura y consolidar en su
// lugar.
const round777Audio = React.useRef<HTMLAudioElement | null>(null);
const siseoAudio = React.useRef<HTMLAudioElement | null>(null);
const playSiseo = () => {
  const audio = siseoAudio.current;
  if (audio) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
};
const playCascabel = () => {
  const audio = cascabelAudio.current;
  if (audio) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
};

// v85 (6 septiembre 2026) — "cada vez que le toque lanzar" (pedido de
// Federico): mientras SQUARE KARMA 666 sigue activa (state.snakeBet),
// el cascabel suena en cada lance del propio apostador, no solo al
// proponer/aceptar. globalRollCount sube exactamente una vez por ROLL
// real (ver reducer.ts) y state.turn todavia identifica a quien acaba
// de tirar — el turno solo cambia despues de resolver el movimiento,
// no al tirar — asi que el flanco de este contador + snakeBet.byPlayer
// === state.turn aisla "el apostador acaba de lanzar" sin depender de
// ningun evento nuevo. Mismo patron de flanco que
// prevFandangoNotificationRef, mas abajo en este archivo.
const prevGlobalRollCountRef = React.useRef(state.globalRollCount);
React.useEffect(() => {
  const rolledNow = state.globalRollCount !== prevGlobalRollCountRef.current;
  prevGlobalRollCountRef.current = state.globalRollCount;
  if (
    rolledNow &&
    state.snakeBet &&
    state.snakeBet.byPlayer === state.turn
  ) {
    playCascabel();
  }
}, [state.globalRollCount, state.snakeBet, state.turn]);

// 20 nov 2026 — el cascabel de "apuesta propuesta" y "apuesta aceptada"
// sonaba solo en el aparato de quien tocaba el botón: si aceptaba Buddha
// (bot) no sonaba nada, y a distancia el apostador no lo oía. Ahora suena
// cuando el ESTADO cambia (aparece la propuesta / la apuesta queda
// activa), en todos los aparatos y también cuando responde Buddha.
const prevPendingBetRef = React.useRef(!!state.pendingSnakeBet);
const prevActiveBetRef = React.useRef(!!state.snakeBet);
React.useEffect(() => {
  const proposedNow = !!state.pendingSnakeBet && !prevPendingBetRef.current;
  const acceptedNow = !!state.snakeBet && !prevActiveBetRef.current;
  prevPendingBetRef.current = !!state.pendingSnakeBet;
  prevActiveBetRef.current = !!state.snakeBet;
  if (proposedNow || acceptedNow) playCascabel();
  if (acceptedNow) playSiseo();
}, [state.pendingSnakeBet, state.snakeBet]);

// 20 nov 2026 — Federico: "apenas mueva Buddha, que el narrador diga es
// tu turno". Cuando el turno vuelve a ti después de Buddha (o del rival a
// distancia), el narrador lo dice. Solo si elegiste VOZ o AMBOS.
const autoRollRef = React.useRef(false);
const narrator = useNarrator();
const lastVoiceModeRef = React.useRef<NarratorMode>(getNarratorMode() === "text" ? "both" : getNarratorMode());
const prevTurnRef = React.useRef(state.turn);
React.useEffect(() => {
  const prev = prevTurnRef.current;
  prevTurnRef.current = state.turn;
  if (prev === state.turn || state.winner) return;
  const me: PlayerId | null = botPlayer
    ? (botPlayer === "P1" ? "P2" : "P1")
    : onlineRole ?? null;
  if (!me || state.turn !== me) return;
  if (autoRollRef.current) return; // con tirada automática, sin «Tu turno»
  narrate(t("narr.yourTurn"), { source: "event", priority: 1, repeat: true });
}, [state.turn, state.winner, botPlayer, onlineRole]);

// 20 nov 2026 — enlace de Nidanas: cuando un Avatar entra en Mara con la
// espera reducida (su jugador tenía un enlace al ser capturado), Buddha
// lo dice en un cartel breve. Mismo cartel de Buddha que el resto de
// avisos; con VOZ/AMBOS lo lee el narrador.
const prevMaraLinkRef = React.useRef<Set<string>>(new Set());
React.useEffect(() => {
  const now = new Set<string>();
  let fresh: { player: PlayerId; kind: RealmPieceKind; link: number } | null = null;
  for (const pl of ["P1", "P2"] as PlayerId[]) {
    for (const [kind, piece] of Object.entries(state.realmPieces[pl] ?? {}) as [string, RealmPieceState | undefined][]) {
      if (!piece?.inLimbo || piece.maraLink == null) continue;
      const key = `${pl}-${kind}`;
      now.add(key);
      if (!prevMaraLinkRef.current.has(key)) fresh = { player: pl, kind: kind as RealmPieceKind, link: piece.maraLink };
    }
  }
  prevMaraLinkRef.current = now;
  if (fresh) {
    const msg = t("mara.linkShort", {
      name: REALM_AVATAR_NAME[fresh.kind],
      a: String(fresh.link),
      b: String(fresh.link + 1),
    });
    if (getNarratorMode() !== "text") narrate(msg, { source: "event", priority: 1 });
    fireDharmaEvent(msg, false);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.realmPieces]);

// v77 (28 agosto 2026) — Fandango: FORM DEAL. Arma "player" con
// state.turn — quien
// manda la oferta es siempre quien tiene el turno ahora mismo.
const handleSendTradeOffer = (offer: NidanaId, want: NidanaId) => {
  onSendTradeOffer(fandangoViewer, offer, want);
};

// v75 (28 agosto 2026) — pedido de Federico: mismo patrón de flanco
// (edge false→true) que prevFullFormationRef más abajo — spray.mp3
// suena una sola vez cuando la oportunidad ACABA de aparecer, no en
// cada re-render mientras fandangoHasNotification sigue en true.
const prevFandangoNotificationRef = React.useRef(false);
// 20 nov 2026 — Federico: "el seseo del sonido no funciona". Una sola
// función para el siseo, con pausa anti-doble (el aviso del icono y el
// cartel de la lección llegan casi juntos) y volumen alto: a 0.5 y con la
// voz del narrador arrancando a la vez, en el iPad no se oía.
const lastSprayAtRef = React.useRef(0);
const playFandangoSpray = React.useCallback(() => {
  const audio = fandangoSprayAudio.current;
  if (!audio) return;
  const now = Date.now();
  if (now - lastSprayAtRef.current < 2500) return;
  lastSprayAtRef.current = now;
  audio.currentTime = 0;
  audio.play().catch(() => {
    console.warn("[fandango] spray falló al reproducir, reintentando...");
    window.setTimeout(() => {
      audio.currentTime = 0;
      audio.play().catch(() => {
        console.warn("[fandango] spray falló también en el reintento.");
      });
    }, 120);
  });
}, []);
// La ocasión de 666 suena con el timbre; el resto de avisos, con el spray.
const fandangoTradeCall = fandangoHasNotification && !fandangoBetCall;
const prevFandangoBetCallRef = React.useRef(false);
React.useEffect(() => {
  if (fandangoTradeCall && !prevFandangoNotificationRef.current) {
    playFandangoSpray();
  }
  prevFandangoNotificationRef.current = fandangoTradeCall;
}, [fandangoTradeCall, playFandangoSpray]);
// 8 dic 2026 — Federico: el timbre solo «se entiende que es un llamado
// pero no está claro de quién», y si sonaba junto al spray no se
// distinguían. Ahora la llamada del 666 va en dos tiempos:
//   1) spray + latido de la foto de Fandango (lo mismo que un trato);
//   2) al terminar el spray, el timbre CALLING NIDANAS + una flecha
//      luminosa que señala la foto mientras suena (fandangoRinging).
const [fandangoRinging, setFandangoRinging] = React.useState(false);
React.useEffect(() => {
  if (!fandangoBetCall || prevFandangoBetCallRef.current) {
    prevFandangoBetCallRef.current = fandangoBetCall;
    return;
  }
  prevFandangoBetCallRef.current = true;
  playFandangoSpray();
  const ringId = window.setTimeout(() => {
    const a = fandangoCallAudio.current;
    if (a) {
      a.currentTime = 0;
      a.play().catch(() => {});
    }
    setFandangoRinging(true);
  }, 1500);
  const stopId = window.setTimeout(() => setFandangoRinging(false), 1500 + 3200);
  return () => {
    window.clearTimeout(ringId);
    window.clearTimeout(stopId);
    setFandangoRinging(false);
  };
}, [fandangoBetCall, playFandangoSpray]);

const [diceRolling, setDiceRolling] = React.useState(false);
// 23 dic 2026 — cartel de la cinta en pantalla: el reloj no cuenta y ni
// Buddha ni la tirada automática juegan detrás del velo.
const [beltCardShowing, setBeltCardShowing] = React.useState(false);

// Clicks del dado *durante* Genesis (fases VIDEO/CASILLAS) — puramente
// decorativos, avanzan el reveal de casillas verdes. Deliberadamente NO
// despachan la acción ROLL real: el reducer bloquea un segundo ROLL
// mientras state.phase === "rolled" hasta que se elige y mueve una ficha,
// pero las fichas siguen ocultas durante Genesis, así que un ROLL real
// aquí dejaría el juego trancado tras el primer clic. Además evita que
// estos clics de calentamiento contaminen state.globalRollCount, que el
// Orquestador usa para la progresión real de eras.
const [genesisClickCount, setGenesisClickCount] = React.useState(0);

// Valor puramente cosmético para los clics decorativos del dado durante
// Genesis. state.rollOptions no cambia en esos clics (a propósito, ver
// arriba), así que antes el popup de dados se quedaba mostrando siempre
// el mismo número tras el giro. Este estado local no toca el reducer ni
// globalRollCount — solo hace que el número que se ve cambie en cada
// clic, igual que un roll real, mientras estás en Genesis.
const [genesisDiceA, setGenesisDiceA] = React.useState(1);
const [genesisDiceB, setGenesisDiceB] = React.useState(1);

const handleRollWithPopup = () => {
  setDicePopupVisible(true);
  setDiceRolling(true);
  diagPush("dice-tap", `genesisComplete=${genesisComplete}`);

  if (!genesisComplete) {
    setGenesisClickCount((n) => n + 1);
    setGenesisDiceA(1 + Math.floor(Math.random() * 6));
    setGenesisDiceB(1 + Math.floor(Math.random() * 6));
    // Mismo criterio de paridad que isWhiteTurn (más abajo) para que el
    // sonido coincida con qué color de dado se ve girando.
    playDiceSound?.(genesisClickCount % 2 === 0 ? "P1" : "P2");
  } else {
    onRoll();
  }

  setTimeout(() => setDiceRolling(false), 900);
};

const [showWatcher, setShowWatcher] = React.useState(false);
const [watcherLine, setWatcherLine] = React.useState("");
const [showRealmMedal, setShowRealmMedal] = React.useState(false);
const [realmMedalKey, setRealmMedalKey] =
  React.useState<string | null>(null);

const WATCHER_LINES = [
  "watcher.1",
  "watcher.2",
  "watcher.3",
  "watcher.4",
  "watcher.5",
  "watcher.6",
] as const;

// 6 dic 2026 — pedido de Federico: para que no se vuelva repetitivo, el
// "vigilante" se alterna: una vez Jesús FBI (con su frase), la siguiente
// Buda DJ "¡oh no!" (señala la luna, te señala a ti y se tapa la cara;
// sin frase, el cartel del video ya lo dice). Mismo disparador de
// siempre (Serpiente 2 veces seguidas): solo cambia quién aparece.
// 6 dic 2026 (noche) — simulaciones: el disparador se cumple ~18 veces
// por partida. Pedido de Federico: Jesús FBI como máximo UNA vez por
// partida (su gracia es lo inesperado) y el video de Buda "¡oh no!"
// también una; al menos 10 lances entre una y otra. Después, nada.
const [watcherKind, setWatcherKind] = React.useState<"jesus" | "buddha">("jesus");
const watcherCountRef = React.useRef(0);
const watcherLastRollRef = React.useRef(-999);
const triggerWatcher = (forcedLine?: string) => {
  const line =
    forcedLine ??
    t(WATCHER_LINES[Math.floor(Math.random() * WATCHER_LINES.length)]);

  if (watcherCountRef.current >= 2) return;
  if (state.globalRollCount - watcherLastRollRef.current < 10) return;
  watcherLastRollRef.current = state.globalRollCount;
  const kind = watcherCountRef.current % 2 === 0 ? "jesus" : "buddha";
  watcherCountRef.current += 1;
  setWatcherKind(kind);
  setWatcherLine(line);

  setShowWatcher(true);
  // 23 dic 2026 — Federico: «salían bastante rápidos». El vídeo de Jesús
  // FBI dura 4,1 s y se cortaba a los 1,8 s. Ahora cada vídeo se ve entero
  // (más medio segundo para leer la frase).
  window.setTimeout(() => setShowWatcher(false), kind === "buddha" ? 5500 : 4600);
};

// Nov 2026 — SEÑALES DEL CIELO: cuando alguien rechaza una oferta "con
// señal del cielo", state.skySign cambia (nuevo "at") y AMBAS pantallas
// muestran el video — así lo ve quien hizo la oferta. Se compara contra
// el último "at" visto para no repetirlo al recargar la misma partida.
const [skySignShowing, setSkySignShowing] = React.useState<PlayerId | null>(null);
const lastSkySignAtRef = React.useRef<number | null>(state.skySign?.at ?? null);
React.useEffect(() => {
  const sign = state.skySign;
  if (!sign || sign.at === lastSkySignAtRef.current) return;
  lastSkySignAtRef.current = sign.at;
  setSkySignShowing(sign.by);
  const id = window.setTimeout(() => setSkySignShowing(null), 5600);
  return () => window.clearTimeout(id);
}, [state.skySign]);
const [, setShowNidanaSpinner] = React.useState(false);
const [, setVisibleNidana] = React.useState<string | null>(null);
const nidanaTimerRef = React.useRef<number | null>(null);
const prevNidanaRef = React.useRef<string | null>(null);
const clarityAudio = React.useRef<HTMLAudioElement | null>(null);
const distortionAudio = React.useRef<HTMLAudioElement | null>(null);
const tensionAudio = React.useRef<HTMLAudioElement | null>(null);
const cheeringAudio = React.useRef<HTMLAudioElement | null>(null);
const fireworksAudio = React.useRef<HTMLAudioElement | null>(null);
const scratchAudio = React.useRef<HTMLAudioElement | null>(null);
const djVoxAudio = React.useRef<HTMLAudioElement | null>(null);
const fanfarriaAudio = React.useRef<HTMLAudioElement | null>(null);
// 22 nov 2026 — Federico (iPhone): al empezar la partida salía el mural
// de Nirvana (tablero totalmente destapado). El desbloqueo de sonidos de
// iOS (audioUnlock.ts) reproduce TODOS los audios en silencio con cada
// toque; si la fanfarria llegaba a su 'ended' así, se destapaba el
// tablero. Ahora el 'ended' solo cuenta si el propio juego pidió la
// fanfarria (6/6 en Humanos).
const fanfarriaRequestedRef = React.useRef(false);
const campanaFinalAudio = React.useRef<HTMLAudioElement | null>(null);
const fandangoSprayAudio = React.useRef<HTMLAudioElement | null>(null);
const fandangoCallAudio = React.useRef<HTMLAudioElement | null>(null);
const [, setShowNidanaTitle] = React.useState(false);
// v53 (17 agosto 2026) — ver import de campanaFinalSound: se pone en
// true cuando termina la fanfarria del 6to Avatar, y hace que el mural
// de fondo (SamsaraStage/MaraLayer) muestre "7 nirvana dj.webp" (luna
// destapada) en vez de quedarse en "6 entra whitman.webp". No se
// resetea a mano: GameShell se remonta entero en cada reset de partida
// (App.tsx le pasa key={genesisResetSeq}), así que este estado vuelve
// solo a false en la partida siguiente.
const [nirvanaMuralRevealed, setNirvanaMuralRevealed] = React.useState(false);
// v66 (27 agosto 2026) — pedido de Federico: eliminado el mural
// intermedio "7 A one more.webp" (y el archivo en sí) — el Buda DJ
// nuevo ya no tiene luna que "destapar" en dos pasos, así que el
// cartel "ONLY ONE MORE" (5/6 en Humans) ahora dispara directo
// nirvanaMuralRevealed: el tablero queda totalmente destapado
// ("7 nirvana dj.webp") apenas entra el Buda DJ, no recién en el 6/6.
// Antes esto era un segundo estado (oneMoreMuralRevealed) con su
// propia etapa "one_more" en MaraLayer — quitado junto con el archivo.

// Escala dinámica del scene para llenar el viewport
React.useEffect(() => {
  const applyScale = () => {
    const scaleX = window.innerWidth  / 1116;
    const scaleY = window.innerHeight / 636;
    const scale  = Math.min(scaleX, scaleY);
    document.documentElement.style.setProperty('--scene-scale', String(scale));
  };
  applyScale();
  window.addEventListener('resize', applyScale);
  return () => window.removeEventListener('resize', applyScale);
}, []);

// Fullscreen + orientation lock al primer toque en móvil
//
// 2026-08-23: Federico reportó que la corneta "TAP TO START" del intro de
// Genesis no arrancaba con un solo toque — "hay que practicamente golpear
// la pantalla". Causa real: este listener escuchaba TANTO 'click' como
// 'touchstart', y pedir fullscreen/orientation-lock DENTRO de 'touchstart'
// (a mitad del gesto, antes de que termine touchend) hace que algunos
// navegadores (Chrome/Android en particular) CANCELEN esa secuencia de
// touch — el 'click' correspondiente nunca llega a dispararse. Resultado:
// el primer toque de toda la partida (que además suele caer justo sobre
// el botón de la corneta) se lo "come" este pedido de fullscreen, y hace
// falta un segundo toque para que el juego reaccione. Se saca el listener
// de 'touchstart' y se deja solo 'click' — en mobile 'click' se dispara
// recién DESPUÉS de que el touch terminó normalmente (touchstart ->
// touchend -> click), así que pedir fullscreen ahí ya no compite con el
// gesto del jugador.
React.useEffect(() => {
  const requestFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if ((el as any).webkitRequestFullscreen) await (el as any).webkitRequestFullscreen();
      if ((screen.orientation as any)?.lock) {
        await (screen.orientation as any).lock('landscape').catch(() => {});
      }
    } catch {}
    document.removeEventListener('click', requestFullscreen);
  };
  document.addEventListener('click', requestFullscreen, { once: true });
  return () => {
    document.removeEventListener('click', requestFullscreen);
  };
}, []);

React.useEffect(() => {
   clarityAudio.current = new Audio(claritySound);
  distortionAudio.current = new Audio(distortionSound);
  tensionAudio.current = new Audio(tensionSound);

  cheeringAudio.current = new Audio(cheeringSound);
  fireworksAudio.current = new Audio(fireworksSound);
  scratchAudio.current = new Audio(scratchSound);
  djVoxAudio.current = new Audio(djVoxSound);
  fanfarriaAudio.current = new Audio(fanfarriaSound);
  campanaFinalAudio.current = new Audio(campanaFinalSound);
  fandangoSprayAudio.current = new Audio(fandangoSpraySound);
  fandangoCallAudio.current = new Audio(fandangoCallSound);
  cascabelAudio.current = new Audio(cascabelSound);
  round777Audio.current = new Audio(round777Sound);
  siseoAudio.current = new Audio(siseoSound);

  if (cheeringAudio.current) cheeringAudio.current.volume = 0.18;
  if (fireworksAudio.current) fireworksAudio.current.volume = 0.12;
  // v54 (17 agosto 2026) — pedido de Federico: reemplazó el archivo de
  // scratch_buda_dj.mp3 por uno nuevo (mismo nombre/ruta, sin cambios
  // de código) pero sonaba "muy bajo, sin potencia". El archivo nuevo
  // no viene distorsionado ni recortado (llega a 0dB de pico), así que
  // el volumen 0.55 heredado del archivo VIEJO le dejaba ~45% de
  // volumen del navegador sin usar — subido a full (1.0, tope real de
  // HTMLAudioElement.volume) para que suene con toda la fuerza que
  // trae el archivo.
  if (scratchAudio.current) scratchAudio.current.volume = 1.0;
  if (djVoxAudio.current) djVoxAudio.current.volume = 1.0;
  if (fanfarriaAudio.current) fanfarriaAudio.current.volume = 0.5;
  if (campanaFinalAudio.current) campanaFinalAudio.current.volume = 0.5;
  if (fandangoSprayAudio.current) fandangoSprayAudio.current.volume = 1;
  if (fandangoCallAudio.current) fandangoCallAudio.current.volume = 0.9;
  if (cascabelAudio.current) cascabelAudio.current.volume = 0.7;
  if (round777Audio.current) round777Audio.current.volume = 0.6;
  if (siseoAudio.current) siseoAudio.current.volume = 0.8;

  // 7 dic 2026 — Federico (Safari, Mac): «el scratch del DJ no se
  // escuchó». Safari solo deja sonar más tarde un <audio> que ya se
  // reprodujo una vez dentro de un toque del jugador; el desbloqueo de
  // App.tsx usaba un Audio vacío distinto y no servía para estos. En el
  // primer toque se «ceban» todos los sonidos de efectos (play en
  // silencio y pausa al instante) para que luego suenen solos.
  const primeAll = () => {
    for (const r of [scratchAudio, djVoxAudio, fanfarriaAudio, campanaFinalAudio, fandangoSprayAudio, fandangoCallAudio,
      cascabelAudio, round777Audio, siseoAudio, cheeringAudio, fireworksAudio, clarityAudio, distortionAudio, tensionAudio]) {
      const a = r.current;
      if (!a) continue;
      // 8 dic 2026 — si ya está sonando de verdad (p. ej. el DJ salió con
      // este mismo toque), no se ceba: el cebado lo silenciaba y lo cortaba.
      if (!a.paused && !a.muted) continue;
      const wasMuted = a.muted;
      a.muted = true;
      (a as HTMLAudioElement & { __priming?: boolean }).__priming = true;
      a.play()
        .then(() => {
          const pa = a as HTMLAudioElement & { __priming?: boolean };
          // Si mientras tanto alguien lo mandó sonar, no se toca.
          if (!pa.__priming) return;
          pa.__priming = false;
          a.pause();
          a.currentTime = 0;
          a.muted = wasMuted;
        })
        .catch(() => {
          (a as HTMLAudioElement & { __priming?: boolean }).__priming = false;
          a.muted = wasMuted;
        });
    }
    document.removeEventListener("pointerdown", primeAll);
    document.removeEventListener("click", primeAll);
  };
  document.addEventListener("pointerdown", primeAll, { once: true });
  document.addEventListener("click", primeAll, { once: true });

  // v55 (17 agosto 2026) — pedido de Federico, coreografía correcta
  // (corrige v53): la fanfarria NO suena cuando termina el video de
  // Whitman — suena cuando un jugador COMPLETA la formación física (6/6
  // fichas en Humans, ver el flanco p1FullFormation/p2FullFormation más
  // abajo, junto a p1NearWin/p2NearWin). Cuando la fanfarria termina de
  // sonar sola, esta campana tibetana suena y el mural pasa a mostrar
  // la luna destapada ("7 nirvana dj.webp"). Enganchada al 'ended'
  // nativo del audio (no un setTimeout con la duración copiada a mano)
  // para no desincronizarse si el archivo de fanfarria cambia de
  // duración — ya pasó una vez con el scratch del Buda DJ (ver v44).
  // Mismo patrón de reintento que ya usa este archivo (v26, v51) para
  // el .play() que puede fallar en silencio.
  const fanfarria = fanfarriaAudio.current;
  const onFanfarriaEnded = () => {
    if (!fanfarriaRequestedRef.current) return;
    fanfarriaRequestedRef.current = false;
    setNirvanaMuralRevealed(true);
    const campana = campanaFinalAudio.current;
    if (!campana) return;
    campana.currentTime = 0;
    campana.play().catch(() => {
      console.warn("[whitman] campana final falló al reproducir, reintentando...");
      window.setTimeout(() => {
        campana.currentTime = 0;
        campana.play().catch(() => {
          console.warn("[whitman] campana final falló también en el reintento.");
        });
      }, 120);
    });
  };
  fanfarria?.addEventListener("ended", onFanfarriaEnded);

  return () => {
    fanfarria?.removeEventListener("ended", onFanfarriaEnded);
  };
}, []);

const prevTransitionsRef = React.useRef({
  P1: state.realmProgress.P1.realmTransitions,
  P2: state.realmProgress.P2.realmTransitions,
});

const triggerCelebrationSound = () => {
  // v26 (11 agosto 2026) — reportado dos veces (Margot y Oriol): el
  // audio de aplausos/cohetes a veces no suena tras una ascensión. El
  // trigger en sí dispara bien (independiente por jugador, sin
  // depender del video) — el problema es que .play() puede fallar de
  // forma silenciosa en el navegador (autoplay, dos audios
  // solapándose, etc.) y el .catch() vacío se lo tragaba sin dejar
  // rastro. Ahora: si falla, reintenta una vez tras un instante, y deja
  // un aviso en consola para poder diagnosticar si sigue pasando.
  const playWithRetry = (audio: HTMLAudioElement | null, label: string) => {
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => {
      console.warn(`[celebración] ${label} falló al reproducir, reintentando...`);
      window.setTimeout(() => {
        audio.currentTime = 0;
        audio.play().catch(() => {
          console.warn(`[celebración] ${label} falló también en el reintento.`);
        });
      }, 120);
    });
  };

  playWithRetry(cheeringAudio.current, "aplausos");
  playWithRetry(fireworksAudio.current, "cohetes");
};
React.useEffect(() => {
  const p1Now = state.realmProgress.P1.realmTransitions;
  const p2Now = state.realmProgress.P2.realmTransitions;

  const ascended =
    p1Now > prevTransitionsRef.current.P1 ||
    p2Now > prevTransitionsRef.current.P2;

 if (ascended) {
  const key = state.realmAscension?.realmKey ?? null;

  setRealmMedalKey(key);

  triggerCelebrationSound();

  setShowRealmMedal(true);
  window.setTimeout(() => setShowRealmMedal(false), 6000);
}

  prevTransitionsRef.current = {
    P1: p1Now,
    P2: p2Now,
  };
}, [
  state.realmProgress.P1.realmTransitions,
  state.realmProgress.P2.realmTransitions,
]);
React.useEffect(() => {
  if (!state.activeNidanaEffect) return;

  const play = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    audio.currentTime = 0;
    audio.volume = 0.25;
    audio.play().catch(() => {});
  };

  if (state.activeNidanaEffect === "CLARITY") {
    play(clarityAudio.current);
  }

  if (state.activeNidanaEffect === "DISTORTION") {
    play(distortionAudio.current);
  }

  if (state.activeNidanaEffect === "TENSION") {
    play(tensionAudio.current);
  }
}, [state.activeNidanaEffect]);
  // 2026-08-23 — reportado por Federico: elegía un Avatar, probaba los
  // 3 Venenos y no aparecía ninguna opción de movimiento. Causa: la
  // regla PIG (venomImpulse.ts) obliga en silencio a elegir OTRO
  // Avatar (uno que volvió de Mara y todavía no se movió desde
  // entonces) — sin este aviso, cualquier otro Avatar elegido da
  // siempre cero opciones, sin ninguna pista de por qué. Null cuando
  // no hay ningún Avatar forzado este turno (el caso normal).
  const pigForcedAvatarKind =
    state.phase === "rolled"
      ? getPigForcedAvatar(state, state.turn)
      : null;

  const pigForcedAvatarName = pigForcedAvatarKind
    ? ACTOR_PROFILES[AVATAR_ORDER[REALM_PIECE_ORDER.indexOf(pigForcedAvatarKind)]]
        ?.name ?? pigForcedAvatarKind
    : null;

  const showPigForcedHint =
    pigForcedAvatarKind !== null &&
    state.selectedPiece[state.turn] !== pigForcedAvatarKind;
// 2026-08-05: brunoAwakened vivía como estado local disparado apenas
// CUALQUIER pieza de cada tipo (pig/snake/rooster) se movía una vez —
// alcanzaba con ~3 movidas de UN jugador, así que "THE FIRST EYE OPENS"
// (el ojo, el conector del buda) aparecía a los pocos lances, mucho antes
// de lo previsto. El trigger real y riguroso ya vive en el reducer/
// Orchestrator (evaluateGenesisToBruno: ambos jugadores usaron los 3
// Venenos, mínimo de turnos, 4 eventos de novedad) y se expone como
// state.brunoRevealed.
//
// v19 (10 agosto 2026) — Federico confirmó explícitamente (dos veces)
// que el buda/conector y las nidanas deben esperar a Oriol, no a
// Bruno — mismo criterio que ya se corrigió para shouldTriggerNidana
// en App.tsx. "THE FIRST EYE OPENS" seguía sonando a "el momento de
// Bruno" por el nombre, pero el diseño real es que todo este sistema
// (conector, globo de texto, nidanas) es una capa que arranca en
// Oriol — no antes.
//
// v36 (13 agosto 2026) — se retira el viejo "brunoAwakened" local
// (`state.realmProgress[state.turn].currentRealmStep >= 3`): era
// re-derivado del TURNO ACTUAL, así que alternaba false/true solo por
// cambiar de jugador (aunque ningún evento narrativo nuevo hubiera
// pasado) — eso rompía el pedido de Federico de que el cartel sea un
// evento único, no una condición que parpadea con cada movida/turno.
// La fuente de verdad real y global para "Oriol ya entró" es
// `oriolEntered` (más abajo, deriva de state.cosmicClock.era) — es la
// MISMA que ya gatea el resto de la capa Oriol en este archivo
// (FandangoKarma, línea ~626). El disparo del cartel ahora vive en el
// useEffect de flanco (edge) más abajo, después de definir oriolEntered.

// 2026-08-05 — secuencia pedida por el usuario: después de las 24
// casillas verdes (6 clics, GenesisReveal), NO se revela todo junto.
// Primero terminan las casillas (casillasFinished), luego 2 clics más:
// uno revela los Venenos del jugador blanco, el siguiente los del
// jugador negro. genesisComplete (que gatea el resto — anillo, chat,
// buda, yin-yang) ya no es un estado propio: es "ambos ya revelados".
// 15 nov 2026 — Federico: "primero juegas". El Genesis (genesis_dados.mp4
// + casillas verdes + 2 clics de Venenos) ya no es la entrada obligatoria:
// la partida arranca como si se hubiera pulsado SKIP INTRO. El video se
// conserva para tutoriales/YouTube. Poner en true para recuperarlo.
const SHOW_GENESIS_INTRO = false;
const [casillasFinished, setCasillasFinished] = React.useState(!SHOW_GENESIS_INTRO);
const [introSkipped, setIntroSkipped] = React.useState(!SHOW_GENESIS_INTRO);
// Mientras el cartel READY TO PLAY está en pantalla, Buddha no da lecciones
// (si no, la primera salía tapada y su temporizador corría sin que se viera).
const [splashOpen, setSplashOpen] = React.useState(
  () => !SHOW_GENESIS_INTRO && !readySplashDone()
);
const p1VenomsRevealed =
  introSkipped || (casillasFinished && genesisClickCount >= 1);
const p2VenomsRevealed =
  introSkipped || (casillasFinished && genesisClickCount >= 2);
const genesisComplete = p2VenomsRevealed;
// Notificar al reducer cuando el Genesis visual termina
React.useEffect(() => {
  if (genesisComplete) onGenesisUIComplete?.();
}, [genesisComplete]);

// 2026-08-05 — pedido del usuario: el buda azul (Dharma Emergencies),
// el chat Karma Fandango y el yin-yang (dentro de SacredProgress) no
// deben aparecer con genesisComplete — recién con la entrada real de
// Oriol (3er Avatar). state.cosmicClock.era ya se actualiza en el
// reducer cuando el Orquestador revela cada Avatar (ver RFC Cosmic
// Clock — leer ese estado para gatear otra UI sí es un uso válido de
// "consumidor", no se está construyendo el componente aplazado).
//
// v59 (20 agosto 2026) — ERA_ORDER pasó a ser un alias de AVATAR_ORDER
// (historicalClock.ts, usado por el Historical Time Counter): mismos 6
// valores que ya vivían acá, ahora en una sola fuente de verdad en vez
// de dos arrays idénticos mantenidos a mano por separado.
const ERA_ORDER = AVATAR_ORDER;
const oriolEntered =
  ERA_ORDER.indexOf(state.cosmicClock.era as (typeof ERA_ORDER)[number]) >=
  ERA_ORDER.indexOf("oriol");
// v56 (17 agosto 2026) — pedido de Federico: reportó "ONLY ONE MORE" +
// Buda DJ + mural de turbante destapado disparándose con el 5to Avatar
// (Rufus) recién llegando a Humans, SIN que Whitman hubiera entrado
// todavía. Causa real: countNirvanaFormationProgress cuenta CUALQUIER
// 5 de las 6 fichas propias en Humans, sin importar cuáles — nada
// obligaba a que la ficha faltante fuera justo la de Whitman. Ver el
// gate whitmanEntered && más abajo, junto a p1NearWin/p2NearWin.
const whitmanEntered =
  ERA_ORDER.indexOf(state.cosmicClock.era as (typeof ERA_ORDER)[number]) >=
  ERA_ORDER.indexOf("whitman");

// v59 (20 agosto 2026) — Historical Time Counter: índice del avatar
// actual dentro de AVATAR_ORDER (-1 si todavía no apareció Bruno).
// Único punto donde GameShell traduce cosmicClock.era a un índice
// numérico para el contador — HistoricalTimeCounter no conoce nombres
// de avatar, solo índices.
const currentAvatarIndex = ERA_ORDER.indexOf(
  state.cosmicClock.era as (typeof ERA_ORDER)[number]
);
const diceFrozen = state.phase === "rolled";

// v36 (13 agosto 2026) — cartel del buda (DharmaBubble/DharmaConnector,
// mismo cupo visual de siempre, ver MaraLayer) convertido de condición
// persistente a EVENTO efímero de un solo disparo: aparece ~5s y se
// desvanece (~700ms de fade), nunca queda pegado. Dos disparadores,
// cada uno detectado por FLANCO (edge) sobre fuentes de verdad que YA
// existen — no se crea ningún estado de juego nuevo, solo el
// temporizador de UI (mismo patrón que ya usa este archivo para las
// nidanas: nidanaTimerRef/showNidanaSpinner más arriba):
//   1) "THE FIRST EYE OPENS." — al cruce false→true de oriolEntered
//      (arriba), que ya es la fuente de verdad global para "Oriol
//      entró de verdad" (misma que gatea FandangoKarma más abajo).
//   2) "WHITE/BLACK: ONLY ONE MORE." — al cruce a exactamente 5 de 6
//      en countNirvanaFormationProgress (ver más abajo, junto a
//      p1NearWin/p2NearWin) — se re-arma solo si el jugador baja de 5
//      y vuelve a subir (flanco real, no "está en 5" continuo). 6/6
//      (victoria) NO pasa por acá — queda para el futuro evento de
//      Nirvana, sin tocar la condición de victoria.
// En una partida recuperada, lo que ya se anunció no se anuncia otra vez.
const resumed = !!side?.restored && side.restored.gameId === state.gameId;
const prevOriolEnteredRef = React.useRef(resumed && oriolEntered);
// 6 oct 2026 — ceremonia del Buddha DJ en JUEGA CON BUDDHA (ver el
// efecto de "ONLY ONE MORE" más abajo). step 0 = DJ solo (1 s), 1 y 2 =
// carteles que se cierran tocando. Mientras existe, el juego está en
// pausa (capa que tapa el tablero) y no sale ninguna lección.
const [djCeremony, setDjCeremony] = React.useState<{
  player: PlayerId;
  kind: RealmPieceKind;
  mode: "full" | "rival";
  step: 0 | 1 | 2;
} | null>(null);
// 8 dic 2026 — el Buda DJ alterna su sonido: una vez el scratch, la
// siguiente el voxmusic (también de una partida a la siguiente).
const pickDjAudio = (): HTMLAudioElement | null => {
  let n = 0;
  try {
    n = Number(localStorage.getItem("sg.djSoundTurn") ?? "0") || 0;
    localStorage.setItem("sg.djSoundTurn", String(n + 1));
  } catch {
    n = Math.floor(Math.random() * 2);
  }
  const chosen = (n % 2 === 0 ? scratchAudio.current : djVoxAudio.current) ?? scratchAudio.current;
  return chosen;
};
const unprime = (a: HTMLAudioElement) => {
  (a as HTMLAudioElement & { __priming?: boolean }).__priming = false;
  a.muted = false;
};
const playDjScratch = () => {
  const audio = pickDjAudio();
  if (!audio) return;
  unprime(audio);
  audio.currentTime = 0;
  audio.play().catch(() => {
    window.setTimeout(() => {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }, 120);
  });
};
// El cartel no debe tapar el Avatar que pulsa: si está en la mitad de
// arriba de la pantalla, el cartel va abajo, y al revés.
const [djCardPlacement, setDjCardPlacement] = React.useState<"top" | "bottom">("top");
React.useEffect(() => {
  if (!djCeremony || djCeremony.step === 0) return;
  const el = document.querySelector(".bwbPulseGold");
  if (!el) return;
  const r = el.getBoundingClientRect();
  setDjCardPlacement(r.top + r.height / 2 < window.innerHeight / 2 ? "bottom" : "top");
}, [djCeremony]);
const advanceDjCeremony = () => {
  setDjCeremony((c) => {
    if (!c || c.step === 0) return c;
    if (c.mode === "full" && c.step === 1) return { ...c, step: 2 };
    if (c.mode === "full") {
      // Remate: la frase del DJ, ya con el juego libre.
      window.setTimeout(() => fireDharmaEvent("ONLY ONE MORE.", true, false, 3000, false), 0);
    }
    return null;
  });
};

const prevNearWinRef = React.useRef<{ P1: boolean; P2: boolean }>({
  P1: resumed && countNirvanaFormationProgress(state, "P1") >= 5,
  P2: resumed && countNirvanaFormationProgress(state, "P2") >= 5,
});
const dharmaHideTimerRef = React.useRef<number | null>(null);
const dharmaFadeTimerRef = React.useRef<number | null>(null);
const [transientDharma, setTransientDharma] = React.useState<{
  message: string;
  big: boolean;
  fading: boolean;
  withDjBuddha: boolean;
} | null>(null);

// 8 dic 2026 — Federico: «sale Buda DJ, hay como un glitch y vuelve a
// salir, se monta sobre los dados y dura mucho tiempo abierto… debe
// salir un par de segundos y fuera». El póster ya no sigue al cartel de
// texto ni a la ceremonia (que esperan toques o a la voz): tiene su
// propio reloj, ~2 s y salida de 0,7 s, y una sola vez por color y
// partida (los retrocesos desde 5/6 lo volvían a disparar).
const [djFlash, setDjFlash] = React.useState<{ fading: boolean } | null>(null);
const djFlashTimers = React.useRef<number[]>([]);
const flashDjBuddha = React.useCallback(() => {
  djFlashTimers.current.forEach((id) => window.clearTimeout(id));
  setDjFlash({ fading: false });
  djFlashTimers.current = [
    window.setTimeout(() => setDjFlash((c) => (c ? { fading: true } : c)), 2000),
    window.setTimeout(() => setDjFlash(null), 2700),
  ];
}, []);
React.useEffect(() => () => djFlashTimers.current.forEach((id) => window.clearTimeout(id)), []);
const djShownForRef = React.useRef<Set<PlayerId>>(new Set());

// v43 (13 agosto 2026) — withDjBuddha es opcional (default false) para
// no afectar "THE FIRST EYE OPENS.", que sigue sin la imagen/sonido.
// Mismo timing exacto que ya usa el cartel de texto (5s + 700ms fade) —
// se reutiliza transientDharma.fading para las dos cosas a la vez, no
// se crean timers nuevos ni una segunda fuente de verdad de timing.
const fireDharmaEvent = React.useCallback(
  (
    message: string,
    big: boolean,
    withDjBuddha: boolean = false,
    // 3 oct 2026 — las lecciones de Buddha piden más tiempo de lectura.
    durationMs: number = 5000,
    // 6 oct 2026 — el remate "ONLY ONE MORE." de la ceremonia del DJ ya
    // sonó al entrar: no repetir el scratch.
    djSound: boolean = true
  ) => {
    if (dharmaHideTimerRef.current) window.clearTimeout(dharmaHideTimerRef.current);
    if (dharmaFadeTimerRef.current) window.clearTimeout(dharmaFadeTimerRef.current);

    setTransientDharma({ message, big, fading: false, withDjBuddha });
    if (withDjBuddha) flashDjBuddha();

    // v51 (14 agosto 2026) — Federico reportó el scratch del Buda DJ sin
    // sonar en un playtest real (el cartel y la imagen sí aparecieron).
    // Mismo problema ya visto y arreglado en aplausos/cohetes (v26, 11
    // agosto): .play() puede fallar de forma silenciosa (autoplay,
    // audios solapados, buffer todavía cargando) y el .catch() vacío se
    // lo tragaba sin dejar rastro. Mismo arreglo: un reintento + aviso
    // en consola para diagnosticar si vuelve a pasar.
    const djAudio = withDjBuddha && djSound ? pickDjAudio() : null;
    if (djAudio) {
      const audio = djAudio;
      (audio as HTMLAudioElement & { __priming?: boolean }).__priming = false;
      audio.muted = false;
      audio.currentTime = 0;
      audio.play().catch(() => {
        console.warn("[buda dj] scratch falló al reproducir, reintentando...");
        window.setTimeout(() => {
          audio.currentTime = 0;
          audio.play().catch(() => {
            console.warn("[buda dj] scratch falló también en el reintento.");
          });
        }, 120);
      });
    }

    // 20 nov 2026 — si Buddha sigue leyendo el cartel en voz alta cuando
    // se acaba el tiempo, el cartel espera a que termine (ver narrator.ts).
    const fadeOut = () => {
      setTransientDharma((cur) => (cur ? { ...cur, fading: true } : cur));

      dharmaFadeTimerRef.current = window.setTimeout(() => {
        setTransientDharma(null);
      }, 700);
    };
    const waitVoiceThenFade = () => {
      if (!isNarrating()) {
        fadeOut();
        return;
      }
      const startedAt = Date.now();
      const poll = () => {
        if (isNarrating() && Date.now() - startedAt < 25_000) {
          dharmaHideTimerRef.current = window.setTimeout(poll, 400);
        } else {
          dharmaHideTimerRef.current = window.setTimeout(fadeOut, 1_200);
        }
      };
      poll();
    };
    dharmaHideTimerRef.current = window.setTimeout(waitVoiceThenFade, durationMs);
  },
  [flashDjBuddha]
);

React.useEffect(() => {
  return () => {
    if (dharmaHideTimerRef.current) window.clearTimeout(dharmaHideTimerRef.current);
    if (dharmaFadeTimerRef.current) window.clearTimeout(dharmaFadeTimerRef.current);
  };
}, []);

// 3 oct 2026 — cerrar el cartel antes de tiempo (la tarjeta de lección
// se aparta con el dedo o con un toque). Desvanecido corto y fuera.
const dismissDharma = React.useCallback(() => {
  if (dharmaHideTimerRef.current) window.clearTimeout(dharmaHideTimerRef.current);
  if (dharmaFadeTimerRef.current) window.clearTimeout(dharmaFadeTimerRef.current);
  setTransientDharma((cur) => (cur ? { ...cur, fading: true } : cur));
  dharmaFadeTimerRef.current = window.setTimeout(() => {
    setTransientDharma(null);
  }, 250);
}, []);

React.useEffect(() => {
  if (oriolEntered && !prevOriolEnteredRef.current) {
    // 3 oct 2026 — Federico + ChatGPT: los ojos son de Mara; el Buda azul
    // es el espejo ("Mara te mira; Buddha te hace mirarte"). "THE FIRST
    // EYE OPENS" pasa a "THE MIRROR OPENS". En PLAY WITH BUDDHA lo dice
    // la lección "mirror" (tarjeta grande, con la explicación completa).
    if (!beginnerMode) fireDharmaEvent(translate(lang, "mirror.opens"), false);
  }
  prevOriolEnteredRef.current = oriolEntered;
}, [oriolEntered, fireDharmaEvent]);

// v58 (18 agosto 2026) — pedido de Federico: banner de Veneno
// (icono + IGNORANCE/ANGER/IMPULSE, ver VenomBanner.tsx) que aparece
// cada vez que un jugador escoge un Veneno, en Fase 1 (selectedPiece
// es directamente el Veneno) o Fase 2 (selectedVenom, segundo clic
// después de elegir Avatar). Timer propio y corto (no comparte
// dharmaHideTimerRef/fadeTimerRef de arriba): esto dispara mucho más
// seguido que un evento narrativo, un cartel de 5s sería molesto.
const BASE_PIECE_KINDS_LOCAL = ["pig", "snake", "rooster"] as const;
const me = state.turn as "P1" | "P2";
const phase2Active = state.realmProgress[me].currentRealmStep >= 3;
const rawSelection = phase2Active
  ? state.selectedVenom[me]
  : state.selectedPiece[me];
const selectedVenomKind = BASE_PIECE_KINDS_LOCAL.includes(rawSelection)
  ? (rawSelection as (typeof BASE_PIECE_KINDS_LOCAL)[number])
  : null;

// v58 — arranca en el valor YA seleccionado al montar (selectedPiece
// por defecto es "pig" para ambos jugadores desde el estado inicial,
// no null) para no disparar el banner solo por cargar la partida;
// useRef(initialValue) solo usa este valor en el primer render, así
// que sigue detectando bien los cambios reales después.
const prevVenomSelectionRef = React.useRef<string | null>(selectedVenomKind);
const venomBannerHideTimerRef = React.useRef<number | null>(null);
const venomBannerFadeTimerRef = React.useRef<number | null>(null);
const [venomBanner, setVenomBanner] = React.useState<{
  kind: (typeof BASE_PIECE_KINDS_LOCAL)[number];
  fading: boolean;
} | null>(null);

React.useEffect(() => {
  // Flanco: solo dispara cuando la selección de Veneno CAMBIA a una
  // nueva pieza (no en cada render, no al deseleccionar).
  if (selectedVenomKind && selectedVenomKind !== prevVenomSelectionRef.current) {
    if (venomBannerHideTimerRef.current)
      window.clearTimeout(venomBannerHideTimerRef.current);
    if (venomBannerFadeTimerRef.current)
      window.clearTimeout(venomBannerFadeTimerRef.current);

    setVenomBanner({ kind: selectedVenomKind, fading: false });

    venomBannerHideTimerRef.current = window.setTimeout(() => {
      setVenomBanner((cur) => (cur ? { ...cur, fading: true } : cur));
      venomBannerFadeTimerRef.current = window.setTimeout(() => {
        setVenomBanner(null);
      }, 250);
    }, 1400);
  }
  prevVenomSelectionRef.current = selectedVenomKind;
}, [selectedVenomKind]);

React.useEffect(() => {
  return () => {
    if (venomBannerHideTimerRef.current)
      window.clearTimeout(venomBannerHideTimerRef.current);
    if (venomBannerFadeTimerRef.current)
      window.clearTimeout(venomBannerFadeTimerRef.current);
  };
}, []);

// 2026-08-05 — pedido del usuario: el mural de "Bruno" no debe verse
// apenas se pintan las casillas — debe esperar hasta que el video intro
// de Bruno se dispare de verdad (cosmicClock.transitionSequence === 0
// todavía cubre exactamente ese caso: antes de la primera transición
// real, no se muestra ningún mural de Avatar).
//
// v20 (10 agosto 2026) — el desplazamiento de "-1" que había aquí
// compensaba a propósito el desfase de nombres entre avatarStep y
// REALM_PIECE_ORDER que ya se corrigió de raíz hoy (ver "reparación de
// identidad de etapa", reducer.ts) — cosmicClock.era ya dice "bruno" en
// el momento real en que Bruno nace, no "margot". Mantener el "-1" aquí
// ahora mostraría el mural del Avatar ANTERIOR al que realmente está
// activo. Se quita — cosmicClock.era ya es la fuente de verdad directa.
// v55 (17 agosto 2026) — nirvanaMuralRevealed (ver más arriba) pisa a
// state.cosmicClock.era: ese campo real del juego nunca llega a valer
// "nirvana" (llega hasta "whitman" y se queda ahí hasta la victoria
// real), así que sin este override el mural se quedaría en "6 entra
// whitman.webp" para siempre.
// v66 (27 agosto 2026) — quitada la rama "one_more" (ver
// nirvanaMuralRevealed más arriba): ya no hay etapa intermedia.
const muralEra = nirvanaMuralRevealed
  ? "nirvana"
  : state.cosmicClock.transitionSequence === 0
    ? "none"
    : state.cosmicClock.era;

const [genesisPhase, setGenesisPhase] = React.useState<string>("VIDEO");

// v84 (4 septiembre 2026) — Round Dharma 777: cuando handleMove
// intercepta una oportunidad real (ver abajo), la jugada de captura
// original queda "en pausa" aquí — SIN despachar CONSCIOUS_MOVE — hasta
// que el jugador elija CAPTURE (se libera tal cual) o DHARMA (se
// despacha DECLARE_DHARMA_777 en su lugar, la captura original nunca
// llega al reducer).
const [pendingDharmaChoice, setPendingDharmaChoice] = React.useState<{
  option: MoveOption;
  allOptions: MoveOption[];
  eligibleTargets: RealmPieceKind[];
} | null>(null);

// Fase 1 — Buda Azul (6 septiembre 2026): estado puramente cosmético
// (qué imagen de splash se ve ahora mismo), NO sincronizado — a
// diferencia de state.consultationsRemaining (el contador real, en
// GameState). openedBy espeja el tipo que ya usa BigHeadSchoolOverlay
// ("white"/"black"), no PlayerId, porque Board.tsx sigue renderizando
// ese overlay tal cual estaba, dentro de ringWrap, para no romper su
// CSS (position:absolute centrado respecto a .ringWrap).
const [budaConsultationOpenBy, setBudaConsultationOpenBy] =
  React.useState<"white" | "black" | null>(null);

// Fase 2B — Buda Azul (7 septiembre 2026), pedido de Federico: PlayerId
// EXPLÍCITO capturado en el momento del click y conservado durante TODA
// la secuencia (splash + panel) — nunca se deriva de state.turn en
// tiempo de render, porque el panel no se autocierra (puede seguir
// abierto después de que el turno ya cambió) y a futuro (OFFER_OTHER)
// el consultante puede no ser quien tiene el turno activo.
const [budaConsultingPlayer, setBudaConsultingPlayer] =
  React.useState<PlayerId | null>(null);

// Fase 2B: separado de budaConsultationOpenBy — el panel provisional
// (ORACLE/MIRROR) sigue abierto después de que el splash desaparece. Un
// único setTimeout pasa de uno a otro (ver handleConsultBuda) para no
// tener dos timers independientes que puedan desincronizarse.

// Verdadero durante TODA la consulta (splash + panel) — es el gate real
// que bloquea dado/movimiento/nueva consulta (ver moveOptions más abajo
// y el prop budaConsultationActive que recibe Board para el dado).
// budaConsultationOpenBy en cambio solo controla la imagen del splash.
const budaConsultationActive = budaConsultingPlayer !== null;

// Fase 2B (7 septiembre 2026): mientras una consulta del Buda está
// activa (splash o panel), no hay opciones de movimiento — "no debe
// poder mover piezas" durante la consulta, sin tocar reglas de
// movimiento ni GameState: simplemente no se calculan.
// (Movido acá el 8 sept 2026 — fix de crash en producción: dependía de
// budaConsultationActive/budaConsultingPlayer, declarados más abajo en
// el archivo. TDZ ReferenceError en cada render desde el primer roll.)
const moveOptions =
  state.phase === "rolled" && !budaConsultationActive
    ? getMoveOptionsForPlayer(state, state.turn)
    : [];

// Rule Canon Repair (30 sept 2026): tras tirar, si no existe NINGUNA
// jugada legal (con ninguna combinación de pieza), el turno se termina
// con PASS. Antes la partida se quedaba congelada en este punto.
// 23 dic 2026 — diagnóstico de atascos (premortem, cintas). Federico tuvo
// partidas paradas en las que ni el 🔧 respondía. Si en tu turno nada cambia
// durante 25 s, el estado y lo que hay encima de los botones se guardan en
// este navegador; tras recargar, el 🔧 los incluye en «prev».
function coveringElements(): Record<string, string> {
  const at = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!el) return "-";
    const z = getComputedStyle(el).zIndex;
    return `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} z=${z}`;
  };
  return {
    center: at(window.innerWidth / 2, window.innerHeight / 2),
    dice: at(window.innerWidth * 0.33, window.innerHeight * 0.45),
    wrench: (() => {
      const b = document.querySelector('button[title="Copiar diagnóstico"]');
      if (!b) return "no-button";
      const r = b.getBoundingClientRect();
      return at(r.left + r.width / 2, r.top + r.height / 2);
    })(),
    dicePortal: (() => {
      const b = document.querySelector(".samsaraDicePortalButton");
      if (!b) return "no-dice";
      const r = b.getBoundingClientRect();
      return `${at(r.left + r.width / 2, r.top + r.height / 2)} disabled=${(b as HTMLButtonElement).disabled}`;
    })(),
  };
}
const buildDiag = (reason: string): string => {
  const legal = getAllLegalMoves(state, state.turn).map((m) => [m.avatar, m.option.pieceKind, m.option.fromPos, m.option.toPos, m.option.value]);
  return JSON.stringify({
    v: "diag2",
    reason,
    covering: coveringElements(),
    prev: previousStall(),
    turn: state.turn,
    bot: botPlayer,
    phase: state.phase,
    roll: state.rollOptions,
    sel: state.selectedPiece,
    selV: state.selectedVenom,
    legal,
    opts: moveOptions.length,
    noLegalMove,
    ui: {
      consulting: budaConsultingPlayer,
      speech: !!budaSpeech,
      bigHeadIntro,
      splashOpen,
      video: !!avatarVideoPlaying,
      watcher: showWatcher,
      sky: skySignShowing,
      dj: !!djCeremony,
      dharma: !!pendingDharmaChoice,
      fandango: fandangoOpen,
      botPaused,
    },
    jr: state.justReturnedFromMara,
    pieces: state.pieces,
    realm: state.realmPieces,
    belts: state.belts,
    level: state.level,
    steps: { P1: state.realmProgress.P1.currentRealmStep, P2: state.realmProgress.P2.currentRealmStep },
    winner: state.winner,
    trackSize: state.trackSize,
    rolls: state.globalRollCount,
    turnIndex: state.turnIndex,
    diceRolling,
    log: diagEntries(),
  });
};
const [diagText, setDiagText] = React.useState<string | null>(null);
const [diagCopied, setDiagCopied] = React.useState(false);
const stallKey = `${state.gameId}|${state.turnIndex}|${state.phase}|${state.globalRollCount}`;
React.useEffect(() => {
  if (!state.belts || state.winner || !genesisComplete) return;
  const id = window.setTimeout(() => {
    try {
      localStorage.setItem("samsara_stall", buildDiag("auto-25s"));
      diagPush("stall", stallKey);
    } catch {
      /* sin espacio: nada */
    }
  }, 25_000);
  return () => window.clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [stallKey, genesisComplete, !!state.belts, !!state.winner]);

// 20 dic 2026 — impulso del Cochino (cintas): si un Avatar recién vuelto de
// Mara está obligado a jugar primero, el juego lo elige solo para quien juega
// en esta pantalla. Federico se quedó bloqueado con un doble 4 tocando otras
// fichas que no mostraban ninguna línea.
const pigForced: RealmPieceKind | null =
  state.belts && state.phase === "rolled" && !state.winner && state.turn !== botPlayer
    ? (getAllLegalMoves(state, state.turn).find((m) => m.avatar && mustMoveDueToPig(state, state.turn, m.avatar))
        ?.avatar ?? null)
    : null;
React.useEffect(() => {
  if (pigForced && state.selectedPiece[state.turn] !== pigForced) onSelectPiece(pigForced);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [pigForced, state.turn, state.phase]);

const noLegalMove =
  genesisComplete &&
  state.phase === "rolled" &&
  !state.winner &&
  !budaConsultationActive &&
  !hasAnyLegalMove(state, state.turn);

// GameShell es quien valida y despacha (Board.tsx ya no decide reglas —
// ver Board Props onConsultBuda). El overlay del splash sigue viviendo
// físicamente dentro de Board/ringWrap sin moverse. Se acorta de 5000ms
// a 1800ms (pedido de Federico, para poder testear el flujo completo
// sin esperar) y, al vencer, en vez de simplemente cerrar, abre el
// panel provisional — sigue siendo UN solo timer, no dos.
// 6 oct 2026 — Federico + ChatGPT: la consulta deja de ser un panel de
// diagnóstico. Secuencia: Buddha Azul → THE BIG HEAD SCHOOL™ (la
// primera vez espera un toque: "Big Head no te dará respuestas. Te dará
// pistas.") → Buddha HABLA desde su sitio: lo que acabas de hacer
// (Oracle) → lo que el Espejo empieza a ver (Mirror) → vuelve el juego.
// Cada lectura espera un toque; mientras tanto la partida está en pausa
// (budaConsultationActive). Si no hay ni Oracle ni Mirror, no se abre
// nada ni se gasta la mirada: Buddha dice que todavía está aprendiendo.
// Solo presentación: lee el estado, no cambia nada del juego.
type BudaSpeechStep = { title?: string; text: string };
const [budaSpeech, setBudaSpeech] = React.useState<{ steps: BudaSpeechStep[]; index: number } | null>(null);
const [bigHeadIntro, setBigHeadIntro] = React.useState(false);

// ===================================================================
// 15 nov 2026 — BOT BUDDHA. En JUEGA CON BUDDHA, Buddha juega las negras.
// Hace lo mismo que haría una persona, con pausas para que se vea:
//   1. si le espera una apuesta Square Karma o un trato del Fandango, responde;
//   2. tira las piedras (mismo botón/animación que tú);
//   3. elige Avatar, luego Veneno (se ven sus líneas) y juega — o Dharma 777,
//      o PASS si no hay jugada.
// Espera mientras haya vídeos, ceremonias, consultas o el cartel inicial.
// Cada paso pasa por onBotAct para que App sepa que es el bot (tus clics
// en su turno se ignoran). El cerebro está en src/game/bot/buddhaBot.ts.
// ===================================================================
const botStateRef = React.useRef(state);
botStateRef.current = state;
const botTimersRef = React.useRef<number[]>([]);
const botScheduledKeyRef = React.useRef<string | null>(null);
React.useEffect(() => () => botTimersRef.current.forEach((id) => window.clearTimeout(id)), []);
const botLater = (ms: number, fn: () => void) => {
  botTimersRef.current.push(window.setTimeout(() => onBotAct?.(fn), ms));
};
const isBotTurn = !!botPlayer && state.turn === botPlayer && !state.winner;
// 20 nov 2026 — negociación de Buddha: cuándo propuso por última vez y qué
// tratos suyos rechazaste (para no insistir).
const botSide = resumed ? side!.restored!.bot : null;
const lastBotProposalRef = React.useRef(botSide?.proposal ?? -99);
// 5 dic 2026 — Square Karma 666 de Buddha: cuándo lo pidió por última vez
// (como mucho uno cada 3 turnos suyos, igual que los tratos de Fandango).
const lastBotBetRef = React.useRef(botSide?.bet ?? -99);
const botAnsweredTradeAtRef = React.useRef(0);
const botRefusedTradesRef = React.useRef<Set<string>>(new Set(botSide?.refused ?? []));
const prevTradeRef = React.useRef(state.pendingTrade);
React.useEffect(() => {
  const prev = prevTradeRef.current;
  prevTradeRef.current = state.pendingTrade;
  if (!botPlayer || !prev || state.pendingTrade || prev.fromPlayer !== botPlayer) return;
  // El trato de Buddha desapareció: si Buddha aún tiene lo que ofrecía, no se hizo.
  const stillHas = Object.values(state.avatarNidana[botPlayer] ?? {}).includes(prev.offer);
  if (stillHas) botRefusedTradesRef.current.add(`${prev.offer}|${prev.want}`);
}, [state.pendingTrade, state.avatarNidana, botPlayer]);
const botPaused =
  beltCardShowing ||
  !genesisComplete ||
  splashOpen ||
  avatarVideoPlaying ||
  budaConsultationActive ||
  !!pendingDharmaChoice ||
  !!djCeremony ||
  bigHeadIntro;

// 22 dic 2026 — Federico (visto en un backgammon online): botón de tirada
// automática. Con él encendido, en tu turno los dados se tiran solos al
// poco y el narrador no repite «Tu turno» cada vez. Se recuerda en este
// navegador. Solo contra Buddha o en partidas a distancia (en el mismo
// aparato no sabríamos de quién es la pantalla).
const humanSide: PlayerId | null = botPlayer ? (botPlayer === "P1" ? "P2" : "P1") : onlineRole ?? null;
const [autoRoll, setAutoRoll] = React.useState<boolean>(() => {
  try {
    return localStorage.getItem("samsara_autoroll") === "1";
  } catch {
    return false;
  }
});
const toggleAutoRoll = () =>
  setAutoRoll((v) => {
    try {
      localStorage.setItem("samsara_autoroll", v ? "0" : "1");
    } catch {
      /* solo esta sesión */
    }
    return !v;
  });
autoRollRef.current = autoRoll;
// 25 dic 2026 — Federico: «arranca a tirar y luego se detiene». Dos causas:
// (1) si la tirada no se aceptaba (algo encima en ese instante), el
// temporizador no volvía a intentarlo porque nada cambiaba; ahora reintenta
// cada 2,5 s mientras sigas en tu turno sin tirar. (2) Sin jugada posible
// el juego esperaba que pulsaras «pasar»; con la tirada automática pasa
// solo, después de dejarte ver el aviso.
const [autoRetry, setAutoRetry] = React.useState(0);
React.useEffect(() => {
  if (!autoRoll || !humanSide || state.winner || botPaused || diceRolling) return;
  if (state.turn !== humanSide || state.phase !== "idle") return;
  const id = window.setTimeout(() => handleRollWithPopup(), 900);
  const retry = window.setTimeout(() => setAutoRetry((n) => n + 1), 3400);
  return () => {
    window.clearTimeout(id);
    window.clearTimeout(retry);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [autoRoll, humanSide, state.turn, state.phase, state.turnIndex, state.winner, botPaused, diceRolling, autoRetry]);
React.useEffect(() => {
  if (!autoRoll || !noLegalMove || !onPass || !humanSide || state.turn !== humanSide) return;
  const id = window.setTimeout(() => onPass(), 1800);
  return () => window.clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [autoRoll, noLegalMove, state.turnIndex, state.turn]);

React.useEffect(() => {
  if (!isBotTurn || botPaused || !onBotAct || !botPlayer) return;
  const me = botPlayer;
  const key = `${state.turnIndex}|${state.phase}|${state.globalRollCount}|${!!state.pendingSnakeBet}|${!!state.pendingTrade}`;
  if (botScheduledKeyRef.current === key) return;
  botScheduledKeyRef.current = key;

  // 1. Respuestas pendientes dirigidas a Buddha.
  if (state.pendingSnakeBet && state.pendingSnakeBet.byPlayer !== me) {
    botLater(1200, () => {
      if (botAnswersSnakeBet(state, me) === "accept") onAcceptSnakeBet();
      else onRefuseSnakeBet(false);
    });
    return;
  }
  if (state.pendingTrade && state.pendingTrade.fromPlayer !== me) {
    // 20 nov 2026 — deja oír su reacción (¡CLIN, CLIN! / ¡JA!) antes de tirar.
    botAnsweredTradeAtRef.current = Date.now();
    botLater(1200, () => {
      if (botAnswersTrade(botLevel, botStateRef.current, me) === "accept") onAcceptTrade();
      else onRefuseTrade(false);
    });
    return;
  }

  // 2. Tirar. 20 nov 2026 — antes de tirar, Buddha puede proponer un trato
  // de Nidanas (estrategia sencilla, ver botProposeTrade): como mucho uno
  // cada 3 turnos suyos, y nunca repite uno que ya le rechazaste. Se
  // propone y se tira en el mismo momento: no detiene la partida; tú
  // contestas en tu turno, cuando quieras.
  if (state.phase === "idle") {
    const afterTrade = Date.now() - botAnsweredTradeAtRef.current < 4000;
    botLater(afterTrade ? 2600 : 1100, () => {
      const s = botStateRef.current;
      if (s.turn === me && s.phase === "idle" && s.turnIndex - lastBotProposalRef.current >= 6) {
        const prop = botProposeTrade(s, me, botRefusedTradesRef.current);
        if (prop) {
          lastBotProposalRef.current = s.turnIndex;
          onSendTradeOffer(me, prop.offer, prop.want);
        }
      }
      // 5 dic 2026 — premortem: Buddha también aprovecha el 666 cuando
      // tiene en Humanos un Avatar capturado sin loto (botWantsSnakeBet).
      // Misma acción y mismas condiciones que tiene el jugador; tú
      // contestas en tu turno. No cambia reglas ni dados.
      const s2 = botStateRef.current;
      if (
        s2.turn === me &&
        s2.phase === "idle" &&
        !s2.pendingSnakeBet &&
        !s2.snakeBet &&
        s2.turnIndex - lastBotBetRef.current >= 6
      ) {
        const bet = botWantsSnakeBet(s2, me, botLevel);
        if (bet) {
          lastBotBetRef.current = s2.turnIndex;
          onRequestSnakeBet(me, bet.targetAvatar, bet.stake);
        }
      }
      // 6 dic 2026 — «el último apego»: si Buddha puede entregar 3
      // Nidanas por el loto de su último Avatar, lo hace (como en las
      // simulaciones). Solo existe con ?ultimo=nidanas.
      const s3 = botStateRef.current;
      const fa = s3.turn === me && s3.phase === "idle" ? finalAttachmentInfo(s3, me) : null;
      // 7 dic 2026 — Buddha elige qué 3 monedas entrega (botRedeemStake):
      // primero conserva enlaces y escudos de los Avatares que ya cuentan.
      if (fa?.redeem === "available") {
        const stake = botRedeemStake(s3, me, fa.missing);
        if (stake) onRedeemLotus?.(me, fa.missing, stake);
      }
      handleRollWithPopup();
    });
    return;
  }

  // 3. Jugar (tras ver los dados).
  if (state.phase === "rolled") {
    botLater(2500, () => {
      const s = botStateRef.current;
      if (s.turn !== me || s.phase !== "rolled") return;
      const choice = chooseBotMove(s, me, botLevel);
      if (!choice) {
        onPass?.();
        return;
      }
      const { action } = choice;
      const m = action.move;
      // Mostrar la selección como lo haría una persona.
      onSelectPiece(m.avatar ?? m.option.pieceKind);
      // 20 dic 2026 — El Rayo de Bruno: si ya había un Avatar con el
      // Cochino elegido, el segundo toque deja al Cochino solo.
      if (!m.avatar && m.option.pieceKind === "pig") onSelectPiece("pig");
      const finish = () => {
        const now = botStateRef.current;
        if (now.turn !== me || now.phase !== "rolled") return;
        const allOptions = getMoveOptionsForPlayer(now, me);
        if (action.kind === "dharma777") {
          onDeclareDharma777(me, m.option, allOptions, action.target);
        } else {
          onConsciousMove(m.option, allOptions);
        }
      };
      const phase2 = s.realmProgress[me].currentRealmStep >= 3;
      if (phase2 && m.avatar && m.venom) {
        botLater(600, () => {
          // 20 dic 2026 — si el Veneno ya quedó elegido con el Avatar (cintas
          // con un solo Veneno), no se vuelve a tocar: con el Rayo de Bruno,
          // ese segundo toque deja al Cochino SOLO y la jugada se rechazaba
          // (Buddha se quedaba parado).
          if (botStateRef.current.selectedVenom[me] !== m.venom) onSelectPiece(m.venom!);
          botLater(900, finish);
        });
      } else {
        botLater(900, finish);
      }
    });
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [isBotTurn, botPaused, state.turnIndex, state.phase, state.globalRollCount, state.pendingSnakeBet, state.pendingTrade]);

// ===================================================================
// 16 nov 2026 — PARTIDA A DISTANCIA: pistas para cada pantalla.
//   · Distintivo fijo: "Juegas con BLANCAS/NEGRAS" + de quién es el turno.
//   · Cuando el rival tira, esta pantalla también ve sus dados.
//   · Cuando el rival termina, aviso "Ya jugaron. ¡Te toca!" + sonido
//     suave y vibración (donde el móvil lo permita).
// Solo presentación: no cambia el estado del juego.
// ===================================================================
const isOnline = !!onlineRole;
const isMyOnlineTurn = isOnline && state.turn === onlineRole && !state.winner;
const colorName = (p: PlayerId) => t(p === "P1" ? "online.colorWhite" : "online.colorBlack");
const [onlineToast, setOnlineToast] = React.useState<string | null>(null);
const onlineToastTimer = React.useRef<number | null>(null);
const showOnlineToast = (msg: string, ms = 4500) => {
  setOnlineToast(msg);
  if (onlineToastTimer.current) window.clearTimeout(onlineToastTimer.current);
  onlineToastTimer.current = window.setTimeout(() => setOnlineToast(null), ms);
};
const yourTurnAudio = React.useRef<HTMLAudioElement | null>(null);
const prevOnline = React.useRef<{ turn: PlayerId; phase: string; roll: string } | null>(null);
React.useEffect(() => {
  if (!isOnline || !onlineRole) return;
  const roll = state.rollOptions ? state.rollOptions.join("-") : "";
  const prev = prevOnline.current;
  prevOnline.current = { turn: state.turn, phase: state.phase, roll };
  if (!prev) return; // primera vez: solo memorizar
  const rival = onlineRole === "P1" ? "P2" : "P1";
  // El rival acaba de tirar: mostrar sus dados aquí también.
  if (state.turn === rival && state.phase === "rolled" && (prev.phase !== "rolled" || prev.roll !== roll)) {
    setDicePopupVisible(true);
    setDiceRolling(true);
    playDiceSound?.(rival);
    window.setTimeout(() => setDiceRolling(false), 900);
    if (state.rollOptions) {
      showOnlineToast(t("online.rivalRolled", { color: colorName(rival), a: state.rollOptions[0], b: state.rollOptions[1] }), 2400);
    }
  }
  // El rival terminó su turno: ahora me toca.
  if (prev.turn === rival && state.turn === onlineRole && !state.winner) {
    showOnlineToast(t("online.rivalMoved", { color: colorName(rival) }));
    try {
      if (!yourTurnAudio.current) {
        yourTurnAudio.current = new Audio(claritySound);
        yourTurnAudio.current.volume = 0.35;
      }
      yourTurnAudio.current.currentTime = 0;
      void yourTurnAudio.current.play().catch(() => undefined);
    } catch {
      // sin sonido: no pasa nada
    }
    try {
      navigator.vibrate?.(120);
    } catch {
      // iPhone no vibra desde la web: no pasa nada
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [isOnline, onlineRole, state.turn, state.phase, state.rollOptions, state.winner]);

// Si algo pausa al bot a mitad de un turno (un vídeo de Avatar, p. ej.),
// al reanudar vuelve a mirar el estado desde cero.
React.useEffect(() => {
  if (botPaused) botScheduledKeyRef.current = null;
}, [botPaused]);

const budaReadingSteps = (player: PlayerId): BudaSpeechStep[] => {
  const oracle = getOracleKeys(
    state.lastMoveByPlayer?.[player] ?? null,
    state.lastKarmaByPlayer?.[player] ?? null
  );
  // 20 dic 2026 — El Rayo de Bruno: con 5 en la cueva, el Espejo apunta al trueno.
  const mirror = lightningAvailable(state, player)
    ? ("mirror.rayo" as const)
    : getMirrorKey(state.behavior?.stablePattern?.[player]);
  const steps: BudaSpeechStep[] = [];
  if (oracle) {
    steps.push({
      title: t("consult.oracleTitle"),
      text: oracle.tail ? `${t(oracle.main)}\n${t(oracle.tail)}` : t(oracle.main),
    });
  }
  steps.push({
    title: t("consult.mirrorTitle"),
    text: mirror ? t(mirror) : t("consult.mirrorLearning"),
  });
  return steps;
};

const finishBigHeadSplash = (steps: BudaSpeechStep[]) => {
  setBigHeadIntro(false);
  setBudaConsultationOpenBy(null);
  onClearBudaSplash();
  setBudaSpeech({ steps, index: 0 });
};
const pendingBudaStepsRef = React.useRef<BudaSpeechStep[]>([]);

const startBudaConsultation = (player: PlayerId, free: boolean) => {
  if (budaConsultationActive) return; // ya hay una consulta en curso
  if (!free && (state.consultationsRemaining?.[player] ?? 0) <= 0) return;
  const oracle = getOracleKeys(
    state.lastMoveByPlayer?.[player] ?? null,
    state.lastKarmaByPlayer?.[player] ?? null
  );
  // 20 dic 2026 — El Rayo de Bruno: con 5 en la cueva, el Espejo apunta al trueno.
  const mirror = lightningAvailable(state, player)
    ? ("mirror.rayo" as const)
    : getMirrorKey(state.behavior?.stablePattern?.[player]);
  // Una lección abierta vuelve a la cola: no compite con Buddha.
  if (beginnerMode) requeueShowingLesson();
  setBudaConsultingPlayer(player);
  if (!oracle && !mirror) {
    // Nada que mostrar: ni Big Head School ni gasto.
    setBudaSpeech({ steps: [{ text: t("consult.nothing") }], index: 0 });
    return;
  }
  if (free) onUseFreeBudaLook(player);
  else onUseBudaConsultation(player);
  const steps = budaReadingSteps(player);
  // 16 nov 2026 — partida a distancia (pedido de Federico): quien consulta
  // va DIRECTO al menú informativo; la foto de la Big Head School con su
  // peón la ve el RIVAL en su pantalla (budaConsultationInProgress viaja
  // sincronizado; ver rivalBudaSplash). El aviso se limpia a los 3,5 s
  // para que la otra pantalla alcance a recibirlo.
  if (onlineRole) {
    setBudaSpeech({ steps, index: 0 });
    window.setTimeout(() => onClearBudaSplash(), 3500);
    return;
  }
  setBudaConsultationOpenBy(player === "P1" ? "white" : "black");
  pendingBudaStepsRef.current = steps;
  const seen = seenLessonsRef.current;
  if (!seen.has("bigHeadIntro")) {
    seen.set("bigHeadIntro", 1);
    saveSeenLessons(seen);
    setBigHeadIntro(true);
    return;
  }
  setTimeout(() => finishBigHeadSplash(steps), 1800);
};

const handleConsultBuda = (player: PlayerId) => startBudaConsultation(player, false);

const advanceBudaSpeech = () => {
  setBudaSpeech((cur) => {
    if (!cur) return cur;
    if (cur.index + 1 < cur.steps.length) return { ...cur, index: cur.index + 1 };
    setBudaConsultingPlayer(null);
    return null;
  });
};

// Fase 2D — Buda Azul (7 septiembre 2026), pedido de Federico: la foto
// del splash para el RIVAL (Fase 2C) queda RETIRADA acá — Federico
// decidió reemplazarla directamente por el cartel de "mirada gratis"
// (ver más abajo, budaFreeLookOffer), no mostrarla además. Board vuelve
// a recibir el color de splash puramente LOCAL, igual que en Fase 1/2B
// (solo lo ve quien clickeó, nunca el rival). El campo sincronizado
// budaConsultationInProgress (Fase 2C) sigue existiendo en GameState y
// se sigue seteando/limpiando igual que antes — simplemente ya no
// maneja ninguna UI. Se deja intacto en vez de retirarlo: no estorba, y
// puede servir para algo más adelante.

// Fase 2D — pedido de Federico: cuando el rival acepta la "mirada
// gratis", corre EXACTAMENTE la misma secuencia local (splash 1.8s →
// panel, un solo timer) que una consulta paga — mismo código, misma
// experiencia — salvo que dispatchea USE_FREE_BUDA_LOOK (que no
// descuenta consultationsRemaining) en vez de USE_BUDA_CONSULTATION.
const handleUseFreeBudaLook = () => {
  const offer = state.budaFreeLookOffer;
  if (!offer) return;
  if (Date.now() > offer.expiresAt) return; // ya venció — el reducer también lo valida
  startBudaConsultation(offer.offeredTo, true);
};

// Fase 2D — la oferta vive en GameState con una expiración absoluta
// (Date.now() + 15000 al crearse), no un timer local — así que, para
// que el cartel desaparezca solo cuando vence (incluso si nadie hizo
// click), se arma un único setTimeout por oferta que fuerza un
// re-render al llegar esa hora. No cierra nada por sí mismo: solo hace
// que el chequeo de expiración de más abajo se vuelva a evaluar.
const [, forceBudaOfferTick] = React.useState(0);
React.useEffect(() => {
  const offer = state.budaFreeLookOffer;
  if (!offer) return;
  const msLeft = offer.expiresAt - Date.now();
  if (msLeft <= 0) {
    forceBudaOfferTick((n) => n + 1);
    return;
  }
  const id = setTimeout(() => forceBudaOfferTick((n) => n + 1), msLeft + 50);
  return () => clearTimeout(id);
}, [state.budaFreeLookOffer]);

// Se muestra únicamente cuando: hay una oferta viva, no venció todavía,
// y esta pantalla no está ocupada por MI PROPIA consulta (en hotseat,
// evita superponerse con el panel de quien acaba de consultar; en
// multijugador real, budaConsultationActive de mi lado nunca es true
// por la consulta ajena, así que aparece enseguida).
// 6 oct 2026 — en JUEGA CON BUDDHA (dos personas, una pantalla) no hay
// mirada gratis: el otro acaba de ver la consulta. Online se conserva.
// 16 nov 2026 — partida a distancia: cuando el RIVAL consulta al Buda
// Azul, esta pantalla ve 3 s la foto de la Big Head School con el peón
// de su color, y después (si aplica) el cartel de mirada gratis.
const [rivalBudaSplash, setRivalBudaSplash] = React.useState<"white" | "black" | null>(null);
const prevBudaInProgress = React.useRef(state.budaConsultationInProgress);
const rivalBudaSplashTimer = React.useRef<number | null>(null);
React.useEffect(() => {
  const cur = state.budaConsultationInProgress;
  const prev = prevBudaInProgress.current;
  prevBudaInProgress.current = cur;
  if (!onlineRole || !cur || cur === prev || cur === onlineRole) return;
  setRivalBudaSplash(cur === "P1" ? "white" : "black");
  if (rivalBudaSplashTimer.current) window.clearTimeout(rivalBudaSplashTimer.current);
  rivalBudaSplashTimer.current = window.setTimeout(() => setRivalBudaSplash(null), 3000);
}, [state.budaConsultationInProgress, onlineRole]);

// "Ahora no": cierra la oferta en esta pantalla (sin tocar el estado
// sincronizado; caduca sola a los 15 s igual que antes).
const [dismissedFreeLookAt, setDismissedFreeLookAt] = React.useState<number | null>(null);
const budaFreeLookOfferVisible =
  !beginnerMode &&
  state.budaFreeLookOffer?.expiresAt !== dismissedFreeLookAt &&
  !!state.budaFreeLookOffer &&
  Date.now() <= state.budaFreeLookOffer.expiresAt &&
  !budaConsultationActive;

const handleMove = (opt: MoveOption, all: MoveOption[], holdMs = 0) => {
  const dharmaOpportunity = getDharma777Opportunity(state, state.turn, opt);
  if (dharmaOpportunity) {
    const eligibleTargets = getDharma777EligibleTargets(state, state.turn);
    // Regla cerrada: si no tengo NINGÚN Avatar propio pendiente en
    // Humans, Dharma 777 no se ofrece — sigue el flujo normal de
    // captura, sin interrumpir nada.
    if (eligibleTargets.length > 0) {
      setHoveredOption(null);
      setPendingDharmaChoice({ option: opt, allOptions: all, eligibleTargets });
      return; // CONSCIOUS_MOVE NO se despacha todavía
    }
  }
  setHoveredOption(null);
  onConsciousMove(opt, all, holdMs);
};

// Si el jugador elige CAPTURE (o cierra la elección): la jugada
// original sigue su curso normal, tal cual estaba antes de interceptarla.
const confirmDharmaCapture = () => {
  if (!pendingDharmaChoice) return;
  const { option, allOptions } = pendingDharmaChoice;
  setPendingDharmaChoice(null);
  onConsciousMove(option, allOptions);
};

// Si el jugador elige DHARMA con un único objetivo elegible: se
// preselecciona solo, sin pedir un clic extra (regla cerrada). Con más
// de uno, este mismo handler se usa después de que el jugador elija
// cuál en el selector.
const confirmDharmaSpare = (targetAvatar: RealmPieceKind) => {
  if (!pendingDharmaChoice) return;
  const { option, allOptions } = pendingDharmaChoice;
  setPendingDharmaChoice(null);
  const audio = round777Audio.current;
  if (audio) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
  onDeclareDharma777(state.turn, option, allOptions, targetAvatar);
};
React.useEffect(() => {
  if (state.phase !== "rolled") setHoveredOption(null);
}, [state.phase]);

// PLAY WITH BUDDHA — lecciones (30 sept 2026). Buddha dice UNA frase la
// primera vez que una situación aparece de verdad (ver
// game/tutorial/lessons.ts). Usa el mismo globo que "THE FIRST EYE
// OPENS" (fireDharmaEvent), pero nunca lo pisa: solo habla cuando el
// globo está libre, no hay video de Avatar, ni consulta al Buda, ni el
// modal de Dharma 777 abierto. Entre una frase y la siguiente deja una
// pausa corta para que no se encadenen.
// PLAY WITH BUDDHA — ayuda a demanda (2 oct 2026). Estado puramente
// local de UI, nunca en GameState: no se sincroniza, no gasta consultas
// y no es una jugada. Las respuestas salen de game/tutorial/help.ts.
const [buddhaHelpOpen, setBuddhaHelpOpen] = React.useState(false);
const [exitAsk, setExitAsk] = React.useState(false);
const [newPathAsk, setNewPathAsk] = React.useState(false);
const [buddhaHelpTopic, setBuddhaHelpTopic] = React.useState<HelpTopic>("now");

const seenLessonsRef = React.useRef<SeenLessons>(loadSeenLessons());
// Último acontecimiento por el que salió cada lección repetible (solo en
// memoria: evita repetir la misma frase por la misma captura).
const lessonKeysRef = React.useRef<Map<LessonId, string>>(new Map());
// 3 oct 2026, playtest de Federico: "que los carteles de lecciones
// duren un poquito más". 5 s → 8 s.
const LESSON_MS = 8000;
const [lessonSlotReady, setLessonSlotReady] = React.useState(false);
// Lección que está ahora en el globo (mensaje + si es urgente), para
// saber si una urgente puede interrumpirla.
const lessonShowingRef = React.useRef<{ id: LessonId; message: string; urgent: boolean } | null>(null);
// 20 nov 2026 — última explicación de Buddha, para el botón fijo
// "Repetir explicación" (el 🔊 ⟳ del cartel desaparecía con el cartel).
const [lastLesson, setLastLesson] = React.useState<{ id: LessonId; message: string } | null>(null);
// 7 dic 2026 — playtest: «dijo una instrucción, no la entendí y el botón
// se fue». Historial de las explicaciones de esta partida: con ◀ ▶ se
// vuelve a escuchar/leer cualquiera de las anteriores.
const [lessonHistory, setLessonHistory] = React.useState<{ id: LessonId; message: string }[]>([]);
const [lessonHistIdx, setLessonHistIdx] = React.useState(-1);
// Señal para App: el video de Bruno espera a que termine la explicación.
React.useEffect(() => {
  resetLessonGate();
}, []);
React.useEffect(() => {
  if (!transientDharma && lastLesson?.id === "brunoEra") markBrunoEraDone();
}, [transientDharma, lastLesson]);

// 4 oct 2026 — resalta el panel de destinos mientras Buddha lo explica.
const optionsLessonOn =
  !!transientDharma &&
  lessonShowingRef.current?.id === "optionsPanel" &&
  lessonShowingRef.current?.message === transientDharma.message;
React.useEffect(() => {
  document.body.classList.toggle("bwb-hl-options", optionsLessonOn);
  return () => document.body.classList.remove("bwb-hl-options");
}, [optionsLessonOn]);

// 4 oct 2026 — Federico: "el cartel previo al video de Oriol se vio
// menos de un segundo". Si arranca el video de un Avatar con una lección
// en pantalla, la lección se retira y se devuelve a la cola: vuelve a
// salir entera cuando termina el video.
// 6 oct 2026 — devuelve a la cola la lección que está en pantalla (sale
// entera más tarde). La usan el video de un Avatar y el Buddha DJ: una
// celebración nunca se come una enseñanza.
const requeueShowingLesson = () => {
  const showing = lessonShowingRef.current;
  if (!showing || !transientDharma || transientDharma.message !== showing.message) return;
  const seen = seenLessonsRef.current;
  const n = seen.get(showing.id) ?? 0;
  if (n <= 1) seen.delete(showing.id);
  else seen.set(showing.id, n - 1);
  saveSeenLessons(seen);
  lessonKeysRef.current.delete(showing.id);
  lessonShowingRef.current = null;
  if (dharmaHideTimerRef.current) window.clearTimeout(dharmaHideTimerRef.current);
  if (dharmaFadeTimerRef.current) window.clearTimeout(dharmaFadeTimerRef.current);
  setTransientDharma(null);
};

React.useEffect(() => {
  if (!avatarVideoPlaying) return;
  const showing = lessonShowingRef.current;
  if (!showing || !transientDharma || transientDharma.message !== showing.message) return;
  const seen = seenLessonsRef.current;
  const n = seen.get(showing.id) ?? 0;
  if (n <= 1) seen.delete(showing.id);
  else seen.set(showing.id, n - 1);
  saveSeenLessons(seen);
  lessonKeysRef.current.delete(showing.id);
  lessonShowingRef.current = null;
  if (dharmaHideTimerRef.current) window.clearTimeout(dharmaHideTimerRef.current);
  if (dharmaFadeTimerRef.current) window.clearTimeout(dharmaFadeTimerRef.current);
  setTransientDharma(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [avatarVideoPlaying]);

React.useEffect(() => {
  if (transientDharma) {
    setLessonSlotReady(false);
    return;
  }
  const t = window.setTimeout(() => setLessonSlotReady(true), 1200);
  return () => window.clearTimeout(t);
}, [transientDharma]);

React.useEffect(() => {
  if (!beginnerMode || !genesisComplete || state.winner) return;
  if (splashOpen) return;
  // Ayudas apagadas (o modo de pruebas silencioso): Buddha no da lecciones.
  if (helpsOff || testerQuiet) return;
  // Las lecciones son para ti: en el turno de Buddha no habla el maestro.
  if (botPlayer && state.turn === botPlayer) return;
  if (avatarVideoPlaying || budaConsultationActive || pendingDharmaChoice) return;
  if (djCeremony) return;
  // Un video de Avatar espera a que Buddha calle: no empezar otra lección.
  if (isVideoPending()) return;

  // 3 oct 2026 — playtest de Federico: la línea roja apuntaba a un rival
  // y la lección de captura no salió, porque el globo seguía ocupado con
  // otra lección (8 s) y cuando quedó libre la jugada ya había pasado.
  // Una lección urgente ahora interrumpe a una lección NO urgente; nunca
  // a los demás mensajes del juego.
  const showing = lessonShowingRef.current;
  // 20 nov 2026 — Federico: "sigue cortando al narrador en medio de una
  // explicación". Jerarquía: mientras Buddha está leyendo un cartel en voz
  // alta, ninguna lección lo reemplaza (ni las urgentes). La siguiente
  // espera en la cola y sale cuando la voz termina y el cartel se retira.
  const canInterrupt =
    !!transientDharma &&
    !transientDharma.fading &&
    !!showing &&
    !showing.urgent &&
    transientDharma.message === showing.message &&
    !isNarrating();
  if (!canInterrupt && (!lessonSlotReady || transientDharma)) return;

  const lesson = pickLesson(
    state,
    state.turn,
    seenLessonsRef.current,
    lessonKeysRef.current,
    canInterrupt
  );
  if (!lesson) return;

  const seen = seenLessonsRef.current;
  seen.set(lesson.id, (seen.get(lesson.id) ?? 0) + 1);
  saveSeenLessons(seen);
  if (lesson.eventKey) lessonKeysRef.current.set(lesson.id, lesson.eventKey(state));
  const message = t(
    lessonKey(lesson.id),
    lesson.vars?.(state, state.turn, (k) => t(k))
  );
  lessonShowingRef.current = { id: lesson.id, message, urgent: !!lesson.urgent || !!lesson.steady };
  setLastLesson({ id: lesson.id, message });
  setLessonHistory((h) => {
    const next = h[h.length - 1]?.message === message ? h : [...h, { id: lesson.id, message }];
    setLessonHistIdx(next.length - 1);
    return next;
  });
  fireDharmaEvent(message, false, false, LESSON_MS);
}, [
  beginnerMode,
  genesisComplete,
  splashOpen,
  helpsOff,
  botPlayer,
  lessonSlotReady,
  transientDharma,
  avatarVideoPlaying,
  budaConsultationActive,
  pendingDharmaChoice,
  djCeremony,
  state,
  fireDharmaEvent,
]);
// v58 (18 agosto 2026) — pedido de Federico: el video de Jesús (watcher)
// debe salir cuando un jugador usa la Culebra (Snake) 2 veces SEGUIDAS,
// pero solo después de que Oriol haya entrado (mismo gate `oriolEntered`
// que ya usa "THE FIRST EYE OPENS" más arriba). Antes de este cambio el
// watcher solo tenía dos disparadores: captura (siempre) y 35% random en
// cualquier movimiento — ninguno de los dos tenía relación con la
// Culebra ni con Oriol.
//
// snakeStreakRef cuenta rachas POR JUGADOR (no rachas globales de
// movimientos): solo se incrementa cuando el propio Veneno usado en el
// movimiento (state.lastMove.venomUsed, ya sea Fase 1 directo o Fase 2
// vía Avatar+Veneno) es "snake", y se resetea a 0 en cualquier otro
// movimiento de ese jugador. Como el jugador rival no toca el contador
// del otro, esto ya captura "2 veces seguidas" del MISMO jugador aunque
// el turno del rival quede intercalado en el medio.
const snakeStreakRef = React.useRef<{ P1: number; P2: number }>({
  P1: 0,
  P2: 0,
});

React.useEffect(() => {
  if (!state.lastMove) return;

  const player = state.lastMove.player as PlayerId;
  const usedSnake = state.lastMove.venomUsed === "snake";

  if (usedSnake) {
    snakeStreakRef.current[player] += 1;
  } else {
    snakeStreakRef.current[player] = 0;
  }

  if (oriolEntered && snakeStreakRef.current[player] >= 2) {
    snakeStreakRef.current[player] = 0;
    triggerWatcher(t("watcher.anger"));
    return;
  }

  // 21 nov 2026 — Federico: "a Jesús solo con dobles usos de la
  // serpiente, nada más". Ya no sale en las capturas (en una clase era
  // invasivo, "muy mandón"); solo la Serpiente 2 veces seguidas, arriba.
}, [state.lastMove, oriolEntered]);

// 6 dic 2026 — pedido de Federico: dos imágenes fijas de Buda DJ para
// que el "vigilante" no sea siempre Jesús FBI, atadas a lo que más pasa
// en una partida (capturar un Avatar):
//   · "TE ESTOY VIENDO" (te señala)  → cuando TÚ capturas un Avatar rival
//   · "¡OH NO!" (se tapa la cara)     → cuando te capturan un Avatar a ti
// Con Buddha "tú" son las blancas; a distancia, tu color; en la misma
// pantalla (sin "tú") se alternan. Para que no se vuelva repetitivo:
// máximo 2 veces cada una por partida, nunca en la primera ocasión de
// su tipo (así no se gastan al principio) y al menos 10 lances entre
// una aparición y la siguiente. Imagen pequeña ~1,8 s, no para el juego.
// 7 dic 2026 — playtest: «llegó Whitman, moví otra ficha y no me
// recordó que lo moviera». El Avatar recién nacido brilla (mismo resalte
// que usa el tablero) en el turno de su dueño hasta que se mueve por
// primera vez o es capturado. Solo visual: no obliga a nada.
const [newborn, setNewborn] = React.useState<Partial<Record<PlayerId, { kind: RealmPieceKind; pos: number }>>>({});
const prevUnlockedRef = React.useRef<Record<string, boolean> | null>(null);
React.useEffect(() => {
  const now: Record<string, boolean> = {};
  const born: Partial<Record<PlayerId, { kind: RealmPieceKind; pos: number }>> = {};
  for (const pl of ["P1", "P2"] as PlayerId[]) {
    for (const k of REALM_PIECE_ORDER) {
      const a = state.realmPieces[pl]?.[k];
      now[`${pl}|${k}`] = !!a?.unlocked;
      if (prevUnlockedRef.current && a?.unlocked && !prevUnlockedRef.current[`${pl}|${k}`] && k !== "hungry_ghost") {
        born[pl] = { kind: k, pos: a.pos };
      }
    }
  }
  prevUnlockedRef.current = now;
  // eslint-disable-next-line react-hooks/set-state-in-effect
  setNewborn((cur) => {
    const next = { ...cur, ...born };
    let changed = Object.keys(born).length > 0;
    for (const pl of ["P1", "P2"] as PlayerId[]) {
      const nb = next[pl];
      if (!nb) continue;
      const a = state.realmPieces[pl]?.[nb.kind];
      if (!a || a.inLimbo || a.pos !== nb.pos) { delete next[pl]; changed = true; }
    }
    return changed ? next : cur;
  });
}, [state.realmPieces]);
const turnPlayer = state.turn as PlayerId;
const newbornHighlight =
  !state.winner && !(botPlayer && turnPlayer === botPlayer) && newborn[turnPlayer]
    ? [{ player: turnPlayer, kind: newborn[turnPlayer]!.kind }]
    : [];
const [buddhaStill, setBuddhaStill] = React.useState<"ohno" | "watching" | null>(null);
// 27 dic 2026 — Federico: «salió el Buda oh no y no tenía ni idea de por qué».
// Una línea bajo la imagen dice qué pasó.
const [stillCaption, setStillCaption] = React.useState("");
const stillStatsRef = React.useRef({
  seen: { ohno: 0, watching: 0 },
  shown: { ohno: 0, watching: 0 },
  lastRoll: -999,
  flip: 0,
});
const lastStillMoveAtRef = React.useRef<number | null>(state.lastMove?.at ?? null);
// 28 dic 2026 — Federico (Oriol): en las cintas con loto, cuando te comen un
// Avatar que aún no tenía loto, un aviso dice lo que acaba de perder.
const [lotusLossMsg, setLotusLossMsg] = React.useState<string | null>(null);
const lastLotusMoveAtRef = React.useRef<number | null>(state.lastMove?.at ?? null);
React.useEffect(() => {
  const mv = state.lastMove;
  if (!mv || mv.at === lastLotusMoveAtRef.current) return;
  lastLotusMoveAtRef.current = mv.at;
  if (!mv.didCapture || !mv.capturedPieceKind || !state.belts) return;
  const victim: PlayerId = mv.player === "P1" ? "P2" : "P1";
  const viewer: PlayerId | null = onlineRole ?? (botPlayer ? (botPlayer === "P1" ? "P2" : "P1") : null);
  if (viewer && victim !== viewer) return;
  if (state.belts[victim]?.victory !== "lotus") return;
  const k = mv.capturedPieceKind as RealmPieceKind;
  if (!REALM_PIECE_ORDER.includes(k) || state.consolidatedAvatars[victim]?.[k]) return;
  setLotusLossMsg(t("lotusLost.toast", { name: REALM_AVATAR_NAME[k] ?? "" }));
  const id = window.setTimeout(() => setLotusLossMsg(null), 6000);
  return () => window.clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.lastMove?.at]);
React.useEffect(() => {
  const mv = state.lastMove;
  if (!mv || mv.at === lastStillMoveAtRef.current) return;
  lastStillMoveAtRef.current = mv.at;
  if (!mv.didCapture || !mv.capturedPieceKind) return;
  if (["pig", "snake", "rooster"].includes(mv.capturedPieceKind)) return; // solo Avatares
  const viewer: PlayerId | null = onlineRole ?? (botPlayer ? (botPlayer === "P1" ? "P2" : "P1") : null);
  const st = stillStatsRef.current;
  let kind: "ohno" | "watching";
  if (viewer) kind = mv.player === viewer ? "watching" : "ohno";
  else kind = st.flip++ % 2 === 0 ? "watching" : "ohno";
  st.seen[kind] += 1;
  if (st.seen[kind] < 2) return;                    // nunca la primera vez
  if (st.shown[kind] >= 2) return;                  // máximo 2 por partida
  if (state.globalRollCount - st.lastRoll < 10) return; // espaciadas
  st.shown[kind] += 1;
  st.lastRoll = state.globalRollCount;
  const capName = REALM_AVATAR_NAME[mv.capturedPieceKind as RealmPieceKind] ?? "";
  setStillCaption(
    viewer
      ? t(kind === "ohno" ? "still.ohno" : "still.watching", { name: capName })
      : t("still.capture", { name: capName })
  );
  setBuddhaStill(kind);
  // Sin limpieza en el return a propósito: si llega otra jugada antes de
  // 1,8 s, la imagen debe cerrarse igual (si no, quedaría pegada).
  // 23 dic 2026 — las imágenes fijas de Buda DJ duraban 1,8 s: casi no se veían.
  window.setTimeout(() => setBuddhaStill(null), 3000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.lastMove]);

React.useEffect(() => {
  if (!currentNidana) return;

  prevNidanaRef.current = currentNidana;
  setVisibleNidana(currentNidana);
  setShowNidanaSpinner(true);

  if (nidanaTimerRef.current) {
    window.clearTimeout(nidanaTimerRef.current);
  }

  nidanaTimerRef.current = window.setTimeout(() => {
    setShowNidanaSpinner(false);

setShowNidanaTitle(true);

window.setTimeout(() => {
  setShowNidanaTitle(true);

  window.setTimeout(() => {
    setShowNidanaTitle(false);
  }, 8000);
}, 1800);

    nidanaTimerRef.current = window.setTimeout(() => {
      setVisibleNidana(null);
    }, 3000);
  }, 1200);

  return () => {
    if (nidanaTimerRef.current) {
      window.clearTimeout(nidanaTimerRef.current);
    }
  };
}, [currentNidana]);

const realmCoinMap = {
  hungry_ghost: {
    front: "/assets/coin_hungry_ghost_front.webp",
    back: "/assets/coin_hungry_ghost_back.webp",
  },

  hell: {
    front: "/assets/coin_hell_front.webp",
    back: "/assets/coin_hell_back.webp",
  },

  animals: {
    front: "/assets/coin_animal_front.webp",
    back: "/assets/coin_animal_back.webp",
  },

  humans: {
    front: "/assets/coin_human_front.webp",
    back: "/assets/coin_human_back.webp",
  },

  asura: {
    front: "/assets/coin_asura_front.webp",
    back: "/assets/coin_asura_back.webp",
  },

  deva: {
    front: "/assets/coin_deva_front.webp",
    back: "/assets/coin_deva_back.webp",
  },
} as const;

const currentRealmKey =
  realmMedalKey as keyof typeof realmCoinMap | null;

console.log("REALM ASCENSION:", currentRealmKey);

const coinRealmKey =
  currentRealmKey === "asura"
    ? "deva"
    : currentRealmKey === "deva"
    ? "asura"
    : currentRealmKey;

const currentRealmCoin =
  (coinRealmKey && realmCoinMap[coinRealmKey]) ||
  realmCoinMap.humans ||
  {
    front: "/assets/coin_human_front.webp",
    back: "/assets/coin_human_back.webp",
  };

console.log("ORACLE TEXT:", oracleText);

console.log("MIRROR DATA:", mirrorData);

console.log(
  "BUDDHA MESSAGE:",
  `${oracleText}\n\n${mirrorData.title}\n${mirrorData.body}`
);

// Antes esto era un string fijo ("THE FIRST EYE OPENS.") que se mostraba
// apenas terminaba Genesis, sin haber pasado nada en la partida real —
// daba la sensación de "saltar" a una partida ya avanzada. Luego (v35,
// 12 agosto) pasó a ser una condición persistente reusando el mismo
// cartel para "a un Avatar del final" (5 de 6 en Humans) — pero
// Federico señaló que quedaba pegado en pantalla el resto de la
// partida sin motivo ("¿y qué? ¿es tuerto?").
//
// v36 (13 agosto 2026) — ambos casos son ahora EVENTOS de flanco (ver
// fireDharmaEvent y los dos useEffect más arriba, junto a
// oriolEntered). Acá solo se calculan las fuentes de verdad
// (p1NearWin/p2NearWin, sin cambios) y se dispara el evento de
// "ONLY ONE MORE" cuando cualquiera de los dos CRUZA a exactamente 5 —
// se re-arma solo si el jugador baja de 5 y vuelve a subir (flanco
// real). isDharmaBig ya no se deriva de nearWinMessage: viaja adentro
// de transientDharma, fijado en el momento del disparo (ver
// fireDharmaEvent), para que el cartel de "THE FIRST EYE OPENS." (no
// grande) y el de "ONLY ONE MORE." (3x, ver DharmaBubble.css) no se
// mezclen aunque ambas condiciones cambien en el mismo render.
const p1NearWin = countNirvanaFormationProgress(state, "P1");
const p2NearWin = countNirvanaFormationProgress(state, "P2");

React.useEffect(() => {
  // v56 (17 agosto 2026) — gate whitmanEntered && agregado (ver más
  // arriba): sin esto, un jugador podía juntar 5 de sus OTRAS 5 fichas
  // en Humans (bruno..rufus) antes de que Whitman siquiera entrara al
  // juego, y "ONLY ONE MORE" salía igual — mal, porque la ficha que
  // falta ahí NO es necesariamente la de Whitman. Se evalúa como
  // condición combinada (no solo en el valor de count) para que el
  // flanco dispare correctamente sin importar el orden en que se
  // cumplen las dos cosas: si Whitman entra DESPUÉS de que el jugador
  // ya tenía 5 en Humans, el cruce de whitmanEntered (false→true) es lo
  // que arma el disparo en ese momento, aunque el count no haya
  // cambiado en ese render.
  // 23 dic 2026 — cintas: el 5/6 son los Avatares en su destino (Federico:
  // «cuando metí 5 en morado no hizo la prefiesta… falta uno más y todo el circo»).
  const p1At5 = state.belts ? presenceProgress(state, "P1") === 5 : whitmanEntered && p1NearWin === 5;
  const p2At5 = state.belts ? presenceProgress(state, "P2") === 5 : whitmanEntered && p2NearWin === 5;

  const reached: PlayerId | null =
    p1At5 && !prevNearWinRef.current.P1
      ? "P1"
      : p2At5 && !prevNearWinRef.current.P2
        ? "P2"
        : null;
  // 20 dic 2026 — cintas: ni ceremonia del Buda DJ ni «ONLY ONE MORE». La
  // ceremonia pausaba el juego esperando que se tocara «el Avatar que falta»
  // calculado con lotos en Humanos, imposible en la cinta negra: la partida
  // se quedaba congelada (Federico, 20 dic). El 5/6 lo anuncia el Rayo.
  // Cintas: el circo sin la ceremonia que pausa (la que congelaba): scratch
  // del DJ, Buda DJ, mural destapado y «SOLO FALTA UNO» en grande. Si eres tú
  // y tienes el Rayo, ya lo anuncia su cartel.
  if (reached && state.belts && !(reached !== botPlayer && lightningAvailable(state, reached))) {
    const djFirst = !djShownForRef.current.has(reached);
    djShownForRef.current.add(reached);
    setNirvanaMuralRevealed(true);
    if (djFirst) playDjScratch();
    const name = state.belts[reached]?.belt ?? "";
    fireDharmaEvent(
      t("nearWin.oneMore", { color: name.charAt(0).toUpperCase() + name.slice(1) }).toUpperCase(),
      true,
      djFirst
    );
  }
  if (reached && !state.belts) {
    const djFirst = !djShownForRef.current.has(reached);
    djShownForRef.current.add(reached);
    // v66 (27 agosto 2026) — mismo flanco de "ONLY ONE MORE": el mural
    // de fondo pasa directo a "7 nirvana dj.webp" (tablero ya
    // totalmente destapado, ver nirvanaMuralRevealed más arriba).
    setNirvanaMuralRevealed(true);
    // 6 oct 2026 — una lección abierta no se pierde: vuelve a la cola.
    if (beginnerMode) requeueShowingLesson();

    const seen = seenLessonsRef.current;
    const firstEver = beginnerMode && !seen.has("djFull");
    const firstForOther = beginnerMode && seen.has("djFull") && !seen.has("djRival");
    if (firstEver || firstForOther) {
      // JUEGA CON BUDDHA — ceremonia lenta (pausa el juego): 1 s de DJ
      // solo, luego carteles que se cierran tocando, con el Avatar que
      // falta pulsando en el tablero.
      seen.set(firstEver ? "djFull" : "djRival", 1);
      saveSeenLessons(seen);
      const missing =
        REALM_PIECE_ORDER.find((kind) => {
          const p = state.realmPieces[reached]?.[kind];
          return !(
            p?.unlocked &&
            !p.inLimbo &&
            canonicalRealmFromPos(p.pos) === "humans" &&
            state.consolidatedAvatars[reached]?.[kind]
          );
        }) ?? "deva";
      if (djFirst) {
        playDjScratch();
        flashDjBuddha();
      }
      setDjCeremony({ player: reached, kind: missing, mode: firstEver ? "full" : "rival", step: 0 });
      window.setTimeout(
        () => setDjCeremony((c) => (c && c.step === 0 ? { ...c, step: 1 } : c)),
        1000
      );
    } else if (beginnerMode) {
      fireDharmaEvent("ONLY ONE MORE.", true, djFirst);
    } else {
      fireDharmaEvent(
        t("nearWin.oneMore", { color: t(reached === "P1" ? "color.P1" : "color.P2").toUpperCase() }),
        true,
        djFirst
      );
    }
  }

  prevNearWinRef.current = { P1: p1At5, P2: p2At5 };
}, [p1NearWin, p2NearWin, whitmanEntered, fireDharmaEvent, state, botPlayer]);

// v55 (17 agosto 2026) — pedido de Federico: cuando un jugador COMPLETA
// la formación física (6/6 fichas en Humans — mismo p1NearWin/p2NearWin
// de arriba, reusado, ya cuenta 0-6), suena la fanfarria. Mismo patrón
// de flanco que el resto de este archivo (prevFullFormationRef, edge
// false→true, se re-arma si baja de 6 y vuelve a subir — no debería
// pasar en la práctica, pero mantiene el mismo criterio que
// prevNearWinRef por consistencia). Cuando la fanfarria termina de
// sonar sola, el listener 'ended' (ver useEffect de setup de audios,
// más arriba) dispara la campana + nirvanaMuralRevealed.
const prevFullFormationRef = React.useRef<{ P1: boolean; P2: boolean }>({
  P1: false,
  P2: false,
});

React.useEffect(() => {
  const p1Full = p1NearWin === 6;
  const p2Full = p2NearWin === 6;

  if (
    (p1Full && !prevFullFormationRef.current.P1) ||
    (p2Full && !prevFullFormationRef.current.P2)
  ) {
    const audio = fanfarriaAudio.current;
    if (audio) {
      fanfarriaRequestedRef.current = true;
      audio.currentTime = 0;
      audio.play().catch(() => {
        console.warn("[whitman] fanfarria falló al reproducir, reintentando...");
        window.setTimeout(() => {
          audio.currentTime = 0;
          audio.play().catch(() => {
            console.warn("[whitman] fanfarria falló también en el reintento.");
          });
        }, 120);
      });
    }
  }

  prevFullFormationRef.current = { P1: p1Full, P2: p2Full };
}, [p1NearWin, p2NearWin]);

// 3 oct 2026 — Federico jugando en iPhone: los carteles de lecciones
// "casi no se pueden leer". El globo vive dentro del tablero escalado
// (en un iPhone horizontal, 20 px quedan en ~12 px). Las lecciones de
// PLAY WITH BUDDHA ya no van en ese globo: salen en una tarjeta fija,
// fuera del escalado, con letra grande medida sobre la pantalla real.
const lessonOnScreen =
  !!transientDharma &&
  lessonShowingRef.current?.message === transientDharma.message;
const fandangoLessonOnScreen = lessonOnScreen && lessonShowingRef.current?.id === "fandango";

// ===================================================================
// 11 dic 2026 — SISTEMA TEMPORAL CENTRAL (src/game/time). Un solo
// registrador para el tablero, la Big Head School, el Espejo, el Fandango
// y las decisiones del 666 y el 777. Aquí solo se le dice qué está abierto
// y qué tiempo impone el juego; él reparte el tiempo y alimenta el
// Vestigium. Mide solo a los humanos de este dispositivo. Sin
// penalizaciones: con presupuestos (Samsara Matrix o ?reloj) como mucho
// avisa con el indicador TimeBudgetPill.
// ===================================================================
const timePlayers = React.useMemo<PlayerId[]>(
  () => (onlineRole ? [onlineRole] : (["P1", "P2"] as PlayerId[]).filter((p) => p !== botPlayer)),
  [onlineRole, botPlayer]
);
// Un cartel de Buddha es tiempo impuesto solo mientras se lee (LESSON_MS,
// lo que dura un cartel normal). Si se queda en pantalla más tiempo y el
// jugador sigue jugando, ese tiempo vuelve a ser suyo.
const lessonMsgKey = lessonOnScreen ? transientDharma?.message ?? "" : "";
const [lessonReadFor, setLessonReadFor] = React.useState<string | null>(null);
React.useEffect(() => {
  if (!lessonMsgKey) return;
  const id = window.setTimeout(() => setLessonReadFor(lessonMsgKey), LESSON_MS);
  return () => window.clearTimeout(id);
}, [lessonMsgKey]);
const lessonReading = !!lessonMsgKey && lessonReadFor !== lessonMsgKey;
const mirrorStepOpen =
  !!budaConsultingPlayer &&
  !!budaSpeech &&
  budaSpeech.steps[budaSpeech.index]?.title === t("consult.mirrorTitle");
const time = useTimeKeeper({
  state,
  players: timePlayers,
  online: !!onlineRole,
  running: genesisComplete && !state.winner,
  imposed: {
    intro: !genesisComplete || splashOpen,
    video: !!avatarVideoPlaying || showWatcher || !!skySignShowing,
    ceremony: !!djCeremony,
    lesson: lessonReading || bigHeadIntro || beltCardShowing,
    animation: diceRolling || budaConsultationOpenBy !== null,
  },
  contexts: {
    bigHeadSchool: budaConsultingPlayer && !mirrorStepOpen ? budaConsultingPlayer : null,
    mirror: mirrorStepOpen ? budaConsultingPlayer : null,
    fandango: fandangoOpen ? onlineRole ?? state.turn : null,
    // Responder a un Square Karma 666 se hace en el propio turno.
    decision666: state.pendingSnakeBet && state.pendingSnakeBet.byPlayer !== state.turn ? state.turn : null,
    decision777: pendingDharmaChoice ? state.turn : null,
  },
  restored: resumed ? side!.restored!.time : null,
});

// 23 dic 2026 — «el espejo que se va aclarando» (src/game/insight.ts): se
// mide durante la partida, solo para quien mira (el humano), solo en cintas.
const insightSide: PlayerId | null = onlineRole ?? (botPlayer ? (botPlayer === "P1" ? "P2" : "P1") : null);
// 30 dic 2026 — al recuperar: `ins` es lo anotado hasta el paso ANTERIOR al
// estado guardado; el efecto de abajo anota el último al montar, una sola vez.
const ins0 = resumed ? side!.restored!.insight : null;
const insightRef = React.useRef<{ gid: string; data: GameInsight } | null>(
  ins0 ? { gid: state.gameId, data: structuredClone(ins0.data) } : null
);
const insightSeenTurnRef = React.useRef<number>(ins0?.seenTurn ?? -1);
const insightLastMoveRef = React.useRef(
  ins0 && ins0.lastMove !== moveKeyOf(state.lastMove) ? null : state.lastMove
);
const insightPresenceRef = React.useRef<{ P1: number; P2: number }>(ins0?.presence ?? { P1: 0, P2: 0 });
const insightMaraRef = React.useRef<boolean[]>(ins0?.mara ?? []);
// Diario de decisiones: la entrada del turno en curso, a la espera de la jugada.
const diaryPendingRef = React.useRef<
  (Omit<DiaryEntry, "chose" | "intoDest" | "ms"> & {
    t0: number;
    turnIndex: number;
    // 28 dic 2026 — para «por qué no se juntó»: valor (según Buddha) y aviso de cada jugada.
    pairBest?: number;
    pairSafe?: boolean;
    moveInfo?: Record<string, { v: number; danger: boolean }>;
  }) | null
>(ins0?.pending ? { ...(ins0.pending.entry as never as object), t0: activeNow() - ins0.pending.elapsedMs } as never : null);
if (side) {
  side.collect.current = () => {
    const pend = diaryPendingRef.current;
    const cur = insightRef.current;
    return {
      gameId: state.gameId,
      time: time.keeper.snapshot(),
      bot: { proposal: lastBotProposalRef.current, bet: lastBotBetRef.current, refused: [...botRefusedTradesRef.current] },
      insight:
        cur && cur.gid === state.gameId
          ? {
              data: cur.data,
              seenTurn: insightSeenTurnRef.current,
              lastMove: moveKeyOf(insightLastMoveRef.current),
              presence: insightPresenceRef.current,
              mara: insightMaraRef.current,
              pending: pend ? { entry: pend, elapsedMs: activeNow() - pend.t0 } : null,
            }
          : null,
    };
  };
}
if (state.belts && insightSide && (!insightRef.current || insightRef.current.gid !== state.gameId)) {
  insightRef.current = { gid: state.gameId, data: emptyInsight(state.belts[insightSide]?.belt ?? "?") };
  insightRef.current.data.rivalBelt = state.belts[insightSide === "P1" ? "P2" : "P1"]?.belt;
  // 25 dic 2026 — no mezclar en el espejo partidas con reglas distintas.
  insightRef.current.data.variant = ruleVariantOf(state.belts[insightSide]);
  diaryPendingRef.current = null;
  insightSeenTurnRef.current = -1;
  insightLastMoveRef.current = state.lastMove;
}
React.useEffect(() => {
  const ins = insightRef.current?.data;
  if (!ins || !insightSide || !state.belts) return;
  const me = insightSide;
  const rival: PlayerId = me === "P1" ? "P2" : "P1";
  const diary = (ins.diary ??= []);
  const pending = diaryPendingRef.current;
  // Un turno propio que terminó sin jugada (pase): se cierra la entrada.
  if (pending && (state.turnIndex !== pending.turnIndex || state.turn !== me) && (!state.lastMove || state.lastMove === insightLastMoveRef.current || state.lastMove.player !== me)) {
    diary.push({ ...pending, chose: "pass", intoDest: false, ms: activeNow() - pending.t0 });
    diaryPendingRef.current = null;
  }
  // Ocasiones de comer y lo que podía hacer: una vez por turno propio con los dados tirados.
  if (state.phase === "rolled" && state.turn === me && insightSeenTurnRef.current !== state.turnIndex) {
    insightSeenTurnRef.current = state.turnIndex;
    const legal = getAllLegalMoves(state, me);
    if (legal.some((m) => m.option.meaning === "IMPACT")) ins.opportunities++;
    const { opts, forced } = snapshotOptions(state, me, legal);
    diaryPendingRef.current = {
      r: state.globalRollCount,
      dice: (state.rollOptions ?? [0, 0]) as [number, number],
      opts,
      forced,
      me: presenceProgress(state, me),
      rival: presenceProgress(state, me === "P1" ? "P2" : "P1"),
      mara: Object.values(state.realmPieces[me] ?? {}).filter((q) => (q as RealmPieceState | undefined)?.inLimbo).length,
      asked: false,
      // 25 dic 2026 — para la carta «tus Venenos»: ¿había elección de Veneno?
      // ¿tenía Avatares expuestos?
      vOpts: new Set(legal.filter((x) => x.avatar && x.venom).map((x) => x.venom)).size,
      exp: exposedAvatars(state, me) > 0,
      t0: activeNow(), // reloj de presencia: el teléfono bloqueado no es pensar
      turnIndex: state.turnIndex,
    };
    // 28 dic 2026 — si hay pareja posible, Buddha valora cada jugada y el
    // juego anota si su destino lleva ⚠️ (las mismas señales que ve el jugador).
    if (opts.pair > 0) {
      try {
        const hints = moveHints(state, me, legal.map((x) => x.option));
        const info: Record<string, { v: number; danger: boolean }> = {};
        let pairBest = -Infinity;
        let pairSafe = false;
        for (const x of legal) {
          const v = evaluate(applyLegalMove(state, me, x), me, "tactico");
          const danger = hints.get(x.option) === "danger";
          const key = `${x.avatar ?? "pig"}|${x.venom ?? ""}|${x.option.toPos}`;
          if (!info[key] || info[key].v < v) info[key] = { v, danger };
          if (classifyMove(state, me, x) === "pair") {
            pairBest = Math.max(pairBest, v);
            if (!danger) pairSafe = true;
          }
        }
        diaryPendingRef.current.pairBest = pairBest;
        diaryPendingRef.current.pairSafe = pairSafe;
        diaryPendingRef.current.moveInfo = info;
      } catch {
        /* sin valoración: la carta no clasifica esta decisión */
      }
    }
  }
  if (diaryPendingRef.current && budaConsultingPlayer === me) diaryPendingRef.current.asked = true;
  // Fichas propias que caen en Mara.
  const myAvatars = Object.values(state.realmPieces[me] ?? {}) as (RealmPieceState | undefined)[];
  const nowInMara = myAvatars.map((p) => !!p?.inLimbo);
  nowInMara.forEach((v, i) => {
    if (v && insightMaraRef.current[i] === false) ins.timesCaptured++;
  });
  insightMaraRef.current = nowInMara;
  // Jugadas.
  const m = state.lastMove;
  const prev = insightPresenceRef.current;
  const now = { P1: presenceProgress(state, "P1"), P2: presenceProgress(state, "P2") };
  if (m && m !== insightLastMoveRef.current) {
    insightLastMoveRef.current = m;
    const avatarName = (k?: string | null) => (k && REALM_AVATAR_NAME[k as RealmPieceKind]) || "";
    if (m.player === me) {
      ins.moves++;
      const pend = diaryPendingRef.current;
      if (pend) {
        diary.push({
          r: pend.r, dice: pend.dice, opts: pend.opts, forced: pend.forced,
          me: pend.me, rival: pend.rival, mara: pend.mara, asked: pend.asked,
          chose: classifyChosen(state, me),
          av: m.pieceKind,
          to: canonicalRealmFromPos(m.toPos),
          mate: m.pieceKind === "pig" ? undefined : REALM_PIECE_ORDER.find((k) => k !== m.pieceKind && (() => {
            const q = state.realmPieces[me]?.[k];
            return !!q && q.unlocked && !q.inLimbo && q.pos === m.toPos;
          })()),
          ate: m.didCapture ? (m.capturedPieceKind ?? undefined) : undefined,
          ven: m.venomUsed ?? undefined,
          vOpts: pend.vOpts,
          exp: pend.exp,
          why: (() => {
            if (!pend.moveInfo || pend.pairBest === undefined || classifyChosen(state, me) === "pair") return undefined;
            const mi = pend.moveInfo[`${m.pieceKind}|${m.venomUsed ?? ""}|${m.toPos}`];
            if (!mi) return undefined;
            if (mi.v >= pend.pairBest - 2) return "better" as const;
            if (mi.danger && pend.pairSafe) return "risk" as const;
            return "other" as const;
          })(),
          intoDest: m.pieceKind !== "pig" && isDestination(state, me, m.toPos) && !isDestination(state, me, m.fromPos),
          ms: activeNow() - pend.t0,
        });
        diaryPendingRef.current = null;
      }
      if (m.venomUsed) ins.venoms[m.venomUsed] = (ins.venoms[m.venomUsed] ?? 0) + 1;
      if (m.pieceKind === "pig" && state.belts[me]?.lightning) ins.rayos++;
      if (m.didCapture) {
        ins.capturesMade++;
        if (prev[rival] >= 5 && now[rival] < 5)
          ins.decisive = pickDecisive(ins.decisive, { kind: "brokeFive", roll: state.globalRollCount, avatar: avatarName(m.capturedPieceKind) });
        else if (ins.capturesMade === 1)
          ins.decisive = pickDecisive(ins.decisive, { kind: "firstCapture", roll: state.globalRollCount, avatar: avatarName(m.capturedPieceKind) });
      }
      // ¿Quedó algún Avatar propio solo en su casilla?
      const onBoard = myAvatars.filter((p) => p && !p.inLimbo);
      const count = new Map<number, number>();
      onBoard.forEach((p) => count.set(p!.pos, (count.get(p!.pos) ?? 0) + 1));
      if (onBoard.some((p) => (count.get(p!.pos) ?? 0) < 2)) ins.loneMoves++;
    } else if (m.didCapture && prev[me] >= 5 && now[me] < 5) {
      ins.decisive = pickDecisive(ins.decisive, { kind: "wasBroken", roll: state.globalRollCount, avatar: avatarName(m.capturedPieceKind) });
    }
  }
  insightPresenceRef.current = now;
  if (state.winner === me && ins.rayos > 0)
    ins.decisive = pickDecisive(ins.decisive, { kind: "rayoWin", roll: state.globalRollCount });
  ins.presence = now[me];
});

// v68 (27 agosto 2026) — FinalVestigium para el menú WHAT NOW? (ver
// VictoryScreen.tsx/WhatNowScreen.tsx). Se calcula al aparecer el ganador
// y se guarda en localStorage una sola vez por partida.
// 11 dic 2026 — es la huella de QUIEN MIRA esta pantalla (a distancia, tu
// jugador; con Buddha, el humano), no siempre la del ganador; en la misma
// pantalla entre dos personas sigue siendo la del ganador. Lleva la huella
// temporal si este dispositivo midió a ese jugador.
const traceViewer: PlayerId | null = state.winner
  ? onlineRole ?? (botPlayer ? (botPlayer === "P1" ? "P2" : "P1") : state.winner)
  : null;
const finalVestigium = React.useMemo(() => {
  if (!state.winner || !traceViewer) return null;
  const cur = insightRef.current;
  const ins = state.belts && cur && cur.gid === state.gameId ? cur.data : null;
  const extra = ins
    ? {
        // 28 dic 2026 — en las cintas con loto cuenta lo que cuenta para ganar: con loto en Humanos.
        insight: {
          ...ins,
          presence:
            state.belts?.[traceViewer]?.victory === "lotus"
              ? countNirvanaFormationProgress(state, traceViewer)
              : presenceProgress(state, traceViewer),
        },
        gameNumber: gamesCompletedBefore() + 1,
        beltWins: beltWinsBefore(ins.belt) + (state.winner === traceViewer ? 1 : 0),
      }
    : null;
  return buildFinalVestigium(state, traceViewer, time.traceOf(traceViewer), extra);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.winner, traceViewer]);
const rivalTimeTrace = React.useMemo(() => {
  if (!state.winner || !traceViewer) return null;
  return time.traceOf(traceViewer === "P1" ? "P2" : "P1");
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.winner, traceViewer]);

const savedFinalVestigiumGameIdRef = React.useRef<string | null>(null);
React.useEffect(() => {
  if (!finalVestigium) return;
  if (savedFinalVestigiumGameIdRef.current === finalVestigium.gameId) return;
  savedFinalVestigiumGameIdRef.current = finalVestigium.gameId;
  // 30 dic 2026 — Vestigium, contadores y retirada del camino, todo o nada
  // (persistence/trace.ts). Este ref solo evita repetir trabajo: quien impide
  // contar dos veces es el identificador de la partida.
  onGameCompleted(finalVestigium, finalVestigium.insight?.belt ?? null, finalVestigium.result === "nirvano");
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [finalVestigium]);
// 20 nov 2026 — el cartel "Chat Fandango te llama" suena con su siseo
// primero; la voz espera a que termine (ver narrationDelayMs abajo).
React.useEffect(() => {
  if (fandangoLessonOnScreen) playFandangoSpray();
}, [fandangoLessonOnScreen, playFandangoSpray]);

// ===================================================================
// 20 nov 2026 — FANDANGO CON PICARDÍA (aprobado por Federico).
// Cada aparato deduce qué pasó con un trato comparando la partida antes
// y después — no hace falta mandar mensajes nuevos, y a distancia llega
// igual a los dos (Realtime trae la partida entera):
//   · aparece pendingTrade                       → oferta
//   · desaparece y las monedas se cruzaron       → aceptado
//   · desaparece y cada uno conserva la suya     → rechazado
//   · desaparece con una señal del cielo nueva   → RECHAZAR ⚡ (solo el vídeo)
//   · desaparece y alguna ya no está donde estaba → anulado
// Con Buddha: Buddha habla como rival (globo + voz según VOZ/TEXTO/AMBOS).
// A distancia o en la misma pantalla: Buddha DJ presenta, solo texto.
// Nunca pisa vídeos ni carteles del tutorial: si hay uno, solo el globo,
// sin voz ni sonido.
// ===================================================================
const [fandangoToast, setFandangoToast] = React.useState<string | null>(null);
const fandangoToastTimer = React.useRef<number | null>(null);
const fandangoScratchAudio = React.useRef<HTMLAudioElement | null>(null);
React.useEffect(() => {
  const a = new Audio(scratchSound);
  a.volume = 0.9;
  fandangoScratchAudio.current = a;
}, []);
const lastFxRef = React.useRef<Record<string, number>>({});
const pickFx = (key: MessageKey): string => {
  const options = t(key).split("|").map((x) => x.trim()).filter(Boolean);
  if (options.length <= 1) return options[0] ?? "";
  let i = Math.floor(Math.random() * options.length);
  if (i === lastFxRef.current[key]) i = (i + 1) % options.length;
  lastFxRef.current[key] = i;
  return options[i];
};
const playFandangoScratch = () => {
  const a = fandangoScratchAudio.current;
  if (!a) return;
  a.currentTime = 0;
  a.volume = 0.9;
  a.play().catch(() => {});
  // El scratch del DJ dura 4,5 s: aquí solo el primer rasgueo.
  window.setTimeout(() => {
    a.pause();
    a.currentTime = 0;
  }, 1300);
};
const fandangoQuietRef = React.useRef(false);
fandangoQuietRef.current = avatarVideoPlaying || lessonOnScreen;
const showFandangoFx = (text: string, sound: "spray" | "clink" | "scratch" | null, speak: boolean) => {
  if (!text) return;
  const quiet = fandangoQuietRef.current;
  setFandangoToast(text);
  if (fandangoToastTimer.current) window.clearTimeout(fandangoToastTimer.current);
  // 8 dic 2026 — playtest: «salió un cartel de la negociación de las
  // Nidanas, no lo pude leer y no lo puedo regresar». Dura según lo largo
  // que sea (mín. 6 s) y queda en el historial ◀ ▶ de «Repetir explicación».
  const readMs = Math.max(6000, Math.min(14000, 1500 + text.length * 70));
  fandangoToastTimer.current = window.setTimeout(() => setFandangoToast(null), readMs);
  const histText = text.replace(/^(¡?\s*Ps+!?\s*)/i, "").trim();
  if (histText) {
    setLastLesson({ id: "fandango", message: histText });
    setLessonHistory((h) => {
      const next = h[h.length - 1]?.message === histText ? h : [...h, { id: "fandango" as LessonId, message: histText }];
      setLessonHistIdx(next.length - 1);
      return next;
    });
  }
  if (quiet) return;
  if (sound === "spray") playFandangoSpray();
  else if (sound === "clink") playCoinClink();
  else if (sound === "scratch") playFandangoScratch();
  if (speak && getNarratorMode() !== "text") {
    // "¡Pssss!" no se lee en voz alta (el narrador lo deletrea): el siseo
    // ya lo dice. Tampoco el emoji.
    // Las palabras en MAYÚSCULAS (CLIN, JA) algunas voces las deletrean.
    const spoken = text
      .replace(/^(¡?\s*Ps+!?\s*)/i, "")
      .replace(/\p{Lu}{2,}/gu, (w) => w.toLowerCase());
    const delay = sound === "spray" ? 1400 : sound ? 500 : 0;
    window.setTimeout(() => narrate(spoken, { source: "fandango", priority: 1 }), delay);
  }
};
const prevTradeFxRef = React.useRef<{ trade: typeof state.pendingTrade; nidanas: typeof state.avatarNidana; skyAt: number | null; gameId: string | undefined }>({
  trade: state.pendingTrade,
  nidanas: state.avatarNidana,
  skyAt: state.skySign?.at ?? null,
  gameId: state.gameId,
});
React.useEffect(() => {
  const prev = prevTradeFxRef.current;
  const now = {
    trade: state.pendingTrade,
    nidanas: state.avatarNidana,
    skyAt: state.skySign?.at ?? null,
    gameId: state.gameId,
  };
  prevTradeFxRef.current = now;
  if (prev.gameId !== now.gameId) return; // partida nueva o recién cargada
  const withBuddha = !!botPlayer;
  const viewer = fandangoViewer;

  // Oferta nueva.
  if (!prev.trade && now.trade) {
    const from = now.trade.fromPlayer;
    if (withBuddha) {
      if (from === botPlayer) showFandangoFx(pickFx("fan.fx.buddhaOffers"), "spray", true);
      // 7 dic 2026 — Federico: «le hice una oferta y no dice nada». Las
      // ofertas se contestan en el turno de quien las recibe: se avisa.
      else showFandangoFx(`${pickFx("fan.fx.toBuddha")} ${t("fan.laterBuddha")}`, "spray", true);
    } else if (onlineRole && from !== viewer) {
      showFandangoFx(pickFx("fan.dj.offerIn"), "spray", false);
    } else {
      showFandangoFx(`${pickFx("fan.dj.offerOut")} ${t("fan.laterRival")}`, onlineRole ? null : "spray", false);
    }
    return;
  }

  // Oferta resuelta.
  if (prev.trade && !now.trade) {
    if (now.skyAt !== prev.skyAt) return; // RECHAZAR ⚡: lo cuenta el vídeo
    const { fromPlayer: from, offer, want } = prev.trade;
    const to: PlayerId = from === "P1" ? "P2" : "P1";
    const has = (pl: PlayerId, id: NidanaId) => Object.values(now.nidanas[pl] ?? {}).includes(id);
    const outcome =
      has(to, offer) && has(from, want)
        ? "accept"
        : has(from, offer) && has(to, want)
          ? "refuse"
          : "annulled";
    if (withBuddha) {
      const buddhaAnswered = to === botPlayer;
      if (outcome === "accept")
        showFandangoFx(pickFx(buddhaAnswered ? "fan.fx.buddhaAccepts" : "fan.fx.youAcceptBuddha"), "clink", true);
      else if (outcome === "refuse")
        showFandangoFx(pickFx(buddhaAnswered ? "fan.fx.buddhaRefuses" : "fan.fx.youRefuseBuddha"), "scratch", true);
      else showFandangoFx(pickFx("fan.fx.annulled"), null, true);
    } else {
      if (outcome === "accept") showFandangoFx(pickFx("fan.dj.accept"), "clink", false);
      else if (outcome === "refuse") showFandangoFx(pickFx("fan.dj.refuse"), "scratch", false);
      else showFandangoFx(pickFx("fan.dj.annulled"), null, false);
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [state.pendingTrade, state.avatarNidana, state.skySign, state.gameId]);

// 20 nov 2026 — ANTIZOMBIES: la moneda grande (espejo) ya no se explica
// sola; al tocarla, un cartel breve: qué es, qué acaba de ver y de quién
// (vars de la lección nidanaMirror), y que los detalles están en el Buda
// Azul. Si ya hay otro cartel en pantalla, no lo pisa.
const showMirrorExplanation = () => {
  if (transientDharma || !state.currentNidana) return;
  const lesson = LESSONS.find((l) => l.id === "nidanaMirror");
  const v = lesson?.vars?.(state, state.turn, (k: MessageKey) => t(k)) ?? {};
  const message = t(botPlayer ? "mirror.tap.buddha" : "mirror.tap.rival", { why: v.why ?? "" });
  lessonShowingRef.current = { id: "nidanaMirror", message, urgent: true };
  fireDharmaEvent(message, false, false, LESSON_MS);
};

// Vuelve a mostrar (y a decir, si la voz está activa) la última explicación.
const replayLesson = (item: { id: LessonId; message: string } | null | undefined) => {
  if (!item) return;
  lessonShowingRef.current = { id: item.id, message: item.message, urgent: true };
  if (getNarratorMode() !== "text") narrate(item.message, { source: "lesson", force: true });
  fireDharmaEvent(item.message, false, false, LESSON_MS);
};
const stepLessonHistory = (d: -1 | 1) => {
  const i = Math.max(0, Math.min(lessonHistory.length - 1, lessonHistIdx + d));
  setLessonHistIdx(i);
  replayLesson(lessonHistory[i]);
};
// 7 dic 2026 — ya no desaparece mientras Buddha habla: así siempre se
// puede volver atrás. Solo se oculta en videos, victoria o sin ayudas.
const showReplayButton =
  beginnerMode &&
  !helpsOff &&
  !!lastLesson &&
  !avatarVideoPlaying &&
  !state.winner;
const buddhaMessage = lessonOnScreen ? "" : transientDharma?.message ?? "";

// 3 oct 2026 — pedido de Federico: el cartel de Nidanas "no se entiende
// bien". En las lecciones de Nidana, la tarjeta muestra las 12 monedas
// numeradas (las mismas que se ven sobre las casillas) y resalta las que
// están ahora en juego.
// 6 oct 2026 — Federico: "esta moneda…" no decía CUÁL. La lección
// nidanaMirror muestra dentro del cartel la misma cara de la moneda
// grande que Buddha acaba de lanzar (la última cara frontal vista).
const mirrorCoinRef = React.useRef<string | null>(null);
if (nidanaCoinSrc && nidanaCoinSide !== "back") mirrorCoinRef.current = nidanaCoinSrc;

const lessonNidanas = (() => {
  const id = lessonOnScreen ? lessonShowingRef.current?.id : undefined;
  if (id !== "nidanaSpawn" && id !== "nidanaCarry") return undefined;
  const active = new Set<NidanaId>(
    id === "nidanaSpawn"
      ? (Object.values(state.boardNidanas).filter(Boolean) as NidanaId[])
      : (["P1", "P2"] as const).flatMap(
          (pl) => Object.values(state.avatarNidana[pl] ?? {}).filter(Boolean) as NidanaId[]
        )
  );
  return NIDANA_LIST.map((n) => ({
    id: n,
    src: NIDANA_NUMBER_IMAGE[n],
    active: active.has(n),
  }));
})();
const isDharmaBig = transientDharma?.big ?? false;
const isDharmaFading = transientDharma?.fading ?? false;
const showDjBuddha = !!djFlash;
  
return (

  <>

    {!SHOW_GENESIS_INTRO && <ReadySplash onDone={() => setSplashOpen(false)} />}

    {/* <TopBar onLogout={onLogout} /> */}

    <VestigiumOverlay

      show={showVestigium}

      onDone={onVestigiumDone}

    />
{showWatcher && watcherKind === "jesus" && (
  <div className="watcherOverlay">
    <div className="watcherTextTop">{watcherLine}</div>

    <video
      src={watcherVideo}
      autoPlay
      muted
      playsInline
      className="watcherVideo"
    />
  </div>
)}

{onRedeemLotus && (() => {
  const faViewer: PlayerId = onlineRole ?? (botPlayer ? (botPlayer === "P1" ? "P2" : "P1") : state.turn);
  return (
    <FinalAttachment
      state={state}
      viewer={faViewer}
      canAct={state.turn === faViewer && !state.winner}
      onRedeem={onRedeemLotus}
    />
  );
})()}

{buddhaStill && !showWatcher && (
  <div className="watcherOverlay watcherOverlay--still">
    <img
      src={buddhaStill === "ohno" ? buddhaOhNoStill : buddhaWatchingStill}
      alt=""
      className="watcherVideo"
    />
    {stillCaption && <div className="watcherCaption">{stillCaption}</div>}
  </div>
)}

{lotusLossMsg && (
  <div className="lotusLossToast" onClick={() => setLotusLossMsg(null)} role="status">
    {lotusLossMsg}
  </div>
)}

{showWatcher && watcherKind === "buddha" && (
  <div className="watcherOverlay watcherOverlay--buddha">
    <video
      src={buddhaOhNoVideo}
      autoPlay
      muted
      playsInline
      className="watcherVideo watcherVideo--buddha"
    />
  </div>
)}

{skySignShowing && (
  <div className="skySignOverlay" onClick={() => setSkySignShowing(null)}>
    <div className="skySignText">
      {t("sky.refused", { color: t(skySignShowing === "P1" ? "color.P1" : "color.P2") })}
    </div>
    <video
      src={skySignVideo}
      playsInline
      className="skySignVideo"
      ref={(v) => {
        // Intenta con sonido; si el navegador lo bloquea (pantalla del
        // rival, sin clic reciente), cae a mudo para que igual se vea.
        if (!v || v.dataset.started) return;
        v.dataset.started = "1";
        v.muted = false;
        v.play().catch(() => {
          v.muted = true;
          v.play().catch(() => {});
        });
      }}
    />
  </div>
)}

<div className="gameViewport">
  {false && showRealmMedal && currentRealmCoin && (
    <div className="realmMedalFlip">
      <div className="realmMedalInner">
        <img src={currentRealmCoin.front} className="realmMedalFace" />
        <img src={currentRealmCoin.back} className="realmMedalFace realmMedalBack" />
      </div>
    </div>
  )}

  <div className="rotateHint">
    <span>↺</span>
    {t("rotate.hint")}
    {/* 23 nov 2026 — en la app del iPhone, con el bloqueo de rotación
        puesto, la pantalla no gira y el jugador se quedaba atascado aquí. */}
    <small style={{ display: "block", maxWidth: 300, marginTop: 18, fontSize: 15, fontWeight: 400, opacity: 0.75, lineHeight: 1.4 }}>
      {t("rotate.lock")}
    </small>
  </div>

  <div className="samsaraStage">
    <div className="samsaraScene">
      {/* DEV ONLY (13 agosto 2026) — atajo a pedido de Federico para
          probar contenido de fin de partida sin jugar toda la
          progresion Bruno->Rufus cada vez. No aparece en el flujo
          normal de juego, solo un boton chico y discreto.
          v54 (17 agosto 2026) — se detiene en Rufus (5to Avatar), no en
          Whitman (6to): Federico quiere jugar a mano el último tramo y
          ver la entrada real de Whitman (video/fanfarria/campana/foto
          de la luna) en su momento real, no adelantada por el atajo. */}
      {/* v74 (28 agosto 2026) — import.meta.env.DEV agregado: estos
          botones DEV se estaban montando también en producción (nadie
          lo había gateado hasta ahora). Al construir el nuevo dev-tool
          de Nidanas con el requisito explícito de "no debe aparecer en
          producción", se corrigió acá también para no dejar dos
          botones DEV expuestos en el sitio real mientras el tercero
          queda oculto. */}
      {/* 4 oct 2026 — saltos de prueba (?saltos): barra discreta abajo a
          la izquierda para ir directo a cada Avatar. */}
      {genesisComplete && onTesterSkip && (
        <div
          style={{
            position: "absolute",
            left: 8,
            top: 8,
            zIndex: 20000,
            display: "flex",
            flexWrap: "wrap",
            gap: 4,
            alignItems: "center",
            maxWidth: 420,
            padding: "4px 6px",
            borderRadius: 8,
            background: "rgba(0,0,0,0.6)",
            border: "1px solid rgba(245,215,110,0.4)",
            fontSize: 11,
            color: "#f5d76e",
          }}
        >
          <span style={{ marginRight: 2 }}>⏩</span>
          {["Bruno", "Margot", "Oriol", "Marino", "Rufus", "Whitman"].map((name, i) => (
            <button key={name} type="button" onClick={() => onTesterSkip(i + 1)} style={testerBtn}>
              {name}
            </button>
          ))}
          {onTesterScenario && (
            <>
              <span style={{ margin: "0 2px 0 6px" }}>🧪</span>
              {([
                ["final", "Final"],
                ["666", "666"],
                ["777", "777"],
                ["fandango", "Fandango"],
              ] as const).map(([key, label]) => (
                <button key={key} type="button" onClick={() => onTesterScenario(key)} style={testerBtn}>
                  {label}
                </button>
              ))}
            </>
          )}
          {onTesterQuiet && (
            <button
              type="button"
              onClick={() => onTesterQuiet(!testerQuiet)}
              title="Saltar videos y carteles"
              style={{ ...testerBtn, background: testerQuiet ? "rgba(245,215,110,0.45)" : testerBtn.background }}
            >
              {testerQuiet ? "🔇 sin videos/carteles" : "🎬 con videos/carteles"}
            </button>
          )}
        </div>
      )}

      {import.meta.env.DEV && genesisComplete && onDevSkipToRufus && (
        <button
          onClick={onDevSkipToRufus}
          style={{
            position: "absolute",
            right: 8,
            top: 8,
            zIndex: 20000,
            fontSize: 11,
            padding: "4px 8px",
            borderRadius: 6,
            background: "rgba(0,0,0,0.55)",
            color: "#f5d76e",
            border: "1px solid rgba(245,215,110,0.4)",
            cursor: "pointer",
          }}
        >
          DEV: → Rufus
        </button>
      )}

      {/* DEV ONLY (27 agosto 2026) — atajo a pedido de Federico para
          probar el aviso "ONE MORE TO GET OUT" + Buda DJ + mural
          revelado sin jugar toda la partida. Deja al jugador ACTIVO
          (state.turn) en 5/6 fichas en Humans a propósito, no en 6/6 —
          el movimiento final que gana la partida se sigue jugando a
          mano (ver reducer.ts, case "DEV_SKIP_TO_5_HUMANS"). */}
      {import.meta.env.DEV && genesisComplete && onDevSkipTo5Humans && (
        <button
          onClick={onDevSkipTo5Humans}
          style={{
            position: "absolute",
            right: 8,
            top: 34,
            zIndex: 20000,
            fontSize: 11,
            padding: "4px 8px",
            borderRadius: 6,
            background: "rgba(0,0,0,0.55)",
            color: "#f5d76e",
            border: "1px solid rgba(245,215,110,0.4)",
            cursor: "pointer",
          }}
        >
          DEV: → 5/6 Humans
        </button>
      )}

      {/* v51 (14 agosto 2026) — leyenda de reinos (v45, 13 agosto)
          quitada a pedido de Federico: ya quedó claro en pantalla cuál
          color/rango es cada reino, no hace falta el cartelito
          permanente abajo a la derecha. */}

      <VenomBanner
        kind={venomBanner?.kind ?? null}
        fading={venomBanner?.fading ?? false}
      />

      {/* 2026-08-23 — reportado por Federico: elegía un Avatar, probaba
          los 3 Venenos, y no aparecía ninguna opción de movimiento. La
          regla PIG estaba obligando en silencio a OTRO Avatar (uno que
          volvió de Mara y todavía no se movió) — sin ningún aviso en
          pantalla de cuál. Este cartel avisa cuál Avatar hay que elegir
          este turno; se oculta apenas ese sea el Avatar seleccionado. */}
      {/* 8 dic 2026 — el cartel tapaba la ficha que había que mover: ahora
          va encima de Mara, más grande, con una flecha a la ficha (RebornHint). */}
      {showPigForcedHint && pigForcedAvatarKind && (
        <RebornHint
          player={state.turn}
          kind={pigForcedAvatarKind}
          text={
            beginnerMode
              ? t("pigHint.reborn", { name: pigForcedAvatarName ?? "" })
              : t("pigHint.returned", { name: pigForcedAvatarName ?? "" })
          }
        />
      )}

      {noLegalMove && onPass && (
        <div
          style={{
            position: "fixed",
            left: "50%",
            top: 96,
            transform: "translateX(-50%)",
            zIndex: 9600,
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "rgba(10, 12, 24, 0.5)",
            backdropFilter: "blur(2px)",
            textShadow: "0 1px 3px rgba(0,0,0,0.9)",
            border: "1px solid rgba(120, 190, 255, 0.6)",
            borderRadius: "50%",
            padding: "14px 30px",
            color: "#e8f1ff",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: "0.04em",
            boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
          }}
        >
          {t("pass.noPath")}
          <button
            type="button"
            onClick={onPass}
            style={{
              padding: "8px 18px",
              borderRadius: 999,
              border: "2px solid rgba(120, 190, 255, 0.8)",
              background: "rgba(120, 190, 255, 0.15)",
              color: "#e8f1ff",
              fontWeight: 800,
              cursor: "pointer",
              letterSpacing: "0.08em",
            }}
          >
            {t("pass.button")}
          </button>
        </div>
      )}

      <SamsaraStage
        dharmaMessage={buddhaMessage}
        dharmaBig={isDharmaBig}
        dharmaFading={isDharmaFading}
        realmStep={Math.max(
          state.realmProgress.P1.currentRealmStep,
          state.realmProgress.P2.currentRealmStep
        )}
        lastRealmKey={state.realmAscension?.realmKey ?? null}
        globalRollCount={genesisClickCount}
        genesisComplete={genesisComplete}
        boardPainted={casillasFinished}
        era={muralEra}
        onGenesisComplete={() => setCasillasFinished(true)}
        onGenesisPhaseChange={(phase) => setGenesisPhase(phase)}
        onGenesisSkip={() => {
          setCasillasFinished(true);
          setIntroSkipped(true);
        }}
      />

      {/* v29 (11 agosto 2026) — apagado a pedido de Federico: el Yin-Yang
          (dentro de SacredProgress) no comunica información legible en
          juego ("¿quién domina? ¿qué significa esta pepa aquí? ¿qué
          consecuencia estratégica tiene?"). No se borra el componente —
          solo se apaga el render, por si se retoma como elemento visual
          puro o se rediseña con una intención más específica por reino. */}
      {false && oriolEntered && (
        <SacredProgress
          p1Completed={state.realmProgress.P1.realmTransitions}
          p2Completed={state.realmProgress.P2.realmTransitions}
        />
      )}

      {genesisComplete && <MaraPanel state={state} />}
      {genesisComplete && !state.belts && (
        <EvolutionClockIndicator
          state={state}
          highlight={lessonOnScreen && lessonShowingRef.current?.id === "evoClock"}
        />
      )}

      {/* v43 (13 agosto 2026) — buda DJ: entra desde la izquierda
          tapando a Mara cuando se dispara "ONLY ONE MORE" (5 de 6 en
          Humans), mismo timing que el cartel de texto (isDharmaFading,
          ver fireDharmaEvent más arriba). Posicionado adentro de
          .samsaraScene (no document.body) para que trackee el tablero
          escalado en vez del viewport crudo — mismo criterio que ya
          usa MoveOptionsPanel.

          v50 (14 agosto 2026) — a pedido de Federico: 80% mas grande
          (220px -> 396px) y espejada horizontalmente (scaleX(-1)) para
          que la luna del poster VIEJO cayera del mismo lado que la
          luna pintada en el mural del tablero — ese poster tenía su
          propia luna pintada adentro.
          v69 (27 agosto 2026) — quitado el espejo: Federico reemplazó
          el poster por uno nuevo (v66, colores de los Avatares, SIN
          luna propia — la razón de mirar el poster ya no aplica) con
          la mano levantada señalando hacia su derecha. Con
          scaleX(-1) esa mano quedaba espejada hacia la izquierda,
          apuntando lejos del mural en vez de hacia él ("volteaste la
          foto... salió con el dedo del otro lado", Federico). El
          popup sigue anclado en left:0 (entra por la izquierda), así
          que sin espejo la mano ya apunta bien: hacia la derecha,
          hacia adentro del mural/luna. */}
      {showDjBuddha && (
        <div
          className={`djBuddhaPoster${
            djFlash?.fading ? " djBuddhaPosterFading" : ""
          }`}
          style={{
            position: "absolute",
            left: 0,
            top: "50%",
            width: 396,
            zIndex: 10550,
            pointerEvents: "none",
          }}
        >
          <img
            src={djBuddhaPoster}
            alt=""
            style={{
              // 7 dic 2026 — sin filter: en Safari lo rasterizaba borroso.
              display: "block",
              width: "100%",
            }}
          />
        </div>
      )}

      {/* v34 (12 agosto 2026) — state.winner ya se calculaba bien, nada
          en la interfaz lo mostraba. Encima de todo lo demás. */}
      {/* 11 dic 2026 — indicador del sistema temporal: solo con presupuestos. */}
      {/* 22 dic 2026 — controles rápidos: tirada automática y silenciar al
          narrador (la «corneta»). Abajo a la derecha, fuera de la pintura. */}
      {genesisComplete && (
        <div className="quickCtl">
          {humanSide && (
            <button
              type="button"
              className={"quickBtn" + (autoRoll ? " on" : "")}
              onClick={toggleAutoRoll}
              title={t(autoRoll ? "quick.autoOn" : "quick.autoOff")}
              aria-pressed={autoRoll}
            >
              🎲 {t("quick.auto")}
            </button>
          )}
          {narrator.available && (
            <button
              type="button"
              className={"quickBtn round" + (narrator.mode === "text" ? "" : " on")}
              onClick={() => {
                if (narrator.mode === "text") {
                  narrator.setMode(lastVoiceModeRef.current);
                } else {
                  lastVoiceModeRef.current = narrator.mode;
                  stopNarration();
                  narrator.setMode("text");
                }
              }}
              title={t(narrator.mode === "text" ? "quick.unmute" : "quick.mute")}
              aria-label={t(narrator.mode === "text" ? "quick.unmute" : "quick.mute")}
            >
              {narrator.mode === "text" ? "🔇" : "📢"}
            </button>
          )}
        </div>
      )}
      <style>{`
        .quickCtl { position: fixed; right: 12px; bottom: 58px; z-index: 100003; display: flex; flex-direction: column; gap: 8px; align-items: flex-end; }
        .quickBtn { height: 38px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.35);
          background: rgba(10,10,14,.72); color: rgba(255,255,255,.75); font: 700 13px/1 Cinzel, Georgia, serif;
          letter-spacing: .06em; cursor: pointer; white-space: nowrap; }
        .quickBtn.round { width: 38px; padding: 0; font-size: 18px; }
        .quickBtn.on { color: #fff; border-color: #ffe27a; box-shadow: 0 0 10px rgba(255,226,122,.45); }
      `}</style>
      {diagText && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 100010, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={() => { setDiagText(null); setDiagCopied(false); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "min(640px, 100%)", background: "#14141a", border: "1px solid rgba(255,255,255,.35)", borderRadius: 18, padding: 16, color: "#fff", fontFamily: "Georgia, serif" }}
          >
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Diagnóstico para Claude</div>
            <textarea
              readOnly
              value={diagText}
              ref={(el) => { if (el) { el.focus(); el.select(); } }}
              style={{ width: "100%", height: 160, fontSize: 11, fontFamily: "monospace", background: "#000", color: "#9f9", border: "1px solid #333", borderRadius: 8, padding: 8, boxSizing: "border-box" }}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 10, justifyContent: "flex-end", alignItems: "center" }}>
              {diagCopied && <span style={{ color: "#9f9", fontSize: 14 }}>✓ Copiado. Pégalo en el chat.</span>}
              <button
                type="button"
                style={{ padding: "10px 18px", borderRadius: 999, border: "1px solid #ffe27a", background: "#3b3410", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                onClick={() => {
                  const ta = document.querySelector<HTMLTextAreaElement>("textarea[readonly]");
                  ta?.focus();
                  ta?.select();
                  let ok = false;
                  try { ok = document.execCommand("copy"); } catch { ok = false; }
                  if (ok) { setDiagCopied(true); return; }
                  navigator.clipboard?.writeText(diagText).then(() => setDiagCopied(true)).catch(() => setDiagCopied(false));
                }}
              >
                COPIAR
              </button>
              <button
                type="button"
                style={{ padding: "10px 18px", borderRadius: 999, border: "1px solid rgba(255,255,255,.5)", background: "transparent", color: "#fff", cursor: "pointer" }}
                onClick={() => { setDiagText(null); setDiagCopied(false); }}
              >
                CERRAR
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 20 dic 2026 — diagnóstico de partidas congeladas (solo cintas,
          premortem): copia el estado y las banderas de pantalla para
          pegárselo a Claude. No cambia nada del juego. */}
      {state.belts && genesisComplete && (
        <button
          type="button"
          title="Copiar diagnóstico"
          onClick={() => {
            // 23 dic 2026 — el navegador de Federico rechazaba la copia en
            // silencio y se pegaba lo que tenía de antes. Ahora el texto se
            // muestra en pantalla, ya seleccionado, con un botón de copiar.
            setDiagText(buildDiag("manual"));
          }}
          style={{
            position: "fixed",
            right: 12,
            bottom: 12,
            zIndex: 100003,
            width: 36,
            height: 36,
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,.35)",
            background: "rgba(10,10,14,.7)",
            color: "#fff",
            fontSize: 16,
            cursor: "pointer",
          }}
        >
          🔧
        </button>
      )}
      {!state.winner && (
        <TimeBudgetPill
          keeper={time.keeper}
          config={time.config}
          player={genesisComplete && timePlayers.includes(state.turn) ? state.turn : null}
        />
      )}
      {state.winner && finalVestigium && (
        <VictoryScreen
          winner={state.winner}
          finalVestigium={finalVestigium}
          rivalTime={rivalTimeTrace}
          onPlayAgain={onReset}
        />
      )}

      {/* v84 (4 septiembre 2026) — Round Dharma 777: intercepta la
          captura ANTES de que llegue a onConsciousMove (ver handleMove
          arriba). Círculo (○) en vez del timón del dharma, pedido de
          Federico — mismo criterio "Curvismo" que ya se usó en
          FandangoWindow y el popup de Nidana ampliada (borderRadius
          elíptico, no una caja rectangular). */}
      {pendingDharmaChoice && (() => {
        // 21 nov 2026 — Federico: "primero la consecuencia, después la
        // filosofía". El cartel dice a quién capturas, qué pasa con cada
        // botón y cuántos lotos llevas. Tocar fuera ya NO captura: hay que
        // elegir uno de los dos botones.
        const me = state.turn;
        const rivalPl: PlayerId = me === "P1" ? "P2" : "P1";
        const rivalKind = getDharma777Opportunity(state, me, pendingDharmaChoice.option);
        const rivalName = rivalKind ? REALM_AVATAR_NAME[rivalKind] : "";
        const shielded = !!(rivalKind && state.avatarNidana[rivalPl]?.[rivalKind]);
        const mover = pendingDharmaChoice.option.pieceKind as RealmPieceKind;
        const attackerTakes =
          (REALM_PIECE_ORDER as readonly string[]).includes(mover) && !state.avatarNidana[me]?.[mover];
        const captureText = !shielded
          ? t("d777.captureWhat", { rival: rivalName })
          : t(attackerTakes ? "d777.captureShieldTake" : "d777.captureShieldDrop", { rival: rivalName });
        const targets = pendingDharmaChoice.eligibleTargets;
        const lotuses = Object.values(state.consolidatedAvatars[me] ?? {}).filter(Boolean).length;
        const col: React.CSSProperties = {
          flex: "1 1 160px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          padding: "12px 10px",
          borderRadius: 18,
          background: "rgba(255,255,255,0.05)",
        };
        const btn = (accent: string): React.CSSProperties => ({
          padding: "10px 16px",
          borderRadius: 999,
          border: `2px solid ${accent}`,
          background: "rgba(255,255,255,0.08)",
          color: "#f2e8d4",
          fontWeight: 800,
          fontSize: 14,
          letterSpacing: "0.04em",
          cursor: "pointer",
        });
        const explain: React.CSSProperties = { fontSize: 13, lineHeight: 1.35, opacity: 0.9 };
        return (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 999998,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(4,4,8,0.45)",
              padding: 12,
            }}
          >
            <div
              role="dialog"
              aria-label={t("d777.title")}
              style={{
                width: "min(560px, 94vw)",
                maxHeight: "92vh",
                overflowY: "auto",
                padding: "18px 18px 14px",
                borderRadius: 28,
                background: "rgba(20, 16, 10, 0.92)",
                border: "1px solid rgba(216,196,138,0.35)",
                boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
                color: "#f2e8d4",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.05em", color: "#f5d76e" }}>
                {t("d777.title")}
              </div>
              <div style={{ fontSize: 15 }}>{t("d777.intro", { rival: rivalName })}</div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", width: "100%" }}>
                <div style={col}>
                  <button type="button" onClick={confirmDharmaCapture} style={btn("rgba(255,120,100,0.7)")}>
                    {t("d777.capture", { rival: rivalName.toUpperCase() })}
                  </button>
                  <div style={explain}>{captureText}</div>
                </div>
                <div style={col}>
                  {targets.length === 1 ? (
                    <>
                      <button type="button" onClick={() => confirmDharmaSpare(targets[0])} style={btn("rgba(150,200,255,0.75)")}>
                        {t("d777.spare", { rival: rivalName.toUpperCase() })}
                      </button>
                      <div style={explain}>
                        {t("d777.spareWhat", { rival: rivalName, mine: REALM_AVATAR_NAME[targets[0]] })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={explain}>{t("d777.spareWhatMany", { rival: rivalName })}</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                        {targets.map((kind) => (
                          <button key={kind} type="button" onClick={() => confirmDharmaSpare(kind)} style={btn("rgba(150,200,255,0.75)")}>
                            {t("d777.spareTo", { mine: REALM_AVATAR_NAME[kind] })}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div style={{ fontSize: 13, opacity: 0.85 }}>{t("d777.lotus", { n: String(lotuses) })}</div>
              <div style={{ fontSize: 11, letterSpacing: "0.18em", opacity: 0.55 }}>{t("d777.subtitle")}</div>
            </div>
          </div>
        );
      })()}

      {/* Fase 2B — Buda Azul (7 septiembre 2026), pedido de Federico: panel
          PROVISIONAL de diagnóstico (no es diseño final) para poder jugar y
          leer/testear el cerebro del Buda: Oracle personal (memoria por
          jugador, vía getOracleReading) + Mirror personal (state.behavior.
          stablePattern exclusivamente). No se autocierra — CLOSE es la
          única forma de cerrarlo, y no devuelve la consulta ya consumida.
          Deliberadamente NO reutiliza .bighead-overlay (evita cualquier
          problema de containing block) — es un overlay propio, mismo
          patrón que ya usa pendingDharmaChoice arriba (position: fixed,
          centrado, zIndex por encima de todo). */}
      {/* 16 nov 2026 — cartel de arriba: tu color y de quién es el turno
          (partida a distancia) y, en cualquier modo, qué hacer durante la
          consulta al Buda Azul (pedido de Federico: un novato no intuía
          que había que tocar la foto y luego cada cartel). */}
      {(() => {
        const rivalColorKey = rivalBudaSplash === "white" ? "online.colorWhite" : "online.colorBlack";
        const buddhaHint = helpsOff
          ? null
          : budaSpeech
          ? budaSpeech.index + 1 < budaSpeech.steps.length
            ? t("hint.tapCard", { n: budaSpeech.index + 1, total: budaSpeech.steps.length })
            : t("hint.tapCardLast")
          : bigHeadIntro
            ? t("hint.tapPhoto")
            : budaConsultationOpenBy
              ? t("hint.reading")
              : rivalBudaSplash
                ? t("hint.rivalConsults", { color: t(rivalColorKey) })
                : budaFreeLookOfferVisible && state.budaFreeLookOffer
                  ? t("hint.rivalConsults", {
                      color: t(state.budaFreeLookOffer.offeredTo === "P1" ? "online.colorBlack" : "online.colorWhite"),
                    })
                  : null;
        if (!buddhaHint && !(isOnline && onlineRole)) return null;
        const turnText = state.winner
          ? ""
          : isMyOnlineTurn
            ? t(state.phase === "rolled" ? "online.yourMove" : "online.yourRoll")
            : t(state.turn === "P1" ? "online.waitWhite" : "online.waitBlack");
        const mine = !!buddhaHint || isMyOnlineTurn;
        return createPortal(
          <div className={`onlineBadge${mine ? " onlineBadgeMine" : ""}`} aria-live="polite">
            {isOnline && onlineRole && (
              <>
                <span className={`onlineDot ${onlineRole === "P1" ? "onlineDotWhite" : "onlineDotBlack"}`} aria-hidden="true" />
                <span className="onlineBadgeRole">
                  {t(onlineRole === "P1" ? "online.youWhite" : "online.youBlack")}
                </span>
                <span className="onlineBadgeSep" aria-hidden="true">·</span>
              </>
            )}
            <span className="onlineBadgeTurn">{buddhaHint ?? turnText}</span>
          </div>,
          document.body
        );
      })()}
      {isOnline && onlineToast &&
        createPortal(<div className="onlineToast" role="status">{onlineToast}</div>, document.body)}
      {fandangoToast &&
        createPortal(<div className="onlineToast fandangoToast" role="status">{fandangoToast}</div>, document.body)}

      {/* 15 nov 2026 — aviso discreto: es el turno de Buddha (tus clics esperan). */}
      {isBotTurn && !botPaused &&
        createPortal(
          <div className="botThinking" aria-live="polite">☸ {t("bot.thinking")}</div>,
          document.body
        )}

      {showReplayButton &&
        createPortal(
          <div className="bwbReplayLesson" style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 6px" }}>
            <button
              type="button"
              onClick={() => stepLessonHistory(-1)}
              disabled={lessonHistIdx <= 0}
              aria-label="◀"
              style={{ all: "unset", cursor: "pointer", padding: "4px 8px", opacity: lessonHistIdx <= 0 ? 0.3 : 1 }}
            >
              ◀
            </button>
            <button
              type="button"
              onClick={() => replayLesson(lessonHistory[lessonHistIdx] ?? lastLesson)}
              aria-label={t("lesson.replay")}
              style={{ all: "unset", cursor: "pointer", padding: "4px 6px" }}
            >
              🔊 {t("lesson.replay")}
              {lessonHistory.length > 1 ? ` (${lessonHistIdx + 1}/${lessonHistory.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => stepLessonHistory(1)}
              disabled={lessonHistIdx >= lessonHistory.length - 1}
              aria-label="▶"
              style={{ all: "unset", cursor: "pointer", padding: "4px 8px", opacity: lessonHistIdx >= lessonHistory.length - 1 ? 0.3 : 1 }}
            >
              ▶
            </button>
          </div>,
          document.body
        )}

      {lessonOnScreen &&
        createPortal(
          <LessonCard
            message={transientDharma?.message ?? ""}
            fading={!!transientDharma?.fading}
            onDismiss={dismissDharma}
            dismissLabel={t("lesson.dismiss")}
            nidanas={lessonNidanas}
            onDisableHelps={onDisableHelps}
            disableHelpsLabel={t("helps.disable")}
            narrationDelayMs={fandangoLessonOnScreen ? 1500 : 0}
            placement={
              lessonShowingRef.current?.id === "evoClock"
                ? "left"
                : lessonShowingRef.current?.id === "optionsPanel"
                  ? "bottom"
                  : "top"
            }
            icon={
              lessonShowingRef.current?.id === "sealed" ||
              lessonShowingRef.current?.id === "whitman"
                ? lotusSeal
                : lessonShowingRef.current?.id === "nidanaMirror"
                  ? mirrorCoinRef.current ?? undefined
                  : undefined
            }
            iconLarge={lessonShowingRef.current?.id === "nidanaMirror"}
          />,
          document.body
        )}

      {/* 6 oct 2026 — ceremonia del Buddha DJ (JUEGA CON BUDDHA, primera
          vez): una capa transparente pausa el tablero; tocar en cualquier
          sitio (o el cartel) avanza. */}
      {djCeremony &&
        createPortal(
          <>
            <div
              onClick={advanceDjCeremony}
              style={{ position: "fixed", inset: 0, zIndex: 999970, background: "rgba(0,0,0,0.12)" }}
            />
            {djCeremony.step > 0 && (
              <LessonCard
                message={t(
                  djCeremony.mode === "rival"
                    ? "dj.rival"
                    : djCeremony.step === 1
                      ? "dj.full1"
                      : "dj.full2",
                  {
                    color: lang === "es"
                      ? t(djCeremony.player === "P1" ? "color.P1" : "color.P2").toLowerCase()
                      : t(djCeremony.player === "P1" ? "color.P1" : "color.P2"),
                    name: REALM_AVATAR_NAME[djCeremony.kind],
                  }
                )}
                fading={false}
                onDismiss={advanceDjCeremony}
                dismissLabel={t("lesson.dismiss")}
                placement={djCardPlacement}
                plain
                icon={REALM_TOKEN_MAP[djCeremony.kind]?.[djCeremony.player]}
                iconLarge
              />
            )}
          </>,
          document.body
        )}

      {buddhaHelpOpen && (
        <div
          onClick={() => setBuddhaHelpOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 999990,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(4,6,14,0.3)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(520px, 92vw)",
              maxHeight: "84vh",
              overflowY: "auto",
              padding: "11% 15% 12%",
              borderRadius: "50%",
              background: "rgba(15, 23, 48, 0.62)",
              backdropFilter: "blur(3px)",
              textShadow: "0 1px 3px rgba(0,0,0,0.9)",
              border: "1px solid rgba(120,170,255,0.4)",
              boxShadow: "0 14px 44px rgba(0,0,0,0.6)",
              color: "#e8eefc",
              fontFamily: "Georgia, 'Times New Roman', serif",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 13, letterSpacing: 4, opacity: 0.7, marginBottom: 14 }}>
              {t("ask.title")}
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
              <LanguageSwitch />
              <NarratorSwitch />
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 18 }}>
              {([
                ["now", t("ask.now")],
                ["win", t("ask.win")],
                ["happened", t("ask.happened")],
              ] as [HelpTopic, string][]).map(([topic, label]) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setBuddhaHelpTopic(topic)}
                  style={{
                    padding: "9px 14px",
                    borderRadius: 999,
                    border: `2px solid ${buddhaHelpTopic === topic ? "rgba(120,190,255,0.95)" : "rgba(120,170,255,0.3)"}`,
                    background: buddhaHelpTopic === topic ? "rgba(120,190,255,0.18)" : "transparent",
                    color: "#e8eefc",
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: "0.06em",
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div style={{ textAlign: "left", fontSize: 16, lineHeight: 1.5, marginBottom: 22 }}>
              {/* 18 nov 2026 — Buddha dice en voz alta la respuesta elegida. */}
              <Narrate text={getBuddhaHelp(state, state.turn, buddhaHelpTopic, lang).join("\n")} source="help" />
              {getBuddhaHelp(state, state.turn, buddhaHelpTopic, lang).map((line, i) => (
                <div key={i} style={{ marginBottom: 6 }}>
                  {line}
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              {oriolEntered && (state.consultationsRemaining?.[state.turn] ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBuddhaHelpOpen(false);
                    handleConsultBuda(state.turn);
                  }}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 999,
                    border: "2px solid rgba(216,196,138,0.6)",
                    background: "rgba(216,196,138,0.08)",
                    color: "#f2e8d4",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {t("ask.mirror", { n: state.consultationsRemaining?.[state.turn] ?? 0 })}
                </button>
              )}
              <button
                type="button"
                onClick={() => setBuddhaHelpOpen(false)}
                style={{
                  padding: "10px 22px",
                  borderRadius: 999,
                  border: "2px solid rgba(120,170,255,0.5)",
                  background: "transparent",
                  color: "#e8eefc",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {t("ask.close")}
              </button>
            </div>
            {/* 23 nov 2026 — Federico: en la primera visita el juego entra
                directo en JUEGA CON BUDDHA y no había forma de volver al menú
                (jugar en grupo, a distancia, voz/texto…). Dos pasos, porque
                salir pierde la partida. Solo en partidas en este aparato. */}
            {onExitToLobby && !onlineRole && (
              <div style={{ marginTop: 18, fontSize: 13 }}>
                {!exitAsk ? (
                  <button
                    type="button"
                    onClick={() => setExitAsk(true)}
                    style={{ background: "none", border: "none", color: "#c9d6f5", textDecoration: "underline", cursor: "pointer", fontSize: 13 }}
                  >
                    {t("ask.menu")}
                  </button>
                ) : (
                  <div style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ opacity: 0.85 }}>{t(pathSaved ? "ask.menuSaved" : "ask.menuSure")}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setExitAsk(false);
                        setBuddhaHelpOpen(false);
                        onExitToLobby();
                      }}
                      style={{ padding: "6px 14px", borderRadius: 999, border: "2px solid rgba(255,140,120,0.7)", background: "transparent", color: "#f2e8d4", fontWeight: 800, cursor: "pointer" }}
                    >
                      {t("ask.menuYes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExitAsk(false)}
                      style={{ background: "none", border: "none", color: "#c9d6f5", textDecoration: "underline", cursor: "pointer", fontSize: 13 }}
                    >
                      {t("ask.menuNo")}
                    </button>
                  </div>
                )}
              </div>
            )}
            {/* 30 dic 2026 — salir ya no pierde el camino; empezar otro es una decisión aparte. */}
            {pathSaved && onNewPath && !onlineRole && (
              <div style={{ marginTop: 14, fontSize: 13 }}>
                {!newPathAsk ? (
                  <button
                    type="button"
                    onClick={() => setNewPathAsk(true)}
                    style={{ background: "none", border: "none", color: "#c9d6f5", textDecoration: "underline", cursor: "pointer", fontSize: 13 }}
                  >
                    {t("ask.newPath")}
                  </button>
                ) : (
                  <div style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ opacity: 0.85 }}>{t("ask.newPathSure")}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNewPathAsk(false);
                        setBuddhaHelpOpen(false);
                        onNewPath();
                      }}
                      style={{ padding: "6px 14px", borderRadius: 999, border: "2px solid rgba(255,140,120,0.7)", background: "transparent", color: "#f2e8d4", fontWeight: 800, cursor: "pointer" }}
                    >
                      {t("ask.newPathYes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewPathAsk(false)}
                      style={{ background: "none", border: "none", color: "#c9d6f5", textDecoration: "underline", cursor: "pointer", fontSize: 13 }}
                    >
                      {t("ask.menuNo")}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6 oct 2026 — primera entrada a THE BIG HEAD SCHOOL™: la foto se
          queda hasta que la toques, con el contrato de Big Head. */}
      {bigHeadIntro &&
        createPortal(
          <>
            <div
              onClick={() => finishBigHeadSplash(pendingBudaStepsRef.current)}
              style={{ position: "fixed", inset: 0, zIndex: 999970 }}
            />
            <LessonCard
              message={t("bighead.clues")}
              fading={false}
              onDismiss={() => finishBigHeadSplash(pendingBudaStepsRef.current)}
              dismissLabel={t("lesson.dismiss")}
              placement="bottom"
              plain
            />
          </>,
          document.body
        )}

      {/* 6 oct 2026 — el Buddha Azul dice la lectura desde su sitio. */}
      {budaSpeech && (
        <BuddhaSpeech
          title={budaSpeech.steps[budaSpeech.index]?.title}
          text={budaSpeech.steps[budaSpeech.index]?.text ?? ""}
          hint={t(budaSpeech.index + 1 < budaSpeech.steps.length ? "fandangoTour.next" : "consult.back")}
          onTap={advanceBudaSpeech}
        />
      )}

      {/* Fase 2D — Buda Azul (7 septiembre 2026), pedido de Federico:
          "mirada gratis" para el rival. Reemplaza directamente lo que en
          Fase 2C era la foto del Big Head School para el rival — acá no
          hay foto, va directo al cartel con el texto de la oferta y el
          botón, con ventana fija de 15s. Mismo patrón visual que el
          panel de arriba (position: fixed, propio, sin depender de
          .bighead-overlay). */}
      {/* 16 nov 2026 — pedido de Federico: la mirada gratis va SOBRE la
          foto de la Big Head School con el peón de quien consulta (si
          consultan las blancas, el peón blanco aprendiendo). Así se queda
          en pantalla mientras dura la oferta y da tiempo a digerirla. */}
      {budaFreeLookOfferVisible && state.budaFreeLookOffer && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 999999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(4,4,10,0.45)",
          }}
        >
          {(() => {
            // Pantalla baja (móvil en horizontal): el cartel va superpuesto a
            // la DERECHA de la foto, para no tapar el peón; si hay altura,
            // abajo, como una peana.
            const shortScreen = typeof window !== "undefined" && window.innerHeight < 520;
            return (
          <div
            style={{
              position: "relative",
              width: "min(460px, 88vw, 78vh)",
              aspectRatio: "1 / 1",
              transform: shortScreen ? "translateX(-30%)" : undefined,
            }}
          >
            <img
              src={state.budaFreeLookOffer.offeredTo === "P1" ? bigHeadBlack : bigHeadWhite}
              alt="The Big Head School"
              draggable={false}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                borderRadius: "50%",
                filter: "drop-shadow(0 0 28px rgba(255,230,160,.28)) drop-shadow(0 22px 45px rgba(0,0,0,.55))",
              }}
            />
            <div
              style={{
                position: "absolute",
                ...(shortScreen
                  ? { left: "72%", top: "50%", transform: "translateY(-50%)", width: "95%" }
                  : { left: "50%", bottom: "-6%", transform: "translateX(-50%)", width: "86%" }),
                padding: "5% 9% 6%",
                borderRadius: "50%",
                background: "rgba(12, 14, 22, 0.78)",
                backdropFilter: "blur(3px)",
                border: "1px solid rgba(120,160,255,0.45)",
                boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
                color: "#e8ecf8",
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontSize: "clamp(12px, 1.6vh + 4px, 15px)",
                lineHeight: 1.45,
                textAlign: "center",
                boxSizing: "border-box",
              }}
            >
              <div style={{ marginBottom: 6, fontWeight: 700 }}>
                {t("freeLook.title")}
              </div>
              <div style={{ marginBottom: 12, opacity: 0.9 }}>
                {t("freeLook.body")}
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleUseFreeBudaLook}
                  style={{
                    padding: "9px 20px",
                    borderRadius: 999,
                    border: "1px solid rgba(160,200,255,0.7)",
                    background: "rgba(120,170,255,0.2)",
                    color: "#e8eefc",
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    cursor: "pointer",
                  }}
                >
                  {t("freeLook.button")}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedFreeLookAt(state.budaFreeLookOffer?.expiresAt ?? null)}
                  style={{
                    padding: "9px 16px",
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.25)",
                    background: "transparent",
                    color: "rgba(232,236,248,0.8)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {t("freeLook.notNow")}
                </button>
              </div>
            </div>
          </div>
            );
          })()}
        </div>
      )}

     {/* 8 dic 2026 — adornos asiáticos: pez de madera «功德 +1» al
         perdonar (777) y triple zoom dramático al quitarle a alguien su 5/6. */}
     <AsianFx state={state} quiet={avatarVideoPlaying || lessonOnScreen} />
     {/* 19 dic 2026 — cinta negra: gruñido cuando capturan a SU Bruno. */}
     <CavemanGrunt state={state} />
     {/* 20 dic 2026 — cinta negra: cartel con el objetivo y pastilla de progreso. */}
     <BeltIntro
       alreadySeen={resumed}
       onShowingChange={setBeltCardShowing}
       state={state}
       hold={avatarVideoPlaying}
       lightningReady={
         state.phase === "rolled" &&
         state.turn !== botPlayer &&
         lightningAvailable(state, state.turn) &&
         getAllLegalMoves(state, state.turn).some((m) => m.avatar === null)
       }
       lightningOwned={state.turn !== botPlayer && lightningAvailable(state, state.turn)}
       pigForcedName={pigForced ? REALM_AVATAR_NAME[pigForced] : null}
       onLightning={() => onSelectPiece("pig")}
     />
     {/* 8 dic 2026 — repetir el mismo Veneno: gallo (y cerdo cuando llegue el sonido). */}
     <VenomRepeatFx state={state} quiet={avatarVideoPlaying} />

     {/* 19 dic 2026 — cintas: sin Nidanas (Bruno, Margot) no hay Fandango. */}
     {oriolEntered && usesNidanas(state, "P1") && usesNidanas(state, "P2") && (
       <FandangoKarma
         onOpen={() => setFandangoOpen(true)}
         hasNotification={fandangoHasNotification}
         ringing={fandangoRinging}
       />
     )}

      {/* Dados ocultos durante video intro del Genesis */}
      {(genesisComplete || genesisPhase !== "VIDEO") && (
        <DicePopup
          visible={dicePopupVisible}
          rollA={genesisComplete ? a : genesisDiceA}
          rollB={genesisComplete ? b : genesisDiceB}
          rolling={diceRolling}
          turn={state.turn}
          onDismiss={() => setDicePopupVisible(false)}
        />
      )}

      {/*
        boardLayer ya no se oculta por completo durante Genesis: el dado real
        de piedra (dentro de Board/ringWrap, zIndex 5000) debe quedar visible
        y clicable encima del overlay NEBULA/CASILLAS desde que termina el
        video. Lo que sí sigue oculto hasta genesisComplete —anillo de
        casillas, fichas Avatar, fichas Veneno, MoveEmanations— se gatea
        dentro de Board.tsx, no aquí.
      */}
      <div className="boardLayer" style={{ opacity: 1 }}>
        <Board
          state={state}
          pulseBuddha={lessonOnScreen && lessonShowingRef.current?.id === "mirrorTouch"}
          highlightAvatar={
            djCeremony && djCeremony.step > 0
              ? { player: djCeremony.player, kind: djCeremony.kind }
              : null
          }
          highlightAvatars={
            lessonOnScreen && lessonShowingRef.current?.id === "venomReminder"
              ? [
                  { player: state.turn, kind: "hungry_ghost" },
                  { player: state.turn, kind: "hell" },
                ]
              : newbornHighlight
          }
          onSelectPiece={onSelectPiece}
          hoveredOption={hoveredOption}
          moveOptions={moveOptions}
          onChooseMove={handleMove}
          onSendEmoji={onSendEmoji}
          onRoll={handleRollWithPopup}
          nidanaCoinSrc={genesisComplete ? nidanaCoinSrc : null}
          onNidanaCoinTap={showMirrorExplanation}
          nidanaCoinSide={nidanaCoinSide}
          nidanaCoinId={genesisComplete ? nidanaCoinId : null}
          genesisComplete={genesisComplete}
          genesisVideoDone={genesisPhase !== "VIDEO"}
          genesisClickCount={genesisClickCount}
          p1VenomsRevealed={p1VenomsRevealed}
          p2VenomsRevealed={p2VenomsRevealed}
          oriolEntered={oriolEntered}
          budaConsultationOpenBy={budaConsultationOpenBy}
          budaConsultationActive={budaConsultationActive}
          // PLAY WITH BUDDHA: en modo principiante, tocar a Buddha abre
          // primero la ayuda gratuita; el Mirror de pago es un botón
          // aparte dentro de ella (ver buddhaHelpOpen).
          onConsultBuda={() => {
            // 16 nov 2026 — el Buda Azul responde a quien juega ahora:
            // en el turno del bot Buddha no hace nada, y en una partida a
            // distancia solo en tu turno (consulta para TU color, antes
            // gastaba la consulta de quien tuviera el turno).
            if (botPlayer && state.turn === botPlayer) return;
            if (onlineRole && state.turn !== onlineRole) {
              showOnlineToast(t("online.buddhaOnlyYourTurn"), 2500);
              return;
            }
            // 7 dic 2026 — playtest: «pedí ayuda y me dio una reflexión
            // del espejo». Fuera de las partidas a distancia, tocar al Buda
            // Azul abre SIEMPRE la ayuda (el espejo es un botón dentro).
            // Si estás atascado por los lotos, abre directo en «¿Por qué
            // no he ganado?».
            if (beginnerMode || !onlineRole) {
              setBuddhaHelpTopic(finalAttachmentInfo(state, state.turn) ? "win" : "now");
              setBuddhaHelpOpen(true);
            } else handleConsultBuda(onlineRole ?? state.turn);
          }}
          beginnerMode={beginnerMode}
          // Sin pulsos de ayuda en el turno del bot o con las ayudas apagadas.
          botTurn={isBotTurn || helpsOff}
          realBotTurn={isBotTurn}
          // PLAY WITH BUDDHA: el hover de las líneas (etiqueta de la
          // jugada sobre la casilla destino) existía pero nunca se
          // conectó. Se conecta solo en modo principiante para no cambiar
          // la experiencia del modo normal.
          onHoverOption={beginnerMode ? setHoveredOption : undefined}
        />
      </div>
    </div>
  </div>
</div>

<LedgerModal
  open={state.ledgerOpen}
  entryId={state.ledgerEntry}
  onClose={onCloseLedger}
/>

{/* v72 (28 agosto 2026) — Fandango real, fase 1 (solo lectura).
    Montada acá, junto a LedgerModal — fuera de .samsaraScene, no
    dentro de boardLayer — por la misma razón: es position:fixed de
    pantalla completa, y .samsaraScene (transform: scale) recortaría
    cualquier descendiente fixed adentro suyo. "YOU"/"RIVAL" siguen a
    state.turn: el juego es hotseat (misma pantalla, sin jugador
    "local" fijo), así que quien tiene el turno ve sus propias Nidanas
    a la izquierda. */}
<FandangoWindow
  open={fandangoOpen}
  onClose={() => setFandangoOpen(false)}
  myNidanas={state.avatarNidana[fandangoViewer]}
  rivalNidanas={
    state.avatarNidana[fandangoViewer === "P1" ? "P2" : "P1"]
  }
  myLabel={t("fan.yourNidanas", { color: t(fandangoViewer === "P1" ? "color.P1" : "color.P2") })}
  rivalLabel={t("fan.rivalNidanas", { color: t(fandangoViewer === "P1" ? "color.P2" : "color.P1") })}
  myPlayer={fandangoViewer}
  canAct={fandangoCanAct}
  pendingTrade={state.pendingTrade}
  onSendTradeOffer={handleSendTradeOffer}
  onAcceptTrade={onAcceptTrade}
  onRefuseTrade={onRefuseTrade}
  mySnakeBetEligibleTargets={getDharma777EligibleTargets(state, fandangoViewer)}
  myCarriedNidanaCount={
    Object.values(state.avatarNidana[fandangoViewer]).filter(Boolean).length
  }
  pendingSnakeBet={state.pendingSnakeBet}
  activeSnakeBet={state.snakeBet}
  onRequestSnakeBet={(targetAvatar, stake) => {
    onRequestSnakeBet(fandangoViewer, targetAvatar, stake);
  }}
  onAcceptSnakeBet={() => {
    onAcceptSnakeBet();
  }}
  onRefuseSnakeBet={onRefuseSnakeBet}
  skySignAvailable={!(state.skySignsUsed ?? []).includes(fandangoViewer)}
  tour={(beginnerMode || !!onlineRole) && !seenLessonsRef.current.has("fandangoTour")}
  voiceHelp={beginnerMode && !onlineRole}
  adviceKey={state.gameId ?? ""}
  onTourDone={() => {
    seenLessonsRef.current.set("fandangoTour", 1);
    saveSeenLessons(seenLessonsRef.current);
  }}
/>

{/* v74 (28 agosto 2026) — DEV — FANDANGO / NIDANA TEST TOOL. Montado
    acá (fuera de .samsaraScene, junto a LedgerModal/FandangoWindow) por
    la misma razón de siempre: usa position:fixed adentro, y
    .samsaraScene lo recortaría si estuviera anidado más arriba.
    import.meta.env.DEV — nunca se monta en producción, ni siquiera si
    App.tsx pasara los callbacks (defensa en profundidad, ver también
    el gate espejo adentro del reducer). */}
{import.meta.env.DEV && onDevSetAvatarNidana && onDevSetAllAvatarNidanas && (
  <DevNidanaTool
    avatarNidana={state.avatarNidana}
    onSetAvatarNidana={onDevSetAvatarNidana}
    onSetAll={onDevSetAllAvatarNidanas}
  />
)}

</>
);
}
// src/game/types.ts
import type { PatternEngineState } from "./behavior/patternEngine";
import type { KarmaBreakdown } from "./engine/computeKarmaTurn";
import type { BehaviorState } from "./behavior/types";
import type { NidanaId } from "./nidanas";
import type { ActorId } from "./actors/actorProfiles";

export type PlayerId = "P1" | "P2";
export type Phase = "idle" | "rolled";

export type EmojiEvent = {
  player: PlayerId;
  emoji: string;
  at: number;
};

export type BasePieceKind = "pig" | "snake" | "rooster";

export type RealmPieceKind =
  | "hungry_ghost"
  | "hell"
  | "animals"
  | "humans"
  | "asura"
  | "deva";

// v48 (13 agosto 2026) — a pedido de Federico: un unico tipo canonico
// compartido, para que ningun modulo (UI, Karma, movimiento, victoria)
// pueda volver a declarar su propia version de "que reinos existen".
// Es un alias intencional de RealmPieceKind, no un tipo nuevo — ambos
// preguntan lo mismo (que reino, de los 6) desde dos angulos distintos
// (identidad del Avatar vs ubicacion espacial de una ficha), asi que
// comparten una sola fuente de verdad en vez de mantenerse
// sincronizados a mano. "asura"/"deva" quedan como los IDs canonicos
// reales (son los que ya usa REALM_PIECE_ORDER y las claves de
// state.realmPieces[jugador] en todo el reducer/Orchestrator — cambiar
// esos nombres es un rename de la forma del GameState, no una
// normalizacion de vocabulario, y por eso no se toca aca). "Titans" y
// "SemiGods" quedan como nombres de PRESENTACION unicamente — ver
// CANONICAL_REALM_LABEL en src/UI/realm.ts.
export type CanonicalRealmId = RealmPieceKind;

// Orden canónico de las 6 fichas de reino (una por Avatar/era). Única
// fuente de verdad — reducer.ts y el módulo de victoria (src/game/victory)
// importan esta lista en vez de declararla cada uno por su cuenta.
export const REALM_PIECE_ORDER: RealmPieceKind[] = [
  "hungry_ghost",
  "hell",
  "animals",
  "humans",
  "asura",
  "deva",
];

export type PieceKind = BasePieceKind | RealmPieceKind;

export type SinglePieceState = {
  pos: number;
  inLimbo: boolean;
  maraLevel: number | null;
};
export type ActorPieceState = SinglePieceState & {
  id: ActorId;
  unlocked: boolean;
  owner: PlayerId;
};

export type ActorPiecesState = Partial<
  Record<ActorId, ActorPieceState>
>;
export type RealmPieceState = SinglePieceState & {
  id: string;
  kind: RealmPieceKind;
  unlocked: boolean;
  // v84 (6 septiembre 2026) — historial, no estado transitorio como
  // maraLevel (que se limpia a null apenas el Avatar vuelve). Marca si
  // este Avatar fue capturado AL MENOS UNA VEZ en toda la partida, para
  // el camino normal de consolidación en reducer.ts (ver ese archivo,
  // case CONSCIOUS_MOVE). Opcional a propósito: los sitios de creación
  // existentes no necesitan tocarse, undefined se trata como false.
  everCaptured?: boolean;
  // 20 nov 2026 — enlace de Nidanas: si al capturarlo su jugador tenía un
  // enlace, número bajo de ese enlace (3 = enlace 3–4) y el Avatar pasa 3
  // lances en Mara en vez de 6. null/undefined = espera normal.
  maraLink?: number | null;
};

export type VenomTrioState = {
  pos: number;
  kind: "PURE" | "MIXED";
  owners: PlayerId[];
  pieces: { player: PlayerId; kind: PieceKind }[];
};

export type PlayerPiecesState = {
  pig: SinglePieceState;
  snake: SinglePieceState;
  rooster: SinglePieceState;
};
export type PlayerRealmPiecesState = Partial<
  Record<RealmPieceKind, RealmPieceState>
>;

// 2026-08-22: era Record<PlayerId, string> (demasiado ancho); tanto la
// acción SELECT_PIECE (piece: PieceKind) como el reset tras un
// movimiento ("pig", literal) siempre guardan un PieceKind real acá —
// se ajusta al tipo que de verdad tiene.
export type SelectedPieceState = Record<PlayerId, PieceKind>;
// v27 (11 agosto 2026) — decisión de diseño cerrada con Federico/Chat:
// en Fase 2 (desde Oriol), la selección de movimiento es un par
// AVATAR + VENENO acumulado en dos clics, no un valor único que se
// sobreescribe. selectedPiece sigue representando el Avatar elegido
// (igual que hoy); este campo nuevo guarda el Veneno elegido en el
// segundo clic — null cuando todavía no se eligió ninguno.
export type SelectedVenomState = Record<PlayerId, BasePieceKind | null>;

export type Realm =
  | "HUNGRY_GHOST"
  | "HELL"
  | "ANIMALS"
  | "HUMANS"
  | "ASURA"
  | "DEVA"
  | "NIRVANA";

export type Choice = "A" | "B" | "AB" | "ECO";

export type MoveMeaning =
  | "IMPACT"
  | "RISK"
  | "SAME"
  | "SAFE"
  | "PROGRESS"
  | "";

export type MoveOption = {
  pieceKind: PieceKind;
  choice: Choice;
  value: number;
  fromPos: number;
  toPos: number;
  meaning: MoveMeaning;
  // v3 — Actualización Crítica (D-001/D-014): cuando pieceKind es un Avatar
  // (RealmPieceKind), venomId identifica qué Veneno originó este destino —
  // ese Veneno viaja junto con el Avatar al aplicarse la opción.
  // undefined cuando pieceKind ya es un Veneno moviéndose por sí mismo.
  venomId?: BasePieceKind;
  /** 27 dic 2026 — experimento de cintas: destino hacia atrás. */
  backward?: boolean;
  // 19 dic 2026 — cintas: encuentro que el Avatar podría perdonar con un
  // 777 pero NO capturar (su cinta le da perdón sin ataque). Nunca se
  // ejecuta como jugada: getMoveOptionsForPlayer solo lo devuelve si se
  // le pide expresamente (ver belts.ts, includeForgiveOnly).
  forgiveOnly?: true;
};

// v77 (28 agosto 2026) — Fandango: FORM DEAL, pedido de Federico
// (relayando a Chaty) tras aclarar el diseño: "RIVAL HAS WHAT YOU
// NEED" solo señala la OPORTUNIDAD (una mitad tuya, la otra del
// rival) — no exige que el rival también necesite algo tuyo para
// poder negociar. El jugador arma la oferta ("I WANT" la del rival,
// "I OFFER" cualquiera propia transportada), y el rival decide
// ACCEPT/REFUSE — el juego detecta, el jugador inventa el trato. Una
// sola oferta pendiente a la vez (ver reducer.ts, "SEND_TRADE_OFFER"
// no permite una segunda mientras haya una sin resolver). "want"/
// "offer" son NidanaId concretos porque, a diferencia de formedLinks
// (que registra un evento ya pasado, desacoplado de quién porta qué),
// una oferta pendiente SÍ necesita saber exactamente cuáles dos
// Nidanas están en juego para poder revalidarlas al aceptar (pueden
// haberse movido entretanto).
export type PendingTrade = {
  fromPlayer: PlayerId;
  offer: NidanaId;
  want: NidanaId;
};

export type LastMove = {
  at: number;

  player: PlayerId;
  pieceKind: PieceKind;

  // v2: Avatar y Veneno que generaron el movimiento
  avatarId?: import('./actors/actorProfiles').ActorId;
  venomUsed?: import('./actors/actorProfiles').VenomId;

  // v2: posición del Veneno antes y después del movimiento
  venomPositionBefore?: number;
  venomPositionAfter?: number;

  // v2: si había captura disponible y no se tomó (para D-018)
  captureWasAvailable: boolean;
  legalCapturesCount: number;
  turnLost: boolean;

  a: number;
  b: number;

  chosenValue: number;
  choice: Choice;
  meaning: MoveMeaning;

  fromPos: number;
  toPos: number;

  didCapture: boolean;
  capturedPieceKind: PieceKind | null;

  // 2026-08-22: este campo declaraba el tipo "Realm" (mayúsculas —
  // HUNGRY_GHOST/HELL/ANIMALS/HUMANS/ASURA/DEVA/NIRVANA), pero es el
  // ÚNICO lugar en todo el código real que usa ese vocabulario — nada
  // lo produce de verdad (reducer.ts guardaba aquí el valor de
  // realmFromPos(), que es MuralZoneId — NARAKA/PRETA/... — tapado con
  // "as any"). El vocabulario que sí existe y se calcula de verdad en
  // cada posición es CanonicalRealmId (= RealmPieceKind, el mismo que
  // usa realmPieces[player][kind] en todo el resto del juego), vía
  // canonicalRealmFromPos(). Se retipa a ese, el real.
  fromRealm: CanonicalRealmId;
  toRealm: CanonicalRealmId;

  turnIndex: number;
  cycleIndex: number;
  level: number;

  availableOptions: MoveOption[];
  availableOptionsCount: number;
};

export type RealmProgress = {
  currentRealmStep: number;
  completedLoopsInRealm: number;
  currentLoopProgress: number;
  realmTransitions: number;
  // v10 — reparación de identidad de etapa (10 agosto 2026): globalRollCount
  // que tenía la partida cuando el Avatar ACTUAL de este jugador apareció.
  // Permite calcular rollsInCurrentStage = globalRollCount - stageStartedAtRoll
  // en el Orquestador, para que una etapa no pueda heredar lances ya
  // acumulados por etapas anteriores (evita transiciones en cascada cuando
  // un Avatar tarda en aparecer). minTurns/minGlobalRolls sigue existiendo
  // como guardrail absoluto — esto es un guardrail relativo adicional.
  stageStartedAtRoll: number;
  // v58 (17 agosto 2026) — arreglo de fondo pedido por Federico: el
  // Orquestador (captureRateMin de rufus_to_whitman, sección 2 en
  // evaluateOrchestrator) usaba decisionSignature.capturesMade/totalMoves,
  // contadores de TODA la partida que nunca se resetean (los necesita el
  // Karma/Mirror Panel tal cual, ver getMirrorPatternReading.ts — no se
  // pueden tocar). Divididos entre turnsInStage (que SÍ se resetea junto
  // con completedLoopsInRealm en cada ascenso real), la tasa de captura
  // se volvía cada vez MÁS difícil de alcanzar cuanto más se jugaba sin
  // capturar — el sistema empeoraba con el tiempo en vez de reflejar lo
  // que pasó en la etapa actual. Estos dos campos son el par exclusivo
  // del Orquestador: se resetean a 0 en cada ascenso real (igual que
  // completedLoopsInRealm), no en el atajo DEV_SKIP_TO_RUFUS le
  // corresponde el mismo reseteo por tratarse de un "inicio de etapa".
  capturesInStage: number;
  movesInStage: number;
};

export type CurvatureState = {
  P1: number;
  P2: number;
};

export type DecisionSignature = {
  pigTrace: number;
  snakeTrace: number;
  roosterTrace: number;

  impactChoices: number;
  riskChoices: number;
  sameChoices: number;
  safeChoices: number;
  progressChoices: number;

  compassionSkips: number;
  capturesMade: number;
  captureOpportunitiesSeen: number;
  capturesAvoided: number;

  abChoices: number;
  aChoices: number;
  bChoices: number;
  ecoChoices: number;

  totalMoves: number;
};

export type KarmaReport = {
  dominantAnimal: "pig" | "snake" | "rooster" | "balanced";
  dominantStyle: "impact" | "risk" | "safe" | "progress" | "mixed";
  summary: string;
  observations: string[];
  metrics: {
    pigPct: number;
    snakePct: number;
    roosterPct: number;
    impactPct: number;
    riskPct: number;
    safePct: number;
    progressPct: number;
    compassionPct: number;
  };
};

export type GameConfig = {
  skipGenesis: boolean;
  victoryMode: "4x1" | "2x2";
  transitionEventSelection: "round_robin" | "context_based" | "random";
};

export type GameState = {
  behavior: BehaviorState;
  pattern: PatternEngineState;

  decisionSignature: Record<PlayerId, DecisionSignature>;

  turnIndex: number;
  cycleIndex: number;
  globalRollCount: number;

  trackSize: number;

  turn: PlayerId;
  phase: Phase;

  rollOptions: [number, number] | null;
  emojiEvents: EmojiEvent[];

  pieces: Record<PlayerId, PlayerPiecesState>;
  realmPieces: Record<PlayerId, PlayerRealmPiecesState>;
  actors: ActorPiecesState;
  realmTokens: Record<PlayerId, RealmPieceKind[]>;

  selectedPiece: SelectedPieceState;
  // v27 — ver SelectedVenomState arriba.
  selectedVenom: SelectedVenomState;

  captures: Record<PlayerId, number>;

  // Fase 1 — Buda Azul / Dharma Emergencies (6 septiembre 2026, pedido de
  // Federico): consultas restantes por jugador. Vive en GameState (no en
  // estado local de UI a propósito): App.tsx sincroniza el objeto state
  // COMPLETO a Supabase en cada dispatch (ver updateGameState) — así el
  // contador real llega al rival en multiplayer, no solo se ve en la
  // pantalla de quien consultó.
  consultationsRemaining: Record<PlayerId, number>;

  // Fase 2C — Buda Azul (7 septiembre 2026), pedido de Federico: quién
  // está AHORA MISMO en el splash de una consulta (Big Head School),
  // para que el RIVAL también lo vea en su propia pantalla — a
  // diferencia de budaConsultationOpenBy/budaPanelOpen en GameShell.tsx
  // (puramente locales, nunca sincronizados), este campo SÍ viaja por
  // GameState y por lo tanto se sincroniza a Supabase (ver App.tsx,
  // updateGameState). Solo cubre la ventana del splash (~1.8s) — el
  // contenido del panel (Oracle/Mirror) sigue siendo privado, nunca se
  // sincroniza. null = nadie está consultando ahora mismo.
  budaConsultationInProgress: PlayerId | null;

  // Fase 2D — Buda Azul (7 septiembre 2026), pedido de Federico: "mirada
  // gratis" para el rival. Cuando un jugador consulta, se abre una
  // oferta para el OTRO jugador — puede ver sus propias notas SIN
  // gastar ninguna de sus 4 consultas, pero solo durante una ventana
  // fija (~15s), independiente de cuándo el consultante original cierre
  // su propio panel. null = no hay ninguna oferta abierta ahora mismo.
  budaFreeLookOffer: { offeredTo: PlayerId; expiresAt: number } | null;

  // v68 (27 agosto 2026) — contadores para FinalVestigium (ver
  // src/game/Vestigium.ts): cuántas veces una ficha propia (Veneno o
  // Avatar) fue enviada a Mara, y cuántas veces el Pattern Engine le
  // activó una Nidana real a ese jugador (mismo criterio que ya usa
  // currentNidana: solo cuenta cuando shouldShowNewNidana es true, no
  // cada Nidana física recogida). No reemplaza currentNidana ni
  // boardNidanas/avatarNidana — es solo el conteo acumulado para el
  // resumen de fin de partida.
  maraVisits: Record<PlayerId, number>;
  nidanasActivated: Record<PlayerId, number>;

  // v68 — timestamp real de inicio de ESTA partida. Se reescribe en
  // RESET (reducer.ts) con Date.now() — no puede vivir con un valor
  // real en initialState porque ese objeto es estático y se evalúa
  // una sola vez al cargar el módulo, no en cada partida nueva.
  gameStartedAt: number;
  // v68 — id de ESTA partida (ver makeGameId en game/Vestigium.ts),
  // mismo criterio que gameStartedAt: se genera de nuevo en cada
  // RESET, no puede venir fijo en initialState.
  gameId: string;

  realmProgress: Record<PlayerId, RealmProgress>;

  level: number;
  currentNidana: NidanaId | null;
  // v36 (12 agosto 2026) — turnIndex en el que se mostró la última
  // Nidana real, para el enfriamiento entre Nidanas (no dos pegadas
  // aunque dos eventos del Pattern Engine ocurran en turnos seguidos).
  lastNidanaAtTurn: number;
  activeNidanaEffect: "CLARITY" | "DISTORTION" | "TENSION" | null;

  // Paso 1 (26 agosto 2026) — Nidanas fisicas: aparicion y recoleccion
  // (separado del currentNidana/lastNidanaAtTurn narrativo de arriba,
  // que sigue funcionando igual, sin tocar). boardNidanas: por
  // posicion de casilla (0..trackSize-1), que Nidana esta ahi
  // esperando ser recogida, si alguna. avatarNidana: por jugador y
  // por Avatar (RealmPieceKind), que Nidana porta ese Avatar ahora
  // mismo, si alguna — un Avatar solo puede portar una a la vez
  // (regla 3 del paso 1).
  boardNidanas: Partial<Record<number, NidanaId>>;
  avatarNidana: Record<PlayerId, Partial<Record<RealmPieceKind, NidanaId>>>;

  // v82 (1 septiembre 2026) — Snake Bet V0, decisión de diseño cerrada
  // con Federico/Chat. IN HUMANS (posición física, ya lo calcula
  // countNirvanaFormationProgress) es distinto de CONSOLIDATED (ese
  // Avatar además cumplió la condición adicional de Snake Bet). Se
  // llama "consolidated", no "liberated" — deliberado: todavía no está
  // decidido que Snake Bet sea la ÚNICA forma de consolidar, así que el
  // nombre no debe implicarlo. countNirvanaFormationProgress exige este
  // flag además de lo que ya exigía (ver victory/nirvana.ts).
  consolidatedAvatars: Record<PlayerId, Partial<Record<RealmPieceKind, boolean>>>;

  // Oferta de Snake Bet pendiente de ACCEPT/REFUSE del rival — null
  // cuando no hay ninguna en curso. Distinto de `snakeBet` (la apuesta ya
  // activa, en curso de cacería).
  // 20 nov 2026 — stake: las 2 Nidanas que el apostador ELIGIÓ. Opcional
  // por compatibilidad (partidas guardadas, laboratorio): sin stake se
  // apuestan las 2 primeras que lleve, como antes.
  pendingSnakeBet: {
    byPlayer: PlayerId;
    targetAvatar: RealmPieceKind;
    stake?: [NidanaId, NidanaId];
  } | null;

  // La apuesta activa, si el rival ya aceptó. roundsLeft = turnos que le
  // quedan al apostador (solo sus turnos cuentan; ver consumeBettorTurn
  // en reducer.ts). stake = las 2 Nidanas apostadas: no se pueden
  // intercambiar mientras dure la apuesta y, si se pierde, las que el
  // apostador todavía porta vuelven al tablero (resolveSnakeBetEnd).
  snakeBet: {
    byPlayer: PlayerId;
    targetAvatar: RealmPieceKind;
    roundsLeft: number;
    stake: [NidanaId, NidanaId];
  } | null;

  // 20 nov 2026 — formedLinks (registro histórico de enlaces) eliminado:
  // los enlaces se calculan en vivo (ver rules/nidanaLink.ts).

  // v77 (28 agosto 2026) — Fandango: FORM DEAL. La oferta de trade
  // pendiente ahora mismo, si alguna — null cuando no hay ninguna en
  // curso. Ver PendingTrade arriba y reducer.ts (SEND_TRADE_OFFER /
  // ACCEPT_TRADE_OFFER / REFUSE_TRADE_OFFER).
  pendingTrade: PendingTrade | null;

  // Nov 2026 — SEÑALES DEL CIELO, pedido de Federico: al RECHAZAR una
  // oferta (trade de Fandango o Square Karma 666) el jugador puede
  // rechazarla "con señal del cielo" (video del rayo). Una vez por
  // partida y jugador. Vive en GameState (no en UI local) para que el
  // rival que hizo la oferta también lo vea en su pantalla en partidas
  // en línea. skySign = la última señal enviada (GameShell la detecta
  // por cambio de "at"); skySignsUsed = quién ya la gastó.
  skySign: { by: PlayerId; at: number } | null;
  skySignsUsed: PlayerId[];

  lastMove: LastMove | null;
  // 8 dic 2026 — último Round Dharma 777 (solo para efectos: el pez de
  // madera «功德 +1»). Va en el estado para que lo vean las dos pantallas
  // y también cuando perdona Buddha. No interviene en ninguna regla.
  lastDharma777?: {
    player: PlayerId;
    /** Avatar propio que recibió el loto. */
    avatar: RealmPieceKind;
    turnIndex: number;
    /**
     * 30 dic 2026 — el encuentro, para que Vestigium lo recuerde: a quién se
     * perdonó, quién lo habría capturado y dónde. Solo describe: ninguna regla
     * ni Buddha lo leen.
     */
    spared?: RealmPieceKind;
    by?: MoveOption["pieceKind"];
    pos?: number;
  } | null;

  lastKarma: KarmaBreakdown | null;

  // Fase 2A — Buda Azul (7 septiembre 2026), pedido de Federico: memoria
  // PERSONAL del Oracle, independiente de lastMove/lastKarma (que se
  // conservan intactos como "último acontecimiento GLOBAL" para
  // animaciones/sonidos — ver reducer.ts CONSCIOUS_MOVE). Guarda la
  // última jugada/karma DE CADA jugador, para que el Oracle de P2 nunca
  // muestre la lectura de P1 (ni viceversa) sin importar de quién fue
  // el último movimiento global.
  lastMoveByPlayer: Record<PlayerId, LastMove | null>;
  lastKarmaByPlayer: Record<PlayerId, KarmaBreakdown | null>;

  karmaTotal: Record<PlayerId, number>;

  ledgerOpen: boolean;
  ledgerEntry: string | null;

  introSeen: boolean;

  winner: PlayerId | null;

  // v2: configuración de partida elegida al inicio
  config: GameConfig;

  curvature: CurvatureState;
  venomTrio: VenomTrioState | null;

  coinBank: {
    karma: number;
    dharma: number;
  };

  realmAscension: {
  player: PlayerId;
  realmStep: number;
  // v10 — faltaba en el tipo (bug real: el reducer siempre lo asignó,
  // pero TypeScript nunca lo comprobó porque el tsc real del proyecto
  // no se estaba corriendo — ver commit de reparación de identidad de
  // etapa). App.tsx depende de este campo para decidir qué video/mural
  // mostrar; sin tipo, un error de este tipo pasa silencioso.
  realmKey: RealmPieceKind;
  at: number;
} | null;

  // v4 — RFC Cosmic Clock (APLAZADO, ver docs/SAMSARAGAMMON_RFC_COSMIC_CLOCK_APLAZADO.md).
  // Estado mínimo para que un futuro componente puramente visual pueda saber
  // en qué Era narrativa está la partida, sin acoplarse al Karma Engine, al
  // Orquestador ni al Reducer. Nada además de este objeto debe agregarse
  // hasta que se decida retomar el RFC — nada de cronología, animaciones,
  // textos ni escalas de tiempo.
  cosmicClock: {
    era: ActorId;
    // Normalizado 0..1. Se deja siempre en 0 al no existir todavía la
    // cronología definitiva (ver RFC) — el futuro sistema visual la
    // calculará cuando el Canon quede estabilizado.
    progress: number;
    // Se incrementa solo cuando cambia `era`. Permite que la UI futura
    // detecte transiciones sin comparar objetos.
    transitionSequence: number;
  };

  // v5 — Acto 0 (Génesis de los animales). La partida empieza con solo
  // los Tres Venenos, sin Avatares, sin colores de reino, sin Mara
  // visible — puro tutorial jugado de verdad, no cosmético. Ver
  // Orchestrator.ts para la condición completa. Estos 4 flags son los
  // "eventos de novedad" mínimos del diseño del usuario (lanzar dados,
  // mover fichas, capturar, regresar de Mara) — cada uno se enciende una
  // sola vez, la primera vez que ocurre.
  genesisNovelty: {
    hasRolled: boolean;
    hasMoved: boolean;
    hasCaptured: boolean;
    hasMaraReturn: boolean;
  };

  // true una sola vez: ambos jugadores movieron los 3 Venenos, hubo
  // suficientes turnos y se cumplieron los 4 eventos de novedad. Dispara
  // el "Bruno despierta" — hasta entonces no existen Avatares, colores
  // de reino ni Mara visual, aunque el sistema ya los soporte por dentro.
  brunoRevealed: boolean;
  genesisUIComplete: boolean; // true cuando el Genesis visual terminó (clic 8)
  // 3 oct 2026 — PLAY WITH BUDDHA (partida de tutorial, local). Solo
  // acorta la espera de Bruno (ver Orchestrator.evaluateGenesisToBruno).
  tutorialMode?: boolean;
  // 5 dic 2026 — premortem «que fluya»: lances globales entre nacimientos
  // de Avatar. Sin definir = canon (6 hasta Oriol, 7 después). Va en el
  // estado para que en partidas a distancia ambos jugadores compartan reloj.
  evolutionPace?: { early: number; late: number };
  // 5 dic 2026 — SOLO SIMULACIÓN (premortem, variantes de reglas). El juego
  // público nunca define este campo: sin él, todas las reglas son las
  // actuales. Ver src/dev/sim/ruleVariants.sim.test.ts.
  ruleVariants?: RuleVariants;
  // 11 dic 2026 — sistema temporal central (src/game/time): presupuestos de
  // tiempo de ESTA partida por contexto (tablero, Big Head School, Espejo,
  // Fandango, 666, 777). Sin definir = sin límites. Va en el estado para que
  // en partidas a distancia ambos jugadores tengan los mismos. Pensado para
  // que Samsara Matrix lo fije antes de empezar.
  timeConfig?: import("./time/timeConfig").TimeConfigOverrides;
  // 19 dic 2026 — Samsara Matrix, las seis cintas (src/game/belts). Perfil
  // de facultades de cada jugador en ESTA partida. Sin definir = el juego
  // de siempre (Flechazo): nada de lo que lee este campo cambia.
  belts?: Partial<Record<PlayerId, import("./belts/belts").BeltProfile>>;
  /** 27 dic 2026 — escudo del Rayo (experimento de cintas): activo hasta el siguiente turno de su dueño. */
  beltShield?: Partial<Record<PlayerId, boolean>>;
  /** SOLO SIMULACIÓN (d777OncePerAvatar): Avatares de cada jugador ya perdonados. */
  forgivenAvatars?: Partial<Record<PlayerId, Partial<Record<RealmPieceKind, true>>>>;

  // v49 — Venenos como impulsos (Rooster/Snake/Pig v0, RFC "physics not
  // powers" cerrado con Federico/Gemini/Chat). Marca transitoria: este
  // Avatar acaba de regresar de Mara y todavía no se ha movido desde
  // entonces. Mientras esté en true:
  //   - PIG: si tiene algún movimiento legal, el jugador está obligado a
  //     elegir ESE Avatar (ver getMoveOptionsForPlayer).
  // Se enciende en el reducer (case "ROLL", liberación de Avatares de
  // Mara) y se apaga en CONSCIOUS_MOVE en cuanto ese Avatar se mueve de
  // verdad (se haya movido por elección propia o porque Pig lo forzó —
  // el "susto" dura un solo Avatar-turno, no una vuelta completa).
  justReturnedFromMara: Record<PlayerId, Partial<Record<RealmPieceKind, boolean>>>;
};
/** Variantes experimentales de reglas, solo para simulaciones (premortem 5 dic 2026). */
export type RuleVariants = {
  /** Se puede pasar si TODAS las jugadas sacarían de Humanos un Avatar cumplido (la simulación valida la condición). */
  passToKeepFormation?: boolean;
  /** Turnos del apostador que dura un 666 (actual: 3). */
  bet666Rounds?: number;
  /** El 666 se gana con cualquier captura de Avatar rival, no solo con la Serpiente. */
  bet666AnyCapture?: boolean;
  /** 777 sin exigir que el rival ya tenga a Whitman. */
  d777NoWhitman?: boolean;
  /** 777 al perdonar un Avatar rival en cualquier reino, no solo en Humanos. */
  d777AnyRealm?: boolean;
  /** 777 en Humanos o en el reino de origen del Avatar perdonado (intermedia). */
  d777HomeRealm?: boolean;
  /** Cada Avatar rival solo puede ser perdonado una vez por partida (intermedia; se combina con d777AnyRealm). */
  d777OncePerAvatar?: boolean;
  /** 777 puede dar el loto a un Avatar propio fuera de Humanos (tendrá que entrar). */
  d777TargetAnywhere?: boolean;
  /** Escudo de Nidana: si el Avatar protegido estaba en Humanos, se queda en Humanos. */
  shieldKeepsHumans?: boolean;
  // 6 dic 2026 (noche) — SOLO SIMULACIÓN: tres formas de ensanchar la
  // puerta del ÚLTIMO loto (autopsia: en 5/6 el Avatar que falta casi
  // siempre fue capturado y solo puede salvarlo el 666/777).
  /** B — 666 de tramo final: si el apostador está en 5/6, la apuesta dura 6 turnos y vale cualquier captura de Avatar. */
  final666?: boolean;
  /** C — 777 de tramo final: si el jugador está en 5/6, puede perdonar en cualquier reino. */
  final777?: boolean;
  /** D — Nidanas: pagar N Nidanas que porta para dar el loto a un Avatar propio en Humanos sin loto. */
  nidanaRedeem?: number;
  /** D-final — nidanaRedeem solo cuando el jugador está en 5/6 (el último apego). */
  nidanaRedeemAt5Only?: boolean;
};

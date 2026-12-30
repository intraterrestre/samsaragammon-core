// src/App.tsx
import { MARGOT_DICE, BELTS } from "./game/belts/belts";
import { FLOW_PACE } from "./game/orchestrator/Orchestrator";
import { isBrunoEraDone, setVideoPending } from "./UI/lessonGate";
import { AvatarParade } from "./UI/AvatarParade";
import { PARADE_ORDER, type ParadeRealm } from "./UI/paradeOrder";
// 6 dic 2026 — premortem: los Avatares se presentan sobre la rueda sideral
// (AvatarParade) en vez de con sus videos largos. false = vuelve a los videos.
const USE_AVATAR_PARADE = true;
import type { TesterScenario } from "./game/tester/scenarios";
import { isNarrating } from "./UI/narrator";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "./App.css";

import { getGameDerivedState } from "./game/getGameDerivedState";
import type { PieceKind } from "./game/types";
import { findNewlySpawnedNidana, findNewlyCarriedNidana } from "./game/nidanaDiff";
import { NIDANA_LIST } from "./game/nidanas";
import { reducer } from "./game/state/reducer";
import { onlineActionAllowed } from "./game/state/onlineGuard";
import { initialState } from "./game/state/state";
import { saveVestigium, makeGameId } from "./game/Vestigium";

import { supabase } from "./lib/supabaseClient";
import { KarmaEngine } from "./game/engine/KarmaEngine";

import { GameShell } from "./UI/GameShell";
import { LoginScreen } from "./UI/LoginScreen";
import { resetSeenLessons } from "./game/tutorial/lessons";
import { Lobby } from "./UI/Lobby";
import { useI18n } from "./i18n";
import { loadHelpsOff, saveHelpsOff } from "./UI/helpsPref";
import type { BotLevel } from "./game/bot/buddhaBot";
import { useGameController } from "./game/hooks/useGameController";
import {
  createGame,
  joinGame,
  findMyOpenGame,
  roleInGame,
  updateGameState,
  subscribeToGame,
  getGame,
  type Game,
} from "./lib/gameService";
import diceRollSound from "./assets/sounds/dice_roll.mp3";
// 2026-08-05: sonido distinto por dado, a pedido del usuario — blanco
// (P1) sigue con dice_roll.mp3, negro (P2) usa este nuevo archivo.
import diceRollSoundBlack from "./assets/sounds/blackdice-rolling.mp3";
import { diagPush } from "./UI/diagLog";
import { TransitionQueue, type Hold, type TransitionHooks } from "./game/persistence/transitions";
import { vault } from "./game/persistence/vault";
import {
  PathConflict,
  BUDDHA_VERSION,
  RULES_VERSION,
  activeMsOf,
  openPath,
  retirePath,
  revive,
  savePath,
  timelessState,
  withoutTimes,
  type SavedGame,
} from "./game/persistence/paths";
import { completeLoose, completePath, type Completion } from "./game/persistence/trace";
import type { PathSide } from "./game/persistence/side";
import { PathNotice, type PathNoticeKind } from "./UI/PathNotice";
import type { GameState } from "./game/types";

// Videos cargados como URLs estáticas (no en memoria hasta que se usan)
// v8 — el split-screen (dos videos lado a lado) se probó y se descartó:
// el ratio 50/50 corta el cartel inicial de cada video y no se lee.
// Vuelve a ser un solo video, igual que el resto de los Avatares —
// Federico va a producir un video único con swap de ficha blanca/negra
// para reemplazar bruno_origin_intro.mp4 cuando esté listo.
const brunoIntro = new URL("./assets/cinematics/realms/bruno_origin_intro.mp4", import.meta.url).href;
const margotIntro = new URL("./assets/cinematics/realms/margot_hell_intro.mp4", import.meta.url).href;
const oriolIntro = new URL("./assets/cinematics/realms/oriol_animal_intro.mp4", import.meta.url).href;
const marinoIntro = new URL("./assets/cinematics/realms/marino_human_intro.mp4", import.meta.url).href;
const rufusIntro = new URL("./assets/cinematics/realms/rufus_titan_intro.mp4", import.meta.url).href;
const whitmanIntro = new URL("./assets/cinematics/realms/whitman_deva_intro.mp4", import.meta.url).href;

const nidanaImages = import.meta.glob("./assets/nidanas/*.jpg", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const NIDANAS = [
  "ignorance",
  "formations",
  "consciousness",
  "name_form",
  "six_senses",
  "contact",
  "feeling",
  "craving",
  "clinging",
  "identity",
  "birth",
  "death",
];
const REALM_INTRO_MAP = {
  hungry_ghost: brunoIntro,
  hell: margotIntro,
  animals: oriolIntro,
  humans: marinoIntro,
  asura: rufusIntro,
  deva: whitmanIntro,
} as const;
function getNidanaImage(id: number, side: "front" | "back") {
  const num = String(id).padStart(2, "0");
  const name = NIDANAS[id - 1];
  // v (26 agosto 2026) — bug real encontrado investigando la aparicion
  // fisica de Nidanas: el archivo real en disco para la cara frontal
  // de IGNORANCE tiene un espacio antes de ".jpg"
  // ("nidana_01_ignorance_front .jpg"), asi que el patron generico de
  // abajo nunca la encontraba (imagen rota, src undefined). No se
  // habia notado porque IGNORANCE nunca dispara el sistema narrativo
  // (queda sin mapear a proposito en NIDANA_BY_PATTERN_EVENT) — pero
  // la aparicion fisica nueva SI puede elegirla al azar entre las 12.
  const filename =
    id === 1 && side === "front"
      ? "nidana_01_ignorance_front .jpg"
      : `nidana_${num}_${name}_${side}.jpg`;
  return nidanaImages[`./assets/nidanas/${filename}`];
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: "system-ui", color: "white" }}>
          <h2 style={{ marginTop: 0 }}>💥 The app is down</h2>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              padding: 12,
              borderRadius: 12,
              maxWidth: 900,
              overflowX: "auto",
            }}
          >
            {String(this.state.error.stack || this.state.error.message)}
          </pre>
          <p style={{ opacity: 0.8 }}>
            Copy & paste that error exactly as shown and we’ll fix it in one shot.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

// v68 (27 agosto 2026) — Vestigium (v0, stamps cada 30 tiradas) y
// FinalVestigium (resumen de fin de partida) viven en un único lugar
// ahora: src/game/Vestigium.ts. Esto estaba duplicado a mano acá
// (mismo tipo/funciones, redefinidos) mientras el módulo quedaba sin
// importar — dead code. saveVestigium importado arriba (loadVestigia
// también está exportado ahí si en algún momento hace falta acá).

/** =========================
 *  RunExport (LOCAL)
 *  ========================= */
type ExportEvent =
  | {
      type: "roll";
      at: number;
      turn: "P1" | "P2";
      turnIndex: number;
      cycleIndex: number;
      a: number;
      b: number;
      sum: number;
      level: number;
      pos: { P1: number; P2: number };
      captures: { P1: number; P2: number };
    }
  | {
      type: "move";
      at: number;
      player: "P1" | "P2";
      pieceKind: PieceKind | null;
      turnIndex: number;
      cycleIndex: number;
      choice: "A" | "B" | "AB" | "ECO";
      chosenValue: number;
      fromPos: number;
      toPos: number;
      didCapture: boolean;
      capturedPieceKind: PieceKind | null;
      fromRealm: string;
      toRealm: string;
      level: number;
      pos: { P1: number; P2: number };
      captures: { P1: number; P2: number };
    }
  | {
      type: "snapshot";
      at: number;
      turn: "P1" | "P2";
      turnIndex: number;
      cycleIndex: number;
      level: number;
      pos: { P1: number; P2: number };
      captures: { P1: number; P2: number };
      note?: string;
    };

const newGameState = (): GameState => ({ ...initialState, gameStartedAt: Date.now(), gameId: makeGameId() });

/** El camino que esta página está recorriendo. */
type OpenPath = {
  /** null = esta partida no se guarda. */
  path: string | null;
  config: string;
  rev: number;
  /** Vigencia: solo quien la tiene puede escribir en el camino. */
  lease: string;
  /** Partida que sigue sin guardar por decisión del jugador, o ya terminada. */
  skip: string | null;
  /** Nirvana guardado cuyo cierre falta confirmar. Va antes que cualquier otra escritura. */
  finish: (() => Promise<void>) | null;
};
const noPath = (): OpenPath => ({ path: null, config: "", rev: 0, lease: "", skip: null, finish: null });

type RunExport = {
  version: "runexport_v1";
  runId: string;
  startedAt: number;
  finishedAt: number | null;
  meta: { trackSize: number };
  events: ExportEvent[];
};

export default function App() {
  const { t } = useI18n();
  const { handleLogin } = useGameController();
  // v68 (27 agosto 2026) — inicializador perezoso: initialState es
  // estático (se evalúa una sola vez al cargar el módulo), así que sin
  // esto la PRIMERA partida de la sesión quedaría con gameStartedAt=0
  // y gameId="". Las partidas siguientes ya los pisan bien en el
  // reducer (case "RESET"); esto solo cubre el primer render.
  const [state, showState] = useState<GameState>(newGameState);
  // 30 dic 2026 — Fase 2, «el karma informático». TODA acción pasa por esta
  // cola (src/game/persistence/transitions.ts): se calcula una vez con el
  // mismo reducer de siempre, y contra Buddha se guarda y se confirma ANTES
  // de mostrarse. En línea y con dos personas en un aparato, se publica en el
  // acto como antes.
  const pathRef = useRef<OpenPath>(noPath());
  const sideCollect = useRef<(() => PathSide) | null>(null);
  const [restoredSide, setRestoredSide] = useState<PathSide | null>(null);
  const [pathSaved, setPathSaved] = useState(false);
  const [notice, setNotice] = useState<{ kind: PathNoticeKind; game?: SavedGame; lease?: string | null } | null>(null);
  /** Partida recuperada: manda lo guardado, no la dirección de la página. */
  const resumedRef = useRef(false);
  const writeGame = async (s: GameState) => {
    const p = pathRef.current;
    const collected = sideCollect.current?.() ?? null;
    const game: SavedGame = {
      rules: RULES_VERSION,
      buddha: BUDDHA_VERSION,
      config: p.config,
      gameId: s.gameId,
      rev: ++p.rev,
      activeMs: activeMsOf(s),
      state: withoutTimes(timelessState(s)),
      side: withoutTimes(collected?.gameId === s.gameId ? collected : null),
    };
    // Una victoria anterior sin cerrar es lo primero: nada la pisa.
    if (p.finish) await p.finish();
    await savePath(vault, p.path!, p.lease, game);
  };
  const queueHooks: TransitionHooks<GameState, any> = {
    reduce: reducer,
    show: showState,
    mustSave: (s) => {
      const p = pathRef.current;
      // Antes del primer lance no hay nada que perder ni que repetir.
      return p.path !== null && p.skip !== s.gameId && s.globalRollCount > 0;
    },
    save: writeGame,
    turnOf: (s) => `${s.gameId}|${s.turnIndex}|${s.turn}`,
    plays: (a) => !/^(SET_|CLEAR_|CLOSE_|DEV_|TESTER_|EMOJI|RESET)/.test(String(a?.type)),
    onStuck: (e) => {
      diagPush("save", String(e));
      setNotice({ kind: e instanceof PathConflict ? "elsewhere" : "failed" });
    },
  };
  const [queue] = useState(() => new TransitionQueue<GameState, any>(state, queueHooks));
  const dispatchBase = useCallback((action: any, hold?: Hold) => void queue.send(action, hold), [queue]);
  /** Lo que cambió fuera del estado (tiempo pensado, una elección abierta). Si falla, no pasa nada: sigue lo último confirmado. */
  const keepSide = async () => {
    const s = queue.current();
    if (!queue.settled() || !queueHooks.mustSave(s)) return;
    await writeGame(s).catch((e) => diagPush("save", String(e)));
  };
  const keepSideRef = useRef(keepSide);
  keepSideRef.current = keepSide;
  // Al bloquear el teléfono o cambiar de app se guarda lo que ya llevabas
  // pensado. Sin latidos: si el sistema mata la app sin avisar, se pierde como
  // mucho el tiempo desde el último paso, nunca la partida.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void keepSideRef.current();
    };
    const onLeave = () => void keepSideRef.current();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
    };
  }, []);
const [activeRealmIntro, setActiveRealmIntro] = useState<string | null>(null);
// Cola de presentaciones: la inicial (los seis) y cada nacimiento se
// muestran en orden, sin pisarse aunque lleguen casi juntas.
// 28 dic 2026 — en las cintas entran las fichas con rostro de los dos
// Avatares de la partida (entrants), no Bruno siempre.
type ParadeEntrant = { realm: ParadeRealm; player: "P1" | "P2" };
type ParadeItem = { entering: ParadeRealm | null; alreadyIn: ParadeRealm[]; seq: number; entrants?: ParadeEntrant[] };
const [paradeQueue, setParadeQueue] = useState<ParadeItem[]>([]);
const parade = paradeQueue[0] ?? null;
const paradeSeqRef = useRef(0);
const pushParade = (entering: ParadeRealm | null, alreadyIn: ParadeRealm[], entrants?: ParadeEntrant[]) => {
  paradeSeqRef.current += 1;
  const item = { entering, alreadyIn, seq: paradeSeqRef.current, entrants };
  setParadeQueue((q) => [...q, item]);
};
const playedRealmIntrosRef = useRef<Record<string, boolean>>({});
// v13 (10 agosto 2026) — reinicio real de Genesis. GameShell guarda su
// propio estado local de los clics decorativos (genesisClickCount,
// casillasFinished, genesisPhase, genesisDiceA/B) — ese estado NUNCA se
// tocaba en RESET porque vive en un componente hijo, no en el reducer.
// Resultado real de playtest: tras reiniciar, esos valores quedaban tan
// altos como en la partida anterior, así que genesisComplete/
// casillasFinished ya estaban en true desde el primer render de la
// partida nueva — se saltaba todo Genesis, incluida la intro de Bruno.
// Forzar un remount completo de GameShell (key) es más seguro que ir
// limpiando cada useState uno por uno: garantiza que TODO su estado
// local decorativo empiece de cero, sin tener que enumerar cada campo.
const [genesisResetSeq, setGenesisResetSeq] = useState(0);
// 2026-08-05: este video se disparaba con muted={false} + play() dentro de
// un useEffect/setTimeout — fuera de la cadena directa de un gesto del
// usuario, así que los navegadores lo bloqueaban silenciosamente (catch
// vacío). Resultado: pantalla negra aunque sonaran otros efectos (fiesta/
// fireworks, que sí corren dentro del gesto de clic). Mismo patrón que
// GenesisReveal: arranca muted (autoplay garantizado) + botón para
// activar sonido con un tap explícito.
const [realmIntroMuted, setRealmIntroMuted] = useState(true);
const realmIntroVideoRef = useRef<HTMLVideoElement | null>(null);
// 25 nov 2026 — Federico, en el iPad: "los videos de los Avatares cuestan
// cargar; tengo que tocar la cornetita para que avance". Safari no deja
// arrancar un video CON sonido si no viene de un toque, y el video se
// quedaba parado esperando. Ahora: se intenta con sonido; si Safari lo
// bloquea, arranca igual sin sonido (la cornetita sigue para activarlo).
useEffect(() => {
  if (!activeRealmIntro) return;
  const v = realmIntroVideoRef.current;
  if (!v) return;
  v.muted = realmIntroMuted;
  // 4 dic 2026 — premortem: la capa del video tapa el tablero y solo se
  // cerraba al TERMINAR el video. Si no arranca (iPhone en modo de bajo
  // consumo no reproduce solo ni un video mudo), no carga (mala red) o se
  // queda atascado, el jugador quedaba atrapado delante de un video negro.
  // Ahora: si no hay forma de arrancarlo, se cierra; y un vigilante cierra
  // la capa si el video deja de avanzar 8 s seguidos.
  const close = () => setActiveRealmIntro((cur) => (cur === activeRealmIntro ? null : cur));
  v.play().catch(() => {
    v.muted = true;
    setRealmIntroMuted(true);
    v.play().catch(close);
  });
  let lastTime = -1;
  let stillSince = Date.now();
  const watchdog = window.setInterval(() => {
    if (v.currentTime !== lastTime) {
      lastTime = v.currentTime;
      stillSince = Date.now();
    } else if (Date.now() - stillSince > 8000) {
      close();
    }
  }, 1000);
  // Y se va bajando el video del Avatar siguiente, para que no tarde.
  const order = ["hungry_ghost", "hell", "animals", "humans", "asura", "deva"] as const;
  const i = order.findIndex((k) => REALM_INTRO_MAP[k] === activeRealmIntro);
  const next = i >= 0 ? order[i + 1] : undefined;
  if (next) void fetch(REALM_INTRO_MAP[next]).catch(() => {});
  return () => window.clearInterval(watchdog);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [activeRealmIntro]);
// El de Bruno, el primero, se baja ya al empezar.
useEffect(() => {
  const id = window.setTimeout(() => void fetch(REALM_INTRO_MAP.hungry_ghost).catch(() => {}), 4000);
  return () => window.clearTimeout(id);
}, []);
  const karmaRef = useRef<KarmaEngine | null>(null);
  // 2026-08-22: karmaSnap (el valor) solo se pasaba a GameShell, que
  // nunca lo declaró en Props ni lo leyó — se deja de leer ese slot;
  // setKarmaSnap sigue en uso real (ROLL, sincronización de Karma).
  const [, setKarmaSnap] = useState<any>(null);

  useEffect(() => {
    if (!karmaRef.current) {
      karmaRef.current = new KarmaEngine(["P1", "P2"]);
      setKarmaSnap(karmaRef.current.snapshot(0));
    }
  }, []);

  /** =========================
   *  Helpers
   *  ========================= */
 const selectedPos = useCallback(
  (player: "P1" | "P2") => {
    const selected = state.selectedPiece[player];

    const basePiece =
      state.pieces[player][selected as keyof typeof state.pieces.P1];

    if (basePiece) return basePiece.pos;

    const realmPiece =
      state.realmPieces[player]?.[
        selected as keyof typeof state.realmPieces.P1
      ];

    return realmPiece?.pos ?? 0;
  },
  [state.pieces, state.realmPieces, state.selectedPiece]
);

  // 2026-08-05: tres causas encontradas en orden. (1) Se creaba un
  // `new Audio(...)` nuevo en cada tirada sin guardar referencia —
  // corregido reusando un Audio persistente. (2) El archivo dice_roll.mp3
  // estaba casi en silencio (mean_volume ≈ -53dB) — renormalizado +20dB.
  // (3) Con logs de diagnóstico confirmamos que play() SIEMPRE resuelve
  // OK (sin error), pero el usuario reportó que igual "a veces no suena"
  // — es el problema clásico de reusar UN SOLO elemento Audio para un
  // efecto corto que se dispara repetido: si un play() nuevo llega antes
  // de que el anterior se asiente del todo, el navegador a veces lo
  // silencia sin avisar. Fix: pool de varios Audio en rotación, patrón
  // estándar para SFX cortos y repetidos.
  // Desbloquear contexto de audio en iOS/móvil en el primer toque
  //
  // 2026-08-23: mismo ajuste que en GameShell (ver ese comentario) — se
  // saca 'touchstart' y se deja solo 'click', por higiene: cualquier
  // listener global en 'touchstart' es candidato a competir con el click
  // real del usuario en algunos navegadores. No es la causa confirmada
  // del botón "TAP TO START" que no respondía, pero es el mismo patrón
  // de riesgo y no cuesta nada sacarlo también.
  React.useEffect(() => {
    const unlockAudio = () => {
      const silence = new Audio();
      silence.play().catch(() => {});
      document.removeEventListener("click", unlockAudio);
    };
    document.addEventListener("click", unlockAudio, { once: true });
  }, []);

  const DICE_AUDIO_POOL_SIZE = 4;
  const diceAudioPoolWhiteRef = useRef<HTMLAudioElement[]>([]);
  const diceAudioPoolBlackRef = useRef<HTMLAudioElement[]>([]);
  const diceAudioPoolIndexRef = useRef(0);
  // 2026-08-24 — Federico reportó "el sonido de los dados blancos no
  // suena" jugando una partida real. Medido con ffmpeg (volumedetect):
  // dice_roll.mp3 (blanco/P1) tenía un pico real de apenas -7.0dB
  // contra -4.5dB de blackdice-rolling.mp3 (negro/P2) — no estaba
  // silencioso (no es el mismo caso que capture_white.mp3 v22), pero
  // sí bastante más flojo que el negro al lado del cual se compara
  // todo el rato. Se renormalizaron ambos archivos en el propio
  // asset (+6dB blanco, +3.5dB negro — mismo pico final ≈ -1.4dB los
  // dos, ver src/assets/sounds/) y se sube el volumen JS a 1.0 (tope)
  // para aprovechar ese margen.
  useEffect(() => {
    const makePool = (src: string) =>
      Array.from({ length: DICE_AUDIO_POOL_SIZE }, () => {
        const a = new Audio(src);
        a.volume = 1.0;
        return a;
      });
    diceAudioPoolWhiteRef.current = makePool(diceRollSound);
    diceAudioPoolBlackRef.current = makePool(diceRollSoundBlack);
  }, []);

  const playDiceSound = useCallback((player: "P1" | "P2") => {
    const pool =
      player === "P1"
        ? diceAudioPoolWhiteRef.current
        : diceAudioPoolBlackRef.current;
    if (!pool.length) return;
    const audio = pool[diceAudioPoolIndexRef.current % pool.length];
    diceAudioPoolIndexRef.current =
      (diceAudioPoolIndexRef.current + 1) % pool.length;
    try {
      audio.currentTime = 0;
    } catch (err) {
      console.warn("Dice sound currentTime reset failed:", err);
    }
    audio.play().catch((err) => {
      console.warn("Dice sound failed:", err);
    });
  }, []);

  /** =========================
   *  Supabase session
   *  ========================= */
  const [session, setSession] = useState<
    Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]
  >(null);

  const [, setProfile] = useState<any>(null);

  /** =========================
   *  Multiplayer state
   *  ========================= */
  const [gameMode, setGameMode] = useState<"lobby" | "local" | "multiplayer">("lobby");
  // PLAY WITH BUDDHA (30 sept 2026): modo principiante. Es una partida
  // local normal (hot-seat); lo único que cambia es que el tablero
  // ilumina qué se puede tocar. Vive fuera de GameState a propósito:
  // GameState se sincroniza entero a Supabase y se reinicia en RESET, y
  // nada de la ayuda debe viajar ni alterar las reglas.
  const [beginnerMode, setBeginnerMode] = useState(false);
  // 15 nov 2026 — en JUEGA CON BUDDHA, Buddha (bot) juega las negras.
  // 5 dic 2026 — Federico: sin niveles de dificultad. Un único Buddha que
  // juega razonablemente bien (bot V2, nivel interno "normal"): el azar ya
  // pone la incertidumbre. Los demás niveles quedan solo para simulaciones.
  const botLevel: BotLevel = "normal";
  // true solo mientras el propio bot dispara una acción (ver onBotAct):
  // así los clics humanos en el turno de Buddha no hacen nada.
  // 16 nov 2026 — "Ayudas" (lecciones, pulsos, instrucciones del Buda Azul).
  const [helpsOff, setHelpsOffState] = useState<boolean>(() => loadHelpsOff());
  const setHelpsOff = (off: boolean) => {
    setHelpsOffState(off);
    saveHelpsOff(off);
  };
  const botActingRef = React.useRef(false);
  const botPlayer: "P1" | "P2" | null =
    beginnerMode && gameMode === "local" ? "P2" : null;
  // ¿Es turno de Buddha y quien llama NO es el bot? Entonces se ignora.
  // 20 nov 2026 — quién pulsa: a distancia, el dueño de este aparato; en
  // la misma pantalla (o con Buddha), quien tiene el turno.
  const actingPlayer = (): "P1" | "P2" =>
    gameMode === "multiplayer" && myRole ? myRole : state.turn;
  const botBlocks = () =>
    botPlayer !== null && state.turn === botPlayer && !botActingRef.current;
  // 3 oct 2026 — pedido de Federico: JUEGA CON BUDDHA (y el local) son
  // libres, sin correo. El correo solo se pide para jugar en línea con
  // otra persona: showLogin abre la pantalla de login desde el lobby.
  const [showLogin, setShowLogin] = useState(false);
  // 4 oct 2026 — modo de prueba de Federico: añadir ?saltos a la
  // dirección muestra botones para saltar a cada Avatar (partidas locales).
  // 20 nov 2026 — se recuerda en este aparato: basta abrir una vez con
  // ?saltos; ?saltos=no lo apaga. Nunca en partidas a distancia (ver abajo).
  const [testerSkips, setTesterSkips] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const q = new URLSearchParams(window.location.search).get("saltos");
    try {
      if (q === "no") {
        localStorage.removeItem("sg.tester");
        return false;
      }
      if (q !== null) {
        localStorage.setItem("sg.tester", "1");
        return true;
      }
      return localStorage.getItem("sg.tester") === "1";
    } catch {
      return q !== null && q !== "no";
    }
  });
  // 23 nov 2026 — 5 toques sobre el nombre del juego en el menú (para la
  // app de la pantalla de inicio, donde no se puede escribir ?saltos).
  const toggleTester = () => {
    setTesterSkips((on) => {
      const next = !on;
      try {
        if (next) localStorage.setItem("sg.tester", "1");
        else localStorage.removeItem("sg.tester");
      } catch {
        // dura hasta cerrar la app
      }
      return next;
    });
  };
  // Modo de pruebas: saltar videos y carteles (se recuerda en el aparato).
  const [testerQuiet, setTesterQuietState] = useState<boolean>(() => {
    try {
      return localStorage.getItem("sg.testerQuiet") === "1";
    } catch {
      return false;
    }
  });
  const setTesterQuiet = (on: boolean) => {
    setTesterQuietState(on);
    try {
      localStorage.setItem("sg.testerQuiet", on ? "1" : "0");
    } catch {
      // dura hasta recargar
    }
  };

  // 5 dic 2026 — premortem «que fluya»: sin vídeos de Avatar durante la
  // partida y Bruno en el tablero desde el primer lance, con el reloj de
  // nacimientos acelerado (FLOW_PACE). Los vídeos NO se borran: quedan
  // para el tráiler. ?flujo=no vuelve a la experiencia de antes.
  const flowMode = (() => {
    try {
      return new URLSearchParams(window.location.search).get("flujo") !== "no";
    } catch {
      return true;
    }
  })();
  // 5 dic 2026, tarde — premortem «perdonar»: tres versiones jugables del
  // Round Dharma 777, solo en partidas locales de esta rama (main no tiene
  // esta acción):
  //   (por defecto) libre    — perdonar a un rival en cualquier reino
  //   ?perdon=origen         — en Humanos o en el reino de origen del perdonado
  //   ?perdon=clasico        — regla actual: solo en Humanos
  const forgiveMode = (() => {
    try {
      const v = new URLSearchParams(window.location.search).get("perdon");
      return v === "clasico" || v === "origen" ? v : "libre";
    } catch {
      return "libre";
    }
  })();
  // 6 dic 2026 (noche) — ?ultimo=nidanas: «el último apego» (variante
  // B + D3 solo en 5/6 de las simulaciones). En 5/6 el 666 dura 6 turnos y
  // vale cualquier captura, y se pueden entregar 3 Nidanas por el loto del
  // último Avatar (FinalAttachment.tsx lo explica). Sin ?perdon, usa origen.
  const lastAttachment = (() => {
    try {
      return new URLSearchParams(window.location.search).get("ultimo") === "nidanas";
    } catch {
      return false;
    }
  })();
  const forgiveExplicit = (() => {
    try {
      return new URLSearchParams(window.location.search).has("perdon");
    } catch {
      return false;
    }
  })();
  useEffect(() => {
    if (gameMode !== "local" || resumedRef.current) return;
    const mode = lastAttachment && !forgiveExplicit ? "origen" : forgiveMode;
    const base =
      mode === "libre"
        ? { d777AnyRealm: true }
        : mode === "origen"
          ? { d777HomeRealm: true }
          : undefined;
    dispatchBase({
      type: "SET_RULE_VARIANTS",
      variants: lastAttachment
        ? { ...base, final666: true, nidanaRedeem: 3, nidanaRedeemAt5Only: true }
        : base,
    } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, genesisResetSeq]);
  // 11 dic 2026 — sistema temporal (src/game/time): para experimentar con
  // reloj antes de que lo decida Samsara Matrix. Solo partidas locales.
  //   ?reloj=45      → 45 s por decisión (tirar o mover), con aviso
  //   ?relojbhs=60   → 60 s por visita a la Big Head School, con aviso
  //   ?cinta=bruno   → 30 s por decisión aunque no se escriba ?reloj
  // Sin parámetros no hay ningún límite. Nunca penaliza: solo muestra el
  // indicador y lo anota en la huella del Vestigium.
  const timeOverrides = (() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const secs = (k: string) => {
        const n = Number(q.get(k));
        return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) : null;
      };
      // 20 dic 2026 — Federico: en la cinta negra el reloj sale siempre, 30 s
      // por decisión (?reloj=N lo cambia).
      const turn = secs("reloj") ?? (q.get("cinta")?.startsWith("bruno") || q.get("cinta")?.startsWith("margot") || q.get("cinta") === "oriol" ? 30_000 : null);
      const bhs = secs("relojbhs");
      if (turn === null && bhs === null) return undefined;
      return {
        ...(turn !== null ? { turnBudgetMs: turn, onTurnExpire: "notify" as const } : {}),
        ...(bhs !== null ? { contexts: { bigHeadSchool: { budgetMs: bhs, onExpire: "notify" as const } } } : {}),
      };
    } catch {
      return undefined;
    }
  })();
  useEffect(() => {
    if (gameMode !== "local" || !timeOverrides || resumedRef.current) return;
    dispatchBase({ type: "SET_TIME_CONFIG", config: timeOverrides } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, genesisResetSeq]);
  useEffect(() => {
    if (!flowMode || gameMode !== "local" || resumedRef.current) return;
    dispatchBase({ type: "SET_FLOW_START", pace: FLOW_PACE } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, genesisResetSeq]);
  // 19 dic 2026 — Samsara Matrix, cinta negra jugable (solo partidas
  // locales de premortem; Flechazo y main no lo ven):
  //   ?cinta=bruno → Bruno contra Bruno con el impulso del Cochino y el Rayo
  //   ?cinta=bruno-margot → tú Bruno contra Buddha-Margot
  // Va DESPUÉS de SET_FLOW_START: reemplaza el arranque por la cueva.
  const beltMode = (() => {
    try {
      const v = new URLSearchParams(window.location.search).get("cinta");
      // 20 dic 2026 — Federico: un solo enlace. ?cinta=bruno = impulso del
      // Cochino + El Rayo de Bruno. Los enlaces viejos (bruno-cochino,
      // bruno-rayo, bruno-cochino-rayo) llevan a lo mismo. Las variantes de
      // control siguen en las simulaciones (src/dev/sim/belts.sim.test.ts).
      // 22 dic 2026 — ?cinta=bruno-margot: tú Bruno (completo) contra Buddha-Margot.
      if (v === "bruno-margot") return "bruno-margot";
      // 23 dic 2026 — ?cinta=margot-bruno: tú Margot contra Buddha-Bruno (completo).
      if (v === "margot-bruno") return "margot-bruno";
      // 23 dic 2026 — ?cinta=margot: Margot contra Margot, sin cambiar reglas.
      if (v === "margot" || v === "margot-margot") return "margot";
      // 28 dic 2026 — ?cinta=oriol: Oriol contra Oriol (tú contra Buddha), sistema
      // completo, salida por Humanos con loto; su Bruno interior conserva el retroceso.
      if (v === "oriol") return "oriol";
      return v && v.startsWith("bruno") ? "bruno" : null;
    } catch {
      return null;
    }
  })();
  useEffect(() => {
    if (!beltMode || gameMode !== "local" || resumedRef.current) return;
    // 27 dic 2026 — ?retro=1: el Cochino de la cinta negra también retrocede
    // con el dado menor (sin Rayo), y en la cinta morada lo conserva su Bruno
    // (Homo Holográfico). Es la variante que salió más equilibrada en las
    // simulaciones. Sin el parámetro, nada cambia.
    let retro = false;
    try {
      retro = new URLSearchParams(window.location.search).get("retro") === "1";
    } catch {
      /* sin URL */
    }
    const prof = retro
      ? { ...BELTS.bruno, impulses: ["PIG" as const], lightning: false, venomBackward: { pig: ["MIN" as const] } }
      : { ...BELTS.bruno, impulses: ["PIG" as const], lightning: true };
    const retroM = (m: typeof BELTS.margot) =>
      retro ? { ...m, venomBackward: { pig: ["MIN" as const] }, backwardAvatars: ["hungry_ghost" as const] } : m;
    const rival = beltMode === "bruno-margot" ? retroM(BELTS.margot) : prof;
    // 25 dic 2026 — ?dados=cochino (Cochino solo A o B) o ?dados=serpiente
    // (Serpiente solo A+B): variante de Margot para jugar a mano. Se aplica a
    // toda Margot de la partida (tuya y de Buddha). Sin el parámetro, nada cambia.
    let margot = BELTS.margot;
    try {
      const d = MARGOT_DICE[new URLSearchParams(window.location.search).get("dados") ?? ""];
      if (d) margot = { ...BELTS.margot, venomDice: d };
      margot = retroM(margot);
    } catch {
      /* sin URL: la cinta tal cual */
    }
    const rivalM = beltMode === "bruno-margot" ? margot : rival;
    void retroM;
    const oriolHB = { ...BELTS.oriol, venomBackward: { pig: ["MIN" as const] }, backwardAvatars: ["hungry_ghost" as const] };
    const profiles =
      beltMode === "oriol"
        ? { P1: oriolHB, P2: oriolHB }
        : beltMode === "margot-bruno"
        ? { P1: margot, P2: prof }
        : beltMode === "margot"
          ? { P1: margot, P2: margot }
          : { P1: prof, P2: rivalM };
    dispatchBase({ type: "SET_BELT_GAME", profiles } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, genesisResetSeq]);
  // 3 oct 2026 — el reducer necesita saber si la partida es de tutorial
  // (Bruno llega antes). Se sincroniza al elegir el modo y en cada reinicio.
  useEffect(() => {
    if (resumedRef.current) return;
    dispatchBase({ type: "SET_TUTORIAL_MODE", on: beginnerMode } as never);
  }, [beginnerMode, genesisResetSeq]);
  // 6 dic 2026 — premortem: al empezar cada partida, presentación de los
  // seis Avatares alrededor de la rueda sideral (AvatarParade). Con el
  // modo «que fluya» Bruno ya está en el tablero desde el primer lance,
  // así que justo después entra él (y su video/presentación no se repite).
  useEffect(() => {
    if (!USE_AVATAR_PARADE || gameMode === "lobby") return;
    if (testerSkips && testerQuiet && gameMode !== "multiplayer") return;
    if (state.globalRollCount > 0) return; // partida ya empezada (recarga)
    pushParade(null, []);
    // 28 dic 2026 — Federico: «en vez de entrar solo Bruno, que entre la
    // ficha redonda con la cara del Avatar de cada uno, según la partida»
    // (Oriol contra Oriol → dos Oriol; Bruno contra Margot → esos dos).
    const BELT_REALM: Record<string, ParadeRealm> = { bruno: "hungry_ghost", margot: "hell", oriol: "animals" };
    const pair: Record<string, [string, string]> = {
      bruno: ["bruno", "bruno"],
      "bruno-margot": ["bruno", "margot"],
      "margot-bruno": ["margot", "bruno"],
      margot: ["margot", "margot"],
      oriol: ["oriol", "oriol"],
    };
    if (beltMode && gameMode === "local" && pair[beltMode]) {
      const [b1, b2] = pair[beltMode];
      playedRealmIntrosRef.current["hungry_ghost"] = true;
      pushParade(null, [], [
        { realm: BELT_REALM[b1], player: "P1" },
        { realm: BELT_REALM[b2], player: "P2" },
      ]);
    } else if (flowMode && gameMode === "local") {
      playedRealmIntrosRef.current["hungry_ghost"] = true;
      pushParade("hungry_ghost", []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, genesisResetSeq]);
  /** =========================
   *  30 dic 2026 — Fase 2: abrir, recuperar y cerrar caminos contra Buddha
   *  ========================= */
  // El camino es el de la cinta del jugador humano; el rival y las variantes
  // van en `config`, para avisar antes de sustituir uno distinto.
  const pathName = beltMode === null ? "flechazo" : beltMode.split("-")[0];
  const pathConfig = (() => {
    const q = new URLSearchParams(window.location.search);
    const v = (k: string) => q.get(k) ?? "";
    return [beltMode ?? "flechazo", v("retro"), v("dados"), v("perdon"), v("ultimo"), v("flujo")].join("|");
  })();
  const startPath = (path: string | null, lease = "") => {
    pathRef.current = { ...noPath(), path, lease, config: pathConfig };
    resumedRef.current = false;
    setRestoredSide(null);
    setPathSaved(path !== null);
    // 3 oct 2026 — Federico: "no están saliendo los carteles". Cada partida
    // nueva con Buddha empieza con las lecciones desde cero.
    resetSeenLessons();
    setBeginnerMode(true);
    setGameMode("local");
  };
  const resumePath = (path: string, saved: SavedGame, lease: string) => {
    const s = revive(saved);
    pathRef.current = { ...noPath(), path, lease, config: saved.config, rev: saved.rev };
    resumedRef.current = true;
    setRestoredSide(saved.side);
    setPathSaved(true);
    // Lo que ya se vio en esta partida no se vuelve a presentar.
    setParadeQueue([]);
    setActiveRealmIntro(null);
    playedRealmIntrosRef.current = {};
    for (const k of PARADE_ORDER) {
      if (s.realmPieces.P1?.[k]?.unlocked || s.realmPieces.P2?.[k]?.unlocked) playedRealmIntrosRef.current[k] = true;
    }
    lastAnimatedNidanaTurnRef.current = s.lastNidanaAtTurn;
    prevBoardNidanasRef.current = s.boardNidanas;
    prevAvatarNidanaRef.current = s.avatarNidana;
    prevPhaseRef.current = s.phase;
    setRollsCount(s.globalRollCount);
    queue.adopt(s);
    setGenesisResetSeq((n) => n + 1);
    setBeginnerMode(true);
    setGameMode("local");
  };
  const leaveToLobby = () => {
    void keepSide();
    pathRef.current = noPath();
    resumedRef.current = false;
    setRestoredSide(null);
    setPathSaved(false);
    setNotice(null);
    setGameMode("lobby");
    dispatch({ type: "RESET" });
  };
  /**
   * El Nirvana. La jugada ganadora ya está guardada; falta cerrar el camino. Si
   * no se puede, no se anota en ningún otro sitio (F2-02): el estado ganador
   * espera en su camino y se reintenta, aquí o al volver a abrirlo.
   */
  const finishGame = (c: Completion) => {
    const p = pathRef.current;
    const saved = p.path !== null && p.skip !== c.v.gameId;
    p.skip = c.v.gameId; // lo que venga después (cerrar carteles…) ya no se guarda
    if (!saved) {
      void completeLoose(vault, c);
      return;
    }
    const path = p.path!;
    const lease = p.lease;
    const next = makeGameId();
    let running: Promise<void> | null = null;
    const finish = () =>
      (running ??= completePath(vault, c, path, lease, next)
        .then(() => {
          p.lease = next;
          p.finish = null;
        })
        .finally(() => {
          running = null;
        }));
    p.finish = finish;
    const retry = (waits: number[]) =>
      void finish().catch((e) => {
        diagPush("save", String(e));
        if (e instanceof PathConflict) p.finish = null; // lo cierra quien lo tomó
        else if (waits.length && p.finish === finish) window.setTimeout(() => p.finish === finish && retry(waits.slice(1)), waits[0]);
      });
    retry([1_000, 5_000, 30_000, 120_000]);
  };
  const openingRef = useRef(false);
  const openBuddha = async () => {
    if (openingRef.current) return;
    openingRef.current = true;
    try {
      const r = await openPath(vault, pathName, makeGameId());
      if (r.kind === "none") startPath(pathName, r.lease);
      else if (r.kind === "unreadable") setNotice({ kind: "unreadable", lease: r.lease });
      else if (r.game.config !== pathConfig) setNotice({ kind: "occupied", game: r.game, lease: r.lease });
      else resumePath(pathName, r.game, r.lease);
    } catch (e) {
      diagPush("save", String(e));
      setNotice({ kind: "noSave" });
    } finally {
      openingRef.current = false;
    }
  };
  /** Comenzar otro: se retira el anterior y, confirmado, se empieza. */
  const replacePath = async () => {
    const lease = makeGameId();
    try {
      await retirePath(vault, pathName, notice?.lease ?? null, lease);
    } catch (e) {
      diagPush("save", String(e));
      // Otra ventana lo tomó entretanto: se vuelve a mirar qué hay.
      if (e instanceof PathConflict) setNotice(null);
      return; // si no, el aviso sigue abierto: no se ha borrado nada
    }
    setNotice(null);
    startPath(pathName, lease);
  };
  /** «Seguir sin guardar»: solo si consta que el guardado anterior ya no existe. */
  const goUnsaved = async () => {
    const p = pathRef.current;
    if (!p.path) return;
    const next = makeGameId();
    try {
      // Una victoria sin cerrar no se retira: primero se cierra.
      if (p.finish) await p.finish();
      await retirePath(vault, p.path, p.lease, next);
    } catch (e) {
      diagPush("save", String(e));
      // F2-01: si el camino ya no es nuestro, no se borra ni se sigue aquí.
      setNotice({ kind: e instanceof PathConflict ? "elsewhere" : "failedHard" });
      return;
    }
    p.lease = next;
    p.skip = queue.current().gameId;
    setPathSaved(false);
    setNotice(null);
    queue.retry();
  };
  const noticePrimary = () => {
    if (!notice) return;
    if (notice.kind === "failed" || notice.kind === "failedHard") {
      setNotice(null);
      queue.retry();
    } else if (notice.kind === "elsewhere") {
      const path = pathRef.current.path ?? pathName;
      void openPath(vault, path, makeGameId()).then(
        (r) => {
          setNotice(null);
          if (r.kind === "ok") resumePath(path, r.game, r.lease);
          else leaveToLobby();
        },
        () => setNotice({ kind: "elsewhere" })
      );
    } else if (notice.kind === "unreadable") {
      setNotice(null);
    } else if (notice.kind === "occupied" && notice.game) {
      setNotice(null);
      resumePath(pathName, notice.game, notice.lease!);
    } else if (notice.kind === "noSave") {
      setNotice(null);
      startPath(null);
    }
  };
  const noticeSecondary =
    notice?.kind === "failed"
      ? () => void goUnsaved()
      : notice?.kind === "elsewhere"
        ? () => leaveToLobby()
        : notice?.kind === "unreadable" || notice?.kind === "occupied"
          ? () => void replacePath()
          : undefined;
  const side = useMemo(() => ({ restored: restoredSide, collect: sideCollect }), [restoredSide]);

  // 20 nov 2026 — ANTIZOMBIES: la PRIMERA visita en este aparato entra
  // directo a JUEGA CON BUDDHA después de la bienvenida, sin pasar por el
  // lobby. Las siguientes visitas (y quien llega con una invitación ?partida)
  // ven el lobby como siempre.
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).has("partida")) return;
      if (localStorage.getItem("sg.visited")) return;
      localStorage.setItem("sg.visited", "1");
    } catch {
      return;
    }
    void openBuddha();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [multiplayerGame, setMultiplayerGame] = useState<Game | null>(null);
  const [myRole, setMyRole] = useState<"P1" | "P2" | null>(null);
  const [lobbyCode, setLobbyCode] = useState<string | null>(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [lobbyLoading, setLobbyLoading] = useState(false);
  const isReceivingFromRealtime = useRef(false);
  const lastSyncedVersion = useRef<number>(-1);
  // 2026-09-11 -- rediseno del sync multiplayer (ver useEffect de push
  // mas abajo para el porque). lastPushedState sigue por REFERENCIA el
  // ultimo `state` que ya sabemos reflejado en el servidor (sea porque
  // lo pusheamos con exito, sea porque lo acabamos de recibir por
  // Realtime); syncInFlight evita mandar dos updateGameState en
  // paralelo; latestStateRef le da a pushLoop acceso al `state` mas
  // reciente sin depender de un closure viejo.
  const lastPushedState = useRef<typeof state | null>(null);
  const syncInFlight = useRef(false);
  const latestStateRef = useRef(state);

  // 9 dic 2026 — antes, cada inicio de sesión hacía upsert de
  // display_name = parte del correo antes de la @. Eso (1) borraba en cada
  // sesión cualquier nombre que el jugador hubiera elegido y (2) guardaba
  // un trozo de su correo como nombre. Ahora solo se crea la fila si no
  // existe, sin nombre: el jugador lo elegirá cuando exista esa opción, y
  // nada pide datos antes de la primera partida. Los perfiles ya eran
  // privados en la base de datos (RLS: cada uno solo lee el suyo).
  const ensureOwnProfile = async (userId: string) => {
    await supabase
      .from("profiles")
      .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
  };

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      const sess = data.session;
      setSession(sess);

      if (sess?.user) {
        await ensureOwnProfile(sess.user.id);

        const { data: p } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", sess.user.id)
          .single();

        setProfile(p ?? null);
      } else {
        setProfile(null);
      }
    };

    init();

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, sess) => {
      setSession(sess);

      if (sess?.user) {
        await ensureOwnProfile(sess.user.id);

        const { data: p } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", sess.user.id)
          .single();

        setProfile(p ?? null);
      } else {
        setProfile(null);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  /** =========================
   *  RunExport local
   *  ========================= */
  const runExportRef = useRef<RunExport | null>(null);

  const ensureRunExport = useCallback(() => {
    if (runExportRef.current) return runExportRef.current;

    const newRun: RunExport = {
      version: "runexport_v1",
      runId: makeGameId(),
      startedAt: Date.now(),
      finishedAt: null,
      meta: { trackSize: state.trackSize },
      events: [],
    };

    runExportRef.current = newRun;
    return newRun;
  }, [state.trackSize]);

  const pushExportEvent = useCallback(
    (ev: ExportEvent) => {
      const run = ensureRunExport();
      run.events.push(ev);

      if (run.events.length > 2000) {
        run.events = run.events.slice(-2000);
      }
    },
    [ensureRunExport]
  );

  const resetRunExport = useCallback(() => {
    runExportRef.current = null;
  }, []);

  /** =========================
   *  Export: roll
   *  ========================= */
  useEffect(() => {
    if (state.phase !== "rolled") return;
    if (!state.rollOptions) return;

    const [a, b] = state.rollOptions;

    pushExportEvent({
      type: "roll",
      at: Date.now(),
      turn: state.turn,
      turnIndex: state.turnIndex,
      cycleIndex: state.cycleIndex,
      level: state.level,
      a,
      b,
      sum: a + b,
      pos: { P1: selectedPos("P1"), P2: selectedPos("P2") },
      captures: { P1: state.captures.P1, P2: state.captures.P2 },
    });
  }, [
    state.phase,
    state.rollOptions,
    state.turn,
    state.turnIndex,
    state.cycleIndex,
    state.level,
    state.captures,
    pushExportEvent,
    selectedPos,
  ]);
useEffect(() => {
  const realmKey = state.realmAscension?.realmKey as
    | keyof typeof REALM_INTRO_MAP
    | undefined;

  const player = state.realmAscension?.player;

  console.log("REALM ASCENSION:", state.realmAscension);

  if (!realmKey || !player) return;

  // v12 (10 agosto 2026) — generalizado a los seis Avatares: el video de
  // cada Avatar se reproduce UNA SOLA VEZ para toda la partida, sin
  // importar cuál jugador llegue primero. Antes solo Bruno tenía esta
  // regla (v9); Federico confirmó que quiere el mismo patrón para el
  // resto: video una vez para quien llega primero, y solo aplausos/
  // fuegos artificiales (otro useEffect, sin relación) para el segundo
  // jugador — sin repetir el video. La ficha de CADA jugador se sigue
  // creando de forma independiente cuando ese jugador individualmente
  // alcanza la etapa (Orchestrator/reducer, sin cambios) — esto solo
  // afecta cuántas veces se ve el video.
  const introId = realmKey;


  if (playedRealmIntrosRef.current[introId]) return;
  // Modo de pruebas silencioso: sin videos de Avatar.
  if ((flowMode && !USE_AVATAR_PARADE) || (testerSkips && testerQuiet && gameMode !== "multiplayer")) {
    playedRealmIntrosRef.current[introId] = true;
    return;
  }

  const introSrc = REALM_INTRO_MAP[realmKey];

  if (!introSrc) return;

  playedRealmIntrosRef.current[introId] = true;

  // 2026-08-05: antes esperaba 2200ms (para dejar sonar fireworks/medalla
  // primero) y arrancaba muted=true, exigiendo un tap manual para
  // escuchar el video. fireworks/cheering (más arriba, mismo archivo) SÍ
  // logran sonido automático porque se disparan desde un useEffect sin
  // demora artificial — probamos aquí lo mismo: bajamos el delay (deja
  // algo de aire para la fanfarria) y arrancamos con muted=false directo.
  // Si el navegador igual lo bloquea, el video se ve pero sin audio hasta
  // el tap en el botón (que sigue ahí como respaldo) — no hay forma
  // 100% confiable de saltarse esa política del navegador.
  // 3 oct 2026 — PLAY WITH BUDDHA, pedido de Federico: antes del video
  // de Bruno, Buddha dice cuánto tiempo pasó ("más de dos millones y
  // medio de años..."). Con 800 ms el video lo tapaba enseguida y no se
  // alcanzaba a leer: en el modo principiante, Bruno espera unos
  // segundos con el cartel en pantalla antes de arrancar.
  // 20 nov 2026 — sin los 9 s fijos de antes para Bruno: ahora espera al
  // cartel y a la voz (ver más abajo). 800 ms de aire para la fanfarria.
  const introDelayMs = 800;
  const startIntro = () => {
    setVideoPending(false);
    if (USE_AVATAR_PARADE) {
      const alreadyIn = PARADE_ORDER.filter(
        (k) => k !== realmKey && playedRealmIntrosRef.current[k]
      );
      pushParade(realmKey as ParadeRealm, alreadyIn);
      return;
    }
    setRealmIntroMuted(false);
    setActiveRealmIntro(introSrc);
  };
  // 20 nov 2026 — Federico: los videos de Bruno y Margot cortaban a Buddha
  // a media frase. Nada de suponer cuánto tarda la voz (cada dispositivo
  // y cada voz van a su ritmo): TODOS los videos de Avatar esperan a que
  // el narrador lleve un momento callado (máximo 60 s, por si algo falla).
  // Bruno en JUEGA CON BUDDHA, además, espera antes a que salga el cartel
  // de su llegada ("más de dos millones y medio de años..."): ese cartel
  // tiene que verse antes del video.
  const brunoFirst = beginnerMode && !helpsOff && realmKey === "hungry_ghost";
  const startedAt = Date.now();
  const timedOut = () => Date.now() - startedAt > 60_000;
  let quietSince = 0;
  const waitVoice = () => {
    if (isNarrating()) quietSince = 0;
    else quietSince = quietSince || Date.now();
    if ((quietSince && Date.now() - quietSince >= 800) || timedOut()) startIntro();
    else window.setTimeout(waitVoice, 300);
  };
  const waitBrunoEra = () => {
    if (isBrunoEraDone() || timedOut()) {
      setVideoPending(true);
      waitVoice();
    } else window.setTimeout(waitBrunoEra, 400);
  };
  window.setTimeout(() => {
    if (brunoFirst) waitBrunoEra();
    else {
      setVideoPending(true);
      waitVoice();
    }
  }, introDelayMs);

}, [state.realmAscension]);

  /** =========================
   *  Export + Karma ingest: move
   *  ========================= */
  useEffect(() => {
    if (!state.lastMove) return;

    const lm = state.lastMove;
    const turnIndex = lm.turnIndex ?? 0;

    const snap1 = karmaRef.current?.ingest({
      id: `move_${turnIndex}_${lm.player}_${lm.fromPos}_${lm.toPos}`,
      t: lm.at ?? Date.now(),
      turn: turnIndex,
      actor: lm.player,
      type: "MOVE",
      moveKey: `CHOICE:${lm.choice}|VAL:${lm.chosenValue}`,
      posKey: `${lm.fromPos}->${lm.toPos}`,
      realm: lm.toRealm,
      intensity: 0.2,
      reactionDelayMs: 2000,
    });

    let snap2 = snap1;
    if (lm.didCapture) {
      const target = lm.player === "P1" ? "P2" : "P1";
      snap2 = karmaRef.current?.ingest({
        id: `cap_${turnIndex}_${lm.player}_vs_${target}_${lm.toPos}`,
        t: (lm.at ?? Date.now()) + 1,
        turn: turnIndex,
        actor: lm.player,
        target,
        type: "CAPTURE",
        moveKey: `CAPTURE@${lm.toPos}`,
        posKey: `${lm.toPos}`,
        realm: lm.toRealm,
        intensity: 1.0,
        reactionDelayMs: 600,
      });
    }

    if (snap2) setKarmaSnap(snap2);

    pushExportEvent({
      type: "move",
      at: lm.at,
      player: lm.player,
      pieceKind: lm.pieceKind ?? null,
      turnIndex: lm.turnIndex,
      cycleIndex: lm.cycleIndex,
      level: lm.level,
      choice: lm.choice,
      chosenValue: lm.chosenValue,
      fromPos: lm.fromPos,
      toPos: lm.toPos,
      didCapture: lm.didCapture,
      capturedPieceKind: lm.capturedPieceKind ?? null,
      fromRealm: lm.fromRealm,
      toRealm: lm.toRealm,
      pos: { P1: selectedPos("P1"), P2: selectedPos("P2") },
      captures: { P1: state.captures.P1, P2: state.captures.P2 },
    });
  }, [state.lastMove, state.captures, pushExportEvent, selectedPos]);

  // 2026-08-22: debugPrintRunExport se borra — era una herramienta de
  // debug (imprime el RunExport en consola) que solo se invocaba vía
  // onExportRun={debugPrintRunExport} pasado a GameShell.tsx, pero
  // GameShell nunca declaró onExportRun en su Props ni la llamó desde
  // ningún botón — cero call sites reales, confirmado por grep, tanto
  // antes como después de este cleanup. ensureRunExport (la función
  // que sí se usa de verdad, línea ~443) queda intacta.

  /** =========================
   *  Vestigium
   *  ========================= */
  const [showVestigium, setShowVestigium] = useState(false);
  // 2026-08-22: mismo caso — rollsCount (el valor) solo se pasaba a
  // GameShell, que nunca lo declaró en Props ni lo leyó; setRollsCount
  // sigue en uso real más abajo.
  const [, setRollsCount] = useState(0);
  const prevPhaseRef = useRef<string>(state.phase);

  const [activeNidanaId, setActiveNidanaId] = useState<number | null>(null);
const [nidanaSide, setNidanaSide] = useState<"front" | "back">("front");
const [showNidana, setShowNidana] = useState(false);

const nidanaTimersRef = useRef<number[]>([]);

// v38 (13 agosto 2026) — a pedido de Federico/Chat: este disparador
// ya NO elige la Nidana al azar. Ahora solo reproduce la presentacion
// visual (moneda front/back + banner) para el "id" que le pasen — la
// decision de CUAL Nidana y CUANDO viene unicamente de
// state.currentNidana (Pattern Engine + cooldown, ver el useEffect
// mas abajo que la dispara). triggerNidanaCoin no decide nada, solo
// anima.
const triggerNidanaCoin = (id: number) => {
  nidanaTimersRef.current.forEach((t) => window.clearTimeout(t));
  nidanaTimersRef.current = [];

  setActiveNidanaId(id);

  // FASE 1: cara frontal
  setNidanaSide("front");
  setShowNidana(true);

  nidanaTimersRef.current.push(
    // se borra la cara
   window.setTimeout(() => {
  setShowNidana(false);
}, 2600),

window.setTimeout(() => {
  setNidanaSide("back");
  setShowNidana(true);
}, 3000),

window.setTimeout(() => {
  setShowNidana(false);
}, 5600)
  );
};

// v38 (13 agosto 2026) — UNICA fuente de verdad para "que Nidana
// aparece y cuando": state.currentNidana (Pattern Engine real +
// cooldown, calculado en reducer.ts). Este efecto solo REPRODUCE la
// presentacion visual existente (triggerNidanaCoin) cuando ese valor
// cambia por un evento nuevo de verdad.
//
// currentNidana NUNCA vuelve a null (ver reducer.ts: nextCurrentNidana
// = shouldShowNewNidana ? mappedNidana! : state.currentNidana) — se
// queda pegado en la ultima Nidana real hasta que otro evento lo
// reemplace. Por eso NO alcanza con mirar solo currentNidana en las
// dependencias del efecto: la MISMA Nidana puede repetirse mas
// adelante en la partida (ej. CRAVING dos veces, con cooldown de por
// medio) y ese caso no cambiaria el string, pero SI es una aparicion
// nueva. lastNidanaAtTurn (el turno exacto del ultimo evento real) es
// la señal correcta para detectar "esto es nuevo" — se compara contra
// un ref, no se dispara en cada render ni en cambios no relacionados.
const lastAnimatedNidanaTurnRef = useRef<number | null>(null);

// v39 (13 agosto 2026) — bug reportado por Federico: salio una Nidana
// EN MEDIO DE GENESIS, sin avatares todavia. El Pattern Engine
// (recordMove, reducer.ts) no tiene ningun gate de era — puede marcar
// state.currentNidana desde el primer movimiento de un Veneno, mucho
// antes de Oriol. Antes esto no se notaba porque la UNICA fuente
// visual (el viejo triggerNidanaCoin() al azar en onRoll) SI tenia su
// propio gate (shouldTriggerNidana, currentRealmStep >= 3) — pero ese
// gate nunca protegio a este efecto, que escucha state.currentNidana
// directo. No se toca el Pattern Engine ni el reducer (fuera del
// alcance acordado) — se agrega el mismo gate de "Oriol ya entro" que
// ya usa GameShell.tsx (oriolEntered, derivado de state.cosmicClock.era)
// solo del lado de la presentacion visual.
const ERA_ORDER_FOR_NIDANA = ["bruno", "margot", "oriol", "marino", "rufus", "whitman"] as const;
const oriolEnteredForNidana =
  ERA_ORDER_FOR_NIDANA.indexOf(
    state.cosmicClock.era as (typeof ERA_ORDER_FOR_NIDANA)[number]
  ) >= ERA_ORDER_FOR_NIDANA.indexOf("oriol");

useEffect(() => {
  if (!oriolEnteredForNidana) {
    // Antes de Oriol: no se anima nada, pero SI se sincroniza el ref
    // con el turno actual — asi ningun evento de Genesis queda
    // "pendiente" para dispararse de golpe apenas Oriol entre (eso
    // repetiria el bug de 12 agosto: "salta a una foto vieja con todo
    // el juego andando", esta vez con una Nidana vieja en vez de un
    // efecto viejo).
    lastAnimatedNidanaTurnRef.current = state.lastNidanaAtTurn;
    return;
  }
  if (!state.currentNidana) return;
  if (lastAnimatedNidanaTurnRef.current === state.lastNidanaAtTurn) return;

  lastAnimatedNidanaTurnRef.current = state.lastNidanaAtTurn;

  const id = NIDANA_LIST.indexOf(state.currentNidana) + 1;
  if (id < 1) return; // no deberia pasar, pero mejor no animar basura

  triggerNidanaCoin(id);
}, [oriolEnteredForNidana, state.currentNidana, state.lastNidanaAtTurn]);

// ===========================================================
// Paso 1 (26 agosto 2026) — Nidanas fisicas: reutiliza la MISMA
// moneda grande (triggerNidanaCoin, arriba) para anunciar la
// aparicion/recoleccion fisica en el tablero (state.boardNidanas /
// state.avatarNidana), pero como sistema separado del narrativo de
// arriba — decision explicita de Federico (26 agosto 2026): pueden
// coincidir en el mismo turno y mostrar Nidanas distintas, no se
// unifican. Sin gate de Oriol (oriolEnteredForNidana) a proposito:
// la aparicion fisica ya tiene su propio gate real en el reducer
// (los dos eventos que la disparan, avatar_sent_to_mara y
// realm_stuck, solo existen una vez que hay Avatares en juego).
//
// Los refs se inicializan con el valor ACTUAL de state (no con {})
// para que el primer render (o una partida multiplayer que carga con
// Nidanas fisicas ya en curso) no dispare la moneda por "aparecer" lo
// que en realidad ya estaba ahi desde antes.
const prevBoardNidanasRef = useRef(state.boardNidanas);
const prevAvatarNidanaRef = useRef(state.avatarNidana);

useEffect(() => {
  const prev = prevBoardNidanasRef.current;
  const current = state.boardNidanas;

  const spawnedNidana = findNewlySpawnedNidana(prev, current);

  prevBoardNidanasRef.current = current;
  if (!spawnedNidana) return;
  // 3 oct 2026 — en PLAY WITH BUDDHA las Nidanas del tablero están
  // ocultas antes de Bruno (Board.tsx); la moneda tampoco sale, para no
  // mostrar una foto grande sin nada en el tablero que la explique.
  if (beginnerMode && !state.brunoRevealed) return;

  const numericId = NIDANA_LIST.indexOf(spawnedNidana) + 1;
  if (numericId < 1) return;
  triggerNidanaCoin(numericId);
}, [state.boardNidanas, beginnerMode, state.brunoRevealed]);

useEffect(() => {
  const pickedUp = findNewlyCarriedNidana(
    prevAvatarNidanaRef.current,
    state.avatarNidana
  );

  prevAvatarNidanaRef.current = state.avatarNidana;
  if (!pickedUp) return;

  const numericId = NIDANA_LIST.indexOf(pickedUp) + 1;
  if (numericId < 1) return;
  triggerNidanaCoin(numericId);
}, [state.avatarNidana]);

  useEffect(() => {
    const prev = prevPhaseRef.current;
    const now = state.phase;

    if (prev === "rolled" && now !== "rolled") {
      setRollsCount((n) => {
        const next = n + 1;

        if (next % 30 === 0) {
          setShowVestigium(true);
          try {
            saveVestigium({
              rolls: next,
              level: state.level,
              turn: state.turn,
              pos: { P1: selectedPos("P1"), P2: selectedPos("P2") },
              captures: { P1: state.captures.P1, P2: state.captures.P2 },
            });
          } catch {}
        }

        return next;
      });
    }

    prevPhaseRef.current = now;
  }, [
    state.phase,
    state.level,
    state.turn,
    state.captures,
    state.pieces,
    state.selectedPiece,
    selectedPos,
  ]);

  useEffect(() => {
    if (!showVestigium) return;
    const t = window.setTimeout(() => setShowVestigium(false), 2600);
    return () => window.clearTimeout(t);
  }, [showVestigium]);

  /** =========================
   *  Karma ingest: roll (solo en memoria)
   *  =========================
   *  29 dic 2026 — Bloque 0, privacidad (hallazgo de Codex, decisión de
   *  Federico). Aquí se enviaba CADA tirada a Supabase (tablas runs y
   *  events) con el usuario y la hora exacta, también contra Buddha y sin
   *  consentimiento. Eliminado: ninguna jugada contra Buddha sale del
   *  navegador (ver src/lib/__tests__/privacy.test.ts). Lo que queda es la
   *  parte local que ya había.
   *  ========================= */
  useEffect(() => {
    if (!session?.user) return;
    if (state.phase !== "rolled") return;
    if (!state.rollOptions) return;

    const [ra, rb] = state.rollOptions;

    try {
      if (karmaRef.current) {
        const turnIndex = state.turnIndex ?? 0;
        const snap = karmaRef.current.ingest({
          id: `roll_${turnIndex}_${state.turn}_${ra}_${rb}`,
          t: Date.now(),
          turn: turnIndex,
          actor: state.turn,
          type: "SPECIAL",
          moveKey: `ROLL:${ra},${rb}`,
          intensity: 0.1,
          reactionDelayMs: 9999,
        });
        setKarmaSnap(snap);
      }
    } catch (e) {
      console.warn("KARMA ROLL INGEST FAILED:", e);
    }
  }, [
    session?.user,
    state.phase,
    state.rollOptions,
    state.turn,
    state.turnIndex,
    state.cycleIndex,
    state.level,
    state.captures,
    selectedPos,
  ]);
    const {
    // 2026-08-22: hasRolled, "sum" (a + b), realmDataP1, realmDataP2,
    // cyclesDone, cyclesNeeded y transitions se desestructuraban acá y
    // se pasaban a <GameShell>, pero GameShell.tsx nunca las declaró en
    // su Props ni las usó en ningún lado (confirmado por grep) —
    // cableado muerto de punta a punta. Se dejan de desestructurar
    // aquí; getGameDerivedState() sigue calculándolas por si algún
    // consumidor futuro las necesita.
    a,
    b,
    activeRealmData,
    activeEra,
    oracleText,
    mirrorData,
  } = getGameDerivedState({
    state,
    selectedPos,
  });
  /** =========================
   *  Dispatch wrapper
   *  ========================= */
  // 20 nov 2026 — partidas a distancia: este aparato solo negocia por SU
  // jugador (ver game/state/onlineGuard.ts). Refs para no rehacer dispatch.
  const onlineRoleRef = useRef<"P1" | "P2" | null>(null);
  onlineRoleRef.current = gameMode === "multiplayer" ? myRole : null;
  // Solo en desarrollo (vite dev): acceso para pruebas automáticas en el
  // navegador. import.meta.env.DEV es false en la versión publicada.
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__sg = { state, dispatch: dispatchBase };
  }
  const dispatch = useCallback(
    (action: any, hold?: Hold) => {
   const role = onlineRoleRef.current;
   if (role && !onlineActionAllowed(latestStateRef.current, action, role)) {
     console.warn("[online] acción descartada: no le toca a este jugador", action?.type);
     return;
   }
   if (action?.type === "RESET") {

  playedRealmIntrosRef.current = {};
  setActiveRealmIntro(null);
  setParadeQueue([]);
  setRealmIntroMuted(true);
  // Partida nueva con Buddha: las lecciones vuelven a empezar.
  if (beginnerMode) resetSeenLessons();
  setGenesisResetSeq((n) => n + 1);

  setRollsCount(0);
  setShowVestigium(false);
  prevPhaseRef.current = "idle";
  resetRunExport();

  karmaRef.current = new KarmaEngine(["P1", "P2"]);
  setKarmaSnap(karmaRef.current.snapshot(0));

  // 30 dic 2026 — partida nueva: descarta lo pendiente de la anterior y vuelve
  // a aplicar la configuración de la página (efectos de genesisResetSeq).
  resumedRef.current = false;
  setRestoredSide(null);
  pathRef.current.rev = 0;
  pathRef.current.skip = null;
  if (pathRef.current.path) pathRef.current.config = pathConfig;
  setPathSaved(pathRef.current.path !== null);
  diagPush("dispatch", "RESET");
  queue.adopt(reducer(queue.current(), action));
  return;
}

      if (action?.type !== "SET_NIDANA_EFFECT") diagPush("dispatch", String(action?.type));
      dispatchBase(action, hold);
    },
    [resetRunExport, beginnerMode, dispatchBase, queue, pathConfig]
  );

  /** =========================
   *  Debug
   *  ========================= */
  useEffect(() => {
    console.log("PHASE:", state.phase);
    console.log("ROLL_OPTIONS:", state.rollOptions);
  }, [state.phase, state.rollOptions]);

  /** =========================
   *  Multiplayer — sync state to Supabase
   *  ========================= */
  // 2026-09-11 -- BUG DE FONDO encontrado en la version anterior de este
  // efecto: comparaba multiplayerGame.version contra lastSyncedVersion.current
  // para decidir si habia algo nuevo que pushear. El problema es que AMBOS
  // se actualizan siempre juntos (exito de push, o recepcion por Realtime),
  // asi que en la practica esa condicion es casi SIEMPRE verdadera y el
  // push casi nunca se disparaba de verdad -- ninguna de las dos variables
  // reflejaba si el `state` local (el que de verdad cambia con cada
  // jugada) ya estaba reflejado en el servidor. Resultado: jugadas que a
  // veces se sincronizaban (por una ventana de timing accidental) y la
  // mayoria de las veces no -- "se tranca", "no se vio en el otro
  // navegador", retraso variable.
  //
  // Reemplazo: lastPushedState.current guarda por REFERENCIA el ultimo
  // `state` ya reflejado en el servidor. Se compara state === lastPushedState
  // (identidad de objeto, no version numerica) para decidir si hay algo
  // nuevo. syncInFlight serializa los pushes -- si `state` cambia de
  // nuevo mientras un updateGameState sigue en vuelo (dos jugadas rapidas
  // seguidas, o el propio reducer disparando dos cambios encadenados),
  // pushLoop lo detecta al terminar la escritura anterior y vuelve a
  // pushear la version MAS reciente, en vez de perderla en silencio.
  //
  // Ademas: si updateGameState devuelve ok=false (perdimos el lock
  // optimista de version -- alguien mas escribio primero), antes no
  // pasaba nada: la pantalla se quedaba mostrando localmente una jugada
  // que nunca se guardo, divergida para siempre del resto de la partida
  // ("se tranco"). Ahora se hace un getGame() y se reconcilia el estado
  // local con el del servidor, igual que si hubiera llegado por Realtime.
  const pushLoop = useCallback(async () => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;

    try {
      // drena todos los cambios locales pendientes, no solo el primero
      while (
        multiplayerGame &&
        session?.user &&
        latestStateRef.current !== lastPushedState.current
      ) {
        const stateToPush = latestStateRef.current;
        const versionToPush = lastSyncedVersion.current;
        lastPushedState.current = stateToPush;

        const ok = await updateGameState(
          multiplayerGame.id,
          stateToPush,
          versionToPush,
          session.user.id,
          stateToPush.phase === "rolled" ? "roll" : "move"
        );

        if (ok) {
          lastSyncedVersion.current = versionToPush + 1;
          setMultiplayerGame((g) => (g ? { ...g, version: versionToPush + 1 } : g));
          // el while sigue: puede haber una jugada mas nueva esperando
        } else {
          const fresh = await getGame(multiplayerGame.id);
          if (fresh) {
            isReceivingFromRealtime.current = true;
            lastSyncedVersion.current = fresh.version;
            lastPushedState.current = fresh.state;
            dispatchBase({ type: "SET_MULTIPLAYER_STATE", state: fresh.state });
            setMultiplayerGame(fresh);
            window.setTimeout(() => {
              isReceivingFromRealtime.current = false;
            }, 100);
          }
          // no reintentamos la jugada perdida -- si el usuario hace una
          // jugada nueva sobre el estado ya reconciliado, el proximo
          // cambio de `state` dispara este mismo efecto de nuevo.
          break;
        }
      }
    } finally {
      syncInFlight.current = false;
    }
  }, [multiplayerGame, session]);

  useEffect(() => {
    latestStateRef.current = state;

    if (gameMode !== "multiplayer" || !multiplayerGame || !session?.user) return;
    if (isReceivingFromRealtime.current) return;
    if (state === lastPushedState.current) return;

    void pushLoop();
  }, [state, gameMode, multiplayerGame, session, pushLoop]);

  /** =========================
   *  Multiplayer — Realtime subscription
   *  ========================= */
  useEffect(() => {
    if (gameMode !== "multiplayer" || !multiplayerGame) return;

    const unsubscribe = subscribeToGame(multiplayerGame.id, (game) => {
      // Si la versión es mía (ya la tengo), ignorar
      if (game.version <= lastSyncedVersion.current) return;

      isReceivingFromRealtime.current = true;
      dispatchBase({ type: "SET_MULTIPLAYER_STATE", state: game.state });
      setMultiplayerGame(game);
      lastSyncedVersion.current = game.version;
      // 2026-09-11: marcar este estado como "ya reflejado en el servidor"
      // para que pushLoop no intente reenviarlo de vuelta apenas se
      // libere isReceivingFromRealtime.
      lastPushedState.current = game.state;

      setTimeout(() => {
        isReceivingFromRealtime.current = false;
      }, 100);
    });

    return unsubscribe;
  }, [gameMode, multiplayerGame?.id]);

  /** =========================
   *  16 nov 2026 — Jugar a distancia sin correo
   *  =========================
   *  Si no hay sesión, se entra con acceso anónimo de Supabase (requiere
   *  "Allow anonymous sign-ins" activado en Supabase). Las reglas RLS se
   *  basan en auth.uid(), que el usuario anónimo también tiene. Si el
   *  acceso anónimo falla, se vuelve al login por correo de siempre.
   */
  const ensureOnlineSession = async () => {
    if (session?.user) return session;
    const { data: current } = await supabase.auth.getSession();
    if (current.session?.user) return current.session;
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.session) return null;
    setSession(data.session);
    return data.session;
  };

  // 16 nov 2026 — entrar (o volver) a una partida online con el rol que
  // de verdad tengo en ella. P1 que aún espera rival vuelve a la pantalla
  // de invitación.
  const waitForP2 = (game: Game) => {
    const unsubscribeWaitingForP2 = subscribeToGame(game.id, (updated) => {
      if (updated.player2_id && updated.status === "active") {
        unsubscribeWaitingForP2();
        lastSyncedVersion.current = updated.version;
        lastPushedState.current = updated.state;
        dispatchBase({ type: "SET_MULTIPLAYER_STATE", state: updated.state });
        setMultiplayerGame(updated);
        setGameMode("multiplayer");
      }
    });
  };

  const enterOnlineGame = (game: Game, role: "P1" | "P2") => {
    setMultiplayerGame(game);
    setMyRole(role);
    setResumable(null);
    lastSyncedVersion.current = game.version;
    lastPushedState.current = game.state;
    if (game.status === "waiting" && role === "P1") {
      setLobbyCode(game.code);
      waitForP2(game);
      return;
    }
    dispatchBase({ type: "SET_MULTIPLAYER_STATE", state: game.state });
    setGameMode("multiplayer");
  };

  // Al llegar al lobby con sesión: ¿hay una partida mía sin terminar?
  const [resumable, setResumable] = useState<{ game: Game; role: "P1" | "P2" } | null>(null);
  useEffect(() => {
    if (gameMode !== "lobby" || !session?.user || lobbyCode) return;
    let cancelled = false;
    const uid = session.user.id;
    findMyOpenGame(uid).then((game) => {
      if (cancelled) return;
      const role = game ? roleInGame(game, uid) : null;
      setResumable(game && role ? { game, role } : null);
    });
    return () => {
      cancelled = true;
    };
  }, [gameMode, session?.user?.id, lobbyCode]);

  const handleResume = async () => {
    if (!resumable || !session?.user) return;
    setLobbyLoading(true);
    setLobbyError(null);
    // estado más reciente del servidor (puede haber avanzado en el otro equipo)
    const fresh = (await getGame(resumable.game.id)) ?? resumable.game;
    setLobbyLoading(false);
    enterOnlineGame(fresh, resumable.role);
  };

  const handleJoinGame = async (code: string) => {
    setLobbyLoading(true);
    setLobbyError(null);
    const sess = await ensureOnlineSession();
    if (!sess) {
      setLobbyLoading(false);
      setShowLogin(true);
      return;
    }
    try {
      const game = await joinGame(code, sess.user.id);
      enterOnlineGame(game, roleInGame(game, sess.user.id) ?? "P2");
    } catch (e: any) {
      setLobbyError(e.message ?? "Invalid code or game not found");
    } finally {
      setLobbyLoading(false);
    }
  };

  // Enlace de invitación: ?partida=CÓDIGO → unirse solo, una vez, y limpiar
  // la dirección para que recargar no intente unirse de nuevo.
  const inviteHandledRef = useRef(false);
  const [joiningInvite, setJoiningInvite] = useState(false);
  useEffect(() => {
    if (inviteHandledRef.current) return;
    const code = new URLSearchParams(window.location.search).get("partida");
    if (!code) return;
    inviteHandledRef.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    setJoiningInvite(true);
    void handleJoinGame(code).finally(() => setJoiningInvite(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
  <ErrorBoundary>
{notice && <PathNotice key={notice.kind} kind={notice.kind} onPrimary={noticePrimary} onSecondary={noticeSecondary} />}
{parade && (
  <AvatarParade
    key={parade.seq}
    entering={parade.entering}
    alreadyIn={parade.alreadyIn}
    entrants={parade.entrants}
    onDone={() => setParadeQueue((q) => q.slice(1))}
  />
)}
{activeRealmIntro && (
  <div className="realmIntroOverlay" style={{ pointerEvents: "auto" }}>
  <video
  ref={realmIntroVideoRef}
  className="realmIntroVideo"
  src={activeRealmIntro}
  autoPlay
  playsInline
  preload="auto"
  muted={realmIntroMuted}
  // 2026-08-05: el handler onCanPlay anterior reseteaba
  // v.currentTime = 0 y llamaba play() en CADA disparo del evento
  // "canplay" — ese evento puede dispararse más de una vez durante el
  // buffering, así que el video quedaba reiniciándose en el frame 0 en
  // loop (pantalla "congelada" aunque el audio de fiesta sí sonaba).
  // El atributo autoPlay ya es suficiente para arrancar solo (empieza
  // muted, así que ningún navegador lo bloquea).
  // v55 (17 agosto 2026) — revertido el disparo de fanfarria acá (v53):
  // la fanfarria no va con el fin del video de Whitman, va con la
  // formación física completa (6/6 en Humans, ver GameShell). Vuelve al
  // handler original.
  onEnded={() => setActiveRealmIntro(null)}
  // Si el archivo no carga, la capa se cierra en vez de quedarse en negro.
  onError={() => setActiveRealmIntro(null)}
/>
  <button
    type="button"
    className="realmIntroSkip"
    onClick={() => setActiveRealmIntro(null)}
  >
    {t("realmIntro.skip")}
  </button>
  <button
    type="button"
    onClick={() => {
      setRealmIntroMuted((prev) => {
        const next = !prev;
        if (realmIntroVideoRef.current) {
          realmIntroVideoRef.current.muted = next;
          if (!next) {
            realmIntroVideoRef.current.play().catch(() => {});
          }
        }
        return next;
      });
    }}
    aria-label={realmIntroMuted ? "Activar sonido" : "Silenciar"}
    title={realmIntroMuted ? "Activar sonido" : "Silenciar"}
    style={{
      position: "absolute",
      right: 20,
      bottom: 20,
      width: 72,
      height: 72,
      borderRadius: "50%",
      border: "2px solid rgba(255,255,255,0.7)",
      background: "rgba(0,0,0,0.55)",
      color: "#fff",
      fontSize: 36,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: "pointer",
      backdropFilter: "blur(2px)",
      zIndex: 1000000,
      pointerEvents: "auto",
    }}
  >
    {realmIntroMuted ? "🔇" : "🔊"}
  </button>
  </div>
)}

  {!session && showLogin ? (
    <LoginScreen
      onLogin={() => {
        handleLogin();
        setShowLogin(false);
      }}
      onBack={() => setShowLogin(false)}
    />
  ) : gameMode === "lobby" ? (
    <Lobby
      userId={session?.user.id ?? ""}
      signedIn={!!session}
      onSignIn={() => setShowLogin(true)}
      createdCode={lobbyCode}
      isLoading={lobbyLoading}
      error={lobbyError}
      onPlayLocal={() => {
        // Dos personas en un aparato: no se guarda, como hasta ahora.
        pathRef.current = noPath();
        resumedRef.current = false;
        setBeginnerMode(false);
        setGameMode("local");
      }}
      busyText={joiningInvite ? t("lobby.joining") : null}
      helpsOff={helpsOff}
      onHelpsOff={setHelpsOff}
      testerOn={testerSkips}
      onToggleTester={toggleTester}
      onPlayWithBuddha={() => {
        // 3 oct 2026 — Federico: "no están saliendo los carteles". Cada
        // lección salía una sola vez POR DISPOSITIVO, así que en la
        // segunda partida con Buddha ya no había carteles. Quien elige
        // JUEGA CON BUDDHA quiere la guía: cada partida nueva empieza
        // con las lecciones desde cero (dentro de la partida siguen
        // saliendo una vez, o las veces que diga cada lección).
        // 30 dic 2026 — o se recupera el camino que estaba en curso.
        void openBuddha();
      }}
      onCreateGame={async () => {
        setLobbyLoading(true);
        setLobbyError(null);
        // 16 nov 2026 — sin correo: si no hay sesión, acceso anónimo.
        const sess = await ensureOnlineSession();
        if (!sess) {
          setLobbyLoading(false);
          setShowLogin(true);
          return;
        }
        try {
          const game = await createGame(sess.user.id, state);
          setMultiplayerGame(game);
          setMyRole("P1");
          setLobbyCode(game.code);
          lastSyncedVersion.current = 0;
          // el estado recien insertado ya es exactamente `state` -- no
          // hay nada nuevo que pushear todavia.
          lastPushedState.current = state;
          // Esperar a que se una P2 via Realtime.
          // 2026-09-11: esta suscripcion "de espera" y la del useEffect de
          // sincronizacion (mas abajo, activo una vez gameMode==="multiplayer")
          // apuntaban al MISMO canal (`game:${gameId}`). Si esta no se cerraba
          // al llegar P2, la del useEffect chocaba al agregar su propio
          // postgres_changes sobre un canal ya suscripto -> excepcion sin
          // capturar ("cannot add postgres_changes callbacks... after
          // subscribe()") que rompia el render de P1 (pantalla negra) justo
          // al unirse P2. Se cierra explicitamente apenas cumple su proposito.
          waitForP2(game);
        } catch (e: any) {
          setLobbyError(e.message ?? "Error creating game");
        } finally {
          setLobbyLoading(false);
        }
      }}
      onJoinGame={handleJoinGame}
      resume={
        resumable
          ? { code: resumable.game.code, role: resumable.role, waiting: resumable.game.status === "waiting" }
          : null
      }
      onResume={handleResume}
    />
  ) : (
    <>
    <GameShell
      key={genesisResetSeq}
      state={state}
      a={a}
      b={b}
      // 2026-08-22: hasta acá llegaban también hasRolled, rollsCount,
      // karmaSnap, cyclesDone, cyclesNeeded y transitions — cableado
      // muerto confirmado por grep: GameShell.tsx nunca las declaró en
      // su Props ni las desestructuró (TS no lo comprobaba porque
      // Props tampoco las tenía, así que no había excess-property
      // error hasta llegar a "sum", el primero de la lista). Ninguna
      // se usa en ningún otro lado de App.tsx tampoco. Se retira el
      // paso de esas 6 props; los estados/cálculos de origen se dejan
      // intactos por si algún consumidor futuro los necesita.
      avatarVideoPlaying={activeRealmIntro !== null || parade !== null}
      beginnerMode={beginnerMode}
      botPlayer={botPlayer}
      onlineRole={gameMode === "multiplayer" ? myRole : null}
      // 19 dic 2026 — cinta negra: las lecciones del Flechazo (Nidanas,
      // Oriol, lotos…) no aplican a Bruno contra Bruno; se apagan.
      helpsOff={helpsOff || beltMode !== null}
      onDisableHelps={() => setHelpsOff(true)}
      botLevel={botLevel}
      onBotAct={(fn: () => void) => {
        botActingRef.current = true;
        try {
          fn();
        } finally {
          botActingRef.current = false;
        }
      }}
      activeRealmData={activeRealmData}
      activeEra={activeEra}
      oracleText={oracleText}
      mirrorData={mirrorData}
      showVestigium={showVestigium}
     currentNidana={showNidana ? state.currentNidana : null}
      nidanaCoinSrc={
  showNidana && activeNidanaId
    ? getNidanaImage(activeNidanaId, nidanaSide)
    : null
}
nidanaCoinId={activeNidanaId}
nidanaCoinSide={nidanaSide}
      onGenesisUIComplete={() => dispatch({ type: "SET_GENESIS_UI_COMPLETE" })}
      // v54 (17 agosto 2026) — revertido el disparo directo de
      // whitmanIntroEndSignal que este botón tenía (v53): Federico lo
      // probó y la foto de la luna se destapaba ANTES de que él
      // "coronara" al 6to Avatar de verdad — ese momento tiene que
      // salir del juego real (video de Whitman → fanfarria → campana),
      // nunca de un atajo de dev. El atajo ahora se llama
      // DEV_SKIP_TO_RUFUS y se detiene un Avatar antes (ver reducer.ts)
      // para que Federico pueda jugar el último tramo a mano.
      onDevSkipToRufus={() => dispatch({ type: "DEV_SKIP_TO_RUFUS" })}
      // 4 oct 2026 — saltos de prueba (?saltos en la dirección), solo en
      // partidas locales: nunca en línea con otra persona.
      onTesterSkip={
        (import.meta.env.DEV || testerSkips) && gameMode !== "multiplayer"
          ? (step: number) => dispatch({ type: "TESTER_SKIP_TO_STEP", step })
          : undefined
      }
      onTesterScenario={
        (import.meta.env.DEV || testerSkips) && gameMode !== "multiplayer"
          ? (name: TesterScenario) => dispatch({ type: "TESTER_SCENARIO", name })
          : undefined
      }
      testerQuiet={testerSkips && gameMode !== "multiplayer" && testerQuiet}
      onTesterQuiet={setTesterQuiet}
      // v69 (27 agosto 2026) — atajo pedido por Federico: deja al
      // jugador activo en 5/6 fichas en Humans (ver reducer.ts, case
      // "DEV_SKIP_TO_5_HUMANS") para probar el aviso "ONE MORE TO GET
      // OUT" sin jugar toda la partida.
      onDevSkipTo5Humans={() => dispatch({ type: "DEV_SKIP_TO_5_HUMANS" })}
      // v74 (28 agosto 2026) — DEV — FANDANGO / NIDANA TEST TOOL, pedido
      // de Federico/Chaty: forzar Nidanas en Avatares de P1/P2 sin
      // depender del azar, para probar Fandango de forma repetible.
      // GameShell solo monta el panel si import.meta.env.DEV además de
      // recibir estos callbacks (ver GameShell.tsx) — acá se pasan
      // siempre, el gate real vive ahí y espejado dentro del reducer.
      onDevSetAvatarNidana={(player, realm, nidana) =>
        dispatch({ type: "DEV_SET_AVATAR_NIDANA", player, realm, nidana })
      }
      onDevSetAllAvatarNidanas={(avatarNidana) =>
        dispatch({ type: "DEV_SET_ALL_AVATAR_NIDANAS", avatarNidana })
      }
      // v77 (28 agosto 2026) — Fandango: FORM DEAL, pedido de Federico.
      // Ver reducer.ts (SEND_TRADE_OFFER/ACCEPT_TRADE_OFFER/
      // REFUSE_TRADE_OFFER) y FandangoWindow.tsx.
      onSendTradeOffer={(player, offer, want) =>
        !botBlocks() && dispatch({ type: "SEND_TRADE_OFFER", player, offer, want })
      }
      onAcceptTrade={() => { if (botBlocks()) return; dispatch({ type: "ACCEPT_TRADE_OFFER", by: actingPlayer() }); }}
      onRefuseTrade={(skySign?: boolean) => { if (botBlocks()) return; dispatch({ type: "REFUSE_TRADE_OFFER", skySign, by: actingPlayer() }); }}
      // v84 (4 septiembre 2026) — Square Karma 666 (Snake Bet) y Round
      // Dharma 777, pedido de Federico. Ver reducer.ts
      // (REQUEST_SNAKE_BET/ACCEPT_SNAKE_BET/REFUSE_SNAKE_BET/
      // DECLARE_DHARMA_777).
      onRedeemLotus={(player, avatar, stake) =>
        dispatch({ type: "REDEEM_LOTUS_NIDANAS", player, avatar, stake })
      }
      onRequestSnakeBet={(player, targetAvatar, stake) =>
        !botBlocks() && dispatch({ type: "REQUEST_SNAKE_BET", player, targetAvatar, stake })
      }
      onAcceptSnakeBet={() => { if (botBlocks()) return; dispatch({ type: "ACCEPT_SNAKE_BET", by: actingPlayer() }); }}
      onRefuseSnakeBet={(skySign?: boolean) => { if (botBlocks()) return; dispatch({ type: "REFUSE_SNAKE_BET", skySign, by: actingPlayer() }); }}
      onDeclareDharma777={(player, option, allOptions, targetAvatar) =>
        !botBlocks() && dispatch({
          type: "DECLARE_DHARMA_777",
          player,
          option,
          allOptions,
          targetAvatar,
        })
      }
      // Fase 1 — Buda Azul (6 septiembre 2026), pedido de Federico. Ver
      // reducer.ts case "USE_BUDA_CONSULTATION" y GameShell.tsx
      // handleConsultBuda.
      onUseBudaConsultation={(player) =>
        dispatch({ type: "USE_BUDA_CONSULTATION", player })
      }
      // Fase 2C — Buda Azul (7 septiembre 2026), pedido de Federico: ver
      // reducer.ts case "CLEAR_BUDA_SPLASH".
      onClearBudaSplash={() => dispatch({ type: "CLEAR_BUDA_SPLASH" })}
      // Fase 2D — Buda Azul (7 septiembre 2026), pedido de Federico: ver
      // reducer.ts case "USE_FREE_BUDA_LOOK".
      onUseFreeBudaLook={(player) =>
        dispatch({ type: "USE_FREE_BUDA_LOOK", player })
      }
      onVestigiumDone={() => setShowVestigium(false)}
      onCloseLedger={() => dispatch({ type: "CLOSE_LEDGER" })}
      // 2026-08-22: onIntroDone (dispatch INTRO_DONE → state.introSeen =
      // true) y onExportRun (debugPrintRunExport) también se pasaban
      // acá, pero GameShell.tsx nunca las declaró en Props ni las llamó
      // — nada las invocaba nunca. Además state.introSeen resultó no
      // leerse en ningún otro lado del código (grep), así que ni
      // siquiera dejaba de cumplir una función silenciosa. Se retiran
      // ambas; INTRO_DONE sigue existiendo en el reducer y
      // debugPrintRunExport sigue definida por si se recablean después.
      onLogout={async () => {
        await supabase.auth.signOut();
        setProfile(null);
      }}
onRoll={() => {
  // En multiplayer, solo puede tirar el jugador activo
  diagPush("roll-click", `turn=${state.turn} phase=${state.phase} bot=${botPlayer} acting=${botActingRef.current}`);
  if (gameMode === "multiplayer" && myRole !== state.turn) return;
  if (botBlocks()) return;
  playDiceSound(state.turn);

// Antes esto disparaba la moneda-Nidana + un efecto CLARITY/DISTORTION/
// TENSION en CADA tirada, incluida la primera tirada real justo después
// de terminar Genesis — daba la impresión de "saltar" a una partida ya
// avanzada (ver reporte del usuario: "salta a una foto vieja con todo
// el juego andando"). Los Nidanas son, según el diseño, activos "desde
// Oriol en adelante".
//
// v17 (10 agosto 2026) — bug real confirmado por Federico: el comentario
// de arriba YA decía "desde Oriol en adelante", pero el código usaba
// state.brunoRevealed (Bruno es el PRIMER Avatar, Oriol es el TERCERO —
// dos etapas completas de diferencia). Las nidanas se encendían apenas
// nacía Bruno, mucho antes de lo previsto. Corregido para comprobar de
// verdad la etapa de Oriol: avatarStep 3 en STEP_TO_ACTOR_ID
// (Orchestrator.ts) — currentRealmStep >= 3 del jugador activo.
const shouldTriggerNidana = state.realmProgress[state.turn].currentRealmStep >= 3;

if (shouldTriggerNidana) {
  // v38 (13 agosto 2026) — ya NO se dispara la moneda de Nidana aca.
  // Antes esto elegia una al azar en CADA tirada valida, en paralelo
  // (y sin ninguna relacion) con state.currentNidana, el sistema real
  // basado en Pattern Engine — el jugador podia ver una Nidana sin
  // ninguna conexion con lo que el motor detecto. Ver el useEffect que
  // escucha state.currentNidana/lastNidanaAtTurn mas abajo: esa es
  // ahora la UNICA fuente de verdad para decidir que Nidana aparece.
  const r = Math.random();

  const effect =
    r < 0.33 ? "CLARITY" :
    r < 0.66 ? "DISTORTION" :
    "TENSION";

  window.setTimeout(() => {

    dispatch({
      type: "SET_NIDANA_EFFECT",
      effect
    });

  }, 5800);
}

  dispatch({
    type: "ROLL"
  });
}}
playDiceSound={playDiceSound}
onReset={() => dispatch({ type: "RESET" })}
onExitToLobby={leaveToLobby}
pathSaved={pathSaved}
onNewPath={() => {
  const p = pathRef.current;
  if (!p.path) return;
  const next = makeGameId();
  void retirePath(vault, p.path, p.lease, next).then(
    () => {
      p.lease = next;
      dispatch({ type: "RESET" });
    },
    (e) => setNotice({ kind: e instanceof PathConflict ? "elsewhere" : "failedHard" })
  );
}}
onKeepSide={keepSide}
isSettled={() => queue.settled()}
side={side}
onGameCompleted={(v, belt, won) => finishGame({ v, belt, won })}

onPass={() => {
  // Rule Canon Repair (30 sept 2026): PASS cuando no hay ninguna jugada
  // legal. Mismo guard de turno que onRoll/onConsciousMove; el reducer
  // vuelve a comprobar que de verdad no hay jugada.
  if (gameMode === "multiplayer" && myRole !== state.turn) return;
  if (botBlocks()) return;
  dispatch({ type: "PASS_NO_MOVES", player: state.turn });
}}

onConsciousMove={(option, allOptions, hold) => {
  if (gameMode === "multiplayer" && myRole !== state.turn) return;
  if (botBlocks()) return;
  dispatch({
    type: "CONSCIOUS_MOVE",
    option,
    allOptions,
  }, hold);
}}

onSelectPiece={(piece: PieceKind) => {
  // 2026-09-11: unico dispatch de juego real (ademas de onRoll y
  // onConsciousMove) que llegaba sin guard de turno en multiplayer --
  // cualquiera de los dos navegadores podia elegir Avatar+Veneno sin
  // importar de quien fuera el turno.
  if (gameMode === "multiplayer" && myRole !== state.turn) return;
  if (botBlocks()) return;
  dispatch({ type: "SELECT_PIECE", player: state.turn, piece });
}}

onSendEmoji={(emoji: string) =>
  dispatch({ type: "EMOJI", emoji, player: state.turn })
}

// 2026-08-22: realmDataP1/realmDataP2 (de getGameDerivedState) también
// se pasaban acá — mismo patrón, GameShell.tsx nunca las declaró en
// Props ni las usó. Se retiran; getGameDerivedState sigue
// calculándolas.
/>


</>
  )}
</ErrorBoundary>
);
}
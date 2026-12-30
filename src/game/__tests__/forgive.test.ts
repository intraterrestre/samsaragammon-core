// 30 dic 2026 — un perdón 777 no es un pase (autorizado por Federico; P-01).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FakeStorage, MemoryVault } from "../persistence/__tests__/memoryVault";
import { openPath, revive, savePath, timelessState, withoutTimes } from "../persistence/paths";
import { TRACE_KEY, completePath } from "../persistence/trace";
import { reopenDharma, type PathSide } from "../persistence/side";
import { finalInsight, newObserver, observe, packObserver, reviveObserver, type Observer } from "../observer";
import { buildFinalVestigium } from "../Vestigium";
import { TimeKeeper } from "../time/timeKeeper";
import { mergeTimeConfig } from "../time/timeConfig";
import { applyBotAction, chooseBotMove } from "../bot/buddhaBot";
import { BELTS } from "../belts/belts";
import { getAllLegalMoves } from "../rules/legalMoves";
import { getMoveOptionsForPlayer } from "../rules/getMoveOptionsForPlayer";
import { getDharma777EligibleTargets, getDharma777Opportunity } from "../dharma777";
import { unclearPass, type DiaryEntry } from "../decisionDiary";
import { huntChoice, missedCapture } from "../mirrorReadings";
import { es } from "../../i18n/es";
import { en } from "../../i18n/en";
import { reducer } from "../state/reducer";
import { initialState } from "../state/state";
import type { GameState, MoveOption, RealmPieceKind } from "../types";

const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const look = (o: Observer, s: GameState, now = 1000) => observe(o, s, "P1", { asking: false, now });

/** Una partida de cinta detenida en la elección: el jugador puede perdonar. */
type Scene = { s: GameState; option: MoveOption; targets: RealmPieceKind[] };
const scenes: Scene[] = [];
const random = Math.random;

beforeAll(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubGlobal("localStorage", new FakeStorage());
  const oriol = { ...BELTS.oriol, venomBackward: { pig: ["MIN" as const] }, backwardAvatars: ["hungry_ghost" as const] };
  for (let seed = 1; seed <= 30 && scenes.length < 8; seed++) {
    Math.random = mulberry(seed);
    const rand = mulberry(seed ^ 7);
    let s = reducer({ ...initialState, gameId: "g" }, { type: "SET_BELT_GAME", profiles: { P1: oriol, P2: oriol } } as never);
    s = reducer(s, { type: "SET_RULE_VARIANTS", variants: { d777AnyRealm: true } } as never);
    for (let i = 0; i < 200 && !s.winner; i++) {
      s = reducer(s, { type: "ROLL" } as never);
      if (s.winner) break;
      if (s.turn === "P1") {
        for (const m of getAllLegalMoves(s, "P1")) {
          if (!m.avatar) continue;
          const sel = { ...s, selectedPiece: { ...s.selectedPiece, P1: m.avatar }, selectedVenom: { ...s.selectedVenom, P1: m.venom ?? null } } as GameState;
          const option = getMoveOptionsForPlayer(sel, "P1").find((o) => o.toPos === m.option.toPos && getDharma777Opportunity(sel, "P1", o));
          const targets = getDharma777EligibleTargets(sel, "P1");
          if (option && targets.length) {
            scenes.push({ s: sel, option, targets });
            break;
          }
        }
      }
      const c = chooseBotMove(s, s.turn, "normal", rand);
      s = c ? applyBotAction(s, s.turn, c.action) : reducer(s, { type: "PASS_NO_MOVES", player: s.turn } as never);
    }
  }
  Math.random = random;
}, 120_000);
afterAll(() => {
  Math.random = random;
  vi.restoreAllMocks();
});

const forgive = (x: Scene, s = x.s) =>
  reducer(s, { type: "DECLARE_DHARMA_777", player: "P1", option: x.option, targetAvatar: x.targets[0] } as never);

describe("el perdón 777 en Vestigium", () => {
  it("se anota como perdón, con su contexto y sus consecuencias", () => {
    expect(scenes.length).toBeGreaterThan(3);
    for (const x of scenes) {
      const o = newObserver(x.s, "P1");
      look(o, x.s);
      const after = forgive(x);
      look(o, after, 4000);
      look(o, after, 9000); // repintar no lo duplica
      expect(o.data.diary).toHaveLength(1);
      expect(o.data.diary![0]).toMatchObject({
        chose: "forgive", r: x.s.globalRollCount, dice: x.s.rollOptions, ms: 3000, intoDest: false,
        av: x.option.pieceKind, spared: getDharma777Opportunity(x.s, "P1", x.option), lotus: x.targets[0],
      });
      expect(o.data.diary![0].opts.cap).toBeGreaterThan(0);
      // Una renuncia no es una captura ni una jugada.
      expect(o.data).toMatchObject({ capturesMade: 0, moves: 0, opportunities: 1 });
    }
  });

  it("las reglas no cambian: el motor solo describe a quién se perdonó", () => {
    for (const x of scenes) {
      const after = forgive(x);
      const { spared, by, pos, ...before } = after.lastDharma777!;
      expect(before).toEqual({ player: "P1", avatar: x.targets[0], turnIndex: x.s.turnIndex });
      expect({ by, pos }).toEqual({ by: x.option.pieceKind, pos: x.option.toPos });
      // El perdonado sigue donde estaba.
      expect(after.realmPieces.P2[spared!]).toEqual(x.s.realmPieces.P2[spared!]);
      expect(after.lastMove).toEqual(x.s.lastMove);
    }
  });

  it("cerrar con el 777 abierto y perdonar después: perdón en el Vestigium final", async () => {
    for (const x of scenes) {
      const vault = new MemoryVault();
      const o = newObserver(x.s, "P1");
      look(o, x.s);
      const time = new TimeKeeper(mergeTimeConfig({}), ["P1"], () => 0).snapshot();
      const dharma = { option: x.option, eligibleTargets: x.targets };
      const side: PathSide = { gameId: "g", time, trade: null, dharma, bot: { proposal: -99, bet: -99, refused: [] }, insight: packObserver(o, 1800) };
      await openPath(vault, "oriol", "L0");
      await savePath(vault, "oriol", "L0", { rules: 1, buddha: 1, config: "", gameId: "g", rev: 1, activeMs: 0, state: withoutTimes(timelessState(x.s)), side: withoutTimes(side) });

      const back = await openPath(vault, "oriol", "L1");
      if (back.kind !== "ok") throw new Error(back.kind);
      const s = revive(back.game);
      expect(reopenDharma(s, back.game.side!.dharma!)).toMatchObject(dharma);
      const o2 = reviveObserver("g", back.game.side!.insight!, 50_000)!;
      look(o2, s, 50_000);
      expect(o2.data.diary).toHaveLength(0); // la elección sigue pendiente: aún no hay nada que contar
      const after = forgive(x, s);
      look(o2, after, 50_700);

      const insight = finalInsight(o2, after, "P1");
      const v = { ...buildFinalVestigium(after, "P1", null, { insight, gameNumber: 1, beltWins: 0 }), durationMs: 0 };
      await completePath(vault, { v, belt: insight.belt, won: false }, "oriol", "L1", "fin");
      const kept = (vault.data.get(TRACE_KEY) as { finals: { insight: { diary: DiaryEntry[] } }[] }).finals;
      expect(kept).toHaveLength(1);
      expect(kept[0].insight.diary).toHaveLength(1);
      expect(kept[0].insight.diary[0]).toMatchObject({ chose: "forgive", ms: 1500, lotus: x.targets[0], spared: getDharma777Opportunity(x.s, "P1", x.option) });
    }
  });

  it("el perdón que gana la partida también queda", () => {
    const x = scenes[0];
    const o = newObserver(x.s, "P1");
    look(o, x.s);
    // El motor deja el turno en quien gana: es la forma que tiene ese final.
    look(o, { ...forgive(x), winner: "P1", turn: "P1" });
    expect(o.data.diary!.map((e) => e.chose)).toEqual(["forgive"]);
  });

  it("un pase de verdad sigue siendo un pase, aunque antes hubiera un perdón", () => {
    const x = scenes[0];
    const o = newObserver(x.s, "P1");
    look(o, x.s);
    const after = forgive(x);
    look(o, after);
    o.pending = { ...structuredClone(o.data.diary![0]), forced: "pass", opts: { n: 0, cap: 0, pair: 0, alone: 0, rayo: 0 }, t0: 0, turnIndex: after.turnIndex + 1 } as never;
    look(o, { ...after, turnIndex: after.turnIndex + 2, turn: "P2" });
    expect(o.data.diary!.map((e) => e.chose)).toEqual(["forgive", "pass"]);
    expect(o.data.diary![1]).not.toHaveProperty("spared");
  });

  it("un perdón de Buddha no se le atribuye al jugador", () => {
    const x = scenes[0];
    const o = newObserver(x.s, "P1");
    look(o, x.s);
    const after = forgive(x);
    look(o, { ...after, lastDharma777: { ...after.lastDharma777!, player: "P2" } });
    expect(o.data.diary![0].chose).toBe("pass");
  });

  it("una partida guardada antes de este cambio: perdón sin inventar a quién", () => {
    const x = scenes[0];
    const o = newObserver(x.s, "P1");
    look(o, x.s);
    const after = forgive(x);
    const { player, avatar, turnIndex } = after.lastDharma777!;
    look(o, { ...after, lastDharma777: { player, avatar, turnIndex } });
    const e = o.data.diary![0];
    expect([e.chose, e.lotus, e.spared, e.av, e.to]).toEqual(["forgive", avatar, undefined, undefined, undefined]);
  });
});

describe("el Espejo", () => {
  const E = (p: Partial<DiaryEntry>): DiaryEntry => ({
    r: 1, dice: [1, 2], opts: { n: 4, cap: 1, pair: 1, alone: 2, rayo: 0 }, forced: "free",
    chose: "pass", intoDest: false, me: 0, rival: 0, mara: 0, asked: false, ms: 0, ...p,
  });
  it("los registros antiguos no se reinterpretan: ni pase, ni perdón", () => {
    const old = E({ chose: "pass", forced: "free" });
    expect(unclearPass(old)).toBe(true);
    expect(old.chose).toBe("pass"); // el dato guardado no se toca
    expect(unclearPass(E({ chose: "pass", forced: "pass" }))).toBe(false);
    expect(unclearPass(E({ chose: "forgive" }))).toBe(false);
  });
  it("perdonar es una ocasión de comer en la que no se comió; nada más", () => {
    expect(huntChoice(E({ chose: "forgive" }))).toBe(true);
  });
  it("una oportunidad desaprovechada no es una renuncia: ni perdón, ni dato dudoso", () => {
    expect(missedCapture(E({ chose: "alone" }))).toBe(true);
    expect(missedCapture(E({ chose: "pair" }))).toBe(true);
    expect(missedCapture(E({ chose: "capture" }))).toBe(false);
    expect(missedCapture(E({ chose: "forgive" }))).toBe(false); // elección explícita: tiene su propia pregunta
    expect(missedCapture(E({ chose: "pass", forced: "free" }))).toBe(false); // antiguo: no se sabe
    expect(missedCapture(E({ chose: "alone", opts: { n: 2, cap: 0, pair: 0, alone: 2, rayo: 0 } }))).toBe(false);
  });
  it("no afirma que el jugador viera la captura ni que se contuviera", () => {
    expect(`${es["mirror.missed.line"]} ${es["mirror.missed.ask"]}`).toBe("Hubo oportunidades de captura que no aprovechaste. ¿Qué ocurría en esos momentos?");
    for (const m of [es, en] as Record<string, string>[]) {
      const all = Object.keys(m).filter((k) => (k.startsWith("mirror.missed.") && !k.endsWith("forgave")) || k.startsWith("mirror.why.FEELING.")).map((k) => m[k]).join(" ");
      expect(all).not.toMatch(/elegiste|decidiste|evita|renunci|viste|chose|decided|avoid|compas|miedo|fear/i);
    }
  });
  it("devuelve la observación sin juzgar ni poner motivos", () => {
    expect(`${es["mirror.forgive.line"]} ${es["mirror.forgive.ask"]}`).toBe("Pudiste capturar. Elegiste perdonar. ¿Qué pesó más en tu decisión?");
    for (const m of [es, en] as Record<string, string>[]) {
      const all = Object.keys(m).filter((k) => /^mirror\.(forgive\.|(did|chose)\.(forgive|unclear))/.test(k)).map((k) => m[k]).join(" ");
      expect(all).not.toMatch(/compas|bondad|miedo|kind|fear|merc|noble|bien hecho|well done|\d|%/i);
    }
  });
});

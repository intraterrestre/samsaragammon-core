// 30 dic 2026 — el Espejo provoca sin prejuzgar (acuerdo de Federico).
// Dibuja la pantalla real y lee lo que lee el jugador.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BeltTrace } from "../BeltTrace";
import { emptyInsight, type GameInsight } from "../../game/insight";
import type { DiaryEntry } from "../../game/decisionDiary";
import type { FinalVestigium } from "../../game/Vestigium";
import { setLang } from "../../i18n";
import { FakeStorage } from "../../game/persistence/__tests__/memoryVault";

beforeAll(() => {
  vi.stubGlobal("localStorage", new FakeStorage());
  setLang("es");
});
afterAll(() => vi.unstubAllGlobals());

const KIND: Record<string, Partial<DiaryEntry>> = {
  a: { chose: "alone" },
  c: { chose: "capture" },
  f: { chose: "forgive", spared: "hell", lotus: "animals" },
  p: { chose: "pass" }, // registro antiguo: había jugadas y dice «pase»
};
/** Una letra por turno con captura posible. */
function mirror(belt: string, turns: string, more: Partial<GameInsight> = {}) {
  const diary = [...turns].map((k, i): DiaryEntry => ({
    r: i + 1, dice: [2, 5], opts: { n: 5, cap: 1, pair: 1, alone: 3, rayo: 0 }, forced: "free", chose: "alone",
    me: 3, rival: 4, mara: 0, asked: false, intoDest: false, ms: 4000, av: "hungry_ghost", to: "animals", ...KIND[k],
  }));
  const insight: GameInsight = { ...emptyInsight(belt), opportunities: turns.length, capturesMade: [...turns].filter((k) => k === "c").length, diary, ...more };
  const fv = { version: 2, gameId: "a", rolls: 60, captures: 1, maraVisits: 2, result: "samsara", insight, gameNumber: 3, beltWins: 0 } as unknown as FinalVestigium;
  const html = renderToStaticMarkup(<BeltTrace fv={fv} insight={insight} duration="14 min" timeSection={null} />);
  const text = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return {
    all: text(html.replace(/<style>[\s\S]*?<\/style>/, "")),
    reveal: text(html.match(/<div class="btReveal">([\s\S]*?)<div class="btCards">/)?.[1]),
    hunter: text(html.match(/EL CAZADOR([\s\S]*?)EL SUPERVIVIENTE/)?.[1]),
  };
}
const MISSED = "Hubo oportunidades de captura que no aprovechaste.";
const WHEN = "¿Qué ocurría en esos momentos?";

describe("el Espejo provoca sin prejuzgar", () => {
  it("oportunidades no aprovechadas: el hecho y una pregunta abierta", () => {
    const m = mirror("oriol", "aac");
    expect(m.hunter).toContain(`${MISSED} ${WHEN}`);
    expect(m.reveal).toContain(WHEN);
  });
  it("el perdón se nombra aparte y conserva su pregunta", () => {
    const m = mirror("oriol", "aacf");
    expect(m.all).toContain("Pudiste capturar. Elegiste perdonar. ¿Qué pesó más en tu decisión?");
    expect(m.reveal).toContain(`En 1 elegiste perdonar. ${MISSED} ${WHEN}`);
  });
  it("capturó siempre que pudo", () => {
    const m = mirror("oriol", "ccc");
    expect(m.hunter).toContain("¿Qué descubriste de ti en esas jugadas?");
    expect(m.reveal).toContain("¿Qué descubriste de ti en esas jugadas?");
  });
  it("muchas visitas a Mara", () => {
    expect(mirror("oriol", "", { timesCaptured: 5 }).reveal).toContain("Pasaste 5 veces por Mara. ¿Eras consciente del riesgo?");
  });
  it("un registro antiguo dudoso no recibe pregunta", () => {
    const m = mirror("oriol", "ppp");
    expect(m.hunter + m.reveal).not.toContain("¿");
  });
  it("Bruno: hechos y frases físicas, ninguna pregunta reflexiva", () => {
    const missed = mirror("bruno", "aac");
    expect(missed.hunter).toContain(MISSED);
    expect(missed.reveal).toContain(MISSED);
    expect(mirror("bruno", "ccc").hunter).toContain("Hambre de Fantasma: cuando pudiste comer, comiste.");
    for (const m of [missed, mirror("bruno", "ac"), mirror("bruno", "ccc"), mirror("bruno", "", { timesCaptured: 5 })]) expect(m.all).not.toContain("¿");
  });
  it("nunca ofrece motivos entre los que elegir", () => {
    for (const belt of ["bruno", "margot", "oriol"])
      for (const turns of ["aaa", "aac", "acc", "ccc", "aacf", "cff", "ppp", ""])
        expect(mirror(belt, turns, turns ? {} : { timesCaptured: 5 }).all).not.toMatch(/… o |compasi|miedo|valent|descuido|instinto/i);
  });
});

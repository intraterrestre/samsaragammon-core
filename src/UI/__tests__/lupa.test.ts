// 29 dic 2026 — lupa de jugada: el encuadre contiene la ficha y todos sus
// destinos, y en un iPhone 12 apaisado las casillas llegan a ~44 px.
import { describe, expect, it } from "vitest";
import { CELL } from "../geometry";
import { cellCenter, computeLupaFrame, LUPA_REGION, ringToScene, TOUCH_TARGET } from "../lupa";

const IPHONE_SAFARI = 340 / 636; // escala de escena con las barras de Safari
const inside = (p: { x: number; y: number }) =>
  p.x >= LUPA_REGION.x0 && p.x <= LUPA_REGION.x1 && p.y >= LUPA_REGION.y0 && p.y <= LUPA_REGION.y1;

describe("lupa de jugada", () => {
  it("destinos cercanos: acerca hasta ~44 px y todo queda dentro", () => {
    const f = computeLupaFrame([5, 7, 8], 24, IPHONE_SAFARI)!;
    expect(f).not.toBeNull();
    expect(CELL * f.k * IPHONE_SAFARI).toBeGreaterThanOrEqual(TOUCH_TARGET);
    for (const p of [5, 7, 8]) {
      const c = cellCenter(p, 24);
      expect(inside(ringToScene(c.x, c.y, f))).toBe(true);
    }
  });

  it("destinos separados (rebote al otro lado): encuadra todos aunque acerque menos", () => {
    const pos = [1, 9, 14];
    const f = computeLupaFrame(pos, 24, IPHONE_SAFARI);
    if (f) for (const p of pos) {
      const c = cellCenter(p, 24);
      expect(inside(ringToScene(c.x, c.y, f))).toBe(true);
    }
  });

  it("rueda entera o pantalla grande: no acerca", () => {
    expect(computeLupaFrame([0, 6, 12, 18], 24, IPHONE_SAFARI)).toBeNull();
    expect(computeLupaFrame([3, 5], 24, 1.6)).toBeNull();
    expect(computeLupaFrame([], 24, IPHONE_SAFARI)).toBeNull();
  });
});

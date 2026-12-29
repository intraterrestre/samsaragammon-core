// 29 dic 2026 — el diagnóstico de atascos no crece sin límite.
import { expect, it } from "vitest";
import { previousStall } from "../diagLog";

it("200 atascos seguidos: el tamaño se estabiliza y conserva el anterior", () => {
  let raw: string | null = null;
  const sizes: number[] = [];
  for (let i = 100; i < 300; i++) {
    raw = JSON.stringify({ v: "diag2", n: i, log: "x".repeat(500), prev: previousStall(raw) });
    sizes.push(raw.length);
  }
  expect(sizes.at(-1)).toBe(sizes[1]);
  const last = JSON.parse(raw!);
  expect(last.prev.n).toBe(298);
  expect(last.prev.prev).toBeUndefined();
});

it("recorta una cadena larga ya guardada y aguanta datos rotos", () => {
  expect(previousStall('{"n":3,"prev":{"n":2,"prev":{"n":1}}}')).toEqual({ n: 3 });
  for (const bad of [null, "", "{roto", "null", "[]", "5"]) expect(previousStall(bad)).toBeNull();
});

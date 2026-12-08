import { describe, expect, it } from "vitest";
import raw from "../escritos.es.txt?raw";
import { parseEscritos } from "../parse";

describe("parseEscritos", () => {
  it("separa el manuscrito en sus 9 capítulos sin perder texto", () => {
    const chapters = parseEscritos(raw);
    expect(chapters.map((c) => c.id)).toEqual([
      "genesis", "bruno", "margot", "oriol", "marino", "rufus", "whitman", "uthingo", "hoguera",
    ]);
    expect(chapters.every((c) => c.paragraphs.length > 0)).toBe(true);
    expect(chapters[8].paragraphs.at(-1)).toMatch(/sangre caliente/);
  });
});

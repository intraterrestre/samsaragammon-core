// src/content/escritos/parse.ts — separa el manuscrito en capítulos
// por las marcas "@@ id | título" (8 dic 2026).
export type Chapter = { id: string; title: string; paragraphs: string[] };

export function parseEscritos(raw: string): Chapter[] {
  const chapters: Chapter[] = [];
  for (const block of raw.split(/^@@ /m)) {
    if (!block.trim()) continue;
    const nl = block.indexOf("\n");
    const head = nl < 0 ? block : block.slice(0, nl);
    const body = nl < 0 ? "" : block.slice(nl + 1);
    const [id, ...rest] = head.split("|");
    chapters.push({
      id: id.trim(),
      title: rest.join("|").replace(/\s+/g, " ").trim(),
      paragraphs: body
        .split("\n")
        .map((p) => p.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    });
  }
  return chapters;
}


// 29 dic 2026 — guardián de privacidad: el código solo puede tocar en
// Supabase las tablas del juego en línea y el perfil. Si alguien añade otra,
// esta prueba falla: hace falta una propuesta escrita aprobada por Federico
// (AGENTS.md §8).
import { expect, it } from "vitest";

const files = import.meta.glob<string>("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
const NOT_USED = /\.(stash|recovered|before-clean|old-before-recovery)\.|__tests__|\/dev\//;

it("solo se usan las tablas permitidas de Supabase", () => {
  const used = new Set<string>();
  for (const [path, code] of Object.entries(files)) {
    if (NOT_USED.test(path)) continue;
    for (const m of code.matchAll(/\.from\(\s*["'`]([^"'`]+)["'`]/g)) used.add(m[1]);
  }
  expect([...used].sort()).toEqual(["game_events", "games", "profiles"]);
});

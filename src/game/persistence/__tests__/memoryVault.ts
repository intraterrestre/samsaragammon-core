// Bóveda de prueba: todo o nada, como IndexedDB, y con fallos a voluntad.
import type { Vault, VaultTx } from "../vault";

export class MemoryVault implements Vault {
  data = new Map<string, unknown>();
  /**
   * "write": falla sin guardar. "all": no responde a nada.
   * "silent": guarda, pero dice que falló (iOS suspendido antes del aviso), una vez.
   */
  broken: "write" | "all" | "silent" | null = null;
  async read(key: string) {
    if (this.broken === "all") throw new Error("down");
    return structuredClone(this.data.get(key));
  }
  async write<T>(work: (tx: VaultTx) => Promise<T>): Promise<T> {
    if (this.broken === "all") throw new Error("down");
    const staged = new Map(this.data);
    const r = await work({
      get: async (k) => structuredClone(staged.get(k)),
      put: (k, v) => void staged.set(k, structuredClone(v)),
      delete: (k) => void staged.delete(k),
    });
    if (this.broken === "write") throw new Error("QuotaExceededError");
    this.data = staged;
    if (this.broken === "silent") {
      this.broken = null;
      throw new Error("vault: timeout");
    }
    return r;
  }
}

/** localStorage de prueba, con lecturas y escrituras que se pueden estropear por clave. */
export class FakeStorage {
  m = new Map<string, string>();
  failGet = new Set<string>();
  failSet = new Set<string>();
  onRemove: ((k: string) => void) | null = null;
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    if (this.failGet.has(k)) throw new Error("SecurityError");
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.failSet.has(k)) throw new Error("QuotaExceededError");
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.onRemove?.(k);
    this.m.delete(k);
  }
}

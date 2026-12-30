// Bóveda de prueba: todo o nada, como IndexedDB, y con fallos a voluntad.
import type { Vault, VaultTx } from "../vault";

export class MemoryVault implements Vault {
  data = new Map<string, unknown>();
  /** "write": falla al confirmar. "all": no responde a nada. */
  broken: "write" | "all" | null = null;
  writes = 0;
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
    this.writes++;
    return r;
  }
}

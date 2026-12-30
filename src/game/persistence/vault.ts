// src/game/persistence/vault.ts — 30 dic 2026, Fase 2.
//
// La bóveda: el único sitio donde se guarda lo que no se puede perder. Esta
// interfaz es el contrato con la futura app de iPhone: si IndexedDB no
// superara las pruebas allí, basta con otra implementación de `Vault`.
//
// Garantía que debe dar cualquier implementación: `write` es todo o nada, y
// cuando su promesa se cumple lo escrito sobrevive a un cierre brusco.

export interface VaultTx {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): void;
  delete(key: string): void;
}
export interface Vault {
  read(key: string): Promise<unknown>;
  write<T>(work: (tx: VaultTx) => Promise<T>): Promise<T>;
}

const DB = "samsaragammon";
const STORE = "kv";
/** Si el almacenamiento no contesta en este tiempo, se trata como un fallo. */
const TIMEOUT_MS = 5_000;

const ask = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

export class IndexedDbVault implements Vault {
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((ok, no) => {
      const timer = setTimeout(() => no(new Error("vault: open timeout")), TIMEOUT_MS);
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onerror = () => no(r.error);
      r.onsuccess = () => {
        clearTimeout(timer);
        const db = r.result;
        // iOS puede cortar la conexión con la app en segundo plano.
        db.onclose = () => (this.db = null);
        db.onversionchange = () => {
          db.close();
          this.db = null;
        };
        ok(db);
      };
    });
    this.db.catch(() => (this.db = null));
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, work: (tx: VaultTx) => Promise<T>): Promise<T> {
    const db = await this.open();
    return new Promise<T>((ok, no) => {
      const t = db.transaction(STORE, mode, { durability: "strict" });
      const s = t.objectStore(STORE);
      let failure: unknown = null;
      let result: T;
      const cancel = (e: unknown) => {
        failure ??= e;
        try {
          t.abort();
        } catch {
          // ya había terminado
        }
        no(failure);
      };
      const timer = setTimeout(() => cancel(new Error("vault: timeout")), TIMEOUT_MS);
      // El éxito es el de la transacción COMPLETA, no el de cada petición.
      t.oncomplete = () => {
        clearTimeout(timer);
        ok(result);
      };
      t.onabort = () => {
        clearTimeout(timer);
        no(failure ?? t.error ?? new Error("vault: aborted"));
      };
      work({
        get: (k) => ask(s.get(k)),
        put: (k, v) => void s.put(v, k),
        delete: (k) => void s.delete(k),
      }).then((r) => (result = r), cancel);
    });
  }

  /** Un segundo intento con conexión nueva, solo si la conexión se había perdido. */
  private async withReconnect<T>(op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (e) {
      const name = (e as { name?: string } | null)?.name;
      if (name !== "InvalidStateError" && name !== "UnknownError") throw e;
      this.db = null;
      return op();
    }
  }

  read(key: string) {
    return this.withReconnect(() => this.run("readonly", (tx) => tx.get(key)));
  }
  write<T>(work: (tx: VaultTx) => Promise<T>) {
    return this.withReconnect(() => this.run("readwrite", work));
  }
}

export const vault: Vault = new IndexedDbVault();

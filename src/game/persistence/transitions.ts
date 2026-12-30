// src/game/persistence/transitions.ts — 30 dic 2026, Fase 2.
//
// «El karma informático»: el jugador puede interrumpir su camino, pero no
// reescribir su pasado. Esta cola pone cada acción en orden:
//
//   recibir → calcular UNA vez → guardar → confirmar → mostrar
//
// No sabe nada de reglas: `reduce` es el motor de siempre. `logical` es lo
// que ya ha ocurrido; `shown`, lo que el jugador ve. Entre los dos solo hay
// un guardado sin confirmar (o una animación que se está dejando terminar).
//
// Cuando no hay que guardar (en línea, dos personas en un aparato), publica
// en el acto, como antes.

/** Una animación que debe verse entre la confirmación y su resultado (la lupa que se aleja). */
export type Hold = { ms: number; onConfirmed?: () => void };

export type TransitionHooks<S, A> = {
  reduce: (s: S, a: A) => S;
  mustSave: (s: S) => boolean;
  save: (s: S) => Promise<void>;
  show: (s: S) => void;
  /** El turno de un estado: distingue una acción pensada para un turno que ya pasó. */
  turnOf: (s: S) => string;
  /** ¿La acción juega? (las de ajustes o presentación no caducan con el turno). */
  plays: (a: A) => boolean;
  onStuck: (error: unknown) => void;
};

export class TransitionQueue<S, A> {
  private hooks: TransitionHooks<S, A>;
  private logical: S;
  private shown: S;
  private running = false;
  private stuck = false;
  /** Cambia al poner otra partida: los guardados viejos ya no publican nada. */
  private epoch = 0;
  private hold: Hold | null = null;

  constructor(initial: S, hooks: TransitionHooks<S, A>) {
    this.logical = initial;
    this.shown = initial;
    this.hooks = hooks;
  }

  setHooks(hooks: TransitionHooks<S, A>) {
    this.hooks = hooks;
  }

  current(): S {
    return this.logical;
  }

  /**
   * Devuelve false si la acción no cambia nada o llega tarde (segundo toque
   * mientras se guarda el primero). `hold`: al CONFIRMARSE la decisión se avisa
   * (la lupa empieza a alejarse) y pasado ese tiempo se muestra el resultado.
   */
  send(action: A, hold: Hold | null = null): boolean {
    if (this.stuck) return false;
    const h = this.hooks;
    if (h.plays(action) && this.logical !== this.shown && h.turnOf(this.logical) !== h.turnOf(this.shown)) return false;
    const next = h.reduce(this.logical, action);
    if (next === this.logical) return false;
    this.logical = next;
    if (hold) this.hold = hold;
    if (!this.running && !hold && !h.mustSave(next)) {
      this.shown = next;
      h.show(next);
    } else if (!this.running) {
      void this.drain();
    }
    return true;
  }

  /** Pone otra partida (nueva o recuperada). Descarta lo que estuviera pendiente. */
  adopt(state: S) {
    this.epoch++;
    this.running = false;
    this.stuck = false;
    this.hold = null;
    this.logical = state;
    this.shown = state;
    this.hooks.show(state);
  }

  /** ¿Todo lo ocurrido está ya a la vista? */
  settled(): boolean {
    return this.logical === this.shown && !this.stuck;
  }

  /** Vuelve a intentar guardar EL MISMO resultado pendiente; nunca lo recalcula. */
  retry() {
    if (!this.stuck) return;
    this.stuck = false;
    void this.drain();
  }

  private async drain() {
    const epoch = this.epoch;
    this.running = true;
    try {
      while (this.logical !== this.shown) {
        const s = this.logical;
        if (this.hooks.mustSave(s)) await this.hooks.save(s);
        if (epoch !== this.epoch) return;
        const hold = this.hold;
        if (hold) {
          this.hold = null;
          hold.onConfirmed?.();
          await new Promise((r) => setTimeout(r, hold.ms));
          if (epoch !== this.epoch) return;
        }
        this.shown = s;
        this.hooks.show(s);
      }
    } catch (error) {
      if (epoch !== this.epoch) return;
      this.stuck = true;
      this.hooks.onStuck(error);
    } finally {
      if (epoch === this.epoch) this.running = false;
    }
  }
}

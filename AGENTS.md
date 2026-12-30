# AGENTS.md — Samsaragammon

Nota de traspaso para cualquier agente de código (Codex, Claude Code u otro) que trabaje en este repositorio.
Escrita por Claude Code el 29 dic 2026, con el acuerdo de Federico García (dirección creativa y decisión final).
Corregida el mismo día tras la auditoría de Codex (ver §13).

**Antes de modificar ningún archivo:** lee esta nota entera, audita el repositorio y deja tus dudas por escrito. La primera tarea de un agente nuevo es entender, no cambiar.

---

## 1. Qué es Samsaragammon

Juego de tablero original de Federico García, construido sobre su pintura (*Curvism instead Cubism*). Es una rueda de 24 casillas, que son los seis reinos del Samsara. Cada jugador tiene seis Avatares y tres Venenos: Cochino, Serpiente y Gallo. Se juega con dos dados. Se juega contra Buddha (el bot) o en línea.

Partes del juego que cualquier cambio debe respetar:

- **El Flechazo**: el juego original completo, la experiencia de la rama `main`. Usa el bot `v2`.
- **Samsara Matrix**: las seis «cintas», niveles de aprendizaje con perfiles de reglas propios. Hoy se juegan Bruno, Margot y Oriol. Solo existen en `premortem` y se abren por URL (ver §6).
- **Mara**: la pintura de Mara ocupa la mitad izquierda de la pantalla y es parte de la experiencia artística. No se quita; como mucho se reduce durante la partida.
- **Nidanas, 666 (apuesta de la Serpiente), 777 (perdón), lotos, Fandango (intercambios), Rayo, Vestigium (la huella del jugador) y el Espejo (lecturas de la huella).**

### Los cuatro principios (30 dic 2026)

Obligatorios para cualquier agente y cualquier plataforma. Una propuesta que incumpla uno necesita la aprobación expresa de Federico.

1. **El karma informático.** El jugador puede interrumpir su camino, pero no reescribir su pasado. *Todo resultado se guarda y se confirma antes de mostrarse.*
2. **El derecho al silencio.** El Samsara recuerda dónde lo dejaste, pero no te pregunta dónde estuviste. *No se guardan horas, ni ausencias, ni sus motivos.*
3. **La neutralidad del Espejo.** Vestigium observa, el Espejo devuelve la observación y el jugador interpreta. Un perdón 777 no es un pase: se anota como `forgive`, sin puntuarlo ni atribuirle motivo. Los registros antiguos que los confunden no se reinterpretan. Vestigium sabe qué capturas eran posibles, no cuáles vio el jugador: una oportunidad no aprovechada nunca se describe como renuncia, contención ni elección. Solo el 777, que pregunta expresamente «capturar o perdonar», es una elección explícita. **Provocar sin prejuzgar:** el Espejo conserva su carácter provocador, poético y psicológico, pero pregunta en abierto; no ofrece motivos entre los que elegir («¿compasión o miedo?», «¿valentía o descuido?»). En Bruno no hay preguntas reflexivas: hechos y frases físicas; «Hambre de Fantasma» nombra la naturaleza de su reino, nunca al jugador.
4. **La simplicidad tecnológica.** Utilicemos la solución más sencilla que haya demostrado ser suficientemente fiable para proteger el camino del jugador.

## 2. Ramas y protocolo

| Rama | Quién | Qué |
|---|---|---|
| `main` | **nadie** sin autorización expresa de Federico | Producción. El Flechazo. |
| `premortem` | Claude Code | Motor, reglas, cintas, bot, simulaciones, **y toda la adaptación visual** (pantallas pequeñas incluidas). |
| `ios-app` | Codex | Solo lo nativo: Capacitor, carpeta `ios/`, permisos, vibración, audio en segundo plano, reposo, iconos y pantalla de inicio, compilación y firma. |

Las demás ramas remotas (`play-with-buddha/*`, `recovery-30-june`, `stack-engine-test`) son históricas. No se tocan.

Reglas:

1. **Un solo motor de juego.** Reglas, interfaz y diseño adaptable pertenecen al código común (`premortem`). Si `ios-app` necesita un cambio de pantalla o de reglas, se pide en `premortem`; no se hace en `ios-app`.
2. **Nunca dos agentes en la misma rama.**
3. `ios-app` sale de `premortem` y se pone al día con ella a menudo: `git merge origin/premortem`. Nunca al revés sin revisión.
4. **Ningún cambio de reglas sin autorización de Federico.** Esto incluye pesos del bot que cambien el equilibrio, dados, perfiles de cinta, 666, 777, lotos y Nidanas.
5. **No manipular los dados ni introducir ventajas ocultas.** Los dados se tiran con `Math.random()` dentro del reducer (`rollDie`), igual para los dos jugadores; no hay un generador aparte ni con semilla. El bot no ve tiradas futuras. Consecuencia: repetir las mismas acciones **no** reproduce la misma partida. En línea viaja el estado resultante y el otro cliente nunca repite el sorteo; al guardar una partida hay que guardar el estado, no las acciones.
6. **El Flechazo queda intacto.** Todo lo de las cintas está detrás de `beltMode` / `GameState.belts`. Sin esos campos, el juego se comporta como en `main`.
7. Los agentes pueden revisar y cuestionar el trabajo del otro, pero no modificarlo unilateralmente.
8. Las simulaciones y las pruebas mandan sobre las opiniones.

## 3. Cómo ponerlo en marcha

```bash
npm install
npm run dev          # Vite; necesita VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local
npx tsc -b           # tipos (hoy hay 2 avisos TS6133 conocidos en GameShell.tsx, líneas ~1087 y ~1090)
npm run build        # vite build → dist/
npx vitest run --exclude 'src/dev/sim/**'   # pruebas unitarias (todas en verde)
```

**Sin esas dos variables el juego no arranca**: `createClient("")` lanza un error al cargar el módulo. Sin Supabase real, el juego local funciona con valores de relleno:
`VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=x npm run dev`

Despliegue: Vercel construye cada rama. La vista previa de premortem es
`https://samsaragammon-core-git-premortem-samsaragammon.vercel.app/`.

Stack: React 19, TypeScript 5.9, Vite 7, Vitest 4, Supabase JS 2. Sin librerías de estado ni de interfaz: estilos en línea y CSS propio.

## 4. Mapa del código

### Motor (sin React — lo que debe compartirse entre web y app; usa `Math.random()` y `Date.now()`)

| Ruta | Qué hace |
|---|---|
| `src/game/types.ts` | Tipos centrales: `GameState`, `MoveOption`, `PlayerId`… |
| `src/game/state/state.ts` | Estado inicial. |
| `src/game/state/reducer.ts` | **Todas las transiciones del juego.** Acciones como `ROLL`, `MOVE`, `PROPOSE_SNAKE_BET`, `REFUSE_SNAKE_BET`, `REFUSE_TRADE_OFFER` (con `skySign`, la «señal del cielo»)… |
| `src/game/rules/` | Movimientos legales (`legalMoves.ts`, `getMoveOptionsForPlayer.ts`), vista previa e impulso de Veneno. |
| `src/game/belts/belts.ts` | Perfiles de las cintas (`BeltProfile`, `BELTS`), dados por Veneno (`MARGOT_DICE`), retroceso, escudo del Rayo. |
| `src/game/bot/buddhaBot.ts` | Buddha. Políticas `v2` (Flechazo), `tactico` y `tactico-sk` (cintas). Los pesos están en `TACTIC`. `evaluate(state, player, policy)`. |
| `src/game/observer.ts` | Lo que Vestigium anota en las cintas, sin React. |
| `src/game/decisionDiary.ts` | Diario de decisiones: qué podía hacer el jugador, qué eligió y por qué no se juntó (`why`). |
| `src/game/insight.ts`, `src/game/Vestigium.ts` | Huella de la partida y Vestigium final. |
| `src/game/persistence/` | Guardado de partidas contra Buddha (§15). |
| `src/game/time/` | Reloj central del Vestigium. `activeClock.ts` es el reloj de presencia: se detiene con la app oculta, el teléfono bloqueado o el equipo dormido. **Para medir al jugador, usa siempre `activeNow()`, no `Date.now()`.** |
| `src/game/moveHints.ts` | Avisos ⚠️ ⚔️ 🛡️ de cada jugada. |
| `src/game/snakeBet.ts`, `src/game/dharma777.ts`, `src/game/nidanas.ts` | 666, 777, Nidanas. |

### Interfaz

| Ruta | Qué hace |
|---|---|
| `src/App.tsx` | Arranque, modos (local / en línea / cintas), parámetros de URL, perfiles de cinta. |
| `src/UI/GameShell.tsx` | La partida: turnos, bot, dados automáticos, diario, avisos. Es grande (~4.400 líneas); edítalo con cuidado. |
| `src/game/Board.tsx` | El tablero: rueda, fichas, toques, insignias. |
| `src/UI/MoveEmanations.tsx`, `src/UI/MoveOptionsPanel.tsx` | Líneas de jugada y burbujas de casilla. En pantallas bajas se agrandan (`SMALL`). |
| `src/UI/BeltIntro.tsx`, `src/UI/BeltTrace.tsx`, `src/UI/RealmWheel.tsx` | Introducción de cinta, Espejo de la cinta y rueda de reinos con glosario. |
| `src/fandango/FandangoWindow.tsx` | Ofertas: 666, intercambios y botón «NO SEAS ABUSADOR ⚡». |
| `src/mara/` | Capa y pintura de Mara. |
| `src/i18n/es.ts`, `src/i18n/en.ts` | **Todos los textos.** El español manda; cada clave nueva va en los dos archivos. |

### Archivos que NO se usan

`*.stash.*`, `Board.before-clean.tsx`, `Board.old-before-recovery.tsx`, `Board.recovered.tsx`, `index.stash.html`, `vite.config.stash.ts` y `recovery_diffs/` son restos de una recuperación de julio de 2026. No los edites ni los borres sin preguntar a Federico.

## 5. Reglas que deben preservarse (resumen)

- Tablero: 1–4 Asuras (rojo), 5–8 Devas (blanco), 9–12 Pretas (negro), 13–16 Infiernos (morado), 17–20 Animales (amarillo), 21–23 y 0 Humanos (azul).
- Un Avatar capturado renace en una casilla libre al azar fuera de Humanos.
- Cintas: Bruno = ignorancia (Cochino), Margot = miedo y dolor (Serpiente), Oriol = codicia y control.
  - Desde Oriol, el destino es **Humanos** con los seis Avatares, cada uno con su loto.
  - El loto por llegada limpia exige no haber sido capturado nunca. Si no, solo vuelve con el 666 o el 777.
- Principio de canon: cada cinta conserva las herramientas de las anteriores. Por ejemplo, el «Bruno interior» de Margot y Oriol conserva el retroceso.
- El documento de diseño vivo es «Samsara Matrix: laboratorio de las seis cintas», en Claude Docs. Además están las notas de `docs/` (`PREMORTEM_PENDIENTES.md`, `PENDIENTES_DISENO.md`, `VESTIGIUM_INVENTARIO.md`…).

## 6. Enlaces de prueba (premortem)

- `?cinta=oriol`: Oriol contra Buddha-Oriol.
- `?cinta=bruno-margot&retro=1`: tú eres Bruno contra Buddha-Margot, con retroceso.
- `?cinta=margot-bruno&retro=1`: tú eres Margot contra Buddha-Bruno.
- `?cinta=margot`, `?cinta=bruno`: espejos.
- `?dados=cochino|serpiente`: variantes de dados por Veneno.

Sin `?cinta`, se juega el Flechazo.

## 7. Pruebas y simulaciones

- Unitarias: `src/**/__tests__/*.test.ts`. Todas deben seguir en verde.
- Simulaciones bot contra bot: `src/dev/sim/belts.sim.test.ts`, con las mismas semillas para comparar variantes. Ejemplo:
  ```bash
  SIM_BELTS=oriol SIM_N=400 SIM_POLICY=tactico:tactico SIM_OUT=src/dev/sim/results/<fecha>-<nombre> \
    npx vitest run src/dev/sim/belts.sim.test.ts
  ```
  Métricas: % de victorias, capturas, cambios de líder, remontadas, caídas desde 5/6, Avatares del perdedor, duración, Venenos, karma (lotos, 666, 777, Nidanas).
  Resúmenes: `src/dev/sim/summarizePolicies.py` y `summarizeVenoms.py`. Resultados en `src/dev/sim/results/`.
  Las simulaciones fallan al escribir en `/dev/stdout` en algunos entornos; es un fallo conocido y no afecta a los resultados.

## 8. Vestigium, Supabase y datos de jugadores

- **Hoy todo lo personal vive en el navegador** (`localStorage`):
  - Vestigium final: últimas 12 partidas.
  - Contadores de por vida.
  - Huella y diario de cintas.
  - Preferencias.
  - Último informe de atasco (`samsara_stall`), con un solo informe anterior dentro.
  Todo acceso va dentro de `try/catch`.
- **La partida contra Buddha se guarda** en IndexedDB (§15). Dos personas en un aparato: no se guarda, como antes.
- **Lo que guarda Vestigium y el camino no lleva horas** (Fases 1 y 2.1). `makeGameId()` da un identificador opaco; `timelessState()` y `cleanFinal()` retiran las horas campo a campo. Si añades una marca de tiempo a `GameState`, quítala en `timelessState`: hay una prueba que falla si no. En una partida en línea, el estado sí viaja con horas a Supabase: pendiente.
- `FinalVestigium.clock` dice con qué reloj se midió. Si falta, no se sabe, y **su ritmo no se compara** con el de otras partidas.
- **Principio del Vestigium y de Dharma Lab (Federico, 29 dic 2026):** no interpretar como comportamiento psicológico aquello que pueda explicarse por una circunstancia técnica o ambiental.
- **Vestigium distingue lo que observa de lo que interpreta (30 dic 2026):**

  | Tiempo | Qué es | ¿Se mide? |
  |---|---|---|
  | Cronológico | Todo lo transcurrido | Sí, `Date.now()` |
  | Activo | Con la app a la vista | Sí, `activeNow()` |
  | De decisión | Tiempo activo entre poder elegir y elegir | Sí, `TimeKeeper` y diario |
  | De reflexión real | Lo que ocurre en la mente del jugador | **No se puede medir** |

  Una pantalla encendida no demuestra que alguien esté pensando. Los textos describen el ritmo y, como mucho, preguntan; nunca afirman una intención.
- **Supabase** (`src/lib/supabaseClient.ts`, `src/lib/gameService.ts`) solo se usa para el juego en línea: tablas `games` y `game_events` (ver `supabase_multiplayer*.sql`), `profiles` (una fila por usuario, sin nombre) e inicio de sesión (`LoginScreen.tsx`, o anónimo al jugar en línea).
  - Hasta el 29 dic 2026 el código también enviaba cada tirada a las tablas `runs` y `events` si había una sesión abierta, incluso contra Buddha. Eliminado en `premortem`. **`main` todavía lo hace**: su corrección necesita una autorización aparte de Federico. No se han consultado ni borrado los datos que pueda haber.
  - `src/lib/__tests__/privacy.test.ts` falla si el código toca una tabla que no esté en la lista permitida.
  - El SQL de `runs`, `events` y `profiles` no está en el repositorio.
  - El servidor no valida las reglas: cada cliente envía el estado completo.
  - Límites conocidos, sin corregir: `updateGameState` da por buena una escritura que no modificó ninguna fila; no se vuelve a pedir la partida al regresar a la app; una jugada que falla por falta de red no se reintenta.
- `public/sw.js` es el service worker (`samsaragammon-v3`). Solo atiende peticiones GET del mismo origen; Supabase va directo. Solo guarda `/` e `/index.html`: **el juego no funciona sin conexión**. Si cambias recursos precacheados, sube la versión.

**Datos de jugadores humanos (pendiente, diseño acordado por Federico):** la privacidad va desde el diseño.
- Consentimiento explícito antes de registrar nada fuera del navegador.
- Protección de datos del Reino Unido (UK GDPR).
- Un identificador aleatorio no basta para el anonimato. Los datos tienen que ser mínimos:
  - sin texto libre;
  - sin marcas de tiempo exactas, solo duraciones;
  - sin datos del dispositivo más allá de lo imprescindible.
- Borrado a petición del jugador.
- Nada de esto se implementa sin una propuesta escrita aprobada por Federico.

## 9. Imágenes, animación, música y voces

- Imágenes en `src/assets/`: `avatars`, `busts` (fichas con cara, `*_P1/P2.webp`), `pieces`, `nidanas`, `samsara`, `cinematics`, `video`, `intro`, `genesis`, `master`, `parade`…
  - Formato preferido: `.webp`.
  - Las imágenes son obra de Federico. No se generan ni se sustituyen sin su permiso.
- Sonidos en `src/assets/sounds/` (32 archivos, mayoría `.mp3`). Créditos en `docs/CREDITOS_SONIDOS.md`.
  - Gritos de Avatar: `bruno_grito`, `margot_grito`, `oriol_quejido`…
  - Dados, capturas, trueno del Rayo, 777, Fandango…
- Reproducción: con `new Audio(...)` en `Board.tsx`, `AvatarParade.tsx`, `ChampionParty.tsx` y `thunder.ts`.
- `src/UI/audioUnlock.ts` desbloquea el audio en iOS tras el primer toque.
  - En la app nativa, el audio en reposo y la vibración son tarea de `ios-app`, a través de los plugins de Capacitor.
  - La lógica de cuándo suena cada cosa no cambia.
- Animaciones en CSS (`src/styles/`, `src/UI/*.css`) y en estilos en línea. Respetan `prefers-reduced-motion` donde ya está previsto.

## 10. Pantalla y móvil

- `index.html` ya declara `viewport-fit=cover` y está preparado para «Añadir a pantalla de inicio». `public/manifest.webmanifest`: `standalone`, `landscape`.
- La partida se diseña en apaisado. El objetivo prioritario es el **iPhone 12 apaisado**: 844×390 px CSS, y menos alto en Safari con barras.
- Las adaptaciones a pantallas pequeñas van en el código común, con `@media (orientation: landscape) and (max-height: 500px)` o la constante `SMALL`. Así sirven para la web y para la app.
- En Capacitor, las zonas seguras (notch, barra inferior) se manejan con `env(safe-area-inset-*)` en el CSS común.

### Lupa de jugada (29 dic 2026)

Es una «cámara» que pasa de la perspectiva contemplativa (toda la rueda sobre la pintura de Mara) a la de acción (el Avatar elegido y sus destinos). **Solo presentación**: no toca el motor ni el estado. Solo funciona en las cintas; el Flechazo no la tiene.

- Cálculo puro en `src/UI/lupa.ts`: `computeLupaFrame(posiciones, trackSize, escalaDeEscena)` devuelve `{k, tx, ty}` o `null`. Las pruebas están en `src/UI/__tests__/lupa.test.ts`.
  - Encuadra la casilla de origen y **todos** los destinos legales, también los de cada Veneno en la vista previa de dos Venenos. Los coloca a la derecha de los dados (`LUPA_REGION`).
  - El acercamiento es dinámico: el mayor que los encuadra a todos, hasta que una casilla mida unos 44 px en pantalla (×1,25 de holgura), con un tope de 3×. Es un objetivo, no una garantía: con destinos muy separados o poca altura (Safari con barras) puede quedarse por debajo.
  - Si acercar no ayuda (destinos repartidos por media rueda), no acerca.
- Integración en `src/game/Board.tsx` (busca «LUPA DE JUGADA»):
  - Se aplica como `transform` sobre `.ringWrap`. Los dados, las burbujas y los avisos de fuera del anillo no se mueven.
  - Se activa cuando es tu turno real, la fase es `rolled`, hay un Avatar elegido con jugadas y no hay un 666 ni un intercambio pendiente.
  - `chooseMove` envuelve `onChooseMove`: si la lupa está puesta, primero vuelve a la vista completa (320 ms) y después juega. Así se ve el viaje del Avatar. Las tres formas de elegir pasan por ahí: línea, burbuja de casilla y tocar una ficha en el destino.
  - Botón `⤢`: vuelve a ver toda la rueda sin jugar. Botón `🔍`: acerca otra vez.
  - Interruptor `🔍 sí/no`, guardado en `localStorage` (`samsara.lupa`). Viene encendido por defecto si la pantalla mide menos de 500 px por el lado corto.
  - Con `prefers-reduced-motion` no hay animación y la jugada es inmediata.
  - `MoveEmanations` recibe `zoomed` para no agrandar dos veces los avisos ⚠️ ⚔️ 🛡️ en móviles.
- **Codex: no dupliques nada de esto en `ios-app`.** La app recibe la lupa al traer los cambios de `premortem`.

## 11. Para Codex: tareas pendientes (30 dic 2026)

**Estado:** la auditoría inicial (sobre `797b23a`) está hecha y el Bloque 0 está en `premortem`. Trabaja siempre sobre el último commit de `origin/premortem`, no sobre `797b23a`.

**Ahora, solo lectura.** No modifiques `main` ni `premortem`, y **no crees `ios-app` hasta que Federico lo autorice**:

- Contrasta las correcciones del Bloque 0 e intenta refutar los cinco hallazgos de Claude: reloj con el teléfono bloqueado, crecimiento de `samsara_stall`, regreso a una partida en línea, huella temporal perdida al recargar y peso de la compilación.
- Examina `src/game/time/activeClock.ts` dentro de WKWebView: ¿llegan `visibilitychange` y `pagehide` al bloquear la pantalla?
- Evalúa el guardado de partidas con dos copias versionadas.
- Presenta el plan del prototipo: cómo se medirán memoria, audio, arranque y tamaño. **No optimices los recursos audiovisuales todavía**: hace falta la medida original.

**Después, con la autorización de Federico:**

1. Crea `ios-app` desde el último `premortem`.
2. Añade Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`) con `webDir: "dist"`. Sin tocar `src/`, salvo puntos de enganche mínimos y aislados, acordados antes.
3. La compilación y la firma de iOS exigen Xcode en macOS: en el Mac de Federico o en un servicio de compilación en macOS. TestFlight exige la cuenta del Apple Developer Program.
4. Las primeras pruebas con personas se hacen por la web. TestFlight viene después.

## 12. Estilo de trabajo con Federico

- Escribe en español, en lenguaje llano y con precisión técnica.
- Comentarios de código fechados, con el porqué. Ejemplo: `// 29 dic 2026 — Federico (iPhone 12): …`
- Antes de cualquier cambio de reglas o de equilibrio: propuesta, simulación y luego decisión de Federico.
- Confirma cada cambio con `tsc`, `vite build` y las pruebas antes de subirlo.
- Federico prueba en vivo en su iPhone y en su ordenador, y responde con capturas y huellas de partida.

## 13. Acuerdos del 29 dic 2026 (auditoría de Codex, revisión de Claude)

Decisiones de Federico:

- Primera beta de iPhone: el juego **contra Buddha**. El multijugador puede esperar.
- El tiempo contra Buddha y el del Vestigium se congelan cuando la app no está a la vista.
- El prototipo de Capacitor se adelanta. Es para medir (memoria, audio, arranque) antes de optimizar nada.
- Supabase no se reactiva ni se borran datos históricos sin una decisión independiente.

Tres vías en paralelo:

| Vía | Quién | Qué |
|---|---|---|
| A | Claude | Cintas, Avatares, Buddha, simulaciones. |
| B | Claude, con revisión de Codex | Base común: guardado de partidas, privacidad, estabilidad, sincronización. |
| C | Codex | `ios-app`: Capacitor, memoria, audio, iPhone. |

Las vías A y B van en commits separados. Toda cinta nueva guarda su estado de reglas en `GameState`, para que la partida se pueda recuperar.

## 14. Contrato de continuidad (30 dic 2026)

Aprobado por Federico tras el consenso de Claude, Codex y ChatGPT. Se implementa en `premortem` por fases separadas: **1 privacidad (hecha)**, **2 y 2.1 persistencia (hechas)**, 3 continuidad, 4 validación.

- IndexedDB con durabilidad estricta. Si no supera las pruebas en iPhone, un archivo nativo único con escritura atómica; SQLite solo si se demuestra necesario.
- Un camino recuperable por cinta (la del jugador humano) y otro para el Flechazo. Dentro van el perfil del rival y las variantes. Antes de sustituir un camino ocupado, se avisa.
- Cada acción se calcula **una sola vez**, se guarda, se confirma la transacción y entonces se muestra. Acciones en orden; una revisión antigua nunca pisa una nueva.
- Un solo estado por camino, sin copia anterior jugable. Ningún retroceso silencioso.
- Al terminar: Vestigium, contadores y retirada del guardado en una misma transacción, o de forma que repetirla no duplique nada, con el identificador de la partida como clave.
- Sin espacio: el resultado pendiente sigue oculto. Seguir sin guardar exige confirmar antes que el guardado de ese camino se ha borrado.
- Desde 30 minutos fuera, o en caso de duda, nueva sesión, sin mensajes. Desde 24 horas, recepción de Buddha. Sin caducidad. No se guarda la duración de la ausencia.
- Un Vestigium por partida terminada; ninguno por partida abandonada, que tampoco se cuenta. El Espejo no compara ritmos entre sesiones.
- Tocar un destino legal compromete la jugada (Federico, 30 dic 2026). Se guarda en el acto; la lupa se aleja después y entonces se ve el movimiento.
- iPhone: cien cierres forzados tras ver los dados, con cero tiradas distintas. El 666 aceptado y en curso se prueba aparte.

## 15. Cómo funciona el guardado (Fases 2 y 2.1)

Todo está en `src/game/persistence/`. Base IndexedDB `samsaragammon`, almacén `kv`, claves `path:<cinta>` y `trace`. Los hallazgos y sus pruebas, en `docs/HALLAZGOS.md`.

> **Cada camino tiene un único pasado válido.** Ninguna ventana, interrupción, recuperación o actualización puede sustituirlo por otro que ya haya quedado atrás. (Codex)

| Archivo | Qué hace |
|---|---|
| `vault.ts` | Interfaz `Vault` (contrato para iOS) e implementación con IndexedDB `strict`. El éxito es el de la transacción completa. |
| `transitions.ts` | La cola: calcular una vez → guardar → confirmar → mostrar. |
| `paths.ts` | Una casilla por camino: `{ lease, game }`. Abrir, guardar, retirar, validar. |
| `trace.ts` | Vestigia terminados y contadores. |
| `side.ts` | Lo necesario fuera de `GameState`: huella, tiempo, memoria de Buddha y elección del 777. |
| `../observer.ts` | Lo que Vestigium anota en las cintas. Sin React. |

**La vigencia (`lease`).** Identificador opaco que cambia al abrir, retirar o terminar un camino. Solo quien tiene la actual puede escribir, retirar o terminar. La casilla nunca se borra: queda vacía con otra vigencia. Por eso una ventana antigua no puede hacer nada, sin recordar qué partidas se abandonaron.

**El historial.** Vive solo en la bóveda. `localStorage` es un buzón: lo que dejaron versiones anteriores se recoge, se confirma y se retira. Nunca se sustituye una colección por otra. «Ilegible» no es «vacío».

Reglas al programar:

- **Toda acción pasa por `dispatch` / `dispatchBase` de `App.tsx`.** Otra vía hacia el estado se saltaría el guardado.
- El estado se recupera con las reglas con las que empezó. Los efectos que aplican `?cinta`, `?perdon`, `?reloj`… se saltan si `resumedRef` está activo.
- Si añades algo a `GameState`, debe poder clonarse. Si añades memoria fuera de él que afecte a la partida, va en `side.ts`.
- `side` se guarda junto a cada acción, pero describe el paso **anterior**. Es seguro solo si lleva lo necesario para deducir lo que ocurrió en el último. Si añades algo que no se pueda deducir, guarda también su «antes», como `trade`.
- Lo que se elige sin cambiar el estado (el 777) se guarda con `onKeepSide()` antes de mostrarse.
- **La prueba de las gemelas (`twins.test.ts`) es permanente.** Compara una partida continua con otra que se cierra en cada paso. Si añades memoria nueva a la partida, añádela también ahí.
- La función que recibe `Vault.write` no puede esperar red, temporizadores ni nada que no sea la propia transacción.

**Tres versiones distintas:**

| Versión | Qué dice | Al cambiar |
|---|---|---|
| `SAVE_FORMAT` | Forma del registro | Escribe la conversión en `upgrade()` y su prueba. |
| `RULES_VERSION` | Contrato de reglas | Solo si una partida empezada ya no puede continuar. Dejaría de poder abrirse: decide Federico. |
| `BUDDHA_VERSION` | Política de Buddha | Informativa. No impide abrir. |

Un cambio de motor que no suba `RULES_VERSION` se aplica también a las partidas ya empezadas. Antes de publicarlo, comprueba con una partida guardada de la versión anterior si es compatible, si necesita conversión o si hay que preguntar a Federico. No se guardan motores antiguos completos.

**Confirmaciones ambiguas (iOS).** Si el almacenamiento falla sin decir si llegó a guardar, `paths.ts` y `trace.ts` consultan el registro antes de darlo por perdido. Falta probarlo en WKWebView.

## 16. Mesa de móvil (30 dic 2026, en prueba)

«Decidir a la izquierda, mirar a la derecha». En un teléfono apaisado (menos de 500 px de alto), durante la partida normal, la rueda ocupa todo el alto y las decisiones salen a la izquierda, una cada vez: Avatar → Veneno → destino. Mara queda de fondo, atenuada; la pintura entera vuelve en la bienvenida, los nacimientos y el final. Federico pidió verla antes de decidir: **no es definitiva**.

- **Solo presentación.** `src/UI/tableLayout.ts` calcula la distribución, `tableStep.ts` ordena las jugadas legales en pasos y `PhoneTable.tsx` las dibuja. Llama a las mismas funciones que los toques en la rueda, que sigue respondiendo.
- `?mesa=no` vuelve a la pantalla anterior y `?mesa=si` la recupera. Se recuerda en el aparato.
- No se activa en tabletas, ordenador ni cintas, que conservan su lupa.
- La escena está desplazada: lo que se abra a pantalla completa debe salir de ella con `outOfScene`.
- Los estilos cuelgan de `html.mesaMovil`. Codex: no la dupliques en `ios-app`.

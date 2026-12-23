# Inventario maestro del Vestigium

23 dic 2026. Pedido de Federico (con la arqueología de ChatGPT, enero–diciembre 2026): antes de prometer lecturas, saber cuáles calcula el código de verdad. Auditado contra el código de `premortem` (commit a0b1d57).

Máximas que rigen todo: **«Vestigium es la autobiografía del jugador escrita por sus decisiones, no por sus victorias»** (Canon, 28 jul). **«Los dados crean las circunstancias. Tus decisiones crean los patrones»** (14 ago). **«El Samsara te observa, pero no te juzga.»**

---

## 1. Lo que el juego registra hoy

| Fuente | Qué guarda | ¿Sirve en las cintas? | ¿Sobrevive a la partida? |
|---|---|---|---|
| `insight.ts` (huella de cintas, 23 dic) | Jugadas, ocasiones de comer, capturas hechas, veces capturado, jugadas dejando un Avatar solo, Rayos, Veneno usado, momento decisivo, Avatares en el destino | Sí (solo cintas, solo el humano) | Sí, dentro del FinalVestigium |
| `timeTrace.ts` (11 dic) | Tiempo por jugada, tiempo voluntario por contexto (Big Head School, Espejo, Fandango, 666, 777), ritmo tras perder una ficha y yendo por detrás, primera y segunda mitad | Sí | Sí, dentro del FinalVestigium |
| `FinalVestigium` | Resultado, tiradas, capturas, visitas a Mara, duración, + las dos anteriores | Sí | **Solo las últimas 12 partidas, en este navegador** |
| Contadores de por vida (`insight.ts`) | Partidas terminadas, cintas ganadas | Sí | Sí, en este navegador |
| `decisionSignature` | Huellas de Veneno, elecciones A/B/AB/ECO, IMPACT/RISK/SAFE/PROGRESS, compasión, capturas | **No fiable en las cintas**: las huellas de Veneno quedan en 0 y las «ocasiones vistas» se cuentan distinto que las capturas | No |
| `patternEngine` | Elecciones con alternativa, capturas cuando había alternativa, visitas y saltos de reino, rachas, volatilidad, 7 tipos de evento | Parcial: **una sola instantánea mezcla a los dos jugadores** | No |
| `behavior` | Patrón estable por jugador (AGGRESSIVE / REACTIVE / WANDERING / STEADY) — lo usa el Espejo | Sí | No |

### Las cuatro preguntas de ChatGPT

| | ¿Se registra? |
|---|---|
| **Lo que hizo el jugador** | Sí: la jugada elegida (`lastMove`), solo como contadores. |
| **Lo que podía hacer** | Solo en parte: «había una captura posible». No se guarda el resto de alternativas. |
| **Lo que estaba obligado a hacer** | **No.** Ni el impulso del Cochino, ni «solo había una jugada», ni los pases. |
| **Lo que ocurrió por azar** | **No.** Los dados de cada tirada no se guardan. |

**Conclusión:** hoy medimos *qué hizo*, pero casi nada de *qué podía hacer, qué le obligaron ni qué le tocó*. Sin eso, la mayoría de las lecturas profundas serían invenciones.

---

## 2. Las 20 lecturas, clasificadas

- **A — Ya calculable** con lo que se registra.
- **B — Cruce de datos existentes**: falta una pieza pequeña dentro de la partida.
- **C — Hace falta registrar algo nuevo** (casi siempre el *diario de decisiones*, ver §3) o **historia larga** (cuenta).

| # | Lectura | Clase | Qué falta |
|---|---|---|---|
| 1 | **El instinto** (atacar 7 de 10 cuando había alternativa) | **A** | Nada: ya es la carta «Tu instinto». |
| 8 | **La oportunidad** (capturas que dejaste pasar por avanzar) | **A** | Nada: ocasiones − capturas. |
| 4 | **La protección** (más parejas cerca de la victoria) | B | Partir «dejaste un Avatar solo» según tu progreso (antes / después de 4 de 6). |
| 5 | **Reacción ante la adversidad** (más capturas tras perder un Avatar) | B | Contar capturas en los turnos siguientes a perder una ficha (el tiempo ya se mide así). |
| 6 | **El regreso de Mara** (recuperar una formación perdida) | B | Contar caídas desde 5 de 6 y recuperaciones. |
| 7 | **Tu paciencia** (pensar más cerca del final) | B | Etiquetar cada tiempo de jugada con tu progreso. |
| 15 | **Tu adaptación** (jugar distinto contra Bruno que contra Whitman) | B | Guardar la cinta del rival en la huella; comparar entre partidas guardadas. |
| 17 | **La remontada** (4 en Mara y recuperarte) | B | Guardar el máximo de fichas en Mara y si después ganaste. |
| 18 | **El descubrimiento** (primera vez que usas el Rayo, la pareja…) | B | Marcas de «primera vez» de por vida. |
| 19 | **Tus tres Venenos** (cómo cambió su uso) | B | Ya se cuenta el Veneno usado; falta guardar cuáles tenías disponibles (con uno solo, no significa nada). |
| 9 | **El riesgo** (dejar una ficha expuesta pudiendo formar pareja) | C | Diario: ¿había una jugada que formaba pareja? |
| 12 | **El perdón** (777 teniendo otras vías) | C | Diario: alternativas en el momento del 777. Solo en cintas con 777. |
| 13 | **Tu relación con el azar** (dados malos y cambio de estrategia) | C | Diario: dados de cada tirada. |
| 14 | **Tu relación con el conocimiento** (consultar al Buda Azul y cambiar) | C | Diario: qué jugada siguió a cada consulta. |
| 16 | **Tu punto ciego** (descartar siempre la misma alternativa) | C | Diario: tipo de cada alternativa descartada. |
| 10 | **El apego** (guardar Nidanas pudiendo usarlas) | C | Cintas con Nidanas (Oriol en adelante) + diario. |
| 11 | **La negociación** (cambiar ofertas tras rechazos) | C | Registro de ofertas de Fandango. |
| 2 | **El Eco** (repetir estrategia tras tres pérdidas) | C | Historia larga + una etiqueta de estrategia por partida. |
| 3 | **La ruptura del patrón** | C | Historia larga. |
| 20 | **Tu transformación** (hoy frente a hace 20 partidas) | C | Historia larga: más de 12 partidas → **cuenta** (Supabase). |

Resumen: **2 ya**, **8 con piezas pequeñas**, **10 necesitan datos nuevos**.

---

## 3. El *diario de decisiones* — construido el 23 dic 2026

**Estado:** registrando desde el commit siguiente a 32bbd27 (`src/game/decisionDiary.ts`). Federico: «Primero construyamos la memoria. Después, el espejo.» Todavía no se muestra ninguna lectura nueva: solo se guarda.

Principios que guían su uso (Federico, 23 dic): **Libertad** (decisión voluntaria frente a obligada), **Coherencia** (respuesta ante circunstancias semejantes), **Transformación** (cuándo deja de repetir sus patrones) y **Contradicción** (prudente cuando gana, arriesgado cuando pierde: no un único estilo, sino maneras distintas de responder a las circunstancias — el Homo Holográfico). Se observan decisiones; no se diagnostica a la persona. «Tenemos que construir un espejo, no un horóscopo.»

Campos reales de cada entrada: `r` tirada, `dice`, `opts` {n, cap, pair, alone, rayo}, `forced` (free / only / impulse / pass), `chose` (capture / pair / alone / rayo / pass), `intoDest`, `me` y `rival` (Avatares en su destino antes de jugar), `mara`, `asked` (consultó al Buda Azul), `ms`. Más `rivalBelt` en la huella. Prueba: una partida Bruno contra Margot dejó 21 entradas para 21 jugadas, unos 4 KB.

Diseño original:

Un registro compacto por cada jugada propia, que responde a las cuatro preguntas:

```
{ tirada, dados,                       ← azar
  jugadas posibles: total, capturas, parejas, exposiciones, Rayo,   ← lo que podía
  obligado: impulso | única jugada | pase,                          ← lo que debía
  elegida: captura | pareja | expone | avanza | Rayo,               ← lo que hizo
  mi progreso, progreso rival, fichas en Mara, segundos }
```

- Pocos bytes por jugada (unas 60–100 jugadas por partida).
- Se resume al terminar, y el resumen va dentro del FinalVestigium.
- Con él, 6 de las 10 lecturas C pasan a B.
- Sigue sin tocar reglas ni el motor: se calcula desde la pantalla, como `insight.ts`.

**Historia larga:** hoy se guardan 12 partidas en el navegador. «El Eco», «la ruptura» y «tu transformación» necesitan decenas, en cualquier dispositivo: eso es lo que justifica la cuenta (la autobiografía), no los puntos.

---

## 4. Desbloqueos

De acuerdo con ChatGPT: **no fijar cada lectura a un número de partidas**. Algunas necesitan *situaciones comparables*, no partidas. Propuesta: cada carta se abre cuando hay **datos suficientes para que sea verdad** (p. ej. «Tu reacción ante la adversidad» tras haber perdido fichas en al menos 3 partidas), y la carta cerrada dice qué falta en lenguaje de juego.

Las cartas actuales (instinto en la partida 3, momento decisivo en la 5, ritmo al ganar la cinta) se mantienen como primera versión.

---

## 5. Orden de trabajo propuesto

1. **Mantener** la pantalla del 23 dic.
2. **Las 8 lecturas B**: piezas pequeñas dentro de `insight.ts`.
3. **El diario de decisiones**.
4. **Las lecturas C** que el diario hace posibles.
5. **La cuenta** y la autobiografía de las seis cintas (Uthingo).
6. Más adelante: el Buda Azul con IA conversando con el jugador sobre **su** historia real.


## 4. Las tres primeras lecturas del diario (23 dic 2026)

Archivo `src/game/mirrorReadings.ts`; se ven en TU HUELLA, en lugar de la antigua carta «Tu instinto».

- **Libertad efectiva:** una decisión solo cuenta si había jugadas de tipos distintos y nada la obligaba (ni jugada única, ni impulso del Cochino, ni pase). Cinco jugadas que obligan a comer no son una elección.
- **El cazador:** cuando podías comer u otra cosa, ¿cuántas veces comiste?
- **El superviviente:** cuando podías formar pareja u otra cosa, ¿proteges más con fichas en Mara que con la tribu completa?
- **La contradicción:** cuando podías comer, ¿comes distinto yendo por delante que por detrás? «Delante/detrás» se mide en Avatares en el destino propio frente al del rival, dentro de la misma situación; no se suman cintas distintas como si fueran equivalentes (pendiente: normalizar por dificultad de cinta cuando haya varias cintas jugadas).
- Cada lectura se abre con 3 decisiones comparables y enseña **las jugadas que la sostienen** (dónde, tirada, dados, marcador, qué podías y qué hiciste), para que el jugador pueda comprobarla.
- Pendiente: **azar y adaptación** — ver si cambia de estrategia tras una racha de dados malos, sin confundir mala suerte con malas decisiones.

## 5. El espejo madura (23 dic 2026)

- Cada lectura abierta muestra su madurez: **Primer indicio** (3–5 decisiones), **Tendencia emergente** (6–14), **Patrón recurrente** (15+), **Transformación** (partidas anteriores y esta, con 5+ decisiones cada una, difieren 30 puntos o más: «antes X %, ahora Y %»).
- La contradicción se abre **incompleta** en cuanto hay 3 decisiones en total: enseña cuántas llevando ventaja y cuántas yendo por detrás y qué mitad falta por descubrir, sin conclusiones.
- Azar: `rollRichness` mide cuántos TIPOS de jugada abrió la tirada (0 pase, 1 sin elección, 2+ elección), no si los números eran altos. Base para el capítulo del azar; sin carta todavía.
- Por ahora no se añaden cartas: probar con partidas humanas si estas tres despiertan curiosidad. Prueba definitiva: «¡Coño! ¡No me había dado cuenta de que hacía eso!»

## 6. Ver las opciones sin contar casillas (23 dic 2026)

Federico: «es casi imposible que sepas las casillas por numeración; el color es más fácil». En las cintas, al elegir Avatar, cada destino lleva ⚔️ (come), 🛡️ (forma pareja) o ⚠️ (queda solo y el rival se lo come con al menos 9 de las 36 tiradas) — `src/game/moveHints.ts`, simulando con el mismo reducer. Simulación de 6 partidas: de los Avatares dejados solos con ⚠️, el rival se comió el 30–40 % en su siguiente turno; sin ⚠️, alrededor del 6 %.

Arreglo de paso: en las cintas una captura no se marcaba IMPACT (línea roja) si el Cochino rival estaba en la misma casilla que su Avatar (contaba 2 piezas). Ahora cuenta solo los Avatares rivales. Esto también corrige el diario: antes las ocasiones de comer se quedaban cortas.

«Ver las jugadas» cuenta ahora con nombres y colores: «Bruno se comió a Margot en el amarillo», «Whitman fue al rojo junto a Rufus». Las partidas guardadas antes de este cambio siguen con la línea antigua.

## 7. Hoy frente a como sueles jugar; secuencias (23 dic 2026)

- **Hoy / Sueles:** El cazador y El superviviente muestran una tablita «Hoy · Sueles» cuando hay al menos 3 decisiones comparables en esta partida y 3 en las anteriores. Es la puerta de la Transformación.
- **El superviviente, rehecho:** Federico: «no da tiempo de pensar en eso porque todo depende del dado; debo enfocarme en si logro unirme dentro de mi reino o fuera». Ahora mide cuántas veces te juntaste pudiendo, y cuántas parejas formaste dentro de tu destino y cuántas por el camino. Ya no compara con o sin fichas en Mara ni hace preguntas.
- **Estrategia natural observada por Federico (Bruno):** regresar de Mara → pegarse a otro Avatar para no ser comido → esperar el lance que coincide con la cueva → entrar → consolidar la tribu emparejada. Ir solo a una casilla suele acabar en captura. Jugando rápido no se consulta al Buda Azul: la Big Head School vale después de jugar.
- **Indicadores pendientes (secuencias, no jugadas sueltas):** Reagrupamiento (lances desde que vuelves de Mara hasta quedar protegido), Exposición (cuánto tiempo quedan solos tus Avatares), Consolidación (veces que reúnes y proteges Avatares en tu destino), Aprendizaje (si bajan las capturas recibidas con la experiencia). Para medirlos hace falta registrar, cada turno, dónde está y con quién cada Avatar propio — el diario actual guarda la jugada, no la foto completa.
- No añadir más cartas todavía: seguir jugando y observar.

## 8. Principio: cada reino tiene su propio espejo (23 dic 2026)

Cada reino tiene su propio espejo porque cada reino plantea un problema diferente de la existencia. No se llegó a esto escribiendo filosofía, sino jugando. Federico sobre la cinta de Bruno: «es el reino de la supervivencia y efectivamente así se siente… es correr para comer o ser comido».

Orientaciones canónicas (no indicadores definitivos; estos saldrán de jugar cada cinta):

- **Bruno** (Fantasmas Hambrientos, negro): sobrevivir. Preguntas simples y físicas: ¿te juntaste?, ¿llegaste a casa?, ¿comiste o te comieron?
- **Margot** (Infierno, morado): aprender del dolor.
- **Oriol** (Animales, amarillo): administrar lo que posee.
- **Marino** (Humanos, azul): relacionarse con los demás.
- **Rufus** (Asuras, rojo): comprender el ejercicio del poder.
- **Whitman** (Devas, blanco): integrar lo aprendido.

Al llegar a **Uthingo** se reúnen los seis espejos y se contempla toda la trayectoria.

Técnica: **un único Diario de Decisiones** para todos los niveles (`decisionDiary.ts`), con lecturas distintas según la cinta (`mirrorReadings.ts` por cinta). Se aprovecha el motor sin multiplicar código.

Reglas: primero vivir la experiencia, después comprenderla. La filosofía no debe interrumpir el juego; debe aparecer como consecuencia de haberlo jugado.

## 9. Pendientes anotados (23 dic 2026, cierre de la cinta de Bruno)

- **Ritmo de pensamiento también para el derrotado:** hoy la carta se abre al ganar la cinta. Quien pierde quizá tenga más interés en comprender cómo jugó. Revisar la condición de apertura.
- La cinta de Bruno queda así por ahora: transmite supervivencia, tensión y aprendizaje. No tocar más.
- Siguiente gran pregunta: ¿qué experiencia completamente diferente nos espera con Margot? Que sea la propia partida la que diga qué debe medir su espejo.

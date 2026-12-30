# Registro de hallazgos

Abierto el 30 dic 2026. Un hallazgo solo pasa a **Resuelto** con una prueba que lo respalde. «Resuelto en código» no significa probado en un iPhone: esa columna va aparte.

Pruebas en `src/game/persistence/__tests__/` (`paths`, `trace`, `transitions`, `twins`), `src/game/__tests__/vestigiumMigration.test.ts` y `src/game/time/__tests__/`. «Navegador» = Chromium de escritorio con la app completa.

## Auditoría de la Fase 1 (Codex, sobre `95620fa`)

| ID | Hallazgo | Estado | Evidencia |
|---|---|---|---|
| C01 | Los pases guardaban el instante `t0` en el diario | Resuelto | `observer.ts` escribe solo los campos del diario. `cleanFinal` lo retira de lo ya guardado, también dentro de la bóveda, y conserva `ms`. Pruebas «C01» en `vestigiumMigration` y `trace`. |
| C02 | Un fallo de lectura se tomaba por historial vacío y podía borrarlo | Resuelto | `readMail` distingue ausente, ilegible y correcto. Lo ilegible no se importa, no se toca y se reintenta. Prueba «C02» con JSON dañado y con lectura que falla. |
| C03 | Una migración cortada rompía la relación con el consejo de Fandango | Resuelto | El identificador nuevo viaja en la misma transacción. Prueba «C03» con cortes en tres puntos. |
| C04 | Una pestaña podía pisar el Vestigium de otra | Resuelto, con un límite | `localStorage` pasa a ser un buzón: se recoge, se confirma y se retira. Prueba «C04» con una pestaña antigua que termina antes, durante y después. Límite: entre comprobar una clave y retirarla hay un instante que el navegador no permite cerrar del todo con versiones antiguas abiertas. |
| C05 | Se borraban los segundos relativos del diagnóstico | Resuelto | Solo se retiran horas absolutas. Prueba «C05», cien repeticiones. |

## Auditoría de la Fase 2 (Codex, sobre `289249d`)

| ID | Hallazgo | Estado | Evidencia |
|---|---|---|---|
| F2-01 | Una ventana antigua podía resucitar un camino retirado, o borrar el progreso de otra | Resuelto | Vigencia opaca por camino (`lease`). Pruebas «F2-01a» y «F2-01b», y dos ventanas reales en navegador. |
| F2-02 | Una victoria podía contar dos veces | Resuelto | Si falla el cierre no se anota nada en otro sitio; el estado ganador espera y se reintenta. Prueba «F2-02» con todas las combinaciones de fallo, y navegador. |
| F2-03 | Una copia local incompleta sustituía el historial | Resuelto | Nunca se sustituye una colección: se añade lo que falta. Prueba «F2-03» con A, B y C. |
| F2-04 | La protección contra duplicados duraba doce partidas | Resuelto para los caminos guardados | Autoriza la vigencia, no el historial. Prueba «F2-04» con 30 finales posteriores. Límite: ver P-02. |
| F2-05 | Buddha olvidaba una oferta rechazada | Resuelto | `side.trade` guarda la oferta anterior. Pruebas «F2-05» y gemelas. |
| F2-06 | Se perdía el tiempo de la decisión abierta | Resuelto, con tolerancia | `TimeKeeper` guarda la decisión abierta. Prueba «F2-06»: 19 s + 2 s = 21 s. Tolerancia: si el sistema mata la app sin avisar, se pierde el tiempo pensado desde el último paso. |
| F2-07 | La lupa se alejaba antes de confirmar | Resuelto | Prueba «F2-07». En navegador, con un guardado de 2 s: la cámara se movió a los 2.023 ms y el Avatar a los 2.388 ms. |
| F2-08 | No se guardaba la elección pendiente del 777 | Resuelto | `side.dharma`, revalidada al abrir. Prueba «F2-08» y tres recorridos en navegador con dos cierres forzados cada uno. |
| F2-09 | Se aceptaban estados incoherentes | Resuelto | `isPlayable` ampliado. Prueba «F2-09» con 22 registros; ninguno se modifica al rechazarlo. |
| F2-10 | Las reglas pueden cambiar entre versiones | Documentado | Contrato en `AGENTS.md` §15. Se guarda además la versión de Buddha. |
| F2-11 | Confirmación ambigua en WKWebView | Mitigado, sin probar en iOS | Ante un fallo sin respuesta se consulta el registro antes de darlo por perdido. Prueba «F2-11» simulada. |
| F2-12 | Quedaban abiertos C01–C05 | Resuelto | Ver tabla anterior. |

Otras observaciones de esa auditoría:

- **§12.1, efecto de Nidana a los 5,8 s:** investigado. `activeNidanaEffect` solo elige un sonido; ninguna regla ni Buddha lo leen. Al cerrar se pierde ese sonido.
- **§12.2, contenido del Vestigium final:** confirmado y corregido (N-01).
- **§15, limpieza por magnitud:** `timelessState` retira las horas campo a campo; `withoutTimes` queda como defensa. Las gemelas fallan si la defensa encuentra algo que lo explícito no quitó.
- **§17.4, firma de configuración:** incluye ahora `flujo`. `reloj` y `relojbhs` no cambian reglas y quedan fuera.

## Encontrados durante la Fase 2.1 (Claude)

| ID | Hallazgo | Estado | Evidencia |
|---|---|---|---|
| N-01 | A la huella final le faltaba la jugada ganadora, incluso sin interrupciones: un movimiento, su captura y el Rayo decisivo | Resuelto | Se calcula después de anotar la última jugada. Las gemelas incluyen finales con Rayo. |
| N-02 | La migración marcaba igual los Vestigia medidos con el reloj antiguo y con el nuevo | Resuelto para los nuevos | Campo `clock`, aparte de `version`. Los anteriores quedan como «desconocido»; no se puede recuperar el dato. |
| N-03 | Con una jugada ya comprometida, un segundo toque podía abrir un 777 | Resuelto | `isSettled` en `handleMove`. Detectado y comprobado en navegador. |
| P-01 | **Un perdón 777 se anotaba en el diario como «pase»** | Resuelto (autorizado por Federico, 30 dic) | Nuevo tipo `forgive`, con a quién se perdonó, quién lo habría capturado, dónde y qué Avatar recibió el loto. Pruebas: `forgive.test.ts` (incluye cierre con el 777 abierto y Vestigium final) y las gemelas, que comparan cada perdón y cada pase con lo ocurrido. Motor y Buddha idénticos a `db186fd` en 125 partidas (18.552 jugadas, 44 perdones). Los registros anteriores no se corrigen: el Espejo dice «no moviste ficha». |
| P-03 | El Espejo trataba como elección no haber capturado («¿Compasión… o miedo?», «Elegiste avanzar…», «Has evitado capturar…») | Resuelto (Federico, 30 dic) | El jugador pudo no ver la ocasión. `missedCapture` separa oportunidad no aprovechada, perdón explícito y registro dudoso; pruebas en `forgive.test.ts`. |
| P-04 | Preguntas del Espejo que proponían motivos («¿Hambre… o instinto?», «¿Valentía… o descuido?») | Resuelto (Federico, 30 dic) | Ahora «¿Qué descubriste de ti en esas jugadas?» y «¿Eras consciente del riesgo?». Bruno queda sin preguntas reflexivas y conserva «Hambre de Fantasma» como símbolo del reino. Prueba: `BeltTrace.test.tsx`. |
| P-02 | En línea, una partida terminada que se vuelve a abrir por su código tras otras doce podría contar otra vez | Abierto | Por inspección, sin reproducir. El multijugador queda fuera de la primera beta. |

## Hallazgos del 29 dic 2026 (Claude, sobre `797b23a`)

| Hallazgo | Estado |
|---|---|
| Vestigium contaba el teléfono bloqueado como reflexión | Resuelto. Pruebas en `activeClock.test.ts` |
| El diagnóstico de atascos crecía sin límite | Resuelto. `diagLog.test.ts` |
| En línea, la partida no se actualiza al volver ni reintenta una jugada fallida | Abierto |
| La huella temporal se perdía al recargar | Resuelto contra Buddha. Abierto con dos personas en un aparato |
| La compilación pesa 124 MB | Abierto a propósito: Codex mide primero el original |

## Primera partida en iPhone 12 (Federico, Safari, 30 dic 2026, sobre `5c1fb38`)

| ID | Hallazgo | Estado | Evidencia |
|---|---|---|---|
| I-01 | «Casi no distingo una cosa de otra»: fichas de 26 px en Safari (33 a pantalla completa); un dedo necesita unos 44 | Propuesta en prueba | Mesa de móvil (`AGENTS.md` §16). Decide Federico tras verla en su teléfono. |
| I-02 | El cartel de renacimiento tapaba la ficha que había que mover (casillas 5–9) | Resuelto | `clearOfTarget`, prueba en `phoneTable.test.ts`. |
| I-03 | Con un Avatar obligado, tocar cualquier otra cosa no hacía nada | Resuelto | Se elige solo, como ya pasaba en las cintas. No cambia la regla. |
| I-04 | Safari seleccionaba el tablero como texto | Corregido, sin probar en Safari | `user-select: none` en la partida. |
| I-05 | **Buddha podía quedarse en «Buddha piensa…» para siempre** | Resuelto | Si guardar tardaba más que sus pausas, jugaba antes de ver elegidos Avatar y Veneno, el motor rechazaba la jugada y nadie la repetía. En navegador, con los tiempos ocho veces más rápidos: 2 atascos en 8 partidas sin el arreglo y 0 en 11 con él. A velocidad normal exige un guardado de más de medio segundo. Recargar lo desbloqueaba. |

## Pendiente de iPhone

Salvo la partida de Federico, nada de lo anterior se ha probado en Safari ni en WKWebView. En particular: que una escritura `strict` sobreviva a cerrar la app deslizando, la latencia real, la presión de memoria y F2-11.

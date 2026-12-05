# Premortem — pendientes para revisar después (5 dic 2026)

Estado: se detienen los cambios de reglas y las simulaciones. Toca jugar.

## Jesús FBI — revisar frecuencia (NO cambiado todavía)
- Cómo funciona hoy (src/UI/GameShell.tsx, efecto sobre `state.lastMove`):
  desde que nace Oriol, si el MISMO jugador mueve con la Serpiente dos
  veces seguidas (Fase 1 directo o Fase 2 Avatar+Serpiente), aparece Jesús
  FBI («Estoy viendo tu ira…») ~1,8 s arriba. El contador se reinicia al
  aparecer, así que quien usa la Serpiente en cada jugada lo ve cada 2 jugadas.
  Cuenta para los dos jugadores, también las jugadas de Buddha. Sin
  enfriamiento ni límite por partida.
- Simulación (Buddha contra Buddha, regla actual): ~31 apariciones por
  partida (una cada ~7 lances); ~19 con el 777 en reino de origen.
- Federico: «una sorpresa demasiado frecuente puede dejar de ser divertida».
  Observar primero en partidas reales antes de tocar nada.

## Versiones del 777 para comparar jugando (solo rama premortem, partidas locales)
- por defecto: libre (cualquier reino)
- `?perdon=origen`: en Humanos o en el reino de origen del Avatar perdonado
  (candidata provisional de Federico)
- `?perdon=clasico`: regla actual
- Resultados de bots: src/dev/sim/results/2026-12-05-perdon/

## Otros
- Partidas a distancia: todavía sin modo FLUJO ni variantes del 777.
- FLOW_PACE sigue provisional en 3/4.

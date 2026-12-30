// src/UI/BeltTrace.tsx — 23 dic 2026, «el espejo que se va aclarando».
//
// Huella de las partidas de cintas: los datos básicos de la cinta, UNA
// revelación real sobre cómo jugaste (siempre) y cartas cerradas que se
// abren jugando más. Cada carta dice exactamente qué hace falta para
// abrirla (sin condiciones escondidas) y solo promete lo que el juego mide
// de verdad (src/game/insight.ts). Observa y pregunta; no juzga.
import { REALM_AVATAR_NAME } from "../game/realmAvatarNames";
import type { RealmPieceKind } from "../game/types";
import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";
import type { FinalVestigium } from "../game/Vestigium";
import { UNLOCK_DECISIVE_GAME, type GameInsight } from "../game/insight";
import { loadFinalVestigia } from "../game/Vestigium";
import { unclearPass, type DiaryEntry } from "../game/decisionDiary";
import { computeReadings, missedCapture, MIN_SAMPLE, stageOf, type Evidence, type Rate } from "../game/mirrorReadings";

// 28 dic 2026 — Oriol sale por Humanos (azul).
const BELT_COLOR: Record<string, string> = { bruno: "realmColor.hungry_ghost", margot: "realmColor.hell", oriol: "realmColor.humans" };


/** Fuerza el número de partida en premortem: ?huella=5 para ver las cartas abiertas. */
function previewGameNumber(real: number): number {
  try {
    const v = Number(new URLSearchParams(window.location.search).get("huella"));
    return v > 0 ? v : real;
  } catch {
    return real;
  }
}

type Props = {
  fv: FinalVestigium;
  insight: GameInsight;
  duration: string;
  /** La sección «TU RITMO» ya existente; se muestra cuando su carta está abierta. */
  timeSection: ReactNode;
};

export function BeltTrace({ fv, insight: ins, duration, timeSection }: Props) {
  const { t } = useI18n();
  const won = fv.result === "nirvano";
  const color = t((BELT_COLOR[ins.belt] ?? "realmColor.hungry_ghost") as MessageKey);
  const gameNo = previewGameNumber(fv.gameNumber ?? 1);
  const beltWins = Math.max(fv.beltWins ?? 0, gameNo > (fv.gameNumber ?? 1) ? 1 : 0);

  // Una captura siempre fue una ocasión (por si el turno se midió antes de
  // ver las jugadas): las dos cifras cuadran en toda la pantalla.
  const ops = Math.max(ins.opportunities, ins.capturesMade);

  // 23 dic 2026 — cada reino tiene su propio espejo. En la cinta de Bruno
  // (supervivencia) nada de «¿compasión… o miedo?»: frases físicas, sin
  // preguntas que pidan reflexión.
  const survival = ins.belt === "bruno";
  const askKey = (k: string) => (survival ? `survive.${k}` : `trace.ask.${k}`) as MessageKey;
  // ---- La revelación (siempre abierta): la observación más llamativa y verdadera.
  let reveal: { line: string; ask: string | null };
  // 30 dic 2026 — una oportunidad desaprovechada no es una renuncia consciente
  // (quizá no la vio): se pregunta por el momento, no por el motivo.
  const missedAsk = (n: number) => t(n === 1 ? "mirror.missed.askOne" : "mirror.missed.ask");
  // Bruno: solo el hecho, sin pregunta reflexiva (Federico, 23 y 30 dic).
  const missedFull = (n: number) => t(n === 1 ? "mirror.missed.lineOne" : "mirror.missed.line") + (survival ? "" : ` ${missedAsk(n)}`);
  // El perdón se nombra aparte para que no se lea como ocasión desaprovechada.
  const forgave = (es: DiaryEntry[]) => {
    const n = es.filter((e) => e.chose === "forgive" && e.opts.cap > 0).length;
    return n ? ` ${t("mirror.missed.forgave", { n })}` : "";
  };
  if (ops >= 2) {
    // Turnos con captura que no fueron ni captura ni «no aprovechada»: perdones y registros dudosos.
    const apart = (ins.diary ?? []).filter((e) => e.opts.cap > 0 && e.chose !== "capture" && !missedCapture(e)).length;
    const missed = ops - ins.capturesMade - apart;
    reveal = {
      line: t("trace.rev.ops", { o: ops, m: ins.capturesMade }) + forgave(ins.diary ?? []),
      ask: missed > 0 ? (survival || forgave(ins.diary ?? []) ? missedFull(missed) : missedAsk(missed)) : ins.capturesMade >= ops ? t(askKey("hunger")) : null,
    };
  } else if (ins.timesCaptured >= 4) {
    reveal = { line: t("trace.rev.mara", { n: ins.timesCaptured }), ask: t(askKey("brave")) };
  } else {
    reveal = { line: t("trace.rev.trade", { m: ins.capturesMade, n: ins.timesCaptured }), ask: t(askKey("who")) };
  }

  // ---- Cartas.
  // 23 dic 2026 — las tres primeras lecturas del diario de decisiones, con
  // esta partida y las guardadas en este navegador (sin repetir ninguna).
  // 25 dic 2026 — solo partidas con las mismas reglas (misma variante).
  const saved = loadFinalVestigia().filter(
    (v) =>
      v.insight?.diary?.length &&
      v.gameId !== fv.gameId &&
      (v.insight?.variant ?? null) === (ins.variant ?? null) &&
      // 27 dic 2026 — y de la misma cinta: «sueles 63 %» venía de una partida con Margot
      // comparada con una de Bruno.
      (v.insight?.belt ?? null) === (ins.belt ?? null)
  );
  const sources = [...saved.map((v) => ({ id: v.gameId, d: v.insight!.diary! })), { id: fv.gameId, d: ins.diary ?? [] }];
  const R = computeReadings(sources.map((x) => x.d), BELT_COLOR[ins.belt]?.replace("realmColor.", ""));
  const currentIdx = sources.length; // índice (1-based) de esta partida en las pruebas
  const where = (ev: Evidence) => (ev.game === currentIdx ? t("mirror.here") : t("mirror.before"));
  const choseWord = (e: DiaryEntry) => t(unclearPass(e) ? "mirror.chose.unclear" : (`mirror.chose.${e.chose}` as MessageKey));
  const nm = (k?: string) => (k === "pig" ? t("mirror.pig") : (k && REALM_AVATAR_NAME[k as RealmPieceKind]) || "");
  const evRow = (ev: Evidence) => {
    const e = ev.e;
    // 23 dic 2026 — con nombres y colores (las casillas por número no se aprecian).
    if (e.av && e.to) {
      const could = [
        e.opts.cap ? t("mirror.could.cap") : null,
        e.opts.pair ? t("mirror.could.pair") : null,
        e.opts.alone ? t("mirror.could.alone") : null,
      ].filter(Boolean).join(" · ");
      const did =
        e.chose === "capture" && e.ate
          ? t("mirror.did.ate", { who: nm(e.av), whom: nm(e.ate), color: t(`realmColor.${e.to}` as MessageKey) })
          : e.chose === "pair" && e.mate
            ? t("mirror.did.pair", { who: nm(e.av), mate: nm(e.mate), color: t(`realmColor.${e.to}` as MessageKey) })
            : e.chose === "forgive" && e.spared && e.lotus
              ? t("mirror.did.forgive", { who: nm(e.av), whom: nm(e.spared), color: t(`realmColor.${e.to}` as MessageKey), lotus: nm(e.lotus) })
            : t("mirror.did.go", { who: nm(e.av), color: t(`realmColor.${e.to}` as MessageKey), what: choseWord(e) });
      return t("mirror.rowNamed", { where: where(ev), me: e.me, rival: e.rival, could, did });
    }
    return t("mirror.row", {
      where: where(ev),
      r: e.r,
      d1: e.dice[0],
      d2: e.dice[1],
      me: e.me,
      rival: e.rival,
      cap: e.opts.cap,
      pair: e.opts.pair,
      alone: e.opts.alone,
      chose: choseWord(e),
    });
  };
  // 23 dic 2026 — «cuando juegas hoy» frente a «cómo sueles jugar».
  const split = (r: Rate) => {
    const today = r.evidence.filter((x) => x.game === currentIdx);
    const before = r.evidence.filter((x) => x.game !== currentIdx);
    const pc = (l: Evidence[]) => Math.round((l.filter((x) => x.hit).length / Math.max(1, l.length)) * 100);
    return { t: today.length, b: before.length, tp: pc(today), bp: pc(before) };
  };
  const todayVsBefore = (rows: { label: string; r: Rate }[]) => {
    const xs = rows.map((x) => ({ ...x, s: split(x.r) }));
    if (!xs.some((x) => x.s.t >= MIN_SAMPLE && x.s.b >= MIN_SAMPLE)) return null;
    return (
      <table className="btTvB">
        <thead>
          <tr><th /><th>{t("mirror.today")}</th><th>{t("mirror.usually")}</th></tr>
        </thead>
        <tbody>
          {xs.map((x) => (
            <tr key={x.label}>
              <td>{x.label}</td>
              <td>{x.s.t >= MIN_SAMPLE ? `${x.s.tp} %` : "—"}</td>
              <td>{x.s.b >= MIN_SAMPLE ? `${x.s.bp} %` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };
  const proof = (list: Evidence[]) =>
    list.length ? (
      <details className="btProof">
        <summary>{t("mirror.seePlays", { n: list.length })}</summary>
        <ul>
          {list.slice(-15).map((ev, i) => (
            <li key={i}>{evRow(ev)}</li>
          ))}
        </ul>
      </details>
    ) : null;
  const need = (have: number) => t("mirror.need", { n: MIN_SAMPLE, have: Math.min(have, MIN_SAMPLE) });
  const stage = (r: Rate) => {
    const s = stageOf(r, currentIdx);
    return (
      <p className={`btStage btStage--${s.stage}`}>
        {t(`mirror.stage.${s.stage}` as MessageKey, { before: s.before ?? 0, now: s.now ?? 0, n: r.of })}
      </p>
    );
  };
  const sv = R.survivor;
  const huntAsk = (r: Rate) => {
    const missed = r.evidence.filter((x) => missedCapture(x.e)).length;
    if (missed > 0) return missedFull(missed);
    return r.of > 0 && r.taken === r.of ? t(askKey("hunger")) : null;
  };
  // Síntesis de supervivencia (solo con lo de HOY): ganaste, casi sin comer
  // pudiendo, y juntándote siempre que pudiste.
  const hT = split(R.hunter);
  const jT = split(sv.all);
  const tribeLine =
    survival && won && hT.t >= MIN_SAMPLE && hT.tp <= 20 && jT.t >= MIN_SAMPLE && jT.tp >= 75 ? t("survive.tribe") : null;
  const ct = R.contradiction;
  const ctDiff = ct.behind.pct - ct.ahead.pct;
  const d = ins.decisive;
  const decisiveText =
    d.kind === "brokeFive"
      ? t("trace.dec.brokeFive", { roll: d.roll, avatar: d.avatar })
      : d.kind === "wasBroken"
        ? t("trace.dec.wasBroken", { roll: d.roll, avatar: d.avatar })
        : d.kind === "rayoWin"
          ? t("trace.dec.rayoWin", { roll: d.roll })
          : d.kind === "firstCapture"
            ? t("trace.dec.firstCapture", { roll: d.roll, avatar: d.avatar })
            : t("trace.dec.none");

  // 25 dic 2026 — «tus Venenos» (cintas con dos Venenos): cuánto usaste cada
  // uno, cuál elegiste cuando podías elegir sin peligro y cuál con Avatares
  // expuestos. Solo decisiones con los dos Venenos disponibles.
  const allEntries = sources.flatMap((x) => x.d);
  const vChoices = allEntries.filter((e) => e.ven && (e.vOpts ?? 0) >= 2);
  const share = (xs: DiaryEntry[]) => {
    const n = xs.length;
    const sn = xs.filter((e) => e.ven === "snake").length;
    return { n, snake: sn, pig: n - sn, pctSnake: n ? Math.round((100 * sn) / n) : 0 };
  };
  const vAll = share(vChoices);
  const vCalm = share(vChoices.filter((e) => !e.exp));
  const vThreat = share(vChoices.filter((e) => e.exp));
  const depPct = vAll.n ? Math.max(vAll.pctSnake, 100 - vAll.pctSnake) : 0;
  const showVenoms = allEntries.some((e) => e.vOpts !== undefined) && ins.belt === "margot";

  // 30 dic 2026 — el perdón 777 de HOY. Sin puntuación, sin elogio y sin
  // motivo: Vestigium observa, el Espejo devuelve, el jugador interpreta. Si no
  // hubo perdón no aparece: anunciarla sería sugerir lo que «hay que» hacer.
  const mercies: Evidence[] = (ins.diary ?? [])
    .filter((e) => e.chose === "forgive" && e.opts.cap > 0)
    .map((e) => ({ game: currentIdx, e }));

  const cards: { key: string; title: string; open: boolean; cond: string; body: ReactNode }[] = [
    ...(mercies.length
      ? [
          {
            key: "forgive",
            title: "DHARMA 777",
            open: true,
            cond: "",
            body: (
              <>
                <p>{t("mirror.forgive.line")}</p>
                <p className="btAsk">{t("mirror.forgive.ask")}</p>
                <div className="btProof">
                  <ul>
                    {mercies.map((ev) => (
                      <li key={ev.e.r}>{evRow(ev)}</li>
                    ))}
                  </ul>
                </div>
              </>
            ),
          },
        ]
      : []),
    ...(showVenoms
      ? [
          {
            key: "venoms",
            title: t("mirror.venoms"),
            open: vAll.n >= MIN_SAMPLE,
            cond: need(vAll.n),
            body: (
              <>
                <p>{t("mirror.venoms.all", { n: vAll.n, pig: vAll.pig, snake: vAll.snake })}</p>
                {vCalm.n > 0 && <p>{t("mirror.venoms.calm", { n: vCalm.n, pct: vCalm.pctSnake })}</p>}
                {vThreat.n > 0 && <p>{t("mirror.venoms.threat", { n: vThreat.n, pct: vThreat.pctSnake })}</p>}
                <p>{t(depPct >= 80 ? "mirror.venoms.dep" : "mirror.venoms.mix", { pct: depPct })}</p>
                <p className="btAsk">{t("mirror.venoms.ask")}</p>
              </>
            ),
          },
        ]
      : []),
    {
      key: "hunter",
      title: t("mirror.hunter"),
      open: R.hunter.of >= MIN_SAMPLE,
      cond: need(R.hunter.of),
      body: (
        <>
          {stage(R.hunter)}
          <p>
            {t("mirror.hunter.line", { taken: R.hunter.taken, of: R.hunter.of, pct: R.hunter.pct })}
            {forgave(R.hunter.evidence.map((x) => x.e))}
          </p>
          {todayVsBefore([{ label: t("mirror.tvb.ate"), r: R.hunter }])}
          {huntAsk(R.hunter) && <p className="btAsk">{huntAsk(R.hunter)}</p>}
          {proof(R.hunter.evidence)}
        </>
      ),
    },
    {
      key: "survivor",
      title: t("mirror.survivor"),
      open: sv.all.of >= MIN_SAMPLE,
      cond: need(sv.all.of),
      body: (
        <>
          {stage(sv.all)}
          <p>{t("mirror.survivor.joined", { taken: sv.all.taken, of: sv.all.of, pct: sv.all.pct })}</p>
          {sv.pairsIn + sv.pairsOut > 0 && (
            <div className="btSplit">
              <div><b>{sv.pairsIn}</b><span>{t("mirror.survivor.in", { color })}</span></div>
              <div><b>{sv.pairsOut}</b><span>{t("mirror.survivor.out", { color })}</span></div>
            </div>
          )}
          {/* 28 dic 2026 — por qué no te juntaste: hechos, sin atribuir intenciones. */}
          {(() => {
            const notPaired = (fv.insight?.diary ?? []).filter((e) => e.why);
            if (!notPaired.length) return null;
            const c = (w: string) => notPaired.filter((e) => e.why === w).length;
            return <p>{t("mirror.survivor.why", { n: notPaired.length, better: c("better"), risk: c("risk"), other: c("other") })}</p>;
          })()}
          {todayVsBefore([{ label: t("mirror.tvb.joined"), r: sv.all }])}
          {tribeLine && <p className="btAsk">{tribeLine}</p>}
          {proof(sv.all.evidence)}
        </>
      ),
    },
    {
      key: "contradiction",
      title: t("mirror.contradiction"),
      open: ct.ahead.of + ct.behind.of >= MIN_SAMPLE,
      cond: need(ct.ahead.of + ct.behind.of),
      body:
        ct.ahead.of >= MIN_SAMPLE && ct.behind.of >= MIN_SAMPLE ? (
          <>
            {stage({ ...ct.ahead, of: Math.min(ct.ahead.of, ct.behind.of), evidence: [] })}
            <p>{t("mirror.contradiction.line", { a: ct.ahead.pct, b: ct.behind.pct, na: ct.ahead.of, nb: ct.behind.of })}</p>
            {/* 27 dic 2026 — Federico: «22 % por delante, 0 % por detrás… y
                me dice que fui coherente». Con pocas ocasiones no hay
                veredicto: hacen falta 8 en cada lado. */}
            <p className="btAsk">
              {t(
                Math.min(ct.ahead.of, ct.behind.of) < 8
                  ? "mirror.contradiction.early"
                  : Math.abs(ctDiff) >= 25
                    ? "mirror.contradiction.two"
                    : "mirror.contradiction.one"
              )}
            </p>
            {proof([...ct.ahead.evidence, ...ct.behind.evidence].sort((x, y) => x.game - y.game || x.e.r - y.e.r))}
          </>
        ) : (
          <>
            <p className="btStage btStage--hint">{t("mirror.stage.incomplete")}</p>
            <div className="btSplit">
              <div><b>{ct.ahead.of}</b><span>{t("mirror.split.ahead")}</span></div>
              <div><b>{ct.behind.of}</b><span>{t("mirror.split.behind")}</span></div>
            </div>
            <p className="btAsk">{t(ct.ahead.of < MIN_SAMPLE ? "mirror.contradiction.needAhead" : "mirror.contradiction.needBehind")}</p>
            {proof([...ct.ahead.evidence, ...ct.behind.evidence].sort((x, y) => x.game - y.game || x.e.r - y.e.r))}
          </>
        ),
    },
    {
      key: "decisive",
      title: t("trace.card.decisive"),
      open: gameNo >= UNLOCK_DECISIVE_GAME,
      cond: t("trace.cond.game", { n: UNLOCK_DECISIVE_GAME, cur: gameNo }),
      body: <p>{decisiveText}</p>,
    },
    {
      key: "rhythm",
      title: t("trace.card.rhythm"),
      open: beltWins >= 1,
      cond: t("trace.cond.win", { color }),
      body: timeSection,
    },
    {
      key: "evolution",
      title: t("trace.card.evolution"),
      open: false,
      cond: t("trace.cond.account"),
      body: null,
    },
  ];

  return (
    <div className="beltTrace">
      <style>{CSS}</style>
      <div className="whatNowHeader">
        {t("what.traceTitle")} <span className="btGameNo">· {t("trace.gameNo", { n: gameNo })}</span>
      </div>

      <div className="whatNowTraceGrid">
        <Row label={t("what.result")} value={won ? t("trace.beltWon", { color }) : t("what.notReached")} />
        <Row label={t("what.rolls")} value={fv.rolls} />
        <Row label={t("what.captures")} value={fv.captures} />
        <Row label={t("what.mara")} value={fv.maraVisits} />
        <Row label={t("trace.inDest", { color })} value={`${ins.presence}/6`} />
        <Row label={t("what.duration")} value={duration} />
        {ins.variant && (
          <Row
            label={t("trace.variant")}
            value={ins.variant
              .split("+")
              .map((v) => t(`variant.${v}` as MessageKey))
              .join(" · ")}
          />
        )}
      </div>

      <div className="btReveal">
        <div className="btRevealKicker">✦ {t("trace.mirrorSaw")}</div>
        <p>{reveal.line}</p>
        {reveal.ask && <p className="btAsk">{reveal.ask}</p>}
      </div>

      <div className="btCards">
        {cards.map((c) =>
          c.open ? (
            <div key={c.key} className="btCard open">
              <div className="btCardTitle">✦ {c.title}</div>
              <div className="btCardBody">{c.body}</div>
            </div>
          ) : (
            <div key={c.key} className="btCard locked">
              <span className="btLock">🔒</span>
              <span className="btCardTitle">{c.title}</span>
              <span className="btCond">{c.cond}</span>
            </div>
          )
        )}
      </div>

      <p className="btFooter">{t("trace.footer")}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="whatNowTraceRow">
      <span className="whatNowTraceLabel">{label}</span>
      <span className="whatNowTraceValue">{value}</span>
    </div>
  );
}

const CSS = `
.btGameNo { font-size: .55em; letter-spacing: .14em; opacity: .7; }
.btReveal { margin: 18px 0 14px; padding: 14px 16px; border-radius: 18px;
  border: 1px solid rgba(232,201,106,.6); background: rgba(232,201,106,.08); }
.btRevealKicker { font: 700 12px/1 Cinzel, Georgia, serif; letter-spacing: .24em; color: #e8c96a; margin-bottom: 8px; }
.btReveal p, .btCardBody p { margin: 4px 0; font-size: 16px; line-height: 1.4; }
.btAsk { font-style: italic; color: #e8c96a; }
.btCards { display: flex; flex-direction: column; gap: 8px; }
.btCard { border-radius: 14px; padding: 10px 14px; border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.03); }
.btCard.open { border-color: rgba(232,201,106,.45); }
.btCard.locked { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; opacity: .82; }
.btCardTitle { font: 700 13px/1.2 Cinzel, Georgia, serif; letter-spacing: .1em; color: #f1e6c8; }
.btCard.open .btCardTitle { color: #e8c96a; margin-bottom: 4px; }
.btCond { margin-left: auto; font-size: 13px; color: rgba(255,255,255,.65); }
.btLock { font-size: 15px; }
.btCard .whatNowTimeTitle { display: none; }
.btCard .whatNowTraceGrid { margin-bottom: 0; }
.btCard .whatNowTimeNotes { margin: 10px 0 0; }
.btCard .whatNowTimeNote:empty, .btCard .whatNowTraceGrid:empty { display: none; }
.btStage { margin: 0 0 6px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: rgba(255,255,255,.55); }
.btStage--trend { color: #9fd3ff; } .btStage--pattern { color: #e8c96a; } .btStage--change { color: #ff9f7a; }
.btSplit { display: flex; gap: 10px; margin: 6px 0; }
.btSplit > div { flex: 1; text-align: center; padding: 8px 4px; border: 1px solid rgba(255,255,255,.15); border-radius: 10px; }
.btSplit b { display: block; font-size: 26px; color: #fff; }
.btSplit span { font-size: 12px; color: rgba(255,255,255,.7); }
.btSub { margin: -4px 0 6px; font-size: 12px; color: rgba(255,255,255,.55); }
.btTvB { width: 100%; border-collapse: collapse; margin: 6px 0 8px; font-size: 13px; }
.btTvB th { font-weight: 600; color: #e8c96a; text-align: center; padding: 3px 6px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
.btTvB td { padding: 4px 6px; border-top: 1px solid rgba(255,255,255,.1); text-align: center; color: #fff; }
.btTvB td:first-child { text-align: left; color: rgba(255,255,255,.75); }
.btProof { margin-top: 6px; font-size: 13px; color: rgba(255,255,255,.8); }
.btProof summary { cursor: pointer; color: #e8c96a; font-size: 13px; letter-spacing: .04em; }
.btProof ul { margin: 6px 0 0; padding-left: 18px; max-height: 220px; overflow-y: auto; }
.btProof li { margin: 3px 0; line-height: 1.35; }
.btFooter { margin: 14px 0 4px; font-style: italic; color: rgba(255,255,255,.7); }
`;

export default BeltTrace;

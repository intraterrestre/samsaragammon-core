// src/UI/BeyondTheWheel.tsx
//
// 8 dic 2026 — pedido de Federico: el tercer botón de "¿Y AHORA?" ya no
// lleva directo a federicogarcia.art. Abre BEYOND THE WHEEL, un Hub con
// cuatro puertas (decididas por él): The Curvist World, Behind the
// Painting, Buddha DJ y Los escritos. Bilingüe ES/EN.
//
// v2 (misma noche) — "quedó funcional pero plano… sorpréndeme". Ahora:
// - Cabecera: el Buda DJ que señala la luna (imagen de Federico), con la
//   luna encendida y un cielo de estrellas que titila.
// - Las puertas son portales redondos recortados de su propio mural (la
//   rueda, la cara de Mara, el Buda DJ, Uthingo), dispuestos en arco y
//   que giran despacio como la rueda al pasar por encima.
// - "Detrás de la pintura": un deslizador recorre el mural en sus 7
//   etapas, de Bruno a Nirvana, con un botón para verlo pintarse solo.
// - "Los escritos": cada capítulo con el retrato de su Avatar y letra
//   capital.
//
// - Nada aquí toca la partida: solo se ve después del Nirvana.
// - Los vídeos se cargan solo al pulsar play (preload="none") y el
//   manuscrito se descarga solo al abrir "Los escritos" (import dinámico).
// - El manuscrito (src/content/escritos/escritos.es.txt) es el texto de
//   Federico tal cual; solo se añadieron las marcas "@@ id | título".
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";
import djMoon from "../assets/intro/buddha_dj_moon.webp";
import djPoster from "../assets/intro/buda_dj_poster.webp";
import uthingoImg from "../assets/intro/uthingo_what_now.webp";
import mural1 from "../assets/intro/1 entra bruno .webp";
import mural2 from "../assets/intro/2 entra margot.webp";
import mural3 from "../assets/intro/3 entra oriol.webp";
import mural4 from "../assets/intro/4 entra marino.webp";
import mural5 from "../assets/intro/5 entra rufus.webp";
import mural6 from "../assets/intro/6 entra whitman.webp";
import mural7 from "../assets/intro/7 nirvana dj.webp";
import brunoImg from "../assets/avatars/bruno_avatar.webp";
import margotImg from "../assets/avatars/margot_avatar.webp";
import oriolImg from "../assets/avatars/oriol_avatar.webp";
import marinoImg from "../assets/avatars/marino_avatar .webp";
import rufusImg from "../assets/avatars/rufus_avatar.webp";
import whitmanImg from "../assets/avatars/whitman_avatar.webp";
import { parseEscritos, type Chapter } from "../content/escritos/parse";
import "./BeyondTheWheel.css";

const brunoVid = new URL("../assets/cinematics/realms/bruno_origin_intro.mp4", import.meta.url).href;
const margotVid = new URL("../assets/cinematics/realms/margot_hell_intro.mp4", import.meta.url).href;
const oriolVid = new URL("../assets/cinematics/realms/oriol_animal_intro.mp4", import.meta.url).href;
const marinoVid = new URL("../assets/cinematics/realms/marino_human_intro.mp4", import.meta.url).href;
const rufusVid = new URL("../assets/cinematics/realms/rufus_titan_intro.mp4", import.meta.url).href;
const whitmanVid = new URL("../assets/cinematics/realms/whitman_deva_intro.mp4", import.meta.url).href;
const introVid = new URL("../assets/video/intro_long.mp4", import.meta.url).href;

const CURVISM_URL = "https://www.federicogarcia.art";
const PAINTING_ARTICLE_URL = "https://federicogarcia.art/discovering-forgotten-timeline";
const DJ_URL = "https://samsaragammon-hub.netlify.app/shaolin-pro.html";

const MURALS: { src: string; label: string; color: string }[] = [
  { src: mural1, label: "Bruno", color: "#3a3a3a" },
  { src: mural2, label: "Margot", color: "#7b3fa0" },
  { src: mural3, label: "Oriol", color: "#e0b100" },
  { src: mural4, label: "Marino", color: "#2a6fd6" },
  { src: mural5, label: "Rufus", color: "#d62a2a" },
  { src: mural6, label: "Whitman", color: "#f2f2f2" },
  { src: mural7, label: "Nirvana · Buddha DJ", color: "#c8a84b" },
];

const AVATARS: { id: string; name: string; img: string; video: string; realm: MessageKey }[] = [
  { id: "bruno", name: "Bruno", img: brunoImg, video: brunoVid, realm: "realm.hungry_ghost" },
  { id: "margot", name: "Margot", img: margotImg, video: margotVid, realm: "realm.hell" },
  { id: "oriol", name: "Oriol", img: oriolImg, video: oriolVid, realm: "realm.animals" },
  { id: "marino", name: "Marino", img: marinoImg, video: marinoVid, realm: "realm.humans" },
  { id: "rufus", name: "Rufus", img: rufusImg, video: rufusVid, realm: "realm.asura" },
  { id: "whitman", name: "Whitman", img: whitmanImg, video: whitmanVid, realm: "realm.deva" },
];

// Imagen redonda de cada capítulo: el retrato de su Avatar; el resto,
// un recorte del mural (la cara de Mara para la génesis, la rueda para la
// Hoguera) o Uthingo.
// 23 dic 2026 — Federico: en el círculo solo se veía el pecho de Margot. Los
// seis Avatares van ahora a cuerpo entero, en un óvalo vertical («full»).
const CHAPTER_ART: Record<string, { src: string; pos?: string; full?: boolean }> = {
  genesis: { src: mural7, pos: "14% 45%" },
  bruno: { src: brunoImg, full: true },
  margot: { src: margotImg, full: true },
  oriol: { src: oriolImg, full: true },
  marino: { src: marinoImg, full: true },
  rufus: { src: rufusImg, full: true },
  whitman: { src: whitmanImg, full: true },
  uthingo: { src: uthingoImg, pos: "30% 40%" },
  hoguera: { src: mural7, pos: "74% 50%" },
};

type View = "doors" | "curvist" | "painting" | "dj" | "writings";

type Door = { id: Exclude<View, "doors">; title: MessageKey; sub: MessageKey; src: string; pos: string };

const DOORS: Door[] = [
  { id: "curvist", title: "beyond.curvist", sub: "beyond.curvistSub", src: mural7, pos: "74% 50%" },
  { id: "painting", title: "beyond.painting", sub: "beyond.paintingSub", src: mural7, pos: "14% 45%" },
  { id: "dj", title: "beyond.dj", sub: "beyond.djSub", src: djMoon, pos: "50% 30%" },
  { id: "writings", title: "beyond.writings", sub: "beyond.writingsSub", src: uthingoImg, pos: "30% 40%" },
];

function Portal({ src, pos, size, full }: { src: string; pos?: string; size?: number; full?: boolean }) {
  const style = size ? (full ? { width: Math.round(size * 0.72), height: Math.round(size * 1.08) } : { width: size, height: size }) : undefined;
  return (
    <span className={"beyondPortal" + (full ? " beyondPortal--full" : "")} style={style}>
      <img src={src} alt="" style={{ objectPosition: pos ?? "50% 50%" }} loading="lazy" />
    </span>
  );
}

function MuralTimeline() {
  const { t } = useI18n();
  const [stage, setStage] = useState(MURALS.length - 1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStage((s) => {
        if (s >= MURALS.length - 1) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 1400);
    return () => window.clearInterval(id);
  }, [playing]);

  const play = () => {
    setStage(0);
    setPlaying(true);
  };

  return (
    <div className="beyondTimeline">
      <div className="beyondTimelineFrame">
        {MURALS.map((m, i) => (
          <img
            key={m.src}
            src={m.src}
            alt={m.label}
            className={i === stage ? "isOn" : ""}
            loading={i === MURALS.length - 1 ? "eager" : "lazy"}
          />
        ))}
        <span className="beyondTimelineLabel" style={{ borderColor: MURALS[stage].color }}>
          {stage + 1} · {MURALS[stage].label}
        </span>
      </div>
      <div className="beyondTimelineControls">
        <button type="button" className="beyondPlay" onClick={play} aria-label={t("beyond.muralPlay")}>
          ▶ {t("beyond.muralPlay")}
        </button>
        <input
          type="range"
          min={0}
          max={MURALS.length - 1}
          value={stage}
          onChange={(e) => {
            setPlaying(false);
            setStage(Number(e.target.value));
          }}
          aria-label={t("beyond.muralTitle")}
          style={{
            background: `linear-gradient(90deg, ${MURALS.map((m) => m.color).join(", ")})`,
          }}
        />
      </div>
    </div>
  );
}

type Props = { onBack: () => void };

export function BeyondTheWheel({ onBack }: Props) {
  const { t, lang } = useI18n();
  const [view, setView] = useState<View>("doors");
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [chapterIdx, setChapterIdx] = useState<number | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Cada cambio de puerta o de capítulo vuelve arriba del todo.
  useEffect(() => {
    overlayRef.current?.scrollTo({ top: 0 });
  }, [view, chapterIdx]);

  useEffect(() => {
    if (view !== "writings" || chapters) return;
    let alive = true;
    void import("../content/escritos/escritos.es.txt?raw").then((m) => {
      if (alive) setChapters(parseEscritos(m.default));
    });
    return () => {
      alive = false;
    };
  }, [view, chapters]);

  const back = () => {
    if (view === "writings" && chapterIdx !== null) setChapterIdx(null);
    else if (view !== "doors") setView("doors");
    else onBack();
  };

  const chapter = chapters && chapterIdx !== null ? chapters[chapterIdx] : null;

  return (
    <div className={`beyondOverlay beyondView-${view}`} ref={overlayRef}>
      <div className="beyondStars" aria-hidden="true" />
      <div className="beyondInner">
        <button type="button" className="beyondBack" onClick={back}>
          ← {t("what.back")}
        </button>

        {view === "doors" && (
          <>
            <header className="beyondHero">
              <div className="beyondHeroArt">
                <img src={djMoon} alt="Buddha DJ" />
                <span className="beyondMoonGlow" aria-hidden="true" />
              </div>
              <div className="beyondHeroText">
                <p className="beyondKicker">{t("beyond.kicker")}</p>
                <h1 className="beyondTitle beyondTitleHero">{t("beyond.title")}</h1>
                <p className="beyondLead">{t("beyond.lead")}</p>
              </div>
            </header>

            <nav className="beyondDoors">
              {DOORS.map((d, i) => (
                <button
                  key={d.id}
                  type="button"
                  className={`beyondDoor beyondDoor-${d.id}`}
                  style={{ ["--i" as string]: i }}
                  onClick={() => setView(d.id)}
                >
                  <Portal src={d.src} pos={d.pos} />
                  <span className="beyondDoorTitle">{t(d.title)}</span>
                  <span className="beyondDoorSub">{t(d.sub)}</span>
                </button>
              ))}
            </nav>
          </>
        )}

        {view === "curvist" && (
          <section className="beyondSection">
            <div className="beyondSectionHead">
              <Portal src={mural7} pos="74% 50%" size={120} />
              <h1 className="beyondTitle">{t("beyond.curvist")}</h1>
            </div>
            <p className="beyondText">{t("beyond.curvistText")}</p>
            <div className="beyondLinks">
              <a className="beyondLink" href={CURVISM_URL} target="_blank" rel="noopener noreferrer">
                <span className="beyondDoorTitle">{t("beyond.curvistLink1")}</span>
                <span className="beyondDoorSub">federicogarcia.art ↗</span>
              </a>
              <a className="beyondLink" href={PAINTING_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
                <span className="beyondDoorTitle">{t("beyond.curvistLink2")}</span>
                <span className="beyondDoorSub">{t("beyond.curvistLink2Sub")} ↗</span>
              </a>
            </div>
          </section>
        )}

        {view === "painting" && (
          <section className="beyondSection">
            <div className="beyondSectionHead">
              <Portal src={mural7} pos="14% 45%" size={120} />
              <h1 className="beyondTitle">{t("beyond.painting")}</h1>
            </div>
            <blockquote className="beyondQuote">
              <p>{t("beyond.paintingText1")}</p>
              <p>{t("beyond.paintingText2")}</p>
            </blockquote>

            <h2 className="beyondSubTitle">{t("beyond.muralTitle")}</h2>
            <p className="beyondNote">{t("beyond.muralNote")}</p>
            <MuralTimeline />

            <h2 className="beyondSubTitle">{t("beyond.avatarsTitle")}</h2>
            <div className="beyondAvatars">
              {AVATARS.map((a) => (
                <figure key={a.id} className="beyondAvatar">
                  <video src={a.video} poster={a.img} controls preload="none" playsInline />
                  <figcaption>
                    <b>{a.name}</b> · {t(a.realm)}
                  </figcaption>
                </figure>
              ))}
            </div>

            <h2 className="beyondSubTitle">{t("beyond.introTitle")}</h2>
            <div className="beyondIntroVideo">
              <video src={introVid} poster={mural7} controls preload="none" playsInline />
            </div>

            <a className="beyondLink" href={PAINTING_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
              <span className="beyondDoorTitle">{t("beyond.curvistLink2")}</span>
              <span className="beyondDoorSub">{t("beyond.curvistLink2Sub")} ↗</span>
            </a>
          </section>
        )}

        {view === "dj" && (
          <section className="beyondSection beyondDj">
            <div className="beyondDjArt">
              <img src={djMoon} alt="Buddha DJ" />
              <span className="beyondMoonGlow" aria-hidden="true" />
            </div>
            <div>
              <h1 className="beyondTitle">{t("beyond.dj")}</h1>
              <p className="beyondText">{t("beyond.djText1")}</p>
              <p className="beyondText">{t("beyond.djText2")}</p>
              <a className="beyondLink beyondLinkPrimary" href={DJ_URL} target="_blank" rel="noopener noreferrer">
                <span className="beyondDoorTitle">{t("beyond.djOpen")} ↗</span>
                <span className="beyondDoorSub">{t("beyond.djOpenSub")}</span>
              </a>
              <img className="beyondDjPoster" src={djPoster} alt="" loading="lazy" />
            </div>
          </section>
        )}

        {view === "writings" && (
          <section className="beyondSection">
            {!chapter && (
              <div className="beyondSectionHead">
                <Portal src={uthingoImg} pos="30% 40%" size={120} />
                <h1 className="beyondTitle">{t("beyond.writings")}</h1>
              </div>
            )}
            {lang !== "es" && <p className="beyondNote">{t("beyond.writingsLangNote")}</p>}
            {!chapters && <p className="beyondNote">…</p>}
            {chapters && !chapter && (
              <>
                <p className="beyondText">{t("beyond.writingsText")}</p>
                <ol className="beyondChapters">
                  {chapters.map((c, i) => (
                    <li key={c.id}>
                      <button type="button" className="beyondChapterBtn" onClick={() => setChapterIdx(i)}>
                        <Portal src={CHAPTER_ART[c.id]?.src ?? mural7} pos={CHAPTER_ART[c.id]?.pos} size={52} full={CHAPTER_ART[c.id]?.full} />
                        <span>{c.title}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {chapters && chapter && chapterIdx !== null && (
              <article className="beyondReader" lang="es">
                <div className="beyondReaderHead">
                  <Portal src={CHAPTER_ART[chapter.id]?.src ?? mural7} pos={CHAPTER_ART[chapter.id]?.pos} size={150} full={CHAPTER_ART[chapter.id]?.full} />
                  <h2 className="beyondReaderTitle">{chapter.title}</h2>
                </div>
                {chapter.paragraphs.map((p, i) => (
                  <p key={i} className={i === 0 ? "beyondDropCap" : undefined}>
                    {p}
                  </p>
                ))}
                <div className="beyondReaderNav">
                  {chapterIdx > 0 && (
                    <button type="button" className="beyondChapterBtn" onClick={() => setChapterIdx(chapterIdx - 1)}>
                      <span>← {chapters[chapterIdx - 1].title}</span>
                    </button>
                  )}
                  {chapterIdx < chapters.length - 1 && (
                    <button type="button" className="beyondChapterBtn" onClick={() => setChapterIdx(chapterIdx + 1)}>
                      <span>{chapters[chapterIdx + 1].title} →</span>
                    </button>
                  )}
                </div>
                <p className="beyondNote">© Federico García Sala</p>
              </article>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

export default BeyondTheWheel;

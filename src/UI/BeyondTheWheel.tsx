// src/UI/BeyondTheWheel.tsx
//
// 8 dic 2026 — pedido de Federico: el tercer botón de "¿Y AHORA?" ya no
// lleva directo a federicogarcia.art. Abre BEYOND THE WHEEL, un Hub con
// cuatro puertas (decididas por él): The Curvist World, Behind the
// Painting, Buddha DJ y Los escritos. Bilingüe ES/EN.
//
// - Nada aquí toca la partida: solo se ve después del Nirvana.
// - Los vídeos se cargan solo al pulsar play (preload="none") y el
//   manuscrito se descarga solo al abrir "Los escritos" (import dinámico),
//   para no sumar peso a la carga inicial del juego.
// - El manuscrito (src/content/escritos/escritos.es.txt) es el texto de
//   Federico tal cual; solo se añadieron las marcas "@@ id | título" que
//   separan los capítulos.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";
import djPoster from "../assets/intro/buda_dj_poster.webp";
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

const MURALS: { src: string; label: string }[] = [
  { src: mural1, label: "Bruno" },
  { src: mural2, label: "Margot" },
  { src: mural3, label: "Oriol" },
  { src: mural4, label: "Marino" },
  { src: mural5, label: "Rufus" },
  { src: mural6, label: "Whitman" },
  { src: mural7, label: "Nirvana · Buddha DJ" },
];

const AVATARS: { name: string; img: string; video: string; realm: MessageKey }[] = [
  { name: "Bruno", img: brunoImg, video: brunoVid, realm: "realm.hungry_ghost" },
  { name: "Margot", img: margotImg, video: margotVid, realm: "realm.hell" },
  { name: "Oriol", img: oriolImg, video: oriolVid, realm: "realm.animals" },
  { name: "Marino", img: marinoImg, video: marinoVid, realm: "realm.humans" },
  { name: "Rufus", img: rufusImg, video: rufusVid, realm: "realm.asura" },
  { name: "Whitman", img: whitmanImg, video: whitmanVid, realm: "realm.deva" },
];

type View = "doors" | "curvist" | "painting" | "dj" | "writings";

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

  const doors: { id: Exclude<View, "doors">; title: MessageKey; sub: MessageKey }[] = [
    { id: "curvist", title: "beyond.curvist", sub: "beyond.curvistSub" },
    { id: "painting", title: "beyond.painting", sub: "beyond.paintingSub" },
    { id: "dj", title: "beyond.dj", sub: "beyond.djSub" },
    { id: "writings", title: "beyond.writings", sub: "beyond.writingsSub" },
  ];

  return (
    <div className="beyondOverlay" ref={overlayRef}>
      <div className="beyondInner">
        <button type="button" className="beyondBack" onClick={back}>
          ← {t("what.back")}
        </button>

        {view === "doors" && (
          <>
            <h1 className="beyondTitle">{t("beyond.title")}</h1>
            <p className="beyondLead">{t("beyond.lead")}</p>
            <div className="beyondDoors">
              {doors.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`beyondDoor beyondDoor-${d.id}`}
                  onClick={() => setView(d.id)}
                >
                  <span className="beyondDoorTitle">{t(d.title)}</span>
                  <span className="beyondDoorSub">{t(d.sub)}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {view === "curvist" && (
          <section className="beyondSection">
            <h1 className="beyondTitle">{t("beyond.curvist")}</h1>
            <p className="beyondText">{t("beyond.curvistText")}</p>
            <div className="beyondLinks">
              <a className="beyondLink" href={CURVISM_URL} target="_blank" rel="noopener noreferrer">
                <span className="beyondDoorTitle">{t("beyond.curvistLink1")}</span>
                <span className="beyondDoorSub">federicogarcia.art</span>
              </a>
              <a className="beyondLink" href={PAINTING_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
                <span className="beyondDoorTitle">{t("beyond.curvistLink2")}</span>
                <span className="beyondDoorSub">{t("beyond.curvistLink2Sub")}</span>
              </a>
            </div>
          </section>
        )}

        {view === "painting" && (
          <section className="beyondSection">
            <h1 className="beyondTitle">{t("beyond.painting")}</h1>
            <p className="beyondText">{t("beyond.paintingText1")}</p>
            <p className="beyondText">{t("beyond.paintingText2")}</p>

            <h2 className="beyondSubTitle">{t("beyond.muralTitle")}</h2>
            <p className="beyondNote">{t("beyond.muralNote")}</p>
            <div className="beyondMurals">
              {MURALS.map((m, i) => (
                <figure key={m.src} className="beyondMural">
                  <img src={m.src} alt={m.label} loading="lazy" />
                  <figcaption>
                    {i + 1}. {m.label}
                  </figcaption>
                </figure>
              ))}
            </div>

            <h2 className="beyondSubTitle">{t("beyond.avatarsTitle")}</h2>
            <div className="beyondAvatars">
              {AVATARS.map((a) => (
                <figure key={a.name} className="beyondAvatar">
                  <video src={a.video} poster={a.img} controls preload="none" playsInline />
                  <figcaption>
                    <b>{a.name}</b> · {t(a.realm)}
                  </figcaption>
                </figure>
              ))}
            </div>

            <h2 className="beyondSubTitle">{t("beyond.introTitle")}</h2>
            <div className="beyondIntroVideo">
              <video src={introVid} controls preload="none" playsInline />
            </div>

            <a className="beyondLink" href={PAINTING_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
              <span className="beyondDoorTitle">{t("beyond.curvistLink2")}</span>
              <span className="beyondDoorSub">{t("beyond.curvistLink2Sub")}</span>
            </a>
          </section>
        )}

        {view === "dj" && (
          <section className="beyondSection beyondDj">
            <img className="beyondDjPoster" src={djPoster} alt="Buddha DJ" />
            <div>
              <h1 className="beyondTitle">{t("beyond.dj")}</h1>
              <p className="beyondText">{t("beyond.djText1")}</p>
              <p className="beyondText">{t("beyond.djText2")}</p>
              <a className="beyondLink beyondLinkPrimary" href={DJ_URL} target="_blank" rel="noopener noreferrer">
                <span className="beyondDoorTitle">{t("beyond.djOpen")}</span>
                <span className="beyondDoorSub">{t("beyond.djOpenSub")}</span>
              </a>
            </div>
          </section>
        )}

        {view === "writings" && (
          <section className="beyondSection">
            <h1 className="beyondTitle">{t("beyond.writings")}</h1>
            {lang !== "es" && <p className="beyondNote">{t("beyond.writingsLangNote")}</p>}
            {!chapters && <p className="beyondNote">…</p>}
            {chapters && chapterIdx === null && (
              <>
                <p className="beyondText">{t("beyond.writingsText")}</p>
                <ol className="beyondChapters">
                  {chapters.map((c, i) => (
                    <li key={c.id}>
                      <button type="button" className="beyondChapterBtn" onClick={() => setChapterIdx(i)}>
                        {c.title}
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {chapters && chapterIdx !== null && (
              <article className="beyondReader" lang="es">
                <h2 className="beyondSubTitle">{chapters[chapterIdx].title}</h2>
                {chapters[chapterIdx].paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                <div className="beyondReaderNav">
                  {chapterIdx > 0 && (
                    <button type="button" className="beyondChapterBtn" onClick={() => setChapterIdx(chapterIdx - 1)}>
                      ← {chapters[chapterIdx - 1].title}
                    </button>
                  )}
                  {chapterIdx < chapters.length - 1 && (
                    <button type="button" className="beyondChapterBtn" onClick={() => setChapterIdx(chapterIdx + 1)}>
                      {chapters[chapterIdx + 1].title} →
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

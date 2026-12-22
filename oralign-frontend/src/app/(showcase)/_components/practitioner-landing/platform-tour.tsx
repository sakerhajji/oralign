"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { Reveal, revealDelay } from "../shared/reveal";
import { RevealWords } from "../shared/split-words";
import { platform } from "./copy";

/** Real screens of the practitioner workspace, filled with fictional
    patients (captured at 375 px; the app speaks French and English). */
const SCREENS = {
  fr: [
    "/showcase/pro/plateforme-dossier-fr.89fe9c14.webp",
    "/showcase/pro/plateforme-plan-fr.b0aa4567.webp",
    "/showcase/pro/plateforme-suivi-fr.b0b1a10e.webp",
  ],
  en: [
    "/showcase/pro/plateforme-dossier-en.f38f7c3b.webp",
    "/showcase/pro/plateforme-plan-en.83387b88.webp",
    "/showcase/pro/plateforme-suivi-en.941f2a24.webp",
  ],
} as const;

const STEP_MS = 7000;

/**
 * The platform in three screens. It turns its own pages while it is on
 * screen, slowly; touching a step, or the pause button, stops it for good.
 * Reduced motion: it only moves when asked.
 *
 * Phones: the screen and the three steps fit one view, so the screen is a
 * window on its useful half and only the current step is unfolded.
 *
 * A screen that cannot load (a page left open across an update asks for
 * files that are gone, a dropped connection) takes the frame, its caption
 * and its pause button away: the three steps read well alone, a blank
 * phone does not.
 */
export function PlatformTour() {
  const { lang } = useShowcaseLang();
  const c = platform;
  const screens = SCREENS[lang === "en" ? "en" : "fr"];
  const boxRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [inView, setInView] = useState(false);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !("IntersectionObserver" in window)) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- unknown to the server render
      setPlaying(true);
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView) return;
    const timer = window.setTimeout(() => setStep((s) => (s + 1) % screens.length), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, inView, step, screens.length]);

  const choose = (index: number) => {
    setStep(index);
    setPlaying(false);
  };

  return (
    <section
      id="plateforme"
      data-section-tone="dark"
      aria-labelledby="plateforme-title"
      className="bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div className="mx-auto grid max-w-[1240px] items-center gap-x-[clamp(2.5rem,7vw,8rem)] px-5 py-20 sm:px-10 sm:py-24 md:grid-cols-[1fr_minmax(16rem,19rem)] lg:grid-cols-[1fr_minmax(18rem,21rem)] lg:px-12 lg:py-28 lg:pe-24 xl:pe-12">
        <Reveal variant="group" className="md:self-end">
          <RevealWords
            id="plateforme-title"
            className="sc-serif text-balance text-[clamp(1.9rem,3.6vw,3.3rem)] leading-[1.14]"
            text={c.title[lang]}
          />
          <p
            className="sc-fade mt-5 max-w-[34rem] text-pretty text-[1rem] leading-[1.75] text-[rgba(242,245,239,0.78)] sm:text-[1.05rem]"
            style={revealDelay(240)}
          >
            {c.intro[lang]}
          </p>
        </Reveal>

        <Reveal
          variant="group"
          className={`mt-9 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 ${lost ? "hidden" : ""}`}
        >
          <div
            ref={boxRef}
            className="sc-fade relative mx-auto aspect-[25/31] w-[min(74vw,19rem)] overflow-hidden rounded-[1.4rem] bg-white md:aspect-[600/1299] md:w-full md:rounded-[2.2rem] md:border-[5px] md:border-[#343434]"
          >
            {screens.map((src, index) => (
              <Image
                key={src}
                src={src}
                alt={c.items[index].alt[lang]}
                aria-hidden={index !== step}
                fill
                sizes="(min-width: 768px) 21rem, 74vw"
                quality={85}
                onError={() => setLost(true)}
                className={[
                  /* Phones: the radiograph of the first screen, then the plan
                     from its first row of teeth down to « Approuver ». */
                  index < 2 ? "object-bottom" : "object-top",
                  "object-cover transition-opacity duration-1000 ease-[var(--sc-ease)] motion-reduce:transition-none",
                  index === step ? "opacity-100" : "opacity-0",
                ].join(" ")}
              />
            ))}
          </div>
        </Reveal>

        <Reveal variant="group" className="mt-7 md:col-start-1 md:mt-9 md:self-start">
          <ol className="sc-stagger list-none border-y border-[rgba(242,245,239,0.2)]">
            {c.items.map((item, index) => {
              const current = index === step;
              return (
                <li key={item.title.fr} className="border-b border-[rgba(242,245,239,0.14)] last:border-b-0">
                  <button
                    type="button"
                    aria-pressed={current}
                    onClick={() => choose(index)}
                    className="grid w-full cursor-pointer grid-cols-[2rem_1fr] gap-3 py-4 text-start md:py-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sc-sun)] sm:grid-cols-[2.5rem_1fr]"
                  >
                    <span
                      aria-hidden="true"
                      className={`sc-serif text-[1.15rem] leading-[1.5] transition-colors duration-700 ${current ? "text-[var(--sc-sun)]" : "text-[rgba(242,245,239,0.5)]"}`}
                    >
                      {index + 1}
                    </span>
                    <span className={`transition-opacity duration-700 ${current ? "" : "opacity-70"}`}>
                      <span className="block text-[1.08rem] leading-[1.5]">{item.title[lang]}</span>
                      <span
                        className={`grid transition-[grid-template-rows] duration-700 ease-[var(--sc-ease)] motion-reduce:transition-none md:grid-rows-[1fr] ${current ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                      >
                        <span className="min-h-0 overflow-hidden">
                          <span className="block pt-1 text-[0.95rem] leading-[1.65] text-[rgba(242,245,239,0.76)]">
                            {item.text[lang]}
                          </span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div
            className={`mt-4 items-center justify-between gap-4 text-[0.82rem] text-[rgba(242,245,239,0.66)] ${lost ? "hidden" : "flex"}`}
          >
            <p>{c.caption[lang]}</p>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? c.pause[lang] : c.play[lang]}
              className="grid size-11 shrink-0 cursor-pointer place-items-center text-[var(--sc-white)] focus-visible:outline-2 focus-visible:outline-[var(--sc-sun)]"
            >
              {playing ? (
                <Pause aria-hidden="true" className="size-4" strokeWidth={1.4} />
              ) : (
                <Play aria-hidden="true" className="size-4" strokeWidth={1.4} />
              )}
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

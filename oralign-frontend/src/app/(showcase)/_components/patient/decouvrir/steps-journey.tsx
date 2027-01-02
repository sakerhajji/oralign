"use client";

import Image from "next/image";
import { useRef, type CSSProperties } from "react";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { H2 } from "../../shared/editorial";
import { Reveal } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { placeOf, useRailScroll } from "../../shared/use-rail-scroll";
import { stepsCopy } from "./patient-home-copy";

// The smile, in a 400 x 60 box: one curve with a step at each fifth of it.
const SMILE = "M14 8 Q200 104 386 8";
const at = (t: number) => ({ left: `${((14 + 372 * t) / 400) * 100}%`, top: `${((8 + 192 * t * (1 - t)) / 60) * 100}%` });

/**
 * Five photos carried along a curve, like teeth along an arch, by the
 * scroll (use-rail-scroll.ts, RAILS in showcase.css). Under them a line
 * is drawn from step to step: with the last one, it is a whole smile.
 *
 * Without motion: five photographs in a row, or five short rows on a
 * phone, each with its number.
 */
export function StepsJourney() {
  const { lang } = useShowcaseLang();
  const track = useRef<HTMLDivElement | null>(null);
  const c = stepsCopy;
  const count = c.items.length;
  const way = lang === "ar" ? -1 : 1;
  const { near, go, swipe } = useRailScroll(track, count, way, false);
  return (
    <div ref={track} className="sc-rail" data-path="smile" style={{ "--n": count, "--ratio": 0.8 } as CSSProperties}>
      <div className="sc-rail-stage">
        <Reveal variant="group" className="sc-rail-head mx-auto max-w-[920px] px-5 pb-10 pt-16 text-center sm:px-8 sm:pb-16 sm:pt-24 lg:max-w-none">
          <RevealWords id="how-it-works-title" className={H2} text={c.title[lang]} />
        </Reveal>
        <div className="sc-rail-body">
          <ol
            {...swipe}
            className="sc-rail-row mx-auto grid max-w-[1920px] list-none gap-y-9 px-5 pb-20 sm:gap-y-11 sm:px-10 sm:pb-28 lg:grid-cols-5 lg:gap-1 lg:px-0"
          >
            {c.items.map((step, i) => (
              <li
                key={step.title.fr}
                data-stop={i}
                data-state={i ? "next" : "on"}
                onClick={() => go(i)}
                className="sc-stop grid grid-cols-[8.5rem_1fr] items-center gap-5 sm:grid-cols-[13rem_1fr] sm:gap-9 lg:block"
                style={{ "--p": way * placeOf(i, 0, count, false) } as CSSProperties}
              >
                <div className="sc-stop-photo relative aspect-[4/5] overflow-clip bg-[var(--sc-grey)]">
                  <Image
                    src={step.image}
                    alt={step.alt[lang]}
                    fill
                    sizes="(min-width: 1024px) 26vw, 72vw"
                    quality={85}
                    loading={near ? "eager" : "lazy"}
                    draggable={false}
                    className="object-cover"
                  />
                </div>
                <div className="sc-stop-words lg:px-[clamp(1rem,1.6vw,1.75rem)] lg:pt-5">
                  <span aria-hidden="true" className="sc-stop-number sc-serif block text-[1.1875rem] leading-none text-[var(--sc-sun-ink)]">
                    {i + 1}
                  </span>
                  <h3 className="mt-2.5 text-[1.1875rem] leading-[1.35]">{step.title[lang]}</h3>
                  <p className="mt-1.5 text-pretty text-[1rem] leading-[1.6] text-[rgba(25,25,25,0.78)]">{step.text[lang]}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="sc-smile">
            <svg aria-hidden="true" viewBox="0 0 400 60" fill="none" strokeLinecap="round" className="block w-full overflow-visible rtl:-scale-x-100">
              <path d={SMILE} stroke="rgba(25,25,25,0.2)" strokeWidth="1" />
              <path d={SMILE} pathLength={1} className="sc-smile-line" />
            </svg>
            {c.items.map((step, i) => (
              <button
                key={step.title.fr}
                type="button"
                data-dot={i}
                data-state={i ? "next" : "on"}
                aria-current={i ? undefined : "step"}
                aria-label={`${i + 1}. ${step.title[lang]}`}
                onClick={() => go(i)}
                style={at(lang === "ar" ? 1 - i / (count - 1) : i / (count - 1))}
                className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center focus-visible:outline-2 focus-visible:outline-[var(--sc-sun)]"
              >
                <span className="sc-smile-dot sc-serif grid size-8 place-items-center rounded-full bg-[var(--sc-white)] text-[1.0625rem] leading-none">
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

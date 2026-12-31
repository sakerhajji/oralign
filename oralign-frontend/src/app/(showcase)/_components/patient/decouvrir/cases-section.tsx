"use client";

import { useState } from "react";
import { showcaseCases } from "../../../_lib/case-gallery";
import type { Lang } from "../../../_lib/i18n/dict";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { BeforeAfterSlider } from "../../shared/before-after-slider";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";

type T = Record<Lang, string>;

const copy = {
  title: {
    fr: "Six autres cas réels",
    en: "Six more real cases",
    ar: "ست حالات حقيقية أخرى",
  } as T,
  before: { fr: "Avant", en: "Before", ar: "قبل" } as T,
  after: { fr: "Après", en: "After", ar: "بعد" } as T,
  slider: {
    fr: "Comparer avant et après : déplacez le curseur",
    en: "Compare before and after: move the slider",
    ar: "قارن بين قبل وبعد: حرّك المؤشر",
  } as T,
  choose: { fr: "Choisir un cas", en: "Choose a case", ar: "اختر حالة" } as T,
  disclaimer: {
    fr: "Cas réels. Les résultats varient selon le cas, l'âge, le port des aligneurs et le suivi du praticien.",
    en: "Real cases. Results vary with the case, age, aligner wear and the practitioner's follow-up.",
    ar: "حالات حقيقية. تختلف النتائج حسب الحالة والعمر وارتداء القوالب ومتابعة الطبيب.",
  } as T,
} as const;

/**
 * Six cases, one picture: the visitor picks the smile that looks like
 * theirs, in everyday words, and wipes from before to after. The clinical
 * name comes second, with the explanation.
 *
 * Phones: the picture, the six names and the explanation fit one view, so
 * a tap on a name changes the picture in front of the eyes.
 */
export function CasesSection() {
  const { lang } = useShowcaseLang();
  const [active, setActive] = useState(0);
  const current = showcaseCases[active];

  return (
    <section
      id="autres-cas"
      data-section-tone="light"
      aria-labelledby="autres-cas-title"
      className="overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto grid max-w-[1400px] px-5 py-20 sm:px-10 sm:py-24 lg:grid-cols-[1fr_1.25fr] lg:gap-x-[clamp(3rem,5vw,6rem)] lg:px-12 lg:py-28">
        <Reveal variant="group" className="lg:self-end">
          <RevealWords
            id="autres-cas-title"
            className="sc-serif text-balance text-[clamp(1.9rem,3.4vw,3.1rem)] leading-[1.14]"
            text={copy.title[lang]}
          />
        </Reveal>

        <Reveal
          variant="group"
          className="-mx-5 mt-9 sm:mx-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center"
        >
          <div className="sc-fade">
            <BeforeAfterSlider
              key={current.id}
              className="aspect-[16/10] bg-[var(--sc-grey)]"
              sizes="(min-width: 1024px) 52vw, 100vw"
              before={{ src: current.before, alt: `${current.title[lang]} : ${copy.before[lang]}` }}
              after={{ src: current.after, alt: `${current.title[lang]} : ${copy.after[lang]}` }}
              label={copy.slider[lang]}
            />
            {/* Left-to-right in every language: the words name the sides. */}
            <div dir="ltr" className="mt-3 flex justify-between px-5 text-[0.92rem] sm:px-0">
              <span>{copy.before[lang]}</span>
              <span>{copy.after[lang]}</span>
            </div>
          </div>
        </Reveal>

        <Reveal variant="group" className="mt-5 lg:mt-9 lg:self-start">
          <ul
            aria-label={copy.choose[lang]}
            className="sc-stagger grid list-none grid-cols-2 gap-x-5 border-t border-[rgba(25,25,25,0.16)]"
          >
            {showcaseCases.map((item, index) => {
              const on = index === active;
              return (
                <li key={item.id} className="border-b border-[rgba(25,25,25,0.12)]">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setActive(index)}
                    className={`flex min-h-13 w-full cursor-pointer items-center gap-2.5 py-2 text-start text-[0.95rem] leading-[1.3] transition-colors hover:text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)] sm:text-[1rem] ${on ? "text-[var(--sc-black)]" : "text-[rgba(25,25,25,0.62)]"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2 shrink-0 transition-colors ${on ? "bg-[var(--sc-sun)]" : "bg-[rgba(25,25,25,0.16)]"}`}
                    />
                    {item.name[lang]}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* The six texts share one cell: the page never jumps on a tap,
              and all of them are in the HTML search engines read. */}
          <div className="sc-fade mt-6 grid" aria-live="polite" style={revealDelay(300)}>
            {showcaseCases.map((item, index) => (
              <div
                key={item.id}
                className={`transition-opacity duration-500 [grid-area:1/1] motion-reduce:transition-none ${index === active ? "opacity-100" : "invisible opacity-0"}`}
              >
                <h3 className="text-[1.15rem] leading-[1.4]">{item.title[lang]}</h3>
                <p className="mt-2 max-w-[34rem] text-pretty text-[0.97rem] leading-[1.65] text-[rgba(25,25,25,0.72)]">
                  {item.concern[lang]} {item.explanation[lang]}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-6 max-w-[34rem] text-pretty text-[0.82rem] leading-[1.6] text-[rgba(25,25,25,0.62)]">
            {copy.disclaimer[lang]}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

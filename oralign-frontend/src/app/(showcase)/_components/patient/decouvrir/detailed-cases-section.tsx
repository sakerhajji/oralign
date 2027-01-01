"use client";

import Image from "next/image";
import { useState } from "react";
import type { Lang } from "../../../_lib/i18n/dict";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { SIDE_BY_SIDE, caseViewNames, patientCases, type CaseViewId } from "../../../_lib/patient-cases";
import { BeforeAfterSlider } from "../../shared/before-after-slider";
import { BODY, H2, NOTE } from "../../shared/editorial";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { sliderCopy, type T } from "./patient-home-copy";

const copy = {
  title: {
    fr: "De vrais patients, de vrais sourires",
    en: "Real patients, real smiles",
    ar: "مرضى حقيقيون، ابتسامات حقيقية",
  } as T,
  lead: {
    fr: "Des cas réels, avant et après un traitement par aligneurs. Aucune image générée.",
    en: "Real cases, before and after aligner treatment. No generated images.",
    ar: "حالات حقيقية قبل العلاج بالقوالب الشفافة وبعده. لا توجد أي صورة مولّدة.",
  } as T,
  chooseCase: { fr: "Choisir un cas", en: "Choose a case", ar: "اختر حالة" } as T,
  chooseView: { fr: "Choisir une vue", en: "Choose a view", ar: "اختر زاوية العرض" } as T,
  aligners: {
    fr: (n: number) => `${n} aligneurs`,
    en: (n: number) => `${n} aligners`,
    ar: (n: number) => `${n} قالباً`,
  } as Record<Lang, (n: number) => string>,
  beforeTreatment: { fr: "avant traitement", en: "before treatment", ar: "قبل العلاج" } as T,
  afterTreatment: { fr: "après traitement", en: "after treatment", ar: "بعد العلاج" } as T,
  results: {
    fr: "Cas réels. Les résultats varient selon le cas, l'âge, le port des aligneurs et le suivi du praticien.",
    en: "Real cases. Results vary with the case, age, aligner wear and the practitioner's follow-up.",
    ar: "حالات حقيقية. تختلف النتائج حسب الحالة والعمر وارتداء القوالب ومتابعة الطبيب.",
  } as T,
} as const;

/**
 * Five patients, one picture: choose a case, then the view. The number of
 * aligners and the length of each treatment are read in the list itself.
 *
 * Every view shares one 16:10 frame, so nothing on the page moves when
 * the picture changes.
 */
export function DetailedCasesSection() {
  const { lang } = useShowcaseLang();
  const [active, setActive] = useState(0);
  const [viewId, setViewId] = useState<CaseViewId>("smile");
  const current = patientCases[active];
  const view = current.views.find((v) => v.id === viewId) ?? current.views[0];

  const name = `${caseViewNames[view.id][lang]}`;
  const before = {
    src: view.before,
    alt: `${name}, ${copy.beforeTreatment[lang]} : ${current.name[lang]}`,
  };
  const after = {
    src: view.after,
    alt: `${name}, ${copy.afterTreatment[lang]} : ${copy.aligners[lang](current.aligners)}, ${current.duration[lang]}`,
  };

  return (
    <section
      id="avant-apres"
      data-section-tone="light"
      aria-labelledby="avant-apres-title"
      className="overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto max-w-[1400px] px-5 pb-20 pt-16 sm:px-10 sm:pb-28 sm:pt-24 lg:px-12 lg:pe-24 2xl:pe-12">
        <Reveal variant="group" className="max-w-[46rem]">
          <RevealWords id="avant-apres-title" className={H2} text={copy.title[lang]} />
          <p className={`sc-fade mt-5 ${BODY}`} style={revealDelay(240)}>
            {copy.lead[lang]}
          </p>
        </Reveal>

        <div className="mt-9 grid sm:mt-12 lg:grid-cols-[1.15fr_1fr] lg:gap-x-[clamp(3rem,5vw,6rem)]">
          <Reveal variant="group" className="-mx-5 sm:mx-0">
            <div className="sc-fade">
              {SIDE_BY_SIDE.has(view.id) ? (
                <div dir="ltr" className="grid aspect-[16/10] grid-cols-2 gap-1">
                  {[before, after].map((photo) => (
                    <div key={photo.src} className="relative overflow-clip bg-[var(--sc-grey)]">
                      <Image
                        src={photo.src}
                        alt={photo.alt}
                        fill
                        sizes="(min-width: 1024px) 25vw, 50vw"
                        quality={85}
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <BeforeAfterSlider
                  key={`${current.id}-${view.id}`}
                  className="aspect-[16/10] bg-[var(--sc-grey)]"
                  sizes="(min-width: 1440px) 680px, (min-width: 1024px) 50vw, 100vw"
                  before={before}
                  after={after}
                  label={sliderCopy.label[lang]}
                />
              )}
              {/* Left-to-right in every language: the words name the sides. */}
              <div dir="ltr" className="mt-3 flex justify-between px-5 text-[1rem] sm:px-0">
                <span dir="auto">{sliderCopy.before[lang]}</span>
                <span dir="auto">{sliderCopy.after[lang]}</span>
              </div>

              <div
                role="group"
                aria-label={copy.chooseView[lang]}
                className="mt-2 flex flex-wrap gap-x-6 px-5 sm:mt-4 sm:gap-x-9 sm:px-0"
              >
                {current.views.map((v) => {
                  const on = v.id === view.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setViewId(v.id)}
                      className={`min-h-11 cursor-pointer text-[1rem] underline decoration-2 underline-offset-[8px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)] sm:text-[1rem] ${on ? "text-[var(--sc-black)] decoration-[var(--sc-sun)]" : "text-[rgba(25,25,25,0.7)] decoration-transparent hover:text-[var(--sc-black)]"}`}
                    >
                      {caseViewNames[v.id][lang]}
                    </button>
                  );
                })}
              </div>
            </div>
          </Reveal>

          <Reveal variant="group" className="mt-6 lg:mt-0">
            <ul aria-label={copy.chooseCase[lang]} className="sc-stagger list-none border-t border-[rgba(25,25,25,0.16)]">
              {patientCases.map((item, index) => {
                const on = index === active;
                return (
                  <li key={item.id} className="border-b border-[rgba(25,25,25,0.12)]">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setActive(index)}
                      className={`grid w-full cursor-pointer grid-cols-[auto_1fr] items-baseline gap-x-3 py-3.5 text-start transition-colors hover:text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)] lg:py-5 ${on ? "text-[var(--sc-black)]" : "text-[rgba(25,25,25,0.7)]"}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2 transition-colors ${on ? "bg-[var(--sc-sun)]" : "bg-[rgba(25,25,25,0.16)]"}`}
                      />
                      <span className="text-[1.125rem] leading-[1.35] lg:text-[1.1875rem]">{item.name[lang]}</span>
                      <span className="col-start-2 mt-0.5 text-[1rem] leading-[1.45] text-[rgba(25,25,25,0.7)]">
                        {copy.aligners[lang](item.aligners)} · {item.duration[lang]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* The notes share one cell: the page never jumps on a tap. */}
            <div className="mt-5 grid" aria-live="polite">
              {patientCases.map((item, index) => (
                <p key={item.id} className={`[grid-area:1/1] ${NOTE} ${index === active ? "" : "invisible"}`}>
                  {item.note[lang]}
                </p>
              ))}
            </div>
            <p className={`mt-3 ${NOTE}`}>{copy.results[lang]}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

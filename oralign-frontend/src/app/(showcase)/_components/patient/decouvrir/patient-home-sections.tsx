"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import type { Lang } from "../../../_lib/i18n/dict";
import { BeforeAfterSlider } from "../../shared/before-after-slider";
import { ProductScene } from "../../shared/product-scene";
import { BODY, COLUMN, Figures, H2, H3, NOTE, NOTE_DARK, PhotoRail, QUIET_LIGHT, type RailPhoto } from "../../shared/editorial";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import {
  PATIENT_IMAGES,
  alignerCopy,
  compareCopy,
  patientFaqCopy,
  rulesCopy,
  seriesCopy,
  sliderCopy,
  stepsCopy,
  type T,
} from "./patient-home-copy";
import { WearGuide } from "./wear-guide";
import { wearGuideCopy } from "./wear-guide-copy";

/**
 * The patient home, chapter by chapter (the words are the owner's, see
 * patient-home-copy.ts): edge-to-edge photographs, one serif sentence, a
 * lot of air. No cards, no labels on the pictures, no boxes.
 */

const LIGHT = "overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]";
const DARK = "overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)]";

const rail = (
  photos: readonly { image: keyof typeof PATIENT_IMAGES; alt: T; title: T; text: T }[],
  lang: Lang,
): RailPhoto[] =>
  photos.map((p) => ({ src: PATIENT_IMAGES[p.image], alt: p.alt[lang], title: p.title[lang], text: p.text[lang] }));

/** « Avant » and « Après » under a slider: left to right in every
    language, because the words name the two sides of the picture. */
function SideNames({ lang, caption }: { lang: Lang; caption?: string }) {
  return (
    <div dir="ltr" className="mt-4 flex items-baseline justify-between gap-4 text-[1rem]">
      <span dir="auto">{sliderCopy.before[lang]}</span>
      {caption ? (
        <span dir="auto" className="text-center text-[0.9rem] text-[rgba(25,25,25,0.7)]">
          {caption}
        </span>
      ) : null}
      <span dir="auto">{sliderCopy.after[lang]}</span>
    </div>
  );
}

// ── 1. What an aligner is ──────────────────────────────────────────────

export function AlignerSection() {
  const { lang } = useShowcaseLang();
  const c = alignerCopy;
  return (
    <section id="aligneur" data-section-tone="light" aria-labelledby="aligneur-title" className={LIGHT}>
      <Reveal variant="group" className="mx-auto max-w-[920px] px-5 pb-12 pt-20 text-center sm:px-8 sm:pb-16 sm:pt-28 lg:pt-32">
        <RevealWords id="aligneur-title" className={H2} text={c.title[lang]} />
        <p className={`sc-fade mx-auto mt-6 max-w-[38rem] ${BODY}`} style={revealDelay(260)}>
          {c.lead[lang]}
        </p>
      </Reveal>
      <PhotoRail photos={rail(c.photos, lang)} label={c.photosLabel[lang]} aspect="aspect-[4/3] lg:aspect-[16/11]" />
      <div className="h-20 sm:h-28" />
      <ProductScene alt={c.sceneAlt[lang]} words={c.words.map((word) => word[lang])} />
    </section>
  );
}

// ── 2. Aligners or braces ──────────────────────────────────────────────

export function BracesVsAlignersSection() {
  const { lang } = useShowcaseLang();
  const c = compareCopy;
  const a = c.withAligners;
  const b = c.withBraces;

  return (
    <>
      <section
        id="aligneurs-ou-bagues"
        data-section-tone="light"
        aria-labelledby="aligneurs-ou-bagues-title"
        className={`sc-seam ${LIGHT}`}
      >
        <Reveal variant="group" className="mx-auto max-w-[920px] px-5 pb-10 pt-20 text-center sm:px-8 sm:pb-14 sm:pt-28">
          <RevealWords id="aligneurs-ou-bagues-title" className={H2} text={c.title[lang]} />
        </Reveal>

        {/* One smile, half braces, half ORALIGN. */}
        <BeforeAfterSlider
          className="mx-auto aspect-[5/4] max-w-[1180px] sm:aspect-[16/10] lg:w-[82vw]"
          sizes="(min-width: 1440px) 1180px, (min-width: 1024px) 82vw, 100vw"
          before={{ src: PATIENT_IMAGES.smileBraces, alt: c.bracesAlt[lang] }}
          after={{ src: PATIENT_IMAGES.smileAligner, alt: c.alignersAlt[lang] }}
          label={c.sliderLabel[lang]}
        />

        {/* Each line under its half of the picture, in every language. */}
        <Reveal variant="group" className="mx-auto max-w-[1000px] px-5 pb-20 pt-6 sm:px-10 sm:pb-28 sm:pt-10">
          <table dir="ltr" className="sc-fade w-full table-fixed border-collapse text-[1rem] leading-[1.5] sm:text-[1.1875rem]">
            <thead>
              <tr className="border-b border-[rgba(25,25,25,0.4)] align-bottom">
                <th scope="col" className="sc-serif w-1/2 pb-4 pe-4 text-left text-[1.25rem] font-normal leading-tight text-[rgba(25,25,25,0.7)] sm:text-[1.6rem]">
                  <bdi>{c.braces[lang]}</bdi>
                </th>
                <th scope="col" className="sc-serif w-1/2 pb-4 ps-4 text-right text-[1.25rem] font-normal leading-tight sm:text-[1.6rem]">
                  <bdi>{c.aligners[lang]}</bdi>
                </th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((row) => (
                <tr key={row.braces.fr} className="border-b border-[rgba(25,25,25,0.12)] align-top">
                  <td className="py-4 pe-4 text-left text-[rgba(25,25,25,0.7)]">
                    <bdi>{row.braces[lang]}</bdi>
                  </td>
                  <td className="py-4 ps-4 text-right">
                    <bdi>{row.aligners[lang]}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>

        <Reveal variant="group" className={`${COLUMN} pb-9 sm:pb-12`}>
          <RevealWords as="h3" className={`${H3} max-w-[20ch]`} text={a.title[lang]} />
        </Reveal>
        <PhotoRail photos={rail(a.photos, lang)} label={a.title[lang]} aspect="aspect-square" />

        <Reveal variant="group" className={`${COLUMN} pb-9 pt-20 sm:pb-12 sm:pt-24`}>
          <RevealWords as="h3" className={`${H3} max-w-[22ch]`} text={a.gumsTitle[lang]} />
          <p className={`sc-fade mt-4 max-w-[34rem] ${BODY}`} style={revealDelay(220)}>
            {a.gumsText[lang]}
          </p>
        </Reveal>
        <PhotoRail from="start" photos={rail(a.gums, lang)} label={a.gumsTitle[lang]} />
        <div className={`${COLUMN} pb-20 pt-12 sm:pb-28`}>
          <p className={`max-w-[60rem] ${NOTE}`}>{a.note[lang]}</p>
        </div>
      </section>

      <section id="avec-des-bagues" data-section-tone="dark" aria-labelledby="avec-des-bagues-title" className={`sc-open sc-under ${DARK}`}>
        <Reveal variant="group" className={`${COLUMN} pb-9 pt-20 sm:pb-12 sm:pt-28`}>
          <RevealWords as="h3" id="avec-des-bagues-title" className={`${H3} max-w-[22ch]`} text={b.title[lang]} />
        </Reveal>
        <PhotoRail tone="dark" photos={rail(b.photos, lang)} label={b.title[lang]} aspect="aspect-square" />

        <Reveal variant="group" className={`${COLUMN} pb-9 pt-20 sm:pb-12 sm:pt-24`}>
          <RevealWords as="h3" className={`${H3} max-w-[22ch]`} text={b.gumsTitle[lang]} />
          <p
            className="sc-fade mt-4 max-w-[36rem] text-pretty text-[1.0625rem] leading-[1.7] text-[rgba(242,245,239,0.78)] sm:text-[1.125rem]"
            style={revealDelay(220)}
          >
            {b.gumsText[lang]}
          </p>
        </Reveal>
        <PhotoRail from="start" tone="dark" photos={rail(b.gums, lang)} label={b.gumsTitle[lang]} />
        <div className={`${COLUMN} pb-20 pt-12 sm:pb-28`}>
          <p className={`max-w-[60rem] ${NOTE_DARK}`}>{b.note[lang]}</p>
        </div>
      </section>
    </>
  );
}

// ── 3. One series of aligners, planned before it starts ────────────────

export function SeriesSection() {
  const { lang } = useShowcaseLang();
  const c = seriesCopy;
  const plan = c.plan;
  return (
    <section id="principe" data-section-tone="light" aria-labelledby="principe-title" className={LIGHT}>
      <div className="mx-auto grid max-w-[1400px] px-5 pb-20 pt-20 sm:px-10 sm:pt-28 lg:grid-cols-[1fr_1.15fr] lg:gap-x-[clamp(3rem,6vw,7rem)] lg:px-12">
        <Reveal variant="group" className="lg:self-end">
          <RevealWords id="principe-title" className={H2} text={c.title[lang]} />
          <div className={`sc-stagger mt-6 max-w-[34rem] space-y-4 ${BODY}`} style={revealDelay(260)}>
            <p>{c.lead[lang]}</p>
            <p>{c.rule[lang]}</p>
          </div>
        </Reveal>

        {/* The arch floats on the page: its picture shares the ground. */}
        <Reveal variant="group" className="mt-12 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center">
          <div className="sc-fade">
            <BeforeAfterSlider
              className="aspect-[1005/800]"
              line="dark"
              rest={9}
              sizes="(min-width: 1024px) 52vw, 100vw"
              before={{ src: PATIENT_IMAGES.simulationBefore, alt: c.beforeAlt[lang] }}
              after={{ src: PATIENT_IMAGES.simulationAfter, alt: c.afterAlt[lang] }}
              label={sliderCopy.label[lang]}
            />
            <SideNames lang={lang} caption={c.caption[lang]} />
          </div>
        </Reveal>

        <Reveal variant="group" className="mt-14 max-w-[34rem] lg:mt-10 lg:self-start">
          <h3 className="text-[1rem] text-[rgba(25,25,25,0.7)]">{c.example[lang]}</h3>
          <dl className="sc-stagger mt-4 border-y border-[rgba(25,25,25,0.16)]">
            {c.facts.map((fact) => (
              <div
                key={fact.value.fr}
                className="flex items-baseline justify-between gap-4 border-b border-[rgba(25,25,25,0.12)] py-4 last:border-b-0"
              >
                <dt className="sc-serif text-[1.4rem] leading-tight sm:text-[1.5rem]">{fact.value[lang]}</dt>
                <dd className="text-end text-[1rem] text-[rgba(25,25,25,0.78)]">{fact.label[lang]}</dd>
              </div>
            ))}
          </dl>
          <p className={`sc-fade mt-6 ${BODY}`} style={revealDelay(420)}>
            {c.unique[lang]}
          </p>
        </Reveal>
      </div>

      <Reveal variant="group" className={`${COLUMN} grid gap-5 pb-10 pt-6 sm:pb-14 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-16 lg:pt-16`}>
        <RevealWords as="h3" className={`${H3} max-w-[24ch]`} text={plan.title[lang]} />
        <p className={`sc-fade max-w-[36rem] ${BODY}`} style={revealDelay(240)}>
          {plan.text[lang]}
        </p>
      </Reveal>
      <PhotoRail from="start" photos={rail(plan.photos, lang)} label={plan.title[lang]} />
      <Reveal variant="group" className={`${COLUMN} pb-20 pt-14 sm:pb-28 sm:pt-20`}>
        <ul className="sc-stagger grid list-none gap-x-12 border-t border-[rgba(25,25,25,0.16)] sm:grid-cols-3">
          {plan.reasons.map((reason) => (
            <li key={reason.title.fr} className="border-b border-[rgba(25,25,25,0.12)] py-5 sm:border-b-0 sm:py-7">
              <span className="sc-serif block text-[1.4rem] leading-tight sm:text-[1.5rem]">{reason.title[lang]}</span>
              <span className="mt-1.5 block text-[1rem] leading-[1.6] text-[rgba(25,25,25,0.78)]">{reason.text[lang]}</span>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

// ── 4. From the first appointment to the final smile ───────────────────

export function StepsSection() {
  const { lang } = useShowcaseLang();
  const c = stepsCopy;
  return (
    <section id="how-it-works" data-section-tone="light" aria-labelledby="how-it-works-title" className={`sc-seam ${LIGHT}`}>
      <Reveal variant="group" className="mx-auto max-w-[920px] px-5 pb-10 pt-16 text-center sm:px-8 sm:pb-16 sm:pt-24">
        <RevealWords id="how-it-works-title" className={H2} text={c.title[lang]} />
      </Reveal>
      {/* Phones: five short rows, the photo beside its words. Desktop: five
          photographs edge to edge. */}
      <Reveal variant="group" className="sc-row mx-auto max-w-[1920px] px-5 pb-20 sm:px-10 sm:pb-28 lg:px-0">
        <ol className="sc-stagger grid list-none gap-y-9 sm:gap-y-11 lg:grid-cols-5 lg:gap-1">
          {c.items.map((step, i) => (
            <li key={step.title.fr}>
              <div className="sc-zig grid grid-cols-[8.5rem_1fr] items-center gap-5 sm:grid-cols-[13rem_1fr] sm:gap-9 lg:block">
              <div className="relative aspect-[4/5] overflow-clip bg-[var(--sc-grey)]">
                <Image
                  src={step.image}
                  alt={step.alt[lang]}
                  fill
                  sizes="(min-width: 1024px) 20vw, (min-width: 640px) 208px, 136px"
                  quality={85}
                  className="object-cover"
                />
              </div>
              <div className="lg:px-[clamp(1rem,1.6vw,1.75rem)] lg:pt-6">
                <span aria-hidden="true" className="sc-serif block text-[1.1875rem] leading-none text-[var(--sc-sun-ink)]">
                  {i + 1}
                </span>
                <h3 className="mt-2.5 text-[1.1875rem] leading-[1.35]">{step.title[lang]}</h3>
                <p className="mt-1.5 text-pretty text-[1rem] leading-[1.6] text-[rgba(25,25,25,0.78)]">{step.text[lang]}</p>
              </div>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
}

// ── 5. Three rules, then the film that shows how ───────────────────────

export function RulesSection() {
  const { lang } = useShowcaseLang();
  const c = rulesCopy;
  const guide = wearGuideCopy[lang];
  return (
    <section id="porter" data-section-tone="dark" aria-labelledby="porter-title" className={`sc-open sc-under ${DARK}`}>
      <div className="mx-auto w-full max-w-[1280px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <Reveal variant="group">
          <RevealWords id="porter-title" className={H2} text={c.title[lang]} />
          <div className="mt-12 lg:mt-16" style={revealDelay(260)}>
            <Figures
              tone="dark"
              className="sm:grid-cols-3"
              items={c.items.map((item) => ({ value: item.value[lang], label: item.label[lang] }))}
            />
          </div>
        </Reveal>
        <Reveal variant="group" className="mt-20 lg:mt-28">
          <RevealWords as="h3" className={`${H3} max-w-[26ch]`} text={guide.title} />
        </Reveal>
        <div className="mt-9 lg:mt-12">
          <WearGuide steps={guide.steps} labels={guide.labels} listId="wear-guide-steps" />
        </div>
      </div>
    </section>
  );
}

// ── 6. The four questions (the FAQPage JSON-LD of the home is these) ───

export function PatientFaqSection() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = patientFaqCopy;
  return (
    <section id="questions" data-section-tone="light" aria-labelledby="questions-title" className={LIGHT}>
      <div className="mx-auto max-w-[1100px] px-5 py-20 sm:px-10 sm:py-28 lg:px-12">
        <Reveal variant="group" className="text-center">
          <RevealWords id="questions-title" className={H2} text={c.title[lang]} />
        </Reveal>
        <Reveal variant="group">
          <dl className="sc-stagger mt-12 grid gap-x-16 border-t border-[rgba(25,25,25,0.16)] sm:mt-16 sm:grid-cols-2">
            {c.items.map((item) => (
              <div key={item.q.fr} className="border-b border-[rgba(25,25,25,0.12)] py-7 sm:py-9">
                <dt className="sc-serif text-[1.4rem] leading-[1.3] sm:text-[1.5rem]">{item.q[lang]}</dt>
                <dd className={`mt-2.5 ${BODY}`}>{item.a[lang]}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-9 text-center">
            <Link href={l("/guide")} className={QUIET_LIGHT}>
              {c.more[lang]}
            </Link>
          </p>
        </Reveal>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import type { Lang } from "../../../_lib/i18n/dict";
import { BeforeAfterSlider } from "../../shared/before-after-slider";
import { PhotoCarousel } from "../../shared/photo-carousel";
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
  type T,
} from "./patient-home-copy";
import { StepsJourney } from "./steps-journey";
import { WearGuide } from "./wear-guide";
import { wearGuideCopy } from "./wear-guide-copy";

/**
 * The patient home, chapter by chapter (the words are the owner's, see
 * patient-home-copy.ts): edge-to-edge photographs, one serif sentence, a
 * lot of air. No cards, no labels on the pictures, no boxes.
 */

const LIGHT = "overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]";
const DARK = "overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)]";
/** The two columns of the comparison, either side of the line. */
const LEFT_OF_LINE = "w-1/2 text-balance ps-2 pe-4 sm:ps-8 sm:pe-[clamp(2rem,4vw,4.5rem)]";
const RIGHT_OF_LINE = "w-1/2 border-l border-[rgba(25,25,25,0.16)] text-balance pe-2 ps-4 sm:pe-8 sm:ps-[clamp(2rem,4vw,4.5rem)]";

const rail = (
  photos: readonly { image: keyof typeof PATIENT_IMAGES; alt: T; title: T; text: T; position?: string }[],
  lang: Lang,
): RailPhoto[] =>
  photos.map((p) => ({
    src: PATIENT_IMAGES[p.image],
    alt: p.alt[lang],
    title: p.title[lang],
    text: p.text[lang],
    position: p.position,
  }));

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

        {/* One smile, half braces, half ORALIGN, from edge to edge. The line
            is in the middle when the picture is in the middle of the screen. */}
        <BeforeAfterSlider
          className="aspect-[5/4] max-h-svh [animation-range:cover_20%_cover_50%]! sm:aspect-[16/10] lg:aspect-[21/10]"
          sizes="(min-width: 640px) 100vw, 130vw"
          before={{ src: PATIENT_IMAGES.smileBraces, alt: c.bracesAlt[lang] }}
          after={{ src: PATIENT_IMAGES.smileAligner, alt: c.alignersAlt[lang] }}
          label={c.sliderLabel[lang]}
        />

        {/* As wide as the picture, and the line goes on between the two
            columns: braces on its left, aligners on its right, in every
            language. */}
        <Reveal variant="group" className="pb-20 sm:pb-28">
          <table dir="ltr" className="sc-fade w-full table-fixed border-collapse text-[1rem] leading-[1.5] sm:text-[1.25rem]">
            <thead>
              <tr className="border-b border-[rgba(25,25,25,0.4)] align-bottom">
                <th scope="col" className={`sc-serif pt-8 text-right text-[clamp(1.125rem,5.8vw,1.375rem)] font-normal leading-tight text-[rgba(25,25,25,0.7)] sm:pt-12 sm:text-[clamp(1.6rem,2.7vw,2.4rem)] ${LEFT_OF_LINE} pb-5 sm:pb-7`}>
                  <bdi>{c.braces[lang]}</bdi>
                </th>
                <th scope="col" className={`sc-serif pt-8 text-left text-[clamp(1.125rem,5.8vw,1.375rem)] font-normal leading-tight sm:pt-12 sm:text-[clamp(1.6rem,2.7vw,2.4rem)] ${RIGHT_OF_LINE} pb-5 sm:pb-7`}>
                  <bdi>{c.aligners[lang]}</bdi>
                </th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((row) => (
                <tr key={row.braces.fr} className="border-b border-[rgba(25,25,25,0.12)] align-top">
                  <td className={`py-4 text-right text-[rgba(25,25,25,0.7)] sm:py-5 ${LEFT_OF_LINE}`}>
                    <bdi>{row.braces[lang]}</bdi>
                  </td>
                  <td className={`py-4 text-left sm:py-5 ${RIGHT_OF_LINE}`}>
                    <bdi>{row.aligners[lang]}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>

      </section>

      {/* First what braces ask of a patient, then what changes without
          them. One row goes right, the next one left, and so on. */}
      <section id="avec-des-bagues" data-section-tone="dark" aria-labelledby="avec-des-bagues-title" className={`sc-open sc-under ${DARK}`}>
        <PhotoCarousel id="avec-des-bagues-title" moves="right" tone="dark" title={b.title[lang]} photos={rail(b.photos, lang)} />
        <PhotoCarousel
          moves="left"
          tone="dark"
          ratio={1.25}
          title={b.gumsTitle[lang]}
          lead={b.gumsText[lang]}
          photos={rail(b.gums, lang)}
        />
        <div className={`${COLUMN} pb-20 pt-12 sm:pb-28`}>
          <p className={`max-w-[60rem] ${NOTE_DARK}`}>{b.note[lang]}</p>
        </div>
      </section>

      <section id="avec-oralign" data-section-tone="light" aria-labelledby="avec-oralign-title" className={`relative ${LIGHT}`}>
        <PhotoCarousel id="avec-oralign-title" moves="right" title={a.title[lang]} photos={rail(a.photos, lang)} />
        <PhotoCarousel moves="left" ratio={1.25} title={a.gumsTitle[lang]} lead={a.gumsText[lang]} photos={rail(a.gums, lang)} />
        <div className={`${COLUMN} pb-20 pt-12 sm:pb-28`}>
          <p className={`max-w-[60rem] ${NOTE}`}>{a.note[lang]}</p>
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
    <section id="principe" data-section-tone="light" aria-labelledby="principe-title" className={`sc-seam ${LIGHT}`}>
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
  return (
    <section id="how-it-works" data-section-tone="light" aria-labelledby="how-it-works-title" className={`sc-seam ${LIGHT}`}>
      <StepsJourney />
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

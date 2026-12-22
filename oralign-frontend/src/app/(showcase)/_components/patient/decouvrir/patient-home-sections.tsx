"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import type { Lang } from "../../../_lib/i18n/dict";
import { BeforeAfterSlider } from "../../shared/before-after-slider";
import { DarkPhotoSection } from "../../shared/dark-photo-section";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { PATIENT_IMAGES, basicsCopy, compareCopy, patientFaqCopy } from "./patient-home-copy";

/**
 * The patient chapters added to the original home, in its own language:
 * edge-to-edge photographs, one serif sentence, a lot of air. No cards, no
 * labels on the pictures, no boxes around the text.
 */

const H2 = "sc-serif text-balance text-[clamp(1.9rem,4vw,3.5rem)] leading-[1.12]";
const BODY = "text-pretty text-[1rem] leading-[1.75] text-[rgba(25,25,25,0.72)] sm:text-[1.05rem]";

// ── 1. What an aligner is ──────────────────────────────────────────────

export function AlignerBasicsSection() {
  const { lang } = useShowcaseLang();
  const c = basicsCopy;
  return (
    <section
      id="aligneur"
      data-section-tone="light"
      aria-labelledby="aligneur-title"
      className="overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto grid max-w-[1400px] px-5 py-20 sm:px-10 sm:py-24 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[1fr_1.15fr] lg:content-center lg:gap-x-[clamp(3rem,6vw,7rem)] lg:px-12">
        <Reveal variant="group" className="lg:self-end">
          <RevealWords id="aligneur-title" className={H2} text={c.title[lang]} />
          <div className={`sc-stagger mt-6 max-w-[34rem] space-y-4 ${BODY}`} style={revealDelay(260)}>
            <p>{c.lead[lang]}</p>
            <p>{c.plan[lang]}</p>
          </div>
        </Reveal>

        {/* The arch floats on the page: its picture shares the ground. */}
        <Reveal
          variant="group"
          className="mt-12 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center"
        >
          <div className="sc-fade">
            <BeforeAfterSlider
              className="aspect-[1005/800]"
              line="dark"
              sizes="(min-width: 1024px) 52vw, 100vw"
              before={{ src: PATIENT_IMAGES.simulationBefore.src, alt: c.beforeAlt[lang] }}
              after={{ src: PATIENT_IMAGES.simulationAfter.src, alt: c.afterAlt[lang] }}
              label={c.sliderLabels.slider[lang]}
            />
            {/* Left-to-right in every language: the words name the sides. */}
            <div dir="ltr" className="mt-4 flex items-baseline justify-between gap-4 text-[0.92rem]">
              <span>{c.sliderLabels.before[lang]}</span>
              <span dir="auto" className="text-center text-[0.84rem] text-[rgba(25,25,25,0.62)]">{c.sliderCaption[lang]}</span>
              <span>{c.sliderLabels.after[lang]}</span>
            </div>
          </div>
        </Reveal>

        <Reveal variant="group" className="mt-14 lg:mt-12 lg:self-start">
          <dl className="sc-stagger max-w-[34rem] border-y border-[rgba(25,25,25,0.16)]">
            {c.facts.map((fact) => (
              <div
                key={fact.value.fr}
                className="grid grid-cols-[7.75rem_1fr] items-baseline gap-4 border-b border-[rgba(25,25,25,0.12)] py-4 last:border-b-0 sm:grid-cols-[9.5rem_1fr] sm:py-5"
              >
                <dt className="sc-serif text-[1.25rem] leading-tight sm:text-[1.45rem]">{fact.value[lang]}</dt>
                <dd className="text-[0.94rem] leading-[1.6] text-[rgba(25,25,25,0.72)]">{fact.label[lang]}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

// ── 2. The same day, with braces and with ORALIGN ──────────────────────

/** One side of the day, under its half of the picture. */
function SideCaption({
  side,
  lang,
  text,
  className = "",
}: {
  side: "braces" | "aligners";
  lang: Lang;
  text: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p dir="auto" className="inline-flex items-center gap-2 text-[0.8rem] leading-none text-[rgba(25,25,25,0.62)]">
        {side === "aligners" ? <span aria-hidden="true" className="size-2 bg-[var(--sc-sun)]" /> : null}
        {compareCopy.sides[side][lang]}
      </p>
      <p dir="auto" className="mt-2 text-pretty text-[0.98rem] leading-[1.5] sm:text-[1.05rem] sm:leading-[1.6]">{text}</p>
    </div>
  );
}

export function BracesVsAlignersSection() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = compareCopy;
  const am = c.morning;

  return (
    <>
      <section
        id="aligneurs-ou-bagues"
        data-section-tone="light"
        aria-labelledby="aligneurs-ou-bagues-title"
        className="bg-[var(--sc-white)] text-[var(--sc-black)]"
      >
        <Reveal
          variant="group"
          className="mx-auto max-w-[920px] px-5 pb-12 pt-20 text-center sm:px-8 sm:pb-14 sm:pt-28"
        >
          <RevealWords id="aligneurs-ou-bagues-title" className={H2} text={c.title[lang]} />
          <p className={`sc-fade mx-auto mt-5 max-w-[620px] ${BODY}`} style={revealDelay(320)}>
            {c.lead[lang]}
          </p>
        </Reveal>

        {/* 08:00 — one smile, half braces, half ORALIGN. */}
        <BeforeAfterSlider
          className="aspect-[5/4] sm:aspect-[16/10] lg:aspect-auto lg:h-[min(78svh,58vw)]"
          sizes="100vw"
          before={{ src: PATIENT_IMAGES[am.braces.image].src, alt: am.braces.alt[lang] }}
          after={{ src: PATIENT_IMAGES[am.aligners.image].src, alt: am.aligners.alt[lang] }}
          label={c.sliderLabel[lang]}
        />
        <div
          dir="ltr"
          className="relative grid grid-cols-2 gap-6 px-5 pb-20 pt-5 sm:gap-[22rem] sm:px-10 sm:pb-24 sm:pt-7 lg:px-12"
        >
          <h3
            dir="auto"
            className="col-span-2 flex items-baseline justify-center gap-3 sm:pointer-events-none sm:absolute sm:inset-x-0 sm:top-6 sm:flex-col sm:items-center sm:gap-1"
          >
            <span className="sc-serif text-[1.75rem] leading-none tabular-nums sm:text-[2.4rem]">{am.time[lang]}</span>
            <span className="text-[0.92rem] text-[rgba(25,25,25,0.62)]">{am.title[lang]}</span>
          </h3>
          <SideCaption side="braces" lang={lang} text={am.braces.text[lang]} className="text-left" />
          <SideCaption side="aligners" lang={lang} text={am.aligners.text[lang]} className="text-right" />
        </div>

        {/* The rest of the day: each moment fills the screen and the next
            one slides over it (.sc-day, showcase.css). Sticky only — no
            script, and every word is in the HTML. */}
        <ol className="list-none">
          {c.moments.map((m) => (
            <li key={m.id} className="sc-day bg-[var(--sc-white)]">
              <h3 className="sc-day-time flex items-baseline gap-3 px-5 py-3.5 sm:flex-col sm:items-center sm:gap-1 sm:px-0 sm:py-0">
                <span className="sc-serif text-[1.75rem] leading-none tabular-nums sm:text-[2.4rem]">{m.time[lang]}</span>
                <span className="text-[0.92rem] text-[rgba(25,25,25,0.62)]">{m.title[lang]}</span>
              </h3>
              {(["braces", "aligners"] as const).map((side) => (
                <div key={side} className="contents">
                  <div className={`sc-day-${side}-photo relative min-h-0 overflow-clip bg-[var(--sc-grey)]`}>
                    <Image
                      src={PATIENT_IMAGES[m[side].image].src}
                      alt={m[side].alt[lang]}
                      fill
                      sizes="(min-width: 640px) 50vw, 100vw"
                      quality={85}
                      className="object-cover"
                    />
                  </div>
                  <SideCaption
                    side={side}
                    lang={lang}
                    text={m[side].text[lang]}
                    className={[
                      `sc-day-${side}-text px-5 pb-4 pt-3 sm:pb-8 sm:pt-7`,
                      side === "braces" ? "sm:pe-28 sm:ps-10 lg:pe-40 lg:ps-12" : "sm:pe-10 sm:ps-28 sm:text-end lg:pe-12 lg:ps-40",
                    ].join(" ")}
                  />
                </div>
              ))}
            </li>
          ))}
        </ol>

        {/* The honest word, and the whole comparison on one page. */}
        <div className="relative bg-[var(--sc-white)]">
          <div className="mx-auto grid max-w-[1280px] gap-14 px-5 py-20 sm:px-10 sm:py-28 lg:grid-cols-[0.85fr_1.15fr] lg:gap-[clamp(3rem,6vw,6.5rem)] lg:px-12">
            <Reveal variant="group">
              <RevealWords
                as="h3"
                className="sc-serif text-balance text-[clamp(1.6rem,2.6vw,2.3rem)] leading-[1.18]"
                text={c.honestTitle[lang]}
              />
              <p className={`sc-fade mt-5 max-w-[34rem] ${BODY}`} style={revealDelay(260)}>
                {c.honestText[lang]}
              </p>
            </Reveal>

            <Reveal variant="group">
              <table className="sc-fade w-full table-fixed border-collapse text-start text-[0.86rem] leading-[1.5] sm:text-[0.96rem] sm:leading-[1.6]">
                <caption className="sr-only">{c.tableCaption[lang]}</caption>
                <thead>
                  <tr className="border-b border-[rgba(25,25,25,0.5)] align-bottom">
                    <th scope="col" className="w-[30%] pb-4 pe-3 text-start font-normal text-[rgba(25,25,25,0.62)]">
                      {c.tableHead.criterion[lang]}
                    </th>
                    <th scope="col" className="w-[35%] pb-4 pe-3 text-start font-normal">
                      {c.tableHead.braces[lang]}
                    </th>
                    <th scope="col" className="w-[35%] pb-4 text-start font-semibold">
                      {c.tableHead.aligners[lang]}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.tableRows.map((row) => (
                    <tr key={row.criterion.fr} className="border-b border-[rgba(25,25,25,0.12)] align-top">
                      <th scope="row" className="py-4 pe-3 text-start font-normal text-[rgba(25,25,25,0.62)]">
                        {row.criterion[lang]}
                      </th>
                      <td className="py-4 pe-3 text-[rgba(25,25,25,0.72)]">{row.braces[lang]}</td>
                      <td className="py-4 font-medium">{row.aligners[lang]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-5 text-[0.8rem] text-[rgba(25,25,25,0.62)]">{c.illustration[lang]}</p>
            </Reveal>
          </div>
        </div>
      </section>

      <DarkPhotoSection
        id="journee-oralign"
        image={{ src: PATIENT_IMAGES.alignerInCase.src, alt: c.verdictAlt[lang] }}
        title={c.verdict[lang]}
      >
        <Link
          href={l("/trouver-un-praticien")}
          className="sc-lift inline-flex min-h-13 items-center justify-center bg-[var(--sc-sun)] px-7 py-3.5 text-[0.8rem] font-semibold text-[var(--sc-black)] no-underline hover:bg-[var(--sc-sun-2)]"
        >
          {c.cta[lang]}
        </Link>
      </DarkPhotoSection>
    </>
  );
}

// ── 3. Questions (the FAQPage JSON-LD of the home describes these) ─────

export function PatientFaqSection() {
  const { lang } = useShowcaseLang();
  const c = patientFaqCopy;
  return <QuestionsSection id="questions" title={c.title[lang]} items={c.items} lang={lang} />;
}

/** One quiet column of questions; shared with the practitioners page. */
export function QuestionsSection({
  id,
  title,
  items,
  lang,
  children,
}: {
  id: string;
  title: string;
  items: readonly { q: Record<Lang, string>; a: Record<Lang, string> }[];
  lang: Lang;
  children?: React.ReactNode;
}) {
  return (
    <section
      id={id}
      data-section-tone="light"
      aria-labelledby={`${id}-title`}
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto max-w-[820px] px-5 py-20 sm:px-8 sm:py-28">
        <Reveal variant="group" className="text-center">
          <RevealWords id={`${id}-title`} className={H2} text={title} />
        </Reveal>
        <div className="mt-12 border-t border-[rgba(25,25,25,0.16)] sm:mt-14">
          {items.map((item) => (
            <details key={item.q.fr} className="group border-b border-[rgba(25,25,25,0.12)]">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-5 transition-colors hover:text-[rgba(25,25,25,0.72)] [&::-webkit-details-marker]:hidden">
                <h3 className="text-[1.08rem] leading-snug sm:text-[1.2rem]">{item.q[lang]}</h3>
                <Plus
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform duration-500 ease-[var(--sc-ease)] group-open:rotate-45"
                  strokeWidth={1.1}
                />
              </summary>
              <p className={`max-w-[62ch] pb-7 pe-8 ${BODY}`}>{item.a[lang]}</p>
            </details>
          ))}
        </div>
        {children}
      </div>
    </section>
  );
}

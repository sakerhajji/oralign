"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Plus, Stethoscope } from "lucide-react";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { SectionHeading } from "../../shared/section-heading";
import { Reveal } from "../../shared/reveal";
import { BeforeAfterSlider } from "../../shared/before-after-slider";
import {
  PATIENT_IMAGES,
  basicsCopy,
  compareCopy,
  digitalCopy,
  journeyCopy,
  patientFaqCopy,
  type CompareSide,
} from "./patient-home-copy";

const WRAP = "mx-auto max-w-[1400px] px-5 sm:px-10 lg:px-12";
const PRIMARY_BTN =
  "group inline-flex min-h-12 items-center justify-center gap-3 bg-[var(--sc-sun)] px-6 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-sun-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]";

function Arrow() {
  return (
    <ArrowRight
      aria-hidden="true"
      className="size-4 shrink-0 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
    />
  );
}

// ── 1. What an aligner is ──────────────────────────────────────────────

export function AlignerBasicsSection() {
  const { lang } = useShowcaseLang();
  const c = basicsCopy;
  const inCase = PATIENT_IMAGES.alignerInCase;
  return (
    <section
      id="aligneur"
      data-section-tone="light"
      aria-labelledby="aligneur-title"
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <Reveal>
            <SectionHeading eyebrow={c.eyebrow[lang]} id="aligneur-title">
              {c.title[lang]}
            </SectionHeading>
            <p className="mt-5 max-w-[34rem] text-pretty text-[1.02rem] leading-[1.75] text-[var(--sc-text-mid)]">
              {c.lead[lang]}
            </p>
            <ul className="mt-6 flex list-none flex-wrap gap-2">
              {c.chips.map((chip) => (
                <li
                  key={chip.fr}
                  className="border border-[var(--sc-black)] px-3 py-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.16em]"
                >
                  {chip[lang]}
                </li>
              ))}
            </ul>
            <div className="relative mt-8 w-full overflow-hidden bg-[#0f0f0f]" style={{ aspectRatio: String(inCase.ratio) }}>
              <Image
                src={inCase.src}
                alt={c.imageAlt[lang]}
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
            </div>
          </Reveal>

          <Reveal delay>
            <h3 className="sc-serif text-[clamp(1.5rem,2.4vw,2.2rem)] font-light leading-tight">
              {c.principleTitle[lang]}
            </h3>
            <p className="mt-3 max-w-[38rem] text-pretty text-[0.98rem] leading-[1.75] text-[var(--sc-text-mid)]">
              {c.principleRule[lang]}
            </p>
            <BeforeAfterSlider
              className="mt-6"
              ratio={PATIENT_IMAGES.simulationBefore.ratio}
              sizes="(min-width: 1024px) 50vw, 100vw"
              before={{ src: PATIENT_IMAGES.simulationBefore.src, alt: c.beforeAlt[lang] }}
              after={{ src: PATIENT_IMAGES.simulationAfter.src, alt: c.afterAlt[lang] }}
              labels={{
                before: c.sliderLabels.before[lang],
                after: c.sliderLabels.after[lang],
                slider: c.sliderLabels.slider[lang],
              }}
            />
            <p className="mt-3 text-[0.8rem] leading-[1.6] text-[var(--sc-text-mid)]">{c.sliderCaption[lang]}</p>
          </Reveal>
        </div>

        <dl className="mt-12 grid gap-px overflow-hidden border border-[var(--sc-grey)] bg-[var(--sc-grey)] sm:grid-cols-3 lg:mt-16">
          {c.facts.map((fact) => (
            <div key={fact.value.fr} className="flex flex-col gap-1 bg-[var(--sc-white)] px-5 py-5 sm:px-6 sm:py-7">
              <dt className="sc-serif text-[clamp(1.9rem,3vw,2.6rem)] font-light leading-none">
                {fact.value[lang]}
              </dt>
              <dd className="text-[0.9rem] leading-[1.6] text-[var(--sc-text-mid)]">{fact.label[lang]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// ── 2. The same day, with braces and with ORALIGN ──────────────────────

function SideSwitch({
  side,
  onChange,
}: {
  side: CompareSide;
  onChange: (side: CompareSide) => void;
}) {
  const { lang } = useShowcaseLang();
  const c = compareCopy;
  const sides: CompareSide[] = ["braces", "aligners"];
  return (
    <div
      role="group"
      aria-label={c.switchLabel[lang]}
      className="relative grid grid-cols-2 border border-[var(--sc-black)] bg-[var(--sc-white)] p-1"
    >
      {/* The sliding block under the active choice. */}
      <span
        aria-hidden="true"
        className={[
          "absolute inset-y-1 w-[calc(50%-0.25rem)] transition-[inset-inline-start,background-color] duration-300 ease-[var(--sc-ease)]",
          side === "braces" ? "start-1 bg-[var(--sc-black)]" : "start-1/2 bg-[var(--sc-sun)]",
        ].join(" ")}
      />
      {sides.map((s) => {
        const active = side === s;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(s)}
            className={[
              "relative z-10 min-h-11 px-2 text-[0.68rem] font-semibold uppercase tracking-[0.14em] transition-colors duration-300 sm:text-[0.74rem]",
              active
                ? s === "braces"
                  ? "text-[var(--sc-white)]"
                  : "text-[var(--sc-black)]"
                : "text-[var(--sc-text-mid)] hover:text-[var(--sc-black)]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun-deep)]",
            ].join(" ")}
          >
            {c.sides[s][lang]}
          </button>
        );
      })}
    </div>
  );
}

export function BracesVsAlignersSection() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = compareCopy;
  const [side, setSide] = useState<CompareSide>("braces");
  const timeline = useRef<HTMLOListElement | null>(null);
  const other: CompareSide = side === "braces" ? "aligners" : "braces";

  const flip = () => {
    setSide(other);
    const top = timeline.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 0) {
      timeline.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section
      id="aligneurs-ou-bagues"
      data-section-tone="light"
      aria-labelledby="aligneurs-ou-bagues-title"
      className="border-t border-[var(--sc-grey)] bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
        <Reveal className="max-w-[52rem]">
          <SectionHeading eyebrow={c.eyebrow[lang]} id="aligneurs-ou-bagues-title">
            {c.title[lang]}
          </SectionHeading>
          <p className="mt-5 max-w-[38rem] text-pretty text-[1.02rem] leading-[1.75] text-[var(--sc-text-mid)]">
            {c.lead[lang]}
          </p>
        </Reveal>

        {/* The switch stays under the header while the day scrolls by (and
            only then: the wrapper ends after the verdict), so the reader can
            flip at any moment and see the same scene change. */}
        <div>
          <div className="sticky top-16 z-20 -mx-5 mt-8 bg-[var(--sc-white)]/95 px-5 py-3 backdrop-blur-sm sm:top-[72px] sm:-mx-10 sm:px-10 lg:top-20 lg:-mx-12 lg:px-12">
            <div className="max-w-[30rem]">
              <SideSwitch side={side} onChange={setSide} />
            </div>
          </div>

          <ol
            ref={timeline}
            className="mt-6 grid scroll-mt-40 list-none gap-10 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-3"
          >
            {c.moments.map((m) => (
              <li key={m.id} className="flex flex-col">
                <div className="flex items-baseline gap-3 border-t border-[var(--sc-black)] pt-3">
                  <span className="sc-serif text-[1.5rem] font-light leading-none tabular-nums">{m.time[lang]}</span>
                  <h3 className="text-[0.72rem] font-semibold uppercase tracking-[0.16em]">{m.title[lang]}</h3>
                </div>
                {/* Both versions sit in the same grid cell: switching never
                    moves the page, and both texts are in the HTML. */}
                <div className="mt-4 grid">
                  {(["braces", "aligners"] as const).map((s) => {
                    const shot = m[s];
                    const img = PATIENT_IMAGES[shot.image];
                    const active = side === s;
                    return (
                      <div
                        key={s}
                        aria-hidden={!active}
                        className={[
                          "[grid-area:1/1] transition-opacity duration-500",
                          active ? "opacity-100" : "pointer-events-none invisible opacity-0",
                        ].join(" ")}
                      >
                        <div className="relative w-full overflow-hidden bg-[var(--sc-grey)]" style={{ aspectRatio: "4 / 3" }}>
                          <Image
                            src={img.src}
                            alt={shot.alt[lang]}
                            fill
                            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                            className="object-cover"
                          />
                          <span
                            className={[
                              "absolute start-3 top-3 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.16em]",
                              s === "braces"
                                ? "bg-[var(--sc-black)] text-[var(--sc-white)]"
                                : "bg-[var(--sc-sun)] text-[var(--sc-black)]",
                            ].join(" ")}
                          >
                            {c.sides[s][lang]}
                          </span>
                        </div>
                        <p className="mt-3 text-pretty text-[1rem] leading-[1.65]">{shot.text[lang]}</p>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>

          <div
            className={[
              "mt-12 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8",
              side === "braces" ? "bg-[var(--sc-black)] text-[var(--sc-white)]" : "bg-[var(--sc-sun)] text-[var(--sc-black)]",
            ].join(" ")}
          >
            <p className="sc-serif max-w-[36rem] text-balance text-[clamp(1.35rem,2.2vw,1.9rem)] font-light leading-snug">
              {c.verdict[side][lang]}
            </p>
            <button
              type="button"
              onClick={flip}
              className={[
                "group inline-flex min-h-12 shrink-0 items-center justify-center gap-3 px-5 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.14em] transition-colors",
                side === "braces"
                  ? "bg-[var(--sc-sun)] text-[var(--sc-black)] hover:bg-[var(--sc-sun-2)]"
                  : "bg-[var(--sc-black)] text-[var(--sc-white)] hover:bg-[#333]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
              ].join(" ")}
            >
              {c.tryOther[side][lang]}
              <Arrow />
            </button>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <aside className="h-fit border-s-2 border-[var(--sc-sun)] bg-[var(--sc-sun-3)] p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <Stethoscope aria-hidden="true" className="size-5" strokeWidth={1.6} />
              <h3 className="text-[0.74rem] font-semibold uppercase tracking-[0.16em]">{c.honestTitle[lang]}</h3>
            </div>
            <p className="mt-4 text-pretty text-[0.98rem] leading-[1.75]">{c.honestText[lang]}</p>
          </aside>

          <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[20rem] border-collapse text-start text-[0.86rem] sm:text-[0.94rem]">
              <caption className="pb-4 text-start text-[0.74rem] font-semibold uppercase tracking-[0.16em]">
                {c.tableCaption[lang]}
              </caption>
              <thead>
                <tr className="border-b border-[var(--sc-black)]">
                  <th scope="col" className="w-[34%] py-2.5 pe-3 text-start text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[var(--sc-text-mid)]">
                    {c.tableHead.criterion[lang]}
                  </th>
                  <th scope="col" className="w-[33%] py-2.5 pe-3 text-start text-[0.66rem] font-semibold uppercase tracking-[0.12em]">
                    {c.tableHead.braces[lang]}
                  </th>
                  <th scope="col" className="w-[33%] bg-[var(--sc-sun-3)] px-3 py-2.5 text-start text-[0.66rem] font-semibold uppercase tracking-[0.12em]">
                    {c.tableHead.aligners[lang]}
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.tableRows.map((row) => (
                  <tr key={row.criterion.fr} className="border-b border-[var(--sc-grey)] align-top">
                    <th scope="row" className="py-3 pe-3 text-start font-semibold">
                      {row.criterion[lang]}
                    </th>
                    <td className="py-3 pe-3 leading-[1.5] text-[var(--sc-text-mid)]">{row.braces[lang]}</td>
                    <td className="bg-[var(--sc-sun-3)] px-3 py-3 leading-[1.5]">{row.aligners[lang]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start gap-3">
          <Link href={l("/trouver-un-praticien")} className={PRIMARY_BTN}>
            {c.cta[lang]}
            <Arrow />
          </Link>
          <p className="text-[0.76rem] text-[var(--sc-text-mid)]">{c.illustration[lang]}</p>
        </div>
      </div>
    </section>
  );
}

// ── 3. The plan, seen before the first aligner ─────────────────────────

export function DigitalPlanSection() {
  const { lang } = useShowcaseLang();
  const c = digitalCopy;
  return (
    <section
      id="orthodontie-digitale"
      data-section-tone="dark"
      aria-labelledby="orthodontie-digitale-title"
      className="bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
        <Reveal className="max-w-[48rem]">
          <SectionHeading eyebrow={c.eyebrow[lang]} id="orthodontie-digitale-title" tone="dark">
            {c.title[lang]}
          </SectionHeading>
          <p className="mt-5 max-w-[38rem] text-pretty text-[1.02rem] leading-[1.75] text-[var(--sc-text-mid-on-dark)]">
            {c.lead[lang]}
          </p>
        </Reveal>
        <ol className="mt-10 grid list-none gap-8 sm:grid-cols-3 sm:gap-6">
          {c.cards.map((card, i) => {
            const img = PATIENT_IMAGES[card.image];
            return (
              <Reveal as="li" key={card.title.fr} delay={i * 120}>
                <div className="relative w-full overflow-hidden" style={{ aspectRatio: String(img.ratio) }}>
                  <Image src={img.src} alt={card.alt[lang]} fill sizes="(min-width: 640px) 32vw, 100vw" className="object-cover" />
                </div>
                <div className="mt-4 flex items-baseline gap-3">
                  <span aria-hidden="true" className="sc-serif text-[1.3rem] font-light text-[var(--sc-sun)]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-[1.02rem] font-semibold">{card.title[lang]}</h3>
                </div>
                <p className="mt-1.5 text-[0.94rem] leading-[1.7] text-[var(--sc-text-mid-on-dark)]">{card.text[lang]}</p>
              </Reveal>
            );
          })}
        </ol>
        <p className="mt-8 text-[0.76rem] text-[var(--sc-text-mid-on-dark)]">{c.illustration[lang]}</p>
      </div>
    </section>
  );
}

// ── 4. The journey, in five steps ──────────────────────────────────────

export function PatientJourneySection() {
  const { lang } = useShowcaseLang();
  const c = journeyCopy;
  return (
    // Keeps the "how-it-works" anchor the nav already links to.
    <section
      id="how-it-works"
      data-section-tone="light"
      aria-labelledby="parcours-title"
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
        <Reveal>
          <SectionHeading eyebrow={c.eyebrow[lang]} id="parcours-title">
            {c.title[lang]}
          </SectionHeading>
        </Reveal>
        <ol className="mt-10 grid list-none gap-5 lg:grid-cols-5 lg:gap-5">
          {c.steps.map((step, i) => (
            <Reveal
              as="li"
              key={step.title.fr}
              delay={i * 90}
              className="grid grid-cols-[5.5rem_1fr] gap-4 border-t border-[var(--sc-grey)] pt-5 sm:grid-cols-[8rem_1fr] lg:grid-cols-1 lg:gap-0 lg:border-t-0 lg:pt-0"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-[var(--sc-grey)] lg:aspect-[4/5]">
                <Image src={step.image} alt="" fill sizes="(min-width: 1024px) 18vw, 8rem" className="object-cover" />
              </div>
              <div className="lg:mt-4">
                <span aria-hidden="true" className="sc-serif text-[1.25rem] font-light text-[var(--sc-sun-deep)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-1 text-[1rem] font-semibold">{step.title[lang]}</h3>
                <p className="mt-1.5 text-[0.9rem] leading-[1.65] text-[var(--sc-text-mid)]">{step.text[lang]}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ── 5. Questions (the FAQPage JSON-LD of the home describes these) ─────

export function PatientFaqSection() {
  const { lang } = useShowcaseLang();
  const c = patientFaqCopy;
  return (
    <section
      id="questions"
      data-section-tone="light"
      aria-labelledby="questions-title"
      className="border-t border-[var(--sc-grey)] bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:py-24`}>
        <Reveal>
          <SectionHeading eyebrow={c.eyebrow[lang]} id="questions-title">
            {c.title[lang]}
          </SectionHeading>
        </Reveal>
        <div className="border-t border-[var(--sc-black)]">
          {c.items.map((item) => (
            <details key={item.q.fr} className="group border-b border-[var(--sc-grey)]">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1rem] font-semibold [&::-webkit-details-marker]:hidden">
                <h3 className="text-[1rem] font-semibold">{item.q[lang]}</h3>
                <Plus
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform duration-300 group-open:rotate-45"
                  strokeWidth={1.6}
                />
              </summary>
              <p className="pb-5 pe-8 text-pretty text-[0.96rem] leading-[1.75] text-[var(--sc-text-mid)]">{item.a[lang]}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

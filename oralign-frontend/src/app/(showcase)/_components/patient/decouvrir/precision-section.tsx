"use client";

import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { PrecisionFilm } from "./precision-film";

type PrecisionBenefitCopy = {
  title: string;
  description: string;
};

export type FilmBenefitsCopy = {
  title: string;
  intro: string;
  benefits: PrecisionBenefitCopy[];
  filmLabel: string;
};

/**
 * The laser film as the ground of four short promises. Used by
 * the practitioners page (practitioner-landing.tsx).
 */
export function FilmBenefitsSection({ id, copy }: { id: string; copy: FilmBenefitsCopy }) {
  return (
    <section
      id={id}
      data-section-tone="dark"
      aria-label={copy.title}
      className="sc-open relative isolate min-h-[calc(100svh-4rem)] overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)] sm:min-h-[calc(100svh-4.5rem)] lg:min-h-[calc(100svh-5rem)]"
    >
      <div className="relative hidden min-h-[calc(100svh-5rem)] lg:block">
        {/* The laser-trimming film is the section's ground. The overlays
            keep the two text columns readable and leave the centre almost
            clear, where the laser and the aligner are; top and bottom fade
            into the neighbouring black. */}
        <PrecisionFilm media="(min-width: 1024px)" label={copy.filmLabel} />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,10,0.94)_0%,rgba(10,10,10,0.8)_25%,rgba(10,10,10,0.08)_46%,rgba(10,10,10,0.08)_54%,rgba(10,10,10,0.8)_75%,rgba(10,10,10,0.94)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0.7)_0%,transparent_26%,transparent_72%,rgba(10,10,10,0.78)_100%)]"
        />

        {/* Over the film, the text comes in as the section scrolls up: the
            title word by word, then the introduction, then each column of
            benefits in turn. */}
        <Reveal
          variant="group"
          className="relative z-10 mx-auto min-h-[calc(100svh-5rem)] max-w-[1440px] px-12 py-12 xl:px-16"
        >
          <div className="grid grid-cols-[1fr_1.25fr_1fr] gap-10">
            <RevealWords
              className="sc-serif max-w-[430px] text-[clamp(2.2rem,3.5vw,4rem)] leading-[1.08]"
              text={copy.title}
            />
            <div />
            <p
              className="sc-fade max-w-[430px] pt-2 text-[1.0625rem] leading-[1.7] text-[rgba(242,245,239,0.82)]"
              style={revealDelay(300)}
            >
              {copy.intro}
            </p>
          </div>

          <div className="mt-20 grid grid-cols-[1fr_1.25fr_1fr] gap-10">
            <div className="sc-stagger space-y-16" style={revealDelay(400)}>
              {copy.benefits.slice(0, 2).map((benefit) => (
                <PrecisionBenefit key={benefit.title} {...benefit} />
              ))}
            </div>
            <div aria-hidden="true" />
            <div className="sc-stagger space-y-16" style={revealDelay(540)}>
              {copy.benefits.slice(2).map((benefit) => (
                <PrecisionBenefit key={benefit.title} {...benefit} />
              ))}
            </div>
          </div>
        </Reveal>
      </div>

      <div className="lg:hidden">
        <Reveal variant="group" className="px-5 py-14 sm:px-10 sm:py-16">
          <RevealWords
            className="sc-serif max-w-[620px] text-balance text-[clamp(2rem,8vw,3.6rem)] leading-[1.08]"
            text={copy.title}
          />
          <p
            className="sc-fade mt-5 max-w-[620px] text-[1.0625rem] leading-[1.7] text-[rgba(242,245,239,0.82)]"
            style={revealDelay(300)}
          >
            {copy.intro}
          </p>
        </Reveal>

        {/* The frame takes the footage's own shape — 9:16 cut on phones,
            16:9 on tablets — so nothing is stretched and the box is sized
            before anything loads (no layout shift). */}
        <div className="relative aspect-[9/16] overflow-hidden md:aspect-video">
          <PrecisionFilm media="(max-width: 1023.98px)" label={copy.filmLabel} />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0.55)_0%,transparent_18%,transparent_80%,rgba(10,10,10,0.6)_100%)]"
          />
        </div>

        {/* The cells stay opaque (their hairlines are the grid's pale
            background showing through the gaps); only their content rises,
            one cell after another. */}
        <Reveal variant="group">
          <div className="grid gap-px bg-[rgba(242,245,239,0.16)] sm:grid-cols-2">
            {copy.benefits.map((benefit, index) => (
              <div key={index} className="bg-[var(--sc-black)] px-5 py-7 sm:px-8">
                <div className="sc-rise" style={revealDelay(index * 90)}>
                  <PrecisionBenefit {...benefit} />
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function PrecisionBenefit({
  title,
  description,
}: PrecisionBenefitCopy) {
  return (
    <div className="max-w-[380px]">
      <h3 className="flex items-start gap-3 text-[1.125rem] leading-snug text-[var(--sc-white)]">
        <span
          aria-hidden="true"
          className="mt-[0.5em] h-2 w-2 shrink-0 bg-[var(--sc-sun)]"
        />
        <span>{title}</span>
      </h3>
      <p className="mt-2.5 ps-5 text-[1rem] leading-[1.65] text-[rgba(242,245,239,0.8)]">
        {description}
      </p>
    </div>
  );
}

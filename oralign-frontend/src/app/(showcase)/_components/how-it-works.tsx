"use client";

import Image from "next/image";
import { dict } from "../_lib/i18n/dict";
import { useShowcaseLang } from "../_lib/i18n/lang-context";
import { Reveal } from "./shared/reveal";
import { SectionHeading } from "./shared/section-heading";

const stepImagePaths = [
  "/showcase/oralign-consultation.webp",
  "/showcase/oralign-3d-scan.webp",
  "/showcase/oralign-future-smile.webp",
  "/showcase/oralign-wear-aligner.webp",
  "/showcase/oralign-discreet-smile.webp",
];

export function HowItWorks() {
  const { lang } = useShowcaseLang();

  return (
    <section
      id="how-it-works"
      data-section-tone="light"
      aria-labelledby="how-h2"
      className="
        relative isolate overflow-hidden bg-[var(--sc-white)]
        px-5 py-20 sm:px-10 sm:py-24 lg:px-12 lg:py-32
      "
    >
      {/* Soft background atmosphere */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(circle at 18% 12%, rgba(254,202,22,0.12), transparent 28%), radial-gradient(circle at 86% 74%, rgba(254,202,22,0.09), transparent 30%), linear-gradient(to bottom, rgba(17,17,17,0.025), transparent 34%, rgba(17,17,17,0.03))",
        }}
      />

      {/* Very subtle circle guideline pattern */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute left-1/2 top-[46%] z-0
          h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2
          opacity-[0.055]
          sm:h-[720px] sm:w-[720px]
          lg:h-[920px] lg:w-[920px]
        "
        style={{
          background:
            "repeating-radial-gradient(circle, transparent 0, transparent 72px, var(--sc-black) 73px, transparent 74px)",
        }}
      />

      <div className="relative z-[2] mx-auto max-w-[1400px]">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <SectionHeading
              eyebrow={dict.how.eyebrow[lang]}
              tone="light"
              align="center"
              id="how-h2"
            >
              {dict.how.h2Part1[lang]}{" "}
              <em
                style={{
                  fontStyle: "italic",
                  color: "var(--sc-sun)",
                }}
              >
                {dict.how.h2Em[lang]}
              </em>
            </SectionHeading>
          </div>
        </Reveal>

        {/* The timeline draws itself from its centre while the five steps
            rise one after another. */}
        <Reveal variant="group">
          <div className="relative mt-10 sm:mt-14 lg:mt-24">
            {/* Desktop timeline line */}
            <div
              aria-hidden="true"
              className="
                sc-line sc-line-center
                absolute left-0 right-0 top-[178px] hidden h-px
                bg-gradient-to-r from-transparent via-[rgba(17,17,17,0.18)] to-transparent
                lg:block
              "
            />

            <ol
              className="
                sc-stagger relative mx-auto grid max-w-[720px] list-none grid-cols-1
                border-y border-[rgba(25,25,25,0.16)]
                lg:max-w-none lg:grid-cols-5 lg:gap-5 lg:border-0
              "
            >
              {dict.how.steps.map((step, i) => (
                <StepCard
                  key={step.fr}
                  title={step[lang]}
                  description={dict.how.stepDescs[i][lang]}
                  imageSrc={stepImagePaths[i]}
                  stepLabel={dict.how.stepLabel[lang]}
                  index={i}
                />
              ))}
            </ol>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function StepCard({
  title,
  description,
  imageSrc,
  stepLabel,
  index,
}: {
  title: string;
  description: string;
  imageSrc: string;
  /** "Étape" / "Step" / "الخطوة", in the page's language. */
  stepLabel: string;
  index: number;
}) {
  const isEven = index % 2 === 0;
  const number = String(index + 1).padStart(2, "0");

  return (
    <li
      className={`
        group relative border-b border-[rgba(25,25,25,0.12)] last:border-b-0
        lg:flex lg:min-h-full lg:flex-col lg:border-0
        ${isEven ? "lg:pt-0" : "lg:pt-12"}
      `}
    >
      <article
        className="
          relative grid grid-cols-[6.75rem_1fr] items-center gap-5 py-5
          sm:grid-cols-[13rem_1fr] sm:gap-8 sm:py-6
          lg:flex lg:h-full lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-hidden
          lg:border lg:border-[rgba(17,17,17,0.08)]
          lg:bg-[rgba(255,255,255,0.72)] lg:p-3
          lg:shadow-[0_22px_80px_rgba(17,17,17,0.07)]
          lg:backdrop-blur-xl lg:transition-all lg:duration-500
          lg:hover:-translate-y-2 lg:hover:border-[rgba(254,202,22,0.45)]
          lg:hover:shadow-[0_32px_100px_rgba(17,17,17,0.12)]
        "
      >
        {/* Image block */}
        <div
          className="
            relative aspect-square overflow-hidden rounded-none sm:aspect-[4/3]
            bg-[rgba(254,202,22,0.08)]
          "
        >
          <Image
            src={imageSrc}
            alt={title}
            fill
            sizes="
              (max-width: 640px) 7rem,
              (max-width: 1024px) 13rem,
              20vw
            "
            quality={85}
            className="
              object-cover transition-transform duration-700
              group-hover:scale-105
            "
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 hidden lg:block"
            style={{
              background:
                "linear-gradient(to bottom, transparent 34%, rgba(5,5,5,0.3))",
            }}
          />

          {/* Step number */}
          <div
            className="
              absolute bottom-4 left-4 hidden h-12 w-12 items-center
              justify-center rounded-none lg:flex
              border border-[rgba(255,255,255,0.28)]
              text-[0.8rem] font-semibold tracking-[0.12em]
              shadow-[0_16px_40px_rgba(0,0,0,0.18)]
              backdrop-blur-md
            "
            style={{
              background: "var(--sc-sun)",
              color: "var(--sc-black)",
              fontFamily:
                "var(--font-sc-serif, 'Playfair Display', serif)",
            }}
          >
            {number}
          </div>

          {/* Small decorative dot */}
          <div
            aria-hidden="true"
            className="
              absolute right-4 top-4 hidden h-2.5 w-2.5 rounded-none lg:block
              bg-[var(--sc-sun)] opacity-80
              shadow-[0_0_26px_rgba(254,202,22,0.75)]
            "
          />
        </div>

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col lg:px-2 lg:pb-4 lg:pt-6">
          <span aria-hidden="true" className="sc-serif mb-1 text-[1.05rem] leading-none text-[var(--sc-sun-deep)] lg:hidden">
            {index + 1}
          </span>
          <div className="mb-4 hidden items-center gap-3 lg:flex">
            <span
              aria-hidden="true"
              className="h-px w-8 bg-[var(--sc-sun)]"
            />
            <span
              className="
                text-[0.58rem] uppercase tracking-[0.32em]
              "
              style={{ color: "var(--sc-text-mid)" }}
            >
              {stepLabel} {number}
            </span>
          </div>

          <h3
            className="
              sc-serif mb-1.5 text-[1.18rem] font-normal lg:mb-3
              leading-tight tracking-[-0.02em]
              text-[var(--sc-black)]
              sm:text-[1.28rem]
              lg:text-[1.08rem]
              xl:text-[1.2rem]
            "
          >
            {title}
          </h3>

          <p
            className="
              max-w-[32rem] text-[0.95rem] leading-[1.6] lg:leading-[1.75]
              lg:text-[0.8rem] xl:text-[0.86rem]
            "
            style={{ color: "var(--sc-text-mid)" }}
          >
            {description}
          </p>
        </div>
      </article>

      {/* Desktop connector dot */}
      <div
        aria-hidden="true"
        className="
          absolute left-1/2 top-[172px] z-10 hidden h-3 w-3
          -translate-x-1/2 rounded-none bg-[var(--sc-sun)]
          shadow-[0_0_30px_rgba(254,202,22,0.65)]
          lg:block
        "
      />
    </li>
  );
}

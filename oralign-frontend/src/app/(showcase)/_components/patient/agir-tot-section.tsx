"use client";

import Image from "next/image";
import type { Lang } from "../../_lib/i18n/dict";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { Reveal } from "../shared/reveal";

/**
 * "Act early" (ORALIGN Prime), under the hero of the teenagers page:
 * /aligneurs-adolescents#agir-tot.
 */

const actEarlyCopy: Record<
  Lang,
  { eyebrow: string; title: string; description: string; imageAlt: string }
> = {
  fr: {
    eyebrow: "ORALIGN PRIME",
    title: "Agir tôt, c’est accompagner le sourire dans la bonne direction.",
    description:
      "Un bilan précoce aide le praticien à repérer les besoins et à choisir le moment le plus adapté pour agir, avec un suivi pensé pour chaque étape de la croissance.",
    imageAlt:
      "Une adolescente présente son aligneur transparent aux côtés de sa mère",
  },
  en: {
    eyebrow: "ORALIGN PRIME",
    title: "Act early and guide a growing smile with confidence.",
    description:
      "An early assessment helps the practitioner understand what is needed and choose the right moment to act, with support designed for every stage of growth.",
    imageAlt:
      "A teenage girl presenting her clear aligner beside her mother",
  },
  ar: {
    eyebrow: "ORALIGN PRIME",
    title: "التدخّل المبكر يرافق نمو الابتسامة بثقة.",
    description:
      "يساعد الفحص المبكر الطبيب على فهم الاحتياجات واختيار الوقت الأنسب للتدخّل، مع متابعة تناسب كل مرحلة من مراحل النمو.",
    imageAlt: "فتاة مراهقة تعرض تقويمها الشفاف إلى جانب والدتها",
  },
};

export function AgirTotSection() {
  const { lang } = useShowcaseLang();
  const copy = actEarlyCopy[lang];

  return (
    <section
      id="agir-tot"
      data-section-tone="light"
      aria-labelledby="agir-tot-title"
      className="px-5 pb-20 text-[var(--sc-black)] sm:px-8 sm:pb-24 lg:px-12 lg:pb-28"
    >
      <div className="mx-auto grid w-full max-w-[1240px] items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[440px] overflow-hidden border border-[var(--sc-grey)] bg-[var(--sc-grey)] lg:mx-0">
            <Image
              src="/showcase/oralign-prime-early-treatment.webp"
              alt={copy.imageAlt}
              fill
              quality={85}
              sizes="(min-width: 1024px) 46vw, 92vw"
              className="object-cover object-center"
            />
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 z-10 h-2 w-28 bg-[var(--sc-sun)] sm:w-36"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 z-10 h-2 w-40 bg-[var(--sc-sun)] sm:w-52"
            />
          </div>
        </Reveal>

        <Reveal delay>
          <div className="max-w-[560px]">
            <div className="mb-5 flex items-center gap-3 text-[0.58rem] uppercase tracking-[0.42em] text-[var(--sc-sun-deep)]">
              <span className="h-px w-8 bg-[var(--sc-sun-deep)]" aria-hidden="true" />
              <span>{copy.eyebrow}</span>
            </div>
            <h2
              id="agir-tot-title"
              className="sc-serif text-[clamp(1.9rem,3.8vw,3.3rem)] font-normal leading-[1.07]"
            >
              {copy.title}
            </h2>
            <p className="mt-5 max-w-[480px] text-[0.98rem] leading-8 text-[var(--sc-text-mid)]">
              {copy.description}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

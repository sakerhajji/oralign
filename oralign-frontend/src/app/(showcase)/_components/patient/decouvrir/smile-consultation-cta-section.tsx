"use client";

import Image from "next/image";
import Link from "next/link";
import type { Lang } from "../../../_lib/i18n/dict";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { pathFor } from "../../../_lib/seo/routes";
import { Reveal } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";

const ctaCopy: Record<
  Lang,
  {
    title: string;
    cta: string;
    imageAlt: string;
  }
> = {
  fr: {
    title: "Le sourire que vous méritez commence par un rendez-vous",
    cta: "Trouver un praticien près de chez moi",
    imageAlt:
      "Couple souriant sur une terrasse méditerranéenne face à la mer",
  },
  en: {
    title: "The smile you deserve starts with an appointment",
    cta: "Find a practitioner near me",
    imageAlt: "Smiling couple on a Mediterranean terrace overlooking the sea",
  },
  ar: {
    title: "الابتسامة التي تستحقّها تبدأ بموعد",
    cta: "ابحث عن طبيب قريب مني",
    imageAlt: "زوجان مبتسمان على شرفة متوسطية مطلة على البحر",
  },
};

export function SmileConsultationCtaSection() {
  const { lang } = useShowcaseLang();
  const copy = ctaCopy[lang];

  return (
    <section
      id="consultation"
      data-cta-rest
      data-section-tone="dark"
      aria-labelledby="consultation-cta-title"
      className="sc-drift relative isolate min-h-[calc(100svh-4rem)] overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)] sm:min-h-[calc(100svh-4.5rem)] lg:min-h-[calc(100svh-5rem)]"
    >
      <Image
        src="/showcase/oralign-consultation-cta.webp"
        alt={copy.imageAlt}
        fill
        sizes="100vw"
        quality={85}
        className="object-cover object-center lg:object-[58%_center]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/26 to-black/8 sm:from-black/72 sm:via-black/18 lg:from-black/66 lg:via-black/12"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[62%] bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.48),transparent_62%)] sm:h-1/2 sm:bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.36),transparent_58%)]"
      />

      <div className="relative z-10 flex min-h-[calc(100svh-4rem)] items-end justify-center px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-24 text-center sm:min-h-[calc(100svh-4.5rem)] sm:px-8 sm:pb-[clamp(3.5rem,10vh,6.5rem)] lg:min-h-[calc(100svh-5rem)]">
        <Reveal variant="group" className="w-full max-w-[760px]">
          <div className="sc-stagger">
            <RevealWords
              id="consultation-cta-title"
              className="sc-serif text-balance text-[clamp(1.9rem,3.8vw,3.4rem)] leading-[1.16] text-white"
              style={{ textShadow: "0 2px 24px rgba(0,0,0,0.5)" }}
              text={copy.title}
            />

            <Link
              href={pathFor("finder", lang)}
              className="sc-lift mt-8 inline-flex min-h-13 w-full items-center justify-center bg-[var(--sc-sun)] px-7 py-3.5 text-[0.84rem] font-semibold text-[var(--sc-black)] no-underline hover:bg-[var(--sc-sun-2)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sc-white)] sm:w-auto"
            >
              {copy.cta}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

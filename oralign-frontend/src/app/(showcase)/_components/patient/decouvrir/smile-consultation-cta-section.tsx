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
      className="sc-open relative isolate overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      {/* Phones and tablets: the photo in its own shape, sharp, fading into
          the words under it. Desktop: the whole width, words on its dark foot. */}
      <div className="sc-pan relative aspect-[5/4] w-full overflow-clip [mask-image:linear-gradient(180deg,#000_70%,transparent)] sm:aspect-[16/9] lg:absolute lg:inset-0 lg:aspect-auto lg:[mask-image:none]">
        <Image
          src="/showcase/oralign-consultation-cta.webp"
          alt={copy.imageAlt}
          fill
          sizes="100vw"
          quality={85}
          className="object-cover object-center lg:object-[58%_center]"
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-gradient-to-t from-black/75 via-black/18 to-black/8 lg:block"
      />

      <div className="relative z-10 flex items-end justify-center px-5 pb-20 pt-6 text-center sm:px-8 sm:pb-24 lg:min-h-[calc(100svh-5rem)] lg:pb-[clamp(3.5rem,10vh,6.5rem)] lg:pt-24">
        <Reveal variant="group" className="w-full max-w-[760px]">
          <div className="sc-stagger">
            <RevealWords
              id="consultation-cta-title"
              className="sc-serif text-balance text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.16] text-white"
              style={{ textShadow: "0 2px 24px rgba(0,0,0,0.45)" }}
              text={copy.title}
            />

            <Link
              href={pathFor("finder", lang)}
              className="sc-lift mt-8 inline-flex min-h-14 w-full items-center justify-center bg-[var(--sc-sun)] px-7 py-3.5 text-[1rem] font-medium text-[var(--sc-black)] no-underline hover:bg-[var(--sc-sun-2)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sc-white)] sm:w-auto"
            >
              {copy.cta}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

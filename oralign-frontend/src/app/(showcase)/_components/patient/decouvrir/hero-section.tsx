"use client";

import Link from "next/link";
import { ArrowDown, MapPin, Stethoscope } from "lucide-react";
import type { Lang } from "../../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { Reveal, revealDelay } from "../../shared/reveal";
import { Words } from "../../shared/split-words";
import { FilmHero } from "./film-hero";

const heroCopy: Record<
  Lang,
  {
    eyebrow: string;
    intro: string;
    origin: string;
    practitioner: string;
    practitionerHint: string;
    practitionerSpace: string;
    practitionerSpaceHint: string;
    scroll: string;
  }
> = {
  fr: {
    eyebrow: "Aligneurs dentaires transparents en Tunisie — Made to Shine.",
    intro:
      "Bienvenue dans l’univers ORALIGN — la marque d’aligneurs transparents premium qui transforme chaque sourire en une expression de confiance et de lumière.",
    origin: "Conçus en Allemagne. Fabriqués en Tunisie.",
    practitioner: "Trouver un praticien",
    practitionerHint: "près de chez moi",
    practitionerSpace: "Vous êtes praticien ?",
    practitionerSpaceHint: "dentistes et orthodontistes",
    scroll: "Explorer ORALIGN",
  },
  en: {
    eyebrow: "Clear aligners in Tunisia — Made to Shine.",
    intro:
      "Welcome to the ORALIGN universe — the premium clear aligner brand that turns every smile into an expression of confidence and light.",
    origin: "Designed in Germany. Manufactured in Tunisia.",
    practitioner: "Find a practitioner",
    practitionerHint: "near me",
    practitionerSpace: "Are you a practitioner?",
    practitionerSpaceHint: "dentists and orthodontists",
    scroll: "Explore ORALIGN",
  },
  ar: {
    eyebrow: "تقويم الأسنان الشفاف في تونس — Made to Shine.",
    intro:
      "مرحباً بكم في عالم ORALIGN — العلامة المتميزة للتقويم الشفاف التي تحوّل كل ابتسامة إلى تعبير عن الثقة والإشراق.",
    origin: "تصميم ألماني. صناعة تونسية.",
    practitioner: "ابحث عن طبيب",
    practitionerHint: "بالقرب مني",
    practitionerSpace: "هل أنت طبيب أسنان؟",
    practitionerSpaceHint: "أطباء الأسنان وأخصائيو التقويم",
    scroll: "اكتشف ORALIGN",
  },
};

export function OralignHeroSection() {
  const { lang } = useShowcaseLang();
  const localizedHref = useLocalizedHref();
  const copy = heroCopy[lang];

  return (
    <FilmHero
      id="oralign"
      titleId="oralign-title"
      primary={{
        href: localizedHref("/trouver-un-praticien"),
        icon: MapPin,
        label: copy.practitioner,
        hint: copy.practitionerHint,
      }}
      secondary={{
        href: localizedHref("/praticiens"),
        icon: Stethoscope,
        label: copy.practitionerSpace,
        hint: copy.practitionerSpaceHint,
      }}
    >
      {/* The copy enters in order as it scrolls in under the film: the
          wordmark, then the tagline word by word, then the introduction. */}
      <Reveal
        variant="group"
        className="mx-auto grid w-full max-w-[1240px] gap-8 sm:gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-16"
      >
        {/* The tagline is PART of the H1 (same visual spot as the old
            eyebrow <p>): a brand-only H1 tells search engines nothing
            about what the page offers. Its words are spans for the
            motion only; the H1 keeps its full text, and its accessible
            name is the whole sentence (see split-words.tsx). */}
        <h1 id="oralign-title" aria-label={`ORALIGN ${copy.eyebrow}`}>
          <span
            aria-hidden="true"
            className="sc-rise block sc-serif text-[clamp(2.65rem,6vw,4.8rem)] leading-none text-[var(--sc-sun)]"
          >
            ORALIGN
          </span>{" "}
          {/* The space above is for text extraction: the two spans are
              blocks, so without it the heading reads "ORALIGNAligneurs". */}
          <span
            className="mt-3 block text-[0.72rem] font-medium tracking-[0.08em] text-[var(--sc-white)] sm:text-[0.78rem]"
            style={revealDelay(260)}
          >
            <Words text={copy.eyebrow} />
          </span>
        </h1>

        <div className="sc-stagger" style={revealDelay(420)}>
          <p className="max-w-[560px] text-pretty text-[clamp(1rem,1.45vw,1.2rem)] leading-[1.7] text-[rgba(242,245,239,0.92)]">
            {copy.intro}
          </p>
          <p className="mt-3 text-[0.9rem] tracking-[0.015em] text-[var(--sc-text-mid-on-dark)] sm:text-[0.96rem]">
            {copy.origin}
          </p>

          <Link
            href="#smile-freedom"
            className="mt-8 inline-flex w-fit items-center gap-3 text-[0.58rem] uppercase tracking-[0.28em] text-[rgba(242,245,239,0.56)] no-underline transition-colors hover:text-[var(--sc-sun)] sm:mt-10"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.scroll}
          </Link>
        </div>
      </Reveal>
    </FilmHero>
  );
}

"use client";

import { MapPin, Stethoscope } from "lucide-react";
import type { Lang } from "../../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { QUIET_DARK } from "../../shared/editorial";
import { Reveal, revealDelay } from "../../shared/reveal";
import { Words } from "../../shared/split-words";
import { FilmHero } from "./film-hero";

const heroCopy: Record<
  Lang,
  {
    slogan: string;
    keyword: string;
    intro: string;
    practitioner: string;
    practitionerHint: string;
    practitionerSpace: string;
    practitionerSpaceHint: string;
    scroll: string;
  }
> = {
  fr: {
    slogan: "Votre sourire est le meilleur sourire au monde.",
    keyword: "ORALIGN, aligneurs dentaires transparents en Tunisie",
    intro:
      "ORALIGN aligne vos dents avec des aligneurs transparents, fabriqués pour vous et suivis par un praticien certifié près de chez vous. Vous continuez à vivre, à manger et à sourire comme d'habitude.",
    practitioner: "Trouver un praticien",
    practitionerHint: "près de chez moi",
    practitionerSpace: "Vous êtes praticien ?",
    practitionerSpaceHint: "dentistes et orthodontistes",
    scroll: "Voir le parcours",
  },
  en: {
    slogan: "Your smile is the best smile in the world.",
    keyword: "ORALIGN, clear aligners in Tunisia",
    intro:
      "ORALIGN straightens your teeth with clear aligners, made for you and monitored by a certified practitioner near you. You go on living, eating and smiling as usual.",
    practitioner: "Find a practitioner",
    practitionerHint: "near me",
    practitionerSpace: "Are you a practitioner?",
    practitionerSpaceHint: "dentists and orthodontists",
    scroll: "See the journey",
  },
  ar: {
    slogan: "ابتسامتك هي أجمل ابتسامة في العالم.",
    keyword: "ORALIGN، تقويم الأسنان الشفاف في تونس",
    intro:
      "تصفّف ORALIGN أسنانك بقوالب شفافة مصنوعة خصيصاً لك، ويتابعك طبيب معتمد قريب منك. تواصل حياتك وأكلك وابتسامتك كالمعتاد.",
    practitioner: "ابحث عن طبيب",
    practitionerHint: "بالقرب مني",
    practitionerSpace: "هل أنت طبيب أسنان؟",
    practitionerSpaceHint: "أطباء الأسنان وأخصائيو التقويم",
    scroll: "اكتشف المراحل",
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
      {/* The slogan first; the words people search for are PART of the H1,
          on a quiet line under it (a slogan alone tells search engines
          nothing about what the page offers). */}
      <Reveal
        variant="group"
        className="mx-auto grid w-full max-w-[1240px] gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-16"
      >
        <h1 id="oralign-title" aria-label={`${copy.slogan} ${copy.keyword}`}>
          <span className="block sc-serif text-balance text-[clamp(2rem,4.4vw,4rem)] leading-[1.12]">
            <Words text={copy.slogan} />
          </span>{" "}
          {/* The space above is for text extraction: both spans are blocks. */}
          <span
            aria-hidden="true"
            className="sc-fade mt-4 block text-balance text-[1rem] leading-[1.5] text-[var(--sc-sun)] sm:text-[1.0625rem]"
            style={revealDelay(420)}
          >
            {copy.keyword}
          </span>
        </h1>

        <div className="sc-stagger" style={revealDelay(420)}>
          <p className="max-w-[34rem] text-pretty text-[1.0625rem] leading-[1.75] text-[rgba(242,245,239,0.8)] sm:text-[1.125rem]">
            {copy.intro}
          </p>
          <a href="#how-it-works" className={`mt-4 ${QUIET_DARK}`}>
            {copy.scroll}
          </a>
        </div>
      </Reveal>
    </FilmHero>
  );
}

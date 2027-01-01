"use client";

import Image from "next/image";
import Link from "next/link";
import { partnerPractitionerCount, type Lang } from "../../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { cityCount, type Network } from "../../../_lib/network";
import { cityLabel, cityPath } from "../../../_lib/practitioner-url";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { useNetwork } from "../../shared/use-network";

type T = Record<Lang, string>;

/** Beyond this the list is a directory; the finder does that better. */
const MAX_CITIES = 8;

const copy = {
  title: (practitioners: string, cities: string): T => ({
    fr: `${practitioners}, dans ${cities}`,
    en: `${practitioners}, in ${cities}`,
    ar: `${practitioners} في ${cities}`,
  }),
  lead: {
    fr: "Choisissez votre ville, appelez le cabinet ou demandez un rendez-vous en ligne.",
    en: "Pick your city, call the practice or request an appointment online.",
    ar: "اختر مدينتك، اتصل بالعيادة أو اطلب موعداً عبر الإنترنت.",
  } as T,
  cta: { fr: "Trouver un praticien", en: "Find a practitioner", ar: "ابحث عن طبيب" } as T,
  imageAlt: {
    fr: "Un praticien accueille un patient au cabinet",
    en: "A practitioner welcomes a patient at the practice",
    ar: "طبيب يستقبل مريضاً في العيادة",
  } as T,
} as const;

/** Where to go: the live count of the directory and its cities, as links. */
export function CitiesSection({ network: initial }: { network: Network | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const network = useNetwork(initial);
  if (!network || network.cities.length === 0) return null;
  return (
    <section
      id="villes"
      data-section-tone="light"
      aria-labelledby="villes-title"
      className="sc-seam overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="grid lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2">
        {/* Its own shape at every width: cropped to a tall half screen, the
            photo would be enlarged past its real size. */}
        <div className="self-center lg:order-2">
          <div className="sc-side sc-pan relative aspect-[4/3] w-full overflow-clip sm:aspect-[16/10] lg:aspect-[11/9]">
            <Image
              src="/showcase/pro/new-patient.c00a3784.webp"
              alt={copy.imageAlt[lang]}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              quality={85}
              className="object-cover"
            />
          </div>
        </div>
        <div className="flex items-center px-5 py-16 sm:px-10 sm:py-20 lg:px-[clamp(3rem,5.5vw,6.5rem)] lg:py-24">
          <Reveal variant="group" className="w-full lg:max-w-[620px]">
            <RevealWords
              id="villes-title"
              className="sc-serif text-balance text-[clamp(2rem,3.8vw,3.4rem)] leading-[1.14]"
              text={copy.title(partnerPractitionerCount(network.total, lang), cityCount(network.cities.length, lang))[lang]}
            />
            <p
              className="sc-fade mt-5 max-w-[32rem] text-pretty text-[1.0625rem] leading-[1.7] text-[rgba(25,25,25,0.78)] sm:text-[1.125rem]"
              style={revealDelay(240)}
            >
              {copy.lead[lang]}
            </p>
            <ul className="sc-stagger mt-8 grid list-none border-t border-[rgba(25,25,25,0.16)] sm:grid-cols-2 sm:gap-x-10" style={revealDelay(260)}>
              {network.cities.slice(0, MAX_CITIES).map((city) => (
                <li key={city.key} className="border-b border-[rgba(25,25,25,0.12)]">
                  <Link
                    href={cityPath(city.label, lang)}
                    className="flex min-h-14 items-center justify-between gap-4 text-[1.1875rem] text-[var(--sc-black)] no-underline transition-colors hover:text-[rgba(25,25,25,0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]"
                  >
                    {cityLabel(city.label, lang) ?? city.label}
                    <span aria-hidden="true" className="sc-serif tabular-nums text-[var(--sc-sun-ink)]">
                      {city.count}
                    </span>
                    <span className="sr-only">{partnerPractitionerCount(city.count, lang)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div data-cta-rest className="sc-fade mt-9" style={revealDelay(420)}>
              <Link
                href={l("/trouver-un-praticien")}
                className="sc-lift inline-flex min-h-14 w-full items-center justify-center bg-[var(--sc-sun)] px-7 py-3.5 text-[1rem] font-medium text-[var(--sc-black)] no-underline hover:bg-[var(--sc-sun-2)] sm:w-auto"
              >
                {copy.cta[lang]}
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { LogIn, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { useLocalizedHref, useShowcaseLang } from "../../_lib/i18n/lang-context";
import { openCities, type Network } from "../../_lib/network";
import { FilmHero } from "../patient/decouvrir/film-hero";
import { FilmBenefitsSection } from "../patient/decouvrir/precision-section";
import { QuestionsSection } from "../patient/decouvrir/patient-home-sections";
import { DarkPhotoSection } from "../shared/dark-photo-section";
import { Reveal, revealDelay } from "../shared/reveal";
import { RevealWords } from "../shared/split-words";
import { ProStickyCta } from "../shared/page-sticky-cta";
import { useNetwork } from "../shared/use-network";
import { finalCta } from "./copy";
import { PlatformTour } from "./platform-tour";
import { PracticeMap } from "./practice-map";
import {
  PRO_IMAGES,
  businessCopy,
  gainsCopy,
  joinAlt,
  mapCopy,
  monitoringCopy,
  proFaqCopy,
  proHero,
} from "./pro-copy";

/**
 * B2B landing for dentists / orthodontists (/praticiens, /en/for-dentists,
 * /ar/for-dentists), in the language of the patient home: edge-to-edge
 * pictures, serif sentences, hairline lists, air. The section ids are the
 * anchors of the pro header nav (_lib/nav.ts PRO_NAV_ITEMS).
 *
 * `whatsapp` is the company phone from CompanyBillingSettings as wa.me
 * digits, or null when the setting is empty (the links are then hidden).
 * `network` is the public directory in figures, null when it is empty.
 */
export function PractitionerLanding({
  whatsapp,
  network,
}: {
  whatsapp: string | null;
  network: Network | null;
}) {
  return (
    <>
      <ProHeroSection />
      <MapSection network={network} />
      <GainsSection />
      <PlatformTour />
      <MonitoringSection />
      <BusinessSection whatsapp={whatsapp} />
      <ProFaqSection whatsapp={whatsapp} />
      <JoinCtaSection whatsapp={whatsapp} />
      <ProStickyCta />
    </>
  );
}

const H2 = "sc-serif text-balance text-[clamp(1.9rem,3.6vw,3.3rem)] leading-[1.14]";
const BODY = "text-pretty text-[1rem] leading-[1.75] text-[rgba(25,25,25,0.72)] sm:text-[1.05rem]";
const BTN = "sc-lift inline-flex min-h-13 items-center justify-center px-7 py-3.5 text-center text-[0.8rem] font-semibold no-underline";
const BTN_SUN = `${BTN} bg-[var(--sc-sun)] text-[var(--sc-black)] hover:bg-[var(--sc-sun-2)]`;
const BTN_INK = `${BTN} bg-[var(--sc-black)] text-[var(--sc-white)] hover:bg-[#333]`;
/** The second action is a sentence with a line under it, never a box. */
const QUIET = "inline-flex min-h-11 items-center text-[0.92rem] underline decoration-1 underline-offset-[7px] transition-colors";
const QUIET_LIGHT = `${QUIET} text-[var(--sc-black)] decoration-[rgba(25,25,25,0.35)] hover:decoration-[var(--sc-black)]`;
const QUIET_DARK = `${QUIET} text-[var(--sc-white)] decoration-[rgba(242,245,239,0.4)] hover:decoration-[var(--sc-sun)]`;

/** The same film as the patient home: one brand, two audiences. */
function ProHeroSection() {
  const { lang } = useShowcaseLang();
  return (
    <FilmHero
      id="praticiens-hero"
      titleId="praticiens-title"
      primary={{ href: "/signup", icon: UserPlus, label: proHero.ctaJoin[lang], hint: proHero.gift[lang] }}
      secondary={{ href: "/login", icon: LogIn, label: proHero.ctaLogin[lang], hint: proHero.ctaLoginHint[lang] }}
    >
      <Reveal
        variant="group"
        className="mx-auto grid w-full max-w-[1240px] gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-16"
      >
        <h1
          id="praticiens-title"
          className="sc-rise sc-serif text-balance text-[clamp(1.9rem,3.8vw,3.4rem)] leading-[1.14]"
        >
          {proHero.title[lang]}
        </h1>
        <p
          className="sc-fade max-w-[34rem] text-pretty text-[1.02rem] leading-[1.75] text-[rgba(242,245,239,0.8)] sm:text-[1.1rem]"
          style={revealDelay(300)}
        >
          {proHero.intro[lang]}
        </p>
      </Reveal>
    </FilmHero>
  );
}

/** Rows with a hairline between them; the number only when order matters. */
function Lines({
  items,
  numbered = false,
}: {
  items: readonly { title?: string; text: string }[];
  numbered?: boolean;
}) {
  const Tag = numbered ? "ol" : "ul";
  return (
    <Tag className="sc-stagger list-none border-y border-[rgba(25,25,25,0.16)]" style={revealDelay(200)}>
      {items.map((item, i) => (
        <li
          key={item.text}
          className={[
            "border-b border-[rgba(25,25,25,0.12)] py-5 last:border-b-0",
            numbered ? "grid grid-cols-[2rem_1fr] gap-3 sm:grid-cols-[2.75rem_1fr]" : "",
          ].join(" ")}
        >
          {numbered ? (
            <span aria-hidden="true" className="sc-serif text-[1.15rem] leading-[1.5] text-[var(--sc-sun-deep)]">
              {i + 1}
            </span>
          ) : null}
          <div>
            {item.title ? <h3 className="text-[1.08rem] leading-[1.5]">{item.title}</h3> : null}
            <p
              className={
                item.title
                  ? "mt-1 text-[0.95rem] leading-[1.65] text-[rgba(25,25,25,0.72)]"
                  : "text-[1.05rem] leading-[1.6]"
              }
            >
              {item.text}
            </p>
          </div>
        </li>
      ))}
    </Tag>
  );
}

function MapSection({ network: initial }: { network: Network | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const network = useNetwork(initial);
  const open = network ? openCities(network, lang) : [];
  const c = mapCopy;
  return (
    <section
      id="nouveaux-patients"
      data-section-tone="light"
      aria-labelledby="nouveaux-patients-title"
      className="overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="grid lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2">
        <Reveal
          variant="group"
          className="px-5 pb-12 pt-20 sm:px-10 sm:pt-24 lg:self-end lg:px-[clamp(3rem,5.5vw,6.5rem)] lg:pb-0"
        >
          <div className="lg:max-w-[620px]">
            <RevealWords id="nouveaux-patients-title" className={H2} text={c.title[lang]} />
            <p className={`sc-fade mt-6 ${BODY}`} style={revealDelay(260)}>
              {c.lead[lang]}
            </p>
          </div>
        </Reveal>

        <Reveal
          variant="group"
          className="relative aspect-[4/5] w-full sm:aspect-[16/12] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-auto lg:h-full"
        >
          {/* Desktop: the map stays in view while the four steps go by. */}
          <div className="sc-media absolute inset-0 lg:sticky lg:top-20 lg:h-[calc(100svh-5rem)]">
            <PracticeMap className="h-full w-full" />
          </div>
        </Reveal>

        <Reveal
          variant="group"
          className="px-5 pb-20 pt-12 sm:px-10 sm:pb-24 lg:px-[clamp(3rem,5.5vw,6.5rem)] lg:pt-10"
        >
          <div className="lg:max-w-[620px]">
            <Lines numbered items={c.steps.map((s) => ({ title: s.title[lang], text: s.text[lang] }))} />
            {/* Outside the reveal's hidden states: it may arrive after them. */}
            {open.length > 1 ? (
              <p className="sc-serif mt-8 text-pretty text-[clamp(1.2rem,1.7vw,1.5rem)] leading-[1.5]">
                {c.first(new Intl.ListFormat(lang, { type: "conjunction" }).format(open))[lang]}
              </p>
            ) : null}
            <p className="sc-fade mt-6 text-[0.92rem] leading-[1.7] text-[rgba(25,25,25,0.62)]" style={revealDelay(420)}>
              {c.note[lang]}
            </p>
            <div data-cta-rest className="sc-fade mt-8 flex flex-col items-center gap-x-8 gap-y-3 sm:flex-row" style={revealDelay(520)}>
              <Link href="/signup" className={`${BTN_INK} w-full sm:w-auto`}>
                {proHero.ctaJoin[lang]}
              </Link>
              <Link href={l("/trouver-un-praticien")} className={QUIET_LIGHT}>
                {c.cta[lang]}
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function GainsSection() {
  const { lang } = useShowcaseLang();
  const c = gainsCopy;
  return (
    <FilmBenefitsSection
      id="avantages"
      copy={{
        title: c.title[lang],
        intro: c.intro[lang],
        filmLabel: c.filmLabel[lang],
        benefits: c.items.map((item) => ({ title: item.title[lang], description: item.text[lang] })),
      }}
    />
  );
}

/** Half photograph, half words: the split of the home, either way round. */
function SplitSection({
  id,
  title,
  image,
  photoSide,
  children,
}: {
  id: string;
  title: string;
  image: { src: string; alt: string };
  photoSide: "start" | "end";
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-section-tone="light"
      aria-labelledby={`${id}-title`}
      className="overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="grid lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2">
        <Reveal
          variant="group"
          className={[
            "relative aspect-[4/3] w-full overflow-clip sm:aspect-[16/10] lg:aspect-auto",
            photoSide === "end" ? "lg:order-2" : "",
          ].join(" ")}
        >
          <div className="sc-media sc-drift absolute inset-0 lg:sticky lg:top-20 lg:h-[calc(100svh-5rem)]">
            <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" quality={85} className="object-cover" />
          </div>
        </Reveal>
        <div className="flex items-center px-5 py-16 sm:px-10 sm:py-20 lg:px-[clamp(3rem,5.5vw,6.5rem)] lg:py-24">
          <Reveal variant="group" className="w-full lg:max-w-[620px]">
            <RevealWords id={`${id}-title`} className={H2} text={title} />
            {children}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function MonitoringSection() {
  const { lang } = useShowcaseLang();
  const c = monitoringCopy;
  return (
    <SplitSection
      id="monitoring"
      title={c.title[lang]}
      image={{ src: PRO_IMAGES.controlScan, alt: c.imageAlt[lang] }}
      photoSide="start"
    >
      <p className="sc-fade mt-4 text-[1rem] text-[rgba(25,25,25,0.62)]" style={revealDelay(200)}>
        {c.packs[lang]}
      </p>
      <div className="mt-9">
        <Lines numbered items={c.steps.map((s) => ({ text: s[lang] }))} />
      </div>
      <p
        className="sc-serif sc-fade mt-9 text-balance text-[clamp(1.2rem,1.7vw,1.5rem)] leading-[1.45]"
        style={revealDelay(420)}
      >
        {c.outro[lang]}
      </p>
    </SplitSection>
  );
}

function BusinessSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = businessCopy;
  return (
    <SplitSection
      id="rentabilite"
      title={c.title[lang]}
      image={{ src: PRO_IMAGES.newPatient, alt: c.imageAlt[lang] }}
      photoSide="end"
    >
      <p className={`sc-fade mt-6 ${BODY}`} style={revealDelay(200)}>
        {c.intro[lang]}
      </p>
      <div className="mt-9">
        <Lines items={c.items.map((item) => ({ title: item.title[lang], text: item.text[lang] }))} />
      </div>
      <div className="sc-fade mt-9" style={revealDelay(420)}>
        {whatsapp ? (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(c.pricesMessage[lang])}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BTN_INK} w-full sm:w-auto`}
          >
            {c.prices[lang]}
          </a>
        ) : (
          <Link href={l("/contact")} className={`${BTN_INK} w-full sm:w-auto`}>
            {c.prices[lang]}
          </Link>
        )}
      </div>
    </SplitSection>
  );
}

function ProFaqSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const c = proFaqCopy;
  return (
    <QuestionsSection id="questions-pro" title={c.title[lang]} items={c.items} lang={lang}>
      {whatsapp ? (
        <p className="mt-10 text-center">
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={QUIET_LIGHT}>
            {c.whatsapp[lang]}
          </a>
        </p>
      ) : null}
    </QuestionsSection>
  );
}

function JoinCtaSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  return (
    <DarkPhotoSection
      id="devenir-partenaire"
      image={{ src: PRO_IMAGES.boxOpen, alt: joinAlt[lang] }}
      title={finalCta.title[lang]}
      text={finalCta.desc[lang]}
    >
      <Link href="/signup" className={`${BTN_SUN} w-full sm:w-auto`}>
        {finalCta.cta[lang]}
      </Link>
      {whatsapp ? (
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={QUIET_DARK}>
          {proFaqCopy.whatsapp[lang]}
        </a>
      ) : (
        <Link href={l("/contact")} className={QUIET_DARK}>
          {finalCta.contact[lang]}
        </Link>
      )}
    </DarkPhotoSection>
  );
}

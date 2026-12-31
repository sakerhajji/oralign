"use client";

import Image from "next/image";
import Link from "next/link";
import { LogIn, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import type { Lang } from "../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../_lib/i18n/lang-context";
import { openCities, type Network } from "../../_lib/network";
import { FilmHero } from "../patient/decouvrir/film-hero";
import { FilmBenefitsSection } from "../patient/decouvrir/precision-section";
import { BeforeAfterSlider } from "../shared/before-after-slider";
import { DarkPhotoSection } from "../shared/dark-photo-section";
import {
  BODY,
  Bars,
  COLUMN,
  Figures,
  H2,
  H3,
  NOTE,
  NOTE_DARK,
  PhotoRail,
  QUIET_DARK,
  QUIET_LIGHT,
  type RailPhoto,
  type Tone,
} from "../shared/editorial";
import { ProStickyCta } from "../shared/page-sticky-cta";
import { Reveal, revealDelay } from "../shared/reveal";
import { RevealWords } from "../shared/split-words";
import { useNetwork } from "../shared/use-network";
import { PracticeMap } from "./practice-map";
import {
  PRO_IMAGES,
  deliveryCopy,
  extrasCopy,
  filmCopy,
  joinCopy,
  laserCopy,
  mapCopy,
  monitoringCopy,
  planningCopy,
  practiceCopy,
  printingCopy,
  proHero,
  reasonsCopy,
  referencesCopy,
  rhythmCopy,
  studyCopy,
  workflowCopy,
} from "./pro-copy";

/**
 * B2B landing for dentists / orthodontists (/praticiens, /en/for-dentists,
 * /ar/for-dentists), in the language of the patient home: edge-to-edge
 * pictures, serif sentences, hairline lists, air.
 *
 * The order is the owner's: the support first (a dentist new to aligners
 * is reassured before anything is sold), then fifteen reasons, each one a
 * link to the part that shows it. The section ids are also the anchors of
 * the pro header nav (_lib/nav.ts PRO_NAV_ITEMS).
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
      <MonitoringSection />
      <ReasonsSection />
      <PlanningSection />
      <PrintingSection />
      <LaserSection />
      <FilmSection />
      <StudySection />
      <DeliverySection />
      <PracticeSection whatsapp={whatsapp} />
      <NewPatientsSection network={network} />
      <WorkflowSection />
      <ReferencesSection />
      <JoinSection whatsapp={whatsapp} />
      <ProStickyCta />
    </>
  );
}

const LIGHT = "overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]";
const BTN = "sc-lift inline-flex min-h-13 items-center justify-center px-7 py-3.5 text-center text-[0.84rem] font-semibold no-underline";
const BTN_SUN = `${BTN} bg-[var(--sc-sun)] text-[var(--sc-black)] hover:bg-[var(--sc-sun-2)]`;
const BTN_INK = `${BTN} bg-[var(--sc-black)] text-[var(--sc-white)] hover:bg-[#333]`;

type T = Record<Lang, string>;

const rail = (
  photos: readonly { id?: string; image: keyof typeof PRO_IMAGES; alt: T; title: T; text: T; position?: string }[],
  lang: Lang,
): RailPhoto[] =>
  photos.map((p) => ({
    id: p.id,
    src: PRO_IMAGES[p.image],
    alt: p.alt[lang],
    title: p.title[lang],
    text: p.text[lang],
    position: p.position,
  }));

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

/** Rows with a hairline between them. `mark` is a number or a day. */
function Lines({
  items,
  ordered = false,
  wideMark = false,
  tone = "light",
}: {
  items: readonly { mark?: string; title?: string; text: string }[];
  ordered?: boolean;
  wideMark?: boolean;
  tone?: Tone;
}) {
  const Tag = ordered ? "ol" : "ul";
  const dark = tone === "dark";
  const muted = dark ? "text-[rgba(242,245,239,0.72)]" : "text-[rgba(25,25,25,0.72)]";
  return (
    <Tag
      className={`sc-stagger list-none border-y ${dark ? "border-[rgba(242,245,239,0.24)]" : "border-[rgba(25,25,25,0.16)]"}`}
      style={revealDelay(200)}
    >
      {items.map((item, i) => (
        <li
          key={i}
          className={[
            "border-b py-5 last:border-b-0",
            dark ? "border-[rgba(242,245,239,0.16)]" : "border-[rgba(25,25,25,0.12)]",
            item.mark ? "grid gap-3" : "",
            item.mark ? (wideMark ? "grid-cols-[6.5rem_1fr] sm:grid-cols-[8.5rem_1fr]" : "grid-cols-[2rem_1fr] sm:grid-cols-[2.75rem_1fr]") : "",
          ].join(" ")}
        >
          {item.mark ? (
            <span
              aria-hidden={wideMark ? undefined : true}
              className={`sc-serif text-[1.15rem] leading-[1.5] ${dark ? "text-[var(--sc-sun)]" : "text-[var(--sc-sun-deep)]"}`}
            >
              {item.mark}
            </span>
          ) : null}
          <div>
            {item.title ? <h3 className="text-[1.1rem] leading-[1.5]">{item.title}</h3> : null}
            <p className={item.title ? `mt-1 text-pretty text-[0.97rem] leading-[1.65] ${muted}` : "text-pretty text-[1.05rem] leading-[1.6]"}>
              {item.text}
            </p>
          </div>
        </li>
      ))}
    </Tag>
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
    <section id={id} data-section-tone="light" aria-labelledby={`${id}-title`} className={LIGHT}>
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
            <RevealWords
              id={`${id}-title`}
              className="sc-serif text-balance text-[clamp(1.9rem,3.6vw,3.3rem)] leading-[1.14]"
              text={title}
            />
            {children}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const Outro = ({ children }: { children: ReactNode }) => (
  <p
    className="sc-serif sc-fade mt-9 text-balance text-[clamp(1.2rem,1.7vw,1.5rem)] leading-[1.45]"
    style={revealDelay(420)}
  >
    {children}
  </p>
);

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
      <p className={`sc-fade mt-5 ${BODY}`} style={revealDelay(200)}>
        {c.lead[lang]}
      </p>
      <div className="mt-9">
        <Lines ordered items={c.steps.map((s, i) => ({ mark: String(i + 1), text: s[lang] }))} />
      </div>
      <Outro>{c.outro[lang]}</Outro>
    </SplitSection>
  );
}

/** Fifteen quiet lines; each one goes to the part that shows it. */
function ReasonsSection() {
  const { lang } = useShowcaseLang();
  const c = reasonsCopy;
  return (
    <section id="raisons" data-section-tone="light" aria-labelledby="raisons-title" className={LIGHT}>
      <div className={`${COLUMN} py-20 sm:py-28`}>
        <Reveal variant="group">
          <RevealWords id="raisons-title" className={`${H2} max-w-[24ch]`} text={c.title[lang]} />
        </Reveal>
        <Reveal variant="group">
          <ol className="sc-stagger mt-10 grid list-none border-t border-[rgba(25,25,25,0.16)] sm:mt-14 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-8 sm:gap-x-12 lg:grid-cols-3 lg:grid-rows-5 lg:gap-x-16">
            {c.items.map((item, i) => (
              <li key={item.label.fr} className="border-b border-[rgba(25,25,25,0.12)]">
                {/* A plain anchor: next/link does not scroll again to the hash
                    already in the address, and readers come back to this list. */}
                <a
                  href={item.href}
                  className="grid min-h-13 grid-cols-[2.5rem_1fr] items-center py-2.5 text-[1.05rem] leading-[1.35] text-[var(--sc-black)] no-underline transition-colors hover:text-[rgba(25,25,25,0.6)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)] lg:min-h-16"
                >
                  <span aria-hidden="true" className="sc-serif tabular-nums text-[var(--sc-sun-deep)]">
                    {i + 1}
                  </span>
                  {item.label[lang]}
                </a>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}

function PlanningSection() {
  const { lang } = useShowcaseLang();
  const c = planningCopy;
  return (
    <section id="planification" data-section-tone="light" aria-labelledby="planification-title" className={LIGHT}>
      <Reveal variant="group" className="mx-auto max-w-[980px] px-5 pb-10 pt-16 text-center sm:px-8 sm:pb-14 sm:pt-24">
        <RevealWords id="planification-title" className={H2} text={c.title[lang]} />
      </Reveal>
      {/* The renderings share the page's ground: they float, no frame. */}
      <PhotoRail contain aspect="aspect-square" photos={rail(c.photos, lang)} label={c.title[lang]} />

      <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-5 py-20 sm:px-10 sm:py-28 lg:grid-cols-[1fr_1.15fr] lg:gap-[clamp(3rem,6vw,7rem)] lg:px-12">
        <Reveal variant="group">
          <RevealWords as="h3" className={H3} text={c.caseTitle[lang]} />
          <p className={`sc-fade mt-4 max-w-[30rem] ${BODY}`} style={revealDelay(220)}>
            {c.caseText[lang]}
          </p>
        </Reveal>
        <Reveal variant="group">
          <div className="sc-fade">
            <BeforeAfterSlider
              className="aspect-[1005/800]"
              line="dark"
              sizes="(min-width: 1024px) 52vw, 100vw"
              before={{ src: PRO_IMAGES.simulationBefore, alt: c.beforeAlt[lang] }}
              after={{ src: PRO_IMAGES.simulationAfter, alt: c.afterAlt[lang] }}
              label={c.slider[lang]}
            />
            <div dir="ltr" className="mt-4 flex justify-between gap-4 text-[0.92rem]">
              <span dir="auto">{c.before[lang]}</span>
              <span dir="auto">{c.after[lang]}</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function PrintingSection() {
  const { lang } = useShowcaseLang();
  const c = printingCopy;
  return (
    <section id="fabrication" data-section-tone="light" aria-labelledby="fabrication-title" className={LIGHT}>
      <div className={`${COLUMN} pb-20 pt-10 sm:pb-28 sm:pt-16`}>
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <Reveal variant="group">
            <RevealWords id="fabrication-title" className={H2} text={c.title[lang]} />
            <p className={`sc-fade mt-6 max-w-[34rem] ${BODY}`} style={revealDelay(260)}>
              {c.text[lang]}
            </p>
          </Reveal>
          <Reveal variant="group">
            <Image
              src={PRO_IMAGES.printers}
              alt={c.alt[lang]}
              width={1100}
              height={600}
              sizes="(min-width: 1024px) 52vw, 100vw"
              quality={85}
              className="sc-fade h-auto w-full"
            />
          </Reveal>
        </div>
        <Reveal variant="group" className="mt-12 border-t border-[rgba(25,25,25,0.16)] pt-10 sm:mt-16 sm:pt-14">
          <Figures items={c.figures.map((f) => ({ value: f.value[lang], label: f.label[lang] }))} />
          <p className={`mt-10 max-w-[52rem] ${NOTE}`}>
            {c.note[lang]}{" "}
            <a
              href={c.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--sc-black)] underline decoration-1 underline-offset-4"
            >
              {c.source[lang]}
            </a>
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function LaserSection() {
  const { lang } = useShowcaseLang();
  const c = laserCopy;
  return (
    <FilmBenefitsSection
      id="laser"
      copy={{
        title: c.title[lang],
        intro: c.intro[lang],
        filmLabel: c.filmLabel[lang],
        benefits: c.items.map((item) => ({ title: item.title[lang], description: item.text[lang] })),
      }}
    />
  );
}

function FilmSection() {
  const { lang } = useShowcaseLang();
  const c = filmCopy;
  return (
    <section
      id="oraflex"
      data-section-tone="dark"
      aria-labelledby="oraflex-title"
      className="overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div className={`${COLUMN} grid items-center gap-10 py-20 sm:py-28 lg:grid-cols-[1.2fr_1fr] lg:gap-[clamp(3rem,6vw,6.5rem)]`}>
        <Reveal variant="group" className="-mx-5 sm:mx-0">
          <figure className="sc-fade">
            <Image
              src={PRO_IMAGES.filmLayers}
              alt={c.alt[lang]}
              width={1100}
              height={618}
              sizes="(min-width: 1024px) 54vw, 100vw"
              quality={85}
              // The picture's own ground is a shade off the page's: its
              // edges fade out, so the film floats with no frame.
              className="h-auto w-full [mask-image:radial-gradient(closest-side,black_72%,transparent)]"
            />
            <figcaption className={`mt-3 px-5 sm:px-0 ${NOTE_DARK}`}>{c.note[lang]}</figcaption>
          </figure>
        </Reveal>
        <Reveal variant="group">
          <RevealWords id="oraflex-title" className={H2} text={c.title[lang]} />
          <div className="mt-9">
            <Lines tone="dark" items={c.layers.map((l) => ({ title: l.title[lang], text: l.text[lang] }))} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** What the published studies say, with their limits one tap away. */
function StudySection() {
  const { lang } = useShowcaseLang();
  const c = studyCopy;
  const r = rhythmCopy;
  return (
    <section id="etudes" data-section-tone="light" aria-labelledby="etudes-title" className={LIGHT}>
      <div className={`${COLUMN} py-20 sm:py-28`}>
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-[clamp(3rem,6vw,6.5rem)]">
          <Reveal variant="group">
            <RevealWords id="etudes-title" className={H2} text={c.title[lang]} />
            <p className={`sc-fade mt-6 max-w-[32rem] ${BODY}`} style={revealDelay(260)}>
              {c.lead[lang]}
            </p>
          </Reveal>
          <Reveal variant="group" className="lg:pt-3">
            <Bars
              max={100}
              items={c.films.map((f) => ({ label: f.label[lang], value: f.kept, display: f.value[lang], ours: f.ours }))}
            />
            <p className={`mt-6 ${NOTE}`}>{c.chart[lang]}</p>
          </Reveal>
        </div>

        <Reveal variant="group">
          <ul className="sc-stagger mt-14 grid list-none gap-x-12 border-t border-[rgba(25,25,25,0.16)] sm:mt-20 lg:grid-cols-3">
            {c.findings.map((f) => (
              <li key={f.title.fr} className="border-b border-[rgba(25,25,25,0.12)] py-6 lg:border-b-0">
                <h3 className="text-[1.1rem] leading-[1.45]">{f.title[lang]}</h3>
                <p className="mt-1.5 text-pretty text-[0.97rem] leading-[1.65] text-[rgba(25,25,25,0.72)]">{f.text[lang]}</p>
              </li>
            ))}
          </ul>
        </Reveal>

        <details className="group mt-4 max-w-[52rem]">
          <summary className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${QUIET_LIGHT}`}>
            {c.dataToggle[lang]}
          </summary>
          <table className="mt-5 w-full table-fixed border-collapse text-[0.92rem] leading-[1.5]">
            <thead>
              <tr className="border-b border-[rgba(25,25,25,0.4)] align-bottom">
                {[c.head.film, c.head.drop, c.head.kept].map((h, i) => (
                  <th key={h.fr} scope="col" className={`pb-3 pe-3 text-start font-normal text-[rgba(25,25,25,0.62)] ${i === 0 ? "w-[46%]" : ""}`}>
                    {h[lang]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.films.map((f) => (
                <tr key={f.label.fr} className="border-b border-[rgba(25,25,25,0.12)] align-top">
                  <th scope="row" className="py-3 pe-3 text-start font-normal">{f.label[lang]}</th>
                  <td className="py-3 pe-3"><bdi>{f.drop[lang]}</bdi></td>
                  <td className="py-3"><bdi>{f.value[lang]}</bdi></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={`mt-5 space-y-3 ${NOTE}`}>
            {c.limits.map((limit) => (
              <p key={limit.fr}>{limit[lang]}</p>
            ))}
          </div>
        </details>

        <div className="mt-20 grid gap-12 sm:mt-28 lg:grid-cols-[1fr_1.1fr] lg:gap-[clamp(3rem,6vw,6.5rem)]">
          <Reveal variant="group">
            <RevealWords as="h3" className={H3} text={r.title[lang]} />
            <p className={`sc-fade mt-4 max-w-[32rem] ${BODY}`} style={revealDelay(220)}>
              {r.lead[lang]}
            </p>
          </Reveal>
          <Reveal variant="group">
            <Bars
              max={336}
              items={r.bars.map((b) => ({ label: b.label[lang], value: b.days, display: b.value[lang], ours: b.ours }))}
            />
            <p className={`mt-6 ${NOTE}`}>{r.note[lang]}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function DeliverySection() {
  const { lang } = useShowcaseLang();
  const c = deliveryCopy;
  return (
    <SplitSection
      id="livraison"
      title={c.title[lang]}
      image={{ src: PRO_IMAGES.boxOpen, alt: c.imageAlt[lang] }}
      photoSide="end"
    >
      <div className="mt-9">
        <Lines ordered wideMark items={c.steps.map((s) => ({ mark: s.mark[lang], text: s.text[lang] }))} />
      </div>
      <Outro>{c.outro[lang]}</Outro>
    </SplitSection>
  );
}

function PracticeSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = practiceCopy;
  return (
    <section id="cabinet" data-section-tone="light" aria-labelledby="cabinet-title" className={LIGHT}>
      <Reveal variant="group" className="mx-auto max-w-[980px] px-5 pb-10 pt-20 text-center sm:px-8 sm:pb-14 sm:pt-28">
        <RevealWords id="cabinet-title" className={H2} text={c.title[lang]} />
      </Reveal>
      <PhotoRail photos={rail(c.photos, lang)} label={c.title[lang]} />

      <div className={`${COLUMN} pb-20 pt-20 sm:pb-28 sm:pt-28`}>
        <Reveal variant="group">
          <RevealWords as="h3" className={H3} text={c.figuresTitle[lang]} />
          <div className="mt-10 sm:mt-12">
            <Figures items={c.figures.map((f) => ({ value: f.value[lang], label: f.label[lang] }))} />
          </div>
          <p className={`mt-10 max-w-[60rem] ${NOTE}`}>{c.note[lang]}</p>
        </Reveal>

        <div className="mt-16 border-t border-[rgba(25,25,25,0.16)] pt-12 sm:mt-24 sm:pt-16">
          <Reveal variant="group">
            <div className="sc-stagger grid gap-10 lg:grid-cols-2 lg:gap-16">
              {c.terms.map((term) => (
                <div key={term.title.fr} id={term.id} className="scroll-mt-28">
                  <h3 className={H3}>{term.title[lang]}</h3>
                  <p className={`mt-4 max-w-[34rem] ${BODY}`}>{term.text[lang]}</p>
                </div>
              ))}
            </div>
            <div data-cta-rest className="sc-fade mt-10" style={revealDelay(320)}>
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
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function NewPatientsSection({ network: initial }: { network: Network | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const network = useNetwork(initial);
  const open = network ? openCities(network, lang) : [];
  const c = mapCopy;
  const x = extrasCopy;
  return (
    <section id="nouveaux-patients" data-section-tone="light" aria-labelledby="nouveaux-patients-title" className={LIGHT}>
      <div className="grid lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2">
        <Reveal
          variant="group"
          className="relative aspect-[4/5] w-full sm:aspect-[16/12] lg:order-2 lg:aspect-auto lg:h-full"
        >
          <div className="sc-media absolute inset-0">
            <PracticeMap className="h-full w-full" />
          </div>
        </Reveal>
        <div className="flex items-center px-5 py-16 sm:px-10 sm:py-20 lg:px-[clamp(3rem,5.5vw,6.5rem)] lg:py-24">
          <Reveal variant="group" className="w-full lg:max-w-[620px]">
            <RevealWords id="nouveaux-patients-title" className={H2} text={c.title[lang]} />
            <p className={`sc-fade mt-6 ${BODY}`} style={revealDelay(260)}>
              {c.lead[lang]}
            </p>
            {/* Outside the reveal's hidden states: it may arrive after them. */}
            {open.length > 1 ? (
              <p className="sc-serif mt-8 text-pretty text-[clamp(1.2rem,1.7vw,1.5rem)] leading-[1.5]">
                {c.first(new Intl.ListFormat(lang, { type: "conjunction" }).format(open))[lang]}
              </p>
            ) : null}
            <div data-cta-rest className="sc-fade mt-9 flex flex-col items-center gap-x-8 gap-y-3 sm:flex-row" style={revealDelay(420)}>
              <Link href="/signup" className={`${BTN_INK} w-full sm:w-auto`}>
                {proHero.ctaJoin[lang]}
              </Link>
              <Link href={l("/trouver-un-praticien")} className={QUIET_LIGHT}>
                {c.cta[lang]}
              </Link>
            </div>
          </Reveal>
        </div>
      </div>

      <Reveal variant="group" className={`${COLUMN} pb-9 pt-20 sm:pb-12 sm:pt-28`}>
        <RevealWords as="h3" className={H3} text={x.title[lang]} />
      </Reveal>
      <PhotoRail photos={rail(x.photos, lang)} label={x.title[lang]} aspect="aspect-square" />
      <div className="h-20 sm:h-28" />
    </section>
  );
}

function WorkflowSection() {
  const { lang } = useShowcaseLang();
  const c = workflowCopy;
  return (
    <section id="flux" data-section-tone="light" aria-labelledby="flux-title" className={LIGHT}>
      <div className={`${COLUMN} pb-20 pt-6 sm:pb-28 sm:pt-10`}>
        <Reveal variant="group">
          <RevealWords id="flux-title" className={H2} text={c.title[lang]} />
          <p className={`sc-fade mt-5 max-w-[36rem] ${BODY}`} style={revealDelay(240)}>
            {c.lead[lang]}
          </p>
        </Reveal>
        <Reveal variant="group">
          <ol className="sc-stagger mt-10 grid list-none border-t border-[rgba(25,25,25,0.16)] sm:mt-14 sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-4 lg:gap-x-10">
            {c.steps.map((step, i) => (
              <li key={step.title.fr} className="grid grid-cols-[2.5rem_1fr] border-b border-[rgba(25,25,25,0.12)] py-6 lg:block lg:border-b-0 lg:py-8">
                <span aria-hidden="true" className="sc-serif text-[1.15rem] leading-[1.5] text-[var(--sc-sun-deep)]">
                  {i + 1}
                </span>
                <div className="lg:mt-3">
                  <h3 className="text-[1.12rem] leading-[1.45]">{step.title[lang]}</h3>
                  <p className="mt-1.5 text-pretty text-[0.97rem] leading-[1.65] text-[rgba(25,25,25,0.72)]">{step.text[lang]}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className={`sc-fade mt-8 max-w-[44rem] ${BODY}`} style={revealDelay(420)}>
            {c.outro[lang]}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function ReferencesSection() {
  const { lang } = useShowcaseLang();
  const c = referencesCopy;
  return (
    <section id="references" data-section-tone="light" aria-labelledby="references-title" className={LIGHT}>
      <div className={`${COLUMN} pb-20 sm:pb-28`}>
        <h2 id="references-title" className="border-t border-[rgba(25,25,25,0.16)] pt-10 text-[1.05rem]">
          {c.title[lang]}
        </h2>
        <ol className={`mt-5 max-w-[60rem] list-none space-y-3.5 ${NOTE}`}>
          {c.items.map((item, i) => (
            <li key={item.url} className="grid grid-cols-[1.75rem_1fr]">
              <span aria-hidden="true">{i + 1}</span>
              <span>
                <span lang="en" dir="ltr">{item.text}</span>{" "}
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${c.read[lang]} (${i + 1})`}
                  className="inline-block py-1 text-[var(--sc-black)] underline decoration-1 underline-offset-4"
                >
                  {c.read[lang]}
                </a>
              </span>
            </li>
          ))}
        </ol>
        <p className={`mt-6 max-w-[60rem] ${NOTE}`}>{c.note[lang]}</p>
      </div>
    </section>
  );
}

function JoinSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = joinCopy;
  return (
    <DarkPhotoSection
      id="devenir-partenaire"
      image={{ src: PRO_IMAGES.caseOpen, alt: c.imageAlt[lang] }}
      title={c.title[lang]}
      text={c.text[lang]}
    >
      <Link href="/signup" className={`${BTN_SUN} w-full sm:w-auto`}>
        {c.cta[lang]}
      </Link>
      {whatsapp ? (
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={QUIET_DARK}>
          {c.whatsapp[lang]}
        </a>
      ) : (
        <Link href={l("/contact")} className={QUIET_DARK}>
          {c.contact[lang]}
        </Link>
      )}
    </DarkPhotoSection>
  );
}

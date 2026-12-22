"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarCheck, MapPin, Navigation, Phone, Plus } from "lucide-react";
import { useLocalizedHref, useShowcaseLang } from "../../_lib/i18n/lang-context";
import { SectionHeading } from "../shared/section-heading";
import { Reveal } from "../shared/reveal";
import { finalCta, platform, workflow } from "./copy";
import {
  PRO_IMAGES,
  businessCopy,
  gainsCopy,
  mapCopy,
  monitoringCopy,
  proFaqCopy,
  proHero,
} from "./pro-copy";

/**
 * B2B landing for dentists / orthodontists (/praticiens, /en/for-dentists,
 * /ar/for-dentists), written to sell: the partner promise, the map that
 * brings patients, the five gains, the monitoring, the terms, the
 * questions. One client section per block, copy resolved live via
 * useShowcaseLang(). The section ids are the anchors of the pro header
 * nav (_lib/nav.ts PRO_NAV_ITEMS).
 *
 * `whatsapp` is the company phone from CompanyBillingSettings as wa.me
 * digits, or null when the setting is empty (the button is then hidden).
 */
export function PractitionerLanding({ whatsapp }: { whatsapp: string | null }) {
  return (
    <>
      <ProHeroSection />
      <MapSection />
      <GainsSection />
      <MonitoringSection />
      <WorkflowSection />
      <BusinessSection />
      <PlatformSection />
      <ProFaqSection whatsapp={whatsapp} />
      <JoinCtaSection whatsapp={whatsapp} />
    </>
  );
}

const WRAP = "mx-auto max-w-[1400px] px-5 sm:px-10 lg:px-12";

function Arrow() {
  return (
    <ArrowRight
      aria-hidden="true"
      className="size-4 shrink-0 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
    />
  );
}

function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.9.92-2.99-.2-.31a8.2 8.2 0 1 1 6.83 3.73Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.09-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.17-.29.19-.53.06a6.7 6.7 0 0 1-3.32-2.9c-.25-.43.25-.4.72-1.33.08-.16.04-.3-.02-.43l-.75-1.8c-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.73 2.73 0 0 0-.85 2.03 4.74 4.74 0 0 0 1 2.52 10.86 10.86 0 0 0 4.15 3.67c1.55.67 2.15.72 2.93.6.47-.07 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.16-.46-.28Z" />
    </svg>
  );
}

function ProHeroSection() {
  const { lang } = useShowcaseLang();
  const img = PRO_IMAGES.boxes;
  return (
    <section
      id="praticiens-hero"
      data-section-tone="dark"
      aria-labelledby="praticiens-title"
      className="bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div className={`${WRAP} grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:py-24`}>
        <div>
          <p
            className="text-[var(--sc-sun)]"
            style={{ fontSize: "0.6rem", letterSpacing: "0.36em", textTransform: "uppercase" }}
          >
            {proHero.eyebrow[lang]}
          </p>
          <h1
            id="praticiens-title"
            className="sc-serif mt-4 text-balance leading-[1.08] text-[var(--sc-white)]"
            style={{ fontSize: "clamp(2.1rem, 4.4vw, 3.9rem)", fontWeight: 300 }}
          >
            {proHero.title[lang]}
          </h1>
          <p className="mt-6 max-w-[600px] text-pretty text-[clamp(1rem,1.3vw,1.14rem)] leading-[1.75] text-[rgba(242,245,239,0.88)]">
            {proHero.intro[lang]}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="group inline-flex min-h-13 items-center justify-center gap-3 bg-[var(--sc-sun)] px-6 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-sun-2)]"
            >
              {proHero.ctaJoin[lang]}
              <Arrow />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-13 items-center justify-center border border-[rgba(242,245,239,0.35)] px-6 py-3.5 text-[0.72rem] font-medium uppercase tracking-[0.16em] text-[var(--sc-white)] no-underline transition-colors hover:border-[var(--sc-sun)] hover:text-[var(--sc-sun)]"
            >
              {proHero.ctaLogin[lang]}
            </Link>
          </div>
        </div>
        <div>
          <div className="relative w-full overflow-hidden" style={{ aspectRatio: String(img.ratio) }}>
            <Image
              src={img.src}
              alt={proHero.imageAlt[lang]}
              fill
              priority
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover"
            />
          </div>
          <ul className="mt-5 grid list-none grid-cols-2 gap-px bg-[rgba(242,245,239,0.14)]">
            {proHero.proof.map((item) => (
              <li
                key={item.fr}
                className="flex items-center gap-2.5 bg-[var(--sc-black)] py-3 pe-2 text-[0.82rem] leading-snug text-[rgba(242,245,239,0.9)]"
              >
                <span aria-hidden="true" className="size-1.5 shrink-0 bg-[var(--sc-sun)]" />
                {item[lang]}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** A drawn map (no tiles, no third-party request) with the practice's card. */
function MapPreview() {
  const { lang } = useShowcaseLang();
  const c = mapCopy.card;
  const pins = [
    [14, 22],
    [72, 16],
    [84, 48],
    [26, 70],
    [60, 78],
  ];
  return (
    <figure>
      <div
        className="relative overflow-hidden border border-[var(--sc-grey)] bg-[#ece8de]"
        style={{
          aspectRatio: "4 / 5",
          backgroundImage:
            "linear-gradient(rgba(25,25,25,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(25,25,25,0.06) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        {/* Roads and the coast, just enough to read as a map. */}
        <svg aria-hidden="true" viewBox="0 0 100 125" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M100 0 C 86 18, 94 40, 78 58 S 88 98, 100 112" fill="#d9e4e6" stroke="none" />
          <path d="M0 40 L 100 30" stroke="#fff" strokeWidth="2.2" fill="none" />
          <path d="M30 0 L 44 125" stroke="#fff" strokeWidth="2.2" fill="none" />
          <path d="M0 92 C 30 86, 60 96, 100 84" stroke="#fff" strokeWidth="1.6" fill="none" />
        </svg>
        {pins.map(([x, y]) => (
          <MapPin
            key={`${x}-${y}`}
            aria-hidden="true"
            className="absolute size-5 -translate-x-1/2 -translate-y-full text-[rgba(25,25,25,0.35)]"
            style={{ left: `${x}%`, top: `${y}%` }}
            fill="currentColor"
            strokeWidth={1}
          />
        ))}
        <span className="absolute left-[46%] top-[34%] -translate-x-1/2 -translate-y-full" aria-hidden="true">
          <span className="absolute left-1/2 top-[70%] size-10 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-[var(--sc-sun)] opacity-40 motion-reduce:hidden" />
          <MapPin className="relative size-11 text-[var(--sc-black)]" fill="var(--sc-sun)" strokeWidth={1.4} />
        </span>

        <div className="absolute inset-x-3 bottom-3 bg-[var(--sc-white)] p-4 shadow-[0_18px_40px_-18px_rgba(10,10,10,0.45)] sm:inset-x-5 sm:bottom-5 sm:p-5">
          <p className="inline-flex items-center gap-1.5 bg-[var(--sc-sun-3)] px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em]">
            {c.badge[lang]}
          </p>
          <p className="mt-2 text-[1.05rem] font-semibold">Dr {c.name[lang]}</p>
          <p className="text-[0.84rem] text-[var(--sc-text-mid)]">{c.clinic[lang]}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <span className="inline-flex min-h-10 items-center justify-center gap-1.5 border border-[var(--sc-black)] text-[0.66rem] font-semibold uppercase tracking-[0.12em]">
              <Phone aria-hidden="true" className="size-3.5" />
              {c.call[lang]}
            </span>
            <span className="inline-flex min-h-10 items-center justify-center gap-1.5 border border-[var(--sc-black)] text-[0.66rem] font-semibold uppercase tracking-[0.12em]">
              <Navigation aria-hidden="true" className="size-3.5" />
              {c.directions[lang]}
            </span>
            <span className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 bg-[var(--sc-sun)] text-[0.66rem] font-semibold uppercase tracking-[0.12em]">
              <CalendarCheck aria-hidden="true" className="size-3.5" />
              {c.book[lang]}
            </span>
          </div>
        </div>
      </div>
      <figcaption className="mt-2.5 text-[0.76rem] text-[var(--sc-text-mid)]">{c.caption[lang]}</figcaption>
    </figure>
  );
}

function MapSection() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const c = mapCopy;
  return (
    <section
      id="nouveaux-patients"
      data-section-tone="light"
      aria-labelledby="nouveaux-patients-title"
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} grid gap-10 py-16 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16 lg:py-24`}>
        <div>
          <Reveal>
            <SectionHeading eyebrow={c.eyebrow[lang]} id="nouveaux-patients-title">
              {c.title[lang]}
            </SectionHeading>
            <p className="mt-5 max-w-[38rem] text-pretty text-[1.02rem] leading-[1.75] text-[var(--sc-text-mid)]">
              {c.lead[lang]}
            </p>
          </Reveal>
          <ol className="mt-8 grid list-none gap-0">
            {c.steps.map((step, i) => (
              <li key={step.title.fr} className="grid grid-cols-[2.75rem_1fr] gap-3 border-t border-[var(--sc-grey)] py-4">
                <span
                  aria-hidden="true"
                  className={[
                    "grid size-9 place-items-center text-[0.8rem] font-semibold",
                    i === c.steps.length - 1 ? "bg-[var(--sc-sun)]" : "bg-[var(--sc-black)] text-[var(--sc-white)]",
                  ].join(" ")}
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[1rem] font-semibold">{step.title[lang]}</h3>
                  <p className="mt-1 text-[0.92rem] leading-[1.6] text-[var(--sc-text-mid)]">{step.text[lang]}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 max-w-[38rem] border-s-2 border-[var(--sc-sun)] ps-4 text-[0.92rem] leading-[1.65]">
            {c.note[lang]}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="group inline-flex min-h-12 items-center justify-center gap-3 bg-[var(--sc-black)] px-6 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-white)] no-underline transition-colors hover:bg-[#333]"
            >
              {proHero.ctaJoin[lang]}
              <Arrow />
            </Link>
            <Link
              href={l("/trouver-un-praticien")}
              className="inline-flex min-h-12 items-center justify-center border border-[var(--sc-black)] px-6 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-black)] hover:text-[var(--sc-white)]"
            >
              {c.cta[lang]}
            </Link>
          </div>
        </div>
        <Reveal delay className="mx-auto w-full max-w-[26rem] lg:max-w-none">
          <MapPreview />
        </Reveal>
      </div>
    </section>
  );
}

function GainsSection() {
  const { lang } = useShowcaseLang();
  const c = gainsCopy;
  return (
    <section
      id="avantages"
      data-section-tone="light"
      aria-labelledby="avantages-title"
      className="bg-[rgba(25,25,25,0.035)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
        <Reveal>
          <SectionHeading eyebrow={c.eyebrow[lang]} id="avantages-title">
            {c.title[lang]}
          </SectionHeading>
        </Reveal>
        <ol className="mt-10 grid list-none gap-6 sm:grid-cols-2 lg:grid-cols-6">
          {c.items.map((item, i) => {
            const img = PRO_IMAGES[item.image];
            return (
              <Reveal
                as="li"
                key={item.title.fr}
                delay={(i % 3) * 100}
                className={[
                  "flex flex-col bg-[var(--sc-white)]",
                  i < 2 ? "lg:col-span-3" : "lg:col-span-2",
                  i === 4 ? "sm:col-span-2 lg:col-span-2" : "",
                ].join(" ")}
              >
                <div className="relative w-full overflow-hidden bg-[var(--sc-grey)]" style={{ aspectRatio: "16 / 10" }}>
                  <Image
                    src={img.src}
                    alt={item.alt[lang]}
                    fill
                    sizes="(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <span aria-hidden="true" className="sc-serif text-[1.3rem] font-light text-[var(--sc-sun-deep)]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-1 text-[1.08rem] font-semibold">{item.title[lang]}</h3>
                  <p className="mt-2 text-[0.92rem] leading-[1.7] text-[var(--sc-text-mid)]">{item.text[lang]}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>
        <p className="mt-6 text-[0.76rem] text-[var(--sc-text-mid)]">{c.illustration[lang]}</p>
      </div>
    </section>
  );
}

function MonitoringSection() {
  const { lang } = useShowcaseLang();
  const c = monitoringCopy;
  const img = PRO_IMAGES.controlScan;
  return (
    <section
      id="monitoring"
      data-section-tone="dark"
      aria-labelledby="monitoring-title"
      className="bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div className={`${WRAP} grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-16 lg:py-24`}>
        <div>
          <Reveal>
            <SectionHeading eyebrow={c.eyebrow[lang]} id="monitoring-title" tone="dark">
              {c.title[lang]}
            </SectionHeading>
            <p className="mt-4 inline-block bg-[var(--sc-sun)] px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-black)]">
              {c.packs[lang]}
            </p>
          </Reveal>
          <ol className="mt-8 grid list-none">
            {c.steps.map((step, i) => (
              <li key={step.fr} className="relative grid grid-cols-[2.5rem_1fr] gap-3 pb-6 last:pb-0">
                {i < c.steps.length - 1 ? (
                  <span aria-hidden="true" className="absolute start-[1.1rem] top-9 bottom-0 w-px bg-[rgba(242,245,239,0.25)]" />
                ) : null}
                <span
                  aria-hidden="true"
                  className="grid size-9 place-items-center border border-[var(--sc-sun)] text-[0.8rem] font-semibold text-[var(--sc-sun)]"
                >
                  {i + 1}
                </span>
                <p className="pt-1.5 text-[1rem] leading-[1.6] text-[rgba(242,245,239,0.92)]">{step[lang]}</p>
              </li>
            ))}
          </ol>
          <p className="sc-serif mt-8 max-w-[34rem] text-balance text-[clamp(1.25rem,2vw,1.6rem)] font-light leading-snug text-[var(--sc-sun)]">
            {c.outro[lang]}
          </p>
        </div>
        <Reveal delay>
          <div className="relative w-full overflow-hidden" style={{ aspectRatio: String(img.ratio) }}>
            <Image src={img.src} alt={c.imageAlt[lang]} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function BusinessSection() {
  const { lang } = useShowcaseLang();
  const c = businessCopy;
  return (
    <section
      id="rentabilite"
      data-section-tone="light"
      aria-labelledby="rentabilite-title"
      className="border-t border-[var(--sc-grey)] bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
        <Reveal>
          <SectionHeading eyebrow={c.eyebrow[lang]} id="rentabilite-title">
            {c.title[lang]}
          </SectionHeading>
        </Reveal>
        <ul className="mt-10 grid list-none gap-px border border-[var(--sc-grey)] bg-[var(--sc-grey)] sm:grid-cols-2 lg:grid-cols-5">
          {c.items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title.fr} className="flex flex-col bg-[var(--sc-white)] p-5 sm:p-6">
                <span className="grid size-10 place-items-center bg-[var(--sc-sun)]">
                  <Icon aria-hidden="true" className="size-5" strokeWidth={1.6} />
                </span>
                <h3 className="mt-4 text-[1rem] font-semibold">{item.title[lang]}</h3>
                <p className="mt-1.5 text-[0.9rem] leading-[1.65] text-[var(--sc-text-mid)]">{item.text[lang]}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function ProFaqSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const c = proFaqCopy;
  return (
    <section
      id="questions-pro"
      data-section-tone="light"
      aria-labelledby="questions-pro-title"
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:py-24`}>
        <Reveal>
          <SectionHeading eyebrow={c.eyebrow[lang]} id="questions-pro-title">
            {c.title[lang]}
          </SectionHeading>
          {whatsapp ? (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex min-h-12 items-center gap-2.5 border border-[var(--sc-black)] px-5 py-3 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-black)] hover:text-[var(--sc-white)]"
            >
              <WhatsAppIcon className="size-4" />
              {c.whatsapp[lang]}
            </a>
          ) : null}
        </Reveal>
        <div className="border-t border-[var(--sc-black)]">
          {c.items.map((item) => (
            <details key={item.q.fr} className="group border-b border-[var(--sc-grey)]">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                <h3 className="text-[1rem] font-semibold">{item.q[lang]}</h3>
                <Plus
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform duration-300 group-open:rotate-45"
                  strokeWidth={1.6}
                />
              </summary>
              <p className="pb-5 pe-8 text-pretty text-[0.96rem] leading-[1.75] text-[var(--sc-text-mid)]">{item.a[lang]}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  const { lang } = useShowcaseLang();
  return (
    <section
      id="workflow"
      data-section-tone="light"
      aria-labelledby="workflow-title"
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto max-w-[1400px] px-5 py-18 sm:px-10 sm:py-20 lg:px-12 lg:py-24">
        <Reveal>
          <SectionHeading eyebrow={workflow.eyebrow[lang]} id="workflow-title">
            {workflow.title[lang]}
          </SectionHeading>
        </Reveal>
        <ol className="mt-12 grid list-none gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {workflow.steps.map((step, i) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.title.fr} delay={i % 2 === 1}>
                <li className="flex h-full flex-col border-t border-[var(--sc-grey)] pt-6">
                  <div className="flex items-center justify-between">
                    <Icon aria-hidden="true" className="size-6 text-[var(--sc-black)]" strokeWidth={1.5} />
                    <span
                      className="sc-serif text-[var(--sc-sun)]"
                      style={{ fontSize: "1.6rem", fontWeight: 300 }}
                      aria-hidden="true"
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-4 text-[1.02rem] font-medium">{step.title[lang]}</h3>
                  <p className="mt-2 text-[0.88rem] leading-[1.75] text-[var(--sc-text-mid)]">
                    {step.desc[lang]}
                  </p>
                </li>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function PlatformSection() {
  const { lang } = useShowcaseLang();
  return (
    <section
      id="plateforme"
      data-section-tone="dark"
      aria-labelledby="plateforme-title"
      className="bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div className="mx-auto max-w-[1400px] px-5 py-18 sm:px-10 sm:py-20 lg:px-12 lg:py-24">
        <Reveal>
          <SectionHeading eyebrow={platform.eyebrow[lang]} tone="dark" id="plateforme-title">
            {platform.title[lang]}
          </SectionHeading>
        </Reveal>
        <p className="mt-6 max-w-[560px] text-[0.98rem] leading-[1.8] text-[rgba(242,245,239,0.75)]">
          {platform.intro[lang]}
        </p>
        <ul className="mt-10 grid list-none gap-5 lg:grid-cols-3">
          {platform.items.map((item, i) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.text.fr} delay={i % 2 === 1}>
                <li className="flex items-start gap-4 border-t border-[rgba(242,245,239,0.14)] pt-5">
                  <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--sc-sun)]" strokeWidth={1.5} />
                  <span className="text-[0.92rem] leading-[1.7] text-[rgba(242,245,239,0.88)]">
                    {item.text[lang]}
                  </span>
                </li>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}


function JoinCtaSection({ whatsapp }: { whatsapp: string | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  return (
    <section
      id="devenir-partenaire"
      data-section-tone="light"
      aria-labelledby="devenir-partenaire-title"
      className="bg-[var(--sc-sun)] text-[var(--sc-black)]"
    >
      <div className={`${WRAP} py-16 text-center sm:py-20 lg:py-24`}>
        <Reveal>
          <h2
            id="devenir-partenaire-title"
            className="sc-serif mx-auto max-w-[720px] text-balance leading-[1.12]"
            style={{ fontSize: "clamp(1.8rem, 3.2vw, 3rem)", fontWeight: 300 }}
          >
            {finalCta.title[lang]}
          </h2>
          <p className="mx-auto mt-5 max-w-[560px] text-[0.98rem] leading-[1.75]">
            {finalCta.desc[lang]}
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="group inline-flex min-h-13 w-full items-center justify-center gap-3 bg-[var(--sc-black)] px-8 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-white)] no-underline transition-colors hover:bg-[#333] sm:w-auto"
            >
              {finalCta.cta[lang]}
              <Arrow />
            </Link>
            {whatsapp ? (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-13 w-full items-center justify-center gap-2.5 border border-[var(--sc-black)] px-8 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-black)] hover:text-[var(--sc-white)] sm:w-auto"
              >
                <WhatsAppIcon className="size-4" />
                {proFaqCopy.whatsapp[lang]}
              </a>
            ) : null}
          </div>
          <Link
            href={l("/contact")}
            className="mt-6 inline-block text-[0.85rem] underline underline-offset-4"
          >
            {finalCta.contact[lang]}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

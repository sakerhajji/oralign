import Link from "next/link";
import type { GuideCopy } from "./guide-copy";

type GuideHeroProps = {
  hero: GuideCopy["hero"];
};

function GuideSunMark() {
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" className="h-full w-full">
      <g transform="translate(200,200)">
        <line x1="0" y1="-190" x2="0" y2="190" stroke="currentColor" />
        <line x1="-190" y1="0" x2="190" y2="0" stroke="currentColor" />
        <line x1="-134" y1="-134" x2="134" y2="134" stroke="currentColor" />
        <line x1="134" y1="-134" x2="-134" y2="134" stroke="currentColor" />
        <line x1="-72" y1="-178" x2="72" y2="178" stroke="currentColor" opacity="0.7" />
        <line x1="178" y1="-72" x2="-178" y2="72" stroke="currentColor" opacity="0.7" />
        <line x1="72" y1="-178" x2="-72" y2="178" stroke="currentColor" opacity="0.7" />
        <line x1="-178" y1="-72" x2="178" y2="72" stroke="currentColor" opacity="0.7" />
        <circle r="60" fill="currentColor" opacity="0.16" />
        <circle r="120" fill="none" stroke="currentColor" opacity="0.2" />
        <circle r="180" fill="none" stroke="currentColor" opacity="0.1" />
      </g>
    </svg>
  );
}

export function GuideHero({ hero }: GuideHeroProps) {
  return (
    <section
      data-section-tone="light"
      className="relative isolate overflow-hidden bg-[var(--sc-white)] px-5 pb-14 pt-28 text-center text-[var(--sc-black)] sm:px-8 sm:pb-16 sm:pt-32 lg:px-12 lg:pb-20 lg:pt-36"
    >
      <div className="absolute left-1/2 top-1/2 -z-10 h-[min(82vw,540px)] w-[min(82vw,540px)] -translate-x-1/2 -translate-y-1/2 text-[var(--sc-sun)] opacity-[0.07]">
        <GuideSunMark />
      </div>

      <div className="mx-auto max-w-[920px]">
        <h1 className="sc-serif text-balance text-[clamp(2.65rem,6vw,5.25rem)] leading-[1.05]">
          {/* The space keeps the two words apart for search engines and screen readers. */}
          {hero.title}{" "}
          <br />
          <em className="font-normal not-italic">{hero.emphasis}</em>
        </h1>

        <p className="mx-auto mt-6 max-w-[640px] text-pretty text-[0.98rem] leading-8 text-[var(--sc-text-mid)] sm:text-[1.04rem]">
          {hero.intro}
        </p>

        <nav
          aria-label="Guide sections"
          className="mx-auto mt-9 flex max-w-[760px] flex-wrap justify-center gap-x-4 gap-y-1"
        >
          {hero.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center px-2 text-[1rem] text-[var(--sc-text-mid)] underline decoration-[rgba(25,25,25,0.25)] underline-offset-[7px] transition-colors hover:text-[var(--sc-black)] hover:decoration-[var(--sc-black)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}

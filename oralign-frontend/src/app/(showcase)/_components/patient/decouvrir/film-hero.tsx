"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Lang } from "../../../_lib/i18n/dict";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { HeroFilm } from "./hero-film";

/**
 * The opening of the two landings, patients (/) and practitioners
 * (/praticiens): the brand film edge to edge with nothing written over
 * the product, its two actions, then the words on the same black.
 */

const FILM_LABELS: Record<Lang, { alt: string; play: string; pause: string }> = {
  fr: {
    alt: "Le coffret ORALIGN s’ouvre et dévoile l’étui et les aligneurs transparents",
    play: "Lire la vidéo",
    pause: "Mettre la vidéo en pause",
  },
  en: {
    alt: "The ORALIGN box opens to reveal the case and the clear aligners",
    play: "Play the video",
    pause: "Pause the video",
  },
  ar: {
    alt: "صندوق ORALIGN ينفتح ليكشف عن العلبة وقوالب التقويم الشفافة",
    play: "تشغيل الفيديو",
    pause: "إيقاف الفيديو مؤقتاً",
  },
};

export type HeroAction = { href: string; icon: LucideIcon; label: string; hint: string };

function Action({ action, tone }: { action: HeroAction; tone: "sun" | "light" }) {
  const Icon = action.icon;
  return (
    <Link
      href={action.href}
      className={[
        "sc-lift group inline-flex min-h-14 items-center justify-between gap-4 px-5 py-3 text-[var(--sc-black)] no-underline shadow-[0_18px_40px_rgba(0,0,0,0.28)] transition-colors",
        tone === "sun"
          ? "bg-[var(--sc-sun)] hover:bg-[var(--sc-sun-2)]"
          : "bg-[var(--sc-white)] hover:bg-white",
      ].join(" ")}
    >
      <span className="flex min-w-0 items-center gap-3">
        <Icon className="h-[1.1rem] w-[1.1rem] shrink-0" strokeWidth={1.7} aria-hidden="true" />
        <span className="text-[1rem] font-medium leading-tight">
          <span className="block">{action.label}</span>
          <span className="mt-0.5 block text-[0.875rem] font-normal text-[rgba(25,25,25,0.7)] sm:text-[0.875rem]">
            {action.hint}
          </span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className="h-px w-5 shrink-0 bg-current transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
      />
    </Link>
  );
}

function Actions({ primary, secondary }: { primary: HeroAction; secondary: HeroAction }) {
  return (
    <div className="mx-auto grid w-full max-w-[600px] gap-3 sm:grid-cols-2">
      <Action action={primary} tone="sun" />
      <Action action={secondary} tone="light" />
    </div>
  );
}

export function FilmHero({
  id,
  titleId,
  primary,
  secondary,
  children,
}: {
  id: string;
  titleId: string;
  /** What this page's visitor came for: the only yellow button. */
  primary: HeroAction;
  secondary: HeroAction;
  children: ReactNode;
}) {
  const { lang } = useShowcaseLang();
  return (
    <section
      id={id}
      data-section-tone="dark"
      aria-labelledby={titleId}
      className="sc-under relative isolate overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      {/* The film opens the page with no marketing copy over it. Actions
          overlay its lower edge from tablet upward; on phones they sit
          under it, and the film leaves them their room (10.25rem) so the
          first screen already carries the action. */}
      <div
        data-cta-rest
        className="relative h-[calc(100svh-4rem-10.25rem)] min-h-[280px] overflow-hidden sm:h-[calc(100svh-4.5rem)] lg:h-[calc(100svh-5rem)] lg:min-h-[560px]"
      >
        <HeroFilm labels={FILM_LABELS[lang]} />
        {/* Darkens the lower part for the buttons, and ends in the section's
            black so the copy beneath reads as the same block, not a new band. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[45%] sm:block lg:h-2/5"
          style={{
            backgroundImage:
              "linear-gradient(0deg, rgba(25,25,25,1) 0%, rgba(25,25,25,0.62) 38%, rgba(25,25,25,0) 100%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 z-10 hidden px-10 pb-24 sm:block lg:pb-20">
          <Actions primary={primary} secondary={secondary} />
        </div>
      </div>

      <div data-cta-rest className="px-5 py-5 sm:hidden">
        <Actions primary={primary} secondary={secondary} />
      </div>

      {/* Then the copy, always visible (not on hover: phones have none, and
          the H1 must be readable and indexable as is). */}
      <div className="px-5 pb-14 pt-8 sm:px-10 sm:pb-20 sm:pt-12 lg:px-[clamp(3rem,6vw,6.5rem)] lg:pb-24 lg:pt-14 xl:px-[clamp(4rem,7vw,8rem)]">
        {children}
      </div>
    </section>
  );
}

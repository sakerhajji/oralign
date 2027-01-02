"use client";

import type { CSSProperties, ReactNode } from "react";
import type { Lang } from "../../../_lib/i18n/dict";
import { useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { ScButton } from "../../shared/sc-button";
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

export type HeroAction = { href: string; label: string };

function Actions({ primary, secondary, note }: { primary: HeroAction; secondary: HeroAction; note?: string }) {
  return (
    <div className="mx-auto w-full max-w-[34rem] text-center text-[var(--sc-white)]">
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <ScButton href={primary.href} width="full">
          {primary.label}
        </ScButton>
        <ScButton href={secondary.href} tone="line" width="full">
          {secondary.label}
        </ScButton>
      </div>
      {note ? <p className="mt-3.5 text-[1rem] leading-[1.5] text-[rgba(242,245,239,0.86)]">{note}</p> : null}
    </div>
  );
}

export function FilmHero({
  id,
  titleId,
  primary,
  secondary,
  note,
  children,
}: {
  id: string;
  titleId: string;
  /** What this page's visitor came for: the only yellow button. */
  primary: HeroAction;
  secondary: HeroAction;
  /** One line under the buttons. */
  note?: string;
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
          under it, and the film leaves them their room (--sc-room) so the
          first screen already carries the action. */}
      <div
        data-cta-rest
        className="relative h-[calc(100svh-4rem-var(--sc-room))] min-h-[280px] overflow-hidden sm:h-[calc(100svh-4.5rem)] lg:h-[calc(100svh-5rem)] lg:min-h-[560px]"
        style={{ "--sc-room": note ? "11.625rem" : "9.25rem" } as CSSProperties}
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
          <Actions primary={primary} secondary={secondary} note={note} />
        </div>
      </div>

      <div data-cta-rest className="px-5 py-5 sm:hidden">
        <Actions primary={primary} secondary={secondary} note={note} />
      </div>

      {/* Then the copy, always visible (not on hover: phones have none, and
          the H1 must be readable and indexable as is). */}
      <div className="px-5 pb-14 pt-8 sm:px-10 sm:pb-20 sm:pt-12 lg:px-[clamp(3rem,6vw,6.5rem)] lg:pb-24 lg:pt-14 xl:px-[clamp(4rem,7vw,8rem)]">
        {children}
      </div>
    </section>
  );
}

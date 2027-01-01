import Image from "next/image";
import type { ReactNode } from "react";
import { Reveal, revealDelay } from "./reveal";

/**
 * The quiet pieces the two landing pages are written with: type styles, a
 * row of captioned photographs, large figures and thin bars. No cards, no
 * labels on the pictures, no boxes around the text.
 */

export type Tone = "light" | "dark";

export const H2 = "sc-serif text-balance text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.12]";
export const H3 = "sc-serif text-balance text-[clamp(1.6rem,2.7vw,2.4rem)] leading-[1.2]";
export const BODY = "text-pretty text-[1.0625rem] leading-[1.7] text-[rgba(25,25,25,0.78)] sm:text-[1.125rem]";
export const NOTE = "text-pretty text-[0.9rem] font-normal leading-[1.6] text-[rgba(25,25,25,0.7)]";
export const NOTE_DARK = "text-pretty text-[0.9rem] font-normal leading-[1.6] text-[rgba(242,245,239,0.74)]";
/** Reading text on a dark ground. */
export const BODY_DARK = "text-pretty text-[1.0625rem] leading-[1.7] text-[rgba(242,245,239,0.82)] sm:text-[1.125rem]";
/** The one button shape: 16 px, medium (the heaviest weight the font has). */
export const BUTTON =
  "sc-lift inline-flex min-h-14 items-center justify-center px-7 py-3.5 text-center text-[1rem] font-medium leading-snug no-underline";
/** The column every light section shares; lg:pe-24 clears the floating
    language switch until the page is wide enough to have a margin. */
export const COLUMN = "mx-auto w-full max-w-[1400px] px-5 sm:px-10 lg:px-12";

/** The second action is a sentence with a line under it, never a box. */
const QUIET = "inline-flex min-h-11 items-center text-[1rem] underline decoration-1 underline-offset-[7px] transition-colors";
export const QUIET_LIGHT = `${QUIET} text-[var(--sc-black)] decoration-[rgba(25,25,25,0.35)] hover:decoration-[var(--sc-black)]`;
export const QUIET_DARK = `${QUIET} text-[var(--sc-white)] decoration-[rgba(242,245,239,0.4)] hover:decoration-[var(--sc-sun)]`;

export type RailPhoto = {
  src: string;
  alt: string;
  title: string;
  text?: ReactNode;
  /** An anchor the page links to. */
  id?: string;
  /** object-position, when the subject is not in the middle. */
  position?: string;
};

const COLS = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" } as const;
const SIZES = {
  2: "(min-width: 1024px) 50vw, 80vw",
  3: "(min-width: 1024px) 34vw, 80vw",
  4: "(min-width: 1024px) 25vw, 80vw",
} as const;

/**
 * Photographs in a row, words under them. Desktop: edge to edge, a thin
 * seam between them. Phones and tablets: a native swipe, one photo at a
 * time with the next one showing at the edge, so nobody needs an arrow or
 * a hint. `contain` is for drawings that share the page's ground.
 *
 * The photos arrive out of line and the scroll brings them into line
 * (.sc-row, showcase.css); `from` is the side they come from, so two rows
 * in a row do not move the same way.
 */
export function PhotoRail({
  photos,
  label,
  tone = "light",
  aspect = "aspect-[4/3]",
  contain = false,
  from = "end",
}: {
  photos: readonly RailPhoto[];
  /** Names the row for screen readers. */
  label: string;
  tone?: Tone;
  aspect?: string;
  contain?: boolean;
  from?: "start" | "end";
}) {
  const count = (photos.length in COLS ? photos.length : 3) as keyof typeof COLS;
  const muted = tone === "dark" ? "text-[rgba(242,245,239,0.8)]" : "text-[rgba(25,25,25,0.78)]";
  return (
    <Reveal variant="group" className="sc-row mx-auto max-w-[1920px]" from={from}>
      <ul
        tabIndex={0}
        aria-label={label}
        className={[
          "sc-stagger flex list-none snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 pb-1 [scrollbar-width:none] sm:scroll-px-10 sm:px-10 [&::-webkit-scrollbar]:hidden",
          "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sc-sun)]",
          "lg:grid lg:snap-none lg:gap-1 lg:overflow-visible lg:px-0",
          COLS[count],
        ].join(" ")}
      >
        {photos.map((photo) => (
          <li
            key={photo.src}
            id={photo.id}
            className="w-[80vw] max-w-[25rem] shrink-0 snap-start scroll-mt-24 lg:w-auto lg:max-w-none"
          >
            {/* On the figure, not on the item: the item is what the swipe snaps to. */}
            <figure className="sc-align">
              <div className={`relative overflow-clip ${contain ? "" : "sc-pan bg-[var(--sc-grey)]"} ${aspect}`}>
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes={SIZES[count]}
                  quality={85}
                  className={contain ? "object-contain" : "object-cover"}
                  style={photo.position ? { objectPosition: photo.position } : undefined}
                />
              </div>
              <figcaption className="max-w-[26rem] pt-4 lg:px-[clamp(1.25rem,2.6vw,3rem)] lg:pt-6">
                <span className="block text-[1.1875rem] leading-[1.45]">{photo.title}</span>
                {photo.text ? (
                  <span className={`mt-1 block text-pretty text-[1rem] leading-[1.6] ${muted}`}>{photo.text}</span>
                ) : null}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

/** Large serif figures with one plain line under each. */
export function Figures({
  items,
  tone = "light",
  className = "grid-cols-2 lg:grid-cols-4",
}: {
  items: readonly { value: string; label: string }[];
  tone?: Tone;
  className?: string;
}) {
  const muted = tone === "dark" ? "text-[rgba(242,245,239,0.8)]" : "text-[rgba(25,25,25,0.78)]";
  return (
    <dl className={`sc-stagger grid gap-x-8 gap-y-9 ${className}`}>
      {items.map((item) => (
        <div key={item.label} className="flex flex-col">
          <dt className={`order-2 mt-2 max-w-[18rem] text-pretty text-[1rem] leading-[1.55] ${muted}`}>{item.label}</dt>
          <dd className="sc-serif order-1 text-[clamp(2rem,4.4vw,3.4rem)] leading-none">
            {/* Isolated: « 99 % » and « ±50 µm » keep their order in Arabic. */}
            <bdi>{item.value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Thin bars on one scale; ours is the sun-yellow one. */
export function Bars({
  items,
  max,
}: {
  items: readonly { label: string; value: number; display: string; ours?: boolean }[];
  max: number;
}) {
  return (
    <ul className="list-none space-y-6">
      {items.map((item, i) => (
        <li key={item.label}>
          <p className="flex items-baseline justify-between gap-5">
            <span className={`text-[1rem] leading-[1.45] ${item.ours ? "" : "text-[rgba(25,25,25,0.78)]"}`}>{item.label}</span>
            <span className="sc-serif shrink-0 text-[1.4rem] leading-none">
              <bdi>{item.display}</bdi>
            </span>
          </p>
          <div aria-hidden="true" className="mt-2.5 h-[3px] bg-[rgba(25,25,25,0.12)]">
            <div
              className={`sc-line h-full ${item.ours ? "bg-[var(--sc-sun)]" : "bg-[rgba(25,25,25,0.45)]"}`}
              style={{ ...revealDelay(i * 120), width: `${(item.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

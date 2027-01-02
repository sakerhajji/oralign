"use client";

import Image from "next/image";
import { useRef, type CSSProperties } from "react";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { BODY, BODY_DARK, COLUMN, H3, type RailPhoto, type Tone } from "./editorial";
import { Reveal, revealDelay } from "./reveal";
import { RevealWords } from "./split-words";
import { placeOf, useRailScroll } from "./use-rail-scroll";

const COLS = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" } as const;

/**
 * A heading and its photos, one at a time in the middle of the screen:
 * the scroll moves the row to the right or to the left, the photos on
 * both sides wait in the half-light (use-rail-scroll.ts, RAILS in
 * showcase.css). A tap on one of them, or a flick, brings it in.
 *
 * Without motion it is the plain row: a grid, or a swipe on phones.
 */
export function PhotoCarousel({
  id,
  title,
  lead,
  photos,
  moves,
  tone = "light",
  ratio = 1,
}: {
  id?: string;
  title: string;
  lead?: string;
  photos: readonly RailPhoto[];
  /** Where the photos go as the page goes down. Mirrored in Arabic. */
  moves: "right" | "left";
  tone?: Tone;
  /** Width over height on a phone; 4/3, the photos' own, from 1024 px. */
  ratio?: number;
}) {
  const { lang } = useShowcaseLang();
  const track = useRef<HTMLDivElement | null>(null);
  const count = photos.length;
  const way = (moves === "left") === (lang !== "ar") ? 1 : -1;
  const { near, go, swipe } = useRailScroll(track, count, way, true);
  const dark = tone === "dark";
  return (
    <div ref={track} className="sc-rail" style={{ "--n": count, "--ratio": ratio } as CSSProperties}>
      <div className="sc-rail-stage">
        <Reveal variant="group" className={`sc-rail-head ${COLUMN} pb-9 pt-16 text-center sm:pb-12 sm:pt-20`}>
          <RevealWords as="h3" id={id} className={H3} text={title} />
          {lead ? (
            <p className={`sc-fade mx-auto mt-3 max-w-[48rem] text-balance ${dark ? BODY_DARK : BODY}`} style={revealDelay(220)}>
              {lead}
            </p>
          ) : null}
        </Reveal>
        <div className="sc-rail-body">
          <ul
            tabIndex={0}
            aria-label={title}
            {...swipe}
            className={`sc-rail-row flex list-none snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 pb-1 [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--sc-sun)] sm:scroll-px-10 sm:px-10 lg:grid lg:snap-none lg:gap-1 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden ${COLS[count as keyof typeof COLS] ?? COLS[3]}`}
          >
            {photos.map((photo, i) => (
              <li
                key={photo.src}
                data-stop={i}
                data-state={i ? "next" : "on"}
                onClick={() => go(i)}
                className="sc-stop w-[80vw] max-w-[25rem] shrink-0 snap-start lg:w-auto lg:max-w-none"
                style={{ "--p": way * placeOf(i, 0, count, true) } as CSSProperties}
              >
                <figure>
                  <div className="sc-stop-photo relative aspect-[4/3] overflow-clip bg-[var(--sc-grey)]">
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      sizes="(min-width: 1024px) 50vw, 84vw"
                      quality={85}
                      loading={near ? "eager" : "lazy"}
                      draggable={false}
                      className="object-cover"
                      style={photo.position ? { objectPosition: photo.position } : undefined}
                    />
                  </div>
                  <figcaption className="sc-stop-words pt-4 lg:px-[clamp(1.25rem,2.6vw,3rem)] lg:pt-5">
                    <span className="block text-[1.1875rem] leading-[1.45]">{photo.title}</span>
                    {photo.text ? (
                      <span
                        className={`mt-1 block text-balance text-[1rem] leading-[1.6] ${dark ? "text-[rgba(242,245,239,0.8)]" : "text-[rgba(25,25,25,0.78)]"}`}
                      >
                        {photo.text}
                      </span>
                    ) : null}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
          <span
            aria-hidden="true"
            className={`sc-rail-wire ${dark ? "bg-[rgba(242,245,239,0.2)]" : "bg-[rgba(25,25,25,0.16)]"}`}
            data-from={moves === "right" ? "start" : "end"}
          />
        </div>
      </div>
    </div>
  );
}

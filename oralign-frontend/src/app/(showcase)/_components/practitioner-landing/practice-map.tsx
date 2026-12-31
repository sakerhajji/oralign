"use client";

import { CalendarCheck, Navigation, Phone } from "lucide-react";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { mapCopy } from "./pro-copy";

/**
 * A drawn town by the sea with the practice's own pin: what a patient
 * sees on « Trouver un praticien ». Drawn here, so no tiles and no
 * third-party request. The town is imaginary on purpose, and the card
 * holds the reader's place (« Votre nom »), never a real practitioner.
 */
export function PracticeMap({ className = "" }: { className?: string }) {
  const { lang } = useShowcaseLang();
  const c = mapCopy.card;
  return (
    <figure className={`relative overflow-clip bg-[#ebe7dc] ${className}`} aria-label={c.caption[lang]}>
      <svg
        aria-hidden="true"
        viewBox="0 0 800 1000"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <pattern id="pm-old-town" width="58" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)">
            <path d="M0 0H58M0 0V40" stroke="#f7f5ee" strokeWidth="7" fill="none" />
          </pattern>
          <pattern id="pm-new-town" width="92" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(21)">
            <path d="M0 0H92M0 0V64" stroke="#f7f5ee" strokeWidth="7" fill="none" />
          </pattern>
        </defs>

        <rect width="800" height="1000" fill="#ebe7dc" />
        <rect width="800" height="1000" fill="url(#pm-old-town)" />
        <path d="M0 470 350 420 520 1000H0Z" fill="#e8e4d8" />
        <path d="M0 470 350 420 520 1000H0Z" fill="url(#pm-new-town)" />
        {/* A park and a square. */}
        <path d="M96 176 226 138 262 262 130 298Z" fill="#dfe2d3" />
        <path d="M430 596 520 572 542 652 452 676Z" fill="#dfe2d3" />
        {/* The sea, its beach and the corniche. */}
        <path d="M800 0H590C628 120 566 232 640 352 700 452 664 560 742 660 770 698 800 716 800 716Z" fill="#dce4e2" />
        <path d="M578 0C616 120 554 236 628 356 688 456 652 564 730 666 756 700 800 734 800 734" stroke="#f4eedb" strokeWidth="18" fill="none" />
        <path d="M556 0C594 122 532 240 606 362 666 460 632 572 708 678 740 720 800 760 800 760" stroke="#fff" strokeWidth="13" fill="none" />
        {/* The avenues. */}
        <g stroke="#ddd7c8" strokeWidth="21" fill="none">
          <path d="M-20 478 350 420 614 372" />
          <path d="M300-20 350 420 526 1020" />
        </g>
        <g stroke="#fff" strokeWidth="17" fill="none">
          <path d="M-20 478 350 420 614 372" />
          <path d="M300-20 350 420 526 1020" />
          <path d="M-20 760C180 720 300 760 470 830" strokeWidth="11" />
        </g>
        {/* Other practices. */}
        {[
          [150, 380],
          [478, 214],
          [566, 512],
          [214, 636],
          [250, 92],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="8" fill="#191919" stroke="#f2f5ef" strokeWidth="4" />
        ))}
        {/* Yours. */}
        <circle cx="350" cy="420" r="34" fill="#feca16" opacity="0.5" className="origin-center animate-ping [animation-duration:2.6s] [transform-box:fill-box] motion-reduce:hidden" />
        <ellipse cx="350" cy="422" rx="20" ry="7" fill="#191919" opacity="0.22" />
        <path d="M350 420C322 384 306 364 306 338a44 44 0 1 1 88 0C394 364 378 384 350 420Z" fill="#feca16" stroke="#191919" strokeWidth="3" />
        <circle cx="350" cy="338" r="15" fill="#191919" />
      </svg>

      <figcaption className="absolute inset-x-5 bottom-6 mx-auto max-w-[23rem] bg-[var(--sc-white)] px-6 pb-4 pt-5 text-[var(--sc-black)] shadow-[0_30px_60px_-24px_rgba(25,25,25,0.4)] sm:bottom-10">
        <p className="sc-serif text-[1.3rem] leading-tight">{lang === "ar" ? "د." : "Dr"} {c.name[lang]}</p>
        <p className="mt-1 text-[0.9rem] text-[rgba(25,25,25,0.62)]">{c.clinic[lang]}</p>
        <ul className="mt-4 flex list-none items-center justify-between gap-3 border-t border-[rgba(25,25,25,0.14)] pt-3.5 text-[0.84rem]">
          <li className="inline-flex items-center gap-2">
            <Phone aria-hidden="true" className="size-4" strokeWidth={1.3} />
            {c.call[lang]}
          </li>
          <li className="inline-flex items-center gap-2">
            <Navigation aria-hidden="true" className="size-4" strokeWidth={1.3} />
            {c.directions[lang]}
          </li>
          <li className="inline-flex items-center gap-2">
            <CalendarCheck aria-hidden="true" className="size-4" strokeWidth={1.3} />
            {c.book[lang]}
          </li>
        </ul>
      </figcaption>
    </figure>
  );
}

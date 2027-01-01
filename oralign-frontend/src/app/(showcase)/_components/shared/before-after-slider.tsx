"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, type CSSProperties, type PointerEvent } from "react";

type Props = {
  before: { src: string; alt: string };
  after: { src: string; alt: string };
  /** What the handle does, for screen readers. */
  label: string;
  sizes: string;
  /** Must give the frame its shape (an aspect or a height). */
  className?: string;
  /** Colour of the line: light over a photo, dark over the page's ground. */
  line?: "light" | "dark";
  /** Where the line stops when the scroll has brought it in, in percent. */
  rest?: number;
};

/**
 * Two pictures of the same frame, one wiped over the other: drag the
 * handle (mouse or finger) or use the arrow keys.
 *
 * - The line follows the scroll (.sc-wipe, showcase.css) from the edge to
 *   `rest`: the visitor sees what it does without a word of instruction.
 *   The first drag or arrow key takes it over for good.
 * - Phones: a vertical swipe still scrolls the page (touch-action: pan-y);
 *   the handle only follows a finger once it has moved sideways.
 * - The position lives in a CSS variable on the frame, not in React
 *   state: dragging renders nothing.
 */
export function BeforeAfterSlider({ before, after, label, sizes, className = "", line = "light", rest = 50 }: Props) {
  const frame = useRef<HTMLDivElement | null>(null);
  const range = useRef<HTMLInputElement | null>(null);
  const drag = useRef<{ id: number; x: number; on: boolean } | null>(null);

  const place = useCallback((value: number, glide = false) => {
    const el = frame.current;
    if (!el) return;
    const v = Math.max(0, Math.min(100, value));
    el.dataset.glide = String(glide);
    el.style.setProperty("--sc-pos", `${v}%`);
    if (range.current) range.current.value = String(Math.round(v));
  }, []);

  // The hand takes over from the scroll: the line stays where it is seen.
  const hold = useCallback(() => {
    const el = frame.current;
    if (!el || el.dataset.held) return;
    const seen = parseFloat(getComputedStyle(el).getPropertyValue("--sc-pos"));
    el.dataset.held = "true";
    place(Number.isFinite(seen) ? seen : 50);
  }, [place]);

  // Without scroll timelines, the line glides in once instead: only for a
  // frame still below the fold at hydration.
  useEffect(() => {
    const el = frame.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.CSS?.supports("animation-timeline: view()")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    place(92);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        place(50, true);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [place]);

  // The picture stays left-to-right in Arabic too (it is a photo, not
  // text), so the handle maps to the same side in every language.
  const follow = (clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (box?.width) place(((clientX - box.left) / box.width) * 100);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX, on: e.pointerType === "mouse" };
    if (drag.current.on) {
      hold();
      follow(e.clientX);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.on && Math.abs(e.clientX - d.x) > 6) {
      d.on = true;
      hold();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.on) follow(e.clientX);
  };
  const onEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  const ink = line === "light" ? "bg-[var(--sc-white)]" : "bg-[var(--sc-black)]";
  return (
    <div
      ref={frame}
      dir="ltr"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={onEnd}
      className={`sc-wipe group relative w-full cursor-ew-resize touch-pan-y select-none overflow-clip ${className}`}
      style={{ "--sc-pos": "50%", "--sc-wipe-to": `${rest}%` } as CSSProperties}
    >
      <Image src={after.src} alt={after.alt} fill sizes={sizes} quality={85} draggable={false} className="pointer-events-none object-cover" />
      <Image
        src={before.src}
        alt={before.alt}
        fill
        sizes={sizes}
        quality={85}
        draggable={false}
        className="pointer-events-none object-cover [clip-path:inset(0_calc(100%_-_var(--sc-pos))_0_0)] group-data-[glide=true]:transition-[clip-path] group-data-[glide=true]:duration-[1800ms] group-data-[glide=true]:ease-[var(--sc-ease)]"
      />
      {/* As wide as the frame and moved by its own width: a transform, so the
          travel costs no layout and never counts as a layout shift. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 translate-x-[var(--sc-pos)] will-change-[translate] group-data-[glide=true]:transition-[translate] group-data-[glide=true]:duration-[1800ms] group-data-[glide=true]:ease-[var(--sc-ease)]"
      >
        <span className={`absolute inset-y-0 left-0 w-px -translate-x-1/2 ${ink}`} />
        <span className="absolute left-0 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--sc-white)] text-[var(--sc-black)] shadow-[0_10px_30px_-6px_rgba(25,25,25,0.45)] group-focus-within:outline-2 group-focus-within:outline-offset-3 group-focus-within:outline-[var(--sc-sun)]">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5" />
          </svg>
        </span>
      </span>
      <input
        ref={range}
        type="range"
        min={0}
        max={100}
        step={1}
        defaultValue={50}
        onKeyDown={hold}
        onChange={(e) => place(Number(e.target.value))}
        aria-label={label}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
      />
    </div>
  );
}

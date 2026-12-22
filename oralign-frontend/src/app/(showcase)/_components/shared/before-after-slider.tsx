"use client";

import Image from "next/image";
import { useCallback, useRef, useState, type PointerEvent } from "react";

type Props = {
  before: { src: string; alt: string };
  after: { src: string; alt: string };
  labels: { before: string; after: string; slider: string };
  /** width / height of the two pictures (they share one frame). */
  ratio: number;
  sizes: string;
  className?: string;
};

/**
 * Before / after comparison of two pictures of the same frame: drag the
 * handle (mouse or finger) or use the arrow keys on the range input.
 *
 * Phones: a vertical swipe still scrolls the page (touch-action: pan-y);
 * the handle only follows a finger once it has moved sideways, so a
 * reader scrolling past never moves it by accident.
 */
export function BeforeAfterSlider({ before, after, labels, ratio, sizes, className = "" }: Props) {
  const [pos, setPos] = useState(50);
  const frame = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ id: number; x: number; on: boolean } | null>(null);

  const at = useCallback((clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    let value = ((clientX - box.left) / box.width) * 100;
    // The picture stays left-to-right in Arabic too (it is a photo, not
    // text), so the handle maps to the same side in every language.
    value = Math.max(0, Math.min(100, value));
    setPos(value);
  }, []);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX, on: e.pointerType === "mouse" };
    if (drag.current.on) {
      at(e.clientX);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.on && Math.abs(e.clientX - d.x) > 6) {
      d.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (d.on) at(e.clientX);
  };
  const onEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  return (
    <div
      ref={frame}
      dir="ltr"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={onEnd}
      className={`group relative w-full cursor-ew-resize touch-pan-y select-none overflow-hidden bg-white ${className}`}
      style={{ aspectRatio: String(ratio) }}
    >
      <Image src={after.src} alt={after.alt} fill sizes={sizes} className="pointer-events-none object-cover" />
      <Image
        src={before.src}
        alt={before.alt}
        fill
        sizes={sizes}
        className="pointer-events-none object-cover"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />
      <span className="pointer-events-none absolute left-3 top-3 bg-[rgba(25,25,25,0.82)] px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-white)]">
        {labels.before}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 bg-[var(--sc-sun)] px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[var(--sc-black)]">
        {labels.after}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--sc-black)]"
        style={{ left: `${pos}%` }}
      >
        <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--sc-sun)] shadow-[0_4px_14px_rgba(0,0,0,0.3)] group-focus-within:outline-2 group-focus-within:outline-offset-2 group-focus-within:outline-[var(--sc-black)]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6l-5 6 5 6M15 6l5 6-5 6" />
          </svg>
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(pos)}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={labels.slider}
        className="absolute inset-x-0 bottom-0 h-px w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

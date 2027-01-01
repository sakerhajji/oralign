"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";

/**
 * The case opens and the aligner rises out of it, at the pace of the
 * visitor's own scroll: 48 images of the product film, drawn on a canvas.
 * Images rather than the video itself, because phones cannot seek a video
 * smoothly.
 *
 * Built so the page never pays for what it does not show:
 *  - Nothing downloads until the scene is about a screen away; then every
 *    fourth image first, so there is always one close to the right one.
 *  - One set per shape of screen: 1600x900 (0.9 MB) or 880x970 (0.8 MB).
 *  - The last image (next/image) lies under the canvas: it is what shows
 *    under reduced motion, with Save-Data, without JavaScript, and until
 *    the first image has arrived.
 *  - The position goes to a CSS variable and the canvas, not to React
 *    state: scrolling renders nothing.
 *
 * Folder names carry a content hash: public/ is immutable for a year.
 */
const COUNT = 48;
const SET = {
  wide: { dir: "/showcase/scene/aligner-wide.f9d77ad3", width: 1600, height: 900 },
  tall: { dir: "/showcase/scene/aligner-tall.5c9c6f6c", width: 880, height: 970 },
} as const;
const STILL = {
  wide: { src: "/showcase/patient/aligner-in-case.1757deb6.webp", width: 1920, height: 1080 },
  tall: { src: "/showcase/patient/aligner-in-case-tall.798bc018.webp", width: 980, height: 1080 },
} as const;
const PORTRAIT = "(orientation: portrait)";

/** Where in the scroll each word arrives, and from which side. */
const WORD_AT = [0.36, 0.52, 0.68] as const;

export function ProductScene({ alt, words }: { alt: string; words: readonly string[] }) {
  const track = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const box = track.current;
    const board = canvas.current;
    const pen = board?.getContext("2d", { alpha: false });
    if (!box || !board || !pen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

    const portrait = window.matchMedia(PORTRAIT);
    let images: HTMLImageElement[] = [];
    let drawn = -1;
    let progress = 0;
    let frame = 0;
    let near = false;

    const ready = (i: number) => Boolean(images[i]?.complete && images[i].naturalWidth);

    const draw = () => {
      // The nearest image already here: an earlier one, else a later one.
      const want = Math.round(progress * (COUNT - 1));
      let i = want;
      while (i >= 0 && !ready(i)) i -= 1;
      if (i < 0) for (i = want; i < COUNT && !ready(i); ) i += 1;
      if (i === drawn || i >= COUNT) return;
      pen.drawImage(images[i], 0, 0, board.width, board.height);
      drawn = i;
      board.dataset.ready = "true";
    };

    const measure = () => {
      frame = 0;
      const stage = board.closest<HTMLElement>(".sc-scene-stage");
      if (!stage) return;
      const rect = box.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      const travel = rect.height - stage.offsetHeight;
      // Starts while the stage is still arriving, and rests at the end.
      const lead = window.innerHeight * 0.35;
      const raw = (top - rect.top + lead) / (travel * 0.88 + lead);
      progress = Math.max(0, Math.min(1, raw));
      box.style.setProperty("--p", progress.toFixed(4));
      if (images.length) draw();
    };
    const onScroll = () => {
      if (near && !frame) frame = requestAnimationFrame(measure);
    };

    const load = () => {
      if (images.length || connection?.saveData) return;
      const set = portrait.matches ? SET.tall : SET.wide;
      board.width = set.width;
      board.height = set.height;
      images = Array.from({ length: COUNT }, () => new window.Image());
      const order = [0, 1, 2, 3].flatMap((shift) =>
        Array.from({ length: COUNT / 4 }, (_, i) => i * 4 + [0, 2, 1, 3][shift]),
      );
      for (const i of order) {
        images[i].decoding = "async";
        images[i].onload = onScroll;
        images[i].src = `${set.dir}/${String(i).padStart(2, "0")}.webp`;
      }
    };
    const onTurn = () => {
      images = [];
      drawn = -1;
      if (near) load();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        near = Boolean(entry?.isIntersecting);
        if (!near) return;
        load();
        measure();
      },
      { rootMargin: "100% 0px" },
    );
    measure();
    io.observe(box);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    portrait.addEventListener("change", onTurn);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      portrait.removeEventListener("change", onTurn);
    };
  }, []);

  const common = { alt, sizes: "100vw", quality: 85 };
  const {
    props: { srcSet: wideSrcSet },
  } = getImageProps({ ...common, ...STILL.wide });
  const {
    props: { srcSet: tallSrcSet, ...img },
  } = getImageProps({ ...common, ...STILL.tall });

  return (
    <div ref={track} data-section-tone="dark" className="sc-scene sc-open sc-under bg-[#0c0c0c] text-[var(--sc-white)]">
      <div className="sc-scene-stage flex h-[calc(100svh-var(--sc-header))] min-h-[24rem] flex-col">
        {/* The floor of the picture fades into the section: the words stand
            under the product, never over it. On a tall phone the picture stops
            at 1.28 times its width, so both ends of the aligner stay in view. */}
        <div className="flex min-h-0 flex-1 items-center">
          <div className="relative h-full w-full overflow-clip [mask-image:linear-gradient(180deg,#000_80%,transparent)] portrait:max-h-[128vw] portrait:[mask-image:linear-gradient(180deg,transparent,#000_16%,#000_80%,transparent)]">
            <picture>
              <source media={PORTRAIT} srcSet={tallSrcSet} />
              <source srcSet={wideSrcSet} />
              {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from getImageProps */}
              <img {...img} className="absolute inset-0 h-full w-full object-cover" />
            </picture>
            <canvas
              ref={canvas}
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-0 data-[ready=true]:opacity-100"
            />
          </div>
        </div>
        <ul className="mx-auto grid w-full max-w-[1240px] list-none grid-cols-3 items-baseline gap-3 px-5 pb-[clamp(2.5rem,9svh,5.5rem)] pt-3 text-center sm:px-10">
          {words.map((word, i) => (
            <li
              key={i}
              className="sc-scene-word sc-serif text-[clamp(1.0625rem,2.6vw,2.4rem)] leading-tight"
              style={{ "--at": WORD_AT[i] ?? 0.7, "--side": i % 2 ? 1 : -1 } as CSSProperties}
            >
              {word}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

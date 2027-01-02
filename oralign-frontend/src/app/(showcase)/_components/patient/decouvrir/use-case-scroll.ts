"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { TOTAL, clamp, seenAt, stepAt, steps } from "../../../_lib/case-timeline";
import { PLAYS } from "../../../_lib/scene-condition";

/** The least time a photo keeps the screen, in ms (--t-move of a quick step). */
const DWELL = 640;
/** Further behind than this, the photos in between are left out. */
const BEHIND = 3;

/**
 * "wait"   the first photo has not been reached yet: still "before"
 * "calm"   the photo stays: it glides in, then the line takes its time
 * "quick"  the scroll is already further: it glides in and uncovers at once
 */
export type Pace = "wait" | "calm" | "quick";
type View = { step: number; pace: Pace };

/**
 * The scroll chooses the photo, time moves it. Scrolling straight through
 * plays the photos one after the other, none of them cut short; where the
 * scroll stops, the last one comes to rest on its "after". The page itself
 * always scrolls at its own speed.
 *
 * Only the thin lines ([data-seen=c], --seen) follow the scroll pixel by
 * pixel. Everything else is a state the CSS animates (.sc-cases).
 */
export function useCaseScroll(track: RefObject<HTMLDivElement | null>, stage: RefObject<HTMLDivElement | null>) {
  const [view, setView] = useState<View>({ step: 0, pace: "wait" });
  const [near, setNear] = useState(false);
  const engine = useRef<{ show: (step: number) => void; leave: (next: HTMLElement | null) => boolean } | null>(null);

  useEffect(() => {
    const box = track.current;
    const pin = stage.current;
    if (!box || !pin) return;

    const plays = window.matchMedia(PLAYS);
    const lines = [...box.querySelectorAll<HTMLElement>("[data-seen]")];
    let shown = 0;
    let target = 0;
    let begun = false;
    let changed = 0;
    let timer = 0;
    let frame = 0;
    let thaw = 0;
    let frozen = false;
    let lastY = window.scrollY;

    const measure = () => {
      const rect = box.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      return { passed: top - rect.top, travel: rect.height - pin.offsetHeight };
    };

    const put = (step: number, pace: Pace) => {
      shown = step;
      changed = performance.now();
      setView({ step, pace });
    };
    const advance = () => {
      timer = 0;
      if (frozen || shown === target) return;
      const way = Math.sign(target - shown);
      const gap = Math.abs(target - shown);
      const step = gap > BEHIND ? target - way * (BEHIND - 1) : shown + way;
      put(step, step === target ? "calm" : "quick");
      if (step !== target) timer = window.setTimeout(advance, DWELL);
    };

    const read = () => {
      frame = 0;
      if (!plays.matches || frozen) return;
      const { passed, travel } = measure();
      const d = clamp(passed / travel) * TOTAL;
      for (const el of lines) el.style.setProperty("--seen", seenAt(d, Number(el.dataset.seen)).toFixed(4));
      target = stepAt(d);
      if (!begun && passed > -0.45 * window.innerHeight) {
        begun = true;
        if (target === shown) put(shown, "calm");
      }
      if (target !== shown && !timer) {
        timer = window.setTimeout(advance, Math.max(0, changed + DWELL - performance.now()));
      }
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) > 2) pin.dataset.up = String(y < lastY);
      lastY = y;
      ask();
    };

    const release = () => {
      window.clearTimeout(thaw);
      frozen = false;
      ask();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(box);
    ask();

    engine.current = {
      show(step) {
        window.clearTimeout(timer);
        timer = 0;
        begun = true;
        target = step;
        put(step, "calm");
        if (!plays.matches) return;
        frozen = false;
        const { passed, travel } = measure();
        const to = ((steps[step].start + steps[step].len * 0.3) / TOTAL) * travel;
        window.scrollTo({ top: window.scrollY - passed + to, behavior: "instant" });
      },
      // The photo stays as it is, the page jumps to the end of the track
      // behind it, then glides on: nobody sees the cases race past.
      leave(next) {
        const up = pin.dataset.up === "true";
        const to = up ? box.closest("section") : next;
        if (!plays.matches || !to) return false;
        const { passed, travel } = measure();
        frozen = true;
        window.scrollTo({ top: window.scrollY - passed + (up ? 0 : travel), behavior: "instant" });
        requestAnimationFrame(() => to.scrollIntoView({ behavior: "smooth", block: "start" }));
        window.clearTimeout(thaw);
        thaw = window.setTimeout(release, 1800);
        return true;
      },
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", ask);
    plays.addEventListener("change", ask);
    return () => {
      engine.current = null;
      io.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(thaw);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", ask);
      plays.removeEventListener("change", ask);
    };
  }, [track, stage]);

  return {
    view,
    near,
    show: useCallback((step: number) => engine.current?.show(step), []),
    leave: useCallback((next: HTMLElement | null) => engine.current?.leave(next) ?? false, []),
  };
}

"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { PLAYS } from "../../_lib/scene-condition";

/** The track, in svh: from one photo to the next, and the time the first
 *  and the last ones are kept. The height of .sc-rail::after is their sum
 *  (RAILS, showcase.css): change them together. */
const STEP = 46;
const FIRST = 8;
const LAST = 12;
/** Once the scroll has gone this far towards a photo, it is the one to rest on. */
const ENOUGH = 0.22;
/** One scroll brings one photo: a photo that has just come in stays until
 *  the same scroll is this far beyond it. */
const HOLD = 0.55;
/** A drift too small to be a move. */
const SLACK = 0.15;
/** Without a scroll for this long, in ms, the row comes to rest. */
const STILL = 140;
/** How softly the row follows, in ms: more is softer. */
const SOFT = 105;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** From one photo to the next, 0 to 1: slow at both ends. */
const ease = (f: number) => 0.35 * f + 0.65 * f * f * f * (f * (f * 6 - 15) + 10);
/** How far the row has gone after `g` photos' worth of scroll from rest. */
const along = (g: number) => {
  if (g <= 0) return 0;
  const whole = Math.floor(g);
  const f = g - whole;
  if (!whole) return ease(f);
  return whole + (f < HOLD ? 0 : ease((f - HOLD) / (1 - HOLD)));
};

/** How many places photo `i` is from the middle, when photo `x` is there. */
export const placeOf = (i: number, x: number, count: number, loop: boolean) => {
  const p = i - x;
  return loop ? ((((p + count / 2) % count) + count) % count) - count / 2 : p;
};

/**
 * A row of photos played by the page's own scroll (RAILS, showcase.css).
 * The stage stays on screen while its track goes by; the row follows the
 * scroll, one photo for one scroll, and wherever the scroll stops it
 * comes to rest with one photo in the middle. It never goes against the scroll, and the page is never
 * held or pushed.
 *
 * Writes --p on each [data-stop] (places from the middle, towards the
 * right), --x on the track (which photo is in the middle) and the
 * data-state of each [data-stop] and [data-dot].
 *
 * `side` is where the next photo waits: 1 on the right, -1 on the left.
 * `loop`: the last photo stands on the other side of the first one.
 */
export function useRailScroll(track: RefObject<HTMLDivElement | null>, count: number, side: 1 | -1, loop: boolean) {
  const [near, setNear] = useState(false);
  const engine = useRef<((i: number) => void) | null>(null);
  const middle = useRef(0);

  useEffect(() => {
    const box = track.current;
    const stage = box?.querySelector<HTMLElement>(".sc-rail-stage");
    const head = box?.querySelector<HTMLElement>(".sc-rail-head");
    const body = box?.querySelector<HTMLElement>(".sc-rail-body");
    if (!box || !stage || !head || !body) return;

    const plays = window.matchMedia(PLAYS);
    const stops = [...box.querySelectorAll<HTMLElement>("[data-stop]")];
    const dots = [...box.querySelectorAll<HTMLElement>("[data-dot]")];
    const end = count - 1;
    const length = end * STEP + FIRST + LAST;
    let live = false;
    let d = 0;
    let down = true;
    let from = 0; // the photo it last came to rest on
    let target = 0;
    let halfway = 0; // the follower the row itself follows: no jerk at the start
    let x = 0;
    let frame = 0;
    let time = 0;
    let asked = 0;
    let rest = 0;

    const paint = () => {
      stops.forEach((el, i) => el.style.setProperty("--p", (side * placeOf(i, x, count, loop)).toFixed(4)));
      box.style.setProperty("--x", x.toFixed(4));
      const now = Math.round(x);
      if (now === middle.current && stops[now].dataset.state === "on") return;
      middle.current = now;
      const mark = (el: HTMLElement, i: number) => (el.dataset.state = i < now ? "past" : i > now ? "next" : "on");
      stops.forEach(mark);
      dots.forEach((el, i) => {
        mark(el, i);
        if (i === now) el.setAttribute("aria-current", "step");
        else el.removeAttribute("aria-current");
      });
    };

    const tick = (t: number) => {
      const k = 1 - Math.exp(-Math.min(50, t - time) / SOFT);
      time = t;
      halfway += (target - halfway) * k;
      x += (halfway - x) * k;
      const there = Math.abs(target - x) < 0.0015 && Math.abs(target - halfway) < 0.0015;
      if (there) x = halfway = target;
      paint();
      frame = there ? 0 : requestAnimationFrame(tick);
    };
    const run = () => {
      if (frame) return;
      time = performance.now();
      frame = requestAnimationFrame(tick);
    };

    // On a small phone the heading scrolls away and only the row is held.
    const measure = () => {
      const free = getComputedStyle(stage).display === "contents";
      const pin = free ? body : stage;
      const before = free ? head.offsetHeight : 0;
      const rect = box.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      return { passed: top - rect.top - before, travel: rect.height - before - pin.offsetHeight };
    };
    const settle = () => {
      const g = down ? d - from : from - d;
      const steps = g < ENOUGH ? 0 : Math.max(1, Math.floor(g + 1 - HOLD));
      target = down ? Math.max(from + steps, Math.ceil(target - SLACK)) : Math.min(from - steps, Math.floor(target + SLACK));
      from = target = clamp(target, 0, end);
      run();
    };
    const read = (jump = false) => {
      asked = 0;
      if (!plays.matches) return;
      const { passed, travel } = measure();
      const last = d;
      d = clamp(((passed / travel) * length - FIRST) / STEP, 0, end);
      if (jump) {
        // A phone's address bar coming or going also lands here: the
        // photo being looked at stays, unless the page is elsewhere.
        if (Math.abs(d - from) < 1 && Math.abs(d - target) < 1) return;
        window.clearTimeout(rest);
        from = x = halfway = target = Math.round(d);
        paint();
        return;
      }
      if (d === last) return;
      if (d > last !== down) {
        down = d > last;
        from = down ? Math.floor(x + SLACK) : Math.ceil(x - SLACK);
        target = x;
      }
      target = down ? Math.max(target, from + along(d - from)) : Math.min(target, from - along(from - d));
      run();
    };
    const ask = () => {
      if (!live) return;
      window.clearTimeout(rest);
      rest = window.setTimeout(settle, STILL);
      if (!asked) asked = requestAnimationFrame(() => read());
    };
    const replace = () => read(true);

    // Far from the screen it only takes its place, without a show.
    const io = new IntersectionObserver(
      ([entry]) => {
        live = entry.isIntersecting;
        if (live) setNear(true);
        read(true);
      },
      { rootMargin: "120% 0px" },
    );
    io.observe(box);

    engine.current = (i) => {
      if (!plays.matches || i < 0 || i > end) return;
      const { passed, travel } = measure();
      const to = ((FIRST + i * STEP) / length) * travel;
      window.scrollTo({ top: window.scrollY - passed + to, behavior: "smooth" });
    };

    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", replace);
    plays.addEventListener("change", replace);
    return () => {
      engine.current = null;
      io.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(asked);
      window.clearTimeout(rest);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", replace);
      plays.removeEventListener("change", replace);
    };
  }, [track, count, side, loop]);

  /** Brings photo `i` to the middle by scrolling the page to its place. */
  const go = useCallback((i: number) => engine.current?.(i), []);
  /** A sideways flick of the finger: the photo on that side comes in. */
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = touch.current;
      touch.current = null;
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x;
      if (Math.abs(dx) < 36 || Math.abs(dx) < 1.5 * Math.abs(e.changedTouches[0].clientY - start.y)) return;
      go(middle.current - side * Math.sign(dx));
    },
  };
  return { near, go, swipe };
}

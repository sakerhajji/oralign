"use client";

import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Phones and tablets: the page's one action, always at the thumb. Desktop
 * keeps it in the sticky header.
 *
 * It rests (slides out) on the page's first screen, and while a
 * `data-cta-rest` block or the footer is visible: those carry the same
 * action already.
 * Hidden in the server HTML, so it never flashes over the hero.
 */
export function StickyCta({
  href,
  title,
  hint,
  icon: Icon,
}: {
  href: string;
  title: string;
  hint?: string;
  icon: LucideIcon;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const blocks = [...document.querySelectorAll("[data-cta-rest], #footer")];
    if (blocks.length === 0 || !("IntersectionObserver" in window)) return;
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      setShown(onScreen.size === 0);
    });
    blocks.forEach((block) => observer.observe(block));
    return () => observer.disconnect();
    // The hint and the cities section come from the same request when the
    // directory was read in the browser: look for the blocks again then.
  }, [hint]);

  return (
    <>
      <span aria-hidden="true" data-cta-rest className="pointer-events-none absolute left-0 top-0 h-[70svh] w-px" />
      <div
        inert={!shown}
        className={[
          "fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(242,245,239,0.18)] bg-[var(--sc-black)] text-[var(--sc-white)] transition-[translate,visibility] duration-500 ease-[var(--sc-ease)] motion-reduce:transition-none lg:hidden",
          shown ? "visible translate-y-0" : "invisible translate-y-full",
        ].join(" ")}
      >
        <Link
          href={href}
          className="mx-auto flex min-h-[3.75rem] max-w-[720px] items-center gap-4 px-5 pb-[env(safe-area-inset-bottom)] text-inherit no-underline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--sc-sun)] sm:px-10"
        >
          <Icon aria-hidden="true" className="size-5 shrink-0 text-[var(--sc-sun)]" strokeWidth={1.4} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[0.95rem]">{title}</span>
            {hint ? (
              <span className="mt-0.5 block truncate text-[0.76rem] text-[rgba(242,245,239,0.7)]">{hint}</span>
            ) : null}
          </span>
          <ArrowRight aria-hidden="true" className="size-5 shrink-0 rtl:rotate-180" strokeWidth={1.3} />
        </Link>
      </div>
    </>
  );
}

"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { NAV_ITEMS, PRO_NAV_ITEMS, type NavItem } from "../_lib/nav";
import { dict, type Lang } from "../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../_lib/i18n/lang-context";
import { MobileNav } from "./mobile-nav";
import { AudienceSwitch, useIsProPage } from "./audience-switch";
import { LangMenu } from "./lang-menu";
import { ScButton } from "./shared/sc-button";

// One bar for the whole public site, from edge to edge: who you are
// (patients | practitioners) beside the logo, the page's menu in the
// middle, the language and the one action at the end. The practitioners
// landing keeps the same bar with its own menu and action.
const FINDER_HREF = "/trouver-un-praticien";

/** What drops from an entry of the bar: shown on hover and keyboard focus. */
const PANEL =
  "invisible absolute top-full z-50 translate-y-1 pt-2 opacity-0 transition-all duration-300 ease-[var(--sc-ease)] group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100";

const HOME_LABEL: Record<Lang, string> = { fr: "ORALIGN, accueil", en: "ORALIGN, home", ar: "ORALIGN، الصفحة الرئيسية" };
const MENU_LABEL: Record<Lang, string> = { fr: "Menu", en: "Menu", ar: "القائمة" };

export function Header() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const isPro = useIsProPage(pathname);
  // The practitioners landing gets its own nav: the anchors of its sections.
  const navItems = isPro ? PRO_NAV_ITEMS : NAV_ITEMS;
  const navLabel = (key: string): string =>
    dict.nav[key as keyof typeof dict.nav]?.[lang] ?? key;

  // Anchor sections to observe on the CURRENT page = the `#hash` of any
  // dropdown child whose LOCALIZED route is the active pathname (on
  // /en we watch the same #oralign, #how-it-works, … ids).
  const sectionIds = (() => {
    const ids: string[] = [];
    for (const item of navItems) {
      const collect = (href: string) => {
        const localized = l(href);
        const i = localized.indexOf("#");
        if (i < 0) return;
        const route = localized.slice(0, i);
        if (route === "" || route === pathname) ids.push(localized.slice(i + 1));
      };
      collect(item.href);
      for (const child of item.children ?? []) collect(child.href);
    }
    return Array.from(new Set(ids));
  })();

  // The in-view section id, ignoring any value left over from a previous
  // page (a stale id won't be among the current page's sectionIds).
  const activeSection = active && sectionIds.includes(active) ? active : null;

  const at = (href: string) => {
    const [route, hash] = l(href).split("#");
    return { route, hash };
  };
  const entriesOf = (item: NavItem) => [item, ...(item.children ?? [])];

  // The section on screen belongs to one entry of the bar, and that entry
  // is the active one; otherwise it is the entry that holds the page.
  const sectionOwner = navItems.find((item) =>
    entriesOf(item).some(({ href }) => {
      const { route, hash } = at(href);
      return !!hash && route === pathname && hash === activeSection;
    }),
  );
  const isItemActive = (item: NavItem): boolean =>
    sectionOwner
      ? sectionOwner.id === item.id
      : entriesOf(item).some(({ href }) => {
          const { route, hash } = at(href);
          return !hash && route === pathname;
        });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Highlight the dropdown child whose section is currently in view.
  useEffect(() => {
    if (sectionIds.length === 0) return;
    const els = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;
    const onScreen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) onScreen.add(e.target.id);
          else onScreen.delete(e.target.id);
        }
        // The band is 5 % of the screen high: at most the seam of two
        // sections is in it, and the one coming in is the last added.
        setActive([...onScreen].at(-1) ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: [0, 0.2, 0.5, 1] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionIds.join(",")]);

  return (
    <header
      role="banner"
      className={[
        "sticky top-0 z-[300] w-full max-w-full bg-[var(--sc-white)] transition-shadow duration-300",
        scrolled
          ? "shadow-[0_1px_0_var(--sc-grey),0_8px_24px_-12px_rgba(10,10,10,0.10)]"
          : "border-b border-[var(--sc-grey)]",
      ].join(" ")}
    >
      <div className="relative flex h-16 items-center justify-between px-4 sm:h-[72px] sm:px-8 lg:grid lg:h-20 lg:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] lg:gap-x-6 xl:px-12 2xl:px-16">
        {/* Who you are. Phones: on the left, opposite the menu button. */}
        <div className="flex items-center lg:gap-7 xl:gap-9">
          {/* Centred on phones and tablets, first in the bar above. */}
          <Link
            href={l("/")}
            aria-label={HOME_LABEL[lang]}
            className="absolute left-1/2 top-1/2 flex shrink-0 -translate-x-1/2 -translate-y-1/2 items-center outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sc-black)] lg:static lg:translate-x-0 lg:translate-y-0"
          >
            <Image
              src="/mainlogo.svg"
              alt="ORALIGN"
              width={1240}
              height={880}
              sizes="(min-width: 1024px) 80px, 68px"
              className="h-12 w-auto lg:h-14"
            />
          </Link>
          <AudienceSwitch isPro={isPro} compact className="lg:hidden" />
          <AudienceSwitch isPro={isPro} className="hidden lg:block" />
        </div>

        <nav aria-label={MENU_LABEL[lang]} className="hidden lg:block">
          <ul className="flex list-none items-center gap-x-5 xl:gap-x-6 min-[90rem]:gap-x-8">
            {navItems.map((item) => {
              const isActive = isItemActive(item);
              const hasChildren = !!item.children?.length;
              return (
                <li key={item.id} className={`group relative ${item.wideOnly ? "max-xl:hidden" : ""}`}>
                  <Link
                    href={l(item.href)}
                    aria-current={isActive ? "true" : undefined}
                    aria-haspopup={hasChildren ? "true" : undefined}
                    className={[
                      "relative inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap text-[0.9375rem] no-underline transition-colors xl:text-[1rem]",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]",
                      // The same line as the audience switch, one language for « you are here ».
                      "after:absolute after:inset-x-0 after:bottom-2 after:h-0.5 after:origin-left after:bg-[var(--sc-sun)] after:transition-transform after:duration-500 after:ease-[var(--sc-ease)] rtl:after:origin-right",
                      isActive
                        ? "text-[var(--sc-black)]"
                        : "text-[rgba(25,25,25,0.72)] after:scale-x-0 hover:text-[var(--sc-black)]",
                    ].join(" ")}
                  >
                    {navLabel(item.labelKey)}
                    {hasChildren ? (
                      <ChevronDown
                        aria-hidden="true"
                        className="size-3.5 opacity-70 transition-transform duration-300 group-focus-within:rotate-180 group-hover:rotate-180"
                      />
                    ) : null}
                  </Link>
                  {hasChildren ? (
                    <div className={`${PANEL} -start-6`}>
                      <ul className="list-none bg-[var(--sc-white)] px-6 py-4 shadow-[0_24px_60px_-28px_rgba(10,10,10,0.4)]">
                        {(item.children ?? []).map((child) => {
                          const { route, hash } = at(child.href);
                          const here = route === pathname && (hash ? hash === activeSection : !sectionOwner);
                          return (
                            <li key={child.id}>
                              <Link
                                href={l(child.href)}
                                aria-current={here ? "true" : undefined}
                                className={[
                                  "flex min-h-11 items-center whitespace-nowrap text-[1rem] no-underline transition-colors hover:text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]",
                                  here ? "font-medium text-[var(--sc-black)]" : "text-[rgba(25,25,25,0.72)]",
                                ].join(" ")}
                              >
                                {navLabel(child.labelKey)}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center justify-end gap-6 xl:gap-8">
          <div className="hidden lg:block">
            <LangMenu panel={PANEL} />
          </div>
          <ScButton href={isPro ? "/signup" : l(FINDER_HREF)} width="fit" className="hidden! lg:inline-flex!">
            {isPro ? dict.nav.proSignup[lang] : dict.nav.findPractitionerCta[lang]}
          </ScButton>
          <MobileNav isPro={isPro} navItems={navItems} />
        </div>
      </div>
      {/* How far down the page: drawn by the scroll itself (showcase.css). */}
      <span aria-hidden="true" className="sc-progress pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-[var(--sc-sun)]" />
    </header>
  );
}

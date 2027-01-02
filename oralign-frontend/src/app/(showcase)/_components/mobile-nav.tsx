"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import type { NavItem } from "../_lib/nav";
import { dict, LANGS, type Lang } from "../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../_lib/i18n/lang-context";
import { LANG_NAMES, LangOption } from "./lang-menu";
import { ScButton } from "./shared/sc-button";

const FINDER_HREF = "/trouver-un-praticien";
const PRACTITIONER_SPACE_HREF = "/praticiens";

const WORDS: Record<Lang, { open: string; close: string; menu: string; home: string }> = {
  fr: { open: "Ouvrir le menu", close: "Fermer le menu", menu: "Menu", home: "ORALIGN, accueil" },
  en: { open: "Open the menu", close: "Close the menu", menu: "Menu", home: "ORALIGN, home" },
  ar: { open: "افتح القائمة", close: "أغلق القائمة", menu: "القائمة", home: "ORALIGN، الصفحة الرئيسية" },
};

/** One line of the phone menu, a page or a group that unfolds. */
const ENTRY =
  "sc-serif flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 text-start text-[1.375rem] leading-tight text-[var(--sc-black)] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]";

/**
 * The menu on phones and tablets: a full page, the four entries in large
 * type, the language, then the two actions at the thumb.
 */
export function MobileNav({ isPro, navItems }: { isPro: boolean; navItems: readonly NavItem[] }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const [open, setOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const navLabel = (key: string): string =>
    dict.nav[key as keyof typeof dict.nav]?.[lang] ?? key;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={open ? WORDS[lang].close : WORDS[lang].open}
          aria-expanded={open}
          className="-me-3 inline-flex size-11 cursor-pointer items-center justify-center text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)] lg:hidden"
        >
          <span aria-hidden="true" className="relative block h-3 w-5">
            <span
              className={[
                "absolute inset-x-0 h-px bg-current transition-all duration-300",
                open ? "top-1.5 rotate-45" : "top-0",
              ].join(" ")}
            />
            <span
              className={[
                "absolute inset-x-0 top-1.5 h-px bg-current transition-opacity duration-200",
                open ? "opacity-0" : "opacity-100",
              ].join(" ")}
            />
            <span
              className={[
                "absolute inset-x-0 h-px bg-current transition-all duration-300",
                open ? "top-1.5 -rotate-45" : "top-3",
              ].join(" ")}
            />
          </span>
        </button>
      </SheetTrigger>

      {/* data-theme on the sheet content guarantees CSS variables resolve
          inside the Radix portal that mounts under <body>. */}
      <SheetContent
        side="right"
        showCloseButton={false}
        data-theme="showcase"
        dir={lang === "ar" ? "rtl" : "ltr"}
        aria-describedby={undefined}
        className="inset-0 z-[400] h-[100dvh] w-[100dvw] max-w-[100dvw] gap-0 overflow-x-hidden overflow-y-auto overscroll-contain border-0 bg-[var(--sc-white)] p-0 text-[var(--sc-black)] sm:max-w-none"
      >
        {/* The same bar as the page under it, so the logo does not move. */}
        <SheetHeader className="relative flex h-16 shrink-0 flex-row items-center justify-end border-b border-[var(--sc-grey)] p-0 px-4 sm:h-[72px] sm:px-8">
          <SheetTitle className="sr-only">{WORDS[lang].menu}</SheetTitle>
          <SheetClose asChild>
            <Link
              href={l("/")}
              aria-label={WORDS[lang].home}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 no-underline"
            >
              <Image src="/mainlogo.svg" alt="ORALIGN" width={1240} height={880} className="h-12 w-auto" />
            </Link>
          </SheetClose>
          <SheetClose
            aria-label={WORDS[lang].close}
            className="-me-3 inline-flex size-11 cursor-pointer items-center justify-center text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]"
          >
            <X size={26} strokeWidth={1.3} aria-hidden="true" />
          </SheetClose>
        </SheetHeader>

        <nav
          aria-label={WORDS[lang].menu}
          className="flex grow flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 sm:px-10"
        >
          <ul className="list-none">
            {navItems.map((item) => {
              if (!item.children?.length) {
                return (
                  <li key={item.id} className="border-b border-[rgba(25,25,25,0.14)]">
                    <SheetClose asChild>
                      <Link href={l(item.href)} className={ENTRY}>
                        {navLabel(item.labelKey)}
                      </Link>
                    </SheetClose>
                  </li>
                );
              }

              const isOpen = openId === item.id;
              return (
                <li key={item.id} className="border-b border-[rgba(25,25,25,0.14)]">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    className={ENTRY}
                  >
                    {navLabel(item.labelKey)}
                    <ChevronDown
                      aria-hidden="true"
                      strokeWidth={1.4}
                      className={`size-5 shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {isOpen ? (
                    <ul className="list-none pb-4">
                      {item.children.map((child) => (
                        <li key={child.id}>
                          <SheetClose asChild>
                            <Link
                              href={l(child.href)}
                              className="flex min-h-11 items-center text-[1.0625rem] leading-snug text-[rgba(25,25,25,0.78)] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]"
                            >
                              {navLabel(child.labelKey)}
                            </Link>
                          </SheetClose>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <ul className="mt-5 flex list-none gap-7">
            {LANGS.map((code) => (
              <li key={code}>
                <LangOption
                  code={code}
                  className={[
                    "inline-flex min-h-11 cursor-pointer items-center text-[1rem] no-underline underline-offset-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]",
                    code === lang
                      ? "text-[var(--sc-black)] underline! decoration-[var(--sc-sun)] decoration-2"
                      : "text-[rgba(25,25,25,0.72)]",
                  ].join(" ")}
                >
                  {LANG_NAMES[code]}
                </LangOption>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex flex-col gap-3 pt-8">
            <ScButton href={isPro ? "/signup" : l(FINDER_HREF)} width="full" onClick={() => setOpen(false)}>
              {isPro ? dict.nav.proSignup[lang] : dict.nav.findPractitionerCta[lang]}
            </ScButton>
            <ScButton
              href={isPro ? "/login" : l(PRACTITIONER_SPACE_HREF)}
              tone="line"
              width="full"
              onClick={() => setOpen(false)}
            >
              {isPro ? dict.nav.proLogin[lang] : dict.nav.practitionerSpace[lang]}
            </ScButton>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

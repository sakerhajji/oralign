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
import {
  useLocalizedHref,
  useLocalizedSibling,
  useShowcaseLang,
} from "../_lib/i18n/lang-context";

const FINDER_HREF = "/trouver-un-praticien";
const PRACTITIONER_SPACE_HREF = "/praticiens";

export function MobileNav({ isPro, navItems }: { isPro: boolean; navItems: readonly NavItem[] }) {
  const { lang, setLang } = useShowcaseLang();
  const l = useLocalizedHref();
  const siblingFor = useLocalizedSibling();
  const [open, setOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const navLabel = (key: string): string =>
    dict.nav[key as keyof typeof dict.nav]?.[lang] ?? key;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="inline-flex h-11 w-11 items-center justify-center text-[var(--sc-black)] lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]"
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
        className="inset-0 z-[60] h-[100dvh] w-[100dvw] max-w-[100dvw] gap-0 overflow-x-hidden overflow-y-auto border-l-0 bg-[var(--sc-white)] p-0 text-[var(--sc-black)] sm:max-w-none"
      >
        <SheetHeader className="grid grid-cols-[44px_1fr_44px] items-center gap-3 border-b border-[var(--sc-grey)] px-5 py-4">
          <span aria-hidden="true" />
          <SheetTitle className="sr-only">ORALIGN menu</SheetTitle>
          <Link href={l("/")} aria-label="Oralign home" className="col-start-2 mx-auto flex items-center justify-center no-underline">
            <Image
              src="/mainlogo.svg"
              alt="Oralign"
              width={1240}
              height={880}
              className="h-11 w-auto"
            />
          </Link>
          <SheetClose
            aria-label="Close menu"
            className="col-start-3 inline-flex h-11 w-11 items-center justify-center justify-self-end text-[var(--sc-black)] transition-colors hover:text-[var(--sc-sun-deep)]"
          >
            <X size={26} strokeWidth={1.45} aria-hidden="true" />
          </SheetClose>
        </SheetHeader>

        <nav aria-label="Mobile" className="flex min-h-[calc(100dvh-76px)] flex-col px-5 pb-8 pt-6">
          <ul className="flex list-none flex-col border-t border-[var(--sc-grey)]">
            {navItems.map((item) => {
              const hasChildren = !!item.children?.length;

              if (!hasChildren) {
                return (
                  <li key={item.id}>
                    <SheetClose asChild>
                      <Link
                        href={l(item.href)}
                        className="group flex min-h-16 items-center justify-between gap-4 border-b border-[var(--sc-grey)] py-4 no-underline text-[var(--sc-text-dark)]/70 transition-colors hover:text-[var(--sc-black)]"
                      >
                        <span className="text-[0.98rem] font-medium leading-snug">
                          {navLabel(item.labelKey)}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-[var(--sc-sun-deep)] opacity-70 transition-all group-hover:translate-x-1 group-hover:opacity-100"
                        >
                          →
                        </span>
                      </Link>
                    </SheetClose>
                  </li>
                );
              }

              const isOpen = openId === item.id;
              return (
                <li key={item.id} className="border-b border-[var(--sc-grey)]">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    className="flex min-h-16 w-full items-center justify-between gap-4 py-4 text-left text-[var(--sc-text-dark)]/70 transition-colors hover:text-[var(--sc-black)]"
                  >
                    <span className="text-[0.98rem] font-medium leading-snug">
                      {navLabel(item.labelKey)}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={[
                        "h-4 w-4 shrink-0 text-[var(--sc-sun-deep)] transition-transform duration-200",
                        isOpen ? "rotate-180" : "",
                      ].join(" ")}
                    />
                  </button>
                  {isOpen ? (
                    <ul className="list-none pb-2">
                      {(item.children ?? []).map((child) => (
                        <li key={child.id}>
                          <SheetClose asChild>
                            <Link
                              href={l(child.href)}
                              className="flex min-h-12 items-center gap-3 py-2.5 ps-3 text-[0.9rem] leading-snug text-[var(--sc-text-mid)] no-underline transition-colors hover:text-[var(--sc-black)]"
                            >
                              <span
                                aria-hidden="true"
                                className="h-px w-4 shrink-0 bg-[var(--sc-sun-deep)]"
                              />
                              <span>{navLabel(child.labelKey)}</span>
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

          {/* Links to the page's sibling URL when it has one, so the three
              language trees are joined by crawlable links; a button only
              where there is no sibling (blog, legal). */}
          <div className="mt-7 grid grid-cols-3 border border-[var(--sc-grey)]">
            {LANGS.map((code: Lang) => {
              const active = code === lang;
              const sibling = siblingFor(code);
              const cls = [
                "flex h-12 items-center justify-center border-r border-[var(--sc-grey)] text-[0.8125rem] uppercase tracking-[0.12em] no-underline transition-colors last:border-r-0",
                active
                  ? "bg-[var(--sc-black)] text-[var(--sc-sun)]"
                  : "bg-transparent text-[var(--sc-text-mid)] hover:text-[var(--sc-black)]",
              ].join(" ");
              return sibling ? (
                <Link
                  key={code}
                  href={sibling}
                  hrefLang={code}
                  lang={code}
                  onClick={() => setLang(code)}
                  aria-current={active ? "true" : undefined}
                  className={cls}
                >
                  {code}
                </Link>
              ) : (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={active}
                  className={cls}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <div className="mt-auto flex flex-col gap-3 pt-8">
            <SheetClose asChild>
              <Link
                href={isPro ? "/signup" : l(FINDER_HREF)}
                className="block w-full bg-[var(--sc-sun)] px-5 py-4 text-center text-[0.875rem] font-bold uppercase tracking-[0.14em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-sun-2)]"
              >
                {isPro ? dict.nav.proSignup[lang] : dict.nav.findPractitionerCta[lang]}
              </Link>
            </SheetClose>
            <SheetClose asChild>
              <Link
                href={isPro ? "/login" : l(PRACTITIONER_SPACE_HREF)}
                className="block w-full border border-[var(--sc-black)] px-5 py-4 text-center text-[0.875rem] font-medium uppercase tracking-[0.14em] text-[var(--sc-black)] no-underline transition-colors hover:bg-[var(--sc-black)] hover:text-[var(--sc-white)]"
              >
                {isPro ? dict.nav.proLogin[lang] : dict.nav.practitionerSpace[lang]}
              </Link>
            </SheetClose>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

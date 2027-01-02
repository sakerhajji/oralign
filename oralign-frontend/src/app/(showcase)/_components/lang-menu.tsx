"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { LANGS, type Lang } from "../_lib/i18n/dict";
import { useLocalizedSibling, useShowcaseLang } from "../_lib/i18n/lang-context";

export const LANG_NAMES: Record<Lang, string> = { fr: "Français", en: "English", ar: "العربية" };

const CHOOSE: Record<Lang, string> = { fr: "Langue", en: "Language", ar: "اللغة" };

/**
 * One language: a LINK to the page's sibling URL when it has one (/en/…,
 * /ar/…), so the three trees are joined by crawlable links and not only
 * by hreflang; a page without a sibling (blog, legal) switches in place.
 * Both record the choice.
 */
export function LangOption({
  code,
  className,
  children,
}: {
  code: Lang;
  className: string;
  children: React.ReactNode;
}) {
  const { lang, setLang } = useShowcaseLang();
  const siblingFor = useLocalizedSibling();
  const sibling = siblingFor(code);
  const active = code === lang;
  return sibling ? (
    <Link
      href={sibling}
      hrefLang={code}
      lang={code}
      onClick={() => setLang(code)}
      aria-current={active ? "true" : undefined}
      className={className}
    >
      {children}
    </Link>
  ) : (
    <button type="button" lang={code} onClick={() => setLang(code)} aria-pressed={active} className={className}>
      {children}
    </button>
  );
}

/** The header's language switch on large screens: « FR », the rest on hover or focus. */
export function LangMenu({ panel }: { panel: string }) {
  const { lang } = useShowcaseLang();
  return (
    <div className="group relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-label={`${CHOOSE[lang]} : ${LANG_NAMES[lang]}`}
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[0.9375rem] text-[rgba(25,25,25,0.72)] transition-colors hover:text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)] xl:text-[1rem]"
      >
        {lang.toUpperCase()}
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 opacity-70 transition-transform duration-300 group-focus-within:rotate-180 group-hover:rotate-180"
        />
      </button>
      <div className={`${panel} end-0`}>
        <ul className="min-w-[10rem] list-none bg-[var(--sc-white)] px-6 py-4 shadow-[0_24px_60px_-28px_rgba(10,10,10,0.4)]">
          {LANGS.map((code) => (
            <li key={code}>
              <LangOption
                code={code}
                className={[
                  "flex min-h-11 w-full cursor-pointer items-center text-start text-[1rem] no-underline transition-colors hover:text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)]",
                  code === lang ? "font-medium text-[var(--sc-black)]" : "text-[rgba(25,25,25,0.72)]",
                ].join(" ")}
              >
                {LANG_NAMES[code]}
              </LangOption>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

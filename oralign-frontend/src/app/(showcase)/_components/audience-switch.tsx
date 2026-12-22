"use client";

import Link from "next/link";
import { dict } from "../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../_lib/i18n/lang-context";

export const PRACTITIONERS_HREF = "/praticiens";

/** True on the practitioners landing, in any language tree. */
export function useIsProPage(pathname: string): boolean {
  const l = useLocalizedHref();
  return pathname === l(PRACTITIONERS_HREF);
}

/**
 * « Patients | Praticiens »: the two audiences of the public site, one
 * tap apart from every page. Two links (not a toggle): each is a real
 * page a crawler follows. `compact` is the phone version (short labels)
 * that sits on the left of the header bar, opposite the menu button.
 */
export function AudienceSwitch({
  isPro,
  compact = false,
  className = "",
}: {
  isPro: boolean;
  compact?: boolean;
  className?: string;
}) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const items = [
    {
      key: "patients",
      href: l("/"),
      label: compact ? dict.nav.audiencePatientsShort[lang] : dict.nav.audiencePatients[lang],
      active: !isPro,
    },
    {
      key: "pros",
      href: l(PRACTITIONERS_HREF),
      label: compact ? dict.nav.audienceProsShort[lang] : dict.nav.audiencePros[lang],
      active: isPro,
    },
  ];
  return (
    <nav aria-label={dict.nav.audience[lang]} className={className}>
      <ul className="flex list-none border border-[var(--sc-black)] p-0.5">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={item.active ? "true" : undefined}
              className={[
                "inline-flex items-center justify-center font-semibold uppercase no-underline transition-colors",
                compact
                  ? "min-h-9 px-2.5 text-[0.6rem] tracking-[0.12em]"
                  : "min-h-9 px-3 text-[0.64rem] tracking-[0.14em] xl:px-3.5 xl:text-[0.68rem]",
                item.active
                  ? "bg-[var(--sc-black)] text-[var(--sc-white)]"
                  : "text-[var(--sc-text-mid)] hover:text-[var(--sc-black)]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]",
              ].join(" ")}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

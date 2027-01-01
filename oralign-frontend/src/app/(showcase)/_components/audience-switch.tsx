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
      <ul className={`flex list-none items-center ${compact ? "gap-3.5" : "gap-4 xl:gap-5"}`}>
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={item.active ? "true" : undefined}
              className={[
                "relative inline-flex min-h-11 items-center no-underline transition-colors",
                compact ? "text-[0.8125rem] min-[360px]:text-[0.875rem]" : "text-[0.875rem] xl:text-[0.9375rem]",
                // The current audience: ink, with the amber line under it.
                "after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-left after:transition-transform after:duration-500 after:ease-[var(--sc-ease)] rtl:after:origin-right",
                item.active
                  ? "font-medium text-[var(--sc-black)] after:h-0.5 after:bg-[var(--sc-sun)]"
                  : "text-[rgba(25,25,25,0.66)] after:scale-x-0 after:bg-[var(--sc-black)] hover:text-[var(--sc-black)] hover:after:scale-x-100",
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

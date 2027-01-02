/**
 * Showcase navigation model.
 *
 * The public site is the PATIENT website: a few top-level entries open a
 * dropdown of `children`, the rest are plain links. An entry with no `children` is a plain link; one with `children`
 * opens a dropdown (desktop) / accordion (mobile).
 *
 * `labelKey` indexes `dict.nav` (resolved by the renderer, so this file
 * stays free of the i18n import). `href` is where the top-level click
 * lands — a route or a `route#section` anchor within a patient page.
 */
export type NavChild = {
  id: string;
  labelKey: string;
  href: string;
};

export type NavItem = {
  /** Left out of the bar between 1024 and 1280 px, where five do not fit. */
  wideOnly?: boolean;
  id: string;
  labelKey: string;
  href: string;
  children?: readonly NavChild[];
};

/**
 * Four entries, one question each: what is it, does it work, what does it
 * cost, how do I live with it. A new page goes under one of them; the bar
 * itself does not grow.
 */
export const PATIENT_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "discover",
    labelKey: "whyOralign",
    href: "/",
    children: [
      { id: "aligner", labelKey: "navAligner", href: "/#aligneur" },
      { id: "aligners-or-braces", labelKey: "navBraces", href: "/#aligneurs-ou-bagues" },
      { id: "how-it-works", labelKey: "howItWorks", href: "/#how-it-works" },
      // ORALIGN Prime, the act-early offer, is a block of this page.
      { id: "teens", labelKey: "navTeens", href: "/aligneurs-adolescents" },
    ],
  },
  {
    // Sections of the home. The stories lead to the form (/communaute).
    id: "results",
    labelKey: "results",
    href: "/#avant-apres",
    children: [
      { id: "before-after", labelKey: "beforeAfter", href: "/#avant-apres" },
      { id: "testimonials", labelKey: "temoignages", href: "/#temoignages" },
    ],
  },
  { id: "pricing", labelKey: "navPricing", href: "/prix" },
  {
    id: "guide",
    labelKey: "guide",
    href: "/guide",
    children: [
      // The parent of a dropdown is not a link on phones (it unfolds), so
      // its own page is listed too.
      { id: "wear-guide", labelKey: "navWear", href: "/guide" },
      { id: "comparison", labelKey: "navComparison", href: "/oralign-ou-invisalign" },
      { id: "blog", labelKey: "blogs", href: "/blog" },
    ],
  },
] as const;

/**
 * The practitioners landing (/praticiens) has its own nav: anchors of the
 * page's sections (ids in practitioner-landing.tsx), so a dentist is not
 * sent into the patient menu.
 */
export const PRO_NAV_ITEMS: readonly NavItem[] = [
  { id: "pro-monitoring", labelKey: "proMonitoring", href: "/praticiens#monitoring" },
  { id: "pro-reasons", labelKey: "proReasons", href: "/praticiens#raisons", wideOnly: true },
  { id: "pro-manufacturing", labelKey: "proManufacturing", href: "/praticiens#fabrication" },
  { id: "pro-practice", labelKey: "proPractice", href: "/praticiens#cabinet", wideOnly: true },
  { id: "pro-patients", labelKey: "proPatients", href: "/praticiens#nouveaux-patients" },
] as const;

/** The patient nav (every public page but the practitioners landing). */
export const NAV_ITEMS = PATIENT_NAV_ITEMS;

/** Kept for the Header/MobileNav call site. */
export function getShowcaseNavItems(): readonly NavItem[] {
  return PATIENT_NAV_ITEMS;
}

/**
 * Every in-page section id the nav points at (top-level + children),
 * from either a bare `#section` href or a `route#section` href — fed to
 * the Header's active-link IntersectionObserver.
 */
function hrefHash(href: string): string | null {
  const i = href.indexOf("#");
  return i >= 0 ? href.slice(i + 1) : null;
}

export function getNavSectionIds(items: readonly NavItem[]): string[] {
  const ids: string[] = [];
  for (const item of items) {
    const top = hrefHash(item.href);
    if (top) ids.push(top);
    for (const child of item.children ?? []) {
      const hash = hrefHash(child.href);
      if (hash) ids.push(hash);
    }
  }
  return Array.from(new Set(ids));
}

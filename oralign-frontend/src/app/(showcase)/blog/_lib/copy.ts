import type { Lang } from "../../_lib/i18n/dict";
import type { Localized } from "@/lib/types";

/** The blog's own small words (the page titles live in the shared dict). */
export const blogCopy = {
  home: { fr: "Accueil", en: "Home", ar: "الرئيسية" },
  blog: { fr: "Blog", en: "Blog", ar: "المدوّنة" },
  breadcrumb: { fr: "Fil d’Ariane", en: "Breadcrumb", ar: "مسار التصفح" },
  filters: { fr: "Filtrer les articles", en: "Filter articles", ar: "تصفية المقالات" },
  noMatch: {
    fr: "Aucun article ne correspond à cette recherche.",
    en: "No article matches this search.",
    ar: "لا يوجد مقال يطابق هذا البحث.",
  },
  source: { fr: "Référence {n}", en: "Reference {n}", ar: "المرجع {n}" },
  newTab: { fr: "nouvel onglet", en: "new tab", ar: "نافذة جديدة" },
  /** Articles are written in French and English only. */
  notInArabic: {
    fr: "",
    en: "",
    ar: "هذا المقال متوفّر بالفرنسية والإنجليزية.",
  },
} satisfies Record<string, Record<Lang, string>>;

/** The language an article is shown in: Arabic falls back to French. */
export function contentLang(lang: Lang): "fr" | "en" {
  return lang === "en" ? "en" : "fr";
}

/** A Localized value (or an old plain one) in the reader's language. */
export function pick<T>(
  value: Localized<T> | Partial<Localized<T>> | T | null | undefined,
  lang: Lang,
): T {
  if (value == null) return "" as unknown as T;
  if (typeof value !== "object" || Array.isArray(value)) return value as T;
  const bag = value as Partial<Localized<T>>;
  return (bag[contentLang(lang)] || bag.fr || bag.en || ("" as unknown as T)) as T;
}

const LOCALE: Record<Lang, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-TN" };

export function formatDate(iso: string | null, lang: Lang): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: "numeric",
    month: "long",
    year: "numeric",
    // The same day on the server and in the reader's browser.
    timeZone: "Africa/Tunis",
  }).format(date);
}

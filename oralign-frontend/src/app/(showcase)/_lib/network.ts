import type { PublicPractitioner } from "./finder";
import { cityKey, cityLabel, groupByCity } from "./practitioner-url";
import type { Lang } from "./i18n/dict";

/**
 * The partner network in two figures: how many practitioners are listed
 * on the public map, and in which cities. Always counted from the
 * directory itself, so the site never states a number that has aged.
 */
export type NetworkCity = { key: string; label: string; count: number };
export type Network = { total: number; cities: NetworkCity[] };

/** Null for an empty directory: "0 practitioners" is never worth saying. */
export function summarizeNetwork(practitioners: readonly PublicPractitioner[]): Network | null {
  if (practitioners.length === 0) return null;
  const cities = groupByCity(practitioners)
    .map((g) => ({ key: g.key, label: g.label, count: g.practitioners.length }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));
  return { total: practitioners.length, cities };
}

/** Large Tunisian cities, the ones patients search first. */
const MAIN_CITIES = [
  "Tunis",
  "Sfax",
  "Sousse",
  "Nabeul",
  "Bizerte",
  "Monastir",
  "Gabès",
  "Kairouan",
  "Hammamet",
  "Mahdia",
  "Gafsa",
  "Djerba",
] as const;

/** The first `max` large cities where no practitioner is listed yet. */
export function openCities(network: Network, lang: Lang, max = 6): string[] {
  const taken = new Set(network.cities.map((c) => c.key));
  return MAIN_CITIES.filter((city) => !taken.has(cityKey(city)))
    .slice(0, max)
    .map((city) => cityLabel(city, lang) ?? city);
}

const AR_PLURAL = new Intl.PluralRules("ar");

/** "6 villes" / "6 cities" / "6 مدن". */
export function cityCount(n: number, lang: Lang): string {
  if (lang === "fr") return n === 1 ? "1 ville" : `${n} villes`;
  if (lang === "en") return n === 1 ? "1 city" : `${n} cities`;
  switch (AR_PLURAL.select(n)) {
    case "one":
      return "مدينة واحدة";
    case "two":
      return "مدينتين";
    case "few":
      return `${n} مدن`;
    default:
      return `${n} مدينة`;
  }
}

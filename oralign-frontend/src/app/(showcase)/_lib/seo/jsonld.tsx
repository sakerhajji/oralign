import type { PageFaq } from "../page-faq";
import type { Lang } from "../i18n/dict";
import { MARKETING_PAGES, pathFor, type MarketingPageKey } from "./routes";
import { BRAND, SITE_NAME, SITE_URL, SOCIAL_PROFILES, absoluteUrl } from "./meta";
import type { LegalCompany } from "@/lib/legal/legal-content";
import type { DayOfWeek, PractitionerDetail, PublicPractitioner } from "../finder";
import { mediaUrl } from "../finder";
import { FINDER_PATH, cityLabel, cityPath, practitionerPath, type CityGroup } from "../practitioner-url";
import { guideCopy } from "../../guide/_components/guide-copy";
import { patientFaqCopy } from "../../_components/patient/decouvrir/patient-home-copy";

/**
 * Server-rendered JSON-LD. The previous implementation used next/script
 * with strategy="afterInteractive", which injects the block client-side
 * AFTER hydration — crawlers reading the HTML source (and any bot that
 * doesn't execute JS) never saw it. A plain inline <script> in an RSC
 * ships the markup in the initial HTML, which is the whole point.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // "<" escaped so user-influenced strings can never close the tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

const ORG_ID = `${SITE_URL}/#organization`;

/**
 * The publisher entity. Identity fields (address, phone, email, legal
 * name) come from the SAME admin-managed company record the legal pages
 * render — passing `company` keeps the structured data and the mentions
 * légales from ever disagreeing. It is optional so a caller without the
 * fetch still emits a valid node; every field is omitted when unknown,
 * because an empty string in JSON-LD is a validation error, not a blank.
 */
export function organizationLd(company?: LegalCompany | null) {
  const street = company?.address?.trim();
  const city = company?.city?.trim();
  const phone = company?.phone?.trim();
  const email = company?.email?.trim();
  const legalName = company?.companyName?.trim() || BRAND.legalName;

  return {
    "@context": "https://schema.org",
    "@type": "MedicalOrganization",
    "@id": ORG_ID,
    name: SITE_NAME,
    // Every spelling the brand is searched by, so the entity resolves
    // whichever one a person types.
    alternateName: ["ORALIGN", "ORALIGN®", BRAND.full, "Oralign Tunisie"],
    legalName,
    slogan: BRAND.claim.fr,
    url: SITE_URL,
    // Raster logo — Google's guidelines ask for a crawlable raster image.
    logo: `${SITE_URL}/icon-512.png`,
    image: `${SITE_URL}/icon-512.png`,
    description:
      "Aligneurs transparents ORALIGN® — conçus en Allemagne, fabriqués en Tunisie. Clear aligners designed in Germany, manufactured in Tunisia.",
    brand: {
      "@type": "Brand",
      name: "ORALIGN®",
      logo: `${SITE_URL}/icon-512.png`,
    },
    // The brand is operated by Aura Aligners — stating the link is what
    // separates this entity from the unrelated oralign.co.
    parentOrganization: { "@type": "Organization", name: BRAND.legalName },
    address: {
      "@type": "PostalAddress",
      ...(street ? { streetAddress: street } : {}),
      addressLocality: city || "Tunis",
      addressCountry: "TN",
    },
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(phone || email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            ...(phone ? { telephone: phone } : {}),
            ...(email ? { email } : {}),
            areaServed: "TN",
            availableLanguage: ["French", "Arabic", "English"],
          },
        }
      : {}),
    areaServed: { "@type": "Country", name: "Tunisia" },
    // Topics, not claims: what the entity is ABOUT, which is how search
    // engines and AI answers associate "ORALIGN" with clear aligners.
    knowsAbout: [
      "Clear aligners",
      "Invisible orthodontics",
      "Orthodontic aligner treatment",
      "Aligneurs transparents",
      "Orthodontie invisible",
      "تقويم الأسنان الشفاف",
    ],
    knowsLanguage: ["fr", "en", "ar"],
    // Empty until the official accounts exist — see SOCIAL_PROFILES.
    ...(SOCIAL_PROFILES.length > 0 ? { sameAs: [...SOCIAL_PROFILES] } : {}),
  };
}

export function webSiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "ORALIGN",
    url: SITE_URL,
    inLanguage: ["fr", "en", "ar"],
    publisher: { "@id": ORG_ID },
  };
}

const PROCEDURE_COPY: Record<
  Lang,
  { name: string; preparation: string; followup: string; howPerformed: string }
> = {
  fr: {
    name: "Traitement par aligneurs transparents ORALIGN®",
    preparation:
      "Consultation et empreinte 3D (scanner intra-oral) chez un praticien certifié ORALIGN®.",
    followup:
      "Suivi régulier par votre praticien. Port d'une contention à la fin du traitement.",
    howPerformed:
      "Port d'aligneurs transparents thermoformés, changés régulièrement selon le plan de traitement orthodontique validé par le praticien.",
  },
  en: {
    name: "ORALIGN® clear aligner treatment",
    preparation:
      "Consultation and 3D impression (intraoral scanner) with an ORALIGN®-certified practitioner.",
    followup:
      "Regular follow-up with your practitioner. A retainer is worn at the end of treatment.",
    howPerformed:
      "Thermoformed transparent aligners worn and changed on a schedule following the orthodontic treatment plan approved by the practitioner.",
  },
  ar: {
    name: "علاج تقويم الأسنان بمصففات ORALIGN® الشفافة",
    preparation:
      "استشارة وطبعة ثلاثية الأبعاد (ماسح ضوئي للأسنان) لدى طبيب معتمد من ORALIGN®.",
    followup: "متابعة منتظمة مع طبيبك، مع مثبّت أسنان في نهاية العلاج.",
    howPerformed:
      "ارتداء مصففات شفافة مصنوعة بالتشكيل الحراري، تُستبدل بانتظام وفق خطة العلاج التي يعتمدها الطبيب.",
  },
};

export function procedureLd(lang: Lang) {
  const c = PROCEDURE_COPY[lang];
  return {
    "@context": "https://schema.org",
    "@type": "MedicalProcedure",
    name: c.name,
    // No `procedureType`: schema.org expects a MedicalProcedureType
    // enumeration there and none of its members fits orthodontics —
    // an invalid value is worse for validators than an absent one.
    bodyLocation: "Teeth",
    preparation: c.preparation,
    followup: c.followup,
    howPerformed: c.howPerformed,
  };
}

/**
 * FAQPage markup derived from the FAQ the visitor actually SEES — the
 * patient items of the guide page's FaqSection (dict.faq.items). Google
 * requires the marked-up Q/A to be visible on the page, so this block
 * belongs on the guide pages (where FaqSection is mounted), never on
 * pages without visible FAQ content. Practitioner-tab items are omitted:
 * Radix only mounts the active tab, so they're absent from the HTML.
 */
/**
 * The directory page as a list of the practices it shows: an ItemList of
 * the profile URLs, so the page is read as a list of entities and each
 * profile gets one more crawlable path.
 */
export function practitionerListLd(
  practitioners: readonly PublicPractitioner[],
  lang: Lang,
  // A city page names its own list (the directory page is the default).
  list: { name: string; url: string } = {
    name: MARKETING_PAGES.finder[lang].title,
    url: absoluteUrl(FINDER_PATH[lang]),
  },
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: list.name,
    url: list.url,
    numberOfItems: practitioners.length,
    itemListElement: practitioners.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.clinicName || p.practitionerName,
      url: absoluteUrl(practitionerPath(p, lang)),
    })),
  };
}

export function faqLd(lang: Lang) {
  // The questions the guide page actually shows (guide-copy.ts), not the
  // dict.faq list of an unmounted section: FAQ markup must describe the
  // visible FAQ, or Google treats it as ineligible.
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guideCopy[lang].faq.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

const HOME_CRUMB: Record<Lang, string> = {
  fr: "Accueil",
  en: "Home",
  ar: "الرئيسية",
};

export function breadcrumbLd(key: MarketingPageKey, lang: Lang) {
  const items = [
    { name: HOME_CRUMB[lang], path: pathFor("home", lang) },
    ...(key === "home"
      ? []
      : [{ name: MARKETING_PAGES[key][lang].breadcrumb, path: pathFor(key, lang) }]),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * FAQPage for the four questions the home shows — the markup describes
 * what is visible on that page, nothing more.
 */
export function patientFaqLd(lang: Lang) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: patientFaqCopy.items.map((item) => ({
      "@type": "Question",
      name: item.q[lang],
      acceptedAnswer: { "@type": "Answer", text: item.a[lang] },
    })),
  };
}

/** FAQPage for a page whose questions live in _lib/page-faq.ts. */
export function pageFaqLd(faq: PageFaq, lang: Lang) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.items.map((item) => ({
      "@type": "Question",
      name: item.q[lang],
      acceptedAnswer: { "@type": "Answer", text: item.a[lang] },
    })),
  };
}

const DENTIST_SERVICE_COPY: Record<Lang, { name: string; description: string }> = {
  fr: {
    name: "Fabrication d'aligneurs dentaires pour praticiens",
    description:
      "Laboratoire orthodontique tunisien pour dentistes et orthodontistes : planification 3D du traitement, fabrication d'aligneurs transparents sur prescription et plateforme de suivi des commandes.",
  },
  en: {
    name: "Clear aligner manufacturing for dental professionals",
    description:
      "Tunisian orthodontic laboratory for dentists and orthodontists: 3D treatment planning, prescription clear aligner manufacturing and an online order-tracking platform.",
  },
  ar: {
    name: "تصنيع مصففات الأسنان لأطباء الأسنان",
    description:
      "مخبر تقويم أسنان تونسي لأطباء وأخصائيي تقويم الأسنان: تخطيط علاج ثلاثي الأبعاد، تصنيع مصففات شفافة بوصفة طبية ومنصة لمتابعة الطلبات.",
  },
};

/** Service schema for the B2B practitioners landing page. */
export function dentistServiceLd(lang: Lang) {
  const c = DENTIST_SERVICE_COPY[lang];
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: c.name,
    description: c.description,
    serviceType: "Orthodontic laboratory services",
    provider: { "@id": ORG_ID },
    areaServed: { "@type": "Country", name: "Tunisia" },
    audience: { "@type": "Audience", audienceType: "Dentists and orthodontists" },
    url: absoluteUrl(pathFor("practitioners", lang)),
  };
}

const SCHEMA_DAY: Record<DayOfWeek, string> = {
  monday: "https://schema.org/Monday",
  tuesday: "https://schema.org/Tuesday",
  wednesday: "https://schema.org/Wednesday",
  thursday: "https://schema.org/Thursday",
  friday: "https://schema.org/Friday",
  saturday: "https://schema.org/Saturday",
  sunday: "https://schema.org/Sunday",
};

/**
 * One partner practice as a schema.org Dentist, tied to the ORALIGN entity
 * with `memberOf` — the structured form of "a certified practitioner of the
 * ORALIGN network". Built only from what the practice published: no rating,
 * review or specialty is asserted, and absent facts are omitted (an empty
 * string is a validation error, not a blank).
 */
export function practitionerLd(p: PractitionerDetail, lang: Lang) {
  const url = absoluteUrl(practitionerPath(p, lang));
  // mediaUrl gives the site's proxied path; structured data wants it absolute.
  const media = mediaUrl(p.logoUrl) ?? mediaUrl(p.avatarUrl);
  const image = media?.startsWith("/") ? absoluteUrl(media) : media;
  const street = p.clinicAddress?.trim();
  const city = p.city?.trim();
  const phone = p.clinicPhone?.trim();
  const hours = (p.workingHours ?? [])
    .filter((w) => !w.isClosed && w.openTime && w.closeTime)
    .map((w) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: SCHEMA_DAY[w.dayOfWeek],
      opens: w.openTime.slice(0, 5),
      closes: w.closeTime.slice(0, 5),
    }));

  return {
    "@context": "https://schema.org",
    "@type": "Dentist",
    "@id": `${url}#practice`,
    name: p.clinicName?.trim() || p.practitionerName,
    url,
    ...(image ? { image } : {}),
    ...(phone ? { telephone: phone } : {}),
    address: {
      "@type": "PostalAddress",
      ...(street ? { streetAddress: street } : {}),
      ...(city ? { addressLocality: city } : {}),
      addressCountry: "TN",
    },
    ...(typeof p.latitude === "number" && typeof p.longitude === "number"
      ? { geo: { "@type": "GeoCoordinates", latitude: p.latitude, longitude: p.longitude } }
      : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    ...(city ? { areaServed: { "@type": "City", name: city } } : {}),
    memberOf: { "@id": ORG_ID },
  };
}

export function practitionerBreadcrumbLd(p: PractitionerDetail, lang: Lang) {
  const items = [
    { name: HOME_CRUMB[lang], path: pathFor("home", lang) },
    { name: MARKETING_PAGES.finder[lang].breadcrumb, path: FINDER_PATH[lang] },
    {
      name: [p.practitionerName, cityLabel(p.city, lang)].filter(Boolean).join(" — "),
      path: practitionerPath(p, lang),
    },
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Home › Directory › City, for a city landing page. */
export function cityBreadcrumbLd(group: CityGroup, lang: Lang) {
  const items = [
    { name: HOME_CRUMB[lang], path: pathFor("home", lang) },
    { name: MARKETING_PAGES.finder[lang].breadcrumb, path: FINDER_PATH[lang] },
    { name: cityLabel(group.label, lang) ?? group.label, path: cityPath(group.label, lang) },
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

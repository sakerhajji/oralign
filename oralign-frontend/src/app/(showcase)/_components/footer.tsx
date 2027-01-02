"use client";

import Link from "next/link";
import { dict } from "../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../_lib/i18n/lang-context";
import { dialablePhone, displayPhone } from "../_lib/contact-card";
import {
  companyFooterLinks,
  legalFooterLinks,
  type LegalCompany,
} from "@/lib/legal/legal-content";
import { CookiePreferencesLink } from "@/components/marketing/cookie-preferences-link";

type FooterLink = { label: string; href: string };

const MUTED = "text-[rgba(242,245,239,0.74)]";
const LINK = `${MUTED} no-underline transition-colors hover:text-[var(--sc-white)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]`;

/**
 * The foot of every public page, edge to edge like the header: the brand
 * and how to reach it, then the pages by reader (patients, practitioners)
 * and the company's own. The patient column is also the crawl path to the
 * pages people search for (price, comparison, teenagers, directory).
 * Société and legal labels come from the shared legal-content helpers.
 */
export function Footer({
  company,
  year,
}: {
  /** Billing settings, read by the server; missing values are not shown. */
  company?: Pick<LegalCompany, "phone" | "email" | "address" | "city"> | null;
  /** From the server, so the markup is the same on both sides of a new year. */
  year?: number;
}) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();

  const patientLinks: FooterLink[] = [
    { label: dict.nav.findPractitionerCta[lang], href: "/trouver-un-praticien" },
    { label: dict.footer.price[lang], href: "/prix" },
    { label: dict.nav.navWear[lang], href: "/guide" },
    { label: dict.nav.navComparison[lang], href: "/oralign-ou-invisalign" },
    { label: dict.footer.teens[lang], href: "/aligneurs-adolescents" },
    { label: dict.nav.temoignages[lang], href: "/communaute" },
    { label: dict.nav.blogs[lang], href: "/blog" },
  ];
  const practitionerLinks: FooterLink[] = [
    { label: dict.footer.partner[lang], href: "/praticiens" },
    { label: dict.footer.signup[lang], href: "/signup" },
    { label: dict.footer.login[lang], href: "/login" },
  ];

  const phone = company?.phone?.trim();
  const email = company?.email?.trim();
  const address = [company?.address?.trim(), company?.city?.trim()].filter(Boolean).join(", ");

  return (
    <footer
      id="footer"
      data-section-tone="dark"
      className="bg-[var(--sc-black)] px-5 pb-8 pt-16 text-[var(--sc-white)] sm:px-8 sm:pt-20 lg:pt-24 xl:px-12 2xl:px-16"
    >
      <div className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-[minmax(0,1.9fr)_repeat(4,minmax(0,1fr))] lg:gap-x-10">
        <div className="col-span-2 max-w-[24rem] lg:col-span-1">
          <Link
            href={l("/")}
            className="sc-serif inline-block text-[1.75rem] leading-none tracking-[0.22em] text-[var(--sc-white)] no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sc-sun)]"
          >
            ORALIGN
          </Link>
          <p className={`mt-6 text-pretty text-[1rem] leading-[1.7] ${MUTED}`}>{dict.footer.desc[lang]}</p>
          {phone || email || address ? (
            <address className="mt-5 flex flex-col items-start text-[1rem] not-italic leading-[1.6]">
              {phone ? (
                <a href={`tel:${dialablePhone(phone)}`} className={`inline-flex min-h-11 items-center lg:min-h-8 ${LINK}`}>
                  <bdi dir="ltr">{displayPhone(phone)}</bdi>
                </a>
              ) : null}
              {email ? (
                <a href={`mailto:${email}`} className={`inline-flex min-h-11 items-center break-all lg:min-h-8 ${LINK}`}>
                  {email}
                </a>
              ) : null}
              {address ? <span className={`mt-1 ${MUTED}`}>{address}</span> : null}
            </address>
          ) : null}
        </div>

        <Column title={dict.footer.patients[lang]} items={patientLinks} />
        <Column title={dict.footer.access[lang]} items={practitionerLinks} />
        <Column title={dict.footer.company[lang]} items={companyFooterLinks(lang)} />
        <Column title={dict.footer.legalCol[lang]} items={legalFooterLinks(lang)} />
      </div>

      <div className="mt-16 flex flex-col gap-x-8 gap-y-2 border-t border-[rgba(242,245,239,0.16)] pt-6 text-[0.875rem] sm:flex-row sm:flex-wrap sm:items-center">
        <p className={MUTED}>
          {year ? `© ${year} ` : "© "}
          {dict.footer.rights[lang]}
        </p>
        {/* The one brand formulation, identical to the Organization
            JSON-LD: a human-visible name search engines can match. */}
        <p className={MUTED}>{dict.brand.fullName[lang]}</p>
        <div className="flex items-center gap-7 sm:ms-auto">
          {/* Shown only while marketing tags wait on the visitor consent. */}
          <CookiePreferencesLink lang={lang} className={`min-h-11 cursor-pointer ${LINK}`} />
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 ${LINK}`}
          >
            {dict.footer.backToTop[lang]}
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
    </footer>
  );
}

function Column({ title, items }: { title: string; items: readonly FooterLink[] }) {
  const l = useLocalizedHref();
  return (
    <div>
      <h2 className="text-[1rem] text-[var(--sc-white)]">{title}</h2>
      <ul className="mt-2 list-none lg:mt-4">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={l(item.href)}
              className={`flex min-h-11 items-center py-1 text-[1rem] leading-[1.35] lg:min-h-9 ${LINK}`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

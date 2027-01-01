"use client";

import Link from "next/link";
import { dict } from "../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../_lib/i18n/lang-context";
import {
  companyFooterLinks,
  legalFooterLinks,
} from "@/lib/legal/legal-content";
import { CookiePreferencesLink } from "@/components/marketing/cookie-preferences-link";

type FooterLink = { label: string; href: string };

/**
 * Showcase footer. A brand block plus three navigation columns — Société,
 * Informations légales, Espace praticien. Labels + routes for the Société and
 * legal columns come from the shared legal-content helpers so they stay in
 * sync with the real pages; the Espace praticien column gathers the blog +
 * login entry points that previously floated loose beneath the columns.
 */
export function Footer() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();

  const companyLinks: FooterLink[] = companyFooterLinks(lang);
  const legalLinks: FooterLink[] = legalFooterLinks(lang);
  const accessLinks: FooterLink[] = [
    { label: dict.footer.partner[lang], href: "/praticiens" },
    { label: dict.nav.blogs[lang], href: "/blog" },
    { label: dict.footer.access[lang], href: "/login" },
  ];

  return (
    <footer
      id="footer"
      data-section-tone="dark"
      className="border-t border-[rgba(242,245,239,0.08)] bg-[var(--sc-black)] text-[var(--sc-white)]"
      style={{ padding: "76px 24px 40px" }}
    >
      <div className="mx-auto max-w-[1400px] lg:px-12">
        <div className="mb-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-[1.7fr_1fr_1fr_1fr]">
          {/* Brand */}
          <div className="max-w-[300px]">
            <Link
              href={l("/")}
              className="sc-serif inline-block text-[1.7rem] font-medium leading-none tracking-[0.22em] text-[var(--sc-white)] no-underline"
            >
              ORALIGN
            </Link>
            <span
              className="mt-4 block h-px w-10 bg-[var(--sc-sun)]"
              aria-hidden="true"
            />
            <p
              className="mt-4"
              style={{
                fontSize: "0.9375rem",
                lineHeight: 1.75,
                color: "rgba(242,245,239,0.74)",
              }}
            >
              {dict.footer.desc[lang]}
            </p>
          </div>

          <FCol title={dict.footer.company[lang]} items={companyLinks} />
          <FCol title={dict.footer.legalCol[lang]} items={legalLinks} />
          <FCol title={dict.footer.access[lang]} items={accessLinks} />
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-4 border-t border-[rgba(242,245,239,0.08)] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <p style={{ fontSize: "0.8125rem", color: "rgba(242,245,239,0.66)" }}>
              {dict.footer.rights[lang]}
            </p>
            <span
              className="hidden text-[rgba(242,245,239,0.2)] sm:inline"
              aria-hidden="true"
            >
              ·
            </span>
            <p style={{ fontSize: "0.8125rem", color: "var(--sc-sun)" }}>
              {dict.footer.sub[lang]}
            </p>
            <span
              className="hidden text-[rgba(242,245,239,0.2)] sm:inline"
              aria-hidden="true"
            >
              ·
            </span>
            {/* The one brand formulation, identical to the Organization
                JSON-LD — a human-visible name search engines can match. */}
            <p style={{ fontSize: "0.8125rem" }}>
              {dict.brand.fullName[lang]}
            </p>
          </div>

          <div className="flex items-center gap-6 self-start">
          {/* Shown only while marketing tags wait on the visitor consent. */}
          <CookiePreferencesLink
            lang={lang}
            className="min-h-11 text-[rgba(242,245,239,0.7)] underline-offset-4 transition-colors hover:text-[var(--sc-sun)] hover:underline sm:min-h-0"
            style={{ fontSize: "0.8125rem" }}
          />
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="group inline-flex min-h-11 items-center gap-2 text-[rgba(242,245,239,0.7)] sm:min-h-0 transition-colors hover:text-[var(--sc-sun)]"
            style={{
              fontSize: "0.8125rem",
            }}
          >
            {dict.footer.backToTop[lang]}
            <span
              className="transition-transform group-hover:-translate-y-0.5"
              aria-hidden="true"
            >
              ↑
            </span>
          </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FCol({ title, items }: { title: string; items: FooterLink[] }) {
  const l = useLocalizedHref();
  return (
    <div>
      <h4
        className="mb-4"
        style={{
          fontSize: "0.9375rem",
          fontWeight: 500,
          color: "var(--sc-white)",
        }}
      >
        {title}
      </h4>
      <ul className="flex list-none flex-col gap-2.5">
        {items.map((it) => (
          <li key={`${it.label}-${it.href}`}>
            <Link
              href={l(it.href)}
              className="text-[rgba(242,245,239,0.74)] no-underline transition-colors hover:text-[var(--sc-white)]"
              style={{ fontSize: "0.9375rem" }}
            >
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

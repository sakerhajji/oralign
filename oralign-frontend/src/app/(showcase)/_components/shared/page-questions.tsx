import Link from "next/link";
import { BlogAudience } from "@/lib/types";
import type { Lang } from "../../_lib/i18n/dict";
import { PAGE_FAQ, READ_NEXT, READ_NEXT_TITLE } from "../../_lib/page-faq";
import { hasLang, pathFor, type MarketingPageKey } from "../../_lib/seo/routes";
import { getPublishedPosts } from "../../blog/_lib/fetch";
import { BODY, H2, H3 } from "./editorial";
import { Reveal } from "./reveal";
import { RevealWords } from "./split-words";

/** The page's own questions, written like the ones of the home. */
export function PageQuestions({ page, lang }: { page: MarketingPageKey; lang: Lang }) {
  const faq = PAGE_FAQ[page];
  if (!faq) return null;
  return (
    <section
      id="questions"
      data-section-tone="light"
      aria-labelledby="questions-title"
      className="sc-seam overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto max-w-[1100px] px-5 py-20 sm:px-10 sm:py-28 lg:px-12">
        <Reveal variant="group" className="text-center">
          <RevealWords id="questions-title" className={H2} text={faq.title[lang]} />
        </Reveal>
        <Reveal variant="group">
          <dl className="sc-stagger mt-12 grid gap-x-16 border-t border-[rgba(25,25,25,0.16)] sm:mt-16 sm:grid-cols-2">
            {faq.items.map((item) => (
              <div key={item.q.fr} className="border-b border-[rgba(25,25,25,0.12)] py-7 sm:py-9">
                <dt className="sc-serif text-pretty text-[1.4rem] leading-[1.3] sm:text-[1.5rem]">{item.q[lang]}</dt>
                <dd className={`mt-2.5 ${BODY}`}>{item.a[lang]}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * « À lire aussi »: three pages that answer the next question, then the
 * latest articles for patients. Plain server links, so the pages people
 * search for also lead to each other for a crawler. The blog exists in
 * French and English; the Arabic pages list the French titles.
 */
export async function ReadNext({ page, lang }: { page: MarketingPageKey; lang: Lang }) {
  const pages = (READ_NEXT[page] ?? []).filter((link) => hasLang(link.key, lang));
  const { posts } = await getPublishedPosts({ audience: BlogAudience.PATIENT, limit: 3 });
  const blogLang = lang === "en" ? "en" : "fr";
  const links = [
    ...pages.map((link) => ({
      href: `${pathFor(link.key, lang)}${link.hash ?? ""}`,
      label: link.label[lang],
      lang: undefined as string | undefined,
    })),
    ...posts.map((post) => ({
      href: `/blog/${post.slug}`,
      label: post.title[blogLang] || post.title.fr || post.title.en,
      lang: lang === "ar" ? blogLang : undefined,
    })),
  ];
  if (links.length === 0) return null;
  return (
    <section
      data-section-tone="light"
      aria-labelledby="read-next-title"
      className="sc-seam overflow-clip bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto max-w-[1100px] px-5 py-20 sm:px-10 sm:py-24 lg:px-12">
        <h2 id="read-next-title" className={H3}>
          {READ_NEXT_TITLE[lang]}
        </h2>
        <ul className="mt-8 grid list-none gap-x-16 border-t border-[rgba(25,25,25,0.16)] sm:mt-10 sm:grid-cols-2">
          {links.map((link) => (
            <li key={link.href} className="border-b border-[rgba(25,25,25,0.12)]">
              <Link
                href={link.href}
                lang={link.lang}
                dir={link.lang ? "ltr" : undefined}
                className="flex min-h-16 items-center py-4 text-pretty text-[1.0625rem] leading-[1.45] text-[var(--sc-black)] no-underline underline-offset-[6px] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-black)] sm:text-[1.125rem]"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

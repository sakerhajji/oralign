import Link from "next/link";
import type { ReactNode } from "react";
import type { Lang } from "../../_lib/i18n/dict";
import { blogCopy } from "../_lib/copy";
import type { Reference } from "../_lib/references";

/**
 * A paragraph's text with its links and its source marks (the syntax is
 * described in _lib/references.ts). Everything is a React node: nothing an
 * author types is ever read as HTML.
 */
export function RichText({
  text,
  references,
  lang,
}: {
  text: string;
  references: ReadonlySet<number>;
  lang: Lang;
}) {
  return <>{parse(text, references, lang)}</>;
}

/** [label](address) — or [1, 2], with the space before it. */
const TOKEN = /\[([^\]\n]+)\]\(([^)\s]+)\)|\s*\[(\d{1,2}(?:,\s*\d{1,2})*)\]/g;

const INLINE_LINK =
  "text-[var(--sc-black)] underline decoration-[rgba(25,25,25,0.35)] decoration-1 underline-offset-4 transition-colors hover:decoration-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]";

function parse(text: string, references: ReadonlySet<number>, lang: Lang): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [all, label, address, marks] = match;
    const node = marks
      ? sourceMarks(marks, references, lang, match.index)
      : inlineLink(label, address, match.index);
    if (!node) continue; // not ours: it stays in the text as typed
    out.push(text.slice(last, match.index), node);
    last = match.index + all.length;
  }
  out.push(text.slice(last));
  return out;
}

function inlineLink(label: string, address: string, key: number): ReactNode {
  const href = safeHref(address);
  if (!href) return null;
  return href.startsWith("/") ? (
    <Link key={key} href={href} className={INLINE_LINK}>
      {label}
    </Link>
  ) : (
    <a key={key} href={href} target="_blank" rel="noopener noreferrer" className={INLINE_LINK}>
      {label}
    </a>
  );
}

function sourceMarks(
  marks: string,
  references: ReadonlySet<number>,
  lang: Lang,
  key: number,
): ReactNode {
  const numbers = marks.split(",").map(Number);
  if (!numbers.every((n) => references.has(n))) return null;
  return (
    <sup key={key} className="ms-0.5 whitespace-nowrap text-[0.75rem] leading-none">
      {numbers.map((n, i) => (
        <span key={n}>
          {i > 0 ? ", " : null}
          {/* The ring around the figure is what a thumb can hit. */}
          <a
            href={`#ref-${n}`}
            aria-label={blogCopy.source[lang].replace("{n}", String(n))}
            className="relative text-[var(--sc-sun-ink)] no-underline after:absolute after:-inset-x-2 after:-inset-y-3.5 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]"
          >
            {n}
          </a>
        </span>
      ))}
    </sup>
  );
}

/** The article's sources: small, calm, each one opening in a new tab. */
export function ReferenceList({ items, lang }: { items: Reference[]; lang: Lang }) {
  return (
    <ol className="list-none space-y-4">
      {items.map((item) => (
        <li
          key={item.n}
          id={`ref-${item.n}`}
          className="grid scroll-mt-28 grid-cols-[1.75rem_1fr] text-[0.875rem] leading-[1.6] text-[rgba(25,25,25,0.72)] target:text-[var(--sc-black)]"
        >
          <span className="tabular-nums text-[var(--sc-sun-ink)]">{item.n}</span>
          <span className="min-w-0">
            {item.text}
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${addressLabel(item.url)} (${blogCopy.newTab[lang]})`}
                className={`block py-1 [overflow-wrap:anywhere] ${INLINE_LINK}`}
              >
                {addressLabel(item.url)}
              </a>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A DOI in full, because it is the name of the study; else the site. */
function addressLabel(url: string): string {
  const bare = url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
  return bare.startsWith("doi.org/") ? bare : bare.split("/")[0];
}

/**
 * Allow only same-origin (`/...`) or explicit `https://` links. Everything
 * else (`javascript:`, `data:`, `http://`, protocol-relative `//evil`) is
 * rejected.
 */
export function safeHref(raw: string | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value.startsWith("/") || value.startsWith("https://")) return value;
  return null;
}

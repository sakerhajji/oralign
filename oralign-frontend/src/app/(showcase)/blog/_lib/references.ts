import type { BlogBlock } from "@/lib/types";

/**
 * The few things an article can say beyond plain text. The CMS stores
 * paragraphs as plain text, so they are written as text and only read
 * here; an article that uses none of them looks exactly as before.
 *
 *   [1]  or  [1, 2]        a source, when the article lists that number
 *   [label](/page)         a link, inside the site or to an https address
 *   - a line               an item of a simple list
 *   [1] Authors. Title. Journal. Year. https://doi.org/…
 *                          one source per line: a paragraph made only of
 *                          such lines is the list of references
 */

export type Reference = {
  n: number;
  /** The citation without its address. */
  text: string;
  url: string | null;
};

const LINE = /^\[(\d{1,2})\]\s+(\S.*)$/;
const TRAILING_URL = /\s*(https:\/\/\S+)$/;

/** The sources a paragraph lists, or null when it is an ordinary one. */
export function parseReferences(text: string | undefined): Reference[] | null {
  const lines = (text ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  const references: Reference[] = [];
  for (const line of lines) {
    const match = LINE.exec(line);
    if (!match) return null;
    const url = TRAILING_URL.exec(match[2])?.[1] ?? null;
    references.push({
      n: Number(match[1]),
      text: match[2].replace(TRAILING_URL, ""),
      url,
    });
  }
  return references;
}

/** Every source of an article, in the order it lists them. */
export function collectReferences(blocks: BlogBlock[] | undefined): Reference[] {
  return (blocks ?? []).flatMap((block) =>
    block.type === "paragraph" ? (parseReferences(block.content) ?? []) : [],
  );
}

/** schema.org citations, for the article's structured data. */
export function citationsLd(references: Reference[]) {
  return references.map((reference) => ({
    "@type": reference.url?.startsWith("https://doi.org/")
      ? "ScholarlyArticle"
      : "WebPage",
    name: reference.text,
    ...(reference.url ? { url: reference.url } : {}),
  }));
}

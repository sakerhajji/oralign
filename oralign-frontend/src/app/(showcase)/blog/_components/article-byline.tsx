"use client";

import { dict } from "../../_lib/i18n/dict";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { formatDate } from "../_lib/copy";

/**
 * Article meta line: author · published date · reading time. The author
 * is there only when the article has one; nobody is made up.
 */
export function ArticleByline({
  authorName,
  publishedAt,
  readingTime,
}: {
  authorName: string;
  publishedAt: string | null;
  readingTime: number;
}) {
  const { lang } = useShowcaseLang();
  const date = formatDate(publishedAt, lang);
  return (
    <p className="text-[0.9375rem] text-[rgba(25,25,25,0.7)]">
      {[
        authorName,
        date,
        dict.blog.readingTime[lang].replace("{n}", String(readingTime)),
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}

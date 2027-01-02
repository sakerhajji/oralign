"use client";

import Image from "next/image";
import Link from "next/link";
import { resolveBlogMediaUrl } from "@/lib/api/blog.service";
import type { BlogSummary } from "@/lib/types";
import { dict, type Lang } from "../../_lib/i18n/dict";
import { contentLang, pick } from "../_lib/copy";

/**
 * One article: its photo, its title, what it says. No frame around it.
 * The title is the link and the whole card follows it. `compact` is the
 * row under an article: a small photo beside the title on phones.
 */
export function PostCard({
  post,
  lang,
  compact = false,
}: {
  post: BlogSummary;
  lang: Lang;
  compact?: boolean;
}) {
  const cover =
    resolveBlogMediaUrl(post.cover?.mdUrl ?? post.cover?.thumbUrl ?? null) ??
    resolveBlogMediaUrl(post.cover?.url ?? null);
  const title = pick(post.title, lang);
  const excerpt = pick(post.excerpt, lang);
  const Title = compact ? "h3" : "h2";

  return (
    <article
      className={`group relative ${compact ? "grid grid-cols-[7.5rem_1fr] items-start gap-x-5 sm:block" : ""}`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--sc-grey)]">
        {cover ? (
          <Image
            src={cover}
            // The title right under it says what the article is about.
            alt=""
            fill
            unoptimized
            loading="lazy"
            sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-[1200ms] ease-[var(--sc-ease)] group-hover:scale-[1.025] motion-reduce:transition-none"
          />
        ) : (
          <span
            aria-hidden="true"
            className="sc-serif grid h-full place-items-center text-[1.5rem] text-[rgba(25,25,25,0.3)]"
          >
            ORALIGN
          </span>
        )}
      </div>

      <div className={compact ? "sm:mt-5" : "mt-5"}>
        <div lang={contentLang(lang)} dir="ltr">
          <Title
            className={`sc-serif text-balance ${compact ? "text-[1.1875rem] leading-[1.3] sm:text-[1.3rem]" : "text-[1.5rem] leading-[1.25] lg:text-[1.625rem]"}`}
          >
            <Link
              href={`/blog/${post.slug}`}
              className="underline decoration-transparent decoration-1 underline-offset-[6px] transition-colors after:absolute after:inset-0 group-hover:decoration-[rgba(25,25,25,0.35)] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-[var(--sc-sun)]"
            >
              {title}
            </Link>
          </Title>
          {excerpt && !compact ? (
            <p className="mt-3 text-pretty text-[1rem] leading-[1.65] text-[rgba(25,25,25,0.78)]">
              {excerpt}
            </p>
          ) : null}
        </div>
        <p className="mt-3 text-[0.875rem] text-[rgba(25,25,25,0.7)]">
          {dict.blog.readingTime[lang].replace("{n}", String(pick(post.readingTime, lang)))}
        </p>
      </div>
    </article>
  );
}

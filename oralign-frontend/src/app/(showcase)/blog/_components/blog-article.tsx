"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { resolveBlogMediaUrl } from "@/lib/api/blog.service";
import type { BlogBlock, BlogDetail } from "@/lib/types";
import type { Lang } from "../../_lib/i18n/dict";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { pathFor } from "../../_lib/seo/routes";
import { COLUMN } from "../../_components/shared/editorial";
import { Reveal } from "../../_components/shared/reveal";
import { BlockRenderer } from "./block-renderer";
import { ArticleByline } from "./article-byline";
import { ShareButtons } from "./share-buttons";
import { RelatedPosts } from "./related-posts";
import { blogCopy, contentLang, pick } from "../_lib/copy";
import { recordView } from "../_lib/fetch";

/** The reader's language when the article has it, else the other one. */
function pickBlocks(
  content: { en: BlogBlock[]; fr: BlogBlock[] } | undefined,
  lang: Lang,
): BlogBlock[] {
  if (!content) return [];
  const own = content[contentLang(lang)];
  if (own?.length) return own;
  return content.fr?.length ? content.fr : (content.en ?? []);
}

const CRUMB =
  "inline-flex min-h-11 items-center underline decoration-transparent decoration-1 underline-offset-4 transition-colors hover:text-[var(--sc-black)] hover:decoration-[rgba(25,25,25,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]";

/**
 * Client article body that REACTS to the showcase language toggle. The
 * server renders it in French, with the only H1 of the page; after
 * hydration it follows the reader's language. It also fires a single
 * best-effort view-count increment on mount (guarded against StrictMode
 * double-invoke + slug changes).
 *
 * `canonicalUrl` is the absolute URL passed down from the server page
 * (used for the share targets); the language toggle never changes the URL.
 */
export function BlogArticle({
  post,
  canonicalUrl,
}: {
  post: BlogDetail;
  canonicalUrl: string;
}) {
  const { lang } = useShowcaseLang();
  const viewedSlug = useRef<string | null>(null);

  useEffect(() => {
    // Fire ONCE per slug. The ref guards against StrictMode's double mount
    // in dev and a language toggle re-running the effect.
    if (viewedSlug.current === post.slug) return;
    viewedSlug.current = post.slug;
    void recordView(post.slug);
  }, [post.slug]);

  const title = pick(post.title, lang);
  const excerpt = pick(post.excerpt, lang);
  const coverAlt = pick(post.coverImageAlt, lang) || title;
  const blocks = pickBlocks(post.content, lang);
  const note = blogCopy.notInArabic[lang];

  const cover =
    resolveBlogMediaUrl(
      post.cover?.lgUrl ?? post.cover?.mdUrl ?? post.cover?.url ?? null,
    ) ?? null;

  return (
    <>
      <header className={`${COLUMN} pt-4 sm:pt-8`}>
        <div className="mx-auto max-w-[720px]">
          <nav aria-label={blogCopy.breadcrumb[lang]}>
            <ol className="flex list-none items-center gap-2.5 text-[0.9375rem] text-[rgba(25,25,25,0.7)]">
              <li>
                <Link href={pathFor("home", lang)} className={CRUMB}>
                  {blogCopy.home[lang]}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href="/blog" className={CRUMB}>
                  {blogCopy.blog[lang]}
                </Link>
              </li>
            </ol>
          </nav>

          {/* Articles exist in French and English: in the Arabic site they
              keep their own language and direction. */}
          <div lang={contentLang(lang)} dir="ltr">
            <h1 className="sc-serif mt-5 text-balance text-[clamp(2.1rem,5vw,3.5rem)] leading-[1.12] sm:mt-8">
              {title}
            </h1>
            {excerpt ? (
              <p className="mt-5 text-pretty text-[1.1875rem] leading-[1.6] text-[rgba(25,25,25,0.78)] sm:text-[1.3rem]">
                {excerpt}
              </p>
            ) : null}
          </div>

          <div className="mt-6">
            <ArticleByline
              authorName={post.authorName}
              publishedAt={post.publishedAt}
              readingTime={pick(post.readingTime, lang)}
            />
            {note ? (
              <p className="mt-2 text-[0.9375rem] text-[rgba(25,25,25,0.7)]">{note}</p>
            ) : null}
          </div>
        </div>
      </header>

      {cover ? (
        <div className="mx-auto mt-9 w-full max-w-[1100px] sm:mt-12 sm:px-10 lg:px-12">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--sc-grey)] sm:aspect-[16/9]">
            <Image
              src={cover}
              alt={coverAlt}
              fill
              priority
              unoptimized
              sizes="(min-width: 1100px) 1004px, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      ) : null}

      <div className={`${COLUMN} pb-16 pt-6 sm:pb-24 sm:pt-10`}>
        <div className="mx-auto max-w-[720px]">
          <div lang={contentLang(lang)} dir="ltr">
            <BlockRenderer blocks={blocks} lang={lang} />
          </div>
          <div className="mt-10">
            <ShareButtons url={canonicalUrl} title={title} />
          </div>
        </div>
      </div>

      <Reveal>
        <RelatedPosts posts={post.related ?? []} />
      </Reveal>
    </>
  );
}

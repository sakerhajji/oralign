"use client";

import type { BlogSummary } from "@/lib/types";
import { dict } from "../../_lib/i18n/dict";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { COLUMN, H3 } from "../../_components/shared/editorial";
import { PostCard } from "./post-card";

/**
 * "Keep reading" under an article. Renders nothing when the backend
 * returned no siblings.
 */
export function RelatedPosts({ posts }: { posts: BlogSummary[] }) {
  const { lang } = useShowcaseLang();
  if (!posts || posts.length === 0) return null;

  return (
    <section aria-labelledby="related-h2" className={`${COLUMN} pb-20 sm:pb-28`}>
      <h2
        id="related-h2"
        className={`${H3} border-t border-[rgba(25,25,25,0.14)] pt-10 sm:pt-14`}
      >
        {dict.blog.relatedTitle[lang]}
      </h2>
      <ul className="mt-8 grid list-none gap-x-8 gap-y-8 sm:grid-cols-3 sm:gap-y-12 lg:gap-x-12">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} lang={lang} compact />
          </li>
        ))}
      </ul>
    </section>
  );
}

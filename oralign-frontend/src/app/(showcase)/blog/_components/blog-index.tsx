"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { BlogAudience } from "@/lib/types";
import type { BlogSummary } from "@/lib/types";
import { dict } from "../../_lib/i18n/dict";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { QUIET_LIGHT } from "../../_components/shared/editorial";
import { Reveal } from "../../_components/shared/reveal";
import { blogCopy, pick } from "../_lib/copy";
import { PostCard } from "./post-card";

const PAGE_SIZE = 9;
/** Up to here the eye finds its article faster than any filter. */
const FEW = 6;

type AudienceTab = BlogAudience | "all";

/** One way to write an apostrophe, so a typed ' finds a printed ’. */
const normalize = (text: string) => text.toLowerCase().replace(/’/g, "'");

/**
 * The articles of the single public blog. The server already rendered
 * them; this only narrows the list. Each filter appears once it has
 * something to do: the audiences when both have articles, the subjects
 * when a longer list has several, the search when it runs past a page.
 */
export function BlogIndex({ initialPosts }: { initialPosts: BlogSummary[] }) {
  const { lang } = useShowcaseLang();
  const [audience, setAudience] = useState<AudienceTab>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const bothAudiences = new Set(initialPosts.map((post) => post.audience)).size > 1;

  const audiencePosts = useMemo(
    () =>
      audience === "all"
        ? initialPosts
        : initialPosts.filter((post) => post.audience === audience),
    [initialPosts, audience],
  );

  // Only the subjects present in the active audience, so a filter can
  // never lead to an empty page.
  const categories = useMemo(
    () =>
      Array.from(
        new Set(audiencePosts.map((post) => (post.category ?? "").trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [audiencePosts],
  );

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return audiencePosts.filter((post) => {
      if (category && (post.category ?? "").trim() !== category) return false;
      if (!q) return true;
      return [pick(post.title, lang), pick(post.excerpt, lang), post.category, post.authorName]
        .some((text) => normalize(text ?? "").includes(q));
    });
  }, [audiencePosts, query, category, lang]);

  const shown = filtered.slice(0, visible);

  if (initialPosts.length === 0) {
    return (
      <div className="border-t border-[rgba(25,25,25,0.14)] pt-10">
        <p className="sc-serif text-[1.5rem]">{dict.blog.emptyTitle[lang]}</p>
        <p className="mt-3 max-w-md text-[1.0625rem] leading-[1.7] text-[rgba(25,25,25,0.78)]">
          {dict.blog.emptyBody[lang]}
        </p>
      </div>
    );
  }

  const searchable = initialPosts.length > PAGE_SIZE;
  const subjects = initialPosts.length > FEW && categories.length > 1;
  const filterable = bothAudiences || subjects || searchable;

  return (
    <div>
      {filterable ? (
        <div
          role="group"
          aria-label={blogCopy.filters[lang]}
          className="mb-8 flex flex-col gap-y-2 sm:mb-10 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-14"
        >
          {bothAudiences ? (
            <div className="flex flex-wrap gap-x-6">
              {(
                [
                  ["all", dict.blog.audienceAll[lang]],
                  [BlogAudience.PATIENT, dict.blog.audiencePatients[lang]],
                  [BlogAudience.PRACTITIONER, dict.blog.audiencePractitioners[lang]],
                ] as const
              ).map(([value, label]) => (
                <FilterWord
                  key={value}
                  label={label}
                  active={audience === value}
                  onClick={() => {
                    setAudience(value);
                    setCategory("");
                    setVisible(PAGE_SIZE);
                  }}
                />
              ))}
            </div>
          ) : null}

          {subjects ? (
            <div className="flex flex-wrap gap-x-6">
              {["", ...categories].map((name) => (
                <FilterWord
                  key={name || "all"}
                  label={name || dict.blog.allCategories[lang]}
                  active={category === name}
                  onClick={() => {
                    setCategory(name);
                    setVisible(PAGE_SIZE);
                  }}
                />
              ))}
            </div>
          ) : null}

          {searchable ? (
            <label className="relative flex w-full max-w-sm items-center lg:ms-auto">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute start-0 text-[rgba(25,25,25,0.7)]"
              />
              <span className="sr-only">{dict.blog.searchPlaceholder[lang]}</span>
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisible(PAGE_SIZE);
                }}
                placeholder={dict.blog.searchPlaceholder[lang]}
                className="h-12 w-full border-b border-[rgba(25,25,25,0.35)] bg-transparent ps-8 text-[1rem] outline-none transition-colors placeholder:text-[rgba(25,25,25,0.62)] focus:border-[var(--sc-black)]"
              />
            </label>
          ) : null}
        </div>
      ) : null}

      {shown.length === 0 ? (
        <p role="status" className="sc-serif py-10 text-[1.5rem]">
          {blogCopy.noMatch[lang]}
        </p>
      ) : (
        <ul className="grid list-none gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-12 lg:gap-y-20">
          {shown.map((post, i) => (
            <li key={post.id}>
              <Reveal delay={(i % 3) * 90}>
                <PostCard post={post} lang={lang} />
              </Reveal>
            </li>
          ))}
        </ul>
      )}

      {filtered.length > visible ? (
        <button
          type="button"
          onClick={() => setVisible((count) => count + PAGE_SIZE)}
          className={`mt-14 cursor-pointer ${QUIET_LIGHT} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]`}
        >
          {dict.blog.loadMore[lang]}
        </button>
      ) : null}
    </div>
  );
}

/** A filter is a word; the chosen one has a line under it. */
function FilterWord({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        "inline-flex min-h-11 cursor-pointer items-center text-[1rem] underline decoration-1 underline-offset-8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sc-sun)]",
        active
          ? "text-[var(--sc-black)] decoration-[var(--sc-sun-deep)] decoration-2"
          : "text-[rgba(25,25,25,0.7)] decoration-transparent hover:text-[var(--sc-black)]",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

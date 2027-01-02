import Image from "next/image";
import { resolveBlogMediaUrl } from "@/lib/api/blog.service";
import type { BlogBlock } from "@/lib/types";
import type { Lang } from "../../_lib/i18n/dict";
import { NOTE } from "../../_components/shared/editorial";
import { ScButton } from "../../_components/shared/sc-button";
import { parseReferences } from "../_lib/references";
import { ReferenceList, RichText, safeHref } from "./rich-text";

/**
 * Pure, SAFE renderer for a post's structured `BlogBlock[]`.
 *
 * Server component (no hooks / no client state) so it streams inside the
 * RSC detail page. Every branch renders trusted React nodes — NEVER
 * `dangerouslySetInnerHTML`. React escapes all text content by default,
 * so author-entered strings can't inject markup. The only "active" block
 * types (video iframes, CTA / image links) are hardened:
 *   - `video`  → only youtube / vimeo URLs are converted to an embed; any
 *                other host is dropped entirely.
 *   - `cta`    → the href is only emitted when it starts with `/` or
 *                `https://` (no `javascript:`, `data:`, protocol-relative…).
 *
 * The switch is exhaustive over `BlogBlock['type']`; the `default` branch's
 * `never` assignment makes a missing case a compile error if the union grows.
 */
export function BlockRenderer({ blocks, lang }: { blocks: BlogBlock[]; lang: Lang }) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;
  const lists = blocks.map((block) =>
    block.type === "paragraph" ? parseReferences(block.content) : null,
  );
  const lastList = lists.findLastIndex(Boolean);
  const references = new Set(lists.flatMap((list) => list ?? []).map((item) => item.n));
  return (
    <div className="sc-blog-body flex flex-col gap-6">
      {blocks.map((block, i) => {
        const list = lists[i];
        return list ? (
          <ReferenceList key={block.id} items={list} lang={lang} />
        ) : (
          <BlockView
            key={block.id}
            block={block}
            references={references}
            lang={lang}
            // The title over the sources and the note under them are
            // small print, not a chapter.
            quiet={
              block.type === "heading"
                ? Boolean(lists[i + 1])
                : lastList >= 0 && i > lastList
            }
          />
        );
      })}
    </div>
  );
}

const TEXT =
  "text-pretty text-[1.0625rem] leading-[1.75] text-[rgba(25,25,25,0.8)] sm:text-[1.125rem]";

/** Lines that start with « - » make a list, the others a paragraph. */
function textGroups(text: string): { list: boolean; lines: string[] }[] {
  const groups: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const list = /^\s*- \S/.test(raw);
    const line = list ? raw.replace(/^\s*- /, "") : raw;
    const current = groups.at(-1);
    if (current && current.list === list) current.lines.push(line);
    else groups.push({ list, lines: [line] });
  }
  return groups.filter((group) => group.lines.some((line) => line.trim()));
}

function BlockView({
  block,
  references,
  lang,
  quiet,
}: {
  block: BlogBlock;
  references: ReadonlySet<number>;
  lang: Lang;
  quiet: boolean;
}) {
  switch (block.type) {
    case "heading": {
      const text = block.content?.trim();
      if (!text) return null;
      const className =
        "sc-serif text-balance text-[var(--sc-black)] " +
        (quiet
          ? "mt-10 border-t border-[rgba(25,25,25,0.14)] pt-10 text-[1.35rem] leading-[1.25]"
          : block.level === 3
            ? "mt-3 text-[1.35rem] leading-[1.3] sm:text-[1.5rem]"
            : "mt-8 text-[1.75rem] leading-[1.2] sm:mt-10 sm:text-[2.1rem]");
      return block.level === 3 ? (
        <h3 className={className}>{text}</h3>
      ) : (
        <h2 className={className}>{text}</h2>
      );
    }

    case "paragraph": {
      const text = block.content?.trim();
      if (!text) return null;
      return textGroups(text).map((group, i) =>
        group.list ? (
          <ul key={i} className={`list-none space-y-3 ${TEXT}`}>
            {group.lines.map((line, j) => (
              <li
                key={j}
                className="relative ps-6 before:absolute before:start-0 before:top-[0.85em] before:h-px before:w-3 before:bg-[var(--sc-sun-deep)]"
              >
                <RichText text={line} references={references} lang={lang} />
              </li>
            ))}
          </ul>
        ) : (
          // `whitespace-pre-line` preserves author line breaks without any HTML.
          <p key={i} className={`whitespace-pre-line ${quiet ? NOTE : TEXT}`}>
            <RichText text={group.lines.join("\n").trim()} references={references} lang={lang} />
          </p>
        ),
      );
    }

    case "image": {
      const src = resolveBlogMediaUrl(block.url);
      if (!src) return null;
      const hasDims = !!block.width && !!block.height;
      return (
        <figure className="my-2">
          <span className="block overflow-hidden bg-[var(--sc-grey)]">
            {hasDims ? (
              <Image
                src={src}
                alt={block.alt ?? ""}
                width={block.width as number}
                height={block.height as number}
                unoptimized
                loading="lazy"
                sizes="(min-width: 768px) 760px, 100vw"
                className="h-auto w-full object-cover"
              />
            ) : (
              // Unknown intrinsic size — use a fixed-ratio fill box so the
              // layout reserves space and avoids CLS even without w/h.
              <span className="relative block aspect-[16/9] w-full">
                <Image
                  src={src}
                  alt={block.alt ?? ""}
                  fill
                  unoptimized
                  loading="lazy"
                  sizes="(min-width: 768px) 760px, 100vw"
                  className="object-cover"
                />
              </span>
            )}
          </span>
          {block.caption ? (
            <figcaption className="mt-3 text-[0.875rem] leading-[1.6] text-[rgba(25,25,25,0.7)]">
              {block.caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }

    case "gallery": {
      const images: { src: string; alt?: string; key: string }[] = [];
      for (const [i, img] of (block.images ?? []).entries()) {
        const src = resolveBlogMediaUrl(img.url);
        if (!src) continue;
        images.push({ src, alt: img.alt, key: `${img.imageId ?? img.url}-${i}` });
      }
      if (images.length === 0) return null;
      return (
        <div className="my-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((img) => (
            <span
              key={img.key}
              className="relative block aspect-square overflow-hidden bg-[var(--sc-grey)]"
            >
              <Image
                src={img.src}
                alt={img.alt ?? ""}
                fill
                unoptimized
                loading="lazy"
                sizes="(min-width: 640px) 240px, 50vw"
                className="object-cover"
              />
            </span>
          ))}
        </div>
      );
    }

    case "video": {
      const embed = toVideoEmbedUrl(block.url);
      if (!embed) return null; // not youtube/vimeo → drop entirely
      return (
        <div className="relative my-2 aspect-video w-full overflow-hidden bg-[var(--sc-black)]">
          <iframe
            src={embed}
            title="Embedded video"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      );
    }

    case "quote": {
      const text = block.content?.trim();
      if (!text) return null;
      return (
        <blockquote className="my-2 border-s border-[var(--sc-sun-deep)] ps-5 sm:ps-6">
          <p className="sc-serif text-[1.25rem] leading-[1.5] text-[var(--sc-black)]">
            {text}
          </p>
          {block.cite ? (
            <cite className="mt-3 block text-[0.9375rem] not-italic text-[rgba(25,25,25,0.7)]">
              {block.cite}
            </cite>
          ) : null}
        </blockquote>
      );
    }

    case "cta": {
      const href = safeHref(block.url);
      const label = block.label?.trim();
      if (!href || !label) return null;
      return (
        <div className="pt-4">
          <ScButton href={href} newTab={href.startsWith("https://")}>
            {label}
          </ScButton>
        </div>
      );
    }

    case "divider":
      return <hr className="my-4 border-0 border-t border-[var(--sc-grey)]" />;

    default: {
      // Exhaustiveness guard — a new block type without a case fails the build.
      const _exhaustive: never = block;
      return _exhaustive ?? null;
    }
  }
}

/**
 * Convert a YouTube / Vimeo *watch* URL into an embeddable iframe `src`.
 * Returns `null` for any other host or an unparseable URL, so the renderer
 * never embeds an arbitrary third-party page.
 */
function toVideoEmbedUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  // ── YouTube ──────────────────────────────────────────────
  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = url.searchParams.get("v");
    if (id && /^[\w-]{6,}$/.test(id)) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    // /embed/<id> or /shorts/<id> forms
    const m = url.pathname.match(/^\/(?:embed|shorts)\/([\w-]{6,})/);
    if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}`;
    return null;
  }
  if (host === "youtu.be") {
    const id = url.pathname.replace(/^\//, "").split("/")[0];
    if (id && /^[\w-]{6,}$/.test(id)) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    return null;
  }

  // ── Vimeo ────────────────────────────────────────────────
  if (host === "vimeo.com") {
    const id = url.pathname.replace(/^\//, "").split("/")[0];
    if (id && /^\d+$/.test(id)) {
      return `https://player.vimeo.com/video/${id}`;
    }
    return null;
  }
  if (host === "player.vimeo.com") {
    const m = url.pathname.match(/^\/video\/(\d+)/);
    if (m) return `https://player.vimeo.com/video/${m[1]}`;
    return null;
  }

  return null;
}

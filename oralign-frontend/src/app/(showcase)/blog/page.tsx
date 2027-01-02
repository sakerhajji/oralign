import type { Metadata } from "next";
import { DEFAULT_LANG } from "../_lib/i18n/dict";
import { JsonLd } from "../_lib/seo/jsonld";
import { OG_IMAGE, SITE_NAME, absoluteUrl } from "../_lib/seo/meta";
import { COLUMN } from "../_components/shared/editorial";
import { getPublishedPosts } from "./_lib/fetch";
import { breadcrumbLd } from "./_lib/breadcrumb";
import { pick } from "./_lib/copy";
import { BlogIndex } from "./_components/blog-index";
import { BlogIntro } from "./_components/blog-intro";

// Single public blog: the feed is fetched WITHOUT an audience filter so both
// patient- and practitioner-authored articles surface here, then the client
// index splits them with an audience tab strip.

export const metadata: Metadata = {
  title: "Blog — Conseils, guides & actualités | ORALIGN®",
  description:
    "Des conseils pour les patients et des ressources cliniques pour les praticiens sur les aligneurs transparents et le sourire, par ORALIGN®.",
  alternates: { canonical: "/blog" },
  openGraph: {
    type: "website",
    title: "Blog ORALIGN® — Conseils, guides & actualités",
    description:
      "Des conseils pour les patients et des ressources cliniques pour les praticiens, par ORALIGN®.",
    url: "/blog",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog ORALIGN® — Conseils, guides & actualités",
    images: [OG_IMAGE.url],
  },
};

// The list of posts changes when an admin publishes/edits; ISR-revalidate
// the index every 60s so new posts surface without a redeploy.
export const revalidate = 60;

export default async function PublicBlogPage() {
  const { posts } = await getPublishedPosts({ page: 1, limit: 24 });

  const ld = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: `Blog ${SITE_NAME}`,
    url: absoluteUrl("/blog"),
    inLanguage: DEFAULT_LANG,
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: pick(post.title, DEFAULT_LANG),
      url: absoluteUrl(`/blog/${post.slug}`),
      datePublished: post.publishedAt ?? undefined,
    })),
  };

  return (
    <section
      data-section-tone="light"
      aria-labelledby="blog-index-h1"
      className="bg-[var(--sc-white)] py-12 text-[var(--sc-black)] sm:py-20"
    >
      <JsonLd data={ld} />
      <JsonLd data={breadcrumbLd()} />
      <div className={COLUMN}>
        <BlogIntro id="blog-index-h1" />
        <div className="mt-10 sm:mt-14">
          <BlogIndex initialPosts={posts} />
        </div>
      </div>
    </section>
  );
}

import { absoluteUrl } from "../../_lib/seo/meta";

/** Accueil / Blog / the article, as the page shows it above its title. */
export function breadcrumbLd(article?: { title: string; path: string }) {
  const items = [
    { name: "Accueil", path: "/" },
    { name: "Blog", path: "/blog" },
    ...(article ? [{ name: article.title, path: article.path }] : []),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

"use client";

import { dict } from "../../_lib/i18n/dict";
import { useShowcaseLang } from "../../_lib/i18n/lang-context";
import { H2 } from "../../_components/shared/editorial";

/** The page's H1: French in the server HTML, then the reader's language. */
export function BlogIntro({ id }: { id: string }) {
  const { lang } = useShowcaseLang();
  return (
    <header className="max-w-3xl">
      <h1 id={id} className={H2}>
        {dict.blog.indexTitle[lang]}
      </h1>
      <p className="mt-5 max-w-2xl text-pretty text-[1.125rem] leading-[1.65] text-[rgba(25,25,25,0.78)]">
        {dict.blog.indexSubtitle[lang]}
      </p>
    </header>
  );
}

"use client";

import { type Lang } from "../_lib/i18n/dict";
import { useShowcaseLang } from "../_lib/i18n/lang-context";

const LABEL: Record<Lang, string> = {
  fr: "Aller au contenu",
  en: "Skip to content",
  ar: "انتقل إلى المحتوى",
};

/** First stop of the keyboard: past the header. Seen only when focused. */
export function SkipLink() {
  const { lang } = useShowcaseLang();
  return (
    <a
      href="#main"
      className="absolute -top-40 start-2 z-[10000] bg-[var(--sc-black)] px-5 py-3 text-[1rem] text-[var(--sc-white)] focus:top-2"
    >
      {LABEL[lang]}
    </a>
  );
}

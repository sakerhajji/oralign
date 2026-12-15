'use client';

import Link from 'next/link';
import { useId } from 'react';
import type { ConsentChoice } from '@/lib/marketing/consent';

type ShowcaseLang = 'fr' | 'en' | 'ar';

/** The public site's language from its URL (/en, /ar trees; French at the root). */
export function langFromPath(pathname: string): ShowcaseLang {
  if (pathname === '/en' || pathname.startsWith('/en/')) return 'en';
  if (pathname === '/ar' || pathname.startsWith('/ar/')) return 'ar';
  return 'fr';
}

export const COOKIE_COPY = {
  fr: {
    title: 'Cookies',
    body: 'Nous utilisons des cookies de mesure d’audience et de publicité pour comprendre l’usage du site et améliorer nos campagnes. Vous pouvez les refuser.',
    more: 'Politique de confidentialité',
    reject: 'Tout refuser',
    accept: 'Accepter',
    manage: 'Cookies',
  },
  en: {
    title: 'Cookies',
    body: 'We use audience-measurement and advertising cookies to understand how the site is used and to improve our campaigns. You can refuse them.',
    more: 'Privacy policy',
    reject: 'Reject all',
    accept: 'Accept',
    manage: 'Cookies',
  },
  ar: {
    title: 'ملفات تعريف الارتباط',
    body: 'نستخدم ملفات تعريف الارتباط لقياس عدد الزوار ولأغراض إعلانية، لنفهم كيف يُستخدم الموقع ونحسّن حملاتنا. يمكنكم رفضها.',
    more: 'سياسة الخصوصية',
    reject: 'رفض الكل',
    accept: 'قبول',
    manage: 'ملفات تعريف الارتباط',
  },
} as const;

const PRIVACY_HREF: Record<ShowcaseLang, string> = {
  fr: '/politique-confidentialite',
  en: '/en/politique-confidentialite',
  ar: '/ar/politique-confidentialite',
};

/**
 * Bottom cookie banner of the public site. Refusing is one tap, as
 * visible as accepting (same size, side by side); nothing marketing
 * loads before a choice. Not a modal: the page stays usable.
 */
export function CookieBanner({
  pathname,
  onChoose,
}: {
  pathname: string;
  onChoose: (choice: ConsentChoice) => void;
}) {
  const lang = langFromPath(pathname);
  const copy = COOKIE_COPY[lang];
  const titleId = useId();

  return (
    <section
      role="region"
      aria-labelledby={titleId}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      lang={lang}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[60] mx-auto max-w-xl rounded-2xl bg-[#191919] p-4 text-[#f2f5ef] shadow-2xl ring-1 ring-white/10 sm:inset-x-6 sm:p-5"
    >
      <h2 id={titleId} className="text-[15px] font-semibold">
        {copy.title}
      </h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-[#f2f5ef]/80">
        {copy.body}{' '}
        <Link href={PRIVACY_HREF[lang]} className="underline underline-offset-2 hover:text-[#feca16]">
          {copy.more}
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChoose('denied')}
          className="h-11 rounded-full border border-white/30 px-4 text-[14px] font-semibold transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#feca16]"
        >
          {copy.reject}
        </button>
        <button
          type="button"
          onClick={() => onChoose('granted')}
          className="h-11 rounded-full bg-[#feca16] px-4 text-[14px] font-semibold text-[#191919] transition-colors hover:bg-[#f2f5ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#feca16]"
        >
          {copy.accept}
        </button>
      </div>
    </section>
  );
}

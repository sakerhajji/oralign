"use client";

import Link from "next/link";
import type { Lang } from "../../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import type { Stories, Story } from "../../../_lib/stories";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";
import { useStories } from "../../shared/use-stories";

type T = Record<Lang, string>;

const copy = {
  title: { fr: "Ils racontent leur traitement", en: "In their own words", ar: "يروون تجربتهم" } as T,
  lead: {
    fr: "Des patients et des parents, avec leurs mots. Notre équipe relit chaque témoignage avant de le publier.",
    en: "Patients and parents, in their own words. Our team reads every story before it is published.",
    ar: "مرضى وأهل يتحدثون بكلماتهم. يقرأ فريقنا كل شهادة قبل نشرها.",
  } as T,
  inviteTitle: {
    fr: "Vous portez ORALIGN ? Racontez.",
    en: "Wearing ORALIGN? Tell us about it.",
    ar: "هل ترتدي ORALIGN؟ احكِ لنا.",
  } as T,
  inviteLead: {
    fr: "Votre expérience peut aider quelqu'un d'autre à se décider. Quelques lignes suffisent, notre équipe les relit avant de les publier.",
    en: "Your experience can help someone else decide. A few lines are enough; our team reads them before publishing.",
    ar: "قد تساعد تجربتك شخصاً آخر على اتخاذ قراره. تكفي بضعة أسطر، ويقرؤها فريقنا قبل نشرها.",
  } as T,
  add: { fr: "Ajouter mon témoignage", en: "Add my story", ar: "أضف شهادتي" } as T,
  all: { fr: "Lire tous les témoignages", en: "Read all the stories", ar: "اقرأ كل الشهادات" } as T,
  parent: { fr: "Parent", en: "Parent", ar: "من الأهل" } as T,
  done: { fr: "traitement terminé", en: "treatment completed", ar: "انتهى العلاج" } as T,
  ongoing: { fr: "traitement en cours", en: "treatment in progress", ar: "العلاج جارٍ" } as T,
} as const;

/** What the approved stories say; an invitation to write one when there are none. */
export function StoriesSection({ stories: initial }: { stories: Stories | null }) {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  const items = useStories(initial) ?? [];
  const has = items.length > 0;

  return (
    <section
      id="temoignages"
      data-section-tone="dark"
      aria-labelledby="temoignages-title"
      className="sc-open sc-under overflow-clip bg-[var(--sc-black)] text-[var(--sc-white)]"
    >
      <div
        className={
          has
            ? "mx-auto grid max-w-[1240px] gap-x-[clamp(3rem,7vw,8rem)] gap-y-10 px-5 py-20 sm:px-10 sm:py-24 md:grid-cols-[0.85fr_1.15fr] lg:px-12 lg:py-32 lg:pe-24 2xl:pe-12"
            : "mx-auto max-w-[760px] px-5 py-20 text-center sm:px-8 sm:py-24 lg:py-28"
        }
      >
        <Reveal variant="group">
          <RevealWords
            // The words are split per text: a new title must be a new heading.
            key={has ? "stories" : "invite"}
            id="temoignages-title"
            className="sc-serif text-balance text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.12]"
            text={has ? copy.title[lang] : copy.inviteTitle[lang]}
          />
          <p
            className={`sc-fade mt-5 max-w-[34rem] text-pretty text-[1.0625rem] leading-[1.7] text-[rgba(242,245,239,0.78)] sm:text-[1.125rem] ${has ? "" : "mx-auto"}`}
            style={revealDelay(240)}
          >
            {has ? copy.lead[lang] : copy.inviteLead[lang]}
          </p>
          <div className="sc-fade mt-8" style={revealDelay(320)}>
            <Link
              href={l("/communaute")}
              className="inline-flex min-h-14 w-full items-center justify-center border border-[rgba(242,245,239,0.45)] px-7 py-3.5 text-[1rem] text-[var(--sc-white)] no-underline transition-colors hover:border-[var(--sc-white)] hover:bg-[var(--sc-white)] hover:text-[var(--sc-black)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--sc-sun)] sm:w-auto"
            >
              {copy.add[lang]}
            </Link>
          </div>
        </Reveal>

        {has ? (
          <Reveal variant="group">
            <ul className="sc-stagger list-none border-y border-[rgba(242,245,239,0.2)]">
              {items.map((story) => (
                <StoryItem key={story.id} story={story} lang={lang} />
              ))}
            </ul>
            <Link
              href={l("/communaute#temoignages")}
              className="mt-6 inline-flex min-h-11 items-center text-[1rem] text-[var(--sc-white)] underline decoration-[rgba(242,245,239,0.45)] decoration-1 underline-offset-[7px] transition-colors hover:decoration-[var(--sc-white)]"
            >
              {copy.all[lang]}
            </Link>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}

function StoryItem({ story, lang }: { story: Story; lang: Lang }) {
  const about = [
    story.isParent ? copy.parent[lang] : null,
    story.city,
    story.done ? copy.done[lang] : copy.ongoing[lang],
  ].filter(Boolean);
  return (
    <li className="border-b border-[rgba(242,245,239,0.14)] py-7 last:border-b-0 sm:py-8">
      {/* Reads and aligns in the author's own language, whatever the page's. */}
      <figure dir="auto">
        <blockquote className="line-clamp-6 text-pretty text-[1.1875rem] leading-[1.6] sm:text-[1.2rem]">
          {story.text}
        </blockquote>
        <figcaption className="mt-4 text-[1rem] leading-[1.6] text-[rgba(242,245,239,0.8)]">
          <bdi className="text-[var(--sc-sun)]">{story.name}</bdi>
          <span className="block">
            <bdi>{about.join(" · ")}</bdi>
          </span>
        </figcaption>
      </figure>
    </li>
  );
}

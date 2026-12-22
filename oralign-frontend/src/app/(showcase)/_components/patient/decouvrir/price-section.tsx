"use client";

import Link from "next/link";
import type { Lang } from "../../../_lib/i18n/dict";
import { useLocalizedHref, useShowcaseLang } from "../../../_lib/i18n/lang-context";
import { Reveal, revealDelay } from "../../shared/reveal";
import { RevealWords } from "../../shared/split-words";

type T = Record<Lang, string>;

/** Same facts as the /prix page: the practice sets the fee, never ORALIGN. */
const copy = {
  title: { fr: "Combien ça coûte ?", en: "What does it cost?", ar: "كم يكلف العلاج؟" } as T,
  lead: {
    fr: "Chaque sourire est différent, donc chaque prix aussi. Voici ce qui se passe, dans l'ordre.",
    en: "Every smile is different, so every price is too. Here is what happens, in order.",
    ar: "كل ابتسامة مختلفة، وكذلك السعر. إليك ما يحدث، بالترتيب.",
  } as T,
  items: [
    {
      title: { fr: "Le prix de votre cas", en: "The price of your case", ar: "سعر حالتك أنت" } as T,
      text: {
        fr: "Votre praticien le fixe après l'examen, selon ce que vos dents demandent.",
        en: "Your practitioner sets it after the exam, depending on what your teeth need.",
        ar: "يحدده طبيبك بعد الفحص، حسب ما تحتاجه أسنانك.",
      } as T,
    },
    {
      title: { fr: "Un devis écrit", en: "A written quote", ar: "عرض سعر مكتوب" } as T,
      text: {
        fr: "Demandez-le avant de commencer : il dit ce qui est compris, du plan 3D à la contention.",
        en: "Ask for it before you start: it says what is included, from the 3D plan to the retainer.",
        ar: "اطلبه قبل البدء: يوضح ما يشمله العلاج، من الخطة ثلاثية الأبعاد إلى المثبّت.",
      } as T,
    },
    {
      title: { fr: "Un paiement en plusieurs fois", en: "Payment in instalments", ar: "الدفع على أقساط" } as T,
      text: {
        fr: "La plupart des cabinets étalent le règlement sur la durée du traitement.",
        en: "Most practices spread the payment over the length of the treatment.",
        ar: "معظم العيادات توزع الدفع على مدة العلاج.",
      } as T,
    },
  ],
  more: { fr: "Tout comprendre sur le prix", en: "Everything about the price", ar: "كل ما يخص السعر" } as T,
} as const;

export function PriceSection() {
  const { lang } = useShowcaseLang();
  const l = useLocalizedHref();
  return (
    <section
      id="prix"
      data-section-tone="light"
      aria-labelledby="prix-title"
      className="bg-[var(--sc-white)] text-[var(--sc-black)]"
    >
      <div className="mx-auto grid max-w-[1240px] gap-x-[clamp(3rem,7vw,8rem)] gap-y-10 px-5 py-20 sm:px-10 sm:py-24 md:grid-cols-[0.85fr_1.15fr] lg:px-12 lg:py-32">
        <Reveal variant="group">
          <RevealWords
            id="prix-title"
            className="sc-serif text-balance text-[clamp(1.9rem,4vw,3.5rem)] leading-[1.12]"
            text={copy.title[lang]}
          />
          <p
            className="sc-fade mt-5 max-w-[30rem] text-pretty text-[1rem] leading-[1.75] text-[rgba(25,25,25,0.72)] sm:text-[1.05rem]"
            style={revealDelay(240)}
          >
            {copy.lead[lang]}
          </p>
        </Reveal>
        <Reveal variant="group">
          <ol className="sc-stagger list-none border-y border-[rgba(25,25,25,0.16)]">
            {copy.items.map((item, i) => (
              <li
                key={item.title.fr}
                className="grid grid-cols-[2rem_1fr] gap-3 border-b border-[rgba(25,25,25,0.12)] py-5 last:border-b-0 sm:grid-cols-[2.75rem_1fr] sm:py-6"
              >
                <span aria-hidden="true" className="sc-serif text-[1.15rem] leading-[1.5] text-[var(--sc-sun-deep)]">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[1.08rem] leading-[1.5]">{item.title[lang]}</h3>
                  <p className="mt-1 text-[0.95rem] leading-[1.65] text-[rgba(25,25,25,0.72)]">{item.text[lang]}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href={l("/prix")}
            className="mt-6 inline-flex min-h-11 items-center text-[0.95rem] text-[var(--sc-black)] underline decoration-[rgba(25,25,25,0.35)] decoration-1 underline-offset-[7px] transition-colors hover:decoration-[var(--sc-black)]"
          >
            {copy.more[lang]}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

import type { Lang } from "./i18n/dict";
import type { MarketingPageKey } from "./seo/routes";

/**
 * The questions shown on the price, comparison and teenagers pages. The
 * same list feeds the visible section (page-questions.tsx) and the FAQPage
 * markup (jsonld.tsx), so the two cannot differ.
 *
 * Each answer repeats what its page or the home already says: no amount is
 * ever published, and every clinical decision belongs to the practitioner.
 */
type T = Record<Lang, string>;
const t = (fr: string, en: string, ar: string): T => ({ fr, en, ar });

export type PageFaq = { title: T; items: readonly { q: T; a: T }[] };

export const PAGE_FAQ: Partial<Record<MarketingPageKey, PageFaq>> = {
  pricing: {
    title: t("Vos questions sur le prix", "Your questions about the price", "أسئلتكم حول السعر"),
    items: [
      {
        q: t("Combien coûte un traitement par aligneurs en Tunisie ?", "How much does aligner treatment cost in Tunisia?", "كم يكلّف علاج التقويم الشفاف في تونس؟"),
        a: t(
          "Cela dépend de votre cas : le nombre d'aligneurs, une arcade ou les deux, la durée du suivi. Votre praticien fixe ses honoraires et vous remet un devis écrit après l'examen.",
          "It depends on your case: the number of aligners, one arch or both, how long the follow-up lasts. Your practitioner sets the fee and gives you a written quote after the examination.",
          "يتوقف ذلك على حالتك: عدد القوالب، فكّ واحد أو الفكّان، ومدة المتابعة. يحدّد طبيبك أتعابه ويسلّمك عرض سعر مكتوباً بعد الفحص.",
        ),
      },
      {
        q: t("Peut-on payer en plusieurs fois ?", "Can I pay in instalments?", "هل يمكن الدفع على أقساط؟"),
        a: t(
          "La plupart des cabinets l'acceptent. C'est le cabinet qui fixe le nombre de versements et les dates.",
          "Most practices accept it. The practice sets the number of payments and the dates.",
          "معظم العيادات تقبل ذلك. العيادة هي التي تحدّد عدد الدفعات ومواعيدها.",
        ),
      },
      {
        q: t("Que comprend le devis ?", "What does the quote include?", "ماذا يشمل عرض السعر؟"),
        a: t(
          "Le bilan et le plan 3D, la série d'aligneurs, les rendez-vous de suivi et la contention. Demandez par écrit si les affinements sont compris.",
          "The assessment and the 3D plan, the series of aligners, the follow-up visits and the retainer. Ask in writing whether refinements are included.",
          "الفحص والخطة ثلاثية الأبعاد، وسلسلة القوالب، ومواعيد المتابعة، وجهاز التثبيت. اطلب كتابياً معرفة ما إذا كانت التحسينات مشمولة.",
        ),
      },
      {
        q: t("Peut-on connaître le prix sans consultation ?", "Can I know the price without a consultation?", "هل يمكن معرفة السعر دون استشارة؟"),
        a: t(
          "Non. Sans examen, personne ne peut dire combien d'aligneurs il vous faut. Un prix donné avant reste une estimation.",
          "No. Without an examination, nobody can say how many aligners you need. A price given before that is only an estimate.",
          "لا. دون فحص، لا يمكن لأحد أن يقول كم قالباً تحتاج. وأي سعر يُذكر قبل ذلك يبقى تقديراً.",
        ),
      },
    ],
  },
  comparison: {
    title: t("ORALIGN ou Invisalign, en bref", "ORALIGN or Invisalign, in short", "ORALIGN أو Invisalign باختصار"),
    items: [
      {
        q: t("Est-ce la même chose ?", "Are they the same thing?", "هل هما الشيء نفسه؟"),
        a: t(
          "Ce sont deux systèmes d'aligneurs transparents et amovibles, prescrits et suivis par un praticien. Les deux marques n'ont aucun lien entre elles.",
          "They are two systems of clear, removable aligners, prescribed and followed by a practitioner. The two brands are not connected.",
          "هما نظامان من القوالب الشفافة القابلة للنزع، يصفهما طبيب ويتابعهما. ولا توجد أي علاقة بين العلامتين.",
        ),
      },
      {
        q: t("Où sont fabriqués les aligneurs ORALIGN ?", "Where are ORALIGN aligners made?", "أين تُصنع قوالب ORALIGN؟"),
        a: t(
          "En Tunisie, sur une conception allemande. Le laboratoire est dans le même pays que votre cabinet, ce qui raccourcit les échanges.",
          "In Tunisia, to a German design. The laboratory is in the same country as your practice, which keeps exchanges short.",
          "في تونس، بتصميم ألماني. المخبر في البلد نفسه مع عيادتك، وهذا يختصر التواصل بينهما.",
        ),
      },
      {
        q: t("Puis-je commander mes aligneurs sans praticien ?", "Can I order my aligners without a practitioner?", "هل يمكنني طلب القوالب دون طبيب؟"),
        a: t(
          "Non. Un dentiste ou un orthodontiste vous examine, valide le plan et vous suit jusqu'à la contention.",
          "No. A dentist or an orthodontist examines you, approves the plan and follows you through to the retainer.",
          "لا. يفحصك طبيب أسنان أو أخصائي تقويم، ويعتمد الخطة ويتابعك حتى مرحلة التثبيت.",
        ),
      },
      {
        q: t("Lequel choisir ?", "Which one should I choose?", "أيهما أختار؟"),
        a: t(
          "Demandez-le en consultation. Le diagnostic, le suivi et votre régularité comptent plus que la marque.",
          "Ask at the consultation. The diagnosis, the follow-up and how regularly you wear them matter more than the brand.",
          "اسأل أثناء الاستشارة. التشخيص والمتابعة وانتظامك أهم من العلامة.",
        ),
      },
    ],
  },
  teens: {
    title: t("Ce que demandent les parents", "What parents ask", "ما يسأل عنه الأولياء"),
    items: [
      {
        q: t("À partir de quel âge ?", "From what age?", "ابتداءً من أي سن؟"),
        a: t(
          "Il n'y a pas d'âge fixe. Le praticien regarde les dents déjà sorties et la correction à faire, puis il dit s'il faut commencer ou attendre.",
          "There is no fixed age. The practitioner looks at the teeth already in place and the correction needed, then says whether to start or to wait.",
          "لا توجد سنّ محدّدة. ينظر الطبيب إلى الأسنان التي ظهرت وإلى التصحيح المطلوب، ثم يقول هل نبدأ أم ننتظر.",
        ),
      },
      {
        q: t("Combien d'heures par jour faut-il les porter ?", "How many hours a day must they be worn?", "كم ساعة يجب ارتداؤها في اليوم؟"),
        a: t(
          "La règle est de 22 heures par jour. On les retire pour manger et pour se brosser les dents. Le praticien confirme le port attendu pour votre enfant.",
          "The rule is 22 hours a day. They come out for meals and for brushing. The practitioner confirms the wear time for your child.",
          "القاعدة هي 22 ساعة في اليوم. تُنزع للأكل ولتنظيف الأسنان. ويؤكد الطبيب المدة المناسبة لطفلك.",
        ),
      },
      {
        q: t("Et s'il perd un aligneur ?", "What if an aligner is lost?", "وماذا لو أضاع قالباً؟"),
        a: t(
          "Appelez le cabinet. Le praticien dit s'il faut remettre le précédent, passer au suivant ou refaire la pièce.",
          "Call the practice. The practitioner says whether to go back to the previous one, move on to the next or remake it.",
          "اتصل بالعيادة. يقول الطبيب هل يعود إلى القالب السابق أو ينتقل إلى التالي أو يُعاد صنعه.",
        ),
      },
      {
        q: t("Peut-il faire du sport ?", "Can they play sport?", "هل يمكنه ممارسة الرياضة؟"),
        a: t(
          "Oui. Selon l'activité, le praticien indique s'il vaut mieux retirer l'aligneur ou porter une protection adaptée.",
          "Yes. Depending on the activity, the practitioner says whether to take the aligner out or wear suitable protection.",
          "نعم. حسب النشاط، يوضّح الطبيب هل من الأفضل نزع القالب أو ارتداء واقٍ مناسب.",
        ),
      },
    ],
  },
};

/** Where a reader of each page goes next: « À lire aussi ». */
export const READ_NEXT: Partial<Record<MarketingPageKey, readonly { key: MarketingPageKey; hash?: string; label: T }[]>> = {
  pricing: [
    { key: "home", hash: "#aligneurs-ou-bagues", label: t("Aligneurs ou bagues : la différence", "Aligners or braces: the difference", "القوالب الشفافة أو الأسلاك: الفرق") },
    { key: "comparison", label: t("ORALIGN ou Invisalign : comment comparer", "ORALIGN or Invisalign: how to compare", "ORALIGN أو Invisalign: كيف تقارن") },
    { key: "finder", label: t("Trouver un praticien près de chez vous", "Find a practitioner near you", "ابحث عن طبيب قريب منك") },
  ],
  comparison: [
    { key: "pricing", label: t("Ce qui fait le prix d'un traitement", "What sets the price of a treatment", "ما الذي يحدّد سعر العلاج") },
    { key: "home", hash: "#avant-apres", label: t("Avant et après : des cas réels", "Before and after: real cases", "قبل وبعد: حالات حقيقية") },
    { key: "finder", label: t("Trouver un praticien près de chez vous", "Find a practitioner near you", "ابحث عن طبيب قريب منك") },
  ],
  teens: [
    { key: "guide", label: t("Porter et nettoyer ses aligneurs", "Wearing and cleaning aligners", "ارتداء القوالب وتنظيفها") },
    { key: "pricing", label: t("Ce qui fait le prix d'un traitement", "What sets the price of a treatment", "ما الذي يحدّد سعر العلاج") },
    { key: "home", hash: "#aligneurs-ou-bagues", label: t("Aligneurs ou bagues : la différence", "Aligners or braces: the difference", "القوالب الشفافة أو الأسلاك: الفرق") },
  ],
  guide: [
    { key: "home", hash: "#aligneurs-ou-bagues", label: t("Aligneurs ou bagues : la différence", "Aligners or braces: the difference", "القوالب الشفافة أو الأسلاك: الفرق") },
    { key: "teens", label: t("Les aligneurs pour un enfant ou un adolescent", "Aligners for a child or a teenager", "القوالب الشفافة للأطفال والمراهقين") },
    { key: "pricing", label: t("Ce qui fait le prix d'un traitement", "What sets the price of a treatment", "ما الذي يحدّد سعر العلاج") },
  ],
};

export const READ_NEXT_TITLE = t("À lire aussi", "Read next", "اقرأ أيضاً");

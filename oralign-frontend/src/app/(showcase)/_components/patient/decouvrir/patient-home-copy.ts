import type { Lang } from "../../../_lib/i18n/dict";

/**
 * Copy of the patient home sections added in December 2026 (what an
 * aligner is, the day with braces vs the day with ORALIGN, the questions).
 * Written for someone who knows nothing about
 * orthodontics: short words, one idea per line.
 *
 * Clinical facts stay the ones the site already states: 22 h a day, a new
 * aligner every 10 days, 12 to 18 months on average, the practitioner
 * decides. The pictures of the comparison are illustrations (the section
 * says so), not ORALIGN patients.
 */

type T = Record<Lang, string>;

/** Hashed file names: public/showcase is served immutable for a year. */
export const PATIENT_IMAGES = {
  alignerInCase: { src: "/showcase/patient/aligner-in-case.a820304a.webp" },
  // One frame, two mouths matched to each other: the slider wipes between
  // them (same crop, same tooth shade — an aligner does not whiten teeth).
  smileBraces: { src: "/showcase/patient/smile-braces.57b6bb64.webp" },
  smileAligner: { src: "/showcase/patient/smile-aligner.5e5f81fb.webp" },
  // On the page's own ground (Porcelain Mist), so the arch floats on it.
  simulationBefore: { src: "/showcase/patient/simulation-before-mist.20d9ccaa.webp" },
  simulationAfter: { src: "/showcase/patient/simulation-after-mist.f2284f02.webp" },
  bracesFoods: { src: "/showcase/patient/braces-foods.ec281a36.webp" },
  alignerApple: { src: "/showcase/patient/aligner-apple.175b4d8f.webp" },
  bracesWire: { src: "/showcase/patient/braces-wire.ee3670c6.webp" },
  alignerInHand: { src: "/showcase/patient/aligner-in-hand.84fe681a.webp" },
  bracesHiddenSmile: { src: "/showcase/patient/braces-hidden-smile.90758ca2.webp" },
  alignerSmile: { src: "/showcase/patient/aligner-smile.71c6dcf6.webp" },
  bracesBrushing: { src: "/showcase/patient/braces-brushing.ac15ef05.webp" },
  alignerBrushing: { src: "/showcase/patient/aligner-brushing.c23d44a3.webp" },
} as const;

type ImageKey = keyof typeof PATIENT_IMAGES;

// ── 1. What an aligner is + how it moves teeth ─────────────────────────

export const basicsCopy = {
  title: {
    fr: "Un aligneur, c'est quoi ?",
    en: "What is an aligner?",
    ar: "ما هو قالب التقويم الشفاف؟",
  } as T,
  lead: {
    fr: "Une gouttière transparente et très fine, faite sur mesure pour vos dents. Elle se clipse sur les dents et se retire avec les doigts.",
    en: "A very thin, transparent tray made to measure for your teeth. It clips onto your teeth and comes off with your fingers.",
    ar: "قالب شفاف ورقيق جداً، يُصنع على مقاس أسنانك. يُركَّب على الأسنان ويُنزع بالأصابع.",
  } as T,
  plan: {
    fr: "Vos dents sont scannées en 3D et le traitement est planifié étape par étape : vous voyez votre futur sourire avant de porter le premier aligneur.",
    en: "Your teeth are scanned in 3D and the treatment is planned step by step: you see your future smile before you wear the first aligner.",
    ar: "تُمسح أسنانك بتقنية ثلاثية الأبعاد ويُخطَّط العلاج خطوة بخطوة: ترى ابتسامتك المستقبلية قبل أن ترتدي أول قالب.",
  } as T,
  principleRule: {
    fr: "Chaque aligneur déplace vos dents d'un petit pas. Tous les 10 jours, vous passez au suivant, jusqu'au sourire prévu.",
    en: "Each aligner moves your teeth one small step. Every 10 days you move on to the next one, until you reach the planned smile.",
    ar: "كل قالب يحرّك أسنانك خطوة صغيرة. كل 10 أيام تنتقل إلى القالب التالي، حتى تصل إلى الابتسامة المخطط لها.",
  } as T,
  sliderCaption: {
    fr: "Une vraie simulation ORALIGN",
    en: "A real ORALIGN simulation",
    ar: "محاكاة حقيقية من ORALIGN",
  } as T,
  sliderLabels: {
    before: { fr: "Avant", en: "Before", ar: "قبل" } as T,
    after: { fr: "Après", en: "After", ar: "بعد" } as T,
    slider: {
      fr: "Comparer avant et après : déplacez le curseur",
      en: "Compare before and after: move the slider",
      ar: "قارن بين قبل وبعد: حرّك المؤشر",
    } as T,
  },
  beforeAlt: {
    fr: "Simulation ORALIGN, arcade inférieure avant traitement : les incisives se chevauchent",
    en: "ORALIGN simulation, lower arch before treatment: the front teeth overlap",
    ar: "محاكاة ORALIGN للفك السفلي قبل العلاج: الأسنان الأمامية متراكبة",
  } as T,
  afterAlt: {
    fr: "Simulation ORALIGN, arcade inférieure après traitement : les incisives sont alignées",
    en: "ORALIGN simulation, lower arch after treatment: the front teeth are aligned",
    ar: "محاكاة ORALIGN للفك السفلي بعد العلاج: الأسنان الأمامية مصطفة",
  } as T,
  facts: [
    {
      value: { fr: "22 h", en: "22 h", ar: "22 ساعة" },
      label: {
        fr: "par jour : le temps de port qui fait avancer le traitement",
        en: "a day: the wear time that moves the treatment forward",
        ar: "في اليوم: مدة الارتداء التي تجعل العلاج يتقدم",
      },
    },
    {
      value: { fr: "10 jours", en: "10 days", ar: "10 أيام" },
      label: {
        fr: "puis vous passez à l'aligneur suivant",
        en: "then you move on to the next aligner",
        ar: "ثم تنتقل إلى القالب التالي",
      },
    },
    {
      value: { fr: "12 à 18 mois", en: "12 to 18 months", ar: "12 إلى 18 شهراً" },
      label: {
        fr: "la durée moyenne ; votre praticien vous donne la vôtre",
        en: "on average; your practitioner tells you yours",
        ar: "في المتوسط؛ طبيبك يحدد مدة علاجك",
      },
    },
  ] as { value: T; label: T }[],
} as const;

// ── 2. The same day, with braces and with ORALIGN ──────────────────────

export type CompareMoment = {
  id: string;
  time: T;
  title: T;
  braces: { text: T; image: ImageKey; alt: T };
  aligners: { text: T; image: ImageKey; alt: T };
};

export const compareCopy = {
  title: {
    fr: "Aligneurs ou bagues ? Vivez la même journée avec les deux.",
    en: "Aligners or braces? Live the same day with both.",
    ar: "تقويم شفاف أم تقويم معدني؟ عِش نفس اليوم مع الاثنين.",
  } as T,
  lead: {
    fr: "Les deux redressent les dents. Ce qui change, c'est votre quotidien.",
    en: "Both straighten teeth. What changes is your everyday life.",
    ar: "الاثنان يقوّمان الأسنان. الفرق في حياتك اليومية.",
  } as T,
  sliderLabel: {
    fr: "Comparer le sourire avec des bagues et avec ORALIGN : déplacez le curseur",
    en: "Compare the smile with braces and with ORALIGN: move the slider",
    ar: "قارن الابتسامة مع التقويم المعدني ومع ORALIGN: حرّك المؤشر",
  } as T,
  sides: {
    braces: { fr: "Avec des bagues", en: "With braces", ar: "مع التقويم المعدني" } as T,
    aligners: { fr: "Avec ORALIGN", en: "With ORALIGN", ar: "مع ORALIGN" } as T,
  },
  morning: {
    id: "matin",
    time: { fr: "08:00", en: "8 am", ar: "08:00" },
    title: { fr: "Devant le miroir", en: "In front of the mirror", ar: "أمام المرآة" },
    braces: {
      text: {
        fr: "Le métal se voit dès le premier sourire.",
        en: "The metal shows from the very first smile.",
        ar: "المعدن يظهر من أول ابتسامة.",
      },
      image: "smileBraces",
      alt: {
        fr: "Sourire avec des bagues métalliques",
        en: "Smile with metal braces",
        ar: "ابتسامة مع تقويم معدني",
      },
    },
    aligners: {
      text: {
        fr: "Transparent, il épouse vos dents : on le remarque à peine.",
        en: "Transparent, it hugs your teeth: people barely notice it.",
        ar: "شفاف ويلتصق بأسنانك: بالكاد يلاحظه أحد.",
      },
      image: "smileAligner",
      alt: {
        fr: "Le même sourire avec un aligneur transparent",
        en: "The same smile with a transparent aligner",
        ar: "نفس الابتسامة مع قالب شفاف",
      },
    },
  } as CompareMoment,
  moments: [
    {
      id: "dejeuner",
      time: { fr: "13:00", en: "1 pm", ar: "13:00" },
      title: { fr: "Le déjeuner", en: "Lunch", ar: "الغداء" },
      braces: {
        text: {
          fr: "Pomme, baguette, maïs, caramel : à éviter, ou à couper en petits morceaux.",
          en: "Apples, baguette, corn, toffee: avoid them, or cut them into small pieces.",
          ar: "التفاح، الخبز، الذرة، الكراميل: تتجنبها أو تقطعها قطعاً صغيرة.",
        },
        image: "bracesFoods",
        alt: {
          fr: "Pomme, pain croustillant, pop-corn, caramels, fruits secs, chewing-gum, maïs",
          en: "Apple, crusty bread, popcorn, toffees, nuts, chewing gum, corn",
          ar: "تفاح، خبز مقرمش، فشار، كراميل، مكسرات، علكة، ذرة",
        },
      },
      aligners: {
        text: {
          fr: "Vous retirez l'aligneur, vous mangez de tout, puis vous le remettez.",
          en: "You take the aligner out, eat whatever you like, then put it back.",
          ar: "تنزع القالب، تأكل ما تشاء، ثم تعيده.",
        },
        image: "alignerApple",
        alt: {
          fr: "Homme qui croque une pomme en terrasse",
          en: "Man biting into an apple on a terrace",
          ar: "رجل يقضم تفاحة في مقهى",
        },
      },
    },
    {
      id: "imprevu",
      time: { fr: "16:00", en: "4 pm", ar: "16:00" },
      title: { fr: "Un imprévu", en: "Something goes wrong", ar: "طارئ" },
      braces: {
        text: {
          fr: "Un fil qui pique la joue, une attache qui se décolle : rendez-vous en urgence.",
          en: "A wire poking your cheek, a bracket coming loose: an emergency visit.",
          ar: "سلك يجرح الخد أو قطعة تنفصل: موعد طارئ عند الطبيب.",
        },
        image: "bracesWire",
        alt: {
          fr: "Jeune homme gêné par un fil de bague qui pique la joue",
          en: "Young man bothered by a brace wire poking his cheek",
          ar: "شاب يتألم من سلك التقويم في خده",
        },
      },
      aligners: {
        text: {
          fr: "Ni fil ni attache collée : les urgences sont très rares.",
          en: "No wire, no glued bracket: emergencies are very rare.",
          ar: "لا سلك ولا قطع ملصقة: الحالات الطارئة نادرة جداً.",
        },
        image: "alignerInHand",
        alt: {
          fr: "Femme souriante qui tient son aligneur transparent",
          en: "Smiling woman holding her transparent aligner",
          ar: "امرأة مبتسمة تمسك قالبها الشفاف",
        },
      },
    },
    {
      id: "photo",
      time: { fr: "19:00", en: "7 pm", ar: "19:00" },
      title: { fr: "Une photo, une fête", en: "A photo, a party", ar: "صورة، حفلة" },
      braces: {
        text: {
          fr: "On finit par cacher son sourire.",
          en: "You end up hiding your smile.",
          ar: "ينتهي بك الأمر إلى إخفاء ابتسامتك.",
        },
        image: "bracesHiddenSmile",
        alt: {
          fr: "Femme qui cache son sourire avec la main",
          en: "Woman hiding her smile behind her hand",
          ar: "امرأة تخفي ابتسامتها بيدها",
        },
      },
      aligners: {
        text: {
          fr: "Vous souriez sans y penser.",
          en: "You smile without thinking about it.",
          ar: "تبتسم دون أن تفكر في الأمر.",
        },
        image: "alignerSmile",
        alt: {
          fr: "Sourire avec un aligneur transparent",
          en: "Smile with a transparent aligner",
          ar: "ابتسامة مع قالب شفاف",
        },
      },
    },
    {
      id: "brossage",
      time: { fr: "22:00", en: "10 pm", ar: "22:00" },
      title: { fr: "Le brossage", en: "Brushing", ar: "تنظيف الأسنان" },
      braces: {
        text: {
          fr: "Une brossette entre chaque attache, après chaque repas.",
          en: "A small brush between every bracket, after every meal.",
          ar: "فرشاة صغيرة بين كل قطعة، بعد كل وجبة.",
        },
        image: "bracesBrushing",
        alt: {
          fr: "Femme qui nettoie ses bagues avec une brossette",
          en: "Woman cleaning her braces with an interdental brush",
          ar: "امرأة تنظف تقويمها بفرشاة صغيرة",
        },
      },
      aligners: {
        text: {
          fr: "Aligneur retiré : brosse à dents et fil dentaire, comme d'habitude.",
          en: "Aligner out: toothbrush and floss, as usual.",
          ar: "تنزع القالب: فرشاة وخيط أسنان كالمعتاد.",
        },
        image: "alignerBrushing",
        alt: {
          fr: "Femme qui se brosse les dents, son aligneur dans l'autre main",
          en: "Woman brushing her teeth, holding her aligner in the other hand",
          ar: "امرأة تنظف أسنانها والقالب في يدها الأخرى",
        },
      },
    },
  ] as CompareMoment[],
  verdict: {
    fr: "Au bout de la journée : le même objectif, et une journée normale.",
    en: "At the end of the day: the same goal, and a normal day.",
    ar: "في آخر اليوم: نفس الهدف، ويوم عادي.",
  } as T,
  verdictAlt: {
    fr: "Aligneur transparent ORALIGN au-dessus de son étui jaune",
    en: "ORALIGN transparent aligner above its yellow case",
    ar: "قالب ORALIGN الشفاف فوق علبته الصفراء",
  } as T,
  illustration: {
    fr: "Images d'illustration.",
    en: "Illustrative images.",
    ar: "صور توضيحية.",
  } as T,
  honestTitle: {
    fr: "L'avis du praticien, en toute franchise",
    en: "The practitioner's honest view",
    ar: "رأي الطبيب بكل صراحة",
  } as T,
  honestText: {
    fr: "Les bagues restent un très bon traitement, utile pour certains cas complexes, et elles travaillent sans que vous ayez à y penser. Les aligneurs vous demandent une seule chose : les porter 22 heures par jour. C'est votre dentiste ou votre orthodontiste qui vous dit ce qui convient à votre cas.",
    en: "Braces remain a very good treatment, useful for some complex cases, and they work without you having to think about them. Aligners ask one thing of you: wear them 22 hours a day. Your dentist or orthodontist tells you what suits your case.",
    ar: "التقويم المعدني يبقى علاجاً جيداً جداً، ومفيداً لبعض الحالات المعقدة، ويعمل دون أن تفكر فيه. أما التقويم الشفاف فيطلب منك شيئاً واحداً: ارتداءه 22 ساعة في اليوم. طبيب الأسنان أو أخصائي التقويم هو من يحدد ما يناسب حالتك.",
  } as T,
  tableCaption: {
    fr: "Aligneurs transparents et bagues : le résumé",
    en: "Transparent aligners and braces: the summary",
    ar: "التقويم الشفاف والتقويم المعدني: الملخص",
  } as T,
  tableHead: {
    criterion: { fr: "Au quotidien", en: "Day to day", ar: "في الحياة اليومية" } as T,
    braces: { fr: "Bagues", en: "Braces", ar: "التقويم المعدني" } as T,
    aligners: { fr: "Aligneurs ORALIGN", en: "ORALIGN aligners", ar: "تقويم ORALIGN الشفاف" } as T,
  },
  tableRows: [
    {
      criterion: { fr: "Ça se voit ?", en: "Does it show?", ar: "هل يظهر؟" },
      braces: { fr: "Oui, du métal sur les dents", en: "Yes, metal on the teeth", ar: "نعم، معدن على الأسنان" },
      aligners: { fr: "À peine : il est transparent", en: "Barely: it is transparent", ar: "بالكاد: إنه شفاف" },
    },
    {
      criterion: { fr: "Manger", en: "Eating", ar: "الأكل" },
      braces: { fr: "Aliments durs et collants à éviter", en: "Hard and sticky foods to avoid", ar: "تجنب الأطعمة الصلبة واللزجة" },
      aligners: { fr: "De tout, aligneur retiré", en: "Anything, aligner out", ar: "كل شيء، بعد نزع القالب" },
    },
    {
      criterion: { fr: "Brossage", en: "Brushing", ar: "التنظيف" },
      braces: { fr: "Long, avec une brossette", en: "Long, with a small brush", ar: "طويل، بفرشاة صغيرة" },
      aligners: { fr: "Normal", en: "As usual", ar: "عادي" },
    },
    {
      criterion: { fr: "Gencives", en: "Gums", ar: "اللثة" },
      braces: { fr: "La plaque se loge autour des attaches", en: "Plaque settles around the brackets", ar: "يتجمع البلاك حول القطع" },
      aligners: { fr: "Bord lisse, au ras de la gencive", en: "Smooth edge along the gum line", ar: "حافة ملساء على خط اللثة" },
    },
    {
      criterion: { fr: "Urgences (fil, attache)", en: "Emergencies (wire, bracket)", ar: "الطوارئ (سلك، قطعة)" },
      braces: { fr: "Possibles", en: "Possible", ar: "ممكنة" },
      aligners: { fr: "Très rares", en: "Very rare", ar: "نادرة جداً" },
    },
    {
      criterion: { fr: "Voir le résultat avant de commencer", en: "See the result before starting", ar: "رؤية النتيجة قبل البدء" },
      braces: { fr: "Selon le praticien", en: "Depends on the practitioner", ar: "حسب الطبيب" },
      aligners: { fr: "Oui, en simulation 3D", en: "Yes, in a 3D simulation", ar: "نعم، بمحاكاة ثلاثية الأبعاد" },
    },
    {
      criterion: { fr: "Ce qu'on vous demande", en: "What it asks of you", ar: "ما يُطلب منك" },
      braces: { fr: "Rien de plus : elles restent collées", en: "Nothing more: they stay glued", ar: "لا شيء: يبقى ملصقاً" },
      aligners: { fr: "Les porter 22 h par jour", en: "Wear them 22 h a day", ar: "ارتداؤه 22 ساعة يومياً" },
    },
  ] as { criterion: T; braces: T; aligners: T }[],
  cta: {
    fr: "Trouver un praticien près de chez moi",
    en: "Find a practitioner near me",
    ar: "ابحث عن طبيب قريب مني",
  } as T,
} as const;

// ── 3. Questions (also the home FAQPage JSON-LD: keep them visible) ────

export const patientFaqCopy = {
  title: {
    fr: "Ce que tout le monde demande",
    en: "What everyone asks",
    ar: "ما يسأل عنه الجميع",
  } as T,
  items: [
    {
      q: { fr: "Est-ce que ça fait mal ?", en: "Does it hurt?", ar: "هل يؤلم؟" },
      a: {
        fr: "On sent une pression les deux ou trois premiers jours de chaque nouvel aligneur : c'est le signe qu'il travaille. Elle passe ensuite.",
        en: "You feel some pressure for the first two or three days of each new aligner: it is the sign that it is working. Then it fades.",
        ar: "تشعر بضغط في أول يومين أو ثلاثة من كل قالب جديد: هذه علامة أنه يعمل. ثم يزول.",
      },
    },
    {
      q: { fr: "Peut-on manger avec un aligneur ?", en: "Can you eat with an aligner?", ar: "هل يمكن الأكل بالقالب؟" },
      a: {
        fr: "Non. On le retire pour manger et pour boire autre chose que de l'eau, on se brosse les dents, puis on le remet.",
        en: "No. You take it out to eat and to drink anything but water, brush your teeth, then put it back.",
        ar: "لا. تنزعه للأكل ولشرب أي شيء غير الماء، تنظف أسنانك، ثم تعيده.",
      },
    },
    {
      q: { fr: "Combien de temps dure un traitement ?", en: "How long does treatment take?", ar: "كم يدوم العلاج؟" },
      a: {
        fr: "En moyenne 12 à 18 mois. Votre praticien vous donne la durée de votre cas après l'examen.",
        en: "12 to 18 months on average. Your practitioner gives you the length of your own case after the exam.",
        ar: "من 12 إلى 18 شهراً في المتوسط. يحدد لك طبيبك مدة حالتك بعد الفحص.",
      },
    },
    {
      q: { fr: "Combien d'heures par jour faut-il le porter ?", en: "How many hours a day must I wear it?", ar: "كم ساعة في اليوم يجب ارتداؤه؟" },
      a: {
        fr: "22 heures par jour. Si vous le portez moins, le traitement dure plus longtemps.",
        en: "22 hours a day. If you wear it less, the treatment takes longer.",
        ar: "22 ساعة في اليوم. إذا ارتديته أقل، يطول العلاج.",
      },
    },
    {
      q: { fr: "Aligneurs ou bagues : lequel choisir ?", en: "Aligners or braces: which one?", ar: "التقويم الشفاف أم المعدني: أيهما أختار؟" },
      a: {
        fr: "Les aligneurs sont transparents et amovibles ; les bagues restent utiles pour certains cas complexes. Votre dentiste ou votre orthodontiste vous dit ce qui convient à votre cas.",
        en: "Aligners are transparent and removable; braces remain useful for some complex cases. Your dentist or orthodontist tells you what suits your case.",
        ar: "التقويم الشفاف شفاف ويُنزع؛ والتقويم المعدني يبقى مفيداً لبعض الحالات المعقدة. طبيب الأسنان أو أخصائي التقويم يحدد ما يناسب حالتك.",
      },
    },
    {
      q: { fr: "Combien coûte un traitement ?", en: "How much does treatment cost?", ar: "كم يكلف العلاج؟" },
      a: {
        fr: "Le prix dépend de votre cas. Il est fixé par votre praticien après la consultation.",
        en: "The price depends on your case. Your practitioner sets it after the consultation.",
        ar: "السعر يعتمد على حالتك. يحدده طبيبك بعد الاستشارة.",
      },
    },
    {
      q: { fr: "À partir de quel âge ?", en: "From what age?", ar: "من أي عمر؟" },
      a: {
        fr: "Adolescents et adultes, et certains enfants avec ORALIGN Prime. Votre praticien vérifie si c'est possible pour vous.",
        en: "Teenagers and adults, and some children with ORALIGN Prime. Your practitioner checks whether it is possible for you.",
        ar: "المراهقون والبالغون، وبعض الأطفال مع ORALIGN Prime. يتحقق طبيبك إن كان ذلك ممكناً لك.",
      },
    },
    {
      q: { fr: "Comment commencer ?", en: "How do I start?", ar: "كيف أبدأ؟" },
      a: {
        fr: "Trouvez un praticien partenaire près de chez vous et demandez un rendez-vous en ligne.",
        en: "Find a partner practitioner near you and request an appointment online.",
        ar: "ابحث عن طبيب شريك قريب منك واطلب موعداً عبر الإنترنت.",
      },
    },
  ] as { q: T; a: T }[],
} as const;

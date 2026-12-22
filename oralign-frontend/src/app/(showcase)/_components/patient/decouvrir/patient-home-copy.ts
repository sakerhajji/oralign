import type { Lang } from "../../../_lib/i18n/dict";

/**
 * Copy of the patient home sections added in December 2026 (what an
 * aligner is, the day with braces vs the day with ORALIGN, the 3D plan,
 * the journey, the questions). Written for someone who knows nothing about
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
  alignerInCase: { src: "/showcase/patient/aligner-in-case.a820304a.webp", ratio: 1200 / 675 },
  alignerSmile: { src: "/showcase/patient/aligner-smile.71c6dcf6.webp", ratio: 960 / 724 },
  bracesSmile: { src: "/showcase/patient/braces-smile.55948645.webp", ratio: 960 / 724 },
  alignerOnTeeth: { src: "/showcase/patient/aligner-on-teeth.da15346d.webp", ratio: 1100 / 825 },
  bracesFoods: { src: "/showcase/patient/braces-foods.ec281a36.webp", ratio: 960 / 720 },
  alignerApple: { src: "/showcase/patient/aligner-apple.175b4d8f.webp", ratio: 960 / 724 },
  bracesWire: { src: "/showcase/patient/braces-wire.ee3670c6.webp", ratio: 960 / 724 },
  alignerInHand: { src: "/showcase/patient/aligner-in-hand.84fe681a.webp", ratio: 960 / 724 },
  bracesHiddenSmile: { src: "/showcase/patient/braces-hidden-smile.90758ca2.webp", ratio: 960 / 724 },
  bracesBrushing: { src: "/showcase/patient/braces-brushing.ac15ef05.webp", ratio: 960 / 724 },
  alignerBrushing: { src: "/showcase/patient/aligner-brushing.c23d44a3.webp", ratio: 1100 / 825 },
  bracesGums: { src: "/showcase/patient/braces-gums.f20e8db0.webp", ratio: 1100 / 825 },
  alignerGumline: { src: "/showcase/patient/aligner-gumline.36332a4c.webp", ratio: 1100 / 825 },
  planningExpert: { src: "/showcase/patient/planning-expert.b003c180.webp", ratio: 1100 / 830 },
  planningTablet: { src: "/showcase/patient/planning-tablet.44697912.webp", ratio: 1100 / 830 },
  planningPhone: { src: "/showcase/patient/planning-phone.8151b8f6.webp", ratio: 1100 / 830 },
  simulationBefore: { src: "/showcase/patient/simulation-before.127d9863.webp", ratio: 1005 / 800 },
  simulationAfter: { src: "/showcase/patient/simulation-after.a58f3872.webp", ratio: 1005 / 800 },
} as const;

type ImageKey = keyof typeof PATIENT_IMAGES;

// ── 1. What an aligner is + how it moves teeth ─────────────────────────

export const basicsCopy = {
  eyebrow: { fr: "Pour commencer", en: "First things first", ar: "لنبدأ من البداية" } as T,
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
  chips: [
    { fr: "Transparent", en: "Transparent", ar: "شفاف" },
    { fr: "Sur mesure", en: "Made to measure", ar: "على المقاس" },
    { fr: "Amovible", en: "Removable", ar: "يُنزع ويُركَّب" },
  ] as T[],
  imageAlt: {
    fr: "Aligneur transparent ORALIGN au-dessus de son étui jaune",
    en: "ORALIGN transparent aligner above its yellow case",
    ar: "قالب ORALIGN الشفاف فوق علبته الصفراء",
  } as T,
  principleTitle: {
    fr: "Un petit pas à chaque aligneur",
    en: "One small step with each aligner",
    ar: "خطوة صغيرة مع كل قالب",
  } as T,
  principleRule: {
    fr: "Chaque aligneur déplace vos dents d'un petit pas. Tous les 10 jours, vous passez au suivant, jusqu'au sourire prévu.",
    en: "Each aligner moves your teeth one small step. Every 10 days you move on to the next one, until you reach the planned smile.",
    ar: "كل قالب يحرّك أسنانك خطوة صغيرة. كل 10 أيام تنتقل إلى القالب التالي، حتى تصل إلى الابتسامة المخطط لها.",
  } as T,
  sliderCaption: {
    fr: "Une vraie simulation ORALIGN. Faites glisser pour comparer avant et après.",
    en: "A real ORALIGN simulation. Slide to compare before and after.",
    ar: "محاكاة حقيقية من ORALIGN. اسحب للمقارنة بين قبل وبعد.",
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

export type CompareSide = "braces" | "aligners";

export type CompareMoment = {
  id: string;
  time: T;
  title: T;
  braces: { text: T; image: ImageKey; alt: T };
  aligners: { text: T; image: ImageKey; alt: T };
};

export const compareCopy = {
  eyebrow: { fr: "Comparer", en: "Compare", ar: "قارن" } as T,
  title: {
    fr: "Aligneurs ou bagues ? Vivez la même journée avec les deux.",
    en: "Aligners or braces? Live the same day with both.",
    ar: "تقويم شفاف أم تقويم معدني؟ عِش نفس اليوم مع الاثنين.",
  } as T,
  lead: {
    fr: "Les deux redressent les dents. Ce qui change, c'est votre quotidien. Choisissez, puis suivez la journée.",
    en: "Both straighten teeth. What changes is your everyday life. Pick one, then follow the day.",
    ar: "الاثنان يقوّمان الأسنان. الفرق في حياتك اليومية. اختر، ثم تابع اليوم.",
  } as T,
  switchLabel: {
    fr: "Choisir le traitement de la journée",
    en: "Choose the treatment for the day",
    ar: "اختر علاج اليوم",
  } as T,
  sides: {
    braces: { fr: "Avec des bagues", en: "With braces", ar: "مع التقويم المعدني" } as T,
    aligners: { fr: "Avec ORALIGN", en: "With ORALIGN", ar: "مع ORALIGN" } as T,
  },
  moments: [
    {
      id: "matin",
      time: { fr: "08:00", en: "8 am", ar: "08:00" },
      title: { fr: "Devant le miroir", en: "In front of the mirror", ar: "أمام المرآة" },
      braces: {
        text: {
          fr: "Le métal se voit dès le premier sourire.",
          en: "The metal shows from the very first smile.",
          ar: "المعدن يظهر من أول ابتسامة.",
        },
        image: "bracesSmile",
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
        image: "alignerOnTeeth",
        alt: {
          fr: "Aligneur transparent en place sur les dents",
          en: "Transparent aligner in place on the teeth",
          ar: "قالب شفاف مركّب على الأسنان",
        },
      },
    },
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
    {
      id: "gencives",
      time: { fr: "Des mois plus tard", en: "Months later", ar: "بعد أشهر" },
      title: { fr: "Les gencives", en: "The gums", ar: "اللثة" },
      braces: {
        text: {
          fr: "Si la plaque reste autour des attaches, la gencive peut gonfler et des taches blanches peuvent marquer l'émail.",
          en: "If plaque stays around the brackets, the gums can swell and white spots can mark the enamel.",
          ar: "إذا بقيت البلاك حول القطع، قد تنتفخ اللثة وقد تظهر بقع بيضاء على المينا.",
        },
        image: "bracesGums",
        alt: {
          fr: "Dents avec des bagues : gencive rouge et gonflée",
          en: "Teeth with braces: red, swollen gums",
          ar: "أسنان مع تقويم معدني: لثة حمراء ومنتفخة",
        },
      },
      aligners: {
        text: {
          fr: "Lisse et découpé au ras de la gencive : rien pour retenir la plaque.",
          en: "Smooth and trimmed along the gum line: nothing to trap plaque.",
          ar: "أملس ومقصوص على حافة اللثة: لا شيء يحبس البلاك.",
        },
        image: "alignerGumline",
        alt: {
          fr: "Gros plan : le bord de l'aligneur suit le contour de la gencive",
          en: "Close-up: the aligner edge follows the gum line",
          ar: "صورة قريبة: حافة القالب تتبع خط اللثة",
        },
      },
    },
  ] as CompareMoment[],
  verdict: {
    braces: {
      fr: "Au bout de la journée : un traitement qui marche… et beaucoup de contraintes.",
      en: "At the end of the day: a treatment that works… and a lot of constraints.",
      ar: "في آخر اليوم: علاج فعّال… لكن مع قيود كثيرة.",
    } as T,
    aligners: {
      fr: "Au bout de la journée : le même objectif, et une journée normale.",
      en: "At the end of the day: the same goal, and a normal day.",
      ar: "في آخر اليوم: نفس الهدف، ويوم عادي.",
    } as T,
  },
  tryOther: {
    braces: { fr: "Voir la même journée avec ORALIGN", en: "See the same day with ORALIGN", ar: "شاهد نفس اليوم مع ORALIGN" } as T,
    aligners: { fr: "Revoir la journée avec des bagues", en: "See the day with braces again", ar: "شاهد اليوم مع التقويم المعدني" } as T,
  },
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
      criterion: { fr: "Ça se voit ?", en: "Does it show?", ar: "هل يظهر؟" },
      braces: { fr: "Oui, du métal sur les dents", en: "Yes, metal on the teeth", ar: "نعم، معدن على الأسنان" },
      aligners: { fr: "À peine : il est transparent", en: "Barely: it is transparent", ar: "بالكاد: إنه شفاف" },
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
      braces: { fr: "Rien de plus : elles restent collées", en: "Nothing more: they stay glued", ar: "لا شيء: يبقى ملصقاً" },
      aligners: { fr: "Les porter 22 h par jour", en: "Wear them 22 h a day", ar: "ارتداؤه 22 ساعة يومياً" },
    },
  ] as { criterion: T; braces: T; aligners: T }[],
  cta: {
    fr: "Trouver un praticien près de chez moi",
    en: "Find a practitioner near me",
    ar: "ابحث عن طبيب قريب مني",
  } as T,
} as const;

// ── 3. The plan, seen before the first aligner ─────────────────────────

export const digitalCopy = {
  eyebrow: { fr: "L'orthodontie digitale", en: "Digital orthodontics", ar: "التقويم الرقمي" } as T,
  title: {
    fr: "Votre futur sourire, visible avant de commencer",
    en: "Your future smile, visible before you start",
    ar: "ابتسامتك المستقبلية، تراها قبل أن تبدأ",
  } as T,
  lead: {
    fr: "Vos dents sont scannées en 3D. Le traitement est planifié étape par étape sur ordinateur, et vous voyez le résultat avant de porter votre premier aligneur.",
    en: "Your teeth are scanned in 3D. The treatment is planned step by step on a computer, and you see the result before you wear your first aligner.",
    ar: "تُمسح أسنانك بتقنية ثلاثية الأبعاد. يُخطَّط العلاج خطوة بخطوة على الحاسوب، وترى النتيجة قبل أن ترتدي أول قالب.",
  } as T,
  cards: [
    {
      image: "planningExpert",
      title: { fr: "Planifié en 3D", en: "Planned in 3D", ar: "مخطط بتقنية ثلاثية الأبعاد" },
      text: {
        fr: "Chaque mouvement de dent est prévu à l'avance.",
        en: "Every tooth movement is planned in advance.",
        ar: "كل حركة سن مخطط لها مسبقاً.",
      },
      alt: {
        fr: "Un spécialiste planifie un traitement sur un modèle 3D des dents",
        en: "A specialist plans a treatment on a 3D model of the teeth",
        ar: "مختص يخطط العلاج على نموذج ثلاثي الأبعاد للأسنان",
      },
    },
    {
      image: "planningTablet",
      title: { fr: "Expliqué par votre praticien", en: "Explained by your practitioner", ar: "يشرحه لك طبيبك" },
      text: {
        fr: "Il vous montre la simulation au cabinet.",
        en: "They show you the simulation at the practice.",
        ar: "يعرض عليك المحاكاة في العيادة.",
      },
      alt: {
        fr: "Une praticienne montre à sa patiente la simulation 3D de son sourire sur une tablette",
        en: "A practitioner shows her patient the 3D simulation of her smile on a tablet",
        ar: "طبيبة تعرض على مريضتها محاكاة ابتسامتها على جهاز لوحي",
      },
    },
    {
      image: "planningPhone",
      title: { fr: "Sur votre téléphone", en: "On your phone", ar: "على هاتفك" },
      text: {
        fr: "Vous recevez un lien pour revoir votre simulation chez vous.",
        en: "You get a link to look at your simulation again at home.",
        ar: "تستلم رابطاً لتشاهد المحاكاة من جديد في بيتك.",
      },
      alt: {
        fr: "Une patiente regarde la simulation 3D de ses dents sur son téléphone",
        en: "A patient looks at the 3D simulation of her teeth on her phone",
        ar: "مريضة تشاهد محاكاة أسنانها على هاتفها",
      },
    },
  ] as { image: ImageKey; title: T; text: T; alt: T }[],
  illustration: { fr: "Images d'illustration.", en: "Illustrative images.", ar: "صور توضيحية." } as T,
} as const;

// ── 4. The journey, in five steps ──────────────────────────────────────

export const journeyCopy = {
  eyebrow: { fr: "Le parcours", en: "The journey", ar: "المسار" } as T,
  title: {
    fr: "Du premier rendez-vous au sourire final",
    en: "From the first visit to the final smile",
    ar: "من أول موعد إلى الابتسامة النهائية",
  } as T,
  steps: [
    {
      image: "/showcase/oralign-consultation.webp",
      title: { fr: "Consultation", en: "Consultation", ar: "الاستشارة" },
      text: {
        fr: "Votre praticien examine votre sourire et vérifie que les aligneurs vous conviennent.",
        en: "Your practitioner examines your smile and checks that aligners suit you.",
        ar: "يفحص طبيبك ابتسامتك ويتأكد أن التقويم الشفاف يناسبك.",
      },
    },
    {
      image: "/showcase/oralign-3d-scan.webp",
      title: { fr: "Empreinte 3D", en: "3D impression", ar: "طبعة ثلاثية الأبعاد" },
      text: {
        fr: "Une empreinte de vos dents, le plus souvent par scanner : rapide et sans pâte.",
        en: "An impression of your teeth, usually with a scanner: quick, with no paste.",
        ar: "طبعة لأسنانك، غالباً بالماسح الضوئي: سريعة وبدون عجينة.",
      },
    },
    {
      image: "/showcase/oralign-future-smile.webp",
      title: { fr: "Simulation", en: "Simulation", ar: "المحاكاة" },
      text: {
        fr: "Vous voyez en 3D chaque étape de votre traitement, avant de commencer.",
        en: "You see every step of your treatment in 3D, before you start.",
        ar: "ترى كل مراحل علاجك بتقنية ثلاثية الأبعاد قبل أن تبدأ.",
      },
    },
    {
      image: "/showcase/oralign-wear-aligner.webp",
      title: { fr: "Port des aligneurs", en: "Wearing the aligners", ar: "ارتداء القوالب" },
      text: {
        fr: "22 heures par jour, un nouvel aligneur tous les 10 jours, et des contrôles chez votre praticien.",
        en: "22 hours a day, a new aligner every 10 days, and check-ups with your practitioner.",
        ar: "22 ساعة في اليوم، قالب جديد كل 10 أيام، ومراجعات عند طبيبك.",
      },
    },
    {
      image: "/showcase/oralign-discreet-smile.webp",
      title: { fr: "Contention", en: "Retention", ar: "التثبيت" },
      text: {
        fr: "Votre résultat est stabilisé pour durer.",
        en: "Your result is stabilised so it lasts.",
        ar: "تُثبَّت النتيجة لتدوم.",
      },
    },
  ] as { image: string; title: T; text: T }[],
} as const;

// ── 5. Questions (also the home FAQPage JSON-LD: keep them visible) ────

export const patientFaqCopy = {
  eyebrow: { fr: "Vos questions", en: "Your questions", ar: "أسئلتكم" } as T,
  title: {
    fr: "Ce que tout le monde demande",
    en: "What everyone asks",
    ar: "ما يسأل عنه الجميع",
  } as T,
  items: [
    {
      q: { fr: "Est-ce que ça fait mal ?", en: "Does it hurt?", ar: "هل يؤلم؟" },
      a: {
        fr: "On sent une pression les deux ou trois premiers jours de chaque nouvel aligneur : c'est le signe qu'il travaille. Elle passe ensuite.",
        en: "You feel some pressure for the first two or three days of each new aligner: it is the sign that it is working. Then it fades.",
        ar: "تشعر بضغط في أول يومين أو ثلاثة من كل قالب جديد: هذه علامة أنه يعمل. ثم يزول.",
      },
    },
    {
      q: { fr: "Peut-on manger avec un aligneur ?", en: "Can you eat with an aligner?", ar: "هل يمكن الأكل بالقالب؟" },
      a: {
        fr: "Non. On le retire pour manger et pour boire autre chose que de l'eau, on se brosse les dents, puis on le remet.",
        en: "No. You take it out to eat and to drink anything but water, brush your teeth, then put it back.",
        ar: "لا. تنزعه للأكل ولشرب أي شيء غير الماء، تنظف أسنانك، ثم تعيده.",
      },
    },
    {
      q: { fr: "Combien de temps dure un traitement ?", en: "How long does treatment take?", ar: "كم يدوم العلاج؟" },
      a: {
        fr: "En moyenne 12 à 18 mois. Votre praticien vous donne la durée de votre cas après l'examen.",
        en: "12 to 18 months on average. Your practitioner gives you the length of your own case after the exam.",
        ar: "من 12 إلى 18 شهراً في المتوسط. يحدد لك طبيبك مدة حالتك بعد الفحص.",
      },
    },
    {
      q: { fr: "Combien d'heures par jour faut-il le porter ?", en: "How many hours a day must I wear it?", ar: "كم ساعة في اليوم يجب ارتداؤه؟" },
      a: {
        fr: "22 heures par jour. Si vous le portez moins, le traitement dure plus longtemps.",
        en: "22 hours a day. If you wear it less, the treatment takes longer.",
        ar: "22 ساعة في اليوم. إذا ارتديته أقل، يطول العلاج.",
      },
    },
    {
      q: { fr: "Aligneurs ou bagues : lequel choisir ?", en: "Aligners or braces: which one?", ar: "التقويم الشفاف أم المعدني: أيهما أختار؟" },
      a: {
        fr: "Les aligneurs sont transparents et amovibles ; les bagues restent utiles pour certains cas complexes. Votre dentiste ou votre orthodontiste vous dit ce qui convient à votre cas.",
        en: "Aligners are transparent and removable; braces remain useful for some complex cases. Your dentist or orthodontist tells you what suits your case.",
        ar: "التقويم الشفاف شفاف ويُنزع؛ والتقويم المعدني يبقى مفيداً لبعض الحالات المعقدة. طبيب الأسنان أو أخصائي التقويم يحدد ما يناسب حالتك.",
      },
    },
    {
      q: { fr: "Combien coûte un traitement ?", en: "How much does treatment cost?", ar: "كم يكلف العلاج؟" },
      a: {
        fr: "Le prix dépend de votre cas. Il est fixé par votre praticien après la consultation.",
        en: "The price depends on your case. Your practitioner sets it after the consultation.",
        ar: "السعر يعتمد على حالتك. يحدده طبيبك بعد الاستشارة.",
      },
    },
    {
      q: { fr: "À partir de quel âge ?", en: "From what age?", ar: "من أي عمر؟" },
      a: {
        fr: "Adolescents et adultes, et certains enfants avec ORALIGN Prime. Votre praticien vérifie si c'est possible pour vous.",
        en: "Teenagers and adults, and some children with ORALIGN Prime. Your practitioner checks whether it is possible for you.",
        ar: "المراهقون والبالغون، وبعض الأطفال مع ORALIGN Prime. يتحقق طبيبك إن كان ذلك ممكناً لك.",
      },
    },
    {
      q: { fr: "Comment commencer ?", en: "How do I start?", ar: "كيف أبدأ؟" },
      a: {
        fr: "Trouvez un praticien partenaire près de chez vous et demandez un rendez-vous en ligne.",
        en: "Find a partner practitioner near you and request an appointment online.",
        ar: "ابحث عن طبيب شريك قريب منك واطلب موعداً عبر الإنترنت.",
      },
    },
  ] as { q: T; a: T }[],
} as const;

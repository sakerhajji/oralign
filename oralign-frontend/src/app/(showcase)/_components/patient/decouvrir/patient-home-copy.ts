import type { Lang } from "../../../_lib/i18n/dict";

/**
 * Copy of the patient home, from the owner's own mockup (January 2027):
 * what an aligner is, aligners or braces, the series, the five steps, the
 * three rules and the four questions everyone asks. Written for someone
 * who knows nothing about orthodontics: short words, one idea per line.
 *
 * The clinical statements are the owner's. The illustrated pictures are
 * said to be illustrations; the photographs of real patients are said to
 * be real.
 */

export type T = Record<Lang, string>;
const t = (fr: string, en: string, ar: string): T => ({ fr, en, ar });

/** Hashed file names: public/showcase is served immutable for a year. */
export const PATIENT_IMAGES = {
  caseOpen: "/showcase/patient/aligner-in-open-case.d47d8cd5.webp",
  onTeeth: "/showcase/patient/aligner-on-teeth.8d188092.webp",
  gumLine: "/showcase/patient/aligner-gum-line.df0f4eaf.webp",
  // One frame, one smile (the owner's pictures, 1585 x 992): the slider
  // wipes between them. The skin of the braces picture was given the tone
  // of the other one, so that only the teeth change under the line.
  smileBraces: "/showcase/patient/smile-braces.5ffa5705.webp",
  smileAligner: "/showcase/patient/smile-aligner.0befc370.webp",
  // On the page's own ground (Porcelain Mist), so the arch floats on it.
  simulationBefore: "/showcase/patient/simulation-before-mist.20d9ccaa.webp",
  simulationAfter: "/showcase/patient/simulation-after-mist.f2284f02.webp",
  planning: "/showcase/patient/planning-3d.eefb5c87.webp",
  simulationTablet: "/showcase/patient/simulation-tablet.06619e4f.webp",
  simulationReceived: "/showcase/patient/simulation-received.b9a1c8d6.webp",
  bracesFoods: "/showcase/patient/braces-foods.ec281a36.webp",
  bracesWire: "/showcase/patient/braces-wire.81ed62ff.webp",
  bracesHiddenSmile: "/showcase/patient/braces-hidden-smile.4265de23.webp",
  bracesBrushing: "/showcase/patient/braces-brushing.acec32ed.webp",
  alignerApple: "/showcase/patient/aligner-apple.175b4d8f.webp",
  alignerInHand: "/showcase/patient/aligner-in-hand.84fe681a.webp",
  alignerSeaside: "/showcase/patient/aligner-seaside.42a62352.webp",
  alignerBrushing: "/showcase/patient/aligner-brushing.f55c0c87.webp",
  gumsPlaque: "/showcase/patient/gums-plaque.8a99ddb3.webp",
  gumsSwollen: "/showcase/patient/gums-swollen.5474450c.webp",
  gumsStains: "/showcase/patient/gums-stains.e87ed333.webp",
} as const;

type Photo = {
  image: keyof typeof PATIENT_IMAGES;
  alt: T;
  title: T;
  text: T;
  /** object-position, when the subject is not in the middle. */
  position?: string;
};

export const sliderCopy = {
  before: t("Avant", "Before", "قبل"),
  after: t("Après", "After", "بعد"),
  label: t(
    "Comparer avant et après : déplacez le curseur",
    "Compare before and after: move the slider",
    "قارن بين قبل وبعد: حرّك المؤشر",
  ),
} as const;

// ── 1. What an aligner is ──────────────────────────────────────────────

export const alignerCopy = {
  title: t("C'est quoi, un aligneur ?", "What is an aligner?", "ما هو القالب الشفاف؟"),
  lead: t(
    "Une gouttière transparente et très fine, faite sur mesure, qui se clipse sur vos dents et se retire avec les doigts.",
    "A very thin, clear, custom-made tray that clips onto your teeth and comes off with your fingers.",
    "قالب شفاف ورقيق جداً، مصنوع على مقاس أسنانك، يُثبَّت عليها ويُنزع بالأصابع.",
  ),
  photosLabel: t("L'aligneur en deux photos", "The aligner in two photos", "القالب في صورتين"),
  photos: [
    {
      image: "caseOpen",
      alt: t(
        "Aligneur transparent ORALIGN posé dans son étui jaune ouvert, avec son miroir",
        "Clear ORALIGN aligner in its open yellow case, with its mirror",
        "قالب ORALIGN شفاف في علبته الصفراء المفتوحة مع مرآتها",
      ),
      title: t("Hors de la bouche", "Out of the mouth", "خارج الفم"),
      text: t("Fin, transparent, rangé dans son étui.", "Thin, clear, stored in its case.", "رقيق وشفاف ومحفوظ في علبته."),
    },
    {
      image: "smileAligner",
      alt: t(
        "Sourire avec un aligneur transparent presque invisible",
        "Smile with an almost invisible clear aligner",
        "ابتسامة مع قالب شفاف يكاد لا يُرى",
      ),
      title: t("En bouche", "In the mouth", "داخل الفم"),
      text: t("Presque invisible, même de près.", "Almost invisible, even up close.", "يكاد لا يُرى، حتى عن قرب."),
    },
  ] as Photo[],
  sceneAlt: t(
    "L'aligneur transparent ORALIGN sort de son étui jaune ouvert",
    "The clear ORALIGN aligner rises out of its open yellow case",
    "قالب ORALIGN الشفاف يخرج من علبته الصفراء المفتوحة",
  ),
  words: [
    t("Transparent", "Clear", "شفاف"),
    t("Sur mesure", "Custom-made", "على المقاس"),
    t("Amovible", "Removable", "قابل للنزع"),
  ],
} as const;

// ── 2. Aligners or braces ──────────────────────────────────────────────

export const compareCopy = {
  title: t("Aligneurs ou bagues ?", "Aligners or braces?", "التقويم الشفاف أم المعدني؟"),
  sliderLabel: t(
    "Comparer les bagues et les aligneurs : déplacez le curseur",
    "Compare braces and aligners: move the slider",
    "قارن بين التقويم المعدني والشفاف: حرّك المؤشر",
  ),
  bracesAlt: t("Sourire avec des bagues métalliques", "Smile with metal braces", "ابتسامة مع تقويم معدني"),
  alignersAlt: t("Sourire avec un aligneur transparent", "Smile with a clear aligner", "ابتسامة مع قالب شفاف"),
  braces: t("Les bagues", "Braces", "التقويم المعدني"),
  aligners: t("Les aligneurs", "Aligners", "القوالب الشفافة"),
  rows: [
    { braces: t("Visibles", "Visible", "ظاهر"), aligners: t("Presque invisibles", "Almost invisible", "تكاد لا تُرى") },
    {
      braces: t("Collées jour et nuit", "Bonded day and night", "ملتصق ليلاً ونهاراً"),
      aligners: t("Amovibles", "Removable", "قابلة للنزع"),
    },
    {
      braces: t("Aliments interdits", "Forbidden foods", "أطعمة ممنوعة"),
      aligners: t("Vous mangez de tout", "You eat everything", "تأكل كل شيء"),
    },
    {
      braces: t("Urgences possibles", "Possible emergencies", "حالات طارئة محتملة"),
      aligners: t("Très peu d'urgences", "Very few emergencies", "حالات طارئة قليلة جداً"),
    },
    {
      braces: t("Gencives souvent irritées", "Gums often irritated", "لثة متهيّجة في أحيان كثيرة"),
      aligners: t("Gencives préservées", "Gums protected", "لثة محميّة"),
    },
  ],
  withAligners: {
    title: t("Ce qui change avec ORALIGN", "What changes with ORALIGN", "ما الذي يتغيّر مع ORALIGN"),
    photos: [
      {
        image: "alignerApple",
        alt: t("Patient croquant une pomme en terrasse", "Patient biting into an apple on a terrace", "مريض يقضم تفاحة على شرفة"),
        title: t("Vous mangez de tout", "You eat everything", "تأكل كل شيء"),
        text: t("Vous retirez l'aligneur le temps du repas.", "You take the aligner out while you eat.", "تنزع القالب أثناء الأكل."),
      },
      {
        image: "alignerInHand",
        alt: t("Patiente tenant son aligneur transparent", "Patient holding her clear aligner", "مريضة تمسك قالبها الشفاف"),
        title: t("Vous gardez la main", "You stay in control", "أنت من يتحكّم"),
        text: t("Il se retire en deux secondes.", "It comes out in two seconds.", "يُنزع في ثانيتين."),
      },
      {
        image: "alignerSeaside",
        alt: t(
          "Une femme souriante, son aligneur transparent à la main, en bord de mer",
          "A smiling woman by the sea, her clear aligner in her hand",
          "امرأة مبتسمة على شاطئ البحر وفي يدها قالبها الشفاف",
        ),
        position: "50% 18%",
        title: t("Personne ne le remarque", "Nobody notices", "لا أحد يلاحظه"),
        text: t("Vous souriez sans y penser.", "You smile without thinking about it.", "تبتسم دون أن تفكّر فيه."),
      },
    ] as Photo[],
    gumsTitle: t("Et les gencives sont préservées", "And the gums are protected", "واللثة محميّة"),
    gumsText: t(
      "L'aligneur épouse la dent et s'arrête au bord de la gencive.",
      "The aligner hugs the tooth and stops at the gum line.",
      "يلتصق القالب بالسنّ ويتوقف عند حافة اللثة.",
    ),
    gums: [
      {
        image: "onTeeth",
        alt: t(
          "Aligneur transparent en place sur les dents, gencives roses et saines",
          "Clear aligner in place on the teeth, pink healthy gums",
          "قالب شفاف على الأسنان مع لثة وردية سليمة",
        ),
        title: t("Il épouse la dent", "It hugs the tooth", "يلتصق بالسنّ"),
        text: t(
          "Lisse, sans bague ni fil pour retenir la plaque.",
          "Smooth, with no bracket or wire to trap plaque.",
          "أملس، بلا حاصرات ولا سلك يحتجز البلاك.",
        ),
      },
      {
        image: "gumLine",
        alt: t(
          "Gros plan : le bord de l'aligneur suit le contour de la gencive sans la recouvrir",
          "Close-up: the edge of the aligner follows the gum line without covering it",
          "عن قرب: حافة القالب تتبع خط اللثة دون أن تغطّيها",
        ),
        title: t("Il s'arrête au bord de la gencive", "It stops at the gum line", "يتوقف عند حافة اللثة"),
        text: t("Découpé au laser, il ne la touche pas.", "Laser-cut, it does not touch the gum.", "مقصوص بالليزر، ولا يلامس اللثة."),
      },
      {
        image: "alignerBrushing",
        alt: t(
          "Patiente qui se brosse les dents, son aligneur retiré",
          "Patient brushing her teeth with her aligner out",
          "مريضة تنظّف أسنانها بعد نزع القالب",
        ),
        title: t("Un brossage normal", "Normal brushing", "تنظيف عادي"),
        text: t(
          "Aligneur retiré, brosse et fil dentaire comme d'habitude.",
          "Aligner out, brush and floss as usual.",
          "بعد نزع القالب، فرشاة وخيط أسنان كالمعتاد.",
        ),
      },
    ] as Photo[],
    note: t(
      "Images d'illustration. Les bagues restent un traitement efficace, avec un brossage très soigneux : votre praticien vérifie si les aligneurs conviennent à votre cas. Les aligneurs se portent 22 heures par jour, sur des dents brossées.",
      "Illustrative images. Braces remain an effective treatment, with very careful brushing: your practitioner checks whether aligners suit your case. Aligners are worn 22 hours a day, on brushed teeth.",
      "صور توضيحية. يبقى التقويم المعدني علاجاً فعّالاً مع تنظيف دقيق جداً: يتحقق طبيبك ممّا إذا كانت القوالب الشفافة تناسب حالتك. تُرتدى القوالب 22 ساعة في اليوم على أسنان نظيفة.",
    ),
  },
  withBraces: {
    title: t(
      "Ce que les bagues imposent au quotidien",
      "What braces mean day to day",
      "ما يفرضه التقويم المعدني يومياً",
    ),
    photos: [
      {
        image: "bracesWire",
        alt: t(
          "Patient avec des bagues, gêné par un fil qui pique la joue",
          "Patient with braces bothered by a wire poking the cheek",
          "مريض بتقويم معدني يزعجه سلك يخز خدّه",
        ),
        title: t("Le fil qui pique", "The poking wire", "السلك الذي يخز"),
        text: t(
          "Il blesse la joue : rendez-vous en urgence.",
          "It hurts the cheek: an emergency appointment.",
          "يجرح الخد: موعد طارئ.",
        ),
      },
      {
        image: "bracesFoods",
        alt: t(
          "Pomme, pain croustillant, pop-corn, caramels, fruits secs, chewing-gum, maïs",
          "Apple, crusty bread, popcorn, caramels, nuts, chewing gum, corn",
          "تفاح، خبز مقرمش، فشار، كراميل، مكسرات، علكة، ذرة",
        ),
        title: t("Les aliments interdits", "Forbidden foods", "الأطعمة الممنوعة"),
        text: t("Tout ce qui est dur ou collant.", "Anything hard or sticky.", "كل ما هو صلب أو لاصق."),
      },
      {
        image: "bracesBrushing",
        alt: t(
          "Patiente nettoyant ses bagues avec une brossette",
          "Patient cleaning her braces with an interdental brush",
          "مريضة تنظّف تقويمها بفرشاة صغيرة",
        ),
        title: t("Le brossage compliqué", "Complicated brushing", "تنظيف معقّد"),
        text: t(
          "Brossette entre chaque attache, après chaque repas.",
          "A small brush between each bracket, after every meal.",
          "فرشاة صغيرة بين كل حاصرة وأخرى، بعد كل وجبة.",
        ),
      },
      {
        image: "bracesHiddenSmile",
        alt: t(
          "Patiente avec des bagues cachant son sourire avec la main",
          "Patient with braces hiding her smile behind her hand",
          "مريضة بتقويم معدني تخفي ابتسامتها بيدها",
        ),
        title: t("Le sourire qu'on cache", "The smile you hide", "الابتسامة التي نخفيها"),
        text: t(
          "Le métal se voit au travail et sur les photos.",
          "Metal shows at work and in photos.",
          "المعدن يظهر في العمل وفي الصور.",
        ),
      },
    ] as Photo[],
    gumsTitle: t("Et les gencives en souffrent", "And the gums suffer", "واللثة تتأثر"),
    gumsText: t(
      "Quand la brosse passe mal, la plaque reste : la gencive gonfle, puis les caries arrivent.",
      "When the brush cannot reach, plaque stays: the gum swells, then cavities appear.",
      "عندما لا تصل الفرشاة جيداً، يبقى البلاك: تنتفخ اللثة ثم يظهر التسوّس.",
    ),
    gums: [
      {
        image: "gumsPlaque",
        alt: t(
          "Photo réelle : dents avec des bagues métalliques, dépôts de plaque le long des gencives, en haut et en bas",
          "Real photo: teeth with metal braces, plaque deposits along the upper and lower gums",
          "صورة حقيقية: أسنان بتقويم معدني مع ترسّبات بلاك على طول اللثة العلوية والسفلية",
        ),
        title: t("La plaque s'accroche", "Plaque clings", "البلاك يلتصق"),
        text: t(
          "La brosse passe mal entre les bagues et sous le fil.",
          "The brush struggles between the brackets and under the wire.",
          "تمرّ الفرشاة بصعوبة بين الحاصرات وتحت السلك.",
        ),
      },
      {
        image: "gumsSwollen",
        alt: t(
          "Photo réelle, gros plan : gencive rouge et gonflée entre les deux dents de devant, autour des bagues",
          "Real close-up photo: red, swollen gum between the two front teeth, around the braces",
          "صورة حقيقية عن قرب: لثة حمراء ومنتفخة بين السنّين الأماميين حول التقويم",
        ),
        title: t("La gencive gonfle", "The gum swells", "اللثة تنتفخ"),
        text: t("Rouge, sensible, parfois douloureuse.", "Red, tender, sometimes painful.", "حمراء وحسّاسة، ومؤلمة أحياناً."),
      },
      {
        image: "gumsStains",
        alt: t(
          "Photo réelle, gros plan : tache brune près de la gencive, sous une attache",
          "Real close-up photo: brown spot near the gum, under a bracket",
          "صورة حقيقية عن قرب: بقعة بنّية قرب اللثة تحت حاصرة",
        ),
        title: t("Les taches apparaissent", "Stains appear", "البقع تظهر"),
        text: t("Près de la gencive, là où la plaque reste.", "Near the gum, where plaque stays.", "قرب اللثة، حيث يبقى البلاك."),
      },
    ] as Photo[],
    note: t(
      "Les trois photos des gencives sont réelles : un même patient, au cabinet. Les autres images sont des illustrations.",
      "The three gum photos are real: a single patient, at the practice. The other images are illustrations.",
      "صور اللثة الثلاث حقيقية: لمريض واحد، في العيادة. أما الصور الأخرى فهي توضيحية.",
    ),
  },
} as const;

// ── 3. One series of aligners, planned before it starts ────────────────

export const seriesCopy = {
  title: t("Une série d'aligneurs", "A series of aligners", "سلسلة من القوالب"),
  lead: t(
    "À chaque fois, un petit avancement. Et à la fin, le meilleur sourire au monde.",
    "Each one brings a little progress. And at the end, the best smile in the world.",
    "في كل مرة تقدّم صغير، وفي النهاية أجمل ابتسامة في العالم.",
  ),
  rule: t(
    "Chaque aligneur déplace vos dents d'un petit pas. Tous les 10 jours, vous passez au suivant.",
    "Each aligner moves your teeth one small step. Every 10 days, you move on to the next one.",
    "كل قالب يحرّك أسنانك خطوة صغيرة. كل 10 أيام، تنتقل إلى القالب التالي.",
  ),
  beforeAlt: t(
    "Simulation ORALIGN, arcade inférieure avant traitement : arcade étroite, incisives irrégulières",
    "ORALIGN simulation, lower arch before treatment: narrow arch, uneven incisors",
    "محاكاة ORALIGN للفك السفلي قبل العلاج: قوس ضيّق وقواطع غير منتظمة",
  ),
  afterAlt: t(
    "Simulation ORALIGN, arcade inférieure après traitement : les incisives sont alignées",
    "ORALIGN simulation, lower arch after treatment: the incisors are aligned",
    "محاكاة ORALIGN للفك السفلي بعد العلاج: القواطع مصطفّة",
  ),
  caption: t("Une vraie simulation ORALIGN", "A real ORALIGN simulation", "محاكاة ORALIGN حقيقية"),
  example: t(
    "Un exemple de traitement : cette simulation",
    "One treatment example: this simulation",
    "مثال على علاج: هذه المحاكاة",
  ),
  facts: [
    { value: t("55 aligneurs", "55 aligners", "55 قالباً"), label: t("un par étape", "one per step", "قالب لكل مرحلة") },
    { value: t("10 jours", "10 days", "10 أيام"), label: t("par aligneur", "per aligner", "لكل قالب") },
    { value: t("18 mois", "18 months", "18 شهراً"), label: t("environ au total", "approximately, in total", "تقريباً في المجموع") },
  ],
  unique: t(
    "Chaque cas est unique : 10 aligneurs pour certains, 55 pour d'autres. Votre plan est personnalisé selon votre problème et les mouvements à réaliser.",
    "Every case is unique: 10 aligners for some, 55 for others. Your plan is tailored to your problem and the movements needed.",
    "كل حالة فريدة: 10 قوالب للبعض و55 لآخرين. خطتك مصمَّمة حسب مشكلتك والحركات المطلوبة.",
  ),
  plan: {
    title: t(
      "Votre nouveau sourire, planifié avant même de commencer",
      "Your new smile, planned before you even start",
      "ابتسامتك الجديدة، مخطَّطة قبل أن تبدأ",
    ),
    text: t(
      "Des experts en orthodontie planifient votre traitement sur des logiciels experts. Vous voyez le résultat avant de porter votre premier aligneur.",
      "Orthodontic experts plan your treatment using specialist software. You see the result before you wear your first aligner.",
      "يخطّط خبراء في تقويم الأسنان علاجك باستخدام برمجيات متخصصة. ترى النتيجة قبل ارتداء أول قالب.",
    ),
    photos: [
      {
        image: "planning",
        alt: t(
          "Un expert en orthodontie planifie un traitement sur un modèle 3D des dents",
          "An orthodontic expert plans a treatment on a 3D model of the teeth",
          "خبير في تقويم الأسنان يخطّط علاجاً على نموذج ثلاثي الأبعاد للأسنان",
        ),
        title: t("Des experts planifient", "Experts do the planning", "خبراء يخطّطون"),
        text: t(
          "Chaque déplacement de dent est étudié en 3D.",
          "Every tooth movement is studied in 3D.",
          "كل حركة سنّ تُدرس بالأبعاد الثلاثة.",
        ),
      },
      {
        image: "simulationTablet",
        alt: t(
          "Une praticienne montre à sa patiente la simulation 3D de son sourire sur une tablette",
          "A practitioner shows her patient the 3D simulation of her smile on a tablet",
          "طبيبة تعرض على مريضتها محاكاة ابتسامتها ثلاثية الأبعاد على جهاز لوحي",
        ),
        title: t("Votre praticien vous la montre", "Your practitioner shows you", "طبيبك يعرضها عليك"),
        text: t("Vous découvrez votre futur sourire.", "You discover your future smile.", "تكتشف ابتسامتك المستقبلية."),
      },
      {
        image: "simulationReceived",
        alt: t(
          "Capture réelle de la simulation 3D ORALIGN reçue par une patiente",
          "Real screenshot of the ORALIGN 3D simulation received by a patient",
          "لقطة حقيقية لمحاكاة ORALIGN ثلاثية الأبعاد التي تلقّتها مريضة",
        ),
        title: t("Vous la recevez sur votre téléphone", "You receive it on your phone", "تصلك على هاتفك"),
        text: t(
          "Le lien arrive par WhatsApp. Capture réelle.",
          "The link arrives by WhatsApp. Real screenshot.",
          "يصلك الرابط عبر واتساب. لقطة حقيقية.",
        ),
      },
    ] as Photo[],
    reasons: [
      { title: t("Vous voyez", "You see", "ترى"), text: t("votre nouveau sourire à l'avance.", "your new smile in advance.", "ابتسامتك الجديدة مسبقاً.") },
      {
        title: t("Vous comprenez", "You understand", "تفهم"),
        text: t("votre traitement, étape par étape.", "your treatment, step by step.", "علاجك، مرحلة بمرحلة."),
      },
      {
        title: t("Vous adhérez", "You commit", "تلتزم"),
        text: t("parce que vous savez où vous allez.", "because you know where you are going.", "لأنك تعرف إلى أين تمضي."),
      },
    ],
  },
} as const;

// ── 4. From the first appointment to the final smile ───────────────────

export const stepsCopy = {
  title: t(
    "Du premier rendez-vous au sourire final",
    "From the first appointment to the final smile",
    "من الموعد الأول إلى الابتسامة النهائية",
  ),
  items: [
    {
      image: "/showcase/oralign-consultation.webp",
      alt: t(
        "Une praticienne présente une simulation sur tablette à une patiente",
        "A practitioner shows a patient a simulation on a tablet",
        "طبيبة تعرض على مريضة محاكاة على جهاز لوحي",
      ),
      title: t("Consultation", "Consultation", "الاستشارة"),
      text: t(
        "Votre praticien examine votre sourire et vérifie que les aligneurs vous conviennent.",
        "Your practitioner examines your smile and checks that aligners are right for you.",
        "يفحص طبيبك ابتسامتك ويتأكد من أن القوالب الشفافة تناسبك.",
      ),
    },
    {
      image: "/showcase/oralign-3d-scan.webp",
      alt: t(
        "Un praticien réalise une empreinte numérique avec un scanner intra-oral",
        "A practitioner takes a digital impression with an intraoral scanner",
        "طبيب يأخذ طبعة رقمية بماسح داخل الفم",
      ),
      title: t("Scan 3D", "3D scan", "المسح ثلاثي الأبعاد"),
      text: t(
        "Une empreinte numérique de vos dents, rapide et sans pâte.",
        "A digital impression of your teeth, quick and with no impression paste.",
        "طبعة رقمية لأسنانك، سريعة وبدون عجينة.",
      ),
    },
    {
      image: "/showcase/oralign-future-smile.webp",
      alt: t(
        "Un praticien montre à une patiente la simulation 3D de ses dents sur un écran",
        "A practitioner shows a patient the 3D simulation of her teeth on a screen",
        "طبيب يعرض على مريضة محاكاة أسنانها ثلاثية الأبعاد على شاشة",
      ),
      title: t("Simulation de votre futur sourire", "Simulation of your future smile", "محاكاة ابتسامتك المستقبلية"),
      text: t(
        "Vous recevez un lien pour voir en 3D chaque étape de votre traitement, avant de commencer.",
        "You receive a link to see every step of your treatment in 3D before you start.",
        "يصلك رابط لمشاهدة كل مرحلة من علاجك بالأبعاد الثلاثة قبل أن تبدأ.",
      ),
    },
    {
      image: "/showcase/oralign-wear-aligner.webp",
      alt: t(
        "Un homme met en place son aligneur transparent devant un miroir",
        "A man puts in his clear aligner in front of a mirror",
        "رجل يضع قالبه الشفاف أمام المرآة",
      ),
      title: t("Port des aligneurs", "Wearing your aligners", "ارتداء القوالب"),
      text: t(
        "22 heures par jour, avec un nouvel aligneur tous les 10 jours.",
        "22 hours a day, with a new aligner every 10 days.",
        "22 ساعة في اليوم، مع قالب جديد كل 10 أيام.",
      ),
    },
    {
      image: "/showcase/oralign-discreet-smile.webp",
      alt: t("Une femme sourit, les dents alignées", "A woman smiling, her teeth aligned", "امرأة تبتسم وأسنانها مصطفّة"),
      title: t("Contention", "Retention", "التثبيت"),
      text: t("Votre résultat est stabilisé pour durer.", "Your result is stabilised to last.", "تُثبَّت نتيجتك لتدوم."),
    },
  ],
} as const;

// ── 5. Three rules, then the film that shows how ───────────────────────

export const rulesCopy = {
  title: t("Trois repères pour réussir", "Three rules for success", "ثلاث قواعد للنجاح"),
  items: [
    {
      value: t("22 h par jour", "22 h a day", "22 ساعة يومياً"),
      label: t(
        "Le temps de port qui fait avancer le traitement.",
        "The wear time that moves the treatment forward.",
        "مدة الارتداء التي تجعل العلاج يتقدّم.",
      ),
    },
    {
      value: t("Tous les 10 jours", "Every 10 days", "كل 10 أيام"),
      label: t("Vous passez à l'aligneur suivant.", "You move on to the next aligner.", "تنتقل إلى القالب التالي."),
    },
    {
      value: t("12 à 18 mois", "12 to 18 months", "من 12 إلى 18 شهراً"),
      label: t(
        "La durée moyenne d'un traitement. Votre praticien précise la vôtre.",
        "The average length of a treatment. Your practitioner will tell you yours.",
        "متوسّط مدة العلاج. يحدّد لك طبيبك مدة علاجك.",
      ),
    },
  ],
} as const;

// ── 6. The four questions (the home's FAQPage JSON-LD is these) ────────

export const patientFaqCopy = {
  title: t("Ce que tout le monde demande", "What everyone asks", "ما يسأل عنه الجميع"),
  items: [
    {
      q: t("Est-ce que ça fait mal ?", "Does it hurt?", "هل هو مؤلم؟"),
      a: t(
        "Une pression les deux ou trois premiers jours de chaque aligneur, puis plus rien.",
        "Some pressure for the first two or three days of each aligner, then nothing.",
        "ضغط خلال اليومين أو الأيام الثلاثة الأولى من كل قالب، ثم لا شيء.",
      ),
    },
    {
      q: t("Est-ce que je mange avec ?", "Do I eat with it in?", "هل آكل وأنا أرتديه؟"),
      a: t(
        "Non. Vous le retirez pour manger, puis vous le remettez.",
        "No. You take it out to eat, then put it back in.",
        "لا. تنزعه للأكل ثم تعيده.",
      ),
    },
    {
      q: t("Combien de temps dure le traitement ?", "How long does the treatment take?", "كم يدوم العلاج؟"),
      a: t("12 à 18 mois en moyenne.", "12 to 18 months on average.", "من 12 إلى 18 شهراً في المتوسط."),
    },
    {
      q: t("Et si je le porte peu ?", "What if I do not wear it enough?", "وماذا لو ارتديته قليلاً؟"),
      a: t(
        "Le traitement s'allonge. La règle : 22 heures par jour.",
        "The treatment takes longer. The rule: 22 hours a day.",
        "تطول مدة العلاج. القاعدة: 22 ساعة في اليوم.",
      ),
    },
  ],
  more: t("Voir le guide complet", "See the full guide", "شاهد الدليل الكامل"),
} as const;

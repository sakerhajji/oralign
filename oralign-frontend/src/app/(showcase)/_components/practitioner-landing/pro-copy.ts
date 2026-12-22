import type { Lang } from "../../_lib/i18n/dict";

/**
 * Copy of the /praticiens sections added in December 2026: the partner
 * pitch, the map that brings patients, what the practice gains, the
 * mid-treatment monitoring, the business terms and the questions.
 *
 * Only what the platform really does. The manufacturing facts (OnyxCeph,
 * laser cutting, tri-layer film, 10-day delivery) come from the owner's
 * own mockup and wait for the owner's confirmation before any deploy.
 * The monitoring lines are the owner's copy, word for word (see
 * dict.commerce-domain.ts, dashboard promo slider).
 */

type T = Record<Lang, string>;

export const PRO_IMAGES = {
  boxOpen: "/showcase/pro/oralign-box-open.85abe705.webp",
  controlScan: "/showcase/pro/control-scan.f14e3699.webp",
  newPatient: "/showcase/pro/new-patient.c00a3784.webp",
} as const;

export const proHero = {
  title: {
    fr: "Votre partenaire technologique et industriel en aligneurs transparents",
    en: "Your technology and manufacturing partner for clear aligners",
    ar: "شريكك التكنولوجي والصناعي في تقويم الأسنان الشفاف",
  } as T,
  intro: {
    fr: "Planification 3D, fabrication en Tunisie, délais tenus, et des patients qui vous trouvent sur notre carte. Vous gardez la main sur chaque cas.",
    en: "3D planning, manufacturing in Tunisia, deadlines kept, and patients who find you on our map. You stay in charge of every case.",
    ar: "تخطيط ثلاثي الأبعاد، تصنيع في تونس، مواعيد محترمة، ومرضى يجدونك على خريطتنا. وتبقى صاحب القرار في كل حالة.",
  } as T,
  ctaJoin: {
    fr: "Créer mon compte praticien",
    en: "Create my practitioner account",
    ar: "أنشئ حسابي كطبيب",
  } as T,
  ctaLogin: {
    fr: "Accéder à mon espace",
    en: "Sign in to my workspace",
    ar: "الدخول إلى حسابي",
  } as T,
  ctaLoginHint: {
    fr: "Vos patients et vos plans 3D",
    en: "Your patients and 3D plans",
    ar: "مرضاك وخططك ثلاثية الأبعاد",
  } as T,
  gift: {
    fr: "1er cas : étude et CBCT offerts",
    en: "First case: study and CBCT free",
    ar: "أول حالة: الدراسة وCBCT مجاناً",
  } as T,
} as const;

// ── The map: a verified account brings patients ────────────────────────

export const mapCopy = {
  title: {
    fr: "Votre compte vérifié met votre cabinet sur la carte",
    en: "Your verified account puts your practice on the map",
    ar: "حسابك الموثَّق يضع عيادتك على الخريطة",
  } as T,
  lead: {
    fr: "Un patient qui cherche un praticien ORALIGN près de chez lui ouvre notre carte. Dès que votre compte est vérifié, il y trouve votre cabinet : il vous appelle, lance l'itinéraire ou demande un rendez-vous.",
    en: "A patient looking for an ORALIGN practitioner nearby opens our map. As soon as your account is verified, they find your practice on it: they call you, open directions or request an appointment.",
    ar: "المريض الذي يبحث عن طبيب ORALIGN قريب منه يفتح خريطتنا. بمجرد توثيق حسابك، يجد عيادتك عليها: يتصل بك، أو يفتح الطريق إليك، أو يطلب موعداً.",
  } as T,
  steps: [
    {
      title: { fr: "Vous créez votre compte", en: "You create your account", ar: "تنشئ حسابك" },
      text: {
        fr: "En quelques minutes, avec les informations de votre cabinet.",
        en: "In a few minutes, with your practice details.",
        ar: "في بضع دقائق، بمعلومات عيادتك.",
      },
    },
    {
      title: { fr: "Notre équipe le vérifie", en: "Our team verifies it", ar: "فريقنا يوثّقه" },
      text: {
        fr: "Nous confirmons que vous êtes bien un professionnel de santé.",
        en: "We confirm that you are a healthcare professional.",
        ar: "نتأكد أنك فعلاً مهني صحة.",
      },
    },
    {
      title: { fr: "Votre cabinet apparaît sur la carte", en: "Your practice appears on the map", ar: "تظهر عيادتك على الخريطة" },
      text: {
        fr: "Sur « Trouver un praticien », avec votre fiche et la page de votre ville.",
        en: "On “Find a practitioner”, with your own profile and your city page.",
        ar: "في صفحة « ابحث عن طبيب »، مع صفحتك الخاصة وصفحة مدينتك.",
      },
    },
    {
      title: { fr: "Les patients vous contactent", en: "Patients contact you", ar: "المرضى يتصلون بك" },
      text: {
        fr: "Ils vous appellent, lancent l'itinéraire ou demandent un rendez-vous en ligne. La demande vous arrive par e-mail.",
        en: "They call you, open directions or request an appointment online. The request reaches you by email.",
        ar: "يتصلون بك، أو يفتحون الطريق إليك، أو يطلبون موعداً عبر الإنترنت. يصلك الطلب عبر البريد الإلكتروني.",
      },
    },
  ] as { title: T; text: T }[],
  first: (cities: string): T => ({
    fr: `Soyez le premier dans votre ville : ${cities} attendent encore leur praticien ORALIGN.`,
    en: `Be the first in your city: ${cities} are still waiting for their ORALIGN practitioner.`,
    ar: `كن الأول في مدينتك: ${cities} ما زالت تنتظر طبيب ORALIGN.`,
  }),
  note: {
    fr: "Tous les boutons « Trouver un praticien » du site mènent à cette carte. Votre fiche reste visible tant que votre compte est actif.",
    en: "Every “Find a practitioner” button on the site leads to this map. Your profile stays visible as long as your account is active.",
    ar: "كل أزرار « ابحث عن طبيب » في الموقع تؤدي إلى هذه الخريطة. تبقى صفحتك ظاهرة ما دام حسابك نشطاً.",
  } as T,
  card: {
    name: { fr: "Votre nom", en: "Your name", ar: "اسمك" } as T,
    clinic: { fr: "Votre cabinet · Votre ville", en: "Your practice · Your city", ar: "عيادتك · مدينتك" } as T,
    call: { fr: "Appeler", en: "Call", ar: "اتصال" } as T,
    directions: { fr: "Itinéraire", en: "Directions", ar: "الطريق" } as T,
    book: { fr: "Rendez-vous", en: "Appointment", ar: "موعد" } as T,
    caption: {
      fr: "Aperçu de votre fiche sur la carte",
      en: "Preview of your profile on the map",
      ar: "معاينة صفحتك على الخريطة",
    } as T,
  },
  cta: { fr: "Voir la carte", en: "See the map", ar: "شاهد الخريطة" } as T,
} as const;

// ── Four promises, told over the laser film ───────────────────────────

export const gainsCopy = {
  title: {
    fr: "Un partenaire sur qui compter, cas après cas",
    en: "A partner you can count on, case after case",
    ar: "شريك تعتمد عليه، حالة بعد حالة",
  } as T,
  intro: {
    fr: "Ce que vous attendez d'un laboratoire : de la précision, une qualité constante, des délais tenus et quelqu'un qui répond.",
    en: "What you expect from a laboratory: precision, consistent quality, deadlines kept and someone who answers.",
    ar: "ما تنتظره من مخبر: الدقة، وجودة ثابتة، ومواعيد محترمة، ومن يجيبك.",
  } as T,
  filmLabel: {
    fr: "Découpe laser d'un aligneur ORALIGN",
    en: "Laser trimming of an ORALIGN aligner",
    ar: "قص قالب ORALIGN بالليزر",
  } as T,
  items: [
    {
      title: { fr: "Une planification précise", en: "Precise planning", ar: "تخطيط دقيق" },
      text: {
        fr: "Votre cas est planifié en 3D sur OnyxCeph par nos spécialistes. Vous voyez chaque étape et vous validez avant la fabrication.",
        en: "Our specialists plan your case in 3D on OnyxCeph. You see every step and approve before manufacturing.",
        ar: "يخطط مختصونا حالتك بتقنية ثلاثية الأبعاد على OnyxCeph. ترى كل مرحلة وتصادق قبل التصنيع.",
      },
    },
    {
      title: { fr: "Une qualité constante", en: "Consistent quality", ar: "جودة ثابتة" },
      text: {
        fr: "Film tricouche, découpe laser : des aligneurs qui s'ajustent pareil, cas après cas.",
        en: "Tri-layer film, laser trimming: aligners that fit the same way, case after case.",
        ar: "غشاء ثلاثي الطبقات وقص بالليزر: قوالب تتطابق بنفس الدقة، حالة بعد حالة.",
      },
    },
    {
      title: { fr: "Des délais tenus", en: "Deadlines kept", ar: "مواعيد محترمة" },
      text: {
        fr: "Dossier complet et plan validé : vos aligneurs sont fabriqués en Tunisie et livrés en 10 jours.",
        en: "Complete file and approved plan: your aligners are made in Tunisia and delivered in 10 days.",
        ar: "ملف كامل وخطة مصادق عليها: تُصنع قوالبك في تونس وتُسلَّم في 10 أيام.",
      },
    },
    {
      title: { fr: "Une assistance qui répond", en: "Support that answers", ar: "دعم يجيبك" },
      text: {
        fr: "Une question sur un cas ? Par WhatsApp ou depuis votre espace, une équipe dédiée vous répond.",
        en: "A question about a case? On WhatsApp or from your workspace, a dedicated team answers.",
        ar: "سؤال حول حالة؟ عبر واتساب أو من حسابك، فريق مخصص يجيبك.",
      },
    },
  ] as { title: T; text: T }[],
} as const;

// ── Mid-treatment monitoring (owner's copy) ────────────────────────────

export const monitoringCopy = {
  title: {
    fr: "Monitoring à mi-traitement",
    en: "Mid-treatment monitoring",
    ar: "المتابعة في منتصف العلاج",
  } as T,
  packs: {
    fr: "Packs Modéré · Avancé · Intégral",
    en: "Moderate · Advanced · Integral packs",
    ar: "باقات Modéré · Avancé · Intégral",
  } as T,
  steps: [
    {
      fr: "Nous livrons la première moitié du traitement.",
      en: "We deliver the first half of the treatment.",
      ar: "نسلّمك النصف الأول من العلاج.",
    },
    {
      fr: "À mi-parcours, vous nous envoyez un scan.",
      en: "Halfway through, you send us a scan.",
      ar: "في منتصف الطريق، ترسل لنا مسحاً ضوئياً.",
    },
    {
      fr: "Notre orthodontiste valide l’évolution, puis nous fabriquons la suite.",
      en: "Our orthodontist checks the progress, then we make the rest.",
      ar: "يصادق أخصائي التقويم لدينا على التقدم، ثم نصنع البقية.",
    },
  ] as T[],
  outro: {
    fr: "Vous gardez le contrôle de votre cas et vous sécurisez la réussite du traitement.",
    en: "You stay in control of your case and secure the success of the treatment.",
    ar: "تبقى متحكماً في حالتك وتضمن نجاح العلاج.",
  } as T,
  imageAlt: {
    fr: "Scan intra-oral de contrôle au cabinet",
    en: "Intraoral control scan at the practice",
    ar: "مسح ضوئي داخل الفم للمراقبة في العيادة",
  } as T,
} as const;

// ── Business terms ─────────────────────────────────────────────────────

export const businessCopy = {
  title: {
    fr: "Des conditions pensées pour votre rentabilité",
    en: "Terms built for your profitability",
    ar: "شروط مصممة لربحية عيادتك",
  } as T,
  intro: {
    fr: "Moins d'urgences au fauteuil, des patients qui viennent vous chercher, et des packs adaptés à chaque cas.",
    en: "Fewer chair-side emergencies, patients who come looking for you, and packs that fit each case.",
    ar: "حالات طارئة أقل على الكرسي، مرضى يأتون إليك، وباقات تناسب كل حالة.",
  } as T,
  imageAlt: {
    fr: "Un praticien accueille un nouveau patient",
    en: "A practitioner welcomes a new patient",
    ar: "طبيب يستقبل مريضاً جديداً",
  } as T,
  items: [
    {
      title: { fr: "Cadeau de bienvenue", en: "Welcome gift", ar: "هدية الترحيب" },
      text: {
        fr: "Frais d'étude et CBCT offerts sur votre premier cas.",
        en: "Study fee and CBCT waived on your first case.",
        ar: "رسوم الدراسة والأشعة المقطعية مجانية في حالتك الأولى.",
      },
    },
    {
      title: { fr: "L'étude déduite du pack", en: "Study deducted from the pack", ar: "الدراسة تُخصم من الباقة" },
      text: {
        fr: "Quand vous lancez le traitement, les frais d'étude sont déduits du prix du pack.",
        en: "When you start the treatment, the study fee is deducted from the pack price.",
        ar: "عند بدء العلاج، تُخصم رسوم الدراسة من سعر الباقة.",
      },
    },
    {
      title: { fr: "Programme de fidélité", en: "Loyalty programme", ar: "برنامج الولاء" },
      text: {
        fr: "Plus vous traitez de cas dans le trimestre, plus votre remise est élevée.",
        en: "The more cases you treat in a quarter, the higher your discount.",
        ar: "كلما عالجت حالات أكثر في الثلاثية، ارتفع خصمك.",
      },
    },
    {
      title: { fr: "Le patient voit son sourire", en: "The patient sees their smile", ar: "المريض يرى ابتسامته" },
      text: {
        fr: "Envoyez la simulation 3D à votre patient par WhatsApp : il comprend, il se décide.",
        en: "Send the 3D simulation to your patient on WhatsApp: they understand, they decide.",
        ar: "أرسل المحاكاة ثلاثية الأبعاد لمريضك عبر واتساب: يفهم ويقرّر.",
      },
    },
    {
      title: { fr: "Tout en ligne", en: "Everything online", ar: "كل شيء عبر الإنترنت" },
      text: {
        fr: "Devis, paiement en plusieurs fois, factures et suivi des livraisons dans votre espace.",
        en: "Quotes, payment in instalments, invoices and delivery tracking in your workspace.",
        ar: "عروض الأسعار، الدفع بالتقسيط، الفواتير ومتابعة التسليم في حسابك.",
      },
    },
  ] as { title: T; text: T }[],
  prices: { fr: "Recevoir les tarifs", en: "Get the price list", ar: "احصل على الأسعار" } as T,
  pricesMessage: {
    fr: "Bonjour, je suis praticien et je souhaite recevoir les tarifs ORALIGN.",
    en: "Hello, I am a practitioner and I would like to receive the ORALIGN price list.",
    ar: "مرحباً، أنا طبيب أسنان وأرغب في الحصول على أسعار ORALIGN.",
  } as T,
} as const;

// ── Questions (the practitioners FAQPage JSON-LD describes these) ──────

export const joinAlt: T = {
  fr: "Coffret ORALIGN ouvert avec l'étui des aligneurs",
  en: "Open ORALIGN box with the aligner case",
  ar: "علبة ORALIGN مفتوحة مع علبة القوالب",
};

export const proFaqCopy = {
  title: {
    fr: "Avant de nous confier votre premier cas",
    en: "Before you send us your first case",
    ar: "قبل أن ترسل لنا حالتك الأولى",
  } as T,
  items: [
    {
      q: {
        fr: "Comment mon cabinet apparaît-il sur la carte ?",
        en: "How does my practice appear on the map?",
        ar: "كيف تظهر عيادتي على الخريطة؟",
      },
      a: {
        fr: "Créez votre compte praticien. Après la vérification par notre équipe, votre cabinet apparaît sur la page « Trouver un praticien », avec votre fiche et la page de votre ville. Il reste visible tant que votre compte est actif.",
        en: "Create your practitioner account. Once our team has verified it, your practice appears on the “Find a practitioner” page, with your own profile and your city page. It stays visible as long as your account is active.",
        ar: "أنشئ حسابك كطبيب. بعد أن يوثّقه فريقنا، تظهر عيادتك في صفحة « ابحث عن طبيب » مع صفحتك الخاصة وصفحة مدينتك. وتبقى ظاهرة ما دام حسابك نشطاً.",
      },
    },
    {
      q: { fr: "Qui planifie le traitement ?", en: "Who plans the treatment?", ar: "من يخطط العلاج؟" },
      a: {
        fr: "Nos spécialistes planifient votre cas en 3D. Vous voyez chaque étape, vous demandez des modifications si besoin et vous validez le plan avant la fabrication.",
        en: "Our specialists plan your case in 3D. You see every step, ask for changes if needed and approve the plan before manufacturing.",
        ar: "يخطط مختصونا حالتك بتقنية ثلاثية الأبعاد. ترى كل مرحلة، تطلب التعديلات إن لزم، وتصادق على الخطة قبل التصنيع.",
      },
    },
    {
      q: { fr: "Quels fichiers dois-je envoyer ?", en: "Which files do I send?", ar: "ما الملفات التي أرسلها؟" },
      a: {
        fr: "Les scans intra-oraux (STL, PLY ou OBJ), les photos du patient et, si besoin, la radio ou le CBCT. Tout s'envoie depuis votre espace praticien.",
        en: "The intraoral scans (STL, PLY or OBJ), the patient's photos and, if needed, the X-ray or CBCT. Everything is sent from your workspace.",
        ar: "المسح الضوئي داخل الفم (STL أو PLY أو OBJ)، صور المريض، وعند الحاجة الأشعة أو CBCT. كل شيء يُرسل من حسابك.",
      },
    },
    {
      q: {
        fr: "En combien de temps les aligneurs sont-ils livrés ?",
        en: "How fast are the aligners delivered?",
        ar: "في كم من الوقت تُسلَّم القوالب؟",
      },
      a: {
        fr: "En 10 jours, une fois le dossier complet et le plan validé. Les délais se comptent à partir de la réception de tous les éléments, comme le prévoient nos conditions générales de vente.",
        en: "In 10 days, once the file is complete and the plan approved. Lead times run from receipt of every item, as our terms of sale state.",
        ar: "في 10 أيام، بعد اكتمال الملف والمصادقة على الخطة. تُحسب المدة من استلام كل العناصر، كما تنص شروط البيع.",
      },
    },
    {
      // Same terms as the published complaints policy (lib/legal).
      q: {
        fr: "Et si un aligneur arrive avec un défaut ?",
        en: "What if an aligner arrives with a defect?",
        ar: "ماذا لو وصل قالب به عيب؟",
      },
      a: {
        fr: "Signalez-le vite, avec des photos. Quand une erreur de fabrication, une détérioration ou une non-conformité qui relève d'ORALIGN est confirmée, nous proposons, selon la situation, une correction, une nouvelle fabrication, le remplacement des aligneurs concernés, un avoir ou un remboursement.",
        en: "Report it quickly, with photos. When a manufacturing error, damage or non-conformity attributable to ORALIGN is confirmed, we offer, depending on the situation, a correction, a new manufacturing run, the replacement of the aligners concerned, a credit note or a refund.",
        ar: "أبلغنا بسرعة مع صور. عند تأكيد خطأ في التصنيع أو تلف أو عدم مطابقة تعود مسؤوليته إلى ORALIGN، نقترح حسب الحالة تصحيحاً، أو تصنيعاً جديداً، أو استبدال القوالب المعنية، أو رصيداً، أو استرداداً للمبلغ.",
      },
    },
    {
      q: { fr: "Comment fonctionnent les tarifs ?", en: "How does pricing work?", ar: "كيف تعمل الأسعار؟" },
      a: {
        fr: "Vous choisissez un pack selon la complexité du cas. Les frais d'étude sont déduits du pack quand vous lancez le traitement, et le programme de fidélité baisse vos prix selon votre activité du trimestre.",
        en: "You choose a pack according to the complexity of the case. The study fee is deducted from the pack when you start the treatment, and the loyalty programme lowers your prices according to your activity in the quarter.",
        ar: "تختار باقة حسب تعقيد الحالة. تُخصم رسوم الدراسة من الباقة عند بدء العلاج، ويخفّض برنامج الولاء أسعارك حسب نشاطك في الثلاثية.",
      },
    },
    {
      q: { fr: "Comment vous joindre ?", en: "How do I reach you?", ar: "كيف أتواصل معكم؟" },
      a: {
        fr: "Par WhatsApp, par téléphone, ou depuis l'assistance de votre espace praticien.",
        en: "On WhatsApp, by phone, or through the support desk of your workspace.",
        ar: "عبر واتساب، بالهاتف، أو من خلال الدعم في حسابك.",
      },
    },
  ] as { q: T; a: T }[],
  whatsapp: { fr: "Écrire sur WhatsApp", en: "Message us on WhatsApp", ar: "راسلنا على واتساب" } as T,
} as const;

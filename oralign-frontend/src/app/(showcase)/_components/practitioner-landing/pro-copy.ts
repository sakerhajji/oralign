import {
  BadgePercent,
  FileText,
  Gift,
  MessageCircle,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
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
  boxes: { src: "/showcase/pro/oralign-boxes.ceec4414.webp", ratio: 1200 / 675 },
  boxOpen: { src: "/showcase/pro/oralign-box-open.85abe705.webp", ratio: 1200 / 675 },
  plannedArch: { src: "/showcase/pro/planned-arch.3e967800.webp", ratio: 915 / 784 },
  laser: { src: "/showcase/pro/laser-trimming.f5a0f997.webp", ratio: 832 / 384 },
  controlScan: { src: "/showcase/pro/control-scan.f14e3699.webp", ratio: 1100 / 830 },
  chairAligners: { src: "/showcase/pro/chair-aligners.7831222a.webp", ratio: 1100 / 830 },
  newPatient: { src: "/showcase/pro/new-patient.c00a3784.webp", ratio: 1100 / 830 },
} as const;

type ProImage = keyof typeof PRO_IMAGES;

export const proHero = {
  eyebrow: {
    fr: "Pour les dentistes et les orthodontistes",
    en: "For dentists and orthodontists",
    ar: "لأطباء الأسنان وأخصائيي التقويم",
  } as T,
  title: {
    fr: "Votre partenaire technologique et industriel en aligneurs transparents",
    en: "Your technology and manufacturing partner for clear aligners",
    ar: "شريكك التكنولوجي والصناعي في تقويم الأسنان الشفاف",
  } as T,
  intro: {
    fr: "Une planification 3D précise, une fabrication en Tunisie, des délais tenus, une équipe qui répond, et des patients qui vous trouvent sur notre carte. Vous gardez la main sur chaque cas.",
    en: "Precise 3D planning, manufacturing in Tunisia, deadlines kept, a team that answers, and patients who find you on our map. You stay in charge of every case.",
    ar: "تخطيط ثلاثي الأبعاد دقيق، تصنيع في تونس، مواعيد محترمة، فريق يجيبك، ومرضى يجدونك على خريطتنا. وتبقى صاحب القرار في كل حالة.",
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
  proof: [
    { fr: "Fabriqué en Tunisie", en: "Made in Tunisia", ar: "صُنع في تونس" },
    { fr: "Planification 3D", en: "3D planning", ar: "تخطيط ثلاثي الأبعاد" },
    { fr: "Monitoring à mi-traitement", en: "Mid-treatment monitoring", ar: "متابعة في منتصف العلاج" },
    { fr: "Votre cabinet sur la carte", en: "Your practice on the map", ar: "عيادتك على الخريطة" },
  ] as T[],
  imageAlt: {
    fr: "Coffrets ORALIGN jaune et noir",
    en: "Yellow and black ORALIGN boxes",
    ar: "علب ORALIGN صفراء وسوداء",
  } as T,
} as const;

// ── The map: a verified account brings patients ────────────────────────

export const mapCopy = {
  eyebrow: { fr: "Nouveaux patients", en: "New patients", ar: "مرضى جدد" } as T,
  title: {
    fr: "Compte vérifié = votre cabinet sur la carte",
    en: "Verified account = your practice on the map",
    ar: "حساب موثَّق = عيادتك على الخريطة",
  } as T,
  lead: {
    fr: "Des patients cherchent chaque jour un praticien ORALIGN près de chez eux. Dès que votre compte est vérifié, votre cabinet apparaît sur notre carte : ils peuvent vous appeler, venir vous voir ou demander un rendez-vous.",
    en: "Every day, patients look for an ORALIGN practitioner near them. As soon as your account is verified, your practice appears on our map: they can call you, come to see you or request an appointment.",
    ar: "كل يوم يبحث مرضى عن طبيب ORALIGN قريب منهم. بمجرد توثيق حسابك، تظهر عيادتك على خريطتنا: يمكنهم الاتصال بك أو زيارتك أو طلب موعد.",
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
  note: {
    fr: "Tous les boutons « Trouver un praticien » du site mènent à cette carte. Votre fiche reste visible tant que votre compte est actif.",
    en: "Every “Find a practitioner” button on the site leads to this map. Your profile stays visible as long as your account is active.",
    ar: "كل أزرار « ابحث عن طبيب » في الموقع تؤدي إلى هذه الخريطة. تبقى صفحتك ظاهرة ما دام حسابك نشطاً.",
  } as T,
  card: {
    name: { fr: "Votre nom", en: "Your name", ar: "اسمك" } as T,
    clinic: { fr: "Votre cabinet · Votre ville", en: "Your practice · Your city", ar: "عيادتك · مدينتك" } as T,
    badge: { fr: "Praticien partenaire ORALIGN", en: "ORALIGN partner practitioner", ar: "طبيب شريك ORALIGN" } as T,
    call: { fr: "Appeler", en: "Call", ar: "اتصال" } as T,
    directions: { fr: "Itinéraire", en: "Directions", ar: "الطريق" } as T,
    book: { fr: "Prendre rendez-vous", en: "Book an appointment", ar: "احجز موعداً" } as T,
    caption: {
      fr: "Aperçu de votre fiche sur la carte",
      en: "Preview of your profile on the map",
      ar: "معاينة صفحتك على الخريطة",
    } as T,
  },
  cta: { fr: "Voir la carte", en: "See the map", ar: "شاهد الخريطة" } as T,
} as const;

// ── What the practice gains: the five needs ────────────────────────────

export const gainsCopy = {
  eyebrow: { fr: "Ce que vous gagnez", en: "What you gain", ar: "ماذا تربح" } as T,
  title: {
    fr: "Cinq promesses, tenues cas après cas",
    en: "Five promises, kept case after case",
    ar: "خمسة وعود، نلتزم بها حالة بعد حالة",
  } as T,
  items: [
    {
      image: "plannedArch",
      title: { fr: "Une planification précise", en: "Precise planning", ar: "تخطيط دقيق" },
      text: {
        fr: "Votre cas est planifié en 3D sur OnyxCeph par nos spécialistes. Vous voyez chaque étape, vous demandez des retouches et vous validez avant la fabrication.",
        en: "Our specialists plan your case in 3D on OnyxCeph. You see every step, ask for changes and approve before manufacturing.",
        ar: "يخطط مختصونا حالتك بتقنية ثلاثية الأبعاد على OnyxCeph. ترى كل مرحلة، تطلب التعديلات، وتصادق قبل التصنيع.",
      },
      alt: {
        fr: "Arcade dentaire planifiée en 3D, vue occlusale",
        en: "Dental arch planned in 3D, occlusal view",
        ar: "قوس أسنان مخطط بتقنية ثلاثية الأبعاد، منظر علوي",
      },
    },
    {
      image: "laser",
      title: { fr: "Une qualité constante", en: "Consistent quality", ar: "جودة ثابتة" },
      text: {
        fr: "Thermoformés sur film tricouche et découpés au laser : des aligneurs qui s'ajustent pareil, cas après cas.",
        en: "Thermoformed on tri-layer film and laser-trimmed: aligners that fit the same way, case after case.",
        ar: "مُشكَّلة حرارياً على غشاء ثلاثي الطبقات ومقصوصة بالليزر: قوالب تتطابق بنفس الدقة، حالة بعد حالة.",
      },
      alt: {
        fr: "Découpe laser d'un aligneur",
        en: "Laser trimming of an aligner",
        ar: "قص قالب بالليزر",
      },
    },
    {
      image: "boxOpen",
      title: { fr: "Des délais tenus", en: "Deadlines kept", ar: "مواعيد محترمة" },
      text: {
        fr: "Dossier complet et plan validé : vos aligneurs sont fabriqués en Tunisie et livrés en 10 jours. Chaque livraison se suit dans votre espace.",
        en: "Complete file and approved plan: your aligners are made in Tunisia and delivered in 10 days. Every delivery is tracked in your workspace.",
        ar: "ملف كامل وخطة مصادق عليها: تُصنع قوالبك في تونس وتُسلَّم في 10 أيام. تتابع كل تسليم من حسابك.",
      },
      alt: {
        fr: "Coffret ORALIGN ouvert avec l'étui des aligneurs",
        en: "Open ORALIGN box with the aligner case",
        ar: "علبة ORALIGN مفتوحة مع علبة القوالب",
      },
    },
    {
      image: "chairAligners",
      title: { fr: "Une assistance qui répond", en: "Support that answers", ar: "دعم يجيبك" },
      text: {
        fr: "Une question sur un cas ? Écrivez-nous sur WhatsApp ou depuis l'assistance de votre espace : une équipe dédiée vous répond.",
        en: "A question about a case? Message us on WhatsApp or through your workspace support: a dedicated team answers.",
        ar: "سؤال حول حالة؟ راسلنا على واتساب أو من خلال الدعم في حسابك: فريق مخصص يجيبك.",
      },
      alt: {
        fr: "Une praticienne et sa patiente au fauteuil, aligneur en main",
        en: "A practitioner and her patient in the chair, aligner in hand",
        ar: "طبيبة ومريضتها على الكرسي، والقالب في اليد",
      },
    },
    {
      image: "newPatient",
      title: { fr: "Un cabinet plus rentable", en: "A more profitable practice", ar: "عيادة أكثر ربحاً" },
      text: {
        fr: "Moins d'urgences au fauteuil, des patients qui viennent vous chercher, et des packs adaptés à chaque cas.",
        en: "Fewer chair-side emergencies, patients who come looking for you, and packs that fit each case.",
        ar: "حالات طارئة أقل على الكرسي، مرضى يأتون إليك، وباقات تناسب كل حالة.",
      },
      alt: {
        fr: "Un praticien accueille un nouveau patient",
        en: "A practitioner welcomes a new patient",
        ar: "طبيب يستقبل مريضاً جديداً",
      },
    },
  ] as { image: ProImage; title: T; text: T; alt: T }[],
  illustration: {
    fr: "Certaines images sont des illustrations.",
    en: "Some images are illustrations.",
    ar: "بعض الصور توضيحية.",
  } as T,
} as const;

// ── Mid-treatment monitoring (owner's copy) ────────────────────────────

export const monitoringCopy = {
  eyebrow: { fr: "Sécurité du traitement", en: "Treatment safety", ar: "أمان العلاج" } as T,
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
  eyebrow: { fr: "Votre cabinet", en: "Your practice", ar: "عيادتك" } as T,
  title: {
    fr: "Des conditions pensées pour votre rentabilité",
    en: "Terms built for your profitability",
    ar: "شروط مصممة لربحية عيادتك",
  } as T,
  items: [
    {
      icon: Gift,
      title: { fr: "Cadeau de bienvenue", en: "Welcome gift", ar: "هدية الترحيب" },
      text: {
        fr: "Frais d'étude et CBCT offerts sur votre premier cas.",
        en: "Study fee and CBCT waived on your first case.",
        ar: "رسوم الدراسة والأشعة المقطعية مجانية في حالتك الأولى.",
      },
    },
    {
      icon: FileText,
      title: { fr: "L'étude déduite du pack", en: "Study deducted from the pack", ar: "الدراسة تُخصم من الباقة" },
      text: {
        fr: "Quand vous lancez le traitement, les frais d'étude sont déduits du prix du pack.",
        en: "When you start the treatment, the study fee is deducted from the pack price.",
        ar: "عند بدء العلاج، تُخصم رسوم الدراسة من سعر الباقة.",
      },
    },
    {
      icon: BadgePercent,
      title: { fr: "Programme de fidélité", en: "Loyalty programme", ar: "برنامج الولاء" },
      text: {
        fr: "Plus vous traitez de cas dans le trimestre, plus votre remise est élevée.",
        en: "The more cases you treat in a quarter, the higher your discount.",
        ar: "كلما عالجت حالات أكثر في الثلاثية، ارتفع خصمك.",
      },
    },
    {
      icon: MessageCircle,
      title: { fr: "Le patient voit son sourire", en: "The patient sees their smile", ar: "المريض يرى ابتسامته" },
      text: {
        fr: "Envoyez la simulation 3D à votre patient par WhatsApp : il comprend, il se décide.",
        en: "Send the 3D simulation to your patient on WhatsApp: they understand, they decide.",
        ar: "أرسل المحاكاة ثلاثية الأبعاد لمريضك عبر واتساب: يفهم ويقرّر.",
      },
    },
    {
      icon: Smartphone,
      title: { fr: "Tout en ligne", en: "Everything online", ar: "كل شيء عبر الإنترنت" },
      text: {
        fr: "Devis, paiement en plusieurs fois, factures et suivi des livraisons dans votre espace.",
        en: "Quotes, payment in instalments, invoices and delivery tracking in your workspace.",
        ar: "عروض الأسعار، الدفع بالتقسيط، الفواتير ومتابعة التسليم في حسابك.",
      },
    },
  ] as { icon: LucideIcon; title: T; text: T }[],
} as const;

// ── Questions (the practitioners FAQPage JSON-LD describes these) ──────

export const proFaqCopy = {
  eyebrow: { fr: "Questions de praticiens", en: "Practitioners ask", ar: "أسئلة الأطباء" } as T,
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
      q: { fr: "Qui planifie le traitement ?", en: "Who plans the treatment?", ar: "من يخطط العلاج؟" },
      a: {
        fr: "Nos spécialistes planifient votre cas en 3D. Vous voyez chaque étape, vous demandez des modifications si besoin et vous validez le plan avant la fabrication.",
        en: "Our specialists plan your case in 3D. You see every step, ask for changes if needed and approve the plan before manufacturing.",
        ar: "يخطط مختصونا حالتك بتقنية ثلاثية الأبعاد. ترى كل مرحلة، تطلب التعديلات إن لزم، وتصادق على الخطة قبل التصنيع.",
      },
    },
    {
      q: { fr: "Quels fichiers dois-je envoyer ?", en: "Which files do I send?", ar: "ما الملفات التي أرسلها؟" },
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
      q: { fr: "Comment fonctionnent les tarifs ?", en: "How does pricing work?", ar: "كيف تعمل الأسعار؟" },
      a: {
        fr: "Vous choisissez un pack selon la complexité du cas. Les frais d'étude sont déduits du pack quand vous lancez le traitement, et le programme de fidélité baisse vos prix selon votre activité du trimestre.",
        en: "You choose a pack according to the complexity of the case. The study fee is deducted from the pack when you start the treatment, and the loyalty programme lowers your prices according to your activity in the quarter.",
        ar: "تختار باقة حسب تعقيد الحالة. تُخصم رسوم الدراسة من الباقة عند بدء العلاج، ويخفّض برنامج الولاء أسعارك حسب نشاطك في الثلاثية.",
      },
    },
    {
      q: { fr: "Comment vous joindre ?", en: "How do I reach you?", ar: "كيف أتواصل معكم؟" },
      a: {
        fr: "Par WhatsApp, par téléphone, ou depuis l'assistance de votre espace praticien.",
        en: "On WhatsApp, by phone, or through the support desk of your workspace.",
        ar: "عبر واتساب، بالهاتف، أو من خلال الدعم في حسابك.",
      },
    },
  ] as { q: T; a: T }[],
  whatsapp: { fr: "Écrire sur WhatsApp", en: "Message us on WhatsApp", ar: "راسلنا على واتساب" } as T,
} as const;

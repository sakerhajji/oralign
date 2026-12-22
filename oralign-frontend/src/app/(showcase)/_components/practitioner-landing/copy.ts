import {
  Factory,
  Headset,
  MapPin,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Lang } from "../../_lib/i18n/dict";

/**
 * Trilingual copy for the /praticiens B2B landing. Carries lucide icons
 * per item, so it lives co-located instead of in the string dict (same
 * convention as brochure-copy.ts).
 */

type T = Record<Lang, string>;

export const hero = {
  eyebrow: {
    fr: "Pour les dentistes & orthodontistes",
    en: "For dentists & orthodontists",
    ar: "لأطباء وأخصائيي تقويم الأسنان",
  } as T,
  title: {
    fr: "Aligneurs dentaires pour praticiens",
    en: "Clear aligners for dental professionals",
    ar: "مصففات الأسنان الشفافة للأطباء",
  } as T,
  intro: {
    fr: "ORALIGN conçoit et fabrique en Tunisie des aligneurs transparents sur prescription, avec une planification orthodontique 3D validée par vous et une plateforme de suivi pensée pour votre cabinet dentaire.",
    en: "ORALIGN designs and manufactures prescription clear aligners in Tunisia, with 3D orthodontic treatment planning you approve and an online platform built for your dental practice.",
    ar: "تصمم ORALIGN وتصنع في تونس مصففات شفافة بوصفة طبية، مع تخطيط تقويمي ثلاثي الأبعاد تعتمده بنفسك ومنصة متابعة مصممة لعيادتك.",
  } as T,
  ctaJoin: {
    fr: "Devenir praticien partenaire",
    en: "Become a partner practitioner",
    ar: "كن طبيباً شريكاً",
  } as T,
  ctaLogin: {
    fr: "Accéder à mon espace",
    en: "Sign in to my workspace",
    ar: "الدخول إلى حسابي",
  } as T,
} as const;

export const why = {
  eyebrow: { fr: "Le partenaire de votre cabinet", en: "Your practice's partner", ar: "شريك عيادتك" } as T,
  title: {
    fr: "Pourquoi choisir ORALIGN",
    en: "Why choose ORALIGN",
    ar: "لماذا تختار ORALIGN",
  } as T,
  items: [
    {
      icon: Factory as LucideIcon,
      title: {
        fr: "Fabricant local",
        en: "Local manufacturer",
        ar: "مصنع محلي",
      } as T,
      desc: {
        fr: "Laboratoire dentaire en Tunisie, conception allemande : des délais courts sans compromis sur la qualité.",
        en: "A dental laboratory in Tunisia with German-engineered design: short lead times without compromising quality.",
        ar: "مخبر أسنان في تونس بتصميم ألماني: آجال قصيرة دون المساس بالجودة.",
      } as T,
    },
    {
      icon: MapPin as LucideIcon,
      title: {
        fr: "Visibilité locale",
        en: "Local visibility",
        ar: "حضور محلي",
      } as T,
      desc: {
        fr: "Votre cabinet apparaît sur notre carte « Trouver un praticien », consultée par les patients de toute la Tunisie.",
        en: "Your clinic appears on our patient-facing practitioner map, browsed by patients across Tunisia.",
        ar: "تظهر عيادتك على خريطة الأطباء الشركاء التي يتصفحها المرضى في كامل تونس.",
      } as T,
    },
    {
      icon: Wallet as LucideIcon,
      title: {
        fr: "Tarifs transparents",
        en: "Transparent pricing",
        ar: "أسعار واضحة",
      } as T,
      desc: {
        fr: "Des packs clairs par complexité de cas, devis et échéanciers gérés en ligne, factures générées automatiquement.",
        en: "Clear packages per case complexity, online quotations and installments, invoices generated automatically.",
        ar: "باقات واضحة حسب تعقيد الحالة، عروض أسعار وأقساط عبر الإنترنت وفواتير تلقائية.",
      } as T,
    },
    {
      icon: Headset as LucideIcon,
      title: {
        fr: "Support dédié",
        en: "Dedicated support",
        ar: "دعم مخصص",
      } as T,
      desc: {
        fr: "Une équipe clinique et technique qui accompagne vos cas, de la première commande au dernier aligneur.",
        en: "A clinical and technical team supporting your cases from the first order to the last aligner.",
        ar: "فريق سريري وتقني يرافق حالاتك من أول طلب إلى آخر مصفف.",
      } as T,
    },
  ],
} as const;

export const platform = {
  title: {
    fr: "Votre laboratoire, en ligne",
    en: "Your laboratory, online",
    ar: "مخبرك على الإنترنت",
  } as T,
  intro: {
    fr: "Un seul espace pour vos cas, du scan à la livraison. Il s'ouvre aussi bien sur votre téléphone que sur l'ordinateur du cabinet.",
    en: "One workspace for your cases, from the scan to the delivery. It opens just as well on your phone as on the practice computer.",
    ar: "حساب واحد لكل حالاتك، من المسح الضوئي إلى التسليم. يفتح على هاتفك كما على حاسوب العيادة.",
  } as T,
  items: [
    {
      title: { fr: "Vous envoyez le cas", en: "You send the case", ar: "ترسل الحالة" } as T,
      text: {
        fr: "Scans 3D, photos et radios, déposés étape par étape. Pas de scanner ? Les empreintes classiques sont acceptées.",
        en: "3D scans, photos and X-rays, added step by step. No scanner? Conventional impressions are accepted.",
        ar: "المسح ثلاثي الأبعاد والصور والأشعة، خطوة بخطوة. لا تملك ماسحاً ضوئياً؟ نقبل الطبعات التقليدية.",
      } as T,
      alt: {
        fr: "Écran d'envoi des radiographies et des empreintes 3D",
        en: "Screen for sending radiographs and 3D scans",
        ar: "شاشة إرسال الأشعة والمسح ثلاثي الأبعاد",
      } as T,
    },
    {
      title: { fr: "Vous validez le plan", en: "You approve the plan", ar: "تصادق على الخطة" } as T,
      text: {
        fr: "Chaque étape et chaque IPR, dent par dent. Vous approuvez ou vous demandez une modification.",
        en: "Every step and every IPR, tooth by tooth. You approve, or you ask for a change.",
        ar: "كل مرحلة وكل برد بين الأسنان، سناً بسن. تصادق أو تطلب تعديلاً.",
      } as T,
      alt: {
        fr: "Écran du plan de traitement avec l'IPR par étape et le bouton Approuver",
        en: "Treatment plan screen with the IPR per step and the Approve button",
        ar: "شاشة خطة العلاج مع البرد حسب المرحلة وزر المصادقة",
      } as T,
    },
    {
      title: { fr: "Vous suivez chaque patient", en: "You follow every patient", ar: "تتابع كل مريض" } as T,
      text: {
        fr: "L'état de chaque cas d'un coup d'œil, de la fabrication en Tunisie à la livraison au cabinet, avec les devis et les factures.",
        en: "The status of every case at a glance, from manufacturing in Tunisia to delivery at your practice, with quotes and invoices.",
        ar: "حالة كل ملف في لمحة، من التصنيع في تونس إلى التسليم في عيادتك، مع عروض الأسعار والفواتير.",
      } as T,
      alt: {
        fr: "Liste des patients avec l'état de chaque cas",
        en: "Patient list with the status of each case",
        ar: "قائمة المرضى مع حالة كل ملف",
      } as T,
    },
  ],
  caption: {
    fr: "Écrans réels, patients fictifs.",
    en: "Real screens, fictional patients.",
    ar: "شاشات حقيقية، مرضى خياليون.",
  } as T,
  play: { fr: "Lire la démonstration", en: "Play the demo", ar: "تشغيل العرض" } as T,
  pause: { fr: "Mettre la démonstration en pause", en: "Pause the demo", ar: "إيقاف العرض مؤقتاً" } as T,
} as const;

export const finalCta = {
  title: {
    fr: "Devenez praticien partenaire ORALIGN",
    en: "Join the ORALIGN partner program",
    ar: "انضم إلى برنامج شركاء ORALIGN",
  } as T,
  desc: {
    fr: "Créez votre compte praticien : l'équipe ORALIGN valide votre profil et vous accompagne dès votre premier cas.",
    en: "Create your practitioner account: the ORALIGN team verifies your profile and supports you from your very first case.",
    ar: "أنشئ حسابك كطبيب: يتحقق فريق ORALIGN من ملفك ويرافقك منذ حالتك الأولى.",
  } as T,
  cta: {
    fr: "Créer mon compte praticien",
    en: "Create my practitioner account",
    ar: "إنشاء حسابي كطبيب",
  } as T,
  contact: {
    fr: "Une question ? Contactez-nous",
    en: "Questions? Contact us",
    ar: "لديك سؤال؟ اتصل بنا",
  } as T,
} as const;

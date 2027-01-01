import type { Lang } from "./i18n/dict";

type T = Record<Lang, string>;
const t = (fr: string, en: string, ar: string): T => ({ fr, en, ar });

/**
 * Five ORALIGN patients, before and after, with the number of aligners and
 * the length of the treatment (the owner's figures).
 *
 * Every photo is a real one, cropped and resized only: no retouching, no
 * colour change. The smiles are framed under the nose, so nobody can be
 * recognised. Both photos of a view show the same teeth in the same place,
 * so the slider wipes between them; the head turned differently in the
 * three-quarter and profile views, which are shown side by side.
 */
export type CaseViewId = "smile" | "threeQuarter" | "profile" | "front" | "side" | "upper" | "lower";

export type CaseView = { id: CaseViewId; before: string; after: string };

export type PatientCase = {
  id: string;
  name: T;
  aligners: number;
  duration: T;
  note: T;
  views: readonly CaseView[];
};

export const caseViewNames: Record<CaseViewId, T> = {
  smile: t("Le sourire", "The smile", "الابتسامة"),
  threeQuarter: t("De trois quarts", "Three-quarter view", "من زاوية ثلاثة أرباع"),
  profile: t("Le profil", "The profile", "الجانب"),
  front: t("De face", "Front view", "من الأمام"),
  side: t("De côté", "Side view", "من الجانب"),
  upper: t("L'arcade du haut", "Upper arch", "الفك العلوي"),
  lower: t("L'arcade du bas", "Lower arch", "الفك السفلي"),
};

/** Views whose two photos cannot be laid one over the other. */
export const SIDE_BY_SIDE: ReadonlySet<CaseViewId> = new Set(["threeQuarter", "profile"]);

const REAL = t(
  "Photos réelles, cadrées sur le sourire pour préserver l'anonymat de la patiente.",
  "Real photos, framed on the smile to protect the patient's anonymity.",
  "صور حقيقية مؤطَّرة على الابتسامة حفاظاً على خصوصية المريضة.",
);

export const patientCases: readonly PatientCase[] = [
  {
    id: "gaps",
    name: t("Des espaces entre les dents", "Gaps between the teeth", "فراغات بين الأسنان"),
    aligners: 20,
    duration: t("7 mois", "7 months", "7 أشهر"),
    note: t(
      "Photos réelles, cadrées sur le sourire pour préserver l'anonymat du patient. Netteté des photos « après » améliorée.",
      "Real photos, framed on the smile to protect the patient's anonymity. Sharpness of the “after” photos enhanced.",
      "صور حقيقية مؤطَّرة على الابتسامة حفاظاً على خصوصية المريض. تم تحسين وضوح صور « بعد ».",
    ),
    views: [
      {
        id: "smile",
        before: "/showcase/patient/cas-espaces-sourire-avant.4b5dfbe2.webp",
        after: "/showcase/patient/cas-espaces-sourire-apres.fe5ed15a.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-espaces-face-avant.33d8f01d.webp",
        after: "/showcase/patient/cas-espaces-face-apres.733f6570.webp",
      },
      {
        id: "side",
        before: "/showcase/patient/cas-espaces-cote-avant.2ff3eeb8.webp",
        after: "/showcase/patient/cas-espaces-cote-apres.71c8ac95.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-espaces-haut-avant.28f8a219.webp",
        after: "/showcase/patient/cas-espaces-haut-apres.c7b0497e.webp",
      },
    ],
  },
  {
    id: "overlap",
    name: t("Des dents qui se chevauchent", "Overlapping teeth", "أسنان متراكبة"),
    aligners: 36,
    duration: t("1 an", "1 year", "سنة واحدة"),
    note: REAL,
    views: [
      {
        id: "smile",
        before: "/showcase/patient/cas-chevauchement-sourire-avant.72acb046.webp",
        after: "/showcase/patient/cas-chevauchement-sourire-apres.2159c49f.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-chevauchement-face-avant.54c05c7a.webp",
        after: "/showcase/patient/cas-chevauchement-face-apres.f3f03be9.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-chevauchement-haut-avant.9beff3e1.webp",
        after: "/showcase/patient/cas-chevauchement-haut-apres.7097a70f.webp",
      },
      {
        id: "lower",
        before: "/showcase/patient/cas-chevauchement-bas-avant.74efa573.webp",
        after: "/showcase/patient/cas-chevauchement-bas-apres.a668296a.webp",
      },
    ],
  },
  {
    id: "canines",
    name: t("Des canines hautes et des dents serrées", "High canines and crowded teeth", "أنياب مرتفعة وأسنان متزاحمة"),
    aligners: 43,
    duration: t("14 mois", "14 months", "14 شهراً"),
    note: t(
      "Photos réelles, cadrées sur le sourire pour préserver l'anonymat de la patiente. Photos « après » prises en fin de traitement, taquets encore en place.",
      "Real photos, framed on the smile to protect the patient's anonymity. “After” photos taken at the end of treatment, attachments still in place.",
      "صور حقيقية مؤطَّرة على الابتسامة حفاظاً على خصوصية المريضة. صور « بعد » التُقطت في نهاية العلاج والمثبّتات ما زالت في مكانها.",
    ),
    views: [
      {
        id: "smile",
        before: "/showcase/patient/cas-canines-sourire-avant.efba6954.webp",
        after: "/showcase/patient/cas-canines-sourire-apres.a63d42b1.webp",
      },
      {
        id: "threeQuarter",
        before: "/showcase/patient/cas-canines-trois-quarts-avant.84b09739.webp",
        after: "/showcase/patient/cas-canines-trois-quarts-apres.ca796fc9.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-canines-face-avant.7f6a19ff.webp",
        after: "/showcase/patient/cas-canines-face-apres.28986490.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-canines-haut-avant.829a3aeb.webp",
        after: "/showcase/patient/cas-canines-haut-apres.574cb076.webp",
      },
    ],
  },
  {
    id: "crowded",
    name: t("Des dents serrées et de travers", "Crowded, crooked teeth", "أسنان متزاحمة ومائلة"),
    aligners: 55,
    duration: t("18 mois", "18 months", "18 شهراً"),
    note: REAL,
    views: [
      {
        id: "smile",
        before: "/showcase/patient/cas-serrees-sourire-avant.02dab128.webp",
        after: "/showcase/patient/cas-serrees-sourire-apres.d020a992.webp",
      },
      {
        id: "profile",
        before: "/showcase/patient/cas-serrees-profil-avant.2ab51841.webp",
        after: "/showcase/patient/cas-serrees-profil-apres.e38b3429.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-serrees-face-avant.1ff84418.webp",
        after: "/showcase/patient/cas-serrees-face-apres.9b3ef161.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-serrees-haut-avant.2c85294e.webp",
        after: "/showcase/patient/cas-serrees-haut-apres.f14f5d2f.webp",
      },
      {
        id: "lower",
        before: "/showcase/patient/cas-serrees-bas-avant.230f6330.webp",
        after: "/showcase/patient/cas-serrees-bas-apres.f83c1b68.webp",
      },
    ],
  },
  {
    id: "lower",
    name: t("Des dents du bas qui se chevauchent", "Overlapping lower teeth", "أسنان سفلية متراكبة"),
    aligners: 60,
    duration: t("20 mois", "20 months", "20 شهراً"),
    note: REAL,
    views: [
      {
        id: "smile",
        before: "/showcase/patient/cas-bas-sourire-avant.f0bced97.webp",
        after: "/showcase/patient/cas-bas-sourire-apres.085f462a.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-bas-face-avant.37f578b6.webp",
        after: "/showcase/patient/cas-bas-face-apres.5612a009.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-bas-haut-avant.210b2920.webp",
        after: "/showcase/patient/cas-bas-haut-apres.0144746d.webp",
      },
      {
        id: "lower",
        before: "/showcase/patient/cas-bas-bas-avant.92de8db0.webp",
        after: "/showcase/patient/cas-bas-bas-apres.631984c1.webp",
      },
    ],
  },
];

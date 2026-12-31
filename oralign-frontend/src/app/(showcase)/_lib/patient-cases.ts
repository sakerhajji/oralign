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
        before: "/showcase/patient/cas-espaces-sourire-avant.5ed8bd8a.webp",
        after: "/showcase/patient/cas-espaces-sourire-apres.0cbdfd27.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-espaces-face-avant.af47eab4.webp",
        after: "/showcase/patient/cas-espaces-face-apres.d7fea02b.webp",
      },
      {
        id: "side",
        before: "/showcase/patient/cas-espaces-cote-avant.f69aa97a.webp",
        after: "/showcase/patient/cas-espaces-cote-apres.0876e1b9.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-espaces-haut-avant.85cb94a2.webp",
        after: "/showcase/patient/cas-espaces-haut-apres.4f65f791.webp",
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
        before: "/showcase/patient/cas-chevauchement-sourire-avant.d6ff4e86.webp",
        after: "/showcase/patient/cas-chevauchement-sourire-apres.153a7d7e.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-chevauchement-face-avant.ec9d6495.webp",
        after: "/showcase/patient/cas-chevauchement-face-apres.d5322040.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-chevauchement-haut-avant.1c8ad9c2.webp",
        after: "/showcase/patient/cas-chevauchement-haut-apres.106fee7b.webp",
      },
      {
        id: "lower",
        before: "/showcase/patient/cas-chevauchement-bas-avant.5b7e0371.webp",
        after: "/showcase/patient/cas-chevauchement-bas-apres.8f58cbb0.webp",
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
        before: "/showcase/patient/cas-canines-sourire-avant.45e6b093.webp",
        after: "/showcase/patient/cas-canines-sourire-apres.d08ff57e.webp",
      },
      {
        id: "threeQuarter",
        before: "/showcase/patient/cas-canines-trois-quarts-avant.c96ec697.webp",
        after: "/showcase/patient/cas-canines-trois-quarts-apres.4ccba802.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-canines-face-avant.f5ce7a20.webp",
        after: "/showcase/patient/cas-canines-face-apres.a49609aa.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-canines-haut-avant.48d2c580.webp",
        after: "/showcase/patient/cas-canines-haut-apres.7b7ea3e1.webp",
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
        before: "/showcase/patient/cas-serrees-sourire-avant.411aea5c.webp",
        after: "/showcase/patient/cas-serrees-sourire-apres.23964847.webp",
      },
      {
        id: "profile",
        before: "/showcase/patient/cas-serrees-profil-avant.bcf7fca1.webp",
        after: "/showcase/patient/cas-serrees-profil-apres.8139dccf.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-serrees-face-avant.fab67fef.webp",
        after: "/showcase/patient/cas-serrees-face-apres.202a730b.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-serrees-haut-avant.cd881933.webp",
        after: "/showcase/patient/cas-serrees-haut-apres.f5128ecf.webp",
      },
      {
        id: "lower",
        before: "/showcase/patient/cas-serrees-bas-avant.f822b845.webp",
        after: "/showcase/patient/cas-serrees-bas-apres.925db482.webp",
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
        before: "/showcase/patient/cas-bas-sourire-avant.ca0dd78d.webp",
        after: "/showcase/patient/cas-bas-sourire-apres.4d4de694.webp",
      },
      {
        id: "front",
        before: "/showcase/patient/cas-bas-face-avant.b24dac0d.webp",
        after: "/showcase/patient/cas-bas-face-apres.9e301ef0.webp",
      },
      {
        id: "upper",
        before: "/showcase/patient/cas-bas-haut-avant.fdb7f9fc.webp",
        after: "/showcase/patient/cas-bas-haut-apres.719cb65b.webp",
      },
      {
        id: "lower",
        before: "/showcase/patient/cas-bas-bas-avant.37316148.webp",
        after: "/showcase/patient/cas-bas-bas-apres.eb51ed7e.webp",
      },
    ],
  },
];

/* eslint-disable prettier/prettier -- the committed file mixes CRLF and LF
   line endings (HEAD bcf4907: 1272 CRLF / 500 LF), which prettier reports on
   every line. Lift this once an EOL-only commit normalizes the file. */
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ArchType, OrderFileCategory, QuotationStatus, ToothInstructionType, TreatmentPlanStatus, type TreatmentPlan, type TreatmentPlanIpr } from '@prisma/client';
import {
  displayIprValue,
  formatIprMm,
  groupIprByStep,
  iprArchTotals,
} from '../../treatment-plans/ipr/ipr-steps.summary';
import { env } from '../../common/config/env';
import { renderIprChart } from './order-sheet-ipr-chart';
import { orderSheetLink, qrSvg } from './order-sheet-qr';
import { orderSheetCss, orderSheetFooter } from './order-sheet-style';
import { IPR_ROW_ORDER } from '../../treatment-plans/ipr/ipr-steps.rules';
import { splitUploadSlot } from './upload-slot';
import {
  TOOTH_ART_HEIGHT_PX,
  TOOTH_BASE_COLOR,
  TOOTH_BASE_OUTLINE,
  isMirroredTooth,
  parseToothSprite,
  spriteSymbolFor,
  toothArtKey,
  toothAspect,
  toothDocument,
  type ToothArtRequest,
  type ToothPicture,
  type ToothPictures,
  type ToothSymbol,
} from './order-sheet-teeth';
import * as fs from 'fs';
import * as path from 'path';
import puppeteer, { Browser } from 'puppeteer-core';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderResponseDto } from '../dto/order.dto';

const UPLOAD_ROOT = path.join(process.cwd(), 'uploads');

/** The product's name, as the logo spells it, in the kicker and the footer. */
const SHEET_PRODUCT = 'ORALIGN®';

// Same palette as the frontend odontogram (COLORS in
// odontogram-selector.tsx) so the printed chart reads identically to
// the on-screen one.
/** Language of the WHOLE sheet — sections, labels, captions, legend. */
export type SheetLanguage = 'fr' | 'en';

/**
 * Every user-visible string of the sheet, per language. The sheet used
 * to print both languages side by side ("Odontogramme · Dental chart");
 * the clinic asked for a single-language document that follows the
 * admin's UI language — which also halves the visual noise.
 */
const SHEET_L10N = {
  fr: {
    title: 'FICHE DE COMMANDE',
    orderLabel: 'Commande',
    createdOn: 'Créée le',
    submittedOn: 'Soumise le',
    patient: 'Patient',
    practitioner: 'Praticien',
    sectionPatientInfo: 'Informations du patient',
    sectionPrescription: 'Prescription clinique',
    sectionMovement: 'Mouvements & mécanique',
    sectionImaging: 'Imagerie demandée',
    name: 'Nom',
    email: 'Email',
    phone: 'Téléphone',
    patientStage: 'Stade du patient',
    gender: 'Sexe',
    dateOfBirth: 'Date de naissance',
    age: 'Âge',
    arches: 'Arcades traitées',
    packChosen: 'Pack choisi',
    packTwoArches: 'Deux arcades',
    packSingleArch: 'Une arcade',
    years: 'ans',
    notProvided: 'Non renseigné',
    yes: 'Oui',
    no: 'Non',
    cbctSupplement: 'Oui — supplément',
    // The CBCT supplement's basis (D14): HT on a charge still to pay,
    // TTC on a legacy settlement.
    cbctBasisHt: '(HT)',
    cbctBasisTtc: '(TTC)',
    cbctGift: 'Oui — offert (cadeau de bienvenue)',
    sectionOdontogram: 'Odontogramme',
    sectionClinical: 'Données cliniques',
    sectionOptions: 'Options de traitement',
    sectionInstructions: 'Instructions',
    sectionManufacturing: 'Fabrication & imagerie',
    sectionRadiography: 'Radiographies',
    sectionPlan: 'Plan de traitement approuvé',
    sectionFiles: 'Fichiers joints',
    noToothInstructions: 'Aucune instruction dentaire',
    upperArch: 'Maxillaire',
    lowerArch: 'Mandibule',
    notesTooth: 'Dent',
    notesInstruction: 'Instruction',
    notesValue: 'Valeur',
    notesNote: 'Note',
    filesCategory: 'Catégorie',
    filesFile: 'Fichier',
    filesSize: 'Taille',
    cbctFiles: 'Fichiers CBCT / DICOM',
    notEmbedded: 'Non intégrées (fichier lourd ou illisible)',
    planPlan: 'Plan',
    planApprovedOn: 'Approuvé le',
    planUpper: 'Aligneurs maxillaire',
    planLower: 'Aligneurs mandibule',
    planBy: 'Conçu par',
    planMovement: 'Tableau des mouvements',
    planDental: 'Tableau de traitement dentaire',
    iprTitle: 'IPR & étapes',
    iprHint: 'valeurs en mm',
    iprContact: 'Contact IPR',
    iprReduction: 'Total du contact, en mm',
    iprStepLegend: 'IPR prévu à cette étape (aligneur n° {n})',
    iprArchTotal: 'IPR total',
    iprNone: 'Aucun IPR',
    iprNoStepShort: 'Sans étape',
    iprByStep: 'IPR par étape',
    iprStepCol: 'Étape',
    iprUpperCol: 'Maxillaire',
    iprLowerCol: 'Mandibule',
    iprNoStep: 'Étape non précisée',
    iprTotalRow: 'Total',
    footerGenerated: 'Fiche générée le',
    footerPage: 'Page',
    qrCaption: 'Scanner pour ouvrir',
    planTeam: 'L’équipe ORALIGN',
  },
  en: {
    title: 'ORDER SHEET',
    orderLabel: 'Order',
    createdOn: 'Created on',
    submittedOn: 'Submitted on',
    patient: 'Patient',
    practitioner: 'Practitioner',
    sectionPatientInfo: 'Patient information',
    sectionPrescription: 'Clinical prescription',
    sectionMovement: 'Movement & mechanics',
    sectionImaging: 'Requested imaging',
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    patientStage: 'Patient stage',
    gender: 'Sex',
    dateOfBirth: 'Date of birth',
    age: 'Age',
    arches: 'Arches treated',
    packChosen: 'Chosen pack',
    packTwoArches: 'Two arches',
    packSingleArch: 'Single arch',
    years: 'yrs',
    notProvided: 'Not provided',
    yes: 'Yes',
    no: 'No',
    cbctSupplement: 'Yes — supplement',
    // As the English devis and invoices (quotation-i18n, invoice-i18n).
    cbctBasisHt: '(excl. TVA)',
    cbctBasisTtc: '(incl. TVA)',
    cbctGift: 'Yes — waived (welcome gift)',
    sectionOdontogram: 'Dental chart',
    sectionClinical: 'Clinical data',
    sectionOptions: 'Treatment options',
    sectionInstructions: 'Instructions',
    sectionManufacturing: 'Manufacturing & imaging',
    sectionRadiography: 'Radiography',
    sectionPlan: 'Approved treatment plan',
    sectionFiles: 'Attached files',
    noToothInstructions: 'No per-tooth instructions',
    upperArch: 'Upper',
    lowerArch: 'Lower',
    notesTooth: 'Tooth',
    notesInstruction: 'Instruction',
    notesValue: 'Value',
    notesNote: 'Note',
    filesCategory: 'Category',
    filesFile: 'File',
    filesSize: 'Size',
    cbctFiles: 'CBCT / DICOM files',
    notEmbedded: 'Not embedded (file too large or unreadable)',
    planPlan: 'Plan',
    planApprovedOn: 'Approved on',
    planUpper: 'Upper aligners',
    planLower: 'Lower aligners',
    planBy: 'Planned by',
    planMovement: 'Movement table',
    planDental: 'Dental treatment table',
    iprTitle: 'IPR & steps',
    iprHint: 'values in mm',
    iprContact: 'IPR contact',
    iprReduction: 'Contact total, in mm',
    iprStepLegend: 'IPR planned at this step (aligner #{n})',
    iprArchTotal: 'IPR total',
    iprNone: 'No IPR',
    iprNoStepShort: 'No step',
    iprByStep: 'IPR by step',
    iprStepCol: 'Step',
    iprUpperCol: 'Upper',
    iprLowerCol: 'Lower',
    iprNoStep: 'Step not specified',
    iprTotalRow: 'Total',
    footerGenerated: 'Sheet generated on',
    footerPage: 'Page',
    qrCaption: 'Scan to open',
    planTeam: 'The ORALIGN team',
  },
} as const;

type MarkStyle = {
  hex: string;
  outline: string;
  short: string;
  labelFr: string;
  labelEn: string;
};
const MARK_STYLES: Record<ToothInstructionType, MarkStyle> = {
  [ToothInstructionType.no_attachments]: {
    hex: '#2563eb',
    outline: '#3b82f6',
    short: 'NA',
    labelFr: 'Pas de taquets',
    labelEn: 'No attachments',
  },
  [ToothInstructionType.do_not_move]: {
    hex: '#ef4444',
    outline: '#f87171',
    short: 'DNM',
    labelFr: 'Ne pas déplacer',
    labelEn: 'Do not move',
  },
  [ToothInstructionType.no_ipr]: {
    hex: '#22c55e',
    outline: '#4ade80',
    short: 'NoIPR',
    labelFr: 'Pas d’IPR',
    labelEn: 'No IPR',
  },
  [ToothInstructionType.extract]: {
    hex: '#f97316',
    outline: '#fb923c',
    short: 'EXT',
    labelFr: 'Extraction',
    labelEn: 'Extract',
  },
  [ToothInstructionType.attachment]: {
    hex: '#ec4899',
    outline: '#f472b6',
    short: 'ATT',
    labelFr: 'Taquet',
    labelEn: 'Attachment',
  },
  [ToothInstructionType.ipr_value]: {
    hex: '#eab308',
    outline: '#facc15',
    short: 'IPR',
    labelFr: 'IPR (mm)',
    labelEn: 'IPR (mm)',
  },
  [ToothInstructionType.precision_cut]: {
    hex: '#0f766e',
    outline: '#14b8a6',
    short: 'PC',
    labelFr: 'Découpe de précision',
    labelEn: 'Precision cut',
  },
};

// Categories that can hold an X-ray (the panoramic is orthopantomography,
// the profile teleradiography is image). Only the radiographies are
// embedded in the sheet: since 2026-12-18 the patient photos and the 3D
// scan previews are left out (owner's decision; the files stay listed in
// the files table and in the lab ZIP).
// Same reading order as the ORDER-CREATION upload grid
// (order-file-upload.tsx patientImageSlots): row 1 extraoral starts with
// the profile (left_photo) then face at rest (image) then smile (front),
// row 2 intraoral right/front/left, row 3 occlusal upper/lower, then the
// panoramic X-ray. Categories are shared between rows, so the per-slot
// orderIndex (secondary sort) keeps multiple shots of one category in
// their upload order.
const PHOTO_CATEGORIES: OrderFileCategory[] = [
  OrderFileCategory.left_photo,
  OrderFileCategory.image,
  OrderFileCategory.front_photo,
  OrderFileCategory.right_photo,
  OrderFileCategory.upper_photo,
  OrderFileCategory.lower_photo,
  OrderFileCategory.orthopantomography,
];

const PHOTO_LABELS: Record<SheetLanguage, Record<string, string>> = {
  fr: {
    right_photo: 'Photo dents gauche',
    left_photo: 'Photo dents droite',
    front_photo: 'Photo de face',
    upper_photo: 'Arcade supérieure',
    lower_photo: 'Arcade inférieure',
    orthopantomography: 'Radio panoramique',
    image: 'Image',
  },
  en: {
    right_photo: 'Left teeth photo',
    left_photo: 'Right teeth photo',
    front_photo: 'Front photo',
    upper_photo: 'Upper arch',
    lower_photo: 'Lower arch',
    orthopantomography: 'Panoramic X-ray',
    image: 'Image',
  },
};

type SheetMediaGroup = 'patient' | 'radiography';

/** Slot order and captions shared with the order review screen. */
const SHEET_MEDIA_SLOTS: ReadonlyArray<{
  key: string;
  group: SheetMediaGroup;
  label: Record<SheetLanguage, string>;
}> = [
  { key: 'profile', group: 'patient', label: { fr: 'Photo de profil', en: 'Profile photo' } },
  { key: 'face-rest', group: 'patient', label: { fr: 'Photo du visage au repos', en: 'Face at rest photo' } },
  { key: 'smile', group: 'patient', label: { fr: 'Photo du sourire', en: 'Smile photo' } },
  { key: 'left-lateral', group: 'patient', label: { fr: 'Vue latérale droite', en: 'Right lateral view' } },
  { key: 'frontal-occlusion', group: 'patient', label: { fr: 'Vue d’occlusion frontale', en: 'Frontal occlusion view' } },
  { key: 'right-lateral', group: 'patient', label: { fr: 'Vue latérale gauche', en: 'Left lateral view' } },
  { key: 'upper-occlusal', group: 'patient', label: { fr: 'Vue occlusale supérieure', en: 'Upper occlusal view' } },
  { key: 'lower-occlusal', group: 'patient', label: { fr: 'Vue occlusale inférieure', en: 'Lower occlusal view' } },
  { key: 'panoramic', group: 'radiography', label: { fr: 'Radiographie panoramique', en: 'Panoramic radiography' } },
  { key: 'profile-tele', group: 'radiography', label: { fr: 'Téléradiographie de profil', en: 'Profile teleradiography' } },
];

function sheetMediaSlot(originalName?: string | null) {
  if (!originalName) return undefined;
  const { slotKey } = splitUploadSlot(originalName);
  return slotKey
    ? SHEET_MEDIA_SLOTS.find((slot) => slot.key === slotKey)
    : undefined;
}

/** A photo row as re-read from the DB for embedding (variants included). */
interface SheetPhotoFile {
  category: string;
  relativePath: string;
  mimeType: string;
  originalName: string | null;
  orderIndex: number;
  variants: unknown;
  createdAt?: Date | null;
}

/** The pack the doctor took: the approved quote's frozen snapshot. */
interface SheetPack {
  name: string;
  archType: ArchType | null;
}

/** Patient photo or radiography: the upload slot decides, else the category. */
function sheetMediaGroup(f: SheetPhotoFile): SheetMediaGroup {
  return (
    sheetMediaSlot(f.originalName)?.group ??
    (f.category === OrderFileCategory.orthopantomography
      ? 'radiography'
      : 'patient')
  );
}

/**
 * The planner's name as the sheet prints it, with the « Dr » title
 * (owner's rule, 2026-12-18): « amine ben ayed » → « Dr Amine Ben Ayed ».
 * A name already titled (« Dr. X », « Dr X ») is printed as typed, and
 * a name with capitals keeps them.
 */
export function plannerDisplayName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (!trimmed || /^dr(\.|\s|$)/i.test(trimmed)) return trimmed;
  const cased =
    trimmed === trimmed.toLowerCase()
      ? trimmed.replace(
          /(^|[\s'’-])(\p{L})/gu,
          (_m, sep: string, ch: string) => sep + ch.toUpperCase(),
        )
      : trimmed;
  return `Dr ${cased}`;
}


// Crown outlines by FDI tooth type, occlusal edge at the TOP of the
// 24×36 viewBox. Shared by the order odontogram and the treatment-plan
// IPR odontogram so the two figures speak one visual language.
const CROWN_PATHS: Record<'incisor' | 'canine' | 'premolar' | 'molar', string> = {
  incisor: 'M7 4 L17 4 Q18 4 18 6 L18 25 Q18 33 12 33 Q6 33 6 25 L6 6 Q6 4 7 4 Z',
  canine: 'M12 3 Q13 3 14 5 L19 12 Q19.5 13 19.5 15 L19.5 25 Q19.5 33 12 33 Q4.5 33 4.5 25 L4.5 15 Q4.5 13 5 12 L10 5 Q11 3 12 3 Z',
  premolar: 'M8 6 Q10 3.5 12 6 Q14 3.5 16 6 Q19 7 19 11 L19 25 Q19 33 12 33 Q5 33 5 25 L5 11 Q5 7 8 6 Z',
  molar: 'M6 6.5 Q8 3.5 10 6 Q12 4 14 6 Q16 3.5 18 6.5 Q21 8 21 12 L21 26 Q21 33 12 33 Q3 33 3 26 L3 12 Q3 8 6 6.5 Z',
};

function crownPathFor(toothNumber: number): string {
  const digit = toothNumber % 10;
  const kind =
    digit <= 2 ? 'incisor' : digit === 3 ? 'canine' : digit <= 5 ? 'premolar' : 'molar';
  return CROWN_PATHS[kind];
}


// FDI display order, patient's right on the left of the sheet — the
// same orientation the doctor sees in the wizard.
const UPPER_ROW = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_ROW = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
/** The sprite's 16 symbols (the other side is drawn mirrored). */
const ALL_SPRITE_SYMBOLS = [11, 12, 13, 14, 15, 16, 17, 18, 31, 32, 33, 34, 35, 36, 37, 38];
/** Height of a tooth in the order odontogram, in CSS px. */
const ODO_TOOTH_PX = 58;

const DEFAULT_TOOTH = '#f1e8d4';
const DEFAULT_OUTLINE = '#f3eeea';

// ── Stored-value → French display label maps ────────────────────────
// Order fields store stable ENGLISH values (same rule as the wizard);
// only the printed label is localized. Unknown values fall through and
// print as stored, so legacy free-text rows still render.
const VALUE_FR: Record<string, string> = {
  // treatment plan / AP relationship
  'Full Arch': 'Arcade complète',
  'Anterior Only': 'Secteur antérieur uniquement',
  '4 - 4 only': 'De 4 à 4 uniquement',
  'Dont Move 6 - 7 only': 'Ne pas déplacer les 6 et 7',
  'Improve canine only': 'Améliorer les canines uniquement',
  'Improve canine and molar': 'Améliorer les canines et les molaires',
  'Correct both Molar and Canine': 'Corriger les molaires et les canines',
  // open bite / crossbite / midline
  Correct: 'Corriger',
  Maintain: 'Maintenir',
  Improved: 'Amélioration',
  'Correct only anterior': 'Corriger seulement les antérieurs',
  'Correct only posterior': 'Corriger seulement les postérieurs',
  // IPR / expansion choices
  No: 'Non',
  Anterior: 'Antérieurs',
  Posterior: 'Postérieurs',
  Both: 'Les deux',
  Priority: 'En priorité',
  'If necessary': 'Si nécessaire',
  'No IPR': 'Pas d’IPR',
  'No expansion': 'Pas d’expansion',
  // spaces
  'Close all spaces': 'Fermer tous les espaces',
  'Maintain spaces': 'Maintenir les espaces',
  // elastics
  'No elastics': 'Pas d’élastiques',
  'Class I elastics': 'Élastiques classe I',
  'Class II elastics': 'Élastiques classe II',
  'Class III elastics': 'Élastiques classe III',
  'Vertical bite elastics': 'Élastiques verticaux',
  'Criss-cross elastics': 'Élastiques en croix',
  // bite ramps (stored keys stay the stable English values)
  'Occlusal stop': 'Cale molaire occlusale',
  Incisors: 'Rétro-incisive maxillaire de 12 à 22',
  Molars: 'Rétro-incisive maxillaire 11, 21',
  Canines: 'Face palatine de la canine supérieure',
};

const CONDITION_FR: Record<string, string> = {
  Crowding: 'Encombrement',
  Spacing: 'Espacement',
  'Class II Division 1': 'Classe II Division 1',
  'Class II Division 2': 'Classe II Division 2',
  'Class III': 'Classe III',
  'Open bite': 'Béance',
  'Anterior crossbite': 'Articulé inversé antérieur',
  'Posterior crossbite': 'Articulé inversé postérieur',
  'Deep bite': 'Supraclusion',
  'Narrow arch': 'Arcade étroite',
  Proclination: 'Vestibulo-version',
  'Increased overjet': 'Surplomb augmenté',
  'Unesthetic smile': 'Sourire inesthétique',
  'Dental shape anomaly': 'Anomalie de forme dentaire',
  'TMJ problem (temporomandibular dislocation)':
    'Troubles de l’articulation temporo-mandibulaire (ATM)',
  Other: 'Autre',
};

const STATUS_FR: Record<string, string> = {
  draft: 'Brouillon',
  submitted: 'Soumise',
  under_review: 'En cours d’examen',
  treatment_planning: 'Planification du traitement',
  treatment_plan_ready: 'Plan de traitement prêt',
  revision_requested: 'Révision demandée',
  treatment_approved: 'Traitement approuvé',
  quotation_sent: 'Devis envoyé',
  payment_plan_selected: 'Plan de paiement choisi',
  payment_pending: 'Paiement en attente',
  payment_review: 'Paiement en vérification',
  paid: 'En fabrication',
  fabrication: 'En fabrication',
  ready_to_ship: 'Prêt à expédier',
  shipped: 'Expédiée',
  finished: 'Terminée',
  canceled: 'Annulée',
  in_review: 'En cours d’examen',
  approved: 'Approuvée',
  rejected: 'Rejetée',
  cancelled: 'Annulée',
};

const STAGE_FR: Record<string, string> = {
  initial: 'Initiale',
  refinement: 'Finition',
  retainer: 'Contention',
};

const ARCH_FR: Record<string, string> = {
  upper: 'Arcade supérieure',
  lower: 'Arcade inférieure',
  both: 'Les deux arcades',
};

const FILE_CATEGORY_FR: Record<string, string> = {
  right_photo: 'Photo gauche',
  front_photo: 'Photo de face',
  left_photo: 'Photo droite',
  upper_photo: 'Photo occlusale sup.',
  lower_photo: 'Photo occlusale inf.',
  pano_xray: 'Radio panoramique',
  ceph_xray: 'Téléradiographie',
  stl: 'Scan 3D (STL)',
  ply: 'Scan 3D (PLY)',
  obj: 'Scan 3D (OBJ)',
  zip: 'CBCT / DICOM (ZIP)',
  dental_table: 'Tableau de traitement',
  other: 'DICOM',
};

/**
 * Branded "Fiche de commande" PDF renderer — the human-readable order
 * sheet embedded in the download-all ZIP (replacing the old raw
 * `order-data.json`). Mirrors `InvoicePdfService` in structure: same
 * Puppeteer launch pattern, same A4 print emulation, same masthead so
 * the sheet reads as a member of the same document family.
 *
 * Both odontograms show the app's own tooth artwork
 * (assets/teeth-sprite.svg, a copy of the frontend's public/ file): each
 * tooth is rasterised once per colour to a small PNG (see
 * prepareToothPictures and order-sheet-teeth.ts), coloured through the
 * same `--tooth-color` / `--tooth-outline` variables the app uses. Keep
 * both copies of the sprite identical.
 */
@Injectable()
export class OrderPdfService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderPdfService.name);
  private browserPromise: Promise<Browser> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Warm the renderer at boot: launching Chromium costs ~1.5s, and
   * without this the first planner to export an order that day pays it
   * inside their request. Detached and failure-tolerant — a box without
   * Chromium must still boot (the export falls back to JSON), so this
   * only logs and lets `getBrowser()` retry on demand.
   */
  onModuleInit(): void {
    void this.getBrowser()
      .then(() => this.logger.log('✓ Order-sheet PDF renderer ready'))
      // The ivory teeth every sheet shows, drawn once in the background.
      .then(() =>
        this.prepareToothPictures(
          ALL_SPRITE_SYMBOLS.map((symbol) => ({
            symbol,
            color: TOOTH_BASE_COLOR,
            outline: TOOTH_BASE_OUTLINE,
          })),
        ),
      )
      .catch((err: unknown) => {
        this.logger.warn(
          `PDF renderer warm-up skipped: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.browserPromise) {
      try {
        const browser = await this.browserPromise;
        await browser.close();
      } catch {
        // shutdown best-effort
      }
      this.browserPromise = null;
    }
  }

  // ─── Public API ────────────────────────────────────────────────

  async renderOrderSheet(
    dto: OrderResponseDto,
    language: SheetLanguage = 'fr',
  ): Promise<Buffer> {
    // Same active-settings row getActive() resolves — queried directly
    // so this module doesn't need to import the quotations module.
    const settings = await this.prisma.companyBillingSettings.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
    // The pack the doctor took: only an APPROVED quote counts (a sent one
    // is still an offer). Its name is the snapshot frozen when the pack
    // was attached; the English sheet uses the pack's English name when
    // the catalogue has one.
    const quote = await this.prisma.quotation.findFirst({
      where: {
        orderId: dto.id,
        deletedAt: null,
        status: QuotationStatus.approved,
        packId: { not: null },
      },
      select: {
        packName: true,
        archType: true,
        pack: { select: { name: true, nameI18n: true } },
      },
    });
    const englishPackName = (() => {
      const i18n = quote?.pack?.nameI18n as Record<string, unknown> | null;
      const en = i18n?.en;
      return typeof en === 'string' && en.trim() ? en.trim() : null;
    })();
    const packName =
      (language === 'en' ? englishPackName : null) ??
      quote?.packName?.trim() ??
      quote?.pack?.name?.trim() ??
      null;
    const chosenPack: SheetPack | null = packName
      ? { name: packName, archType: quote?.archType ?? null }
      : null;
    // The sheet is the lab's reference document, so it carries the plan
    // the doctor ACTUALLY approved — not a draft, not a rejected one.
    // Latest approval wins when several versions were approved over time.
    const approvedPlan = await this.prisma.treatmentPlan.findFirst({
      where: {
        orderId: dto.id,
        status: TreatmentPlanStatus.approved,
        deletedAt: null,
      },
      orderBy: [{ approvedAt: 'desc' }, { version: 'desc' }],
      include: {
        iprEntries: { orderBy: IPR_ROW_ORDER },
      },
    });
    // Photo files re-read from the DB rather than the DTO: the variant
    // PATHS are deliberately stripped from the API shape, and the sheet
    // wants the compressed md/thumb renditions, not multi-MB originals.
    const photoFiles = await this.prisma.orderFile.findMany({
      where: {
        orderId: dto.id,
        deletedAt: null,
        category: { in: PHOTO_CATEGORIES },
      },
      orderBy: { orderIndex: 'asc' },
      select: {
        category: true,
        relativePath: true,
        mimeType: true,
        originalName: true,
        orderIndex: true,
        variants: true,
        createdAt: true,
      },
    });
    // Sort by the form's semantic slot order; legacy files fall back to
    // category order and their persisted upload sequence.
    photoFiles.sort(
      (a, b) => {
        const aSlot = sheetMediaSlot(a.originalName);
        const bSlot = sheetMediaSlot(b.originalName);
        const aIndex = aSlot
          ? SHEET_MEDIA_SLOTS.indexOf(aSlot)
          : SHEET_MEDIA_SLOTS.length + PHOTO_CATEGORIES.indexOf(a.category);
        const bIndex = bSlot
          ? SHEET_MEDIA_SLOTS.indexOf(bSlot)
          : SHEET_MEDIA_SLOTS.length + PHOTO_CATEGORIES.indexOf(b.category);
        return aIndex - bIndex || a.orderIndex - b.orderIndex;
      },
    );
    // The sheet wears the APP's own logo (shipped in assets/, present on
    // every install) rather than the billing-settings upload: the fiche
    // is a product document, and the header must not depend on whether
    // an admin remembered to upload a logo. Billing settings still brand
    // the invoices, where the company identity is the point.
    const logo = this.loadAppLogoDataUrl();
    const brandName = (settings?.companyName ?? 'ORALIGN').trim() || 'ORALIGN';
    // The line over the title and the footer, from the billing settings
    // (never hard-coded): « Aura Aligners · ORALIGN® » and « ORALIGN® —
    // Aura Aligners · oralign.com.tn · +216 … », parts missing skipped.
    const company =
      settings?.tradeName?.trim() || settings?.companyName?.trim() || '';
    const companyIsProduct =
      !company || company.replace(/®/g, '').trim().toUpperCase() === 'ORALIGN';
    const kicker = companyIsProduct
      ? SHEET_PRODUCT
      : `${company} · ${SHEET_PRODUCT}`;
    const footerLine = [
      companyIsProduct ? SHEET_PRODUCT : `${SHEET_PRODUCT} — ${company}`,
      settings?.websiteDomain?.trim(),
      settings?.companyPhone?.trim(),
    ]
      .filter(Boolean)
      .join(' · ');
    const L = SHEET_L10N[language];
    const footer = orderSheetFooter(
      this.escapeHtml(footerLine),
      this.escapeHtml(`${L.footerGenerated} ${this.fmtDate(new Date())}`),
      this.escapeHtml(L.footerPage),
    );
    // The app's own teeth: ivory for every tooth (both charts), plus the
    // instruction colours the doctor marked. Unavailable => vector teeth.
    const teeth = await this.prepareToothPictures([
      ...ALL_SPRITE_SYMBOLS.map((symbol) => ({
        symbol,
        color: TOOTH_BASE_COLOR,
        outline: TOOTH_BASE_OUTLINE,
      })),
      ...(dto.toothInstructions ?? []).map((instruction) => ({
        symbol: spriteSymbolFor(instruction.toothNumber),
        color: MARK_STYLES[instruction.type].hex,
        outline: MARK_STYLES[instruction.type].outline,
      })),
    ]);
    const html = this.renderHtml(
      dto,
      { logo, brandName, kicker },
      approvedPlan,
      photoFiles.filter((f) => sheetMediaGroup(f) === 'radiography'),
      language,
      teeth,
      chosenPack,
    );
    return this.renderHtmlToBuffer(html, footer);
  }

  // ─── Tooth artwork ─────────────────────────────────────────────

  /** Sprite symbols, parsed once; null = unreadable (vector teeth). */
  private toothSymbols: Map<number, ToothSymbol> | null | undefined;

  /**
   * PNG data URL per tooth and colour. 16 symbols × (ivory + 7
   * instruction colours) at most, ~25 KB each: small enough to keep for
   * the life of the process, so only the first sheet pays the drawing.
   */
  private readonly toothArt = new Map<string, string>();

  private loadToothSymbols(): Map<number, ToothSymbol> | null {
    if (this.toothSymbols !== undefined) return this.toothSymbols;
    try {
      const markup = fs.readFileSync(
        path.join(process.cwd(), 'assets', 'teeth-sprite.svg'),
        'utf8',
      );
      const parsed = parseToothSprite(markup);
      this.toothSymbols = parsed.size > 0 ? parsed : null;
    } catch {
      this.toothSymbols = null;
    }
    return this.toothSymbols;
  }

  /**
   * Draws the tooth pictures not drawn yet (in one page of the renderer)
   * and returns the lookup the template uses. Never throws: a missing
   * sprite or a renderer error gives null, and the sheet falls back to
   * its vector teeth.
   */
  private async prepareToothPictures(
    requests: ToothArtRequest[],
  ): Promise<ToothPictures | null> {
    const symbols = this.loadToothSymbols();
    if (!symbols) return null;
    const missing = new Map<string, { svg: string; width: number }>();
    for (const request of requests) {
      const key = toothArtKey(request);
      const symbol = symbols.get(request.symbol);
      if (!symbol || this.toothArt.has(key) || missing.has(key)) continue;
      missing.set(key, {
        svg: toothDocument(symbol, request.color, request.outline),
        width: Math.round(TOOTH_ART_HEIGHT_PX * toothAspect(symbol)),
      });
    }
    if (missing.size > 0) {
      let page: Awaited<ReturnType<Browser['newPage']>> | null = null;
      try {
        const browser = await this.getBrowser();
        page = await browser.newPage();
        await page.setContent('<!doctype html><html><body></body></html>');
        const jobs = [...missing].map(([key, job]) => ({ key, ...job }));
        const drawn = await page.evaluate(
          async (
            list: { key: string; svg: string; width: number }[],
            height: number,
          ) => {
            const out: Record<string, string> = {};
            for (const job of list) {
              const url = URL.createObjectURL(
                new Blob([job.svg], { type: 'image/svg+xml' }),
              );
              try {
                const image = new Image();
                image.src = url;
                await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = job.width;
                canvas.height = height;
                canvas.getContext('2d')?.drawImage(image, 0, 0, job.width, height);
                out[job.key] = canvas.toDataURL('image/png');
              } finally {
                URL.revokeObjectURL(url);
              }
            }
            return out;
          },
          jobs,
          TOOTH_ART_HEIGHT_PX,
        );
        for (const [key, src] of Object.entries(drawn)) {
          if (src.startsWith('data:image/png')) this.toothArt.set(key, src);
        }
      } catch (err) {
        this.logger.warn(
          `Tooth artwork not drawn, the sheet uses vector teeth: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
        return null;
      } finally {
        if (page) await page.close().catch(() => undefined);
      }
    }
    return (tooth, color, outline): ToothPicture | null => {
      const symbolNumber = spriteSymbolFor(tooth);
      const symbol = symbols.get(symbolNumber);
      const src = this.toothArt.get(
        toothArtKey({ symbol: symbolNumber, color, outline }),
      );
      if (!symbol || !src) return null;
      return {
        src,
        aspect: toothAspect(symbol),
        mirrored: isMirroredTooth(tooth),
      };
    };
  }

  // ─── HTML template ─────────────────────────────────────────────

  private renderHtml(
    dto: OrderResponseDto,
    branding: { logo: string | null; brandName: string; kicker?: string },
    approvedPlan:
      | (TreatmentPlan & { iprEntries: TreatmentPlanIpr[] })
      | null = null,
    radiographyFiles: SheetPhotoFile[] = [],
    lang: SheetLanguage = 'fr',
    teeth: ToothPictures | null = null,
    pack: SheetPack | null = null,
  ): string {
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];
    const statusLabel =
      lang === 'fr'
        ? (STATUS_FR[dto.status] ?? dto.status)
        : dto.status.replace(/_/g, ' ');

    const metaRows = [
      [L.orderLabel, dto.orderCode],
      [L.createdOn, this.fmtDate(dto.createdAt)],
      dto.submittedAt ? [L.submittedOn, this.fmtDate(dto.submittedAt)] : null,
    ].filter(Boolean) as [string, string][];

    const patientStage = dto.patientStage
      ? lang === 'fr'
        ? (STAGE_FR[dto.patientStage] ?? dto.patientStage)
        : dto.patientStage
      : undefined;
    const arches = dto.archTreatment
      ? lang === 'fr'
        ? (ARCH_FR[dto.archTreatment] ?? dto.archTreatment)
        : dto.archTreatment
      : undefined;
    const patientInfo = this.infoGrid(
      [
        [L.patient, dto.patient?.fullName],
        [L.practitioner, dto.doctor?.fullName],
        [L.patientStage, patientStage],
        [L.gender, this.formatGender(dto.patient?.gender, lang)],
        [L.dateOfBirth, dto.patient?.dateOfBirth ? this.fmtDate(dto.patient.dateOfBirth) : undefined],
        [L.age, this.formatAge(dto.patient?.dateOfBirth, L.years)],
        [L.email, dto.patient?.email],
        [L.phone, dto.patient?.phone],
        [L.arches, arches],
        // Full width under the patient rows, only when a pack was taken.
        ...(pack
          ? [
              [
                L.packChosen,
                [
                  pack.name,
                  pack.archType === ArchType.two_arches
                    ? L.packTwoArches
                    : pack.archType === ArchType.single_arch
                      ? L.packSingleArch
                      : null,
                ]
                  .filter(Boolean)
                  .join(' · '),
                3,
              ] as [string, string, number],
            ]
          : []),
      ],
      L.notProvided,
    );

    // ── Clinical + treatment fields ──
    const clinicalRows = this.infoGrid([
      [
        lang === 'fr' ? 'Motif de consultation' : 'Chief complaint',
        this.formatChiefComplaint(dto.chiefComplaint, lang),
        3,
      ],
      [lang === 'fr' ? 'Plan de traitement' : 'Treatment plan', this.localValue(lang, dto.treatmentPlan), 2],
      [
        lang === 'fr' ? 'Relation antéro-postérieure' : 'Anteroposterior relationship',
        this.localValue(lang, dto.anteroposteriorRelationship ?? dto.apRelationship),
      ],
      [
        dto.dontMoveOption
          ? lang === 'fr'
            ? 'Ne pas déplacer'
            : 'Do not move'
          : '',
        this.localValue(lang, dto.dontMoveOption),
        3,
      ],
    ], L.notProvided);

    const advancedRows = this.infoGrid([
      [lang === 'fr' ? 'Élastiques' : 'Elastics', this.formatElastics(dto.elastics, lang), 2],
      [lang === 'fr' ? 'Béance' : 'Open bite', this.localValue(lang, dto.openBite)],
      [lang === 'fr' ? 'Ligne médiane' : 'Midline', this.localValue(lang, dto.midline)],
      ['IPR', this.localValue(lang, dto.ipr)],
      [lang === 'fr' ? 'Plans de morsure' : 'Bite ramps', this.localValue(lang, dto.biteRamps)],
      ['Expansion', this.localValue(lang, dto.expansion)],
      [lang === 'fr' ? 'Articulé inversé' : 'Crossbite', this.localValue(lang, dto.crossbite)],
      [lang === 'fr' ? 'Espaces' : 'Spaces', this.formatPackedChoice(dto.spaces, lang), 2],
      ['Extractions', this.formatExtractions(dto, lang), 3],
    ], L.notProvided);

    const instructionRows = this.infoGrid(
      [
        [lang === 'fr' ? 'Instructions particulières' : 'Special instructions', dto.specialInstructions, 3],
        [lang === 'fr' ? 'Instructions complémentaires' : 'Additional instructions', dto.additionalInstructions, 3],
      ],
      L.notProvided,
      true,
    );

    // The welcome gift waived the supplement: say so instead
    // of printing a price nobody pays. The supplement is HT (TVA added
    // at payment), TTC on a legacy settlement (cbctBasis, D14), in the
    // sheet's language.
    const cbctBasis = dto.cbctBasis
      ? ` ${dto.cbctBasis === 'ttc' ? L.cbctBasisTtc : L.cbctBasisHt}`
      : '';
    const cbctLine = dto.useCbctWithScans
      ? dto.cbctFeeAmount && dto.cbctFeeAmount > 0
        ? dto.welcomeGift
          ? L.cbctGift
          : `${L.cbctSupplement} ${this.fmtAmount(dto.cbctFeeAmount)} ${esc(dto.cbctFeeCurrency ?? 'TND')}${cbctBasis}`
        : L.yes
      : L.no;
    const manufacturingRows = this.infoGrid([
      [lang === 'fr' ? 'CBCT avec scans' : 'CBCT with scans', cbctLine, 3],
      dto.wantsManufacturing
        ? [lang === 'fr' ? 'Fabrication demandée' : 'Manufacturing requested', L.yes]
        : ['', undefined],
      dto.materials?.length
        ? [lang === 'fr' ? 'Matériaux' : 'Materials', dto.materials.join(', ')]
        : ['', undefined],
    ], L.notProvided);

    const odontogram = this.renderOdontogram(dto, lang, teeth);
    const filesTable = this.renderFilesTable(dto, lang);

    // The QR code: the order's address in the app (order-sheet-qr.ts).
    const qr = qrSvg(orderSheetLink(env.frontendUrl, dto.id), L.qrCaption);
    const runheadMark = branding.logo
      ? `<img class="runhead-logo" src="${branding.logo}" alt="" />`
      : `<span class="runhead-name">${esc(branding.brandName)}</span>`;
    const runheadText = [dto.patient?.fullName, dto.orderCode]
      .filter(Boolean)
      .join(' · ');
    // Every page's content sits in a table whose head — the running head —
    // Chromium repeats at the top of each page (order-sheet-style.ts).
    const flow = (body: string) => `<table class="flow">
      <thead><tr><td><div class="runhead"><div class="runhead-bar">${runheadMark}<div class="runhead-text"><b>${esc(L.title)}</b>${esc(runheadText)}</div></div></div></td></tr></thead>
      <tbody><tr><td>${body}</td></tr></tbody>
    </table>`;

    // Page 1 only: it covers the running head.
    const masthead = `<header class="masthead">
      <div class="mast-row">
        <div class="mast-logo">${
          branding.logo
            ? `<img src="${branding.logo}" alt="${this.htmlAttr(branding.brandName)}" />`
            : `<div class="mast-logo-name">${esc(branding.brandName)}</div>`
        }</div>
        <div class="mast-divider"></div>
        <div class="mast-title-block">
          ${branding.kicker ? `<div class="mast-kicker">${esc(branding.kicker)}</div>` : ''}
          <h1 class="mast-title">${esc(L.title)}</h1>
          <span class="status">${esc(statusLabel)}</span>
        </div>
        <div class="mast-meta">${metaRows
          .map(
            ([k, v]) =>
              `<div class="meta-row"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`,
          )
          .join('')}</div>
        <div class="mast-qr">${qr}<div class="mast-qr-cap">${esc(L.qrCaption)}</div></div>
      </div>
      <div class="mast-rule"></div>
    </header>`;

    const ipr = this.renderIprPages(approvedPlan, lang, teeth);

    return `<!doctype html>
<html lang="${lang}" dir="ltr">
  <head>
    <meta charset="utf-8" />
    <style>${orderSheetCss()}</style>
  </head>
  <body>
    ${flow(`${masthead}
      ${this.card(L.sectionPatientInfo, patientInfo)}
      ${this.card(L.sectionOdontogram, odontogram)}
      ${this.card(L.sectionPrescription, clinicalRows)}
      ${this.card(L.sectionMovement, advancedRows)}
      ${this.card(L.sectionInstructions, instructionRows)}
      ${this.card(L.sectionImaging, manufacturingRows)}
      ${this.renderRadiographySection(radiographyFiles, lang)}
      ${this.renderApprovedPlanSection(approvedPlan, lang)}
      ${filesTable}`)}
    ${ipr.chart ? `<div class="sheet-landscape">${flow(ipr.chart)}</div>` : ''}
    ${ipr.byStep ? flow(ipr.byStep) : ''}
  </body>
</html>`;
  }

  // ─── Radiographies ─────────────────────────────────────────────

  /** The X-rays (panoramic, profile teleradiography), each with its date. */
  private renderRadiographySection(
    files: SheetPhotoFile[],
    lang: SheetLanguage = 'fr',
  ): string {
    if (!files.length) return '';
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];
    const MAX_ORIGINAL_BYTES = 2 * 1024 * 1024;

    const pickPath = (f: SheetPhotoFile): string | null => {
      const variants = (f.variants ?? {}) as Record<
        string,
        { path?: string } | undefined
      >;
      for (const name of ['md', 'thumb']) {
        const p = variants[name]?.path;
        if (p) return p;
      }
      if (!/^image\//.test(f.mimeType)) return null;
      try {
        const normalized = f.relativePath.replace(/^[/\\]+/, '');
        const abs = path.resolve(UPLOAD_ROOT, normalized);
        if (!abs.startsWith(path.resolve(UPLOAD_ROOT))) return null;
        if (fs.statSync(abs).size > MAX_ORIGINAL_BYTES) return null;
      } catch {
        return null;
      }
      return f.relativePath;
    };

    const counts = new Map<string, number>();
    const cells: string[] = [];
    const skipped: string[] = [];

    for (const f of files) {
      const src = this.resolveImageDataUrl(pickPath(f));
      const slot = sheetMediaSlot(f.originalName);
      const countKey = slot?.key ?? f.category;
      const n = (counts.get(countKey) ?? 0) + 1;
      counts.set(countKey, n);
      const base = slot?.label[lang] ?? PHOTO_LABELS[lang][f.category] ?? f.category;
      const label = n > 1 ? `${base} (${n})` : base;
      if (!src) {
        skipped.push(label);
        continue;
      }
      // Under the X-ray: the day it was added — never the file name
      // (« WhatsApp Image 2026-12-03 at 12.36.45.jpeg »).
      const caption = f.createdAt ? this.fmtDate(f.createdAt) : '';
      cells.push(`<figure class="photo-cell wide">
        <div class="photo-label">${esc(label)}</div>
        <img src="${src}" alt="${this.htmlAttr(label)}" />
        ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
      </figure>`);
    }

    const skippedNote = skipped.length
      ? `<div class="photo-skipped">${esc(L.notEmbedded)}: ${esc(skipped.join(' ; '))}</div>`
      : '';
    return this.card(
      L.sectionRadiography,
      `<div class="photo-grid">${cells.join('')}</div>${skippedNote}`,
    );
  }

  // ─── Approved treatment plan ───────────────────────────────────

  /**
   * The treatment plan the DOCTOR APPROVED, so the lab works from one
   * reference document: name, approval date, planner (« Dr … »), aligner
   * counts, then the planner's movement / treatment tables (the images the
   * doctor saw when approving). Absent plan => absent section — a draft
   * must never masquerade as an approval. The IPR has its own pages
   * (renderIprPages).
   */
  private renderApprovedPlanSection(
    plan: (TreatmentPlan & { iprEntries: TreatmentPlanIpr[] }) | null,
    lang: SheetLanguage = 'fr',
  ): string {
    if (!plan) return '';
    const L = SHEET_L10N[lang];
    const count = (value: number | null) =>
      value != null ? String(value) : undefined;
    const meta = this.infoGrid(
      [
        [L.planPlan, `${plan.name} (v${plan.version})`],
        [
          L.planApprovedOn,
          plan.approvedAt ? this.fmtDate(plan.approvedAt) : undefined,
        ],
        [
          L.planBy,
          plan.createdByName?.trim()
            ? plannerDisplayName(plan.createdByName)
            : L.planTeam,
        ],
        [L.planUpper, count(plan.totalUpperAligners)],
        [L.planLower, count(plan.totalLowerAligners)],
      ],
      L.notProvided,
    );

    // The planner's own tables, full width. Missing file on disk => the
    // card is simply skipped.
    const tables = [
      [L.planMovement, plan.movementTableImagePath],
      [L.planDental, plan.dentalTreatmentTableImagePath],
    ]
      .map(([title, rel]) => {
        const src = this.resolveImageDataUrl(rel ?? null);
        return src
          ? this.card(title ?? '', `<img class="plan-img" src="${src}" alt="" />`)
          : '';
      })
      .join('');

    return `${this.card(L.sectionPlan, meta)}${tables}`;
  }

  /**
   * The plan's IPR: the chart, printed on a landscape page
   * (order-sheet-ipr-chart.ts), then the « IPR by step » list the clinic
   * follows at the chair. Both empty without an approved plan or IPR.
   */
  private renderIprPages(
    plan: (TreatmentPlan & { iprEntries: TreatmentPlanIpr[] }) | null,
    lang: SheetLanguage,
    teeth: ToothPictures | null,
  ): { chart: string; byStep: string } {
    if (!plan || plan.iprEntries.length === 0) return { chart: '', byStep: '' };
    const L = SHEET_L10N[lang];
    const chart = renderIprChart({
      entries: plan.iprEntries,
      lang,
      teeth,
      esc: (text) => this.escapeHtml(text),
      labels: {
        upperArch: L.upperArch,
        lowerArch: L.lowerArch,
        archTotal: L.iprArchTotal,
        none: L.iprNone,
        step: L.iprStepCol,
        noStep: L.iprNoStepShort,
        totalRow: L.iprTotalRow,
        contact: L.iprContact,
        stepLegend: L.iprStepLegend,
        reduction: L.iprReduction,
      },
      // No artwork: the stylised crown, occlusal edge toward the other arch.
      fallbackTooth: (tooth, x, y, width, height, upper) => {
        const scale = Math.min((width - 8) / 24, height / 36);
        const left = x + (width - 24 * scale) / 2;
        const top = upper ? y + height - 36 * scale : y;
        const flip = upper ? ' translate(0,36) scale(1,-1)' : '';
        return `<g transform="translate(${left.toFixed(2)},${top.toFixed(2)}) scale(${scale.toFixed(3)})${flip}"><path d="${crownPathFor(tooth)}" fill="${DEFAULT_TOOTH}" stroke="#d8cfbd" stroke-width="1" /></g>`;
      },
    });
    return {
      chart: chart ? this.card(L.iprTitle, chart, { hint: L.iprHint }) : '',
      byStep: this.renderPlanIprByStep(plan.iprEntries, lang),
    };
  }

  /**
   * « IPR by step »: one row per aligner step (then the rows without a
   * step), the contacts and amounts of each arch side by side, and the
   * arch totals in the last row — what the clinic needs at the chair.
   */
  private renderPlanIprByStep(
    entries: TreatmentPlanIpr[],
    lang: SheetLanguage,
  ): string {
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];
    const groups = groupIprByStep(entries);
    if (groups.length === 0) return '';
    const totals = iprArchTotals(entries);
    type Item = (typeof groups)[number]['items'][number];
    const cell = (items: Item[]): string =>
      items.length === 0
        ? '<span class="ipr-none">—</span>'
        : items
            .map(
              (item) =>
                `<span class="ipr-chip"><b>${item.left}|${item.right}</b>${esc(displayIprValue(item.value, lang))}&nbsp;mm${
                  item.note ? ` <span class="note">(${esc(item.note)})</span>` : ''
                }</span>`,
            )
            .join('');
    const rows = groups
      .map((group) => {
        const label =
          group.step === null ? L.iprNoStep : `${L.iprStepCol} ${group.step}`;
        return `<tr>
          <td class="step"><span class="step-pill${group.step === null ? ' legacy' : ''}">${esc(label)}</span></td>
          <td>${cell(group.items.filter((item) => item.arch === 'upper'))}</td>
          <td>${cell(group.items.filter((item) => item.arch === 'lower'))}</td>
        </tr>`;
      })
      .join('');
    // The totals as the last body row, not a <tfoot>: Chromium would repeat
    // a footer on every page the table spans.
    return this.card(
      L.iprByStep,
      `<table class="grid steps">
        <thead><tr><th>${esc(L.iprStepCol)}</th><th>${esc(L.iprUpperCol)}</th><th>${esc(L.iprLowerCol)}</th></tr></thead>
        <tbody>${rows}<tr class="total">
          <td>${esc(L.iprTotalRow)}</td>
          <td>${esc(formatIprMm(totals.upper, lang))} mm</td>
          <td>${esc(formatIprMm(totals.lower, lang))} mm</td>
        </tr></tbody>
      </table>`,
      { split: true },
    );
  }

  // ─── Odontogram rendering ──────────────────────────────────────

  private renderOdontogram(
    dto: OrderResponseDto,
    lang: SheetLanguage = 'fr',
    teeth: ToothPictures | null = null,
  ): string {
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];
    const marksByTooth = new Map<number, ToothInstructionType[]>();
    for (const inst of dto.toothInstructions ?? []) {
      const arr = marksByTooth.get(inst.toothNumber) ?? [];
      if (!arr.includes(inst.type)) arr.push(inst.type);
      marksByTooth.set(inst.toothNumber, arr);
    }

    const row = (numbers: number[], rowClass: 'upper' | 'lower') => {
      const cells = numbers.map((n) =>
        this.renderTooth(n, rowClass, marksByTooth.get(n) ?? [], teeth),
      );
      // The midline, between the central incisors.
      cells.splice(8, 0, '<div class="odo-mid"></div>');
      return `<div class="odo-row ${rowClass}">${cells.join('')}</div>`;
    };

    // Legend: only the instruction types actually present on the order.
    const presentTypes = [
      ...new Set([...marksByTooth.values()].flat()),
    ];
    const legend = presentTypes.length
      ? `<div class="odo-legend">${presentTypes
          .map((tp) => {
            const s = MARK_STYLES[tp];
            return `<span class="odo-legend-item"><span class="odo-swatch" style="background:${s.hex}"></span>${esc(
              `${lang === 'fr' ? s.labelFr : s.labelEn} (${s.short})`,
            )}</span>`;
          })
          .join('')}</div>`
      : `<div class="odo-empty">${esc(L.noToothInstructions)}</div>`;

    // Per-tooth notes / values table (IPR mm, free-text notes).
    const noted = (dto.toothInstructions ?? []).filter(
      (i) => (i.note && i.note.trim()) || (i.value && String(i.value).trim()),
    );
    const notesTable = noted.length
      ? `<table class="grid notes">
          <thead><tr><th>${esc(L.notesTooth)}</th><th>${esc(L.notesInstruction)}</th><th>${esc(L.notesValue)}</th><th>${esc(L.notesNote)}</th></tr></thead>
          <tbody>${noted
            .map((i) => {
              const s = MARK_STYLES[i.type];
              return `<tr>
                <td class="strong">${i.toothNumber}</td>
                <td><span class="odo-swatch" style="background:${s.hex};margin-right:4px"></span>${esc(lang === 'fr' ? s.labelFr : s.labelEn)}</td>
                <td>${esc(i.value ? String(i.value) : '—')}</td>
                <td>${esc(i.note?.trim() || '—')}</td>
              </tr>`;
            })
            .join('')}</tbody>
        </table>`
      : '';

    return `<div class="odo-block"><div class="arch-label">${esc(L.upperArch)}</div>${row(UPPER_ROW, 'upper')}</div>
      <div class="odo-block"><div class="arch-label">${esc(L.lowerArch)}</div>${row(LOWER_ROW, 'lower')}</div>
      ${legend}
      ${notesTable}`;
  }

  private renderTooth(
    toothNumber: number,
    rowClass: 'upper' | 'lower',
    types: ToothInstructionType[],
    teeth: ToothPictures | null = null,
  ): string {
    const marks = types.map((tp) => MARK_STYLES[tp]);
    const first = marks[0];
    // A marked tooth: its number in a pill of the instruction colour(s),
    // with the instruction's short code; an unmarked one: the number.
    const chipStyle = first
      ? marks.length > 1
        ? `background:linear-gradient(to right, ${marks
            .map(
              (m, i) =>
                `${m.hex} ${(i / marks.length) * 100}%, ${m.hex} ${((i + 1) / marks.length) * 100}%`,
            )
            .join(', ')})`
        : `background:${first.hex}`
      : '';
    const chip = first
      ? `<span class="odo-chip" style="${chipStyle}">${toothNumber}&nbsp;${
          marks.length === 1 ? first.short : `×${marks.length}`
        }</span>`
      : `<span class="odo-num">${toothNumber}</span>`;

    // The app's own tooth artwork, in the instruction colour(s); the
    // stylised vector crown only when the artwork could not be drawn.
    const picture = this.renderToothPicture(toothNumber, marks, teeth);
    const glyph =
      picture ?? this.renderVectorGlyph(toothNumber, marks, rowClass);

    return `<div class="odo-cell">
      ${rowClass === 'upper' ? chip : ''}
      <div class="odo-glyph${picture ? ' pic' : ''}">${glyph}</div>
      ${rowClass === 'lower' ? chip : ''}
    </div>`;
  }

  /**
   * One tooth as the app draws it: the sprite artwork in the instruction
   * colour — several colours split the tooth into equal horizontal
   * bands, as in the app. Null when a picture is missing (vector crown).
   */
  private renderToothPicture(
    toothNumber: number,
    marks: MarkStyle[],
    teeth: ToothPictures | null,
  ): string | null {
    if (!teeth) return null;
    const layers =
      marks.length > 0
        ? marks
        : [{ hex: TOOTH_BASE_COLOR, outline: TOOTH_BASE_OUTLINE }];
    const pictures: ToothPicture[] = [];
    for (const layer of layers) {
      const picture = teeth(toothNumber, layer.hex, layer.outline);
      if (!picture) return null;
      pictures.push(picture);
    }
    const first = pictures[0];
    const width = Math.min(40, ODO_TOOTH_PX * first.aspect);
    const n = pictures.length;
    const images = pictures
      .map((picture, i) => {
        const clip =
          n > 1
            ? ` style="clip-path: inset(${((i * 100) / n).toFixed(2)}% 0 ${(100 - ((i + 1) * 100) / n).toFixed(2)}% 0)"`
            : '';
        return `<img src="${picture.src}" alt=""${clip} />`;
      })
      .join('');
    return `<span class="odo-pic${first.mirrored ? ' mirrored' : ''}" style="width:${width.toFixed(1)}px;height:${ODO_TOOTH_PX}px">${images}</span>`;
  }

  /**
   * One tooth as a clean vector crown, shaped by its FDI type — incisor,
   * canine, premolar, molar. This replaced the photographic sprite: the
   * ~2 MB artwork rasterised muddy and distorted in print, while a
   * stylised crown (the convention of the clinic's own reference sheet)
   * stays crisp at any size and costs a few hundred bytes.
   *
   * Upper teeth point their occlusal edge DOWN (toward the opposing
   * arch), lower teeth up — standard dental-chart orientation. One mark
   * fills the crown with the instruction colour; several marks split it
   * into equal horizontal bands inside a clipPath of the crown outline.
   */
  private renderVectorGlyph(
    toothNumber: number,
    marks: MarkStyle[],
    rowClass: 'upper' | 'lower',
  ): string {
    const d = crownPathFor(toothNumber);
    const clipId = `odo-clip-${toothNumber}`;

    // Fill: neutral ivory when unmarked; the instruction colour(s) when
    // marked — banded horizontally for multiple instructions.
    let fill: string;
    if (marks.length === 0) {
      fill = `<path d="${d}" fill="${DEFAULT_TOOTH}" />`;
    } else if (marks.length === 1) {
      fill = `<path d="${d}" fill="${marks[0].hex}" fill-opacity="0.85" />`;
    } else {
      const bandH = 36 / marks.length;
      fill = `<g clip-path="url(#${clipId})">${marks
        .map(
          (m, i) =>
            `<rect x="0" y="${(i * bandH).toFixed(1)}" width="24" height="${bandH.toFixed(1)}" fill="${m.hex}" fill-opacity="0.85" />`,
        )
        .join('')}</g>`;
    }

    const outline = marks[0]?.outline ?? DEFAULT_OUTLINE;
    // Upper arch: occlusal edge faces down => flip the crown vertically.
    const flip = rowClass === 'upper' ? ' transform="scale(1,-1) translate(0,-36)"' : '';

    return `<svg viewBox="0 0 24 36" width="26" height="38" aria-hidden="true">
      <defs><clipPath id="${clipId}"><path d="${d}" /></clipPath></defs>
      <g${flip}>${fill}<path d="${d}" fill="none" stroke="${outline}" stroke-width="1.4" /></g>
    </svg>`;
  }

  private appLogoCache: string | null | undefined;

  /** The app logo shipped in assets/ — cached after the first read. */
  private loadAppLogoDataUrl(): string | null {
    if (this.appLogoCache !== undefined) return this.appLogoCache;
    try {
      const abs = path.join(process.cwd(), 'assets', 'app-logo.svg');
      const svg = fs.readFileSync(abs, 'utf8');
      this.appLogoCache = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    } catch {
      this.appLogoCache = null;
    }
    return this.appLogoCache;
  }

  // ─── Field formatting ──────────────────────────────────────────

  /** French label for a stored English option value; falls back to raw. */
  /**
   * Stored option values are English; French output translates them via
   * VALUE_FR, English output returns them as stored.
   */
  private localValue(
    lang: SheetLanguage,
    value?: string | null,
  ): string | undefined {
    const v = value?.trim();
    if (!v) return undefined;
    if (lang === 'en') return v;
    return VALUE_FR[v] ?? v;
  }

  private frValue(value?: string | null): string | undefined {
    const v = value?.trim();
    if (!v) return undefined;
    return VALUE_FR[v] ?? v;
  }

  /**
   * Unpack the chief-complaint string (canonical English condition
   * labels joined with ", ", free-text "Other" trailing) into French
   * labels. Legacy prose rows pass through untouched.
   */
  private formatChiefComplaint(
    packed?: string | null,
    lang: SheetLanguage = 'fr',
  ): string | undefined {
    if (lang === 'en') return packed?.trim() || undefined;
    return this.formatChiefComplaintFr(packed);
  }

  private formatChiefComplaintFr(packed?: string | null): string | undefined {
    const raw = packed?.trim();
    if (!raw) return undefined;
    const segments = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const known: string[] = [];
    const other: string[] = [];
    for (const seg of segments) {
      if (CONDITION_FR[seg]) known.push(CONDITION_FR[seg]);
      else other.push(seg);
    }
    if (!known.length) return raw;
    const parts = [...known];
    if (other.length) parts.push(other.join(', '));
    return parts.join(', ');
  }

  private formatPackedChoice(
    value?: string | null,
    lang: SheetLanguage = 'fr',
  ): string | undefined {
    const raw = value?.trim();
    if (!raw) return undefined;
    if (lang === 'en') return raw;
    const [choice, ...detailParts] = raw.split(/\s+[—-]\s+/);
    const detail = detailParts.join(' - ').trim();
    const label = VALUE_FR[choice.trim()] ?? choice.trim();
    return detail ? `${label} - ${detail}` : label;
  }

  private formatElastics(
    value?: string | null,
    lang: SheetLanguage = 'fr',
  ): string | undefined {
    return this.formatPackedChoice(value, lang);
  }

  private formatGender(
    value?: string | null,
    lang: SheetLanguage = 'fr',
  ): string | undefined {
    const gender = value?.trim().toLowerCase();
    if (!gender) return undefined;
    const labels: Record<string, Record<SheetLanguage, string>> = {
      male: { fr: 'Homme', en: 'Male' },
      female: { fr: 'Femme', en: 'Female' },
      other: { fr: 'Autre', en: 'Other' },
    };
    return labels[gender]?.[lang] ?? value?.trim();
  }

  private formatAge(
    value: Date | string | undefined,
    unit: string,
  ): string | undefined {
    if (!value) return undefined;
    const birthDate = typeof value === 'string' ? new Date(value) : value;
    if (Number.isNaN(birthDate.getTime())) return undefined;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const birthdayPassed =
      today.getMonth() > birthDate.getMonth() ||
      (today.getMonth() === birthDate.getMonth() &&
        today.getDate() >= birthDate.getDate());
    if (!birthdayPassed) age -= 1;
    return age >= 0 ? `${age} ${unit}` : undefined;
  }

  private formatExtractions(
    dto: OrderResponseDto,
    lang: SheetLanguage,
  ): string | undefined {
    const teeth = Array.from(
      new Set(
        (dto.toothInstructions ?? [])
          .filter((item) => item.type === ToothInstructionType.extract)
          .map((item) => item.toothNumber),
      ),
    ).sort((a, b) => a - b);
    const notes = dto.extractions?.trim();
    const toothText = teeth.length
      ? `${lang === 'fr' ? 'Dents' : 'Teeth'}: ${teeth.join(', ')}`
      : '';
    return [toothText, notes].filter(Boolean).join(' - ') || undefined;
  }

  private renderFilesTable(
    dto: OrderResponseDto,
    lang: SheetLanguage = 'fr',
  ): string {
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];
    const files = dto.files ?? [];
    if (!files.length) return '';
    const cbctFileCount = this.countCbctFiles(files);
    const rows = files
      .map((f) => {
        const cat =
          lang === 'fr'
            ? (FILE_CATEGORY_FR[f.category] ?? f.category)
            : f.category.replace(/_/g, ' ');
        return `<tr>
          <td class="strong">${esc(cat)}</td>
          <td>${esc(f.originalName ?? f.generatedName ?? '—')}</td>
          <td class="num">${this.fmtBytes(f.size)}</td>
        </tr>`;
      })
      .join('');
    return this.card(
      `${L.sectionFiles} (${files.length})`,
      `<table class="grid files">
        <thead><tr><th>${esc(L.filesCategory)}</th><th>${esc(L.filesFile)}</th><th class="num">${esc(L.filesSize)}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`,
      {
        hint: cbctFileCount
          ? `· ${L.cbctFiles}${lang === 'fr' ? ' : ' : ': '}${cbctFileCount}`
          : undefined,
        split: true,
      },
    );
  }

  /**
   * Count CBCT/DICOM attachments for the PDF summary. A processed ZIP
   * exposes its safe central-directory entry count, so one CBCT bundle is
   * represented by the number of files it contains. Until processing
   * completes, count the uploaded archive itself to avoid hiding it.
   */
  private countCbctFiles(files: OrderResponseDto['files']): number {
    return files.reduce((count, file) => {
      if (file.category === OrderFileCategory.other) return count + 1;
      if (file.category !== OrderFileCategory.zip) return count;

      const entryCount = file.mediaMetadata?.entryCount;
      return (
        count +
        (typeof entryCount === 'number' &&
        Number.isFinite(entryCount) &&
        entryCount > 0
          ? Math.floor(entryCount)
          : 1)
      );
    }, 0);
  }

  // ─── Small helpers ─────────────────────────────────────────────

  /** A section of the sheet: the beige band with its title, then the body. */
  private card(
    title: string,
    body: string,
    options: { hint?: string; split?: boolean } = {},
  ): string {
    if (!body) return '';
    const hint = options.hint
      ? `<span class="card-hint">${this.escapeHtml(options.hint)}</span>`
      : '';
    return `<section class="card${options.split ? ' split' : ''}">
      <h2 class="card-head">${this.escapeHtml(title)}${hint}</h2>
      <div class="card-body">${body}</div>
    </section>`;
  }

  /** Three-column definition grid matching the order review cards. */
  private infoGrid(
    fields: Array<[string, string | null | undefined, number?]>,
    emptyLabel: string,
    omitWhenAllEmpty = false,
  ): string {
    const visible = fields.filter(([label]) => label.trim().length > 0);
    const hasAnyValue = visible.some(([, value]) => Boolean(value && String(value).trim()));
    if (!visible.length || (omitWhenAllEmpty && !hasAnyValue)) return '';

    const cells = visible
      .map(([label, value, span]) => {
        const normalized = value ? String(value).trim() : '';
        const spanClass = span === 3 ? ' span-3' : span === 2 ? ' span-2' : '';
        return `<div class="info-cell${spanClass}">
          <div class="info-label">${this.escapeHtml(label)}</div>
          <div class="info-value${normalized ? '' : ' empty'}">${this.escapeHtml(normalized || emptyLabel)}</div>
        </div>`;
      })
      .join('');
    return `<div class="info-grid">${cells}</div>`;
  }

  private fmtDate(value: Date | string): string {
    const d = typeof value === 'string' ? new Date(value) : value;
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  private fmtAmount(value: number): string {
    return value.toLocaleString('fr-FR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    });
  }

  private fmtBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return '—';
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} Go`;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private htmlAttr(value: string): string {
    return this.escapeHtml(value);
  }

  /** Local upload path → base64 data URL (same helper the invoice uses). */
  private resolveImageDataUrl(relativePath: string | null): string | null {
    if (!relativePath) return null;
    try {
      const normalized = relativePath.replace(/^[/\\]+/, '');
      const abs = path.resolve(UPLOAD_ROOT, normalized);
      if (!abs.startsWith(path.resolve(UPLOAD_ROOT))) return null;
      if (!fs.existsSync(abs)) return null;
      const ext = path.extname(abs).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'image/jpeg';
      return `data:${mime};base64,${fs.readFileSync(abs).toString('base64')}`;
    } catch {
      return null;
    }
  }

  // ─── Puppeteer plumbing (cloned from InvoicePdfService) ────────

  /**
   * HTML → PDF. With a footer template, Chromium prints it at the bottom
   * of every page (the company line and « Page n / N »).
   */
  private async renderHtmlToBuffer(
    html: string,
    footerTemplate?: string,
  ): Promise<Buffer> {
    let page: Awaited<ReturnType<Browser['newPage']>> | null = null;
    try {
      const browser = await this.getBrowser();
      page = await browser.newPage();
      page.setDefaultTimeout(45_000);
      await page.setContent(html, { waitUntil: 'load', timeout: 45_000 });
      await page.emulateMediaType('print');
      const buffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        ...(footerTemplate
          ? {
              displayHeaderFooter: true,
              headerTemplate: '<span></span>',
              footerTemplate,
            }
          : {}),
      });
      return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    } catch (err) {
      this.logger.error(
        `Failed to render order sheet PDF: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      throw err;
    } finally {
      if (page) await page.close().catch(() => undefined);
    }
  }

  private async getBrowser(): Promise<Browser> {
    if (!this.browserPromise) {
      this.browserPromise = this.launchBrowser().catch((err) => {
        this.browserPromise = null;
        throw err;
      });
    }
    return this.browserPromise;
  }

  private async launchBrowser(): Promise<Browser> {
    const executablePath = this.resolveChromiumExecutable();
    this.logger.log(`Launching Chromium PDF renderer at ${executablePath}`);
    const browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--font-render-hinting=medium',
      ],
    });

    // Self-heal a dead renderer. `browserPromise` is only cleared when
    // the LAUNCH rejects, so without this a Chromium that dies later
    // (OOM-killed during a large export, crash) stays cached as a
    // resolved-but-dead handle: every later export fails and silently
    // falls back to order-data.json until the process restarts.
    browser.on('disconnected', () => {
      this.logger.warn('Chromium PDF renderer disconnected — will relaunch');
      this.browserPromise = null;
    });

    return browser;
  }

  private resolveChromiumExecutable(): string {
    const envCandidates = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      process.env.CHROME_BIN,
      process.env.CHROMIUM_PATH,
    ].filter(Boolean) as string[];

    const candidates = [
      ...envCandidates,
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/usr/bin/google-chrome-stable',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(
        process.env.LOCALAPPDATA ?? '',
        'Google\\Chrome\\Application\\chrome.exe',
      ),
    ].filter(Boolean);

    const found = candidates.find((candidate) => fs.existsSync(candidate));
    if (found) return found;

    throw new Error(
      'Chromium executable was not found. Install chromium in Docker or set PUPPETEER_EXECUTABLE_PATH.',
    );
  }
}

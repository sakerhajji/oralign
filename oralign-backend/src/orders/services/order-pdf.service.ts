/* eslint-disable prettier/prettier -- the committed file mixes CRLF and LF
   line endings (HEAD bcf4907: 1272 CRLF / 500 LF), which prettier reports on
   every line. Lift this once an EOL-only commit normalizes the file. */
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { OrderFileCategory, ToothInstructionType, TreatmentPlanStatus, type TreatmentPlan, type TreatmentPlanIpr } from '@prisma/client';
import {
  displayIprValue,
  formatIprMm,
  groupIprByStep,
  iprArchTotals,
  iprHundredths,
  summarizeIprContacts,
  type IprContactSummary,
} from '../../treatment-plans/ipr/ipr-steps.summary';
import { IPR_ROW_ORDER } from '../../treatment-plans/ipr/ipr-steps.rules';
import { renderStlPreviewPng } from './stl-preview';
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
    sectionPhotos: 'Photos du patient',
    sectionRadiography: 'Radiographies',
    sectionScans: 'Scans 3D',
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
    scan3d: 'Scan 3D',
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
    iprStep: 'Étape (aligneur n°)',
    iprByStep: 'IPR par étape',
    iprStepCol: 'Étape',
    iprUpperCol: 'Maxillaire',
    iprLowerCol: 'Mandibule',
    iprNoStep: 'Étape non précisée',
    iprTotalRow: 'Total',
    photoIntraoral: 'Intra-orale',
    photoExtraoral: 'Extra-orale',
    footerGenerated: 'fiche générée le',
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
    sectionPhotos: 'Patient images',
    sectionRadiography: 'Radiography',
    sectionScans: '3D scans',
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
    scan3d: '3D scan',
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
    iprStep: 'Step (aligner #)',
    iprByStep: 'IPR by step',
    iprStepCol: 'Step',
    iprUpperCol: 'Upper',
    iprLowerCol: 'Lower',
    iprNoStep: 'Step not specified',
    iprTotalRow: 'Total',
    photoIntraoral: 'Intraoral',
    photoExtraoral: 'Extraoral',
    footerGenerated: 'sheet generated on',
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

// Photo categories embedded as IMAGES in the sheet (everything else —
// STL/PLY/OBJ scans, CBCT bundles, PDFs — stays in the files table: a
// mesh has no meaningful thumbnail). The intraoral capture protocol is
// mirrored, so the human-facing captions match the swapped order/ZIP labels.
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

/**
 * Kind of a patient photo, printed under it with its date. The file
 * name (« WhatsApp Image 2026-12-03 at 12.36.45.jpeg ») is never shown:
 * it says nothing to the lab and looks careless on a clinical document.
 */
const EXTRAORAL_SLOTS = new Set(['profile', 'face-rest', 'smile']);
const INTRAORAL_SLOTS = new Set([
  'left-lateral',
  'frontal-occlusion',
  'right-lateral',
  'upper-occlusal',
  'lower-occlusal',
]);
const INTRAORAL_CATEGORIES = new Set<string>([
  OrderFileCategory.left_photo,
  OrderFileCategory.right_photo,
  OrderFileCategory.front_photo,
  OrderFileCategory.upper_photo,
  OrderFileCategory.lower_photo,
]);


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
    // 3D scans get a server-rendered preview so the sheet SHOWS the case
    // geometry instead of naming an .stl file. Capped at 4 — a sheet is a
    // summary, and each preview is a full mesh rasterisation.
    const stlFiles = await this.prisma.orderFile.findMany({
      where: {
        orderId: dto.id,
        deletedAt: null,
        category: OrderFileCategory.stl,
      },
      orderBy: { orderIndex: 'asc' },
      take: 4,
      select: { relativePath: true, originalName: true },
    });
    const scanPreviews: { label: string; dataUrl: string }[] = [];
    for (const scan of stlFiles) {
      try {
        const abs = path.resolve(
          UPLOAD_ROOT,
          scan.relativePath.replace(/^[/\\]+/, ''),
        );
        if (!abs.startsWith(path.resolve(UPLOAD_ROOT))) continue;
        const png = await renderStlPreviewPng(abs);
        if (png) {
          scanPreviews.push({
            label: scan.originalName ?? 'Scan 3D',
            dataUrl: `data:image/png;base64,${png.toString('base64')}`,
          });
        }
      } catch {
        // Preview is garnish — the scan stays listed in the files table.
      }
    }
    // The sheet wears the APP's own logo (shipped in assets/, present on
    // every install) rather than the billing-settings upload: the fiche
    // is a product document, and the header must not depend on whether
    // an admin remembered to upload a logo. Billing settings still brand
    // the invoices, where the company identity is the point.
    const logo = this.loadAppLogoDataUrl();
    const brandName = (settings?.companyName ?? 'ORALIGN').trim() || 'ORALIGN';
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
      { logo, brandName },
      approvedPlan,
      photoFiles,
      scanPreviews,
      language,
      teeth,
    );
    return this.renderHtmlToBuffer(html);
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
    branding: { logo: string | null; brandName: string },
    approvedPlan:
      | (TreatmentPlan & { iprEntries: TreatmentPlanIpr[] })
      | null = null,
    photoFiles: SheetPhotoFile[] = [],
    scanPreviews: { label: string; dataUrl: string }[] = [],
    lang: SheetLanguage = 'fr',
    teeth: ToothPictures | null = null,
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

    return `<!doctype html>
<html lang="${lang}" dir="ltr">
  <head>
    <meta charset="utf-8" />
    <style>
      @page { size: A4; margin: 11mm; }
      * { box-sizing: border-box; }
      html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body {
        margin: 0;
        color: #111111;
        background: #ffffff;
        font-family: Inter, Roboto, Arial, "DejaVu Sans", sans-serif;
        font-size: 10.5px;
        line-height: 1.42;
      }
      .masthead {
        display: flex; align-items: center;
        padding-bottom: 8px; margin-bottom: 8px;
        border-bottom: 1px solid #dfe1e5; break-inside: avoid;
      }
      .logo-img { max-width: 118px; max-height: 44px; object-fit: contain; }
      .masthead-name {
        font-size: 22px; font-weight: 800; letter-spacing: .16em;
        text-transform: uppercase; text-align: center;
      }
      .docrow {
        display: grid; grid-template-columns: 1fr auto; gap: 16px;
        align-items: center; break-inside: avoid;
        border: 1px solid #dfe1e5; border-radius: 10px; padding: 11px 13px;
      }
      .title {
        margin: 0; font-size: 20px; line-height: 1.1; letter-spacing: .12em;
        font-weight: 800; text-transform: uppercase;
      }
      .subtitle { margin-top: 2px; color: #777777; font-size: 9px; letter-spacing: .08em; text-transform: uppercase; }
      .doc-meta { min-width: 188px; text-align: right; }
      .meta-line { margin-top: 3px; color: #555555; font-size: 9.5px; }
      .meta-line b { color: #111111; }
      .status {
        display: inline-flex; margin-top: 7px; align-items: center;
        border: 1px solid #111111; border-radius: 999px; padding: 2px 10px;
        font-size: 9px; font-weight: 700;
      }
      .section {
        margin-top: 10px; border: 1px solid #dfe1e5; border-radius: 10px;
        overflow: hidden; background: #ffffff;
      }
      .section-body { padding: 10px 11px; }
      /* A short last row (two occlusal views) sits in the middle. */
      .photo-grid { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
      .photo-cell {
        break-inside: avoid; page-break-inside: avoid; margin: 0;
        width: calc((100% - 16px) / 3); border: 1px solid #e2e4e8;
        border-radius: 8px; padding: 7px; background: #ffffff;
      }
      .photo-cell.wide { width: calc((100% - 8px) / 2); }
      .photo-label { text-align: center; min-height: 18px; font-size: 8px; font-weight: 700; color: #111; margin-bottom: 5px; }
      .photo-cell img {
        width: 100%; height: 116px; object-fit: contain;
        border: 1px solid #e7e8eb; border-radius: 6px; display: block;
        background: #f7f7f7;
      }
      .photo-cell.wide img { height: 148px; }
      .photo-cell.scan img { height: 164px; background: #eef1f5; border-color: #d9dde3; }
      .photo-cell figcaption { text-align: center; font-size: 7.5px; color: #8a8a8a; margin-top: 4px; letter-spacing: .02em; }
      .photo-skipped { font-size: 8px; color: #777; margin-top: 7px; }
      .plan-odo { border: 1px solid #e2e4e8; border-radius: 10px; padding: 8px 10px 6px; margin-top: 8px; break-inside: avoid; page-break-inside: avoid; }
      .plan-odo-title { font-weight: 700; font-size: 9.5px; margin-bottom: 2px; }
      .plan-odo-hint { font-weight: 400; color: #888; font-size: 8px; margin-left: 6px; }
      .plan-odo-svg { width: 100%; height: auto; display: block; }
      /* IPR figure: the app's chart colours — violet contact bar, amber
         total pill, violet step badges (dashed: a step-less legacy row). */
      .plan-odo-svg .odo-num { font-size: 8px; fill: #555; text-anchor: middle; font-family: inherit; }
      .plan-odo-svg .odo-mid { stroke: #d4d7dd; stroke-width: 1; stroke-dasharray: 5 4; }
      .plan-odo-svg .odo-mid-v { stroke: #e4e6ea; stroke-width: 1; }
      .ipr-bar { fill: #a855f7; stroke: #7c3aed; stroke-width: 0.6; }
      .ipr-pill { fill: #feca16; }
      .ipr-total { font-size: 8px; font-weight: 800; fill: #191919; text-anchor: middle; }
      .ipr-badge-bg { fill: #7c3aed; }
      .ipr-badge-bg.legacy { fill: #ffffff; stroke: #7c3aed; stroke-width: 0.7; stroke-dasharray: 1.6 1.2; }
      .ipr-badge { font-size: 6.6px; font-weight: 800; fill: #ffffff; text-anchor: middle; }
      .ipr-badge.legacy { fill: #7c3aed; }
      .ipr-mm { font-size: 7.6px; font-weight: 600; fill: #2a2a2a; }
      .ipr-more { font-size: 7px; font-weight: 700; fill: #7c3aed; text-anchor: middle; }
      .plan-odo-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; justify-content: center; margin-top: 6px; padding-top: 5px; border-top: 1px dashed #e2e4e8; }
      .plan-odo-key { display: inline-flex; align-items: center; gap: 5px; font-size: 8px; color: #444; }
      .plan-odo-key svg { overflow: visible; }
      .plan-ipr { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9.5px; }
      .plan-ipr th { background: #fafafa; color: #666; padding: 5px 8px; text-align: left; font-size: 7.6px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; border-bottom: 1px solid #e2e4e8; }
      .plan-ipr td { border-bottom: 1px solid #eceef1; padding: 5px 8px; }
      .plan-ipr-steps { margin-top: 8px; }
      .plan-ipr-steps .plan-odo-title { margin-bottom: 0; }
      .plan-ipr-steps .plan-ipr { margin-top: 4px; font-size: 8.5px; }
      .plan-ipr-steps .plan-ipr td { vertical-align: top; }
      .plan-ipr-step { white-space: nowrap; width: 18%; }
      .plan-ipr-badge { display: inline-block; background: #7c3aed; color: #fff; border-radius: 4px; padding: 1px 6px; font-weight: 700; font-size: 8px; }
      .plan-ipr-badge.legacy { background: #fff; color: #7c3aed; border: 1px dashed #7c3aed; }
      .plan-ipr-item { display: inline-block; margin: 0 4px 3px 0; padding: 1px 6px; border: 1px solid #e5e7eb; border-radius: 5px; white-space: nowrap; }
      .plan-ipr-note { color: #777; }
      .plan-ipr-none { color: #aaa; }
      .plan-ipr tfoot td { font-weight: 700; border-top: 1px solid #111; border-bottom: 0; }
      .plan-table-block { break-inside: avoid; page-break-inside: avoid; margin-top: 10px; }
      .plan-table-title { font-weight: 700; font-size: 10px; margin-bottom: 4px; }
      /* Full width, natural height: these are wide spreadsheet captures. */
      .plan-table-img { width: 100%; height: auto; border: 1px solid #ddd; border-radius: 6px; }
      .section.keep { break-inside: avoid; page-break-inside: avoid; }
      .section-title {
        margin: 0; min-height: 36px; padding: 8px 11px;
        display: flex; align-items: center; gap: 8px;
        color: #111111; background: #fafafa; border-bottom: 1px solid #e2e4e8;
        font-size: 9.5px; font-weight: 800; letter-spacing: .04em;
        text-transform: uppercase;
      }
      .section-title::before {
        content: ''; width: 7px; height: 7px; flex: 0 0 auto;
        border-radius: 999px; background: #111111;
      }
      .info-grid {
        display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
        border: 1px solid #e2e4e8; border-radius: 8px; overflow: hidden;
      }
      .info-cell {
        min-width: 0; min-height: 49px; padding: 7px 9px;
        border-right: 1px solid #e7e8eb; border-bottom: 1px solid #e7e8eb;
      }
      .info-cell:nth-child(3n) { border-right: 0; }
      .info-cell.span-2 { grid-column: span 2; }
      .info-cell.span-3 { grid-column: 1 / -1; border-right: 0; }
      .info-label {
        color: #717171; font-size: 7.4px; font-weight: 700;
        letter-spacing: .06em; text-transform: uppercase;
      }
      .info-value {
        margin-top: 3px; color: #111111; font-size: 9.5px; font-weight: 600;
        line-height: 1.35; overflow-wrap: anywhere; white-space: pre-wrap;
      }
      .info-value.empty { color: #9a9a9a; font-weight: 500; font-style: italic; }
      .box {
        min-width: 0; border: 1px solid #e2e4e8; border-radius: 10px;
        padding: 10px 11px; break-inside: avoid; page-break-inside: avoid;
      }
      .box-title {
        margin: 0 0 6px; font-size: 8.5px; font-weight: 800; color: #666666;
        letter-spacing: .12em; text-transform: uppercase;
      }
      .kv { display: grid; grid-template-columns: 148px 1fr; gap: 3px 12px; }
      .kv .k { color: #666666; }
      .kv .v { color: #111111; overflow-wrap: anywhere; white-space: pre-wrap; }
      .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: start; }

      /* ── Odontogram ── */
      .odo-wrap { padding: 7px 4px 3px; }
      .odo-row { display: flex; justify-content: center; align-items: flex-end; gap: 2px; }
      .odo-row.upper { align-items: flex-end; margin-bottom: 3px; }
      .odo-row.lower { align-items: flex-start; padding-top: 3px; border-top: 1px dashed #d4d7dd; }
      .odo-cell { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 42px; }
      .odo-glyph { position: relative; height: 40px; display: flex; align-items: flex-end; justify-content: center; }
      .odo-row.lower .odo-glyph { align-items: flex-start; }
      .odo-glyph svg { display: block; }
      .odo-glyph.pic { height: auto; }
      .odo-pic { position: relative; display: block; }
      .odo-pic img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
      .odo-pic.mirrored { transform: scaleX(-1); }
      .odo-band { position: absolute; inset: 0; display: flex; align-items: inherit; justify-content: center; }
      .odo-chip {
        display: inline-flex; align-items: center; gap: 2px;
        border-radius: 999px; padding: 0 4px; font-size: 6.8px; font-weight: 700;
        background: #f1f2f5; color: #333333; line-height: 1.6;
      }
      .odo-chip.on { color: #ffffff; }
      .odo-legend { display: flex; flex-wrap: wrap; gap: 5px 14px; justify-content: center; margin-top: 9px; }
      .odo-legend-item { display: inline-flex; align-items: center; gap: 5px; font-size: 8.5px; color: #333333; }
      .odo-swatch { width: 9px; height: 9px; border-radius: 3px; display: inline-block; }
      .odo-side-label { text-align: center; color: #999999; font-size: 7.5px; letter-spacing: .1em; text-transform: uppercase; margin: 2px 0; }

      table.files { width: 100%; border-collapse: collapse; }
      table.files th {
        text-align: left; font-size: 8px; letter-spacing: .1em; color: #666666;
        text-transform: uppercase; border-bottom: 1px solid #d4d7dd; padding: 3px 6px;
      }
      table.files td { padding: 3px 6px; border-bottom: 1px solid #eef0f3; font-size: 9.5px; overflow-wrap: anywhere; }
      table.files td.num { text-align: right; white-space: nowrap; }

      table.notes { width: 100%; border-collapse: collapse; margin-top: 8px; }
      table.notes th {
        text-align: left; font-size: 8px; letter-spacing: .1em; color: #666666;
        text-transform: uppercase; border-bottom: 1px solid #d4d7dd; padding: 3px 6px;
      }
      table.notes td { padding: 3px 6px; border-bottom: 1px solid #eef0f3; font-size: 9.5px; }

      .footer {
        margin-top: 16px; padding-top: 8px; border-top: 1px solid #e2e4e8;
        color: #999999; font-size: 8.5px; display: flex; justify-content: space-between;
      }
    </style>
  </head>
  <body>

    <div class="masthead">
      ${
        branding.logo
          ? `<img class="logo-img" src="${branding.logo}" alt="${this.htmlAttr(branding.brandName)}" />`
          : `<div class="masthead-name">${esc(branding.brandName)}</div>`
      }
    </div>
    <div class="docrow">
      <div>
        <h1 class="title">${esc(L.title)}</h1>
        <span class="status">${esc(statusLabel)}</span>
      </div>
      <div class="doc-meta">
        ${metaRows
          .map(([k, v]) => `<div class="meta-line">${esc(k)} : <b>${esc(v)}</b></div>`)
          .join('')}
      </div>
    </div>

    <div class="section keep">
      <h2 class="section-title">${esc(L.sectionPatientInfo)}</h2>
      <div class="section-body">${patientInfo}</div>
    </div>

    <div class="section keep">
      <h2 class="section-title">${esc(L.sectionOdontogram)}</h2>
      <div class="section-body">${odontogram}</div>
    </div>

    <div class="section keep">
      <h2 class="section-title">${esc(L.sectionPrescription)}</h2>
      <div class="section-body">${clinicalRows}</div>
    </div>

    <div class="section keep">
      <h2 class="section-title">${esc(L.sectionMovement)}</h2>
      <div class="section-body">${advancedRows}</div>
    </div>

    ${
      instructionRows
        ? `<div class="section keep">
      <h2 class="section-title">${esc(L.sectionInstructions)}</h2>
      <div class="section-body">${instructionRows}</div>
    </div>`
        : ''
    }

    <div class="section keep">
      <h2 class="section-title">${esc(L.sectionImaging)}</h2>
      <div class="section-body">${manufacturingRows}</div>
    </div>

    ${this.renderClinicalPhotosSection(photoFiles, scanPreviews, lang)}

    ${this.renderApprovedPlanSection(approvedPlan, lang, teeth)}

    ${filesTable}

    <div class="footer">
      <span>${esc(branding.brandName)} — ${esc(L.footerGenerated)} ${this.fmtDate(new Date())}</span>
      <span>${esc(dto.orderCode)}</span>
    </div>
  </body>
</html>`;
  }

  // ─── Clinical photos ───────────────────────────────────────────

  /** Patient photos, radiography and rendered meshes as separate sections. */
  private renderClinicalPhotosSection(
    files: SheetPhotoFile[],
    scanPreviews: { label: string; dataUrl: string }[] = [],
    lang: SheetLanguage = 'fr',
  ): string {
    if (!files.length && !scanPreviews.length) return '';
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
    const patientCells: string[] = [];
    const radiographyCells: string[] = [];
    const patientSkipped: string[] = [];
    const radiographySkipped: string[] = [];

    for (const f of files) {
      const src = this.resolveImageDataUrl(pickPath(f));
      const slot = sheetMediaSlot(f.originalName);
      const group: SheetMediaGroup =
        slot?.group ??
        (f.category === OrderFileCategory.orthopantomography
          ? 'radiography'
          : 'patient');
      const countKey = slot?.key ?? f.category;
      const n = (counts.get(countKey) ?? 0) + 1;
      counts.set(countKey, n);
      const base = slot?.label[lang] ?? PHOTO_LABELS[lang][f.category] ?? f.category;
      const label = n > 1 ? `${base} (${n})` : base;
      if (!src) {
        (group === 'radiography' ? radiographySkipped : patientSkipped).push(
          label,
        );
        continue;
      }
      // Under the photo: its kind and the day it was added — never the
      // file name (« WhatsApp Image 2026-12-03 at 12.36.45.jpeg »).
      const kind = slot
        ? EXTRAORAL_SLOTS.has(slot.key)
          ? L.photoExtraoral
          : INTRAORAL_SLOTS.has(slot.key)
            ? L.photoIntraoral
            : null
        : INTRAORAL_CATEGORIES.has(f.category)
          ? L.photoIntraoral
          : null;
      const caption = [kind, f.createdAt ? this.fmtDate(f.createdAt) : null]
        .filter(Boolean)
        .join(' · ');
      const cell = `<figure class="photo-cell${group === 'radiography' ? ' wide' : ''}">
        <div class="photo-label">${esc(label)}</div>
        <img src="${src}" alt="${this.htmlAttr(label)}" />
        ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
      </figure>`;
      (group === 'radiography' ? radiographyCells : patientCells).push(cell);
    }

    const renderSection = (title: string, cells: string[], skipped: string[]) => {
      if (!cells.length && !skipped.length) return '';
      const skippedNote = skipped.length
        ? `<div class="photo-skipped">${esc(L.notEmbedded)}: ${esc(skipped.join(' ; '))}</div>`
        : '';
      return `<div class="section">
        <h2 class="section-title">${esc(title)}</h2>
        <div class="section-body">
          <div class="photo-grid">${cells.join('')}</div>
          ${skippedNote}
        </div>
      </div>`;
    };

    const scanCells = scanPreviews.map(
      (scan) => `<figure class="photo-cell wide scan">
        <div class="photo-label">${esc(L.scan3d)}</div>
        <img src="${scan.dataUrl}" alt="" />
        <figcaption>${esc(scan.label)}</figcaption>
      </figure>`,
    );

    return [
      renderSection(L.sectionPhotos, patientCells, patientSkipped),
      renderSection(L.sectionRadiography, radiographyCells, radiographySkipped),
      renderSection(L.sectionScans, scanCells, []),
    ].join('');
  }

  // ─── Approved treatment plan ───────────────────────────────────

  /**
   * The treatment plan the DOCTOR APPROVED, rendered into the order
   * sheet so the lab works from one reference document: aligner counts,
   * the per-contact IPR table, and the planner's movement/treatment
   * table images embedded full-width (the same tables the doctor saw
   * when approving). Absent plan => absent section — a draft must never
   * masquerade as an approval.
   */
  private renderApprovedPlanSection(
    plan: (TreatmentPlan & { iprEntries: TreatmentPlanIpr[] }) | null,
    lang: SheetLanguage = 'fr',
    teeth: ToothPictures | null = null,
  ): string {
    if (!plan) return '';
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];

    const metaRows: [string, string][] = [
      [L.planPlan, `${plan.name} (v${plan.version})`],
      [L.planApprovedOn, plan.approvedAt ? this.fmtDate(plan.approvedAt) : '—'],
      [
        L.planUpper,
        plan.totalUpperAligners != null ? String(plan.totalUpperAligners) : '—',
      ],
      [
        L.planLower,
        plan.totalLowerAligners != null ? String(plan.totalLowerAligners) : '—',
      ],
    ];
    if (plan.createdByName) {
      metaRows.push([L.planBy, plan.createdByName]);
    }

    const meta = metaRows
      .map(
        ([k, v]) =>
          `<div class="meta-line">${esc(k)} : <b>${esc(v)}</b></div>`,
      )
      .join('');

    // IPR + STEP drawn ON the odontogram — one figure instead of a
    // table, matching how the planner records contacts in the app and
    // how the clinic's reference sheet presents them (X.X mm between
    // the crowns, stage pill underneath).
    const ipr = this.renderPlanIprOdontogram(plan.iprEntries, lang, teeth);

    // The planner's own tables, embedded as full-width images — this is
    // what the reference document the clinic supplied shows on its last
    // page. Missing file on disk => the block is simply skipped.
    const tables = [
      [L.planMovement, plan.movementTableImagePath],
      [L.planDental, plan.dentalTreatmentTableImagePath],
    ]
      .map(([title, rel]) => {
        const src = this.resolveImageDataUrl(rel ?? null);
        if (!src) return '';
        return `<div class="plan-table-block">
          <div class="plan-table-title">${esc(title ?? '')}</div>
          <img class="plan-table-img" src="${src}" alt="" />
        </div>`;
      })
      .join('');

    return `<div class="section keep">
      <h2 class="section-title">${esc(L.sectionPlan)}</h2>
      <div class="section-body">
        <div class="box">${meta}</div>
        ${ipr}
      </div>
    </div>
    ${tables ? `<div class="section"><div class="section-body">${tables}</div></div>` : ''}`;
  }

  // ─── Treatment-plan IPR odontogram ─────────────────────────────

  /**
   * Both arches as one SVG, drawn like the app's IPR chart: the app's
   * teeth (images), a violet bar at each contact with IPR, its total in
   * an amber pill, and above it (below, on the lower arch) one line per
   * aligner step: a violet badge with the step and the amount. A legacy
   * row without a step shows its note in a dashed badge. Past four lines
   * a contact shows three and « +n »; the « IPR by step » table under the
   * figure lists everything, with the arch totals.
   *
   * One SVG rather than flex cells: the contacts sit exactly between the
   * teeth, print-stable, and every number stays real text.
   */
  private renderPlanIprOdontogram(
    entries: TreatmentPlanIpr[],
    lang: SheetLanguage = 'fr',
    teeth: ToothPictures | null = null,
  ): string {
    if (!entries.length) return '';
    const esc = this.escapeHtml.bind(this);
    const L = SHEET_L10N[lang];

    const CELL = 42;
    const PAD_X = 12;
    const TOOTH_H = 66;
    const LINE_H = 11;
    const PILL_H = 13;
    const MAX_LINES = 4;
    const width = PAD_X * 2 + UPPER_ROW.length * CELL;

    // One summary per contact (entries by step, total), keyed by its
    // teeth in chart order — whichever way round they were stored.
    const byPair = new Map<string, IprContactSummary>();
    for (const contact of summarizeIprContacts(entries)) {
      byPair.set(`${contact.left}|${contact.right}`, contact);
    }
    const contactsOf = (row: number[]) =>
      row
        .slice(0, -1)
        .map((tooth, i) => ({ i, contact: byPair.get(`${tooth}|${row[i + 1]}`) }))
        .filter(
          (item): item is { i: number; contact: IprContactSummary } =>
            item.contact !== undefined,
        );
    // The total when every amount is a number; a legacy row holding text
    // is printed as typed.
    const contactValue = (contact: IprContactSummary): string =>
      contact.entries.every((e) => iprHundredths(e.value) !== null)
        ? formatIprMm(contact.totalHundredths, lang)
        : contact.entries.map((e) => e.value.trim()).join(' + ');
    type StepLine = { badge: string | null; legacy: boolean; text: string };
    const linesOf = (contact: IprContactSummary): StepLine[] => {
      const lines = contact.entries.map((e) => ({
        badge:
          e.step !== null
            ? String(e.step)
            : (e.note?.trim().slice(0, 4) ?? '') || '?',
        legacy: e.step === null,
        text: displayIprValue(e.value, lang),
      }));
      if (lines.length <= MAX_LINES) return lines;
      return [
        ...lines.slice(0, MAX_LINES - 1),
        {
          badge: null,
          legacy: false,
          text: `+${lines.length - (MAX_LINES - 1)}`,
        },
      ];
    };

    const upperContacts = contactsOf(UPPER_ROW);
    const lowerContacts = contactsOf(LOWER_ROW);
    const zoneHeight = (list: { contact: IprContactSummary }[]) =>
      list.length === 0
        ? 4
        : Math.max(...list.map((item) => linesOf(item.contact).length)) *
            LINE_H +
          PILL_H +
          8;

    // Vertical layout, top to bottom: upper step lines + pills, FDI
    // numbers, upper teeth, midline, lower teeth, numbers, lower pills +
    // step lines.
    const topZone = zoneHeight(upperContacts);
    const pillUpperY = 4 + topZone - PILL_H - 2;
    const numUpperY = 4 + topZone + 8;
    const upperTop = numUpperY + 4;
    const midY = upperTop + TOOTH_H + 6;
    const lowerTop = midY + 6;
    const numLowerY = lowerTop + TOOTH_H + 11;
    const pillLowerY = numLowerY + 5;
    const height = numLowerY + zoneHeight(lowerContacts) + 4;

    const parts: string[] = [];
    const drawTooth = (tooth: number, cellX: number, top: number, upper: boolean) => {
      const picture = teeth?.(tooth, TOOTH_BASE_COLOR, TOOTH_BASE_OUTLINE);
      if (picture) {
        const w = Math.min(CELL - 4, TOOTH_H * picture.aspect);
        const x = cellX + (CELL - w) / 2;
        const mirror = picture.mirrored
          ? ` transform="matrix(-1 0 0 1 ${(2 * x + w).toFixed(2)} 0)"`
          : '';
        parts.push(
          `<image href="${picture.src}" x="${x.toFixed(2)}" y="${top}" width="${w.toFixed(2)}" height="${TOOTH_H}" preserveAspectRatio="none"${mirror} />`,
        );
        return;
      }
      // No artwork: the stylised crown, occlusal edge toward the other arch.
      const scale = 1.2;
      const x = cellX + (CELL - 24 * scale) / 2;
      const y = upper ? top + TOOTH_H - 36 * scale : top;
      const flip = upper ? ' translate(0,36) scale(1,-1)' : '';
      parts.push(
        `<g transform="translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${scale})${flip}"><path d="${crownPathFor(tooth)}" fill="${DEFAULT_TOOTH}" stroke="#d8cfbd" stroke-width="1" /></g>`,
      );
    };
    const drawLine = (line: StepLine, xMid: number, cy: number) => {
      if (line.badge === null) {
        parts.push(
          `<text x="${xMid}" y="${(cy + 2.5).toFixed(1)}" class="ipr-more">${esc(line.text)}</text>`,
        );
        return;
      }
      // Widths estimated from the font sizes (digits ≈ 0.55 em).
      const badgeW = 5 + 3.7 * line.badge.length;
      const textW = 4.2 * line.text.length;
      const left = xMid - (badgeW + 2.5 + textW) / 2;
      const legacy = line.legacy ? ' legacy' : '';
      parts.push(
        `<rect x="${left.toFixed(1)}" y="${(cy - 4.5).toFixed(1)}" width="${badgeW.toFixed(1)}" height="9" rx="2.2" class="ipr-badge-bg${legacy}" />`,
        `<text x="${(left + badgeW / 2).toFixed(1)}" y="${(cy + 2.3).toFixed(1)}" class="ipr-badge${legacy}">${esc(line.badge)}</text>`,
        `<text x="${(left + badgeW + 2.5).toFixed(1)}" y="${(cy + 2.7).toFixed(1)}" class="ipr-mm">${esc(line.text)}</text>`,
      );
    };
    const drawContact = (
      contact: IprContactSummary,
      i: number,
      upper: boolean,
    ) => {
      const xMid = PAD_X + (i + 1) * CELL;
      // Bar over the crowns: the bottom of an upper tooth, the top of a
      // lower one (the artwork draws roots away from the occlusal plane).
      const barTop = upper ? upperTop + TOOTH_H * 0.44 : lowerTop + TOOTH_H * 0.06;
      parts.push(
        `<rect x="${xMid - 2}" y="${barTop.toFixed(1)}" width="4" height="${(TOOTH_H * 0.5).toFixed(1)}" rx="2" class="ipr-bar" />`,
      );
      const total = contactValue(contact);
      const pillW = 9 + 4.6 * total.length;
      const pillY = upper ? pillUpperY : pillLowerY;
      parts.push(
        `<rect x="${(xMid - pillW / 2).toFixed(1)}" y="${pillY}" width="${pillW.toFixed(1)}" height="${PILL_H}" rx="${PILL_H / 2}" class="ipr-pill" />`,
        `<text x="${xMid}" y="${pillY + 9.2}" class="ipr-total">${esc(total)}</text>`,
      );
      const lines = linesOf(contact);
      lines.forEach((line, k) => {
        const cy = upper
          ? pillUpperY - 2 - LINE_H / 2 - (lines.length - 1 - k) * LINE_H
          : pillLowerY + PILL_H + 2 + LINE_H / 2 + k * LINE_H;
        drawLine(line, xMid, cy);
      });
    };

    UPPER_ROW.forEach((tooth, i) => {
      const cellX = PAD_X + i * CELL;
      drawTooth(tooth, cellX, upperTop, true);
      parts.push(
        `<text x="${cellX + CELL / 2}" y="${numUpperY}" class="odo-num">${tooth}</text>`,
      );
    });
    LOWER_ROW.forEach((tooth, i) => {
      const cellX = PAD_X + i * CELL;
      drawTooth(tooth, cellX, lowerTop, false);
      parts.push(
        `<text x="${cellX + CELL / 2}" y="${numLowerY}" class="odo-num">${tooth}</text>`,
      );
    });
    // Midlines, as on every dental chart.
    const xCenter = PAD_X + 8 * CELL;
    parts.push(
      `<line x1="${PAD_X}" y1="${midY}" x2="${width - PAD_X}" y2="${midY}" class="odo-mid" />`,
      `<line x1="${xCenter}" y1="${upperTop}" x2="${xCenter}" y2="${lowerTop + TOOTH_H}" class="odo-mid-v" />`,
    );
    for (const { contact, i } of upperContacts) drawContact(contact, i, true);
    for (const { contact, i } of lowerContacts) drawContact(contact, i, false);

    // Guide: every symbol of the figure, spelled out — a document that
    // travels to a lab must not assume the reader knows the app.
    const legend = `<div class="plan-odo-legend">
      <span class="plan-odo-key"><svg viewBox="0 0 6 14" width="5" height="12"><rect x="1" y="0" width="4" height="14" rx="2" class="ipr-bar" /></svg> ${esc(L.iprContact)}</span>
      <span class="plan-odo-key"><svg viewBox="0 0 24 13" width="22" height="12"><rect x="0" y="0" width="24" height="13" rx="6.5" class="ipr-pill" /><text x="12" y="9.2" class="ipr-total">${esc(formatIprMm(40, lang))}</text></svg> ${esc(L.iprReduction)}</span>
      <span class="plan-odo-key"><svg viewBox="0 0 12 9" width="13" height="10"><rect x="0" y="0" width="12" height="9" rx="2.2" class="ipr-badge-bg" /><text x="6" y="6.8" class="ipr-badge">3</text></svg> ${esc(L.iprStep)}</span>
    </div>`;

    return `<div class="plan-odo">
      <div class="plan-odo-title">${esc(L.iprTitle)} <span class="plan-odo-hint">${esc(L.iprHint)}</span></div>
      <svg viewBox="0 0 ${width} ${height}" class="plan-odo-svg" role="img">${parts.join('')}</svg>
      ${legend}
      ${this.renderPlanIprByStep(entries, lang)}
    </div>`;
  }

  /**
   * « IPR by step »: one row per aligner step (then the rows without a
   * step), the contacts and amounts of each arch side by side, and the
   * arch totals in the footer — what the clinic needs at the chair.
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
        ? '<span class="plan-ipr-none">—</span>'
        : items
            .map(
              (item) =>
                `<span class="plan-ipr-item"><b>${item.left}|${item.right}</b> ${esc(displayIprValue(item.value, lang))}&nbsp;mm${
                  item.note
                    ? ` <span class="plan-ipr-note">(${esc(item.note)})</span>`
                    : ''
                }</span>`,
            )
            .join('');
    const rows = groups
      .map((group) => {
        const label =
          group.step === null ? L.iprNoStep : `${L.iprStepCol} ${group.step}`;
        return `<tr>
          <td class="plan-ipr-step"><span class="plan-ipr-badge${group.step === null ? ' legacy' : ''}">${esc(label)}</span></td>
          <td>${cell(group.items.filter((item) => item.arch === 'upper'))}</td>
          <td>${cell(group.items.filter((item) => item.arch === 'lower'))}</td>
        </tr>`;
      })
      .join('');
    return `<div class="plan-ipr-steps">
      <div class="plan-odo-title">${esc(L.iprByStep)}</div>
      <table class="plan-ipr">
        <thead><tr><th>${esc(L.iprStepCol)}</th><th>${esc(L.iprUpperCol)}</th><th>${esc(L.iprLowerCol)}</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td>${esc(L.iprTotalRow)}</td>
          <td>${esc(formatIprMm(totals.upper, lang))} mm</td>
          <td>${esc(formatIprMm(totals.lower, lang))} mm</td>
        </tr></tfoot>
      </table>
    </div>`;
  }

  // ─── Odontogram rendering ──────────────────────────────────────

  private renderOdontogram(
    dto: OrderResponseDto,
    lang: SheetLanguage = 'fr',
    teeth: ToothPictures | null = null,
  ): string {
    const L = SHEET_L10N[lang];
    const marksByTooth = new Map<number, ToothInstructionType[]>();
    for (const inst of dto.toothInstructions ?? []) {
      const arr = marksByTooth.get(inst.toothNumber) ?? [];
      if (!arr.includes(inst.type)) arr.push(inst.type);
      marksByTooth.set(inst.toothNumber, arr);
    }

    const row = (numbers: number[], rowClass: 'upper' | 'lower') =>
      `<div class="odo-row ${rowClass}">${numbers
        .map((n) =>
          this.renderTooth(n, rowClass, marksByTooth.get(n) ?? [], teeth),
        )
        .join('')}</div>`;

    // Legend: only the instruction types actually present on the order.
    const presentTypes = [
      ...new Set([...marksByTooth.values()].flat()),
    ];
    const legend = presentTypes.length
      ? `<div class="odo-legend">${presentTypes
          .map((tp) => {
            const s = MARK_STYLES[tp];
            return `<span class="odo-legend-item"><span class="odo-swatch" style="background:${s.hex}"></span>${this.escapeHtml(
              `${lang === 'fr' ? s.labelFr : s.labelEn} (${s.short})`,
            )}</span>`;
          })
          .join('')}</div>`
      : `<div class="odo-legend"><span class="odo-legend-item">${this.escapeHtml(L.noToothInstructions)}</span></div>`;

    // Per-tooth notes / values table (IPR mm, free-text notes).
    const noted = (dto.toothInstructions ?? []).filter(
      (i) => (i.note && i.note.trim()) || (i.value && String(i.value).trim()),
    );
    const notesTable = noted.length
      ? `<table class="notes">
          <thead><tr><th>${this.escapeHtml(L.notesTooth)}</th><th>${this.escapeHtml(L.notesInstruction)}</th><th>${this.escapeHtml(L.notesValue)}</th><th>${this.escapeHtml(L.notesNote)}</th></tr></thead>
          <tbody>${noted
            .map((i) => {
              const s = MARK_STYLES[i.type];
              return `<tr>
                <td>${i.toothNumber}</td>
                <td><span class="odo-swatch" style="background:${s.hex};margin-right:4px"></span>${this.escapeHtml(lang === 'fr' ? s.labelFr : s.labelEn)}</td>
                <td>${this.escapeHtml(i.value ? String(i.value) : '—')}</td>
                <td>${this.escapeHtml(i.note?.trim() || '—')}</td>
              </tr>`;
            })
            .join('')}</tbody>
        </table>`
      : '';

    return `<div class="odo-wrap">
      <div class="odo-side-label">${this.escapeHtml(L.upperArch)}</div>
      ${row(UPPER_ROW, 'upper')}
      ${row(LOWER_ROW, 'lower')}
      <div class="odo-side-label">${this.escapeHtml(L.lowerArch)}</div>
      ${legend}
      ${notesTable}
    </div>`;
  }

  private renderTooth(
    toothNumber: number,
    rowClass: 'upper' | 'lower',
    types: ToothInstructionType[],
    teeth: ToothPictures | null = null,
  ): string {
    const marks = types.map((tp) => MARK_STYLES[tp]);
    const first = marks[0];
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
    const chip = `<span class="odo-chip${first ? ' on' : ''}"${chipStyle ? ` style="${chipStyle}"` : ''}>${toothNumber}${
      first && marks.length === 1 ? `&nbsp;${first.short}` : ''
    }${marks.length > 1 ? `&nbsp;×${marks.length}` : ''}</span>`;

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
          <td>${this.escapeHtml(cat)}</td>
          <td>${this.escapeHtml(f.originalName ?? f.generatedName ?? '—')}</td>
          <td class="num">${this.fmtBytes(f.size)}</td>
        </tr>`;
      })
      .join('');
    return `<div class="section keep">
      <h2 class="section-title">${L.sectionFiles} (${files.length})${
        cbctFileCount ? ` · ${L.cbctFiles}: ${cbctFileCount}` : ''
      }</h2>
      <div class="section-body">
        <div class="box" style="padding:6px 8px">
          <table class="files">
            <thead><tr><th>${this.escapeHtml(L.filesCategory)}</th><th>${this.escapeHtml(L.filesFile)}</th><th style="text-align:right">${this.escapeHtml(L.filesSize)}</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    </div>`;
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

  private async renderHtmlToBuffer(html: string): Promise<Buffer> {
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

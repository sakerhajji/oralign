import { Injectable } from '@nestjs/common';
import { CompanyBillingSettings, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { Caller } from '../../common/access/caller';
import { dec, round3, toAmount } from '../../common/billing/tax-split';
import {
  BadRequestException,
  NotFoundException,
} from '../../common/exceptions/app.exception';
import {
  BillingSettingsHistoryPageDto,
  CompanyBillingSettingsResponseDto,
  UpsertCompanyBillingSettingsDto,
} from '../dto/company-billing-settings.dto';
import {
  formatDateStamp,
  slugifyForCode,
} from '../../common/utils/code-naming.util';
import {
  diffBillingSettings,
  toBillingSettingsAuditEntryJson,
  writeBillingSettingsAudit,
} from './billing-settings-audit';

/** Defaults of the retenue and inactivity rules (schema defaults, spec §4-§5). */
const DEFAULT_WITHHOLDING_THRESHOLD = 1000;
const DEFAULT_INACTIVITY_MONTHS = 6;

/** Page size of the settings history (the admin form shows the latest). */
export const BILLING_SETTINGS_HISTORY_DEFAULT_LIMIT = 20;
export const BILLING_SETTINGS_HISTORY_MAX_LIMIT = 100;

/**
 * The retenue cannot be switched on without a rate: a 0 % rule would show
 * "activée" while no payment can ever apply it.
 */
function assertCoherentWithholding(row: {
  withholdingEnabled: boolean;
  withholdingRate: Prisma.Decimal | number;
}): void {
  if (row.withholdingEnabled && !dec(row.withholdingRate).gt(0)) {
    throw new BadRequestException(
      'Saisissez un taux de retenue à la source supérieur à 0 avant de l’activer.',
    );
  }
}

/**
 * Registered legal identity of the merchant — Aura Aligners SARL — taken
 * verbatim from the official Tunisian documents (Carte d'Identification
 * Fiscale + Extrait du Registre National des Entreprises, 09/07/2026).
 *
 * Used as the DEFAULT for the public "Mentions légales" / help-hub legal
 * pages so they always publish the company's real, legally-required
 * details, even before an admin fills the billing-settings form (and even
 * on an environment where the optional legal columns aren't present yet).
 * Any admin-entered value overrides the matching default below.
 */
const DEFAULT_LEGAL_COMPANY = {
  // Dénomination sociale (legal name).
  companyName: 'Aura Aligners',
  // Nom commercial / plateforme (the public brand).
  tradeName: 'ORALIGN',
  legalForm: 'Société à Responsabilité Limitée (SARL)',
  capitalSocial: '10 000 TND',
  // Matricule fiscal (Code TVA A · Code catégorie M · N° établissement 000).
  taxRegistrationNumber: '1958766/W/A/M/000',
  // Identifiant unique au Registre National des Entreprises (RNE).
  registreDeCommerce: 'B505022026',
  address: 'Complexe Carthage Medical, Bureau C34, Jardins de Carthage',
  city: 'La Marsa 2046',
  country: 'Tunisie',
  phone: '+216 99 506 061' as string | null,
  email: 'contact@oraaligner.com' as string | null,
  hostingProvider: null as string | null,
  hostingProviderUrl: null as string | null,
  websiteDomain: 'oralign.com.tn' as string | null,
  currency: 'TND',
};

/**
 * CompanyBillingSettings is treated as a singleton: there is at most
 * one active row at a time. The service exposes the "active" row via
 * `getActive()` and lazily creates one on first PUT.
 *
 * Why a row and not env vars: the admin needs to upload a logo, edit
 * translations, change the TVA rate from the UI without a redeploy,
 * and old quotes have to keep referencing the values that existed at
 * generation time. JSONB + a single editable row hits all those.
 */
@Injectable()
export class CompanyBillingSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the current active settings or null if the admin hasn't saved any yet. */
  async getActive(): Promise<CompanyBillingSettings | null> {
    return this.prisma.companyBillingSettings.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  /**
   * PUBLIC legal identity projection for the unauthenticated showcase
   * compliance pages. Returns every field a Tunisian merchant is legally
   * required to publish (raison sociale, forme juridique, matricule
   * fiscal, RC, adresse, contact, hébergeur, domaine) plus the merchant
   * currency — and nothing sensitive (no bank details, counters, fees).
   *
   * When no admin value is set (or no settings row exists), each field
   * falls back to the registered Aura Aligners identity in
   * DEFAULT_LEGAL_COMPANY so the compliance pages always publish real,
   * legally-required details instead of "à compléter" placeholders. An
   * admin-entered value always wins.
   */
  async getLegalInfo(): Promise<{
    companyName: string | null;
    tradeName: string | null;
    legalForm: string | null;
    capitalSocial: string | null;
    taxRegistrationNumber: string | null;
    registreDeCommerce: string | null;
    address: string | null;
    city: string | null;
    country: string | null;
    phone: string | null;
    email: string | null;
    hostingProvider: string | null;
    hostingProviderUrl: string | null;
    websiteDomain: string | null;
    currency: string | null;
  }> {
    // The optional legal columns (tradeName, legalForm, …) may not be
    // present on every environment yet (migration not applied). A read
    // error must never break the public legal pages — fall back to the
    // registered defaults instead.
    let s: CompanyBillingSettings | null = null;
    try {
      s = await this.getActive();
    } catch {
      s = null;
    }
    const d = DEFAULT_LEGAL_COMPANY;
    // Treat the "Oralign" bootstrap placeholder (written by setLogoPath
    // before any real company name is saved) as unset so the registered
    // raison sociale shows through.
    const storedName =
      s?.companyName &&
      s.companyName.trim() &&
      s.companyName.trim() !== 'Oralign'
        ? s.companyName
        : null;
    return {
      companyName: storedName ?? d.companyName,
      tradeName: s?.tradeName ?? d.tradeName,
      legalForm: s?.legalForm ?? d.legalForm,
      // No admin-editable column for capital yet — always the registered value.
      capitalSocial: d.capitalSocial,
      taxRegistrationNumber:
        s?.taxRegistrationNumber ?? d.taxRegistrationNumber,
      registreDeCommerce: s?.registreDeCommerce ?? d.registreDeCommerce,
      address: s?.companyAddress ?? d.address,
      city: s?.companyCity ?? d.city,
      country: s?.companyCountry ?? d.country,
      phone: s?.companyPhone ?? d.phone,
      email: s?.companyEmail ?? d.email,
      hostingProvider: s?.hostingProvider ?? d.hostingProvider,
      hostingProviderUrl: s?.hostingProviderUrl ?? d.hostingProviderUrl,
      websiteDomain: s?.websiteDomain ?? d.websiteDomain,
      currency: s?.defaultCurrency ?? d.currency,
    };
  }

  /**
   * Same as getActive() but throws when no active row exists. Used by
   * the Quote pipeline — refusing to generate a Quote without company
   * settings keeps every PDF self-consistent.
   */
  async requireActive(): Promise<CompanyBillingSettings> {
    const settings = await this.getActive();
    if (!settings) {
      throw new NotFoundException(
        'Company billing settings have not been configured yet. Ask an admin to set them up first.',
      );
    }
    return settings;
  }

  /**
   * Upsert the active row. The first save also satisfies the
   * companyName-required guard. Subsequent saves are pure updates.
   *
   * One transaction: the active row is locked (FOR UPDATE), updated, and
   * every fiscal / rollout field that moved gets its BillingSettingsAuditLog
   * row (billing-settings-audit.ts), so two admins saving at once never
   * write a trail whose "before" is not what the other one left. The
   * first save also records the initial values (before = null).
   * `actor` is the admin saving (null only for a system write).
   */
  async upsert(
    dto: UpsertCompanyBillingSettingsDto,
    actor: Pick<Caller, 'userId'> | null = null,
  ): Promise<CompanyBillingSettings> {
    return this.prisma.$transaction((tx) => this.upsertWithin(tx, dto, actor));
  }

  /** The active row, locked for the rest of the transaction; null when none. */
  private async lockActive(
    tx: Prisma.TransactionClient,
  ): Promise<CompanyBillingSettings | null> {
    const head = await tx.companyBillingSettings.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    });
    if (!head) return null;
    await tx.$queryRaw`SELECT id FROM "CompanyBillingSettings" WHERE id = ${head.id} FOR UPDATE`;
    // Re-read under the lock: what another save committed meanwhile.
    return tx.companyBillingSettings.findUnique({ where: { id: head.id } });
  }

  private async upsertWithin(
    tx: Prisma.TransactionClient,
    dto: UpsertCompanyBillingSettingsDto,
    actor: Pick<Caller, 'userId'> | null,
  ): Promise<CompanyBillingSettings> {
    const current = await this.lockActive(tx);

    if (!current) {
      if (!dto.companyName || !dto.companyName.trim()) {
        throw new BadRequestException(
          'Company name is required when creating billing settings for the first time.',
        );
      }
      assertCoherentWithholding({
        withholdingEnabled: dto.withholdingEnabled ?? false,
        withholdingRate: dto.withholdingRate ?? 1,
      });
      const created = await tx.companyBillingSettings.create({
        data: {
          companyName: dto.companyName.trim(),
          companyAddress: dto.companyAddress ?? null,
          companyCity: dto.companyCity ?? null,
          companyCountry: dto.companyCountry ?? null,
          companyPhone: dto.companyPhone ?? null,
          companyEmail: dto.companyEmail ?? null,
          taxRegistrationNumber: dto.taxRegistrationNumber ?? null,
          tradeName: dto.tradeName ?? null,
          legalForm: dto.legalForm ?? null,
          registreDeCommerce: dto.registreDeCommerce ?? null,
          hostingProvider: dto.hostingProvider ?? null,
          hostingProviderUrl: dto.hostingProviderUrl ?? null,
          websiteDomain: dto.websiteDomain ?? null,
          defaultTvaRate: dto.defaultTvaRate ?? 19,
          defaultTreatmentFee: dto.defaultTreatmentFee ?? 0,
          stampDuty: dto.stampDuty ?? 1,
          withholdingRate: dto.withholdingRate ?? 1,
          // Off until the accountant validates the rule (DECISIONS §4).
          withholdingEnabled: dto.withholdingEnabled ?? false,
          withholdingThreshold: round3(
            dto.withholdingThreshold ?? DEFAULT_WITHHOLDING_THRESHOLD,
          ),
          inactivityRuleEnabled: dto.inactivityRuleEnabled ?? false,
          inactivityRuleEnabledAt:
            dto.inactivityRuleEnabled === true ? new Date() : null,
          inactivityMonths: dto.inactivityMonths ?? DEFAULT_INACTIVITY_MONTHS,
          // On by default (owner's request, orders/draft-reminders).
          draftReminderEnabled: dto.draftReminderEnabled ?? true,
          cbctSupplementEnabled: dto.cbctSupplementEnabled ?? false,
          cbctSupplementFee: dto.cbctSupplementFee ?? 0,
          refinementTwoArchesFee: dto.refinementTwoArchesFee ?? 0,
          refinementSingleArchFee: dto.refinementSingleArchFee ?? 0,
          replacementAlignerFee: dto.replacementAlignerFee ?? 0,
          retainersFee: dto.retainersFee ?? 0,
          transferTemplateFee: dto.transferTemplateFee ?? 0,
          loyaltyEnabled: dto.loyaltyEnabled ?? true,
          welcomeGiftEnabled: dto.welcomeGiftEnabled ?? true,
          defaultCurrency: dto.defaultCurrency ?? 'TND',
          devisPrefix: dto.devisPrefix ?? 'DEV',
          devisNextNumber: dto.devisNextNumber ?? 1,
          legalTextTranslations:
            (dto.legalTextTranslations as Prisma.InputJsonValue) ??
            Prisma.JsonNull,
          footerTextTranslations:
            (dto.footerTextTranslations as Prisma.InputJsonValue) ??
            Prisma.JsonNull,
          bankDetails:
            (dto.bankDetails as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          isActive: dto.isActive ?? true,
        },
      });
      await writeBillingSettingsAudit(
        tx,
        actor,
        diffBillingSettings(null, created),
      );
      return created;
    }

    // The company name is required (PDF headers): it can be changed, never
    // blanked.
    if (dto.companyName !== undefined && !dto.companyName.trim()) {
      throw new BadRequestException('Company name cannot be empty.');
    }
    assertCoherentWithholding({
      withholdingEnabled: dto.withholdingEnabled ?? current.withholdingEnabled,
      withholdingRate: dto.withholdingRate ?? current.withholdingRate,
    });

    // Update path — preserve fields the form didn't touch. Optional text
    // fields can also be CLEARED: the DTO turns "" into null, so
    // undefined = unchanged, null = clear (`clearable`). Numbers and
    // switches keep `??` (absent = unchanged).
    const clearable = <T>(next: T | null | undefined, stored: T | null) =>
      next === undefined ? stored : next;
    const updated = await tx.companyBillingSettings.update({
      where: { id: current.id },
      data: {
        companyName: dto.companyName ?? current.companyName,
        companyAddress: clearable(dto.companyAddress, current.companyAddress),
        companyCity: clearable(dto.companyCity, current.companyCity),
        companyCountry: clearable(dto.companyCountry, current.companyCountry),
        companyPhone: clearable(dto.companyPhone, current.companyPhone),
        companyEmail: clearable(dto.companyEmail, current.companyEmail),
        taxRegistrationNumber: clearable(
          dto.taxRegistrationNumber,
          current.taxRegistrationNumber,
        ),
        tradeName: clearable(dto.tradeName, current.tradeName),
        legalForm: clearable(dto.legalForm, current.legalForm),
        registreDeCommerce: clearable(
          dto.registreDeCommerce,
          current.registreDeCommerce,
        ),
        hostingProvider: clearable(
          dto.hostingProvider,
          current.hostingProvider,
        ),
        hostingProviderUrl: clearable(
          dto.hostingProviderUrl,
          current.hostingProviderUrl,
        ),
        websiteDomain: clearable(dto.websiteDomain, current.websiteDomain),
        defaultTvaRate: dto.defaultTvaRate ?? current.defaultTvaRate,
        defaultTreatmentFee:
          dto.defaultTreatmentFee ?? current.defaultTreatmentFee,
        stampDuty: dto.stampDuty ?? current.stampDuty,
        withholdingRate: dto.withholdingRate ?? current.withholdingRate,
        withholdingEnabled:
          dto.withholdingEnabled ?? current.withholdingEnabled,
        withholdingThreshold:
          dto.withholdingThreshold !== undefined
            ? round3(dto.withholdingThreshold)
            : current.withholdingThreshold,
        inactivityRuleEnabled:
          dto.inactivityRuleEnabled ?? current.inactivityRuleEnabled,
        // Off → on opens a fresh warning cycle for every doctor
        // (doctor-activity.rules.ts cycleKeyOf): a warning sent before
        // the switch-off never counts again. Any other save keeps it.
        ...(dto.inactivityRuleEnabled === true && !current.inactivityRuleEnabled
          ? { inactivityRuleEnabledAt: new Date() }
          : {}),
        inactivityMonths: dto.inactivityMonths ?? current.inactivityMonths,
        draftReminderEnabled:
          dto.draftReminderEnabled ?? current.draftReminderEnabled,
        cbctSupplementEnabled:
          dto.cbctSupplementEnabled ?? current.cbctSupplementEnabled,
        cbctSupplementFee: dto.cbctSupplementFee ?? current.cbctSupplementFee,
        refinementTwoArchesFee:
          dto.refinementTwoArchesFee ?? current.refinementTwoArchesFee,
        refinementSingleArchFee:
          dto.refinementSingleArchFee ?? current.refinementSingleArchFee,
        replacementAlignerFee:
          dto.replacementAlignerFee ?? current.replacementAlignerFee,
        retainersFee: dto.retainersFee ?? current.retainersFee,
        transferTemplateFee:
          dto.transferTemplateFee ?? current.transferTemplateFee,
        loyaltyEnabled: dto.loyaltyEnabled ?? current.loyaltyEnabled,
        welcomeGiftEnabled:
          dto.welcomeGiftEnabled ?? current.welcomeGiftEnabled,
        defaultCurrency: dto.defaultCurrency ?? current.defaultCurrency,
        devisPrefix: dto.devisPrefix ?? current.devisPrefix,
        devisNextNumber: dto.devisNextNumber ?? current.devisNextNumber,
        legalTextTranslations:
          dto.legalTextTranslations !== undefined
            ? (dto.legalTextTranslations as Prisma.InputJsonValue)
            : (current.legalTextTranslations as Prisma.InputJsonValue),
        footerTextTranslations:
          dto.footerTextTranslations !== undefined
            ? (dto.footerTextTranslations as Prisma.InputJsonValue)
            : (current.footerTextTranslations as Prisma.InputJsonValue),
        bankDetails:
          dto.bankDetails !== undefined
            ? (dto.bankDetails as Prisma.InputJsonValue)
            : (current.bankDetails as Prisma.InputJsonValue),
        isActive: dto.isActive ?? current.isActive,
      },
    });
    await writeBillingSettingsAudit(
      tx,
      actor,
      diffBillingSettings(current, updated),
    );
    return updated;
  }

  /**
   * The trail of the fiscal and rollout settings, newest first: one row
   * per field that moved (see billing-settings-audit.ts). Paginated; the
   * createdAt index serves the sort.
   */
  async listHistory(
    page = 1,
    limit = BILLING_SETTINGS_HISTORY_DEFAULT_LIMIT,
  ): Promise<BillingSettingsHistoryPageDto> {
    const safeLimit = Math.min(
      Math.max(1, Math.floor(limit)),
      BILLING_SETTINGS_HISTORY_MAX_LIMIT,
    );
    const safePage = Math.max(1, Math.floor(page));
    const [rows, total] = await Promise.all([
      this.prisma.billingSettingsAuditLog.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        select: {
          id: true,
          field: true,
          before: true,
          after: true,
          actorName: true,
          createdAt: true,
        },
      }),
      this.prisma.billingSettingsAuditLog.count(),
    ]);
    return {
      data: rows.map(toBillingSettingsAuditEntryJson),
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    };
  }

  /**
   * Attach a freshly uploaded logo. The caller is expected to have
   * already validated the upload (size/mime) via the storage service.
   */
  async setLogoPath(relativePath: string): Promise<CompanyBillingSettings> {
    let settings = await this.getActive();
    if (!settings) {
      // Create a minimal row so the logo isn't orphaned. companyName
      // can be filled in later by the admin via PUT.
      settings = await this.prisma.companyBillingSettings.create({
        data: { companyName: 'Oralign', companyLogoPath: relativePath },
      });
      return settings;
    }
    return this.prisma.companyBillingSettings.update({
      where: { id: settings.id },
      data: { companyLogoPath: relativePath },
    });
  }

  async clearLogo(): Promise<CompanyBillingSettings | null> {
    const settings = await this.getActive();
    if (!settings) return null;
    return this.prisma.companyBillingSettings.update({
      where: { id: settings.id },
      data: { companyLogoPath: null },
    });
  }

  /**
   * Build the human-readable quotation number from the patient's name
   * and the quote's creation date — `dv_<PatientNameSlug>_YYYYMMDD`.
   * Falls back to the legacy `DEV-XXXXXX` counter when we can't slug
   * the patient (missing patient, non-Latin name with no ASCII
   * fallback, etc.), so this is always safe to call.
   *
   * Collisions (same patient, same day) are resolved with a `-N`
   * suffix. We wrap the existence-check + counter-bump in a single
   * Prisma transaction so two concurrent `POST /quotations/.../send`
   * calls cannot allocate the same number.
   *
   * Kept the legacy counter (`devisNextNumber`) bumping inside the
   * fallback branch so existing audit trails / number sequences in
   * the billing settings stay intact even though new quotes use the
   * patient-stamped format.
   */
  async allocateQuotationNumber(args: {
    patientFullName?: string | null;
    createdAt?: Date | null;
  }): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const settings = await tx.companyBillingSettings.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: 'desc' },
      });
      if (!settings) {
        throw new NotFoundException(
          'Cannot allocate quotation number — company billing settings missing.',
        );
      }

      const date = args.createdAt ?? new Date();
      const datePart = formatDateStamp(date);
      const slug = slugifyForCode(args.patientFullName ?? '');

      // Fast path: patient slug is empty → fall back to the legacy
      // counter-based number so we still produce *something* sensible.
      if (!slug) {
        // Atomic bump — same READ COMMITTED race as the FAC counter had.
        const bumped = await tx.companyBillingSettings.update({
          where: { id: settings.id },
          data: { devisNextNumber: { increment: 1 } },
          select: { devisPrefix: true, devisNextNumber: true },
        });
        const next = bumped.devisNextNumber - 1;
        return `${bumped.devisPrefix || 'DEV'}-${String(next).padStart(6, '0')}`;
      }

      const stem = `dv_${slug}_${datePart}`;
      // Same patient + same day → tack on a -02, -03, … suffix so
      // each quote stays uniquely addressable.
      const existing = await tx.quotation.count({
        where: { quotationNumber: { startsWith: stem } },
      });
      return existing === 0
        ? stem
        : `${stem}-${String(existing + 1).padStart(2, '0')}`;
    });
  }

  /**
   * Allocate the next sequential invoice / receipt number — `FAC-000001`.
   * Receipts are legal documents, so the numbering is a plain gapless
   * counter (no patient stamp). The read + counter-bump run in one
   * transaction so two concurrent receipt renders can't collide on the
   * same value.
   */
  async allocateInvoiceNumber(): Promise<string> {
    const settings = await this.prisma.companyBillingSettings.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    });
    if (!settings) {
      throw new NotFoundException(
        'Cannot allocate invoice number — company billing settings missing.',
      );
    }
    // Atomic bump. The previous read-then-write ran inside an interactive
    // transaction at READ COMMITTED, where plain reads do not lock: two
    // concurrent allocators could read the same `next` and hand out the
    // SAME number. `increment` takes the row lock, serialises them, and
    // reading the post-increment value back gives each caller its own.
    const bumped = await this.prisma.companyBillingSettings.update({
      where: { id: settings.id },
      data: { invoiceNextNumber: { increment: 1 } },
      select: { invoicePrefix: true, invoiceNextNumber: true },
    });
    const next = bumped.invoiceNextNumber - 1;
    return `${bumped.invoicePrefix || 'FAC'}-${String(next).padStart(6, '0')}`;
  }

  /**
   * Allocate the next sequential treatment-fee receipt number —
   * `TF-000001`. A SEPARATE gapless counter from the installment
   * invoice sequence (product decision); same transactional bump so
   * concurrent renders can't collide on the same value.
   */
  async allocateTreatmentFeeInvoiceNumber(): Promise<string> {
    const settings = await this.prisma.companyBillingSettings.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    });
    if (!settings) {
      throw new NotFoundException(
        'Cannot allocate treatment-fee invoice number — company billing settings missing.',
      );
    }
    // Same atomic-increment fix as allocateInvoiceNumber — see there.
    const bumped = await this.prisma.companyBillingSettings.update({
      where: { id: settings.id },
      data: { treatmentFeeInvoiceNextNumber: { increment: 1 } },
      select: {
        treatmentFeeInvoicePrefix: true,
        treatmentFeeInvoiceNextNumber: true,
      },
    });
    const next = bumped.treatmentFeeInvoiceNextNumber - 1;
    return `${bumped.treatmentFeeInvoicePrefix || 'TF'}-${String(next).padStart(6, '0')}`;
  }

  /**
   * Legacy entry point — kept so any external caller that hasn't been
   * updated still resolves to a sensible counter-based number. New
   * code should call `allocateQuotationNumber({ patientFullName, … })`.
   */
  async allocateNextQuotationNumber(): Promise<string> {
    return this.allocateQuotationNumber({});
  }

  // ─── Mapping ─────────────────────────────────────────────────────────────

  static toDto(
    settings: CompanyBillingSettings,
  ): CompanyBillingSettingsResponseDto {
    return {
      id: settings.id,
      companyName: settings.companyName,
      companyLogoPath: settings.companyLogoPath ?? null,
      companyAddress: settings.companyAddress ?? null,
      companyCity: settings.companyCity ?? null,
      companyCountry: settings.companyCountry ?? null,
      companyPhone: settings.companyPhone ?? null,
      companyEmail: settings.companyEmail ?? null,
      taxRegistrationNumber: settings.taxRegistrationNumber ?? null,
      tradeName: settings.tradeName ?? null,
      legalForm: settings.legalForm ?? null,
      registreDeCommerce: settings.registreDeCommerce ?? null,
      hostingProvider: settings.hostingProvider ?? null,
      hostingProviderUrl: settings.hostingProviderUrl ?? null,
      websiteDomain: settings.websiteDomain ?? null,
      defaultTvaRate: settings.defaultTvaRate,
      // Decimal → Number at the API boundary; the frontend form uses
      // a plain number input and computeTotals() does Number arithmetic.
      defaultTreatmentFee: Number(settings.defaultTreatmentFee),
      // Same Decimal → Number boundary treatment as defaultTreatmentFee
      // so the admin form gets a plain number and the invoice total math
      // is pure Number arithmetic.
      stampDuty: Number(settings.stampDuty),
      withholdingRate: Number(settings.withholdingRate),
      withholdingEnabled: settings.withholdingEnabled,
      // Decimal(12,3) → a 3-decimal number at the API boundary.
      withholdingThreshold: toAmount(settings.withholdingThreshold),
      inactivityRuleEnabled: settings.inactivityRuleEnabled,
      inactivityMonths: settings.inactivityMonths,
      draftReminderEnabled: settings.draftReminderEnabled,
      cbctSupplementEnabled: settings.cbctSupplementEnabled,
      // Decimal → Number at the API boundary, same as defaultTreatmentFee.
      cbctSupplementFee: Number(settings.cbctSupplementFee),
      refinementTwoArchesFee: Number(settings.refinementTwoArchesFee),
      refinementSingleArchFee: Number(settings.refinementSingleArchFee),
      replacementAlignerFee: Number(settings.replacementAlignerFee),
      retainersFee: Number(settings.retainersFee),
      transferTemplateFee: Number(settings.transferTemplateFee),
      loyaltyEnabled: settings.loyaltyEnabled,
      welcomeGiftEnabled: settings.welcomeGiftEnabled,
      defaultCurrency: settings.defaultCurrency,
      devisPrefix: settings.devisPrefix,
      devisNextNumber: settings.devisNextNumber,
      legalTextTranslations:
        (settings.legalTextTranslations as Record<string, string> | null) ??
        null,
      footerTextTranslations:
        (settings.footerTextTranslations as Record<string, string> | null) ??
        null,
      bankDetails:
        (settings.bankDetails as Record<string, string> | null) ?? null,
      isActive: settings.isActive,
      createdAt: settings.createdAt,
      updatedAt: settings.updatedAt,
    };
  }
}

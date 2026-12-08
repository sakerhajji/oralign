import { Module } from '@nestjs/common';
import { PackModule } from '../packs/pack.module';
import { LoyaltyModule } from '../loyalty/loyalty.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProductionModule } from '../production/production.module';
import { StorageModule } from '../storage/storage.module';
import {
  CompanyBillingSettingsController,
  PublicBillingDefaultsController,
  PublicLegalInfoController,
} from './controllers/company-billing-settings.controller';
import { QuotationController } from './controllers/quotation.controller';
import { QuotationPaymentPlanController } from './controllers/quotation-payment-plan.controller';
import { CompanyBillingSettingsService } from './services/company-billing-settings.service';
import { HtSwitchFollowupService } from './services/ht-switch-followup.service';
import { QuotationService } from './services/quotation.service';
import { QuotationPaymentPlanService } from './services/quotation-payment-plan.service';
import { QuotationPdfService } from './services/quotation-pdf.service';

/**
 * Quotation / Devis module — admin company-billing-settings + per-order
 * quote lifecycle + PDF rendering. Imports PrismaModule (DB),
 * StorageModule (logo upload), and PackModule so the pack-aware
 * payment-plan service can resolve active prices.
 *
 * QuotationPaymentPlanService lives next to QuotationService rather
 * than in a separate module so the two services can collaborate
 * cheaply (e.g. approve() delegates pack quotes to it). Exporting
 * both keeps consumers from having to know which file owns the
 * behaviour they need.
 *
 * ProductionModule (Prisma only, so no cycle): the "Marquer livré"
 * endpoint delivers through ProductionEventsService, and the total edit
 * re-projects the batches it unlocks (owner decision D2).
 *
 * HtSwitchFollowupService: the 7-day follow-up of the switch to HT prices
 * (bells for the switch-day re-pricing, a locked sweep of what is left).
 */
@Module({
  imports: [
    PrismaModule,
    StorageModule,
    PackModule,
    LoyaltyModule,
    ProductionModule,
  ],
  controllers: [
    CompanyBillingSettingsController,
    PublicBillingDefaultsController,
    PublicLegalInfoController,
    QuotationController,
    QuotationPaymentPlanController,
  ],
  providers: [
    CompanyBillingSettingsService,
    QuotationService,
    QuotationPaymentPlanService,
    QuotationPdfService,
    HtSwitchFollowupService,
  ],
  exports: [
    QuotationService,
    QuotationPaymentPlanService,
    QuotationPdfService,
    // Re-exported so InvoicesModule (which renders the bilingual
    // payment receipt PDF) can inject the same company-billing
    // settings the quote PDF uses — keeps the receipt header
    // visually consistent with the quote header.
    CompanyBillingSettingsService,
  ],
})
export class QuotationModule {}

import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { withSerializedTransactions } from './serialized-transactions';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly prisma: PrismaClient;
  private readonly pool: Pool;
  private isConnected = false;

  // ─── Models ───────────────────────────────────────────────────────────────

  get user() {
    return this.prisma.user;
  }

  get dentistProfile() {
    return this.prisma.dentistProfile;
  }

  get workingHours() {
    return this.prisma.workingHours;
  }

  get appointment() {
    return this.prisma.appointment;
  }

  get uploadSession() {
    return this.prisma.uploadSession;
  }

  get patient() {
    return this.prisma.patient;
  }

  get dentalOrder() {
    return this.prisma.dentalOrder;
  }

  get orderToothInstruction() {
    return this.prisma.orderToothInstruction;
  }

  get orderFile() {
    return this.prisma.orderFile;
  }

  get orderAuditLog() {
    return this.prisma.orderAuditLog;
  }

  get supplementalOrderRequest() {
    return this.prisma.supplementalOrderRequest;
  }

  // ─── Treatment plan models ────────────────────────────────────────────────

  get treatmentPlan() {
    return this.prisma.treatmentPlan;
  }

  get treatmentMessage() {
    return this.prisma.treatmentMessage;
  }

  get treatmentMessageAttachment() {
    return this.prisma.treatmentMessageAttachment;
  }

  /**
   * Per-treatment-plan IPR / stripping entries. Sits in its own table
   * rather than in OrderToothInstruction so write-races between the
   * doctor's order-level instructions and the planner's IPR are
   * structurally impossible (each table has its own unique key).
   */
  get treatmentPlanIpr() {
    return this.prisma.treatmentPlanIpr;
  }

  /** Analysis PDFs of a plan version (CBCT, cephalometric), one per kind. */
  get treatmentPlanDocument() {
    return this.prisma.treatmentPlanDocument;
  }

  // ─── Quotation / Devis models ────────────────────────────────────────────

  get quotation() {
    return this.prisma.quotation;
  }

  get companyBillingSettings() {
    return this.prisma.companyBillingSettings;
  }

  /** Append-only trail of the fiscal / rollout settings (spec §4). */
  get billingSettingsAuditLog() {
    return this.prisma.billingSettingsAuditLog;
  }

  // ─── Packs · Installments · Step batches · Payments ──────────────
  // Added in 20260524 alongside the packs/payments migration.

  get pack() {
    return this.prisma.pack;
  }

  get packPrice() {
    return this.prisma.packPrice;
  }

  get quoteInstallment() {
    return this.prisma.quoteInstallment;
  }

  get quoteStepBatch() {
    return this.prisma.quoteStepBatch;
  }

  // Physical aligner hand-overs — distinct from the payment schedule above.
  get alignerDelivery() {
    return this.prisma.alignerDelivery;
  }

  // Lab production log, its practitioner-notice outbox, the admins' digest
  // outbox and the per-order read model (see src/production).
  get productionEvent() {
    return this.prisma.productionEvent;
  }

  get productionNotice() {
    return this.prisma.productionNotice;
  }

  get productionAdminDigest() {
    return this.prisma.productionAdminDigest;
  }

  get productionProgress() {
    return this.prisma.productionProgress;
  }

  get payment() {
    return this.prisma.payment;
  }

  get notification() {
    return this.prisma.notification;
  }

  /** Doctor inactivity journal (spec §5, src/users/activity). */
  get accountActivityEvent() {
    return this.prisma.accountActivityEvent;
  }

  // ─── Support chat ─────────────────────────────────────────────────────────

  get supportConversation() {
    return this.prisma.supportConversation;
  }

  get supportMessage() {
    return this.prisma.supportMessage;
  }

  // ─── Doctor-dashboard slider media ─────────────────────────────────

  get sliderMedia() {
    return this.prisma.sliderMedia;
  }

  // ─── Practitioner blog ─────────────────────────────────────────────

  get blog() {
    return this.prisma.blog;
  }

  get blogImage() {
    return this.prisma.blogImage;
  }

  get communitySubmission() {
    return this.prisma.communitySubmission;
  }

  get communitySubmissionMedia() {
    return this.prisma.communitySubmissionMedia;
  }

  // Manual / admin invoicing.
  get invoice() {
    return this.prisma.invoice;
  }

  get invoiceLine() {
    return this.prisma.invoiceLine;
  }

  get invoiceAuditLog() {
    return this.prisma.invoiceAuditLog;
  }

  // Marketing tags of the public site (Paramètres → Marketing).
  get marketingSettings() {
    return this.prisma.marketingSettings;
  }

  // Quarterly loyalty program.
  get loyaltyTier() {
    return this.prisma.loyaltyTier;
  }

  get loyaltyQuarterResult() {
    return this.prisma.loyaltyQuarterResult;
  }

  // ─── Prisma utilities ─────────────────────────────────────────────────────

  /**
   * Access raw Prisma client for transactions and advanced queries.
   * Usage: await this.prisma.$transaction(tx => tx.user.create(...))
   */
  get $transaction() {
    return this.prisma.$transaction.bind(this.prisma);
  }

  // ─── Constructor ──────────────────────────────────────────────────────────

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    // A pooled client can emit 'error' asynchronously — the DB drops an
    // idle connection, a network blip, or a query leaves the client in a
    // bad state. A pg Pool with NO 'error' listener re-throws that as an
    // unhandled exception and CRASHES the process. With this handler the
    // broken client is logged and evicted, so the pool self-heals instead
    // of leaking/poisoning connections over a long uptime (which otherwise
    // exhausts the pool → later queries fail with 500s until a restart).
    this.pool.on('error', (err) => {
      this.logger.error(
        `Idle Postgres client error (client evicted from pool): ${err.message}`,
      );
    });

    // Statements of one interactive transaction go out one at a time: Prisma
    // sends a nested select's relations together, on the transaction's one
    // connection (see withSerializedTransactions).
    const adapter = withSerializedTransactions(new PrismaPg(this.pool));
    this.prisma = new PrismaClient({
      adapter,
      log: [
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
    });
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  async onModuleInit(): Promise<void> {
    try {
      await this.prisma.$connect();
      this.isConnected = true;
      this.logger.log('✓ Database connection established');
    } catch (error) {
      this.logger.error('✗ Database connection failed', error);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      if (this.isConnected) {
        await this.prisma.$disconnect();
        await this.pool.end();
        this.isConnected = false;
        this.logger.log('✓ Database connection closed');
      }
    } catch (error) {
      this.logger.error('✗ Error closing database connection', error);
      throw error;
    }
  }

  // ─── Health ───────────────────────────────────────────────────────────────

  /**
   * Real ping to the DB — use this in health check endpoints.
   */
  async isHealthy(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}

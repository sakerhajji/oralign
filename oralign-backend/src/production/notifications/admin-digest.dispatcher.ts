import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { env } from '../../common/config/env';
import { pickLang } from '../../common/i18n/lang';
import { MailService } from '../../mail/mail.service';
import {
  NOTICE_MAX_ATTEMPTS,
  NOTICE_SKIP_REASON,
  NOTICE_SWEEP_BATCH,
  NOTICE_SWEEP_INTERVAL_MS,
} from '../production.constants';
import { buildDigestLines, renderDigestEmail } from './admin-digest.renderer';
import {
  ProductionAdminDigestStore,
  type ClaimedDigest,
  type ClaimedDigestBatch,
  type DigestEventRow,
  type RecoveredDigest,
} from './admin-digest.store';
import {
  errorText,
  isFinalAttempt,
  retryDelayMs,
} from './production-notice.rules';

/**
 * Let the app finish booting before the first sweep; a few seconds after
 * the practitioner dispatcher's (15 s) so the two do not start together.
 */
const BOOT_DELAY_MS = 20_000;
/** A full batch or a kick during a pass runs another one, at most this many per sweep. */
const MAX_PASSES_PER_SWEEP = 10;

/**
 * Sends the ADMINS' grouped e-mail of a technician's acts on one case
 * (ProductionAdminDigest). The declare transaction of a technician appends
 * the act to the order's open window; this class mails it once due, with
 * the same machinery as ProductionNoticeDispatcher (60 s sweep, SKIP
 * LOCKED claim, stale recovery, NOTICE_MAX_ATTEMPTS, backoff):
 *
 *   1. claim due rows (store.claimDue, multi-instance safe);
 *   2. load the digests, their events and the active admins in one go
 *      (store.loadClaimed: the recipients are resolved at SEND time);
 *   3. per digest, in its own try: drop the events cancelled since (all
 *      cancelled = skipped, no mail), then one mail per admin in their
 *      language, each admin SMTP accepted pushed onto sentToIds at once, so
 *      a retry mails only the admins still missing and never one twice.
 *
 * No admin bell when a digest fails for good: the admins already have the
 * bell row of every act; the failure is logged. Not exported: no desk and
 * no retry endpoint read this outbox.
 */
@Injectable()
export class ProductionAdminDigestDispatcher
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ProductionAdminDigestDispatcher.name);
  private bootTimer?: NodeJS.Timeout;
  private sweepTimer?: NodeJS.Timeout;
  private running = false;
  /** A kick arrived while a pass was running: run another one after it. */
  private kicked = false;
  private stopped = false;

  constructor(
    private readonly store: ProductionAdminDigestStore,
    private readonly mail: MailService,
  ) {}

  onModuleInit(): void {
    // Specs drive sweep() themselves; a live timer would hit the mocks.
    if (env.nodeEnv === 'test') return;
    this.bootTimer = setTimeout(() => this.kick(), BOOT_DELAY_MS);
    this.bootTimer.unref?.();
    this.sweepTimer = setInterval(() => this.kick(), NOTICE_SWEEP_INTERVAL_MS);
    // Never keep the process alive just for the sweeper.
    this.sweepTimer.unref?.();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.bootTimer) clearTimeout(this.bootTimer);
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  /** Run a sweep now. Fire-and-forget: never awaited, never throws. */
  kick(): void {
    if (this.stopped) return;
    this.sweep().catch((error: unknown) =>
      this.logger.error(
        `Admin production digest sweep failed: ${errorText(error)}`,
      ),
    );
  }

  /**
   * Claim and send what is due. Never throws. Re-entrancy: a sweep that
   * finds another one running only asks it for one more pass, so a slow
   * SMTP relay never stacks sweeps.
   */
  async sweep(): Promise<void> {
    if (this.running) {
      this.kicked = true;
      return;
    }
    this.running = true;
    try {
      for (let pass = 0; pass < MAX_PASSES_PER_SWEEP; pass += 1) {
        this.kicked = false;
        const claimed = await this.runPass();
        if (claimed < NOTICE_SWEEP_BATCH && !this.kicked) break;
      }
    } catch (error) {
      // Rows claimed by a pass that died here stay `sending`; the stale
      // recovery of a later sweep puts them back in the retry cycle.
      this.logger.error(
        `Admin production digest sweep failed: ${errorText(error)}`,
      );
    } finally {
      this.running = false;
    }
  }

  /** One claim + send round. Returns how many rows it claimed. */
  private async runPass(): Promise<number> {
    const { claimedIds, exhausted } = await this.store.claimDue(new Date());
    for (const row of exhausted) this.logExhausted(row);
    if (claimedIds.length === 0) return 0;
    const batch = await this.store.loadClaimed(claimedIds);
    for (const digest of batch.digests) {
      try {
        await this.handle(digest, batch);
      } catch (error) {
        await this.recordFailure(digest, error);
      }
    }
    return claimedIds.length;
  }

  private async handle(
    digest: ClaimedDigest,
    batch: ClaimedDigestBatch,
  ): Promise<void> {
    const rows = digest.eventIds
      .map((id) => batch.events.get(id))
      .filter((row): row is DigestEventRow => row !== undefined);
    if (rows.length === 0) {
      throw new Error('None of the events this digest reports on exist.');
    }
    const live = rows.filter((row) => row.cancelledAt === null);
    if (live.length === 0) {
      await this.store.markSkipped(
        digest.id,
        NOTICE_SKIP_REASON.CANCELLED_BEFORE_SEND,
      );
      return;
    }
    const reachable = batch.admins.filter((admin) => admin.email.trim() !== '');
    if (reachable.length === 0) {
      await this.store.markSkipped(digest.id, NOTICE_SKIP_REASON.NO_RECIPIENT);
      return;
    }

    const lines = buildDigestLines(live);
    const caseSheetUrl = `${env.frontendUrl.replace(/\/$/, '')}/dashboard/production/${encodeURIComponent(digest.orderId)}`;
    let firstError: Error | null = null;
    for (const admin of reachable) {
      // Never twice: SMTP already accepted this admin's copy.
      if (digest.sentToIds.includes(admin.id)) continue;
      const lang = pickLang(admin.preferredLanguage);
      let accepted: boolean;
      try {
        accepted = await this.mail.sendProductionActsDigestToAdmin({
          to: admin.email.trim(),
          lang,
          ...renderDigestEmail(lines, lang, {
            adminName: admin.fullName,
            orderCode: digest.order.orderCode,
            patientName: digest.order.patient.fullName,
            caseSheetUrl,
          }),
        });
      } catch (error) {
        // This admin only: the others still get theirs.
        firstError ??=
          error instanceof Error ? error : new Error(errorText(error));
        this.logger.error(
          `Admin production digest ${digest.id}: mail to admin ${admin.id} failed: ${errorText(error)}`,
        );
        continue;
      }
      if (!accepted) {
        // SMTP is not configured here: nobody can be mailed.
        await this.store.markSkipped(
          digest.id,
          NOTICE_SKIP_REASON.NOT_CONFIGURED,
        );
        return;
      }
      // A DB error here aborts the digest: recordFailure, or the stale
      // recovery when even that fails; the accepted copy is at most re-sent
      // once (at-least-once).
      await this.store.markRecipientSent(digest.id, admin.id);
    }
    if (firstError !== null) throw firstError;
    await this.store.markSent(digest.id, new Date());
  }

  private async recordFailure(
    digest: ClaimedDigest,
    error: unknown,
  ): Promise<void> {
    const attempts = digest.attempts + 1;
    const lastError = errorText(error);
    this.logger.error(
      `Admin production digest ${digest.id} (order ${digest.orderId}) attempt ${attempts}/${NOTICE_MAX_ATTEMPTS} failed: ${lastError}`,
    );
    try {
      const written = await this.store.markFailed(digest.id, {
        attempts,
        lastError,
        notBefore: new Date(Date.now() + retryDelayMs(attempts)),
      });
      if (written && isFinalAttempt(attempts)) {
        this.logExhausted({ id: digest.id, orderId: digest.orderId, attempts });
      }
    } catch (writeError) {
      // The row stays `sending`: the stale recovery retries it later.
      this.logger.error(
        `Could not record the failure of admin production digest ${digest.id}: ${errorText(writeError)}`,
      );
    }
  }

  /** Out of attempts: logged only (the admins have the bell row of every act). */
  private logExhausted(row: RecoveredDigest): void {
    this.logger.error(
      `Admin production digest ${row.id} (order ${row.orderId}) failed ${NOTICE_MAX_ATTEMPTS} times; not retried.`,
    );
  }
}

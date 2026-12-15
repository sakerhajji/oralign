import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { createKeyv } from '@keyv/redis';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { AccessModule } from './common/access/access.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DoctorActivityModule } from './users/activity/doctor-activity.module';
import { DentistProfileModule } from './dentist-profile/dentist-profile.module';
import { WorkingHoursModule } from './working-hours/working-hours.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { StorageModule } from './storage/storage.module';
import { MailModule } from './mail/mail.module';
import { PatientModule } from './patients/patient.module';
import { OrderModule } from './orders/order.module';
import { DraftRemindersModule } from './orders/draft-reminders/draft-reminders.module';
import { AlignerDeliveryModule } from './aligner-deliveries/aligner-delivery.module';
import { TreatmentPlanModule } from './treatment-plans/treatment-plan.module';
import { PackModule } from './packs/pack.module';
import { QuotationModule } from './quotations/quotation.module';
import { PaymentsModule } from './payments/payments.module';
import { InvoicesModule } from './invoices/invoices.module';
import { PaymentsReportModule } from './payments-report/payments-report.module';
import { LoyaltyModule } from './loyalty/loyalty.module';
import { NotificationsModule } from './notifications/notification.module';
import { SupportModule } from './support/support.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { SliderMediaModule } from './slider-media/slider-media.module';
import { ReportsModule } from './reports/reports.module';
import { MediaModule } from './media/media.module';
import { BlogModule } from './blog/blog.module';
import { CommunityModule } from './community/community.module';
import { MarketingModule } from './marketing/marketing.module';
import { ProductionModule } from './production/production.module';
import { ProductionNotificationsModule } from './production/notifications/production-notifications.module';
import { ProductionReportsModule } from './production/reports/production-reports.module';
import { PasswordChangeGuard } from './auth/guards/password-change.guard';
import { env } from './common/config/env';

// ─── Redis URL builder ──────────────────────────────────────────────────────
// Compose injects REDIS_HOST / REDIS_PORT / REDIS_PASSWORD individually; this
// helper assembles a connection URL the @keyv/redis client understands.
function buildRedisUrl(): string {
  const host = env.redis.host;
  const port = String(env.redis.port);
  const password = env.redis.password ?? '';
  const auth = password ? `:${encodeURIComponent(password)}@` : '';
  return `redis://${auth}${host}:${port}`;
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // ─── Event bus (in-process, in-memory) ─────────────────────────────────
    // Powers the decoupled notification pipeline: business services emit
    // domain events (`user.registered`, `payment.confirmed`, …) and the
    // NotificationsListener materialises them into Notification rows.
    // We don't need cross-process delivery — a single Nest instance owns
    // the bus and the writes are committed before any listener runs.
    EventEmitterModule.forRoot({
      wildcard: true, // allow listener globs like `payment.*` later
      delimiter: '.',
      maxListeners: 50,
      verboseMemoryLeak: false,
    }),

    // ─── Rate limiting ──────────────────────────────────────────────────────
    // Three buckets so we can apply different envelopes per endpoint:
    //   short  — anti-burst (30 req / 10 s)  — generous because the
    //            dashboard fires many parallel requests on first paint
    //   medium — normal usage cap (120 req / min)
    //   long   — slow brute-force protection (1000 req / hour)
    // Auth endpoints layer on stricter @Throttle() overrides; file
    // downloads use @SkipThrottle() (already RBAC-gated).
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 10_000, limit: 30 },
      { name: 'medium', ttl: 60_000, limit: 120 },
      { name: 'long', ttl: 60 * 60_000, limit: 1000 },
    ]),

    // ─── Distributed cache (Redis) ──────────────────────────────────────────
    // Backed by @keyv/redis through cache-manager v6. TTLs are set
    // per-call by services; this is just the global store.
    CacheModule.registerAsync({
      isGlobal: true,
      useFactory: () => ({
        stores: [createKeyv(buildRedisUrl())],
        // 5-minute default — most callers override with explicit TTL anyway.
        ttl: 5 * 60_000,
      }),
    }),

    // ─── Static files ─────────────────────────────────────────────────────
    // /uploads/* is served via `app.useStaticAssets(...)` in main.ts —
    // see comments there. We deliberately do NOT mount a second
    // ServeStaticModule here: the previous attempt used
    //   rootPath: join(__dirname, '..', 'uploads')
    // which at runtime resolves to /app/dist/uploads (because the
    // compiled entry-point lives at /app/dist/src/main.js) — a path
    // that does NOT exist. The Docker volume mounts the host uploads
    // dir at /app/uploads, which is what useStaticAssets + process.cwd()
    // resolves to. Two handlers for the same prefix is also a footgun:
    // depending on registration order the wrong one shadows the correct
    // one and every avatar URL returns 404.
    PrismaModule,
    AccessModule,
    CommonModule,
    MailModule,
    AuthModule,
    UsersModule,
    // Doctor inactivity: sweep, ordering policy, reactivation (spec §5).
    DoctorActivityModule,
    DentistProfileModule,
    WorkingHoursModule,
    AppointmentsModule,
    PatientModule,
    OrderModule,
    // Hourly "continue your draft" reminders (3 and 7 days, 2 per draft).
    DraftRemindersModule,
    AlignerDeliveryModule,
    TreatmentPlanModule,
    QuotationModule,
    PackModule,
    PaymentsModule,
    InvoicesModule,
    PaymentsReportModule,
    LoyaltyModule,
    NotificationsModule,
    SupportModule,
    SliderMediaModule,
    DashboardModule,
    ReportsModule,
    StorageModule,
    MediaModule,
    BlogModule,
    CommunityModule,
    // Marketing tags of the public site (Paramètres → Marketing).
    MarketingModule,
    // Lab production: core, practitioner notices, admin desk (one-way
    // graph, see production.module.ts).
    ProductionModule,
    ProductionNotificationsModule,
    ProductionReportsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // ThrottlerGuard runs before every request — auth endpoints layer on
    // @Throttle({...}) for stricter per-route ceilings.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Authentication is DEFAULT-DENY: every route requires a valid JWT
    // unless it opts out with @Public(). Registering the guard globally
    // (instead of per controller) closes the class of bug where a new
    // route is simply forgotten - /auth/change-password shipped unguarded
    // for exactly that reason. Per-route @UseGuards(JwtAuthGuard) is now
    // redundant but harmless; RolesGuard stays per route.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // After JwtAuthGuard (global guards run in this order): an account on a
    // temporary password reaches only the @AllowPendingPasswordChange
    // routes until it chooses its own (403 PASSWORD_CHANGE_REQUIRED).
    { provide: APP_GUARD, useClass: PasswordChangeGuard },
  ],
})
export class AppModule {}

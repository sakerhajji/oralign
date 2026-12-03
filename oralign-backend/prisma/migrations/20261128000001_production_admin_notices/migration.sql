-- Admin notices of the technician's production acts, part 2: the grouped
-- e-mail outbox. The table, its indexes and its foreign key are generated
-- by `prisma migrate diff` (statements unchanged); the partial unique index
-- and the CHECKs at the end are hand-written, Prisma cannot express them
-- (precedents: Payment_clictopay_live_* in
-- 20260920000001_clictopay_hosted_payments, the ProductionNotice CHECKs in
-- 20261125000001_production_module). Purely additive: one new table.

-- CreateTable
CREATE TABLE "ProductionAdminDigest" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "eventIds" TEXT[],
    "status" "ProductionNoticeStatus" NOT NULL DEFAULT 'pending',
    "sentToIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skipReason" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "notBefore" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductionAdminDigest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductionAdminDigest_status_notBefore_idx" ON "ProductionAdminDigest"("status", "notBefore");

-- CreateIndex
CREATE INDEX "ProductionAdminDigest_orderId_idx" ON "ProductionAdminDigest"("orderId");

-- AddForeignKey
ALTER TABLE "ProductionAdminDigest" ADD CONSTRAINT "ProductionAdminDigest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "DentalOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ── Hand-written (Prisma cannot express them) ───────────────────────
-- ONE open (pending) digest per order. The declare transaction appends to
-- it with INSERT … ON CONFLICT ("orderId") WHERE "status" = 'pending'
-- (src/production/production-outbox.ts, appendAdminDigest). The claim moves
-- the row to `sending`, out of this index, so the next act opens a new
-- window; no code path ever puts a row back to `pending`.
CREATE UNIQUE INDEX "ProductionAdminDigest_open_order_key"
  ON "ProductionAdminDigest"("orderId")
  WHERE "status" = 'pending';

ALTER TABLE "ProductionAdminDigest"
  ADD CONSTRAINT "ProductionAdminDigest_attempts_check"
  CHECK ("attempts" >= 0);
-- A digest always reports on at least one event; cardinality(NULL) is NULL,
-- which a CHECK lets through: hence the explicit IS NOT NULL.
ALTER TABLE "ProductionAdminDigest"
  ADD CONSTRAINT "ProductionAdminDigest_eventIds_check"
  CHECK ("eventIds" IS NOT NULL AND cardinality("eventIds") >= 1);
-- Prisma creates scalar lists as nullable columns; every reader expects an array.
ALTER TABLE "ProductionAdminDigest"
  ADD CONSTRAINT "ProductionAdminDigest_sentToIds_check"
  CHECK ("sentToIds" IS NOT NULL);

-- ─────────────────────────────────────────────────────────────────
-- Marketing integrations (Paramètres → Marketing), owner request 2026-12-15
-- ─────────────────────────────────────────────────────────────────
-- One row: the tag IDs the public site loads (Google Tag Manager / Analytics
-- / Ads, Meta, TikTok, OpenAI, LinkedIn, Microsoft, Snapchat, Pinterest, X,
-- Hotjar, Cloudflare) as { provider: { id, enabled } }, and whether the
-- cookie banner gates them. No row = nothing loaded.
--
-- Idempotent (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS "MarketingSettings" (
    "id" TEXT NOT NULL,
    "integrations" JSONB NOT NULL DEFAULT '{}',
    "consentRequired" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingSettings_pkey" PRIMARY KEY ("id")
);

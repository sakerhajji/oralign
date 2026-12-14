'use client';

import { useId, useState } from 'react';
import { ChevronDownIcon, GiftIcon, RefreshCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRate } from '@/lib/billing/format-rate';
import { previewExclusiveSplit } from '@/lib/billing/tax-split';
import { useBillingPublicDefaults } from '@/lib/hooks/use-company-billing';
import { useWelcomeGiftStatus } from '@/lib/hooks/use-welcome-gift';
import { useT } from '@/lib/i18n/lang-context';
import { caseFeeLines, type EstimateLine } from '@/lib/packs/pack-estimate';
import { cn } from '@/lib/utils';
import { formatPrice } from '@/lib/utils/currency';

/**
 * « Étude et forfaits de traitement » at the top of the practitioner's
 * pack page (owner's copy, 2026-12-11): how a case starts (the study),
 * why to attach a cone beam, and what the study costs from the live
 * settings (the fee and the CBCT supplement, HT with their TTC).
 *
 * The dark band, a news ticker (owner's request), says the study is
 * deducted in full from the pack price, CBCT included, even an offered one
 * (owner decision 2026-12-14; the quote does it, backend
 * study-deduction.rules.ts), its second sentence in gold italics.
 *
 * Phone first: the cone-beam reasons fold behind « Pourquoi ? » below
 * `md`; from `lg` the text and the prices sit side by side.
 */
export function StudyOverviewCard() {
  const { t, lang } = useT();
  const titleId = useId();
  const { data: defaults, isPending, isError, isFetching, refetch } = useBillingPublicDefaults();
  const { data: gift } = useWelcomeGiftStatus();

  const rawRate = Number(defaults?.defaultTvaRate);
  const tvaRate = defaults && Number.isFinite(rawRate) && rawRate >= 0 ? rawRate : null;
  const currency = defaults?.defaultCurrency ?? 'TND';
  const fees = caseFeeLines(defaults, tvaRate, previewExclusiveSplit);
  // Loaded with no fee at all (none configured): no price list, no band.
  const showFees = !defaults || fees.study !== null || fees.cbct !== null;

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10"
    >
      <div className={cn('grid gap-4 p-4 sm:p-5', showFees && 'lg:grid-cols-2 lg:gap-x-8')}>
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id={titleId} className="font-heading text-lg leading-snug font-semibold">
            {t('packEstimate.overview.title')}
          </h2>
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
            {t('packEstimate.overview.intro')}
          </p>
          <CbctRecommendation />
        </div>

        {showFees ? (
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {t('packEstimate.overview.studySection')}
              </h3>
              {defaults ? (
                <p className="text-xs text-muted-foreground">
                  {tvaRate !== null
                    ? t('taxBasis.catalogue.pricesHt', { rate: formatRate(tvaRate, lang) })
                    : t('taxBasis.catalogue.pricesHtNoRate')}
                </p>
              ) : null}
            </div>

            {isPending ? (
              <div aria-hidden="true" className="space-y-2">
                <Skeleton className="h-12 rounded-md" />
                <Skeleton className="h-12 rounded-md" />
              </div>
            ) : isError && !defaults ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
                <p role="alert" className="text-sm text-muted-foreground">
                  {t('packEstimate.overview.loadError')}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                  className="pointer-coarse:h-11 pointer-coarse:px-4"
                >
                  <RefreshCwIcon
                    className={cn('size-4', isFetching && 'animate-spin')}
                    aria-hidden="true"
                  />
                  {t('dashboard.packs.retry')}
                </Button>
              </div>
            ) : (
              <dl className="divide-y rounded-lg border">
                {fees.study ? (
                  <FeeRow
                    label={t('packEstimate.overview.studyRow')}
                    hint={t('packEstimate.overview.studyRowHint')}
                    line={fees.study}
                    currency={currency}
                  />
                ) : null}
                {fees.cbct ? (
                  <FeeRow
                    label={t('packEstimate.overview.dicomRow')}
                    hint={t('packEstimate.overview.dicomRowHint')}
                    line={fees.cbct}
                    currency={currency}
                    plus
                  />
                ) : null}
              </dl>
            )}
          </div>
        ) : null}

        {fees.study ? (
          <StudyDeductionTicker className="lg:col-span-2" />
        ) : null}

        {gift?.eligible ? (
          <p className="flex items-start gap-2 rounded-lg border border-emerald-600/25 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-400/25 dark:bg-emerald-950/40 dark:text-emerald-100 lg:col-span-2">
            <GiftIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              {gift.firstCase
                ? t('packEstimate.overview.giftFirst')
                : t('packEstimate.overview.giftNext')}
              {gift.cbctOffered ? <> {t('packEstimate.overview.giftCbct')}</> : null}
            </span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

/**
 * The study deduction as a news ticker: the message scrolls from right to
 * left in a seamless loop (globals.css `.news-ticker`) and pauses under the
 * pointer. Screen readers get the static sentence once (the moving copies
 * are aria-hidden); with reduced motion that static sentence is shown
 * instead of the ticker.
 */
function StudyDeductionTicker({ className }: { className?: string }) {
  const { t } = useT();
  const message = (
    <>
      {t('packEstimate.overview.band')}{' '}
      <em className="text-amber-300 dark:text-amber-700">
        {t('packEstimate.overview.bandEmphasis')}
      </em>
    </>
  );
  return (
    <div
      className={cn(
        'news-ticker overflow-hidden rounded-lg bg-foreground text-base leading-relaxed text-background sm:text-lg',
        'mask-x-from-95% mask-x-to-100% motion-reduce:mask-none',
        className,
      )}
    >
      <p className="sr-only motion-reduce:not-sr-only">
        <span className="block px-4 py-3">{message}</span>
      </p>
      {/* Two identical halves: the track slides by one half, then loops. */}
      <div aria-hidden="true" className="news-ticker-track flex w-max motion-reduce:hidden">
        {[0, 1].map((half) => (
          <div key={half} className="flex shrink-0">
            {[0, 1].map((repeat) => (
              <span
                key={repeat}
                className="flex shrink-0 items-center gap-8 py-3 pe-8 whitespace-nowrap"
              >
                <span>{message}</span>
                <span className="size-1.5 rounded-full bg-amber-300 dark:bg-amber-700" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The cone-beam recommendation (owner's copy): the tag and the lead are
 * always shown; the reasons fold behind « Pourquoi ? » on a phone and
 * are open from `md`.
 */
function CbctRecommendation() {
  const { t } = useT();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-sm bg-primary px-1.5 py-0.5 text-[0.6875rem] leading-none font-semibold tracking-wider text-primary-foreground uppercase">
          {t('packEstimate.overview.recommended')}
        </span>
        <span className="text-sm font-semibold">{t('packEstimate.overview.cbctLead')}</span>
      </p>
      <p
        id={bodyId}
        className={cn(
          'mt-1.5 text-sm leading-relaxed text-muted-foreground',
          !open && 'max-md:hidden',
        )}
      >
        {t('packEstimate.overview.cbctBody')}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        className="-mx-1 mt-0.5 inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
      >
        {open ? t('packEstimate.overview.cbctLess') : t('packEstimate.overview.cbctMore')}
        <ChevronDownIcon
          className={cn('size-4 transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

/** One fee of the study: label and hint, the HT amount and its TTC. */
function FeeRow({
  label,
  hint,
  line,
  currency,
  plus = false,
}: {
  label: string;
  hint: string;
  line: EstimateLine;
  currency: string;
  plus?: boolean;
}) {
  const { t } = useT();
  const signed = (text: string) => (plus ? t('packEstimate.overview.plus', { amount: text }) : text);
  return (
    <div className="flex items-baseline justify-between gap-4 px-3 py-2.5">
      <dt className="min-w-0 text-sm font-semibold">
        {label}
        <span className="block text-xs font-normal text-muted-foreground">{hint}</span>
      </dt>
      <dd className="shrink-0 text-right text-sm font-semibold whitespace-nowrap tabular-nums">
        {signed(t('taxBasis.htAmount', { amount: formatPrice(line.ht, currency) }))}
        {line.ttc !== null ? (
          <span className="block text-xs font-normal text-muted-foreground">
            {signed(t('taxBasis.ttcLine', { amount: formatPrice(line.ttc, currency) }))}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

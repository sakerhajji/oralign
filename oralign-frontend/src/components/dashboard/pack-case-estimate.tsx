'use client';

import { useId, useState } from 'react';
import { ChevronDownIcon, ScanLineIcon } from 'lucide-react';
import type { BillingPublicDefaults } from '@/lib/api/company-billing.service';
import { formatRate } from '@/lib/billing/format-rate';
import { previewExclusiveSplit } from '@/lib/billing/tax-split';
import { useT } from '@/lib/i18n/lang-context';
import {
  caseFeeLines,
  estimatePackCase,
  type EstimateLine,
  type PackCaseEstimate as Estimate,
} from '@/lib/packs/pack-estimate';
import type { AvailablePack } from '@/lib/types';
import { cn } from '@/lib/utils';
import { formatPrice } from '@/lib/utils/currency';

// String.fromCharCode, not a typed escape (memory: oralign-frontend-preview).
const NBSP = String.fromCharCode(0xa0);
/** An amount kept on one line inside running text (« 300,000 TND HT »). */
const unbroken = (text: string) => text.replace(/ /g, NBSP);

interface ArchEstimate {
  key: 'two' | 'single';
  label: string;
  /** Null when the pack does not offer the arch (its price box says so). */
  estimate: Estimate | null;
}

/**
 * « Forfait, étude déduite » under a pack's prices on the practitioner
 * catalogue: for each arch option, what is left to pay on the pack once the
 * study paid on the order is deducted (HT, its TTC underneath), the CBCT
 * supplement deducted too when one is attached, and the sum behind a
 * disclosure (lib/packs/pack-estimate.ts, the same rule as the quote).
 * Stamp duty stays out: it is added to each payment (the caption says so).
 *
 * Nothing renders while the billing defaults are unknown, or when there is
 * nothing to deduct.
 */
export function PackCaseEstimate({
  pack,
  tvaRate,
  defaults,
  archLabels,
}: {
  pack: AvailablePack;
  /** The rate the card prices with (the pack's, else the company's). */
  tvaRate: number | null;
  defaults: BillingPublicDefaults | undefined;
  archLabels: { two: string; single: string };
}) {
  const { t, lang } = useT();
  const titleId = useId();
  const detailsId = useId();
  const [open, setOpen] = useState(false);
  if (!defaults) return null;

  const currency = pack.currency;
  const common = { packCurrency: currency, settings: defaults, tvaRate, split: previewExclusiveSplit };
  const arches: ArchEstimate[] = [
    {
      key: 'two',
      label: archLabels.two,
      estimate: estimatePackCase({
        ...common,
        packHt: pack.priceTwoArches,
        packTtc: pack.priceTwoArchesTtc,
      }),
    },
    {
      key: 'single',
      label: archLabels.single,
      estimate: estimatePackCase({
        ...common,
        packHt: pack.priceSingleArch,
        packTtc: pack.priceSingleArchTtc,
      }),
    },
  ];
  const priced = arches.filter(
    (arch): arch is ArchEstimate & { estimate: Estimate } => arch.estimate !== null,
  );
  if (priced.length === 0) return null;

  const fees = caseFeeLines(defaults, tvaRate, previewExclusiveSplit);
  const money = (amount: number) => formatPrice(amount, currency);
  const ht = (amount: number) => t('taxBasis.htAmount', { amount: money(amount) });
  const ttc = (amount: number) => t('taxBasis.ttcLine', { amount: money(amount) });
  const caption = fees.study
    ? t('packEstimate.card.caption', { study: unbroken(ht(fees.study.ht)) })
    : t('packEstimate.card.captionNoStudy');
  const minus = (text: string) => t('packEstimate.card.minus', { amount: text });
  // The CBCT comes off every arch alike (unless a pack is below the study).
  const cbctHt = priced[0].estimate.withCbct?.cbctHt ?? null;
  return (
    <section
      aria-labelledby={titleId}
      className="overflow-hidden rounded-lg border border-primary/25 bg-primary/[0.04]"
    >
      <div className="px-3 pt-2.5 pb-1">
        <h3 id={titleId} className="text-sm leading-snug font-semibold">
          {t('packEstimate.card.title')}
        </h3>
        <p className="text-xs leading-snug text-muted-foreground">{caption}</p>
      </div>

      <dl className="divide-y divide-primary/10 px-3">
        {/* The arches the pack offers; one it lacks says so in the price box. */}
        {priced.map(({ key, label, estimate }) => (
          <div
            key={key}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right text-base font-semibold whitespace-nowrap tabular-nums">
              {ht(estimate.rest.ht)}
              {estimate.rest.ttc !== null ? (
                <span className="block text-xs font-normal text-muted-foreground">
                  {ttc(estimate.rest.ttc)}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>

      {/* The CBCT supplement, deducted alike for every arch: one optional
          row, its amount kept whole; in a narrow card it wraps under the
          label, like the rows above. */}
      {cbctHt !== null && cbctHt > 0 ? (
        <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-primary/10 px-3 py-2 text-xs leading-snug text-muted-foreground">
          <dt className="flex min-w-0 items-start gap-1.5">
            <ScanLineIcon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {t('packEstimate.card.cbctIf')}
          </dt>
          <dd className="shrink-0 text-right whitespace-nowrap tabular-nums">
            {minus(ht(cbctHt))}
          </dd>
        </dl>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 border-t border-primary/10 px-3 py-2 text-left text-xs font-semibold text-primary transition-colors outline-none hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11 pointer-coarse:text-sm"
      >
        {open ? t('packEstimate.card.detailsHide') : t('packEstimate.card.detailsShow')}
        <ChevronDownIcon
          className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      <div
        id={detailsId}
        hidden={!open}
        className="space-y-3 border-t border-primary/10 bg-card/60 px-3 pt-2.5 pb-3"
      >
        {priced.map(({ key, label, estimate }) => (
          <EstimateDetail
            key={key}
            label={label}
            estimate={estimate}
            rateLabel={
              tvaRate !== null ? t('taxBasis.tvaLine', { rate: formatRate(tvaRate, lang) }) : null
            }
            money={money}
            ht={ht}
            minus={minus}
          />
        ))}
      </div>
    </section>
  );
}

/** One arch: the pack, the study deducted, what is left (HT, TVA, TTC), then with a CBCT. */
function EstimateDetail({
  label,
  estimate,
  rateLabel,
  money,
  ht,
  minus,
}: {
  label: string;
  estimate: Estimate;
  rateLabel: string | null;
  money: (amount: number) => string;
  ht: (amount: number) => string;
  minus: (text: string) => string;
}) {
  const { t } = useT();
  const leftToPay = (rest: EstimateLine) => (rest.ttc !== null ? money(rest.ttc) : ht(rest.ht));
  const { rest, withCbct } = estimate;

  return (
    <div>
      <p className="text-[0.6875rem] font-semibold tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <dl className="mt-1 space-y-0.5 text-xs">
        <DetailRow label={t('packEstimate.card.linePack')} value={ht(estimate.pack.ht)} />
        {estimate.studyHt > 0 ? (
          <DetailRow
            label={t('packEstimate.card.lineStudy')}
            value={minus(ht(estimate.studyHt))}
          />
        ) : null}
        <DetailRow label={t('packEstimate.card.lineRest')} value={ht(rest.ht)} />
        {rateLabel !== null && rest.tva !== null ? (
          <DetailRow label={rateLabel} value={money(rest.tva)} />
        ) : null}
        <DetailRow label={t('packEstimate.card.lineTotal')} value={leftToPay(rest)} strong />
        {withCbct && withCbct.cbctHt > 0 ? (
          <>
            <DetailRow
              label={t('packEstimate.card.lineCbct')}
              value={minus(ht(withCbct.cbctHt))}
              muted
            />
            <DetailRow
              label={t('packEstimate.card.lineTotalCbct')}
              value={leftToPay(withCbct.rest)}
              muted
            />
          </>
        ) : null}
      </dl>
    </div>
  );
}

function DetailRow({
  label,
  value,
  strong = false,
  muted = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-3',
        strong && 'mt-1 border-t pt-1 font-semibold',
        muted && 'text-muted-foreground',
      )}
    >
      <dt className="min-w-0">{label}</dt>
      <dd className="shrink-0 text-right whitespace-nowrap tabular-nums">{value}</dd>
    </div>
  );
}

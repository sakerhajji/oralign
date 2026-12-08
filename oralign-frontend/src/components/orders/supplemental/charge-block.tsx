'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileText, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatRate } from '@/lib/billing/format-rate';
import { useT } from '@/lib/i18n/lang-context';
import type { ChargeStatus, SupplementalOrderView } from '@/lib/types';
import { cn } from '@/lib/utils';
import { formatBusinessDay } from '@/lib/utils/business-day';
import { formatPrice } from '@/lib/utils/currency';
import { SupplementalChargeDialog } from './supplemental-charge-dialog';

// 44 px narrow, 36 px desktop, 48 px touch.
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';

const STATUS_TONE: Record<ChargeStatus, string> = {
  needs_amount:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300',
  quoted: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300',
  payable:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300',
  refused: 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300',
  awaiting: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300',
  paid: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300',
};

/**
 * What a paid supplemental request charges, on its card (frontend-reconcile
 * §5.4): the server's figures only — the snapshot once paid or declared,
 * the live HT + TVA otherwise; a figure the server does not know (a charge
 * settled before prices were HT) hides its row. Informational: the
 * practitioner pays from the banner above the tabs, and an admin sets a
 * missing price there too; only « Modifier le montant » lives here.
 */
export function ChargeBlock({ view }: { view: SupplementalOrderView }) {
  const { t, lang } = useT();
  const [editing, setEditing] = useState(false);
  const charge = view.request.charge ?? null;
  if (!charge) return null;

  const { status, currency } = charge;
  const money = (value: number) => formatPrice(value, currency);
  const stored = status === 'paid' || status === 'awaiting';
  const statusLabel =
    status === 'paid'
      ? charge.paidAt
        ? t('supplemental.charge.status.paid', { date: formatBusinessDay(charge.paidAt, lang) })
        : t('supplemental.charge.status.paidNoDate')
      : t(`supplemental.charge.status.${status}`);
  const canEdit = !!view.permissions.canSetCharge && (status === 'payable' || status === 'refused');
  const note = view.request.chargeNote?.trim() || null;

  const rows: Array<{ key: string; label: string; value: string; strong?: boolean }> = [];
  if (charge.ht !== null) rows.push({ key: 'ht', label: t('supplemental.charge.ht'), value: money(charge.ht) });
  if (charge.tva !== null && charge.tvaRate !== null) {
    rows.push({
      key: 'tva',
      label: t('supplemental.charge.tva', { rate: formatRate(charge.tvaRate, lang) }),
      value: money(charge.tva),
    });
  }
  if (charge.ttc !== null) {
    rows.push({ key: 'ttc', label: t('supplemental.charge.ttc'), value: money(charge.ttc), strong: true });
  }
  if (stored) {
    if (charge.stamp !== null && charge.stamp > 0) {
      rows.push({ key: 'stamp', label: t('supplemental.charge.stamp'), value: `+ ${money(charge.stamp)}` });
    }
    if (charge.withholding !== null && charge.withholding > 0) {
      rows.push({
        key: 'withholding',
        label: t('supplemental.charge.withholding'),
        value: `− ${money(charge.withholding)}`,
      });
    }
    if (charge.cash !== null) {
      rows.push({
        key: 'cash',
        label: t(status === 'paid' ? 'supplemental.charge.cashPaid' : 'supplemental.charge.cashDeclared'),
        value: money(charge.cash),
        strong: true,
      });
    }
  }

  // The line under the figures: what happens next, and where.
  const statusLine =
    status === 'quoted'
      ? t('supplemental.charge.quotedHint')
      : status === 'needs_amount'
        ? view.permissions.canSetCharge
          ? t('supplemental.charge.setFromBanner')
          : t('supplemental.charge.waitingAmount')
        : (status === 'payable' || status === 'refused') && view.permissions.canPayCharge
          ? t('supplemental.charge.payFromBanner')
          : null;
  const stampNote =
    (status === 'payable' || status === 'refused') && charge.stamp !== null && charge.stamp > 0
      ? t('supplemental.charge.stampNote', { stamp: money(charge.stamp) })
      : null;

  return (
    <section className="space-y-3 rounded-lg border p-3 sm:p-4" aria-labelledby="supplemental-charge-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="supplemental-charge-title" className="text-sm font-semibold">
          {t('supplemental.charge.title')}
        </h3>
        <Badge variant="outline" className={cn('whitespace-nowrap border text-[11px]', STATUS_TONE[status])}>
          {statusLabel}
        </Badge>
      </div>

      {rows.length > 0 && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          {rows.map((row) => (
            <div key={row.key} className="contents">
              <dt className={cn('min-w-0 text-muted-foreground', row.strong && 'font-semibold text-foreground')}>
                {row.label}
              </dt>
              <dd className={cn('whitespace-nowrap text-end tabular-nums', row.strong && 'font-semibold')}>
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {stampNote && <p className="text-xs tabular-nums text-muted-foreground">{stampNote}</p>}

      {note && (
        <p className="break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">{note}</p>
      )}

      {statusLine && <p className="text-sm text-muted-foreground">{statusLine}</p>}

      {(status === 'quoted' || canEdit) && (
        <div className="flex flex-wrap gap-2">
          {status === 'quoted' && (
            <Button asChild variant="outline" className={cn(TAP, 'gap-2')}>
              <Link href={`/dashboard/orders/${view.order.id}?tab=quote`}>
                <FileText className="h-4 w-4" aria-hidden />
                {t('supplemental.charge.viewQuote')}
              </Link>
            </Button>
          )}
          {canEdit && (
            <Button type="button" variant="outline" className={cn(TAP, 'gap-2')} onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" aria-hidden />
              {t('supplemental.charge.edit')}
            </Button>
          )}
        </div>
      )}

      {canEdit && <SupplementalChargeDialog view={view} open={editing} onOpenChange={setEditing} />}
    </section>
  );
}

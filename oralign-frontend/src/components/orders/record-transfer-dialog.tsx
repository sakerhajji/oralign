'use client';

import { useState } from 'react';
import { Info, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  RecordTransferFields,
  useRecordTransferDraft,
} from '@/components/payments/record-transfer-fields';
import {
  PriceIncludesTaxNote,
  WithholdingChoice,
  type QuoteTaxRates,
} from '@/components/payments/withholding';
import { useRecordBankTransfer } from '@/lib/hooks/use-payments';
import { previewInstallmentCharges } from '@/lib/billing/tax-split';
import { useT } from '@/lib/i18n/lang-context';
import { installmentTransferOf, isTransferInFlight } from '@/lib/payments/transfer-state';
import { cn } from '@/lib/utils';
import { formatPrice } from '@/lib/utils/currency';
import type { Quotation, QuoteInstallment } from '@/lib/types';

/** 48 px under a finger, compact with a mouse. */
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';
/**
 * TAP's heights as minimums: the submit (« Enregistrer le virement ·
 * 1 500,000 TND », plus the spinner while saving) wraps onto a second line
 * on a 320 px phone or with large text instead of spilling out of the
 * button. Not merged with TAP: sm:h-9 and pointer-coarse:h-12 would survive
 * and clip the second line.
 */
const TAP_WRAP =
  'h-auto min-h-11 whitespace-normal py-2 text-center leading-tight sm:min-h-9 pointer-coarse:min-h-12';

/**
 * « Saisir un virement » on a pack installment (admin plan, desktop row
 * and phone card): the admin records a transfer the doctor made, already
 * seen on the statement. The receipt (or a note), the bank reference, the
 * transfer date and the retenue choice; the installment is paid at once
 * (batch released, invoice issued, the doctor told as for a confirmed
 * transfer). A declaration still awaiting is superseded: said up front.
 *
 * The parent remounts it per installment (`key`), so each opening starts
 * from a fresh draft. Closing is refused while the record is in flight.
 */
export function RecordTransferDialog({
  target,
  quote,
  rates,
  onClose,
}: {
  target: QuoteInstallment | null;
  quote: Quotation;
  rates: QuoteTaxRates;
  onClose: () => void;
}) {
  const { t } = useT();
  const record = useRecordBankTransfer();
  // Never dated before the quote existed (it comes after its order).
  const form = useRecordTransferDraft({ subject: 'installment', notBefore: quote.createdAt });
  const [applyWithholding, setApplyWithholding] = useState(false);
  const apply = rates.withholdingRate > 0 && applyWithholding;
  const charge = previewInstallmentCharges(
    [target?.amount],
    rates.stampDuty,
    rates.withholdingRate,
    apply,
  );
  const { state } = target
    ? installmentTransferOf(target)
    : { state: null };
  const supersedes = isTransferInFlight(state);
  const busy = record.isPending;

  const submit = () => {
    if (!target || busy) return;
    const request = form.begin();
    if (!request) return;
    record.mutate(
      {
        quotationId: quote.id,
        installmentId: target.id,
        installmentNumber: target.installmentNumber,
        orderId: quote.orderId,
        applyWithholding: apply,
        // The cash the admin was shown: a stale figure (the quote
        // re-priced meanwhile) is refused with a 409 and the hook reloads
        // the quote.
        expectedCash: charge.cash,
        ...request,
      },
      {
        onSuccess: () => {
          form.succeed();
          onClose();
        },
        onError: form.fail,
        onSettled: form.settle,
      },
    );
  };

  return (
    <Dialog
      open={!!target}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      {/* Wide on purpose: DialogContent caps at sm:max-w-sm otherwise. */}
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl lg:max-w-2xl">
        <DialogHeader className="shrink-0 gap-1 border-b py-4 pr-12 pl-5 text-left sm:pl-6">
          <DialogTitle className="text-base leading-snug font-semibold sm:text-lg">
            {t('transfers.record.title')}
          </DialogTitle>
          {/* The facts only; what saving does is the body's last line. */}
          <DialogDescription className="text-sm text-muted-foreground tabular-nums">
            {t('transfers.record.metaInstallment', {
              n: target?.installmentNumber ?? '',
              amount: formatPrice(Number(target?.amount ?? 0), quote.currency),
            })}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-1 flex-col"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-4 sm:gap-4 sm:px-6">
            {supersedes ? (
              <p
                role="note"
                className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200"
              >
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{t('transfers.record.supersedes')}</span>
              </p>
            ) : null}
            <div className="grid gap-2">
              <WithholdingChoice
                rate={rates.withholdingRate}
                checked={applyWithholding}
                onCheckedChange={setApplyWithholding}
                charge={charge}
                currency={quote.currency}
                disabled={busy}
                audience="admin"
                netLabel={t('transfers.record.received')}
              />
              <PriceIncludesTaxNote
                tvaRate={rates.tvaRate}
                stamp={rates.stampDuty}
                currency={quote.currency}
              />
            </div>
            <RecordTransferFields
              {...form.fields}
              disabled={busy}
              uploading={busy}
              onRetry={submit}
            />
            <p className="text-sm text-muted-foreground">
              {t('transfers.record.effectInstallment')}
            </p>
          </div>
          <DialogFooter className="mx-0 mb-0 shrink-0 gap-2 px-5 py-4 sm:px-6">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={busy}
              className={cn(TAP, 'text-muted-foreground hover:text-foreground')}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={busy || !rates.ready}
              aria-busy={busy || undefined}
              className={cn(TAP_WRAP, 'tabular-nums')}
            >
              {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
              {/* No-break space before « TND »: a wrapped label never
                  leaves the unit alone on its line. */}
              {t('transfers.record.submit', {
                amount: formatPrice(charge.cash, quote.currency).replace(/ /g, '\u00a0'),
              })}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { TextAreaField } from '@/components/orders/wizard';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useBillingPublicDefaults } from '@/lib/hooks/use-company-billing';
import {
  useReviewSupplementalOrder,
  useSupplementalEligibility,
} from '@/lib/hooks/use-supplemental-orders';
import { useT } from '@/lib/i18n/lang-context';
import {
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  type SupplementalKind,
  type SupplementalOrderView,
  type SupplementalReviewDecision,
} from '@/lib/types';
import { ChargeAmountField, parseChargeAmount } from './charge-amount-field';
import { CoverageExplanation } from './coverage-explanation';
import { OptionGroup } from './option-group';
import { APPROVAL_COVERAGE, TEXT_LIMITS } from './supplemental-constants';
import { chargeAmountInput, chargePicks } from './supplemental-charge-picks';

const REASON_ID = 'supplemental-review-reason';

/**
 * Admin decision on a pending request: coverage (approve) or reason
 * (reject). Approving as chargeable also prices the request: an HT amount
 * prefilled from the billing settings tariffs, TVA added at payment.
 */
export function ReviewDecisionDialog({
  view,
  kind,
  decision,
  onClose,
}: {
  view: SupplementalOrderView;
  kind: SupplementalKind;
  /** The decision being taken; `null` keeps the dialog closed. */
  decision: SupplementalReviewDecision | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={decision !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Never taller than the screen (header + scrolling body + footer):
          a short phone keeps the title, the close button and « Annuler »
          in view. */}
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] flex-col sm:max-w-lg">
        {/* Mounted per opening, so its choices start fresh each time. */}
        {decision && <DecisionForm view={view} kind={kind} decision={decision} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function DecisionForm({
  view,
  kind,
  decision,
  onClose,
}: {
  view: SupplementalOrderView;
  kind: SupplementalKind;
  decision: SupplementalReviewDecision;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const review = useReviewSupplementalOrder();
  const allowance = useSupplementalEligibility(view.parentOrder.id).data?.requests[kind];
  const { data: defaults } = useBillingPublicDefaults();
  const approving = decision === SupplementalReviewStatus.APPROVED;
  const choices = APPROVAL_COVERAGE[kind];
  const current = view.request.coverageStatus;
  const [coverage, setCoverage] = useState<SupplementalCoverageStatus | null>(
    choices.includes(current) ? current : choices.length === 1 ? choices[0] : null,
  );
  const [reason, setReason] = useState('');
  const reasonMissing = !approving && reason.trim().length === 0;

  // The price of a chargeable approval. `typed` null = untouched: the first
  // pick prefills the field (once the tariffs load), and switching the
  // coverage back to chargeable prefills it again.
  const chargeable = approving && coverage === SupplementalCoverageStatus.CHARGEABLE;
  const picks = useMemo(
    () =>
      chargePicks(
        { kind: view.order.orderType, order: view.order, request: view.request },
        defaults ?? {},
      ),
    [defaults, view.order, view.request],
  );
  const [typed, setTyped] = useState<string | null>(null);
  const amount = typed ?? (picks[0] ? chargeAmountInput(picks[0].amount, lang) : '');
  const [note, setNote] = useState('');
  const chargeHt = chargeable ? parseChargeAmount(amount) : null;
  const chargeMissing = chargeable && chargeHt === null;

  const chooseCoverage = (next: SupplementalCoverageStatus) => {
    if (next === SupplementalCoverageStatus.CHARGEABLE && coverage !== next) setTyped(null);
    setCoverage(next);
  };

  const confirm = () =>
    review.mutate(
      {
        requestId: view.order.id,
        parentOrderId: view.parentOrder.id,
        patientId: view.order.patientId,
        data: {
          decision,
          coverageStatus: approving ? (coverage ?? undefined) : undefined,
          reason: reason.trim() || undefined,
          // Only a chargeable approval carries a price (400 otherwise).
          ...(chargeable && chargeHt !== null
            ? { chargeHt, chargeNote: note.trim() || undefined }
            : {}),
        },
      },
      { onSuccess: onClose },
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t(`supplemental.review.${approving ? 'approveTitle' : 'rejectTitle'}`)}</DialogTitle>
        <DialogDescription>
          {t(`supplemental.review.${approving ? 'approveDescription' : 'rejectDescription'}`, {
            code: view.order.orderCode,
          })}
        </DialogDescription>
      </DialogHeader>

      {/* Takes the height left between the header and the footer and
          scrolls inside it on a short phone screen. */}
      <div className="-mx-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-1">
        <CoverageExplanation
          status={current}
          reason={view.request.coverageReason}
          correctionNumber={allowance?.correctionNumber ?? null}
          includedRemaining={allowance?.includedRemaining ?? null}
        />
        {approving && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">{t('supplemental.review.coverageLegend')}</p>
            <OptionGroup
              group="coverage"
              layout="pair"
              options={choices}
              value={coverage}
              onChange={chooseCoverage}
              ariaLabel={t('supplemental.review.coverageLegend')}
            />
          </div>
        )}
        {chargeable && (
          <ChargeAmountField
            id="supplemental-review-charge"
            picks={picks}
            amount={amount}
            onAmountChange={setTyped}
            note={note}
            onNoteChange={setNote}
            tvaRate={defaults ? Number(defaults.defaultTvaRate ?? 0) || 0 : null}
            stamp={defaults ? Number(defaults.stampDuty ?? 0) || 0 : null}
            currency={defaults?.defaultCurrency ?? 'TND'}
            disabled={review.isPending}
          />
        )}
        <TextAreaField
          id={REASON_ID}
          compact
          label={t(`supplemental.review.${approving ? 'reasonOptional' : 'reasonRequired'}`)}
          value={reason}
          onChange={setReason}
          maxLength={TEXT_LIMITS.reviewReason}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" className="h-11" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button
          type="button"
          className="h-11"
          variant={approving ? 'default' : 'destructive'}
          disabled={review.isPending || reasonMissing || (approving && coverage === null) || chargeMissing}
          onClick={confirm}
        >
          {review.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          ) : approving ? (
            <Check className="mr-2 h-4 w-4" aria-hidden />
          ) : (
            <X className="mr-2 h-4 w-4" aria-hidden />
          )}
          {t(`supplemental.actions.${approving ? 'approve' : 'reject'}`)}
        </Button>
      </DialogFooter>
    </>
  );
}

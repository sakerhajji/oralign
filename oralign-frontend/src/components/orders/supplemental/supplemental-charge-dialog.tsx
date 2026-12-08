'use client';

import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { classifyApiError } from '@/lib/api/error';
import { useBillingPublicDefaults } from '@/lib/hooks/use-company-billing';
import { useSetSupplementalCharge } from '@/lib/hooks/use-supplemental-orders';
import { useT } from '@/lib/i18n/lang-context';
import type { SupplementalOrderView } from '@/lib/types';
import { ChargeAmountField, parseChargeAmount } from './charge-amount-field';
import { chargeAmountInput, chargePicks } from './supplemental-charge-picks';

// 44 px narrow, 36 px desktop, 48 px touch.
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';

/**
 * Admin: sets (needs_amount, from the child's banner) or changes (payable
 * or refused, from the request card) a paid request's HT price. The
 * practitioner then pays it, TVA and stamp added, from the child's banner.
 * A refusal (409: paid or awaiting meanwhile, a quote, a card payment
 * open) is toasted with its domain copy and closes the dialog on the
 * refreshed request.
 */
export function SupplementalChargeDialog({
  view,
  open,
  onOpenChange,
}: {
  view: SupplementalOrderView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Never taller than the screen: the body scrolls between the
          header and the footer on a short phone. */}
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] flex-col sm:max-w-lg">
        {/* Mounted per opening, so it starts from the stored price. */}
        {open && <ChargeForm view={view} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ChargeForm({ view, onClose }: { view: SupplementalOrderView; onClose: () => void }) {
  const { t, lang } = useT();
  const setCharge = useSetSupplementalCharge();
  const { data: defaults } = useBillingPublicDefaults();
  const stored = view.request.chargeHt ?? null;
  const editing = stored !== null;

  const picks = useMemo(
    () =>
      chargePicks(
        { kind: view.order.orderType, order: view.order, request: view.request },
        defaults ?? {},
      ),
    [defaults, view.order, view.request],
  );
  // null = untouched: the stored price, else the first pick (once the
  // tariffs load), prefills the field.
  const [typed, setTyped] = useState<string | null>(null);
  const prefill = stored ?? picks[0]?.amount ?? null;
  const amount = typed ?? (prefill !== null ? chargeAmountInput(prefill, lang) : '');
  const [note, setNote] = useState(view.request.chargeNote ?? '');
  const chargeHt = parseChargeAmount(amount);

  const save = () => {
    if (chargeHt === null) return;
    setCharge.mutate(
      {
        requestId: view.order.id,
        parentOrderId: view.parentOrder.id,
        patientId: view.order.patientId,
        data: { chargeHt, chargeNote: note.trim() || null },
      },
      {
        onSuccess: onClose,
        // The request moved meanwhile: the toast says why, the card and
        // the banner show where it stands now.
        onError: (error) => {
          if (classifyApiError(error).status === 409) onClose();
        },
      },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t(`supplemental.charge.${editing ? 'editTitle' : 'setTitle'}`)}</DialogTitle>
        <DialogDescription>
          {t('supplemental.charge.dialogDescription', { code: view.order.orderCode })}
        </DialogDescription>
      </DialogHeader>

      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-1">
        <ChargeAmountField
          id="supplemental-charge"
          picks={picks}
          amount={amount}
          onAmountChange={setTyped}
          note={note}
          onNoteChange={setNote}
          tvaRate={defaults ? Number(defaults.defaultTvaRate ?? 0) || 0 : null}
          stamp={defaults ? Number(defaults.stampDuty ?? 0) || 0 : null}
          currency={defaults?.defaultCurrency ?? 'TND'}
          disabled={setCharge.isPending}
        />
      </div>

      <DialogFooter className="flex-wrap">
        <Button type="button" variant="outline" className={TAP} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button
          type="button"
          className={TAP}
          disabled={setCharge.isPending || chargeHt === null}
          onClick={save}
        >
          {setCharge.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          {t('supplemental.charge.save')}
        </Button>
      </DialogFooter>
    </>
  );
}

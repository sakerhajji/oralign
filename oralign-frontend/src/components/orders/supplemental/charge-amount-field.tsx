'use client';

import { TextAreaField } from '@/components/orders/wizard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_CHARGE_HT, parseChargeHt } from '@/lib/billing/billing-settings-rules';
import { formatRate } from '@/lib/billing/format-rate';
import { previewExclusiveSplit } from '@/lib/billing/tax-split';
import { useT } from '@/lib/i18n/lang-context';
import { cn } from '@/lib/utils';
import { formatAmount } from '@/lib/utils/currency';
import {
  chargeAmountInput,
  holdsChargePick,
  sameChargeAmount,
  type ChargePick,
} from './supplemental-charge-picks';

/** Server limit of the price note (DTO @MaxLength(500)). */
export const CHARGE_NOTE_MAX = 500;

/**
 * The HT price typed in the field, or null when it is not a valid charge:
 * a decimal with at most 3 decimals (comma or point), strictly above 0 (a
 * chargeable request is never free: « incluse » covers free work) and at
 * most MAX_CHARGE_HT (its TTC and stamp must fit the payment columns).
 */
export function parseChargeAmount(raw: string): number | null {
  return parseChargeHt(raw);
}

/**
 * A pick wraps inside the 311 px body of a phone dialog: the ui Button base
 * is `whitespace-nowrap shrink-0`, so the label is allowed to break and the
 * button to grow in height (44 px at least on a phone, 48 under a finger).
 */
const PICK_CLASS =
  'h-auto min-h-11 max-w-full shrink flex-col items-start gap-0.5 whitespace-normal py-2 text-start leading-tight sm:min-h-9 pointer-coarse:min-h-12';

/**
 * The admin's HT price for a paid supplemental request (review dialog and
 * « Définir le montant »), phone first (frontend-reconcile §5.1):
 *
 *   quick picks from the billing settings tariffs (`aria-pressed` on the
 *   one the field holds), the HT field, a live preview of what the
 *   practitioner will pay (« 360,000 HT + TVA 19 % (68,400) = 428,400 TTC ·
 *   + timbre 1,000 au paiement », the server's per-component rounding), and
 *   an optional note for the practitioner.
 *
 * Controlled: the parent owns `amount` (the text typed) and `note`.
 */
export function ChargeAmountField({
  id,
  picks,
  amount,
  onAmountChange,
  note,
  onNoteChange,
  tvaRate,
  stamp,
  currency,
  disabled = false,
}: {
  /** Prefix of the control ids (one field per dialog). */
  id: string;
  picks: readonly ChargePick[];
  amount: string;
  onAmountChange: (value: string) => void;
  note: string;
  onNoteChange: (value: string) => void;
  /** The live TVA rate; null hides the preview until it is known. */
  tvaRate: number | null;
  /** The droit de timbre added at payment; 0 or null leaves it out. */
  stamp: number | null;
  currency: string;
  disabled?: boolean;
}) {
  const { t, lang } = useT();
  const amountId = `${id}-amount`;
  const hintId = `${id}-amount-hint`;
  const errorId = `${id}-amount-error`;
  const previewId = `${id}-amount-preview`;
  const parsed = parseChargeAmount(amount);
  const invalid = amount.trim() !== '' && parsed === null;
  // « Prérempli depuis les tarifs… » only while the field holds a pick's
  // amount (the pick shown pressed): never under a stored price or a
  // custom amount, which did not come from the tariffs.
  const showHint = !invalid && holdsChargePick(parsed, picks);

  const preview =
    parsed !== null && tvaRate !== null
      ? (() => {
          const split = previewExclusiveSplit(parsed, tvaRate);
          const vars = {
            ht: formatAmount(split.ht),
            rate: formatRate(tvaRate, lang),
            tva: formatAmount(split.tva),
            ttc: formatAmount(split.ttc),
            stamp: formatAmount(stamp ?? 0),
          };
          return (stamp ?? 0) > 0
            ? t('supplemental.charge.preview', vars)
            : t('supplemental.charge.previewNoStamp', vars);
        })()
      : null;

  return (
    <div className="space-y-3">
      {picks.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{t('supplemental.charge.picksLabel')}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('supplemental.charge.picksLabel')}>
            {picks.map((pick) => {
              const pressed = sameChargeAmount(parsed, pick.amount);
              return (
                <Button
                  key={pick.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  aria-pressed={pressed}
                  className={cn(PICK_CLASS, pressed && 'border-primary bg-primary/5 ring-1 ring-primary/40')}
                  onClick={() => onAmountChange(chargeAmountInput(pick.amount, lang))}
                >
                  <span className="text-sm">{t(pick.labelKey, pick.vars)}</span>
                  <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {t('supplemental.charge.pickAmount', { amount: formatAmount(pick.amount) })}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor={amountId}>{t('supplemental.charge.amountLabel', { currency })}</Label>
        <Input
          id={amountId}
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          disabled={disabled}
          onChange={(event) => onAmountChange(event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [invalid ? errorId : null, showHint ? hintId : null, preview ? previewId : null]
              .filter(Boolean)
              .join(' ') || undefined
          }
          className="h-11 text-base tabular-nums md:text-sm"
        />
        {invalid ? (
          <p id={errorId} className="text-sm text-destructive">
            {t('supplemental.charge.amountInvalid', {
              max: formatAmount(MAX_CHARGE_HT, { fractionDigits: 0 }),
            })}
          </p>
        ) : showHint ? (
          <p id={hintId} className="text-xs text-muted-foreground">
            {t('supplemental.charge.amountHint')}
          </p>
        ) : null}
        <p id={previewId} className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
          {preview}
        </p>
      </div>

      <TextAreaField
        id={`${id}-note`}
        compact
        label={t('supplemental.charge.noteLabel')}
        value={note}
        onChange={onNoteChange}
        maxLength={CHARGE_NOTE_MAX}
        disabled={disabled}
      />
    </div>
  );
}

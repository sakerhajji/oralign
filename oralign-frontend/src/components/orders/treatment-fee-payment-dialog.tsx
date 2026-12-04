'use client';

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  FilePen,
  Landmark,
  Info,
  Loader2,
  ReceiptText,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  formatRate,
  isWithholdingChoiceConflict,
  PriceIncludesTaxNote,
  useQuoteTaxRates,
  WithholdingChoice,
} from '@/components/payments/withholding';
import { previewExclusiveComponents, previewPaymentCharge } from '@/lib/billing/tax-split';
import { cn } from '@/lib/utils';
import { formatPrice } from '@/lib/utils/currency';
import { useT } from '@/lib/i18n/lang-context';
import { hasUsableBankTransferDetails } from '@/lib/payments/bank-transfer';
import {
  BankTransferInstructions,
  transferBeneficiary,
} from '@/components/payments/bank-transfer-instructions';
import { ReceiptPicker, type PreparedReceipt } from '@/components/payments/receipt-picker';
import {
  RecordTransferFields,
  useRecordTransferDraft,
} from '@/components/payments/record-transfer-fields';
import {
  receiptErrorOf,
  useBillingPublicDefaults,
  useCreateTreatmentFeeCardSession,
  usePayTreatmentFee,
  useRecordTreatmentFeeTransfer,
  useUploadTreatmentFeeProof,
} from '@/lib/hooks';
import { newIdempotencyKey } from '@/lib/payments/idempotency';
import type { ReceiptErrorView } from '@/lib/payments/receipt-errors';
import {
  isTransferInFlight,
  refusalReasonOf,
  treatmentFeeTransferState,
} from '@/lib/payments/transfer-state';
import { formatBusinessDay } from '@/lib/utils/business-day';
import type { DentalOrder } from '@/lib/types';

export type MethodKey = 'card' | 'bank_transfer' | 'record_transfer' | 'cash' | 'cheque';

/** 44 px on a narrow screen, 48 px under a finger, compact with a mouse. */
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';

/**
 * Why the dialog opens: a first payment; a new receipt for a transfer
 * still awaiting confirmation (`replace`: bank transfer only, the server
 * supersedes the old declaration); a payment after a refused transfer
 * (`resubmit`: the refusal reason on top, every method).
 */
export type FeeDialogMode = 'pay' | 'replace' | 'resubmit';

interface MethodConfig {
  key: MethodKey;
  icon: typeof CreditCard;
  adminOnly?: boolean;
  /** Its copy, when not under `feeUi.methods.<key>`. */
  copy?: { label: string; description: string };
}

/** The dictionary keys of a method's label and description. */
const methodCopy = (method: MethodConfig) =>
  method.copy ?? {
    label: `feeUi.methods.${method.key}.label`,
    description: `feeUi.methods.${method.key}.description`,
  };

/**
 * The options visible inside the dialog. Order matches the user
 * spec: Bank transfer → Card → Cash → Cheque. Cash and cheque are
 * admin-only and are filtered out for the doctor view because they are
 * collected in-clinic and recorded by the admin.
 *
 * Labels + descriptions live in the dictionary under
 * `feeUi.methods.<key>` and are resolved with t() at render time
 * (module scope can't call hooks).
 */
const METHODS: MethodConfig[] = [
  { key: 'bank_transfer', icon: Landmark },
  // An admin records a transfer already on the statement: paid at once.
  // A statement, not a "verified" badge.
  {
    key: 'record_transfer',
    icon: ReceiptText,
    adminOnly: true,
    copy: {
      label: 'transfers.record.method.label',
      description: 'transfers.record.method.description',
    },
  },
  { key: 'card', icon: CreditCard },
  { key: 'cash', icon: Banknote, adminOnly: true },
  { key: 'cheque', icon: FilePen, adminOnly: true },
];

/** a + b - c in millimes, so 99.9 + 1.1 never prints 100.99999. */
const addMoney = (a: number, b: number, minus = 0) =>
  (Math.round(a * 1000) + Math.round(b * 1000) - Math.round(minus * 1000)) / 1000;

/**
 * Treatment-fee payment dialog.
 *
 * UX flow:
 *  1. Order is submitted → parent surfaces this dialog
 *  2. User picks one of the three method tiles
 *  3a. Card / Cash → single "Confirm" button → backend stamps paidAt
 *  3b. Bank transfer → the bank details, then the receipt (ReceiptPicker:
 *     camera on a phone, file, compression, preview, progress, inline
 *     errors with a retry). Sending it declares the transfer
 *     (`awaiting_confirmation`); the lab confirms or refuses it.
 *
 * Closing rules:
 *  • Card / Cash success → dialog closes automatically.
 *  • Bank transfer receipt upload → dialog closes; the order banner
 *    keeps the user informed that admin confirmation is pending.
 *  • Esc / overlay click → closes only when no request is in flight.
 *
 * The parent remounts it per opening (`key`) so `mode` / `initialMethod`
 * seed fresh state.
 */
export function TreatmentFeePaymentDialog({
  open,
  onOpenChange,
  order,
  isAdmin,
  onPaid,
  mode = 'pay',
  initialMethod,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  order: DentalOrder;
  /** Drives whether the Cash tile is shown — it's admin-only. */
  isAdmin: boolean;
  /** Fired after a terminal success so the parent can navigate. */
  onPaid?: () => void;
  mode?: FeeDialogMode;
  /** The method picked on opening (e.g. bank transfer for « Envoyer un nouveau reçu »). */
  initialMethod?: MethodKey;
}) {
  const { t, lang } = useT();
  // Doctor-safe defaults endpoint. The previous version called
  // `useCompanyBilling()` which hits `/admin/company-billing-settings`
  // and returned 403 for dentists, so the modal silently showed 0
  // TND. The dedicated `/company-billing-settings/public-defaults`
  // route returns only the two fields we need (fee + currency) and
  // is callable by dentist + admin.
  const { data: defaults, isLoading: defaultsLoading } =
    useBillingPublicDefaults();
  // The retenue rule in force (spec §4): rate 0 while it is switched off,
  // and the stamp; the threshold is applied by WithholdingChoice.
  const rates = useQuoteTaxRates(null);
  const pay = usePayTreatmentFee();
  // Card refusals are worded for whoever starts it.
  const cardSession = useCreateTreatmentFeeCardSession({
    audience: isAdmin ? 'admin' : 'doctor',
  });
  const uploadProof = useUploadTreatmentFeeProof();
  // « Saisir un virement » (admins): the draft and the record. Never
  // dated before the order existed.
  const recordForm = useRecordTransferDraft({ subject: 'fee', notBefore: order.createdAt });
  const recordFee = useRecordTreatmentFeeTransfer();

  // Settings-driven amount + currency so the doctor sees what the
  // admin set under /account/billing-settings, not a stale hard-coded
  // value. Prices are HT (owner decision 2026-12-03): the fee and the
  // CBCT supplement snapshotted on the ORDER (server-side, at request
  // time) each get their TVA at the company rate, then are summed — the
  // server's due, to the millime (per component, half-up). Every payment,
  // declaration or record (a new receipt over a waiting transfer or after
  // a refusal included) is charged that live due by the server; only a
  // PAID fee shows its recorded figures. That figure is the CASH (fee due
  // + droit de timbre - retenue à la source), so the amount due adds the
  // retenue back and takes the stamp off.
  const baseFee = defaults?.defaultTreatmentFee ?? 0;
  const cbctFee = order.cbctFeeAmount ?? 0;
  const tvaRate = Number(defaults?.defaultTvaRate ?? 0) || 0;
  // Defensive: fees waived by the welcome gift leave nothing
  // due — the dialog falls into its existing "no amount" state (the
  // backend refuses any payment on such an order anyway).
  const waivedByGift = !!order.welcomeGift;
  const recorded = !!order.treatmentFeePaidAt && order.treatmentFeeAmount != null;
  const due = previewExclusiveComponents(
    cbctFee > 0 ? [baseFee, cbctFee] : [baseFee],
    tvaRate,
  );
  const amount = waivedByGift
    ? 0
    : recorded
      ? addMoney(
          Number(order.treatmentFeeAmount),
          Number(order.treatmentFeeWithholdingAmount ?? 0),
          Number(order.treatmentFeeStampAmount ?? 0),
        )
      : due.ttc;
  const currency =
    order.cbctFeeCurrency ?? defaults?.defaultCurrency ?? 'TND';
  const bankDetails = defaults?.bankDetails ?? null;
  const { beneficiary, beneficiaryAddress } = transferBeneficiary(defaults);
  const isResolvingAmount = !waivedByGift && defaultsLoading && !recorded;
  const hasAmountDue = amount > 0;
  const hasBankTransfer = hasUsableBankTransferDetails(bankDetails);

  const replacing = mode === 'replace';
  // Filter methods by role and payment availability. Replacing a receipt
  // keeps the transfer: no other method while it waits on the lab.
  const methods = useMemo(
    () =>
      !isResolvingAmount && hasAmountDue
        ? METHODS.filter((m) => !m.adminOnly || isAdmin)
            .filter((m) => m.key !== 'bank_transfer' || hasBankTransfer)
            .filter((m) => !replacing || m.key === 'bank_transfer')
        : [],
    [hasAmountDue, hasBankTransfer, isAdmin, isResolvingAmount, replacing],
  );

  const [selected, setSelected] = useState<MethodKey | null>(
    replacing ? 'bank_transfer' : (initialMethod ?? null),
  );
  // The receipt, prepared (compressed / converted) by the picker.
  const [receipt, setReceipt] = useState<PreparedReceipt | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<ReceiptErrorView | null>(null);
  const [triedWithoutReceipt, setTriedWithoutReceipt] = useState(false);
  // One key per receipt sent: a retry after a dropped connection reuses
  // it, so the server answers the declaration it already made.
  const idempotencyKeyRef = useRef<string | null>(null);
  const refusalReason =
    mode === 'resubmit' ? refusalReasonOf(order.treatmentFeeRejectionReason) : null;

  // Retenue à la source: offered when the rule is switched on with a rate
  // above 0 and the fee reaches the threshold (WithholdingChoice unticks
  // it otherwise). A practitioner who already declared with it finds it
  // ticked again. Display only — the server computes the retenue from
  // the choice.
  const withholdingRate = rates.withholdingRate;
  const [applyWithholding, setApplyWithholding] = useState(
    () => Number(order.treatmentFeeWithholdingAmount ?? 0) > 0,
  );
  const wantsWithholding = applyWithholding && withholdingRate > 0;
  // The fee's facture carries its own droit de timbre, added on top; the
  // retenue is taken on the fee TTC (stamp excluded). A new payment
  // snapshots the current stamp, as the server does.
  const stampDuty = rates.stampDuty;
  const charge = previewPaymentCharge(amount, stampDuty, withholdingRate, wantsWithholding);
  // What actually changes hands: the fee + the stamp - the retenue.
  const toPay = charge.cash;
  // Only the retenue-choice conflict gets the inline explanation; any
  // other refusal (a transfer awaiting confirmation…) is the toast's.
  const attemptConflict =
    cardSession.isError && isWithholdingChoiceConflict(cardSession.error);
  const selectedMethod =
    selected && methods.some((m) => m.key === selected) ? selected : null;
  const selectedMethodConfig = selectedMethod
    ? METHODS.find((m) => m.key === selectedMethod)
    : null;

  const busy =
    pay.isPending || cardSession.isPending || uploadProof.isPending || recordFee.isPending;

  // Card / Cash → single backend call, stamps paidAt and closes.
  const handleInstantPay = () => {
    if (
      !selectedMethod ||
      selectedMethod === 'bank_transfer' ||
      selectedMethod === 'record_transfer'
    ) {
      return;
    }
    if (selectedMethod === 'card') {
      const idempotencyKey =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
          : `${order.id}-treatment-fee`;
      cardSession.mutate(
        {
          orderId: order.id,
          idempotencyKey,
          language: lang === 'en' ? 'en' : 'fr',
          applyWithholding: wantsWithholding,
        },
        {
          onSuccess: (session) => {
            const verificationUrl = `/payment/return?paymentId=${encodeURIComponent(
              session.paymentId,
            )}`;
            window.location.assign(session.paymentUrl ?? verificationUrl);
          },
        },
      );
      return;
    }
    // Cash or cheque, recorded by an admin with the practitioner's choice.
    pay.mutate(
      {
        id: order.id,
        method: selectedMethod,
        amount: toPay,
        applyWithholding: wantsWithholding,
      },
      {
        onSuccess: () => {
          onPaid?.();
          onOpenChange(false);
        },
      },
    );
  };

  // Bank transfer → ONE call: the receipt declares the transfer (the
  // server refuses a dentist's transfer without one, PROOF_REQUIRED).
  const handleBankTransferUpload = () => {
    if (!receipt) {
      setTriedWithoutReceipt(true);
      return;
    }
    idempotencyKeyRef.current ??= newIdempotencyKey();
    setUploadError(null);
    setUploadProgress(null);
    uploadProof.mutate(
      {
        id: order.id,
        proof: receipt.file,
        amount: toPay,
        applyWithholding: wantsWithholding,
        idempotencyKey: idempotencyKeyRef.current,
        onUploadProgress: setUploadProgress,
        intent: replacing ? 'replace' : 'declare',
      },
      {
        onSuccess: () => {
          idempotencyKeyRef.current = null;
          onPaid?.();
          onOpenChange(false);
        },
        onError: (error) => {
          const view = receiptErrorOf(error);
          if (view.newKey) idempotencyKeyRef.current = null;
          setUploadError(view);
        },
        onSettled: () => setUploadProgress(null),
      },
    );
  };

  // « Saisir un virement » → ONE call: the fee is paid at once, dated; a
  // doctor's declaration still awaiting is superseded.
  const handleRecordTransfer = () => {
    if (busy) return;
    const request = recordForm.begin();
    if (!request) return;
    recordFee.mutate(
      { id: order.id, applyWithholding: wantsWithholding, ...request },
      {
        onSuccess: () => {
          recordForm.succeed();
          onPaid?.();
          onOpenChange(false);
        },
        onError: recordForm.fail,
        onSettled: recordForm.settle,
      },
    );
  };

  const changeReceipt = (next: PreparedReceipt | null) => {
    setReceipt(next);
    setUploadError(null);
    setTriedWithoutReceipt(false);
    // Another receipt is another declaration.
    idempotencyKeyRef.current = null;
  };

  /** Close and forget the choices: the next opening starts afresh. */
  const closeDialog = () => {
    if (busy) return;
    setSelected(replacing ? 'bank_transfer' : (initialMethod ?? null));
    changeReceipt(null);
    onOpenChange(false);
  };

  const isBankTransferSelected = selectedMethod === 'bank_transfer';
  const isRecordSelected = selectedMethod === 'record_transfer';
  const supersedesDeclaration = isTransferInFlight(treatmentFeeTransferState(order));
  const declaredOn = order.treatmentFeeDeclaredAt
    ? formatBusinessDay(order.treatmentFeeDeclaredAt, lang)
    : null;
  // The context notes, rendered twice (rail on desktop, after the flow on a
  // phone) with one copy displayed at any width.
  const feeNotes = {
    intro: t('feeUi.payDialog.feeIntro'),
    // Card data is what the reassurance is about.
    secure:
      !selectedMethod || selectedMethod === 'card' ? t('feeUi.payDialog.secureNote') : null,
    footnote: isBankTransferSelected
      ? t('feeUi.payDialog.footnoteBank')
      : t('feeUi.payDialog.footnoteDefault'),
    // Every payment produces an invoice, e-mailed to the practitioner.
    invoiceNote: isAdmin ? null : t('feeUi.payDialog.invoiceNote'),
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return; // Prevent close while a request is in flight
        if (!next) {
          closeDialog();
          return;
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="flex h-[calc(100dvh-1rem)] max-h-[900px] w-full flex-col gap-0 overflow-hidden p-0 sm:h-[90dvh] sm:max-w-[600px] lg:h-[82dvh] lg:max-w-[920px]"
        // Focus the dialog itself, not its first focusable: the flow region
        // (tabIndex 0) would open wearing its focus ring. Tab still enters
        // the region and its ring shows for keyboard users.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        {/* ─── Header ─────────────────────────────────────────── */}
        <DialogHeader className="shrink-0 gap-1 border-b py-4 pr-12 pl-5 text-left sm:pl-6">
          <DialogTitle className="text-base leading-snug font-semibold sm:text-lg">
            {replacing ? t('transfers.dialog.replaceTitle') : t('feeUi.payDialog.title')}
          </DialogTitle>
          {/* The order code is the fact the payer checks: wrapped, never cut. */}
          <DialogDescription className="text-sm break-words text-muted-foreground">
            {t('feeUi.payDialog.orderCode', { code: order.orderCode })}
          </DialogDescription>
        </DialogHeader>

        {/*
          ─── Body: summary rail (left) + payment flow (right) ───
          A CSS grid whose tracks use minmax(0,1fr): the 0 floor lets
          each column shrink below its content, so the flow column
          scrolls on its own when the bank details + receipt upload run
          long (a plain flex child would grow past the frame and get
          clipped instead of scrolling). Below lg the rail stacks on top
          of the flow.
         */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] lg:grid lg:grid-cols-[38%_minmax(0,1fr)] lg:overflow-hidden">
          {/* Summary rail — stable context, fixed 38% on desktop */}
          <aside className="flex flex-col border-b bg-muted/30 p-5 sm:p-6 lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-7">
            {/* The headline is what changes hands: fee + stamp - retenue. */}
            <p className="text-sm text-muted-foreground">
              {t('feeUi.payDialog.amountToPay')}
            </p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">
              {formatPrice(toPay, currency)}
            </p>
            {hasAmountDue && (
              <PriceIncludesTaxNote
                tvaRate={tvaRate}
                stamp={stampDuty}
                currency={currency}
                className="mt-1"
              />
            )}
            {/* The breakdown: the fee HT (and its CBCT supplement HT on its
                own line when the order carries one), their TVA, the total
                TTC, then the droit de timbre, the retenue when ticked, and
                what to pay / wire / collect. A paid fee shows its recorded
                due alone. The retenue checkbox shows when the company rate
                is above 0. */}
            {hasAmountDue && !isResolvingAmount && (
              <WithholdingChoice
                className="mt-3"
                charge={charge}
                kind="fee"
                dueLines={
                  !waivedByGift && !recorded
                    ? [
                        { label: t('taxBasis.fee.lineBase'), amount: baseFee },
                        ...(cbctFee > 0
                          ? [{ label: t('taxBasis.fee.lineCbct'), amount: cbctFee }]
                          : []),
                        {
                          label: t('taxBasis.tvaLine', { rate: formatRate(tvaRate, lang) }),
                          amount: due.tva,
                        },
                        { label: t('taxBasis.totalTtc'), amount: due.ttc },
                      ]
                    : undefined
                }
                rate={withholdingRate}
                currency={currency}
                checked={applyWithholding}
                onCheckedChange={(next) => {
                  setApplyWithholding(next);
                  // A refused card session was about the other choice.
                  if (cardSession.isError) cardSession.reset();
                }}
                disabled={busy}
                audience={isAdmin ? 'admin' : 'payer'}
                netLabel={
                  isBankTransferSelected
                    ? t('withholdingUi.toTransfer')
                    : isRecordSelected
                      ? t('transfers.record.received')
                      : selectedMethod === 'cash' || selectedMethod === 'cheque'
                        ? t('withholdingUi.toCollect')
                        : undefined
                }
              />
            )}
            {/* Desktop: the notes under the amount, in the rail. The phone
                gets the same copy after the methods (below the flow), so the
                payer reaches the methods right after the amount. */}
            <FeeNotes {...feeNotes} className="mt-5 hidden lg:flex" />
          </aside>

          {/* Payment flow — method picker → bank details → receipt */}
          <div
            role="region"
            aria-label={t('feeUi.payDialog.regionAria')}
            tabIndex={0}
            className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-gutter:stable]"
          >
            {/*
              Keep the payment steps in normal document flow. Making this
              wrapper a flex column allows its cards to shrink to the
              viewport height, which clips the receipt uploader without
              producing any scrollable overflow.
             */}
            <div className="space-y-4 p-5 sm:p-6 lg:p-7">
              {/* After a refusal: why, before anything else. */}
              {mode === 'resubmit' ? (
                <div
                  role="note"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
                >
                  <XCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <span className="block font-medium">{t('transfers.refused.previous')}</span>
                    {t('transfers.refused.reason', {
                      reason: refusalReason ?? t('transfers.refused.noReason'),
                    })}
                  </span>
                </div>
              ) : null}
              {replacing ? (
                <p className="text-sm text-muted-foreground">
                  {declaredOn
                    ? t('transfers.dialog.replaceDesc', { date: declaredOn })
                    : t('transfers.dialog.replaceDescUndated')}
                </p>
              ) : null}
              {/*
                Step 1 — payment method. No selection → full description
                tiles so the doctor learns what each method does; a method
                picked → a compact strip with a Change button so the steps
                below get the room they need.
               */}
              {selectedMethodConfig ? (
                <SelectedMethodStrip
                  method={selectedMethodConfig}
                  disabled={busy}
                  canChange={!replacing}
                  onChange={() => setSelected(null)}
                />
              ) : methods.length === 0 ? (
                <PaymentUnavailableNotice
                  hasAmountDue={hasAmountDue}
                  isLoading={isResolvingAmount}
                />
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">
                    {t('feeUi.payDialog.methodHeading')}
                  </p>
                  <div className="grid gap-2">
                    {methods.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          disabled={busy}
                          onClick={() => setSelected(m.key)}
                          className="flex min-h-14 items-start gap-3 rounded-lg border bg-card p-3 text-left outline-none transition hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <Icon
                            aria-hidden="true"
                            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{t(methodCopy(m).label)}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {t(methodCopy(m).description)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* The card session was refused: an open card payment carries
                  the other retenue choice. */}
              {attemptConflict && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
                >
                  <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>{t('withholdingUi.choiceConflict')}</span>
                </div>
              )}

              {/*
                Step 2 (bank transfer only) — the clinic's bank details
                come BEFORE the receipt upload: the doctor needs the
                IBAN/SWIFT to wire first; the receipt only exists after.
               */}
              {isBankTransferSelected && (
                <BankTransferInstructions
                  bankDetails={bankDetails}
                  beneficiary={beneficiary}
                  beneficiaryAddress={beneficiaryAddress}
                  amount={toPay}
                  amountNote={
                    charge.withholding > 0
                      ? t(
                          charge.stamp > 0
                            ? 'feeUi.bank.amountStampNetNote'
                            : 'feeUi.bank.amountNetNote',
                          {
                            due: formatPrice(charge.due, currency),
                            stamp: formatPrice(charge.stamp, currency),
                            withheld: formatPrice(charge.withholding, currency),
                          },
                        )
                      : charge.stamp > 0
                        ? t('feeUi.bank.amountStampNote', {
                            due: formatPrice(charge.due, currency),
                            stamp: formatPrice(charge.stamp, currency),
                          })
                        : undefined
                  }
                  currency={currency}
                  paymentReference={order.orderCode}
                />
              )}

              {/* The receipt sits in the flow, not in a card of its own. */}
              {isBankTransferSelected && (
                <div id="bank-transfer-receipt" className="scroll-mt-4">
                  <ReceiptPicker
                    value={receipt}
                    onChange={changeReceipt}
                    disabled={busy}
                    uploading={uploadProof.isPending}
                    progress={uploadProgress}
                    error={uploadError}
                    onRetry={handleBankTransferUpload}
                    showRequired={triedWithoutReceipt}
                  />
                </div>
              )}

              {/* « Saisir un virement »: a transfer already on the statement
                  (the method tile above says what it does). */}
              {isRecordSelected && (
                <>
                  {supersedesDeclaration ? (
                    <p
                      role="note"
                      className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200"
                    >
                      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>{t('transfers.record.supersedes')}</span>
                    </p>
                  ) : null}
                  <form
                    noValidate
                    onSubmit={(event) => {
                      event.preventDefault();
                      handleRecordTransfer();
                    }}
                  >
                    <RecordTransferFields
                      {...recordForm.fields}
                      disabled={busy}
                      uploading={recordFee.isPending}
                      onRetry={handleRecordTransfer}
                    />
                  </form>
                </>
              )}
            </div>
          </div>

          {/* Phone and tablet: the context notes after the methods. */}
          <FeeNotes {...feeNotes} className="flex px-5 pb-5 sm:px-6 lg:hidden" />
        </div>

        {/* ─── Footer ─────────────────────────────────────────── */}
        {/* Phone: stacked full-width buttons, the action on top. No action
            until a method is chosen: the tiles are the next step, and on a
            phone the footer waits too (a lone « Annuler »; the X closes). */}
        <DialogFooter
          className={cn(
            'mx-0 mb-0 shrink-0 gap-2 px-5 py-4 sm:px-6',
            !selectedMethod && methods.length > 0 && 'max-sm:hidden',
          )}
        >
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            className={cn(TAP, 'text-muted-foreground hover:text-foreground')}
            onClick={closeDialog}
          >
            {methods.length === 0 ? t('common.close') : t('common.cancel')}
          </Button>
          {isRecordSelected ? (
            <Button
              type="button"
              disabled={busy || !rates.ready}
              aria-busy={recordFee.isPending || undefined}
              onClick={handleRecordTransfer}
              // TAP's heights as minimums: the label (and the spinner
              // while saving) wraps instead of spilling out of the button
              // on a 320 px phone or with large text.
              className="h-auto min-h-11 whitespace-normal py-2 text-center leading-tight tabular-nums sm:min-h-9 pointer-coarse:min-h-12"
            >
              {recordFee.isPending && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              )}
              {/* No-break space: « TND » stays with its amount. */}
              {t('transfers.record.submit', {
                amount: formatPrice(toPay, currency).replace(/ /g, '\u00a0'),
              })}
            </Button>
          ) : isBankTransferSelected ? (
            <Button
              type="button"
              disabled={busy}
              onClick={handleBankTransferUpload}
              className={TAP}
            >
              {uploadProof.isPending && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              )}
              {replacing
                ? t('transfers.dialog.replaceSubmit')
                : t('feeUi.payDialog.uploadReceiptBtn')}
            </Button>
          ) : selectedMethod ? (
            <Button
              type="button"
              disabled={busy}
              onClick={handleInstantPay}
              className={cn(TAP, 'tabular-nums')}
            >
              {(pay.isPending || cardSession.isPending) && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              )}
              {selectedMethod === 'cash'
                ? t('feeUi.payDialog.recordCashBtn')
                : selectedMethod === 'cheque'
                  ? t('feeUi.payDialog.recordChequeBtn')
                  : t('feeUi.payDialog.payAmountBtn', {
                      // The net: what the card is charged.
                      amount: formatPrice(toPay, currency),
                    })}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentUnavailableNotice({
  hasAmountDue,
  isLoading,
}: {
  hasAmountDue: boolean;
  isLoading: boolean;
}) {
  const { t } = useT();
  // Tinted only when the payer must act (no method to pay with); loading
  // and "nothing to pay" are plain lines.
  return (
    <div
      className={cn(
        'flex items-start gap-3 text-sm',
        !isLoading &&
          hasAmountDue &&
          'rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/50 dark:bg-amber-950/30',
      )}
    >
      {isLoading ? (
        <Loader2
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground"
        />
      ) : hasAmountDue ? (
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300"
        />
      ) : (
        <CheckCircle2
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400"
        />
      )}
      <div className="min-w-0 space-y-1">
        <p
          className={cn(
            'font-medium',
            !isLoading && hasAmountDue
              ? 'text-amber-900 dark:text-amber-200'
              : 'text-foreground',
          )}
        >
          {isLoading
            ? t('common.loading')
            : hasAmountDue
              ? t('feeUi.payDialog.noAvailableMethodsTitle')
              : t('feeUi.payDialog.noAmountTitle')}
        </p>
        <p
          className={cn(
            !isLoading && hasAmountDue
              ? 'text-amber-900/90 dark:text-amber-200/90'
              : 'text-muted-foreground',
          )}
        >
          {isLoading
            ? t('feeUi.payDialog.loadingDefaultsDesc')
            : hasAmountDue
              ? t('feeUi.payDialog.noAvailableMethodsDesc')
              : t('feeUi.payDialog.noAmountDesc')}
        </p>
      </div>
    </div>
  );
}

/**
 * The fee's context: why it is due, the secure-payment line (card only)
 * and what follows the payment. Plain text, no boxes. Rendered twice by
 * the dialog (rail on desktop, after the flow on a phone); the caller's
 * classes show one copy at a time.
 */
function FeeNotes({
  intro,
  secure,
  footnote,
  invoiceNote,
  className,
}: {
  intro: string;
  secure: string | null;
  footnote: string;
  invoiceNote: string | null;
  className?: string;
}) {
  return (
    <div className={cn('flex-col gap-3', className)}>
      <p className="text-sm text-muted-foreground">{intro}</p>
      {secure ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>{secure}</span>
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {footnote}
        {invoiceNote ? <span className="mt-1 block">{invoiceNote}</span> : null}
      </p>
    </div>
  );
}

/**
 * Compact "selected method" strip. Replaces the full picker once the
 * user has chosen a method so the dialog body can give vertical real
 * estate to the bank-instructions + receipt-upload steps. Hitting
 * Change re-renders the full picker.
 */
function SelectedMethodStrip({
  method,
  disabled,
  canChange = true,
  onChange,
}: {
  method: MethodConfig;
  disabled?: boolean;
  /** false when the method is fixed (replacing a transfer's receipt). */
  canChange?: boolean;
  onChange: () => void;
}) {
  const { t } = useT();
  const Icon = method.icon;
  return (
    // « Changer » sits on the title line; the description gets the full
    // width under it instead of a narrow, clamped column.
    <div className="rounded-lg border px-3 py-2.5">
      <div className="flex min-h-9 items-center gap-3">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <p className="min-w-0 flex-1 text-sm font-medium">{t(methodCopy(method).label)}</p>
        {canChange ? (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={onChange}
            className={cn('-mr-1.5 shrink-0 text-muted-foreground hover:text-foreground', TAP)}
          >
            {t('feeUi.payDialog.changeBtn')}
          </Button>
        ) : null}
      </div>
      <p className="mt-1 pl-7 text-sm text-muted-foreground">
        {t(methodCopy(method).description)}
      </p>
    </div>
  );
}

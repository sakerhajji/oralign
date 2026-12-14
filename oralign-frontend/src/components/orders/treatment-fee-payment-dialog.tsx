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
import { OptionPill } from '@/components/orders/wizard';
import {
  formatRate,
  isWithholdingChoiceConflict,
  PriceIncludesTaxNote,
  useQuoteTaxRates,
  WithholdingChoice,
  type DueLine,
} from '@/components/payments/withholding';
import type { PaymentChargePreview } from '@/lib/billing/tax-split';
import { orderKindLabelKey } from '@/lib/orders/order-navigation';
import { feeDialogFigures, type FeeDialogFiguresInput } from '@/lib/payments/fee-dialog-figures';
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
  useOrderChargeDue,
  usePayTreatmentFee,
  useRecordTreatmentFeeTransfer,
  useUploadTreatmentFeeProof,
} from '@/lib/hooks';
import {
  feeMethodCopy,
  refusedPreviousKey,
  type FeeMethodKey,
} from '@/lib/payments/fee-dialog-copy';
import { newIdempotencyKey } from '@/lib/payments/idempotency';
import type { ReceiptErrorView } from '@/lib/payments/receipt-errors';
import {
  isAwaitingFee,
  isTransferInFlight,
  refusalReasonOf,
  treatmentFeeTransferState,
} from '@/lib/payments/transfer-state';
import { formatBusinessDay } from '@/lib/utils/business-day';
import type { DentalOrder, FeeRecordAmountSource, OrderChargeLine } from '@/lib/types';

export type MethodKey = FeeMethodKey;

/** 44 px on a narrow screen, 48 px under a finger, compact with a mouse. */
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';

/** No-break space: « TND » stays with its amount (fromCharCode: no typed escape). */
const NBSP = String.fromCharCode(0xa0);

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
}

/**
 * The options visible inside the dialog. Order matches the user
 * spec: Bank transfer → Card → Cash → Cheque. Cash and cheque are
 * admin-only and are filtered out for the doctor view because they are
 * collected in-clinic and recorded by the admin.
 *
 * Labels + descriptions are dictionary keys (feeMethodCopy: under
 * `feeUi.methods.<key>`, worded for a supplemental request on a child)
 * resolved with t() at render time (module scope can't call hooks).
 */
const METHODS: MethodConfig[] = [
  { key: 'bank_transfer', icon: Landmark },
  // An admin records a transfer already on the statement: paid at once.
  // A statement, not a "verified" badge.
  { key: 'record_transfer', icon: ReceiptText, adminOnly: true },
  { key: 'card', icon: CreditCard },
  { key: 'cash', icon: Banknote, adminOnly: true },
  { key: 'cheque', icon: FilePen, adminOnly: true },
];

/** a + b - c in millimes, so 99.9 + 1.1 never prints 100.99999. */
const addMoney = (a: number, b: number, minus = 0) =>
  (Math.round(a * 1000) + Math.round(b * 1000) - Math.round(minus * 1000)) / 1000;

/** The record-source choice's two options, in order. */
const RECORD_SOURCES: readonly FeeRecordAmountSource[] = ['refused_declaration', 'live'];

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
  // Doctor-safe defaults endpoint (/company-billing-settings/public-defaults):
  // the currency and the bank details. The amounts come from the due below.
  const { data: defaults } = useBillingPublicDefaults();
  // The retenue rule in force (spec §4): rate 0 while it is switched off;
  // the threshold is applied by WithholdingChoice.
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

  // A supplemental request (a child order) pays its charge on the same
  // rails: same dialog, worded by its kind (« Remplacement d'aligneurs »).
  // Defensive on the type: the wizard may pass a bare `{ id }` order.
  const kindKey = order.orderType ? orderKindLabelKey(order) : null;
  const isChild = kindKey !== null;
  const kindLabel = kindKey ? t(kindKey) : '';

  // What the order charges, from the server alone (GET …/treatment-fee/due,
  // REMAINDER-SPEC D15): the live HT lines, the stamp and both cash figures
  // (with / without the retenue), or what was declared or refused. Prices
  // are HT (owner decision 2026-12-03) and a child's charge is per case, so
  // the dialog never sums a figure of its own. A paid fee (or one waived
  // by the welcome gift: the server refuses any payment) shows the order's
  // recorded columns: no fetch.
  const waivedByGift = !!order.welcomeGift;
  const paid = !!order.treatmentFeePaidAt;
  const dueEnabled = open && !paid && !waivedByGift;
  const dueQuery = useOrderChargeDue(order, dueEnabled);
  const due = dueEnabled ? dueQuery.data : undefined;
  const isResolvingAmount = dueEnabled && dueQuery.isPending;
  const dueFailed = dueEnabled && !due && dueQuery.isError;
  const currency =
    due?.currency ?? order.cbctFeeCurrency ?? defaults?.defaultCurrency ?? 'TND';
  const bankDetails = defaults?.bankDetails ?? null;
  const { beneficiary, beneficiaryAddress } = transferBeneficiary(defaults);
  const hasBankTransfer = hasUsableBankTransferDetails(bankDetails);

  const replacing = mode === 'replace';
  // A declaration waiting on the lab: only the paths whose amounts the
  // server keeps (an admin's record or transfer without receipt, a new
  // receipt) apply; cash, cheque and card are refused as in progress.
  const awaiting = isAwaitingFee(order) || due?.status === 'awaiting';
  const refused = treatmentFeeTransferState(order) === 'refused' || due?.status === 'refused';

  const [selected, setSelected] = useState<MethodKey | null>(
    replacing ? 'bank_transfer' : (initialMethod ?? null),
  );
  // The retenue tick; null = untouched, read from the order then (below).
  const [withholdingTick, setWithholdingTick] = useState<boolean | null>(null);
  // An admin's record over a refused declaration: which amount came in.
  const [recordSource, setRecordSource] = useState<FeeRecordAmountSource | null>(null);

  // Retenue pre-tick (frontend-reconcile 3.6-d): a refused declaration that
  // carried one is ticked again only when today's rule still allows it
  // (the server says so in `cash.withholdingAllowed`). Recorded and kept
  // figures carry their own choice (feeDialogFigures).
  const refusedWithholding =
    Number(order.treatmentFeeWithholdingAmount ?? 0) > 0 || (due?.declared?.withholding ?? 0) > 0;
  const applyWithholding =
    withholdingTick ?? (refused && refusedWithholding && !!due?.cash?.withholdingAllowed);

  const figuresInput: Omit<FeeDialogFiguresInput, 'method'> = {
    order,
    due,
    mode,
    applyWithholding,
    recordSource,
  };
  // Whether anything is payable, and the methods, read before any method
  // is picked (a declaration awaiting shows what it declared).
  const baseFigures = feeDialogFigures({ ...figuresInput, method: null });
  const hasAmountDue =
    baseFigures.source !== 'stored' && (baseFigures.due ?? 0) > 0 && baseFigures.cash !== null;

  // Filter methods by role and payment availability. Replacing a receipt
  // keeps the transfer: no other method while it waits on the lab.
  const methods = useMemo(
    () =>
      !isResolvingAmount && hasAmountDue
        ? METHODS.filter((m) => !m.adminOnly || isAdmin)
            .filter((m) => m.key !== 'bank_transfer' || hasBankTransfer)
            .filter((m) => !replacing || m.key === 'bank_transfer')
            .filter(
              (m) => !awaiting || m.key === 'bank_transfer' || m.key === 'record_transfer',
            )
        : [],
    [awaiting, hasAmountDue, hasBankTransfer, isAdmin, isResolvingAmount, replacing],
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

  // Only the retenue-choice conflict gets the inline explanation; any
  // other refusal (a transfer awaiting confirmation…) is the toast's.
  const attemptConflict =
    cardSession.isError && isWithholdingChoiceConflict(cardSession.error);
  const selectedMethod =
    selected && methods.some((m) => m.key === selected) ? selected : null;
  const selectedMethodConfig = selectedMethod
    ? METHODS.find((m) => m.key === selectedMethod)
    : null;

  // The figures shown for the method picked, and the cash sent back as
  // `expectedCash` (a charge that moved meanwhile answers 409
  // PAYMENT_CHARGE_CHANGED: the hooks reload the order and its due).
  //   stored    paid: the recorded figures
  //   kept      a declaration awaiting the lab (new receipt, admin record):
  //             its declared amounts, the retenue read-only
  //   declared  an admin's record over a refused declaration, its figures chosen
  //   live      the due now, the retenue as ticked (if the server allows it)
  const figures = feeDialogFigures({ ...figuresInput, method: selectedMethod });
  const fixedFigures = figures.source !== 'live';
  // The retenue: the rate of the figures shown (live: the server's, else
  // the rule's; kept: the order's recorded rate; declared: unknown).
  const withholdingRate =
    figures.source === 'live'
      ? (due?.cash?.withholdingRate ?? rates.withholdingRate)
      : figures.source === 'declared'
        ? null
        : (order.treatmentFeeWithholdingRate ?? null);
  // The fee's facture carries its own droit de timbre, added on top; the
  // retenue is taken on the due TTC (stamp excluded).
  const charge: PaymentChargePreview = {
    due: figures.due ?? 0,
    stamp: figures.stamp ?? 0,
    total: addMoney(figures.due ?? 0, figures.stamp ?? 0),
    rate: (figures.withholding ?? 0) > 0 ? Number(withholdingRate ?? 0) : 0,
    withholding: figures.withholding ?? 0,
    cash: figures.cash ?? 0,
  };
  // What actually changes hands: the due + the stamp - the retenue.
  const toPay = figures.cash ?? 0;
  const amountKnown = figures.cash !== null;
  // The record over a refused declaration waits for the admin's choice.
  const sourceMissing = figures.needsSourceChoice && recordSource === null;
  // The two amounts the record-source choice offers.
  const sourceAmounts = figures.needsSourceChoice
    ? {
        refused_declaration: due?.declared?.cash ?? null,
        live: feeDialogFigures({ ...figuresInput, method: selectedMethod, recordSource: 'live' })
          .cash,
      }
    : null;
  // After a refusal: what the refused transfer declared, when it differs
  // from what is paid now (history only).
  const refusedCash =
    due?.declared?.cash ?? (refused ? (order.treatmentFeeAmount ?? null) : null);
  const refusedCashLine =
    mode === 'resubmit' &&
    refusedCash !== null &&
    amountKnown &&
    Math.round(Number(refusedCash) * 1000) !== Math.round(toPay * 1000)
      ? t('feeUi.payDialog.refusedDeclared', { amount: formatPrice(Number(refusedCash), currency) })
      : null;

  // The breakdown: the HT lines the server sent (fee, CBCT, or the child's
  // charge), their TVA and the total TTC; without lines (a legacy TTC
  // figure, or while unknown) one due line.
  const tvaRate =
    figures.source === 'live'
      ? (due?.tvaRate ?? null)
      : figures.source === 'declared' || figures.basis !== 'ht'
        ? null
        : (order.treatmentFeeTvaRate ?? due?.tvaRate ?? null);
  const lineLabel = (line: OrderChargeLine) =>
    line.code === 'cbct'
      ? t('taxBasis.fee.lineCbct')
      : line.code === 'supplemental'
        ? t('taxBasis.fee.lineSupplemental', {
            kind: kindLabel || t(`supplemental.type.${due?.orderType ?? ''}`),
          })
        : t('taxBasis.fee.lineBase');
  const dueLines: DueLine[] | undefined =
    figures.lines.length > 0
      ? [
          ...figures.lines.map((line) => ({ label: lineLabel(line), amount: line.ht })),
          {
            label: t('taxBasis.tvaLine', { rate: formatRate(tvaRate ?? 0, lang) }),
            amount: figures.lines.reduce((sum, line) => addMoney(sum, line.tva), 0),
          },
          {
            label: t('taxBasis.totalTtc'),
            amount:
              figures.due ?? figures.lines.reduce((sum, line) => addMoney(sum, line.ttc), 0),
          },
        ]
      : undefined;

  const busy =
    pay.isPending || cardSession.isPending || uploadProof.isPending || recordFee.isPending;

  // Card / Cash → single backend call, stamps paidAt and closes.
  const handleInstantPay = () => {
    if (
      !selectedMethod ||
      selectedMethod === 'bank_transfer' ||
      selectedMethod === 'record_transfer' ||
      !amountKnown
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
          // The card's amount is checked at checkout, not here.
          applyWithholding: figures.applyWithholding,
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
    // Cash or cheque, recorded by an admin with the practitioner's choice,
    // and the cash shown (409 PAYMENT_CHARGE_CHANGED when it moved).
    pay.mutate(
      {
        id: order.id,
        method: selectedMethod,
        expectedCash: figures.expectedCash,
        applyWithholding: figures.applyWithholding,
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
    if (!amountKnown) return;
    idempotencyKeyRef.current ??= newIdempotencyKey();
    setUploadError(null);
    setUploadProgress(null);
    uploadProof.mutate(
      {
        id: order.id,
        proof: receipt.file,
        // The cash shown (live), or the declared one a replacement keeps.
        expectedCash: figures.expectedCash,
        applyWithholding: figures.applyWithholding,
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
  // doctor's declaration still awaiting is superseded (its amounts kept).
  // Over a refused declaration whose amount differs, the admin says which
  // amount came in first.
  const handleRecordTransfer = () => {
    if (busy || !amountKnown || sourceMissing) return;
    const request = recordForm.begin();
    if (!request) return;
    recordFee.mutate(
      {
        id: order.id,
        applyWithholding: figures.applyWithholding,
        expectedCash: figures.expectedCash,
        amountSource: figures.amountSource,
        ...request,
      },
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
    setRecordSource(null);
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
  // phone) with one copy displayed at any width. A child's charge speaks
  // of its production, never of the treatment plan.
  const feeNotes = {
    intro: t(isChild ? 'feeUi.payDialog.feeIntroSupplemental' : 'feeUi.payDialog.feeIntro'),
    // Card data is what the reassurance is about.
    secure:
      !selectedMethod || selectedMethod === 'card' ? t('feeUi.payDialog.secureNote') : null,
    footnote: isBankTransferSelected
      ? t('feeUi.payDialog.footnoteBank')
      : t(isChild ? 'feeUi.payDialog.footnoteSupplemental' : 'feeUi.payDialog.footnoteDefault'),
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
            {replacing
              ? t('transfers.dialog.replaceTitle')
              : isChild
                ? t('feeUi.payDialog.titleSupplemental', { kind: kindLabel })
                : t('feeUi.payDialog.title')}
          </DialogTitle>
          {/* The order code is the fact the payer checks: wrapped, never cut. */}
          <DialogDescription className="text-sm break-words text-muted-foreground">
            {isChild
              ? t('feeUi.payDialog.descriptionSupplemental', { code: order.orderCode })
              : t('feeUi.payDialog.orderCode', { code: order.orderCode })}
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
            <p className="mt-1 text-3xl font-semibold whitespace-nowrap tabular-nums text-foreground">
              {amountKnown ? formatPrice(toPay, currency) : '—'}
            </p>
            {hasAmountDue && (
              // The basis of the figures shown: HT lines + TVA on the live
              // path, the recorded TTC on a legacy figure.
              <PriceIncludesTaxNote
                tvaRate={tvaRate}
                stamp={figures.stamp}
                currency={currency}
                basis={figures.basis}
                className="mt-1"
              />
            )}
            {/* The breakdown: the HT lines the server sent (the fee and its
                CBCT supplement, or the request's charge), their TVA, the
                total TTC, then the droit de timbre, the retenue, and what to
                pay / wire / collect. Kept or declared figures are read-only
                (no retenue choice). The retenue checkbox shows when the
                company rate is above 0. */}
            {hasAmountDue && !isResolvingAmount && amountKnown && (
              <WithholdingChoice
                className="mt-3"
                charge={charge}
                kind="fee"
                dueLabel={
                  isChild ? t('feeUi.payDialog.dueSupplemental', { kind: kindLabel }) : undefined
                }
                dueLines={dueLines}
                rate={withholdingRate}
                fixed={fixedFigures}
                currency={currency}
                checked={fixedFigures ? figures.applyWithholding : applyWithholding}
                onCheckedChange={(next) => {
                  if (fixedFigures) return;
                  setWithholdingTick(next);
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
            {/* A declaration awaiting the lab keeps what was declared. */}
            {hasAmountDue && figures.source === 'kept' ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {t('feeUi.payDialog.keptDeclared')}
              </p>
            ) : null}
            {/* The study comes off the pack of this case later
                (study-deduction.rules.ts); a request's charge does not. */}
            {hasAmountDue && !isChild ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {t('feeUi.payDialog.deductedFromPack')}
              </p>
            ) : null}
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
                    {/* An admin recording the payment reads « du praticien ». */}
                    <span className="block font-semibold">{t(refusedPreviousKey(isAdmin))}</span>
                    {t('transfers.refused.reason', {
                      reason:
                        refusalReason ??
                        refusalReasonOf(due?.declared?.rejectionReason) ??
                        t('transfers.refused.noReason'),
                    })}
                    {/* What the refused transfer declared, when today's
                        amount differs (history only). */}
                    {refusedCashLine ? (
                      <span className="mt-1 block text-xs tabular-nums opacity-80">
                        {refusedCashLine}
                      </span>
                    ) : null}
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
                  isChild={isChild}
                  disabled={busy}
                  canChange={!replacing}
                  onChange={() => setSelected(null)}
                />
              ) : methods.length === 0 ? (
                <PaymentUnavailableNotice
                  hasAmountDue={hasAmountDue}
                  isLoading={isResolvingAmount}
                  failed={dueFailed}
                  onRetry={() => void dueQuery.refetch()}
                  retrying={dueQuery.isFetching}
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
                            <p className="text-sm font-medium">
                              {t(feeMethodCopy(m.key, isChild).label)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {t(feeMethodCopy(m.key, isChild).description)}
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
                  {/* Over a refused declaration whose amount differs from
                      today's: which amount came in. Nothing preselected;
                      the record waits for the choice. */}
                  {figures.needsSourceChoice && sourceAmounts ? (
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-semibold">
                        {t('feeUi.payDialog.recordSource.label')}
                      </legend>
                      <div
                        role="radiogroup"
                        aria-label={t('feeUi.payDialog.recordSource.label')}
                        className="grid gap-2"
                      >
                        {RECORD_SOURCES.map((source) => {
                          const amount = sourceAmounts[source];
                          return (
                            <OptionPill
                              key={source}
                              active={recordSource === source}
                              disabled={busy || amount === null}
                              label={t(
                                source === 'live'
                                  ? 'feeUi.payDialog.recordSource.live'
                                  : 'feeUi.payDialog.recordSource.declared',
                                {
                                  amount:
                                    amount === null
                                      ? '—'
                                      : formatPrice(amount, currency).replace(/ /g, NBSP),
                                },
                              )}
                              onClick={() => setRecordSource(source)}
                            />
                          );
                        })}
                      </div>
                    </fieldset>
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
              disabled={busy || !rates.ready || !amountKnown || sourceMissing}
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
              disabled={busy || !amountKnown}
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
              disabled={busy || !amountKnown}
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
  failed = false,
  onRetry,
  retrying = false,
}: {
  hasAmountDue: boolean;
  isLoading: boolean;
  /** The amount due could not be loaded: say so, with a retry. */
  failed?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useT();
  if (failed && !isLoading) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900/50 dark:bg-amber-950/30"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300"
          />
          <div className="min-w-0 space-y-1 text-amber-900 dark:text-amber-200">
            <p className="font-semibold">{t('feeUi.payDialog.dueLoadErrorTitle')}</p>
            <p className="text-amber-900/90 dark:text-amber-200/90">
              {t('feeUi.payDialog.dueLoadErrorDesc')}
            </p>
          </div>
        </div>
        {onRetry ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={retrying}
              onClick={onRetry}
              className={cn(TAP, 'w-full bg-white sm:w-auto dark:bg-transparent')}
            >
              {retrying && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {t('feeUi.payDialog.dueLoadRetry')}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }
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
  isChild,
  disabled,
  canChange = true,
  onChange,
}: {
  method: MethodConfig;
  /** A paid supplemental request: its description names no fee. */
  isChild: boolean;
  disabled?: boolean;
  /** false when the method is fixed (replacing a transfer's receipt). */
  canChange?: boolean;
  onChange: () => void;
}) {
  const { t } = useT();
  const Icon = method.icon;
  const copy = feeMethodCopy(method.key, isChild);
  return (
    // « Changer » sits on the title line; the description gets the full
    // width under it instead of a narrow, clamped column.
    <div className="rounded-lg border px-3 py-2.5">
      <div className="flex min-h-9 items-center gap-3">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <p className="min-w-0 flex-1 text-sm font-medium">{t(copy.label)}</p>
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
      <p className="mt-1 pl-7 text-sm text-muted-foreground">{t(copy.description)}</p>
    </div>
  );
}

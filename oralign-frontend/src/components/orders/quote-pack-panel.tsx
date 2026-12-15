'use client';

/**
 * Pack + payment-plan panel — mounted under the existing quote
 * admin/doctor surface to handle:
 *   • Admin: attach pack, build the installment plan (2/3/N tranches
 *     with explicit step ranges), record cash, deliver unlocked batches.
 *   • Doctor: pay by card through ClicToPay, declare a bank transfer with proof
 *     upload, view installments + batch progress.
 *
 * The component is intentionally self-contained — it reads the quote
 * via the props passed from `QuoteReview` and refetches its own
 * installments/batches via React-Query. State on the existing quote
 * surface is left untouched.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/lang-context';
import { pickLocalized } from '@/lib/api/blog.service';
import { hasUsableBankTransferDetails } from '@/lib/payments/bank-transfer';
import {
  BankTransferInstructions,
  transferBeneficiary,
} from '@/components/payments/bank-transfer-instructions';
import {
  ArchType,
  BatchStatus,
  InstallmentStatus,
  PaymentMethod,
  PaymentMode,
  QuotationStatus,
  UserRole,
  type InstallmentLatestTransfer,
  type Quotation,
  type QuoteInstallment,
  type QuoteStepBatch,
} from '@/lib/types';
import {
  paymentPlanKeys,
  receiptErrorOf,
  useAttachPackToQuotation,
  useConfigurePaymentPlan,
  useInstallments,
  useStepBatches,
  usePayByCard,
  useDeclareBankTransfer,
  useOwnPayment,
  useRecordCash,
  useRefreshWhileInFlight,
  useBillingPublicDefaults,
  useWithdrawBankTransfer,
} from '@/lib/hooks';
import { quotationKeys } from '@/lib/hooks/use-quotations';
import { ReceiptPicker, type PreparedReceipt } from '@/components/payments/receipt-picker';
import { ReceiptSummary, ReceiptViewerDialog } from '@/components/payments/receipt-viewer';
import { TransferStateBadge } from '@/components/payments/transfer-state-badge';
import { WithdrawTransferDialog } from '@/components/payments/withdraw-transfer-dialog';
import { RecordTransferDialog } from '@/components/orders/record-transfer-dialog';
import { installmentIdempotencyKey, newIdempotencyKey } from '@/lib/payments/idempotency';
import type { ReceiptErrorView } from '@/lib/payments/receipt-errors';
import {
  installmentTransferOf,
  isTransferInFlight,
  refusalReasonOf,
  transferStateOf,
} from '@/lib/payments/transfer-state';
import {
  businessToday,
  formatBusinessDay,
  formatBusinessDayShort,
} from '@/lib/utils/business-day';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import Link from 'next/link';
import {
  PackChoiceFields,
  useResolvedPackChoice,
  type PackChoice,
} from '@/components/billing/pack-choice';
import { archLabel, packFacts, packName } from '@/components/billing/pack-picker';
import { QuoteStep } from '@/components/orders/quote-step';
// "Marquer livré" goes through the production delivery declaration (D2);
// « Débloquer la tranche » is the admin's manual unlock (spec §3).
import {
  BatchDeliveryButton,
  BatchUnlockButton,
} from '@/components/production/batch-delivery-button';
import { canOfferBatchUnlock } from '@/components/production/release-format';
import {
  formatRate,
  isWithholdingChoiceConflict,
  PriceIncludesTaxNote,
  recordedSplit,
  useQuoteTaxRates,
  useWithholdingRule,
  WithholdingChoice,
  type QuoteTaxRates,
} from '@/components/payments/withholding';
import { estimateQuoteRetenue, quotePaymentBases } from '@/components/orders/quote-retenue-estimate';
import {
  editAmount,
  editSteps,
  evenRows,
  formatStepRanges,
  freeSegments,
  isPinned,
  parseStepRange,
  pinnedAmountsOverflow,
  pinnedMillimes,
  resizeRows,
  splitSteps,
  stepOrderBreak,
  togglePin,
  uncoveredSteps,
  type RebalanceRow,
  type StepRange,
} from '@/components/orders/plan-rebalance';
import {
  isHtPricedQuote,
  previewInstallmentCharges,
  previewPaymentCharge,
  previewPlanStamps,
} from '@/lib/billing/tax-split';
import { formatCalendarDate, formatTimestampDay } from '@/lib/utils/calendar-date';
import { formatAmount, formatPrice } from '@/lib/utils/currency';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  Minus,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Truck,
  Unlock,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';

const QUOTE_PAYMENT_METHODS: PaymentMethod[] = [
  PaymentMethod.CARD,
  PaymentMethod.BANK_TRANSFER,
  PaymentMethod.CASH,
];

interface Props {
  quote: Quotation;
  role: UserRole;
  /**
   * Which admin slice to render. The admin surface composes the steps
   * in order — Pack → (pricing) → Plan — so it mounts the panel twice:
   * once as `"pack"` and once as `"plan"`, with the pricing controls
   * rendered between them by the parent. `"all"` (the default, used by
   * the doctor view) renders everything in one block.
   */
  section?: 'pack' | 'plan' | 'all';
  /**
   * Optional context surfaced inside the doctor's installment-pay
   * dialog. The component still works without these — the right-hand
   * summary just degrades to the data carried on the quote itself.
   */
  patientName?: string | null;
  doctorName?: string | null;
  orderCode?: string | null;
  /**
   * Admin quote editor: the quote has unsaved edits. The plan's save
   * then steps back to an outline button (the quote's save leads), and
   * with an unsaved total (`totalDirty`) it waits for that save.
   */
  quoteDirty?: boolean;
  totalDirty?: boolean;
  /**
   * The TTC total the unsaved edits give (a remise being typed): the
   * first plan is built on it at once instead of on the saved total.
   */
  pendingTotal?: number;
  /**
   * Admin quote editor: the first plan (no installment yet) has no save
   * of its own. It hands its draft to the editor's single « Enregistrer »,
   * which stores the quote, then the plan. null when it leaves the page.
   */
  onPlanDraft?: (draft: PlanDraft | null) => void;
}

/** The first plan, as the quote editor's single save stores it. */
export interface PlanDraft {
  /** The first thing that keeps it from being saved, or null. */
  error: string | null;
  /**
   * Stores the plan. `saved`: the quote as the save just before returned
   * it, whose total (the server's rounding) the rows follow if it moved.
   */
  save: (saved?: Quotation) => Promise<unknown>;
}

/** The quote editor's unsaved state, as the plan editor needs it. */
interface PendingQuote {
  quoteDirty?: boolean;
  totalDirty?: boolean;
  pendingTotal?: number;
  onPlanDraft?: (draft: PlanDraft | null) => void;
}

// ─── Money helpers ────────────────────────────────────────────────────
// Decimal money lives as strings on the wire so the 3rd-decimal-place
// precision of TND doesn't get clobbered by Number conversion. The
// `toDec` helper still returns Number — but we only use it for display
// + the sum-equality check, which uses a 0.001 tolerance the backend
// also honors.

const toDec = (s: string | number | null | undefined): number =>
  typeof s === 'number' ? s : s ? Number(s) : 0;

const money = (s: string | number | null | undefined, ccy = 'TND'): string =>
  formatPrice(toDec(s), ccy);

/** Σ of decimal-string amounts, exact to the millime. */
const sumAmounts = (values: Array<string | number | null | undefined>): number =>
  values.reduce<number>((acc, v) => acc + Math.round(toDec(v) * 1000), 0) / 1000;

/** Statuses at which the admin may still edit the quote and its schedule. */
const OPEN_STATUSES: ReadonlySet<QuotationStatus> = new Set([
  QuotationStatus.DRAFT,
  QuotationStatus.SENT,
  QuotationStatus.APPROVED,
]);

/** What the practitioner already settled on this quote (cash + retenue). */
const receivedOf = (quote: Quotation): number =>
  toDec(quote.receivedAmount ?? quote.paidAmount);

/** YYYY-MM-DD of a stored timestamp, for a date input. */
const isoDay = (value: string | null | undefined): string =>
  value ? value.slice(0, 10) : '';

// 44 px narrow, 36 px desktop, 48 px touch (the production module's
// pointer-coarse decision). Inputs take the same heights as buttons.
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';
const TAP_ICON = 'size-11 sm:size-9 pointer-coarse:size-12';
const FIELD = 'h-11 sm:h-9 pointer-coarse:h-12';
/** Tertiary actions: a quiet ghost button (Annuler, Voir le reçu…). */
const TERTIARY = 'text-muted-foreground hover:text-foreground';
/** Number inputs without the browser's spinner (amounts, steps). */
const NO_SPINNER =
  '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
/** Desktop tables: quiet column headers. */
const TABLE_HEAD = '[&_th]:text-xs [&_th]:font-normal [&_th]:text-muted-foreground';
/** A segmented control's item, and its selected / idle looks. */
const SEGMENT =
  'min-h-11 rounded-md px-3 py-1 text-sm font-medium transition-colors disabled:opacity-50 sm:min-h-7 pointer-coarse:min-h-11';
const SEGMENT_ON = 'bg-background text-foreground shadow-sm ring-1 ring-foreground/10';
// Idle text on the opaque bg-muted tray: foreground at 60 % (as the Tabs
// primitive) keeps it at 4.5:1 or more, which muted-foreground does not.
const SEGMENT_OFF = 'text-foreground/60 hover:text-foreground';
/** Menu rows: a finger-sized target on a phone. */
const MENU_ITEM = 'min-h-11 gap-2 px-2.5 sm:min-h-9 pointer-coarse:min-h-12';

// ─────────────────────────────────────────────────────────────────────

export function QuotePackPanel({
  quote,
  role,
  section = 'all',
  patientName,
  doctorName,
  orderCode,
  quoteDirty = false,
  totalDirty = false,
  pendingTotal,
  onPlanDraft,
}: Props) {
  const isAdmin = role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;
  const isDoctor = role === UserRole.DENTIST;

  const hasPack = !!quote.packId;
  const showPack = section === 'all' || section === 'pack';
  const showPlan = section === 'all' || section === 'plan';
  const needsPlanData = hasPack && (showPlan || isDoctor);
  // Fetch installments + batches in parallel; both queries are
  // cheap and the admin/doctor views read the same data. Sectioned admin
  // renders mount this panel twice; only the plan section needs the data.
  const installmentsQ = useInstallments(quote.id, needsPlanData);
  const batchesQ = useStepBatches(quote.id, needsPlanData);
  // Lets the admin re-open the pack picker on an already-attached quote to
  // swap the pack / arcade mode. Offered while nothing was received and no
  // payment is in progress (attaching replaces the payment plan).
  const [editingPack, setEditingPack] = useState(false);

  if (!isAdmin && !isDoctor) return null;


  return (
    <div className="flex flex-col gap-4">
      {isAdmin ? (
        <>
          {showPack ? (
            <PackStep
              quote={quote}
              editing={editingPack}
              onEdit={() => setEditingPack(true)}
              onClose={() => setEditingPack(false)}
            />
          ) : null}
          {showPlan && hasPack ? (
            (installmentsQ.data?.length ?? 0) === 0 ? (
              <PlanBuilderCard
                quote={quote}
                quoteDirty={quoteDirty}
                totalDirty={totalDirty}
                pendingTotal={pendingTotal}
                onPlanDraft={onPlanDraft}
              />
            ) : (
              <AdminPlanView
                quote={quote}
                installments={installmentsQ.data ?? []}
                batches={batchesQ.data ?? []}
                quoteDirty={quoteDirty}
                totalDirty={totalDirty}
              />
            )
          ) : null}
        </>
      ) : (
        hasPack && (
          <DoctorPlanView
            quote={quote}
            installments={installmentsQ.data ?? []}
            batches={batchesQ.data ?? []}
            patientName={patientName}
            doctorName={doctorName}
            orderCode={orderCode}
          />
        )
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Admin — Step 1: pack
// ═══════════════════════════════════════════════════════════════════════

function PackStep({
  quote,
  editing,
  onEdit,
  onClose,
}: {
  quote: Quotation;
  /** True while an attached pack is being swapped. */
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const hasPack = !!quote.packId;
  // A pack swap replaces the plan, so it is offered only while nothing was
  // received and no payment is in progress (the server checks it too).
  const canChange =
    OPEN_STATUSES.has(quote.status) &&
    receivedOf(quote) <= 0 &&
    !quote.hasPaymentInFlight;
  const showForm = !hasPack || editing;

  return (
    <QuoteStep
      step={1}
      title={t('quoteEditor.packStep')}
      description={showForm ? t('quoteEditor.packStepDesc') : undefined}
      done={hasPack && !editing}
      action={
        hasPack && !editing && canChange ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onEdit}
            // Phone: the header stacks; the label lines up with the title.
            className={cn(TERTIARY, TAP, 'max-sm:-ml-2.5')}
          >
            <Pencil aria-hidden="true" />
            {t('quoteEditor.change')}
          </Button>
        ) : null
      }
    >
      {showForm ? (
        <PackForm
          quote={quote}
          onCancel={hasPack ? onClose : undefined}
          onAttached={onClose}
        />
      ) : (
        <PackSummary quote={quote} />
      )}
    </QuoteStep>
  );
}

function PackForm({
  quote,
  onCancel,
  onAttached,
}: {
  quote: Quotation;
  onCancel?: () => void;
  onAttached: () => void;
}) {
  const { t } = useT();
  const attach = useAttachPackToQuotation();
  const isChange = !!quote.packId;
  // Prefilled when changing the pack, so the admin sees what they change
  // from. A first attach starts empty: the pack sets the price.
  const [choice, setChoice] = useState<PackChoice | null>(
    quote.packId
      ? { packId: quote.packId, archType: quote.archType ?? ArchType.TWO_ARCHES }
      : null,
  );
  const resolved = useResolvedPackChoice(choice);
  const unchanged =
    isChange &&
    resolved?.pack.id === quote.packId &&
    resolved?.archType === quote.archType;

  const submit = () => {
    if (!resolved?.price) return;
    attach.mutate(
      {
        quotationId: quote.id,
        dto: { packId: resolved.pack.id, archType: resolved.archType },
      },
      { onSuccess: onAttached },
    );
  };

  return (
    <div className="grid gap-5">
      <PackChoiceFields
        value={choice}
        onChange={setChoice}
        disabled={attach.isPending}
        hidePackLabel
      />
      <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {isChange && quote.paymentMode ? t('quoteEditor.changeWipesPlan') : null}
        </p>
        <div className="flex gap-2 sm:justify-end">
          {onCancel ? (
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={attach.isPending}
              className={cn(TERTIARY, TAP)}
            >
              {t('common.cancel')}
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={submit}
            disabled={!resolved?.price || unchanged || attach.isPending}
            className={TAP}
          >
            {attach.isPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            {isChange
              ? t('quoteUi.attachPack.updateBtn')
              : t('quoteUi.attachPack.attachBtn')}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PackSummary({
  quote,
  price,
}: {
  quote: Quotation;
  /** Catalogue price by default; the doctor sees the net total. */
  price?: string | number | null;
}) {
  const { t, lang } = useT();
  // An HT-priced quote (since 2026-12-04): the catalogue price is HT and
  // the net total the doctor sees is TTC (TVA added); a legacy quote's
  // figures keep their bare amount.
  const amount = money(price ?? quote.treatmentFees, quote.currency);
  const priceLabel = !isHtPricedQuote(quote)
    ? amount
    : price === undefined
      ? t('taxBasis.htAmount', { amount })
      : t('taxBasis.ttcLine', { amount });
  // The live pack gives the localized name and labels; the aligner and
  // refinement counts come from the quote's own snapshot.
  const name = quote.pack
    ? packName(quote.pack, lang)
    : (quote.packName ?? t('quoteUi.snapshot.packFallback'));
  const facts = packFacts(
    {
      ...(quote.pack ?? {}),
      isUnlimitedSteps: quote.isUnlimitedSteps,
      maxStepsPerArch: quote.maxStepsPerArch,
      isUnlimitedCorrections: quote.isUnlimitedCorrections,
      includedCorrections: quote.includedCorrections,
    },
    t,
    lang,
  );
  const arch = quote.archType ?? ArchType.TWO_ARCHES;

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {name}{' '}
          <span className="font-normal text-muted-foreground">
            · {archLabel(arch, t)}
          </span>
        </p>
        {facts.length > 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">{facts.join(' · ')}</p>
        ) : null}
      </div>
      <p className="text-sm font-medium whitespace-nowrap tabular-nums">{priceLabel}</p>
    </div>
  );
}

/**
 * The doctor's pack breakdown when the study of the case was deducted
 * (owner decision 2026-12-14): the pack's initial price, the remise, the
 * study taken off and what is left HT. The TTC sits in PackSummary above.
 */
function StudyDeductionBreakdown({ quote }: { quote: Quotation }) {
  const { t } = useT();
  const deduction = toDec(quote.studyDeductionHt);
  if (!(deduction > 0)) return null;
  const ht = (amount: number) =>
    t('taxBasis.htAmount', { amount: money(amount, quote.currency) });
  const rows: { label: string; value: string; strong?: boolean }[] = [
    { label: t('quoteUi.doctor.packPrice'), value: ht(quote.treatmentFees) },
    ...(quote.discountAmount > 0
      ? [{ label: t('quoteEditor.discount'), value: `− ${ht(quote.discountAmount)}` }]
      : []),
    { label: t('quoteUi.doctor.studyDeducted'), value: `− ${ht(deduction)}` },
    { label: t('quoteUi.doctor.packLeft'), value: ht(toDec(quote.subTotalHt)), strong: true },
  ];
  return (
    <dl className="mt-2 space-y-1 border-t pt-2 text-sm">
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn('flex items-baseline justify-between gap-3', row.strong && 'font-medium')}
        >
          <dt className={cn('min-w-0', !row.strong && 'text-muted-foreground')}>{row.label}</dt>
          <dd className="shrink-0 tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Admin — Plan builder (full_payment OR installments with N tranches)
// ═══════════════════════════════════════════════════════════════════════

/**
 * An editor row. `amount` and the steps stay strings while editing (parsed
 * at submit); a row the admin edits by hand is pinned for what was typed
 * (amountPinned / stepsPinned) and the other rows rebalance around it:
 * see plan-rebalance.ts. The pins never reach the server.
 */
interface DraftRow extends RebalanceRow {
  availableFrom: string; // YYYY-MM-DD
  dueDate: string;       // YYYY-MM-DD or ''
}

const todayISO = () => new Date().toISOString().slice(0, 10);

/** A new, empty, unpinned row (its amount and steps come from the split). */
const blankRow = (): DraftRow => ({
  amount: '',
  fromStep: '',
  toStep: '',
  availableFrom: todayISO(),
  dueDate: '',
});

/**
 * The installments a re-plan keeps. Paid rows are frozen, and so are
 * cancelled ones: a total edit cancels an installment once nothing more
 * is owed for it and releases its aligners, so its batch may already be
 * unlocked or delivered. The server keeps both kinds, batches included
 * (configurePaymentPlan), and replaces only the pending / overdue rows.
 */
const isKeptInstallment = (inst: QuoteInstallment): boolean =>
  inst.status === InstallmentStatus.PAID || inst.status === InstallmentStatus.CANCELLED;

/** Above this many tranches the stepper stops, for packs without a step count. */
const STEPLESS_MAX_TRANCHES = 12;

/**
 * What the kept installments leave to a re-plan: their rows, their step
 * ranges, their sum (cancelled rows are at 0), the free step segments of
 * the pack and how many steps those hold, and the highest kept number
 * (new rows are numbered after it, as the server numbers them).
 *
 * Kept ranges are not always the head of the pack: a remainder too small
 * to spread goes on the first open row and cancels the later ones, so a
 * free segment can sit between two kept batches.
 */
function keptPlanOf(
  quote: Quotation,
  installments: QuoteInstallment[],
  batchByInstallment: ReadonlyMap<string, QuoteStepBatch>,
) {
  const maxSteps = quote.maxStepsPerArch ?? 0;
  // Unlimited packs (or a missing step count) have no step ceiling.
  const stepless = !!quote.isUnlimitedSteps || maxSteps <= 0;
  const rows = installments.filter(isKeptInstallment);
  const ranges: StepRange[] = rows
    .map((inst) => batchByInstallment.get(inst.id))
    .filter((b): b is QuoteStepBatch => !!b)
    .map((b) => ({ from: b.fromStep, to: b.toStep }))
    .sort((a, b) => a.from - b.from);
  const free = stepless ? [] : freeSegments(ranges, maxSteps);
  return {
    rows,
    ranges,
    sum: sumAmounts(rows.map((inst) => inst.amount)),
    stepless,
    free,
    freeSteps: stepless
      ? STEPLESS_MAX_TRANCHES
      : free.reduce((acc, s) => acc + s.to - s.from + 1, 0),
    lastNumber: rows.reduce((acc, inst) => Math.max(acc, inst.installmentNumber), 0),
  };
}

/**
 * A fresh plan of `n` tranches: the target (`total`, in millimes) and the
 * free steps split evenly, nothing pinned (plan-rebalance.ts: the free
 * steps shared in contiguous ranges, none crossing a kept batch; a pack
 * without a step ceiling gives each tranche the next free step). A
 * tranche left without a step gets empty bounds: the validation says so.
 */
function buildRows(
  total: number,
  n: number,
  plan: Pick<ReturnType<typeof keptPlanOf>, 'ranges' | 'free' | 'stepless'>,
): DraftRow[] {
  return resizeRows<DraftRow>([], n, total, plan, blankRow);
}

/**
 * The lock of a plan row (a toggle): pressed while the row is pinned (the
 * admin typed into it, or pinned it) and the other rows adjust around it.
 * A click frees a pinned row (it rejoins the split) or pins a free one as
 * it stands. The tooltip says which; `describedBy` points at the visible
 * explanation, for touch screens and screen readers.
 */
function PlanPinButton({
  pinned,
  n,
  describedBy,
  disabled,
  onToggle,
  className,
}: {
  pinned: boolean;
  /** The row's display number. */
  n: number;
  describedBy?: string;
  disabled?: boolean;
  onToggle: () => void;
  className?: string;
}) {
  const { t } = useT();
  const Icon = pinned ? Lock : Unlock;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-pressed={pinned}
          aria-label={t('quoteUi.plan.pinAria', { n })}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={onToggle}
          className={cn(
            'shrink-0',
            TAP_ICON,
            pinned ? 'text-foreground' : 'text-muted-foreground',
            className,
          )}
        >
          <Icon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {pinned ? t('quoteUi.plan.pinnedHint') : t('quoteUi.plan.unpinnedHint')}
      </TooltipContent>
    </Tooltip>
  );
}

/** A pinned field, told apart from the ones the rebalance fills. */
const PINNED_FIELD = 'border-foreground/60';

/**
 * The plan editor. Without `installments` it builds the first plan over
 * the whole total. With them (the admin's "Modifier l'échéancier"), the
 * kept installments (paid or cancelled) stay read-only, the editor is
 * seeded with the open rows, its target is `totalPrice − Σ kept`, and
 * only the new rows are sent: the server keeps the others and their
 * batches, so the new ranges must stay clear of those batches.
 */
function PlanBuilderCard({
  quote,
  installments = [],
  batches = [],
  onClose,
  quoteDirty = false,
  totalDirty = false,
  pendingTotal,
  onPlanDraft,
}: PendingQuote & {
  quote: Quotation;
  /** Current plan, when re-planning. */
  installments?: QuoteInstallment[];
  batches?: QuoteStepBatch[];
  /** Re-planning only: leaves the editor (after a save or on Cancel). */
  onClose?: () => void;
}) {
  const { t, lang } = useT();
  const maxSteps = quote.maxStepsPerArch ?? 0;
  const isUnlimited = !!quote.isUnlimitedSteps;
  const configure = useConfigurePaymentPlan();

  const batchByInstallment = useMemo(() => {
    const m = new Map<string, QuoteStepBatch>();
    batches.forEach((b) => m.set(b.installmentId, b));
    return m;
  }, [batches]);
  const kept = useMemo(
    () => keptPlanOf(quote, installments, batchByInstallment),
    [quote, installments, batchByInstallment],
  );
  const keptRows = kept.rows;
  const keptRanges = kept.ranges;
  const hasKept = keptRows.length > 0;
  // The first plan, inside the quote editor: no save of its own, the
  // editor's « Enregistrer » stores the quote, then this plan. Its rows
  // follow the total the unsaved edits give (a remise being typed).
  // Re-planning keeps its own Annuler / Enregistrer and the older rule
  // (the quote is saved first; that save rebalances the open rows).
  const inEditor = !!onPlanDraft && installments.length === 0 && !onClose;
  const targetTotal =
    inEditor && totalDirty && pendingTotal !== undefined ? pendingTotal : toDec(quote.totalPrice);
  // What the new rows must add up to, in millimes (the rebalance) and TND.
  const millimesLeft = (grandTotal: number) =>
    Math.max(0, Math.round(grandTotal * 1000) - Math.round(kept.sum * 1000));
  const totalMillimes = millimesLeft(targetTotal);
  const total = totalMillimes / 1000;

  // A tranche maps to a distinct step batch, so a limited pack can't have
  // more tranches than (free) steps. Unlimited packs get a sane upper bound
  // so the stepper can't run away.
  const maxTranches = isUnlimited
    ? STEPLESS_MAX_TRANCHES
    : hasKept
      ? Math.max(1, kept.freeSteps)
      : Math.max(2, maxSteps);
  const canSplit = maxTranches >= 2;

  // Seeded with the open rows when re-planning, else one row.
  const [rows, setRows] = useState<DraftRow[]>(() => {
    const open = installments.filter((i) => !isKeptInstallment(i));
    if (open.length === 0) {
      return buildRows(totalMillimes, 1, kept);
    }
    // The extra installment a total raise adds on a settled plan carries
    // no batch (it is then the only open row); the server wants one per
    // new row, so it takes the free steps, as "split evenly" would. Next
    // to rows that have batches it stays empty for the admin to fill.
    const batchless = open.filter((inst) => !batchByInstallment.has(inst.id));
    const freeRanges =
      batchless.length === open.length ? splitSteps(kept, batchless.length) : [];
    return open.map((inst) => {
      const batch = batchByInstallment.get(inst.id);
      const range = batch
        ? { from: batch.fromStep, to: batch.toStep }
        : freeRanges[batchless.indexOf(inst)];
      return {
        amount: toDec(inst.amount).toFixed(3),
        fromStep: range ? String(range.from) : '',
        toStep: range ? String(range.to) : '',
        availableFrom: isoDay(inst.availableFrom) || todayISO(),
        dueDate: isoDay(inst.dueDate),
      };
    });
  });
  const [mode, setMode] = useState<PaymentMode>(() =>
    rows.length > 1 ? PaymentMode.INSTALLMENTS : PaymentMode.FULL_PAYMENT,
  );

  // The total moved under the open editor: a remise or a delivery fee
  // saved on the quote (the plan waits for that save, see totalDirty), or
  // another admin's edit. The rows were seeded from the old total and kept
  // it, so a promo left the plan unbalanced and its save disabled. They
  // follow the new total at once, same count, pins kept where they hold.
  const [rowsTotal, setRowsTotal] = useState(totalMillimes);
  if (rowsTotal !== totalMillimes) {
    setRowsTotal(totalMillimes);
    setRows((rs) => resizeRows(rs, rs.length, totalMillimes, kept, blankRow));
  }

  // A mode switch starts over: a fresh even split, no pin.
  const applyMode = (next: PaymentMode) => {
    setMode(next);
    setRows(
      buildRows(
        totalMillimes,
        next === PaymentMode.FULL_PAYMENT ? 1 : Math.min(2, maxTranches),
        kept,
      ),
    );
  };

  // A new count keeps the rows that stay (pins and dates included) and
  // rebalances the unpinned ones around the pins.
  const setCount = (n: number) => {
    const clamped = Math.min(maxTranches, Math.max(2, n));
    setRows((rs) => resizeRows(rs, clamped, totalMillimes, kept, blankRow));
  };

  // « Répartir équitablement » / « Rééquilibrer »: every pin goes.
  const splitEvenly = () => setRows((rs) => evenRows(rs, totalMillimes, kept, blankRow));

  // Dates are not part of the rebalance.
  const updateRow = (i: number, patch: Pick<Partial<DraftRow>, 'availableFrom' | 'dueDate'>) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  // A typed amount or step bound pins its row; the unpinned rows adjust.
  const setAmount = (i: number, value: string) =>
    setRows((rs) => editAmount(rs, i, value, totalMillimes));
  const setStepBound = (i: number, patch: { fromStep?: string; toStep?: string }) =>
    setRows((rs) => editSteps(rs, i, patch, kept));
  const togglePinned = (i: number) =>
    setRows((rs) => togglePin(rs, i, totalMillimes, kept));

  const count = rows.length;
  // Pins only mean something with other rows to adjust.
  const showPins = count >= 2;
  const anyPinned = showPins && rows.some(isPinned);
  // Phone: the one tranche whose fields are open (none at first).
  const [openRow, setOpenRow] = useState<number | null>(null);
  const saveFirstId = `plan-save-first-${quote.id}`;
  // Display number of a new row: after the highest kept installment, as
  // the server numbers it (a cancelled row keeps its number).
  const rowNumber = (i: number) => kept.lastNumber + i + 1;

  // Live validation — sum vs target, overlap (between new rows and with
  // the kept batches), range bounds. Auto-built rows are valid by
  // construction; this guards manual edits.
  const validation = useMemo(() => {
    const errors: string[] = [];
    const numeric = rows.map((r) => ({
      amount: Number(r.amount),
      from: Number(r.fromStep),
      to: Number(r.toStep),
      // No step range at all: none left for it, or a cleared field.
      noSteps: r.fromStep.trim() === '' || r.toStep.trim() === '',
    }));
    const sum = sumAmounts(numeric.map((r) => (isFinite(r.amount) ? r.amount : 0)));
    // The pinned amounts alone pass the target: no rebalance can fix it.
    // The sum is then off for the same reason, so it is not said twice.
    if (pinnedAmountsOverflow(rows, totalMillimes)) {
      errors.push(
        t('quoteUi.plan.errPinnedOver', {
          sum: money(pinnedMillimes(rows) / 1000, quote.currency),
          total: money(total, quote.currency),
        }),
      );
    } else if (Math.abs(sum - total) > 0.001) {
      errors.push(
        t('quoteUi.plan.errSum', {
          sum: money(sum, quote.currency),
          total: money(total, quote.currency),
        }),
      );
    }
    for (let i = 0; i < numeric.length; i++) {
      const r = numeric[i]!;
      const n = kept.lastNumber + i + 1;
      if (!isFinite(r.amount) || r.amount <= 0) {
        errors.push(t('quoteUi.plan.errPositive', { n }));
      }
      if (r.noSteps) {
        errors.push(t('quoteUi.plan.errNoSteps', { n }));
        continue;
      }
      if (!isFinite(r.from) || !isFinite(r.to) || r.from < 1 || r.from > r.to) {
        errors.push(t('quoteUi.plan.errRange', { n }));
      }
      if (!isUnlimited && r.to > maxSteps) {
        errors.push(t('quoteUi.plan.errMax', { n, max: maxSteps }));
      }
      if (keptRanges.some((p) => r.from <= p.to && r.to >= p.from)) {
        errors.push(t('quoteUi.plan.errPaidOverlap', { n }));
      }
    }
    // Rows without a usable range are already flagged above.
    const sorted = rows
      .map((r) => parseStepRange(r))
      .filter((r): r is StepRange => r !== null)
      .sort((a, b) => a.from - b.from);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i]!.from <= sorted[i - 1]!.to) {
        errors.push(t('quoteUi.plan.errOverlap'));
        break;
      }
    }
    // Packs with a step ceiling: every free step in a tranche (or its
    // aligners are never released), and the tranches in step order (or
    // the batches unlock out of clinical order). Unlimited packs: amounts only.
    if (!kept.stepless) {
      const uncovered = uncoveredSteps(kept, rows);
      if (uncovered.length > 0) {
        errors.push(t('quoteUi.plan.errUncovered', { steps: formatStepRanges(uncovered) }));
      }
      const outOfOrder = stepOrderBreak(rows);
      if (outOfOrder !== null) {
        errors.push(t('quoteUi.plan.errOrder', { n: kept.lastNumber + outOfOrder + 1 }));
      }
    }
    if (mode === PaymentMode.INSTALLMENTS && rows.length < 2) {
      errors.push(t('quoteUi.plan.errMinTwo'));
    }
    return { errors, sum };
  }, [rows, total, totalMillimes, mode, maxSteps, isUnlimited, kept, keptRanges, quote.currency, t]);

  const balanced = Math.abs(validation.sum - total) <= 0.001;

  // The rows as the server takes them.
  const planDto = (planRows: DraftRow[]) => ({
    // With installments kept (paid or cancelled), the quote stays an
    // installment plan even when the rest is one new row (the server
    // accepts one or more new rows in that case).
    paymentMode: hasKept ? PaymentMode.INSTALLMENTS : mode,
    installments: planRows.map((r) => ({
      amount: Number(r.amount),
      availableFrom: r.availableFrom ? new Date(r.availableFrom).toISOString() : undefined,
      dueDate: r.dueDate ? new Date(r.dueDate).toISOString() : undefined,
      batch: {
        fromStep: Number(r.fromStep),
        toStep: Number(r.toStep),
      },
    })),
  });

  // In the editor: the draft the single « Enregistrer » stores, handed
  // over on every change (the editor keeps the latest), withdrawn when
  // the card leaves. The editor saves the quote first and passes the
  // saved quote: should the server round its new total a millime away
  // from the preview, the rows follow it before they are sent.
  const firstError = validation.errors[0] ?? null;
  const saveInEditor = async (saved?: Quotation) => {
    let planRows = rows;
    const savedMillimes = saved ? millimesLeft(toDec(saved.totalPrice)) : totalMillimes;
    if (savedMillimes !== totalMillimes) {
      planRows = resizeRows(rows, rows.length, savedMillimes, kept, blankRow);
      setRows(planRows);
    }
    return configure.mutateAsync({ quotationId: quote.id, dto: planDto(planRows), quiet: true });
  };
  useEffect(() => {
    if (inEditor) onPlanDraft?.({ error: firstError, save: saveInEditor });
  });
  useEffect(() => {
    if (!inEditor) return undefined;
    return () => onPlanDraft?.(null);
  }, [inEditor, onPlanDraft]);

  // Re-planning: the plan's own « Enregistrer le plan ».
  const submit = () => {
    if (firstError) {
      toast.error(firstError);
      return;
    }
    configure.mutate(
      { quotationId: quote.id, dto: planDto(rows) },
      { onSuccess: () => onClose?.() },
    );
  };

  return (
    <QuoteStep
      step={3}
      title={onClose ? t('quoteEditor.editPlan') : t('quoteEditor.planStep')}
      description={
        hasKept
          ? t('quoteEditor.planEditDesc', { remaining: money(total, quote.currency) })
          : t('quoteEditor.planStepDesc', { total: money(total, quote.currency) })
      }
    >
      <div className="space-y-5">
        {hasKept ? (
          <div>
            <h3 className="mb-2 text-sm font-semibold text-foreground">
              {t('quoteUi.plan.keptRowsTitle')}
            </h3>
            <ul className="divide-y rounded-lg border">
              {keptRows.map((inst) => {
                const batch = batchByInstallment.get(inst.id);
                return (
                  <li
                    key={inst.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm"
                  >
                    <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="font-medium text-muted-foreground tabular-nums">
                      #{inst.installmentNumber}
                    </span>
                    <span className="font-medium whitespace-nowrap tabular-nums">
                      {money(inst.amount, quote.currency)}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {t('quoteUi.adminPlan.colSteps')}{' '}
                      {batch ? `${batch.fromStep} → ${batch.toStep}` : '—'}
                    </span>
                    <span className="ml-auto">
                      <InstallmentStatusBadge status={inst.status} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {/* Mode — pay in full or split into tranches (segmented control) */}
        <div className="inline-grid w-full auto-cols-fr grid-flow-col rounded-lg bg-muted p-1 sm:w-auto">
          {[
            {
              m: PaymentMode.FULL_PAYMENT,
              label: hasKept ? t('quoteUi.plan.restInOne') : t('quoteUi.plan.payInFull'),
              disabled: false,
            },
            {
              m: PaymentMode.INSTALLMENTS,
              label: hasKept ? t('quoteUi.plan.restSplit') : t('quoteUi.plan.splitTranches'),
              disabled: !canSplit,
            },
          ].map(({ m, label, disabled }) => (
            <button
              key={m}
              type="button"
              onClick={() => applyMode(m)}
              aria-pressed={mode === m}
              disabled={disabled || configure.isPending}
              className={cn(SEGMENT, mode === m ? SEGMENT_ON : SEGMENT_OFF)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tranche count — drives the auto-distribution */}
        {mode === PaymentMode.INSTALLMENTS ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">
                {t('quoteUi.plan.trancheCount')}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className={TAP_ICON}
                  onClick={() => setCount(count - 1)}
                  disabled={count <= 2}
                  aria-label={t('quoteUi.plan.oneFewerAria')}
                >
                  <Minus aria-hidden="true" />
                </Button>
                <span className="w-8 text-center text-base font-semibold tabular-nums">
                  {count}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className={TAP_ICON}
                  onClick={() => setCount(count + 1)}
                  disabled={count >= maxTranches}
                  aria-label={t('quoteUi.plan.oneMoreAria')}
                >
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            </div>
            <Button type="button" variant="outline" className={TAP} onClick={splitEvenly}>
              {t('quoteUi.plan.splitEvenly')}
            </Button>
          </div>
        ) : null}

        <div className={cn('hidden overflow-hidden rounded-lg border md:block', TABLE_HEAD)}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={anyPinned ? 'w-20' : 'w-10'}>#</TableHead>
                <TableHead className="text-right">
                  {t('quoteUi.plan.colAmount', { currency: quote.currency })}
                </TableHead>
                <TableHead>{t('quoteUi.plan.colSteps')}</TableHead>
                <TableHead>{t('quoteUi.plan.colAvailableFrom')}</TableHead>
                <TableHead>{t('quoteUi.plan.colDueDate')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium text-muted-foreground tabular-nums">
                    <div className="flex items-center gap-1">
                      <span className="min-w-5">{rowNumber(i)}</span>
                      {/* A typed amount or range fixes its row; the lock
                          shows it and frees it (its tooltip says so). */}
                      {showPins && isPinned(row) ? (
                        <PlanPinButton
                          pinned
                          n={rowNumber(i)}
                          disabled={configure.isPending}
                          onToggle={() => togglePinned(i)}
                        />
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      step="0.001"
                      min={0.001}
                      value={row.amount}
                      onChange={(e) => setAmount(i, e.target.value)}
                      className={cn(
                        'w-32 text-right font-medium tabular-nums',
                        FIELD,
                        NO_SPINNER,
                        row.amountPinned && showPins && PINNED_FIELD,
                      )}
                      aria-label={t('quoteUi.plan.amountAria', { n: rowNumber(i) })}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={row.fromStep}
                        onChange={(e) =>
                          setStepBound(i, { fromStep: e.target.value })
                        }
                        className={cn(
                          'w-16 tabular-nums',
                          FIELD,
                          NO_SPINNER,
                          row.stepsPinned && showPins && PINNED_FIELD,
                        )}
                        aria-label={t('quoteUi.plan.firstStepAria', { n: rowNumber(i) })}
                      />
                      <span aria-hidden="true" className="text-muted-foreground">→</span>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={row.toStep}
                        onChange={(e) =>
                          setStepBound(i, { toStep: e.target.value })
                        }
                        className={cn(
                          'w-16 tabular-nums',
                          FIELD,
                          NO_SPINNER,
                          row.stepsPinned && showPins && PINNED_FIELD,
                        )}
                        aria-label={t('quoteUi.plan.lastStepAria', { n: rowNumber(i) })}
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Input
                      type="date"
                      value={row.availableFrom}
                      onChange={(e) =>
                        updateRow(i, { availableFrom: e.target.value })
                      }
                      className={cn('w-40 tabular-nums', FIELD)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) => updateRow(i, { dueDate: e.target.value })}
                      className={cn('w-40 tabular-nums', FIELD)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Phone: one line per tranche (amount, aligners, date), edge to
            edge in the card; a tap opens its fields, one row at a time.
            The rows are built for the admin: most saves never open one. */}
        <div className="-mx-5 divide-y border-y md:hidden">
          {rows.map((row, i) => {
            const n = rowNumber(i);
            const open = openRow === i;
            const panelId = `plan-row-${quote.id}-${i}`;
            const amount = Number(row.amount);
            const steps =
              row.fromStep.trim() && row.toStep.trim()
                ? t('quoteUi.plan.rowSteps', { from: row.fromStep, to: row.toStep })
                : null;
            const from = row.availableFrom
              ? t('quoteUi.plan.rowFrom', { date: formatCalendarDate(row.availableFrom, lang) })
              : null;
            const pinned = showPins && isPinned(row);
            return (
              <div key={i}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenRow(open ? null : i)}
                  className="flex min-h-16 w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {t('quoteUi.plan.rowTitle', { n })}
                    </span>
                    {/* Each part wraps whole: the date never splits. */}
                    {steps || from ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                        {steps ? <span className="whitespace-nowrap">{steps}</span> : null}
                        {steps && from ? ' · ' : null}
                        {from ? <span className="whitespace-nowrap">{from}</span> : null}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold whitespace-nowrap tabular-nums">
                    {Number.isFinite(amount) && amount > 0 ? money(amount, quote.currency) : '—'}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      'size-4 shrink-0 text-muted-foreground transition-transform',
                      open && 'rotate-180',
                    )}
                  />
                </button>

                {/* A typed amount or range fixes the row: said here, and
                    freed with the cross. */}
                {pinned ? (
                  <div className="-mt-1 px-5 pb-3">
                    <button
                      type="button"
                      onClick={() => togglePinned(i)}
                      disabled={configure.isPending}
                      aria-label={t('quoteUi.plan.unpinAria', { n })}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/70 disabled:opacity-50 pointer-coarse:min-h-10"
                    >
                      <Lock aria-hidden="true" className="size-3.5" />
                      {row.amountPinned
                        ? t('quoteUi.plan.amountPinnedChip')
                        : t('quoteUi.plan.stepsPinnedChip')}
                      <X aria-hidden="true" className="size-3.5 text-muted-foreground" />
                    </button>
                  </div>
                ) : null}

                {open ? (
                  <div id={panelId} className="grid gap-4 px-5 pt-1 pb-5">
                    <div className="grid gap-1.5">
                      <Label htmlFor={`plan-amount-${i}`}>
                        {t('quoteUi.plan.colAmount', { currency: quote.currency })}
                      </Label>
                      <Input
                        id={`plan-amount-${i}`}
                        type="number"
                        inputMode="decimal"
                        step="0.001"
                        min={0.001}
                        value={row.amount}
                        onChange={(e) => setAmount(i, e.target.value)}
                        onFocus={(e) => e.currentTarget.select()}
                        className={cn(
                          'text-right font-medium tabular-nums',
                          FIELD,
                          NO_SPINNER,
                          row.amountPinned && showPins && PINNED_FIELD,
                        )}
                      />
                    </div>

                    <div className="grid gap-1.5">
                      <Label>{t('quoteUi.plan.colSteps')}</Label>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          value={row.fromStep}
                          onChange={(e) => setStepBound(i, { fromStep: e.target.value })}
                          className={cn(
                            'tabular-nums',
                            FIELD,
                            NO_SPINNER,
                            row.stepsPinned && showPins && PINNED_FIELD,
                          )}
                          aria-label={t('quoteUi.plan.firstStepAria', { n })}
                        />
                        <span aria-hidden="true" className="text-muted-foreground">→</span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          value={row.toStep}
                          onChange={(e) => setStepBound(i, { toStep: e.target.value })}
                          className={cn(
                            'tabular-nums',
                            FIELD,
                            NO_SPINNER,
                            row.stepsPinned && showPins && PINNED_FIELD,
                          )}
                          aria-label={t('quoteUi.plan.lastStepAria', { n })}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 min-[420px]:grid-cols-2 min-[420px]:gap-3">
                      <div className="grid content-end gap-1.5">
                        <Label htmlFor={`plan-available-${i}`} className="leading-snug">
                          {t('quoteUi.plan.colAvailableFrom')}
                        </Label>
                        <Input
                          id={`plan-available-${i}`}
                          type="date"
                          value={row.availableFrom}
                          onChange={(e) => updateRow(i, { availableFrom: e.target.value })}
                          className={cn('tabular-nums', FIELD)}
                        />
                      </div>
                      <div className="grid content-end gap-1.5">
                        <Label htmlFor={`plan-due-${i}`} className="leading-snug">
                          {t('quoteUi.plan.colDueDate')}
                        </Label>
                        <Input
                          id={`plan-due-${i}`}
                          type="date"
                          value={row.dueDate}
                          onChange={(e) => updateRow(i, { dueDate: e.target.value })}
                          className={cn('tabular-nums', FIELD)}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Balance: a quiet check when Σ matches the target, a warning with
            the fix when it does not. */}
        {balanced ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2
              aria-hidden="true"
              className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400"
            />
            <span>
              {hasKept
                ? t('quoteUi.plan.newTranchesTotal')
                : t('quoteUi.plan.tranchesTotal')}{' '}
              <span className="font-semibold whitespace-nowrap tabular-nums">
                {money(validation.sum, quote.currency)}
              </span>{' '}
              <span className="whitespace-nowrap tabular-nums">
                / {money(total, quote.currency)}
              </span>
            </span>
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <span className="flex items-center gap-2">
              <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
              <span>
                {hasKept
                  ? t('quoteUi.plan.newTranchesTotal')
                  : t('quoteUi.plan.tranchesTotal')}{' '}
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {money(validation.sum, quote.currency)}
                </span>{' '}
                <span className="whitespace-nowrap tabular-nums">
                  / {money(total, quote.currency)}
                </span>
              </span>
            </span>
            <Button type="button" variant="outline" className={TAP} onClick={splitEvenly}>
              {t('quoteUi.plan.rebalance')}
            </Button>
          </div>
        )}

        {validation.errors.length > 0 ? (
          <ul className="list-disc space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 py-3 pr-3 pl-7 text-sm text-destructive sm:text-xs">
            {validation.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        ) : null}

        {/* In the editor the page's single « Enregistrer » stores the
            plan. Re-planning keeps its own Annuler / Enregistrer. */}
        {inEditor ? null : (
          <div className="grid gap-2">
            {/* Why the save waits, right above it. */}
            {totalDirty ? (
              <p
                id={saveFirstId}
                className="text-sm text-amber-700 sm:text-right sm:text-xs dark:text-amber-400"
              >
                {t('quoteEditor.saveBeforePlan')}
              </p>
            ) : null}
            {/* Phone: the primary on top, Annuler under it. */}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {onClose ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onClose}
                  disabled={configure.isPending}
                  className={cn(TERTIARY, TAP)}
                >
                  {t('common.cancel')}
                </Button>
              ) : null}
              {/* With unsaved quote edits the quote's own save leads: this
                  one steps back, and waits for it when the total changed.
                  Saving the plan reloads the quote, which would silently
                  drop an unsaved delivery fee or discount. */}
              <Button
                variant={quoteDirty ? 'outline' : 'default'}
                onClick={submit}
                disabled={configure.isPending || validation.errors.length > 0 || totalDirty}
                aria-describedby={totalDirty ? saveFirstId : undefined}
                className={cn('w-full sm:w-auto', TAP)}
              >
                {configure.isPending ? (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                ) : null}
                {t('quoteUi.plan.saveBtn')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </QuoteStep>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Admin — Plan view (installments, batches, record-cash, deliver)
// ═══════════════════════════════════════════════════════════════════════

/** Status tones: outline badges, text plus a quiet colour (transfer-state-badge.tsx). */
const BADGE_TONE = {
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
  waiting:
    'border-amber-300/70 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
  danger:
    'border-red-300/70 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
  doneNeutral: 'border-transparent bg-muted text-foreground',
  // muted-foreground on bg-muted is 4.35:1; foreground at 70 % passes and
  // stays lighter than doneNeutral.
  pending: 'border-transparent bg-muted text-foreground/70',
  off: 'text-muted-foreground',
} as const;

function InstallmentStatusBadge({ status }: { status: InstallmentStatus }) {
  const { t } = useT();
  // Enum value → quoteUi.installmentStatus.* key-map (all four
  // lifecycle values are covered in the dictionary).
  const label = t(`quoteUi.installmentStatus.${status}`);
  const tone =
    status === InstallmentStatus.PAID
      ? BADGE_TONE.success
      : status === InstallmentStatus.OVERDUE
        ? BADGE_TONE.danger
        : status === InstallmentStatus.CANCELLED
          ? BADGE_TONE.off
          : BADGE_TONE.pending;
  return (
    <Badge variant="outline" className={tone}>
      {label}
    </Badge>
  );
}

/**
 * Under an installment's status on the admin plan: its bank transfer
 * still waiting on the lab (« Reçu envoyé » / « À vérifier ») or refused,
 * with the refusal reason; nothing otherwise. Confirming and refusing are
 * the pending desk's, where the review is recorded.
 */
function AdminTransferHint({
  installment,
  className,
}: {
  installment: QuoteInstallment;
  className?: string;
}) {
  const { t } = useT();
  const { state, transfer } = installmentTransferOf(installment);
  if (!isTransferInFlight(state) && state !== 'refused') return null;
  const reason = state === 'refused' ? refusalReasonOf(transfer?.rejectionReason) : null;
  return (
    <span className={cn('flex min-w-0 flex-col gap-1', className)}>
      <TransferStateBadge state={state} audience="admin" />
      {state === 'refused' ? (
        <span
          className="line-clamp-2 max-w-56 text-xs leading-snug text-red-800 dark:text-red-300"
          title={reason ?? undefined}
        >
          {t('transfers.refused.reason', { reason: reason ?? t('transfers.refused.noReason') })}
        </span>
      ) : null}
    </span>
  );
}

function BatchStatusBadge({ status }: { status: BatchStatus }) {
  const { t } = useT();
  const label = t(`quoteUi.batchStatus.${status}`);
  switch (status) {
    case BatchStatus.DELIVERED:
      return (
        <Badge variant="outline" className={BADGE_TONE.doneNeutral}>
          <Truck aria-hidden="true" />
          {label}
        </Badge>
      );
    case BatchStatus.UNLOCKED:
      return (
        <Badge variant="outline" className={BADGE_TONE.waiting}>
          <Unlock aria-hidden="true" />
          {label}
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className={BADGE_TONE.off}>
          <Lock aria-hidden="true" />
          {label}
        </Badge>
      );
  }
}

function AdminPlanView({
  quote,
  installments,
  batches,
  quoteDirty,
  totalDirty,
}: PendingQuote & {
  quote: Quotation;
  installments: QuoteInstallment[];
  batches: QuoteStepBatch[];
}) {
  const { t, lang } = useT();
  const [cashTarget, setCashTarget] = useState<QuoteInstallment | null>(null);
  const [cardTarget, setCardTarget] = useState<QuoteInstallment | null>(null);
  // « Saisir un virement », and the receipt of a transfer already paid.
  const [transferTarget, setTransferTarget] = useState<QuoteInstallment | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<TransferTarget | null>(null);
  const [editingPlan, setEditingPlan] = useState(false);
  const [now] = useState(() => Date.now());
  // Loaded with the plan so the payment dialogs open with the retenue
  // option already known (no jump once they are open).
  const rates = useQuoteTaxRates(quote);
  const quoteIsPayable =
    quote.status === QuotationStatus.SENT ||
    quote.status === QuotationStatus.APPROVED;

  // Index batches by installment id so each row can show its linked
  // delivery range without an O(n²) lookup.
  const batchByInstallment = useMemo(() => {
    const m = new Map<string, QuoteStepBatch>();
    batches.forEach((b) => m.set(b.installmentId, b));
    return m;
  }, [batches]);

  // « Débloquer la tranche »: a LOCKED batch of a live quote (the server
  // refuses a draft, rejected or cancelled one with 409
  // BATCH_UNLOCK_QUOTE_NOT_LIVE); on an unlimited-step pack only while
  // nothing is released yet (one unlock releases every step).
  const canUnlock = (batch: QuoteStepBatch | undefined): boolean =>
    !!batch && quoteIsPayable && canOfferBatchUnlock(quote, batch, batches);

  // "Modifier l'échéancier": the open rows are re-planned, the kept ones
  // (paid or cancelled, batches included) stay. Offered while something
  // is left to pay (the server refuses a re-plan with nothing left) and a
  // step is left to give it, not while a payment is in flight: that
  // attempt is tied to an open row. The server says whether a step is
  // free; an older payload falls back to the kept batches of a limited
  // pack. Without a free step, an extra installment (no batch) is simply
  // paid as it is.
  const kept = keptPlanOf(quote, installments, batchByInstallment);
  const leftToPlan =
    (Math.round(toDec(quote.totalPrice) * 1000) - Math.round(kept.sum * 1000)) / 1000;
  const hasFreeStep = quote.freeStepsForReplan ?? (kept.stepless || kept.freeSteps > 0);
  const hasSomethingToPlan = leftToPlan > 0 && hasFreeStep;
  const canEditPlan =
    OPEN_STATUSES.has(quote.status) && hasSomethingToPlan && !quote.hasPaymentInFlight;

  // A row the lab can collect now: open, available, on a sent or
  // approved quote. The first one carries the plan's filled « Encaisser ».
  const isPayableRow = (inst: QuoteInstallment): boolean =>
    quoteIsPayable &&
    isOpenInstallment(inst) &&
    new Date(inst.availableFrom).getTime() <= now;
  const firstPayableId = installments.find(isPayableRow)?.id;

  /**
   * A row's actions, in reading order: « Encaisser » (a menu of the three
   * ways to record a payment), « Marquer comme livré », « Voir le reçu »,
   * « Débloquer la tranche ». At most two framed buttons, the rest quiet.
   */
  const rowActions = (inst: QuoteInstallment, fullWidth: boolean): ReactNode[] => {
    const batch = batchByInstallment.get(inst.id);
    const receipt = paidTransferOf(inst);
    const width = fullWidth ? 'w-full' : undefined;
    // Quiet actions on a phone: left-aligned on the row's text edge, not
    // centred under the framed buttons.
    const quietWidth = fullWidth ? '-ml-2.5 justify-self-start' : undefined;
    const actions: ReactNode[] = [];
    if (isPayableRow(inst)) {
      actions.push(
        <AdminInstallmentActions
          key="collect"
          n={inst.installmentNumber}
          primary={inst.id === firstPayableId}
          className={width}
          onRecordCash={() => setCashTarget(inst)}
          onPayByCard={() => setCardTarget(inst)}
          onRecordTransfer={() => setTransferTarget(inst)}
        />,
      );
    }
    if (batch?.status === BatchStatus.UNLOCKED) {
      actions.push(
        <BatchDeliveryButton
          key="deliver"
          quote={quote}
          batch={batch}
          label={t('quoteUi.adminPlan.markDelivered')}
          variant="outline"
          className={width}
        />,
      );
    }
    if (receipt) {
      actions.push(
        <PaidReceiptButton
          key="receipt"
          className={quietWidth}
          onClick={() => setReceiptTarget(receipt)}
        />,
      );
    }
    if (batch && canUnlock(batch)) {
      actions.push(
        <BatchUnlockButton
          key="unlock"
          quote={quote}
          batch={batch}
          tone="quiet"
          className={quietWidth}
        />,
      );
    }
    return actions;
  };

  if (editingPlan) {
    return (
      <PlanBuilderCard
        quote={quote}
        installments={installments}
        batches={batches}
        onClose={() => setEditingPlan(false)}
        quoteDirty={quoteDirty}
        totalDirty={totalDirty}
      />
    );
  }

  return (
    <>
      <QuoteStep
        step={3}
        done
        flush
        title={t('quoteEditor.planStep')}
        action={
          canEditPlan ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditingPlan(true)}
              className={cn(TERTIARY, TAP, 'max-sm:-ml-2.5')}
            >
              <Pencil aria-hidden="true" />
              {t('quoteEditor.editPlan')}
            </Button>
          ) : null
        }
        description={
          <>
            {t('quoteEditor.planViewDesc')}{' '}
            <Link
              href="/dashboard/payments/pending"
              className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
            >
              {t('quoteEditor.pendingTransfers')}
            </Link>
            .
            {quote.hasPaymentInFlight &&
            OPEN_STATUSES.has(quote.status) &&
            hasSomethingToPlan ? (
              <span className="mt-1 block text-amber-700 dark:text-amber-400">
                {t('quoteEditor.planInFlight')}
              </span>
            ) : null}
          </>
        }
      >
        <div
          className={cn(
            'hidden border-t md:block [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_th:first-child]:pl-5 [&_th:last-child]:pr-5',
            TABLE_HEAD,
          )}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead className="text-right">{t('quoteUi.adminPlan.colAmount')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colStatus')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colSteps')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colBatch')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colAvailable')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colDue')}</TableHead>
                <TableHead className="text-right">
                  {t('common.actions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {installments.map((inst) => {
                const batch = batchByInstallment.get(inst.id);
                const actions = rowActions(inst, false);
                return (
                  <TableRow key={inst.id}>
                    <TableCell className="tabular-nums">{inst.installmentNumber}</TableCell>
                    <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                      {money(inst.amount, quote.currency)}
                      {isOpenInstallment(inst) ? <StampHint stamp={rates.stampDuty} /> : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <InstallmentStatusBadge status={inst.status} />
                        <AdminTransferHint installment={inst} />
                      </div>
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      {batch
                        ? `${batch.fromStep} → ${batch.toStep}`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      {batch ? <BatchStatusBadge status={batch.status} /> : null}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      {formatTimestampDay(inst.availableFrom, lang)}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      {inst.dueDate
                        ? formatTimestampDay(inst.dueDate, lang)
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {actions.length > 0 ? (
                        <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Phone: one divided row per installment, its actions full width. */}
        <div className="divide-y border-t md:hidden">
          {installments.map((inst) => {
            const batch = batchByInstallment.get(inst.id);
            const actions = rowActions(inst, true);
            return (
              <div key={inst.id} className="px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">
                    {t('quoteUi.plan.rowTitle', { n: inst.installmentNumber })}
                  </p>
                  <InstallmentStatusBadge status={inst.status} />
                </div>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {money(inst.amount, quote.currency)}
                </p>
                {isOpenInstallment(inst) ? <StampHint stamp={rates.stampDuty} /> : null}
                <AdminTransferHint installment={inst} className="mt-2" />
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                      {t('quoteUi.adminPlan.colSteps')}
                    </dt>
                    <dd className="tabular-nums">
                      {batch ? `${batch.fromStep} → ${batch.toStep}` : '—'}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                      {t('quoteUi.adminPlan.colBatch')}
                    </dt>
                    <dd>{batch ? <BatchStatusBadge status={batch.status} /> : '—'}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                      {t('quoteUi.adminPlan.colAvailable')}
                    </dt>
                    <dd className="tabular-nums">
                      {formatTimestampDay(inst.availableFrom, lang)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                      {t('quoteUi.adminPlan.colDue')}
                    </dt>
                    <dd className="tabular-nums">
                      {inst.dueDate ? formatTimestampDay(inst.dueDate, lang) : '—'}
                    </dd>
                  </div>
                </dl>
                {actions.length > 0 ? <div className="mt-4 grid gap-2">{actions}</div> : null}
              </div>
            );
          })}
        </div>
      </QuoteStep>

      <RecordCashDialog
        key={cashTarget?.id ?? 'closed'}
        target={cashTarget}
        quote={quote}
        rates={rates}
        onClose={() => setCashTarget(null)}
      />
      <AdminCardDialog
        key={cardTarget ? `card-${cardTarget.id}` : 'card-closed'}
        target={cardTarget}
        quote={quote}
        rates={rates}
        onClose={() => setCardTarget(null)}
      />
      <RecordTransferDialog
        key={transferTarget ? `transfer-${transferTarget.id}` : 'transfer-closed'}
        target={transferTarget}
        quote={quote}
        rates={rates}
        onClose={() => setTransferTarget(null)}
      />
      {receiptTarget ? (
        <InstallmentReceiptViewer
          quote={quote}
          target={receiptTarget}
          onClose={() => setReceiptTarget(null)}
        />
      ) : null}
    </>
  );
}

/**
 * A paid installment's bank transfer that came with a receipt (a
 * confirmed declaration, or one an admin recorded): the plan offers its
 * receipt (private: staff and the owning doctor, GET payments/:id/proof).
 */
function paidTransferOf(inst: QuoteInstallment): TransferTarget | null {
  const transfer = inst.latestTransfer;
  if (inst.status !== InstallmentStatus.PAID || !transfer) return null;
  return transfer.state === 'paid' && transfer.hasProof ? { installment: inst, transfer } : null;
}

function PaidReceiptButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  const { t } = useT();
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn(TERTIARY, TAP, className)}
      onClick={onClick}
    >
      {t('transfers.actions.viewReceipt')}
    </Button>
  );
}

/**
 * « Encaisser » on a payable installment: one menu for the three ways
 * the lab records a payment (card on the spot, cash or cheque handed
 * over, a transfer already on the statement). Each item opens its dialog.
 */
function AdminInstallmentActions({
  n,
  primary,
  onRecordCash,
  onPayByCard,
  onRecordTransfer,
  className,
}: {
  /** The installment's number, for the trigger's accessible name. */
  n: number;
  /** Filled on the plan's first payable row, outline on the others. */
  primary: boolean;
  onRecordCash: () => void;
  onPayByCard: () => void;
  /** « Saisir un virement »: a transfer already seen on the statement. */
  onRecordTransfer: () => void;
  className?: string;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  // Touch and pen open the menu on click, not on pointerdown (Radix's
  // default), so a scroll that starts on the button does not open it.
  // The menu's state at that pointerdown; null for a mouse (Radix handles it).
  const openAtPress = useRef<boolean | null>(null);
  return (
    // Not modal: each item opens a dialog, which then keeps the focus (a
    // modal menu hands it back to its trigger as it closes).
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        asChild
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') {
            openAtPress.current = null;
            return;
          }
          openAtPress.current = open;
          e.preventDefault(); // composeEventHandlers then skips Radix's toggle
        }}
        // A scroll that started on the button: no click follows, forget it.
        onPointerCancel={() => {
          openAtPress.current = null;
        }}
        onClick={() => {
          const wasOpen = openAtPress.current;
          openAtPress.current = null;
          // From the open state at the press: an outside dismissal may already
          // have closed the menu at pointerdown, and a toggle would reopen it.
          if (wasOpen !== null) setOpen(!wasOpen);
        }}
      >
        <Button
          type="button"
          variant={primary ? 'default' : 'outline'}
          aria-label={t('quoteUi.adminPlan.collectAria', { n })}
          className={cn(TAP, className)}
        >
          {t('quoteUi.adminPlan.collect')}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuItem className={MENU_ITEM} onSelect={onPayByCard}>
          <CreditCard aria-hidden="true" className="size-4 text-muted-foreground" />
          {t('quoteUi.adminPlan.payByCard')}
        </DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM} onSelect={onRecordCash}>
          <Wallet aria-hidden="true" className="size-4 text-muted-foreground" />
          {t('quoteUi.adminPlan.recordCash')}
        </DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM} onSelect={onRecordTransfer}>
          <Landmark aria-hidden="true" className="size-4 text-muted-foreground" />
          {t('transfers.record.action')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** An installment still to pay: its payment will carry the stamp. */
const isOpenInstallment = (inst: QuoteInstallment): boolean =>
  inst.status === InstallmentStatus.PENDING || inst.status === InstallmentStatus.OVERDUE;

/** The installments that are (or will be) a payment: every one but the cancelled. */
const paymentCountOf = (installments: QuoteInstallment[]): number =>
  installments.filter((inst) => inst.status !== InstallmentStatus.CANCELLED).length;

/** "+ 1,000 de timbre" under an open installment's amount. */
function StampHint({ stamp, className }: { stamp: number; className?: string }) {
  const { t } = useT();
  if (!(stamp > 0)) return null;
  return (
    <span className={cn('block text-xs font-normal text-muted-foreground', className)}>
      {t('withholdingUi.stampHint', { stamp: formatAmount(stamp) })}
    </span>
  );
}

/**
 * Admin "Payer par carte" for an installment: the practitioner's retenue
 * choice first, then the ClicToPay page for the amount charged (the
 * installment + the stamp - the retenue).
 */
function AdminCardDialog({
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
  const { t, lang } = useT();
  // Its refusals are worded for the admin (« confirmez ou refusez
  // d'abord le virement en attente »).
  const payCard = usePayByCard({ audience: 'admin' });
  const [applyWithholding, setApplyWithholding] = useState(false);
  const [attemptConflict, setAttemptConflict] = useState(false);
  const apply = rates.withholdingRate > 0 && applyWithholding;
  const charge = previewInstallmentCharges(
    [target?.amount],
    rates.stampDuty,
    rates.withholdingRate,
    apply,
  );

  const start = async () => {
    if (!target) return;
    setAttemptConflict(false);
    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${quote.id}-${target.id}-${Date.now()}`;
    try {
      const session = await payCard.mutateAsync({
        quotationId: quote.id,
        installmentId: target.id,
        idempotencyKey,
        orderId: quote.orderId,
        language: lang === 'en' ? 'en' : 'fr',
        applyWithholding: apply,
      });
      const verificationUrl = `/payment/return?paymentId=${encodeURIComponent(
        session.paymentId,
      )}`;
      window.location.assign(session.paymentUrl ?? verificationUrl);
    } catch (err) {
      // The mutation hook toasts the API error; an open attempt with the
      // other retenue choice also gets a plain explanation here. Any other
      // refusal (a transfer awaiting confirmation…) is the toast's.
      if (isWithholdingChoiceConflict(err)) setAttemptConflict(true);
    }
  };

  return (
    <Dialog
      open={!!target}
      onOpenChange={(o) => {
        if (!o && !payCard.isPending) onClose();
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="shrink-0 gap-1 border-b py-4 pr-12 pl-5 text-left sm:pl-6">
          <DialogTitle className="text-base font-semibold leading-snug sm:text-lg">{t('quoteUi.adminCard.title')}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground tabular-nums">
            {t('quoteUi.adminCard.desc', { n: target?.installmentNumber ?? '' })}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 min-w-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-4 sm:gap-4 sm:px-6">
          <div className="grid gap-2">
            <WithholdingChoice
              rate={rates.withholdingRate}
              checked={applyWithholding}
              onCheckedChange={(checked) => {
                setApplyWithholding(checked);
                setAttemptConflict(false);
              }}
              charge={charge}
              currency={quote.currency}
              disabled={payCard.isPending}
            />
            <PriceIncludesTaxNote
              tvaRate={rates.tvaRate}
              stamp={rates.stampDuty}
              currency={quote.currency}
            />
          </div>
          {attemptConflict ? (
            <p
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
            >
              {t('withholdingUi.choiceConflict')}
            </p>
          ) : null}
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 gap-2 px-5 py-4 sm:px-6">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={payCard.isPending}
            className={cn(TERTIARY, TAP)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={start}
            disabled={payCard.isPending || !rates.ready}
            className={cn('tabular-nums', TAP)}
          >
            {payCard.isPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <CreditCard aria-hidden="true" />
            )}
            {t('quoteUi.adminCard.continue', { amount: money(charge.cash, quote.currency) })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ReceivedMethod = PaymentMethod.CASH | PaymentMethod.CHEQUE;

/**
 * Admin records money handed over at the clinic: cash or cheque, and
 * whether the practitioner kept the retenue à la source back.
 */
function RecordCashDialog({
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
  const record = useRecordCash();
  const [method, setMethod] = useState<ReceivedMethod>(PaymentMethod.CASH);
  const [applyWithholding, setApplyWithholding] = useState(false);
  const [receiptNumber, setReceiptNumber] = useState('');
  const [notes, setNotes] = useState('');
  const apply = rates.withholdingRate > 0 && applyWithholding;
  const charge = previewInstallmentCharges(
    [target?.amount],
    rates.stampDuty,
    rates.withholdingRate,
    apply,
  );

  const methods: Array<{ value: ReceivedMethod; label: string }> = [
    { value: PaymentMethod.CASH, label: t('quoteUi.recordCash.cash') },
    { value: PaymentMethod.CHEQUE, label: t('quoteUi.recordCash.cheque') },
  ];

  return (
    <Dialog
      open={!!target}
      onOpenChange={(o) => {
        if (!o && !record.isPending) onClose();
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="shrink-0 gap-1 border-b py-4 pr-12 pl-5 text-left sm:pl-6">
          <DialogTitle className="text-base font-semibold leading-snug sm:text-lg">{t('quoteUi.recordCash.title')}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground tabular-nums">
            {t('quoteUi.recordCash.desc', {
              n: target?.installmentNumber ?? '',
              amount: money(target?.amount, quote.currency),
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 min-w-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-4 sm:gap-4 sm:px-6">
          <div className="grid gap-1.5">
            <p className="text-sm font-medium">{t('quoteUi.recordCash.methodLabel')}</p>
            <div className="inline-grid w-full auto-cols-fr grid-flow-col rounded-lg bg-muted p-1">
              {methods.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={method === value}
                  onClick={() => setMethod(value)}
                  disabled={record.isPending}
                  className={cn(SEGMENT, method === value ? SEGMENT_ON : SEGMENT_OFF)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <WithholdingChoice
              rate={rates.withholdingRate}
              checked={applyWithholding}
              onCheckedChange={setApplyWithholding}
              charge={charge}
              currency={quote.currency}
              disabled={record.isPending}
              audience="admin"
              netLabel={t('withholdingUi.toCollect')}
            />
            <PriceIncludesTaxNote
              tvaRate={rates.tvaRate}
              stamp={rates.stampDuty}
              currency={quote.currency}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="receipt">
              {method === PaymentMethod.CHEQUE
                ? t('quoteUi.recordCash.chequeNumber')
                : t('quoteUi.recordCash.receiptNumber')}
            </Label>
            <Input
              id="receipt"
              value={receiptNumber}
              onChange={(e) => setReceiptNumber(e.target.value)}
              placeholder={t('common.optional')}
              className={FIELD}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="notes">{t('quoteUi.recordCash.notes')}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="text-base md:text-sm"
            />
          </div>
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 gap-2 px-5 py-4 sm:px-6">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={record.isPending}
            className={cn(TERTIARY, TAP)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            disabled={record.isPending || !rates.ready}
            className={cn('tabular-nums', TAP)}
            onClick={() => {
              if (!target) return;
              record.mutate(
                {
                  quotationId: quote.id,
                  installmentId: target.id,
                  orderId: quote.orderId,
                  dto: {
                    receiptNumber: receiptNumber.trim() || undefined,
                    notes: notes.trim() || undefined,
                    method,
                    applyWithholding: apply,
                    // The cash shown on the button: a stale figure (the
                    // quote re-priced meanwhile) is refused with a 409 and
                    // the hook reloads the quote.
                    expectedCash: charge.cash,
                  },
                },
                { onSuccess: onClose },
              );
            }}
          >
            {record.isPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            {t('quoteUi.recordCash.submit', { amount: money(charge.cash, quote.currency) })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Doctor — timeline + pay-by-card + declare-bank-transfer
// ═══════════════════════════════════════════════════════════════════════

function DoctorPlanView({
  quote,
  installments,
  batches,
  patientName,
  doctorName,
  orderCode,
}: {
  quote: Quotation;
  installments: QuoteInstallment[];
  batches: QuoteStepBatch[];
  /** Optional context forwarded to the inner pay dialog summary. */
  patientName?: string | null;
  doctorName?: string | null;
  orderCode?: string | null;
}) {
  const { t, lang } = useT();
  // Pay buttons used to be gated on `quote.status === APPROVED`, but
  // the doctor's review now skips an explicit Approve step — paying
  // the first installment IS the approval (backend auto-transitions
  // sent → approved on first payment). So treat SENT quotes the same
  // as APPROVED for Pay-button visibility on the doctor's side.
  const isApproved =
    quote.status === QuotationStatus.APPROVED ||
    quote.status === QuotationStatus.SENT;
  const batchByInstallment = useMemo(() => {
    const m = new Map<string, QuoteStepBatch>();
    batches.forEach((b) => m.set(b.installmentId, b));
    return m;
  }, [batches]);

  // Each installment's latest bank-transfer declaration and its derived
  // state (CONTRACT §7): « Reçu envoyé » / « En cours de vérification »
  // wait on the lab, « Refusé » carries its reason.
  const transfers = useMemo(
    () => new Map(installments.map((inst) => [inst.id, installmentTransferOf(inst)])),
    [installments],
  );

  // All currently-payable rows (pending/overdue, the available-from date
  // has arrived, and no transfer of theirs waits on the lab: declaring
  // again would REPLACE it). The first one drives the per-row "Pay now"
  // button; the full list drives the "Pay all" affordance + the dialog's
  // scope toggle. The backend still enforces availableFrom, so the UI
  // just filters proactively.
  const [now] = useState(() => Date.now());
  const payable = useMemo(
    () =>
      installments.filter(
        (i) =>
          isOpenInstallment(i) &&
          new Date(i.availableFrom).getTime() <= now &&
          !isTransferInFlight(transfers.get(i.id)?.state),
      ),
    [installments, now, transfers],
  );
  const nextPayable = payable[0];
  const inFlightCount = installments.filter((i) =>
    isTransferInFlight(transfers.get(i.id)?.state),
  ).length;

  // While a transfer waits on the lab, look again every 30 s: the row
  // turns « Payé » (and its steps unlock) or « Refusé » without a reload.
  useRefreshWhileInFlight(
    [
      paymentPlanKeys.installments(quote.id),
      paymentPlanKeys.batches(quote.id),
      quotationKeys.byOrder(quote.orderId),
    ],
    inFlightCount > 0,
  );

  // Price wording and the stamp, and warms the cache the pay dialog reads
  // its retenue rate from.
  const rates = useQuoteTaxRates(quote);
  // What every payable row costs paid now, one stamp each (the retenue,
  // the practitioner's choice, comes off in the dialog).
  const payableCharge = previewInstallmentCharges(
    payable.map((r) => r.amount),
    rates.stampDuty,
    0,
    false,
  );
  // The whole plan: the pack total plus one stamp per payment.
  const plan = previewPlanStamps(quote.totalPrice, paymentCountOf(installments), rates.stampDuty);
  // « Retenue si appliquée » (spec §4), as the devis states it, from the
  // rule in force now: the one the pay dialogs offer (switched on, a rate,
  // each payment at or above the threshold). Each planned installment is
  // its own base. An estimate: the practitioner ticks it at each payment;
  // shown while something is left to pay.
  const { rule: withholdingRule, ready: withholdingRuleReady } = useWithholdingRule();
  const retenue =
    withholdingRuleReady && installments.some(isOpenInstallment)
      ? estimateQuoteRetenue(
          quotePaymentBases(
            installments
              .filter((inst) => inst.status !== InstallmentStatus.CANCELLED)
              .map((inst) => inst.amount),
            quote.totalPrice,
          ),
          withholdingRule,
        )
      : null;
  const planToPay = plan.count > 0 && plan.stamps > 0 ? plan.total : toDec(quote.totalPrice);

  // ONE pay dialog, one receipt viewer, one withdraw confirmation for the
  // whole plan, owned here: a row's buttons move as the plan refetches
  // (a declared row stops being payable), the dialog must not move with
  // them. The dialog is remounted per opening (`seq`).
  const seqRef = useRef(0);
  const [payRequest, setPayRequest] = useState<PayRequest | null>(null);
  const [viewing, setViewing] = useState<TransferTarget | null>(null);
  const [withdrawing, setWithdrawing] = useState<TransferTarget | null>(null);
  const withdraw = useWithdrawBankTransfer();

  const openPay = (installment: QuoteInstallment, scope: PayScope, mode: PayMode) => {
    seqRef.current += 1;
    setPayRequest({
      installment,
      payable,
      scope,
      mode,
      transfer: transfers.get(installment.id)?.transfer ?? null,
      seq: seqRef.current,
    });
  };

  // The phone row shows the batch among its facts (as the admin's rows
  // do), so its header carries the installment's status only.
  const statusOf = (inst: QuoteInstallment, alignEnd: boolean, withBatch = true) => {
    const batch = withBatch ? batchByInstallment.get(inst.id) : undefined;
    const info = transfers.get(inst.id);
    const state = info?.state ?? null;
    const transfer = info?.transfer ?? null;
    return (
      <div className={cn('flex flex-col gap-1', alignEnd ? 'items-end' : 'items-start')}>
        <InstallmentStatusBadge status={inst.status} />
        {isTransferInFlight(state) || state === 'refused' ? (
          <TransferStateBadge state={state} />
        ) : null}
        {batch ? <BatchStatusBadge status={batch.status} /> : null}
        {isTransferInFlight(state) && transfer?.declaredAt ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('transfers.sentShort', {
              date: formatBusinessDayShort(transfer.declaredAt, lang, businessToday()),
            })}
          </span>
        ) : null}
      </div>
    );
  };

  /** « Motif : … » of a refused transfer: clamped in the table, in full on a card. */
  const refusalOf = (inst: QuoteInstallment, clamp: boolean) => {
    const info = transfers.get(inst.id);
    if (info?.state !== 'refused') return null;
    const reason = refusalReasonOf(info.transfer?.rejectionReason);
    const text = t('transfers.refused.reason', {
      reason: reason ?? t('transfers.refused.noReason'),
    });
    return clamp ? (
      <span
        className="mt-1 line-clamp-2 block max-w-56 text-xs leading-snug text-red-800 dark:text-red-300"
        title={text}
      >
        {text}
      </span>
    ) : (
      <p className="mt-3 rounded-md border-l-2 border-red-300 bg-red-50/70 px-3 py-2 text-sm text-red-950 dark:bg-red-950/30 dark:text-red-100">
        {text}
      </p>
    );
  };

  const actionsOf = (inst: QuoteInstallment, fullWidth: boolean) => {
    const info = transfers.get(inst.id);
    const state = info?.state ?? null;
    const transfer = info?.transfer ?? null;
    if (transfer && isTransferInFlight(state)) {
      const target = { installment: inst, transfer };
      return (
        <TransferInFlightActions
          fullWidth={fullWidth}
          hasProof={transfer.hasProof}
          onView={() => setViewing(target)}
          onReplace={() => openPay(inst, 'single', 'replace')}
          onWithdraw={() => setWithdrawing(target)}
        />
      );
    }
    const available = new Date(inst.availableFrom).getTime() <= now;
    if (!isApproved || nextPayable?.id !== inst.id || !available) return null;
    const refused = state === 'refused';
    return (
      <DoctorPayButton
        label={refused ? t('transfers.actions.resubmit') : undefined}
        icon={refused ? 'upload' : 'card'}
        fullWidth={fullWidth}
        onClick={() => openPay(inst, 'single', refused ? 'resubmit' : 'pay')}
      />
    );
  };

  return (
    <>
      <Card size="sm">
        <CardContent>
          <PackSummary quote={quote} price={quote.totalPrice} />
          <StudyDeductionBreakdown quote={quote} />
          {plan.count > 0 && plan.stamps > 0 ? (
            <dl className="mt-2 space-y-1 border-t pt-2 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0 text-muted-foreground">
                  {plan.count > 1
                    ? t('withholdingUi.stampTimes', {
                        count: plan.count,
                        stamp: formatAmount(plan.stampEach),
                      })
                    : t('withholdingUi.stamp')}
                </dt>
                <dd className="shrink-0 tabular-nums">+ {money(plan.stamps, quote.currency)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 font-medium">
                <dt className="min-w-0">{t('withholdingUi.totalWithStamps')}</dt>
                <dd className="shrink-0 tabular-nums">{money(plan.total, quote.currency)}</dd>
              </div>
            </dl>
          ) : null}
          {retenue ? (
            <>
              <dl className="mt-2 space-y-1 border-t pt-2 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="min-w-0 text-muted-foreground">
                    {t('quoteEditor.withholdingIfApplied', { rate: formatRate(retenue.rate, lang) })}
                  </dt>
                  <dd className="shrink-0 tabular-nums">
                    − {money(retenue.amount, quote.currency)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 font-medium">
                  <dt className="min-w-0">{t('quoteEditor.netIfWithholding')}</dt>
                  <dd className="shrink-0 tabular-nums">
                    {money(
                      (Math.round(planToPay * 1000) - Math.round(retenue.amount * 1000)) / 1000,
                      quote.currency,
                    )}
                  </dd>
                </div>
              </dl>
              <p className="mt-1 text-xs text-muted-foreground">
                {retenue.threshold
                  ? t('quoteUi.doctor.retenueNote', {
                      threshold: money(retenue.threshold, quote.currency),
                    })
                  : t('quoteUi.doctor.retenueNoteAll')}
                {retenue.eligiblePayments < retenue.payments
                  ? ` ${t('quoteEditor.withholdingEstimatePartial', {
                      count: retenue.eligiblePayments,
                      total: retenue.payments,
                    })}`
                  : null}
              </p>
            </>
          ) : null}
          <PriceIncludesTaxNote
            className="mt-1 sm:text-right"
            tvaRate={rates.tvaRate}
            stamp={rates.stampDuty}
            currency={quote.currency}
            basis={isHtPricedQuote(quote) ? 'ht' : 'ttc'}
          />
        </CardContent>
      </Card>

      {isApproved && payable.length > 1 && nextPayable ? (
        <Card className="border-emerald-200/60 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                {t('quoteUi.doctor.payAllTitle')}
              </div>
              <p className="mt-0.5 text-sm text-emerald-900 dark:text-emerald-200/80">
                {t('quoteUi.doctor.payAllBefore')}{' '}
                <strong>{payable.length}</strong>{' '}
                {t('quoteUi.doctor.payAllMiddle')}{' '}
                <strong>{money(payableCharge.cash, quote.currency)}</strong>{' '}
                {payableCharge.stamp > 0
                  ? t('quoteUi.doctor.payAllAfterStamps')
                  : t('quoteUi.doctor.payAllAfter')}
              </p>
            </div>
            <DoctorPayButton
              label={t('quoteUi.doctor.payAllBtn')}
              icon="card"
              fullWidth
              onClick={() => openPay(nextPayable, 'all', 'pay')}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            {t('quoteUi.doctor.timelineTitle')}
          </CardTitle>
          <CardDescription>
            {isApproved
              ? t('quoteUi.doctor.timelineDescApproved')
              : t('quoteUi.doctor.timelineDescNotApproved')}
          </CardDescription>
          {inFlightCount > 0 ? (
            <p
              role="status"
              className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <Clock className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              {t('transfers.panel.inFlightNote', { count: inFlightCount })}
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="p-0">
          <div className={cn('hidden md:block', TABLE_HEAD)}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead className="text-right">{t('quoteUi.adminPlan.colAmount')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colStatus')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colSteps')}</TableHead>
                <TableHead>{t('quoteUi.adminPlan.colAvailable')}</TableHead>
                <TableHead className="w-px whitespace-nowrap text-right">
                  {t('common.actions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {installments.map((inst) => {
                const batch = batchByInstallment.get(inst.id);
                const available =
                  new Date(inst.availableFrom).getTime() <= now;
                return (
                  <TableRow key={inst.id}>
                    <TableCell className="align-top tabular-nums">{inst.installmentNumber}</TableCell>
                    <TableCell className="align-top text-right font-medium whitespace-nowrap tabular-nums">
                      {money(inst.amount, quote.currency)}
                      {isOpenInstallment(inst) ? <StampHint stamp={rates.stampDuty} /> : null}
                    </TableCell>
                    <TableCell className="align-top">
                      {statusOf(inst, false)}
                      {refusalOf(inst, true)}
                    </TableCell>
                    <TableCell className="align-top text-sm tabular-nums">
                      {batch
                        ? `${batch.fromStep} → ${batch.toStep}`
                        : '—'}
                    </TableCell>
                    <TableCell className="align-top text-sm tabular-nums">
                      {formatTimestampDay(inst.availableFrom, lang)}
                      {!available ? (
                        <div className="text-xs text-muted-foreground">
                          {t('quoteUi.doctor.lockedUntil')}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="w-px whitespace-nowrap align-top text-right">
                      {actionsOf(inst, false)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
          {/* Phone: one divided row per installment, like the lab's view. */}
          <div className="divide-y border-t md:hidden">
            {installments.map((inst) => {
              const batch = batchByInstallment.get(inst.id);
              const available = new Date(inst.availableFrom).getTime() <= now;
              const actions = actionsOf(inst, true);
              return (
                <div key={inst.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold">
                      {t('quoteUi.plan.rowTitle', { n: inst.installmentNumber })}
                    </p>
                    {statusOf(inst, true, false)}
                  </div>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {money(inst.amount, quote.currency)}
                  </p>
                  {isOpenInstallment(inst) ? <StampHint stamp={rates.stampDuty} /> : null}
                  {refusalOf(inst, false)}
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">
                        {t('quoteUi.adminPlan.colSteps')}
                      </dt>
                      <dd className="tabular-nums">
                        {batch ? `${batch.fromStep} → ${batch.toStep}` : '—'}
                      </dd>
                    </div>
                    {batch ? (
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t('quoteUi.adminPlan.colBatch')}
                        </dt>
                        <dd>
                          <BatchStatusBadge status={batch.status} />
                        </dd>
                      </div>
                    ) : null}
                    <div className="col-span-2 min-w-0">
                      <dt className="text-xs text-muted-foreground">
                        {t('quoteUi.adminPlan.colAvailable')}
                      </dt>
                      <dd className="tabular-nums">
                        {formatTimestampDay(inst.availableFrom, lang)}
                        {!available ? (
                          <span className="block text-xs text-muted-foreground">
                            {t('quoteUi.doctor.lockedUntil')}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  </dl>
                  {actions ? <div className="mt-4">{actions}</div> : null}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {payRequest ? (
        <PaymentMethodDialog
          key={payRequest.seq}
          open
          onClose={() => setPayRequest(null)}
          quote={quote}
          installment={payRequest.installment}
          payable={payRequest.payable}
          defaultScope={payRequest.scope}
          mode={payRequest.mode}
          transfer={payRequest.transfer}
          patientName={patientName}
          doctorName={doctorName}
          orderCode={orderCode}
        />
      ) : null}

      {viewing ? (
        <InstallmentReceiptViewer
          quote={quote}
          target={viewing}
          orderCode={orderCode}
          onClose={() => setViewing(null)}
        />
      ) : null}

      <WithdrawTransferDialog
        open={!!withdrawing}
        onOpenChange={(open) => {
          if (!open) setWithdrawing(null);
        }}
        description={t('transfers.withdrawDialog.descInstallment', {
          n: withdrawing?.installment.installmentNumber ?? '',
        })}
        pending={withdraw.isPending}
        onConfirm={() => {
          if (!withdrawing) return;
          withdraw.mutate(
            {
              paymentId: withdrawing.transfer.paymentId,
              quotationId: quote.id,
              orderId: quote.orderId,
            },
            { onSettled: () => setWithdrawing(null) },
          );
        }}
      />
    </>
  );
}

/** One installment's declaration waiting on the lab. */
interface TransferTarget {
  installment: QuoteInstallment;
  transfer: InstallmentLatestTransfer;
}

type PayScope = 'single' | 'all';

/**
 * Why the pay dialog opens: a payment; a new receipt for a transfer still
 * waiting on the lab (`replace`: bank transfer only, the server supersedes
 * the old declaration); a payment after a refused transfer (`resubmit`:
 * the reason on top).
 */
type PayMode = 'pay' | 'replace' | 'resubmit';

interface PayRequest {
  installment: QuoteInstallment;
  /** The payable rows when the dialog opened: they stay put while it is open. */
  payable: QuoteInstallment[];
  scope: PayScope;
  mode: PayMode;
  transfer: InstallmentLatestTransfer | null;
  seq: number;
}

function DoctorPayButton({
  label,
  icon,
  fullWidth = false,
  onClick,
}: {
  label?: string;
  icon: 'card' | 'upload';
  fullWidth?: boolean;
  onClick: () => void;
}) {
  const { t } = useT();
  const Icon = icon === 'upload' ? Upload : CreditCard;
  return (
    <Button onClick={onClick} className={cn(TAP, fullWidth && 'w-full sm:w-auto')}>
      <Icon aria-hidden="true" />
      {label ?? t('quoteUi.doctor.payNow')}
    </Button>
  );
}

/** « Voir le reçu » / « Remplacer le reçu » / « Retirer » on a declaration in flight. */
function TransferInFlightActions({
  hasProof,
  fullWidth,
  onView,
  onReplace,
  onWithdraw,
}: {
  hasProof: boolean;
  fullWidth: boolean;
  onView: () => void;
  onReplace: () => void;
  onWithdraw: () => void;
}) {
  const { t } = useT();
  const button = cn(TAP, fullWidth && 'w-full');
  return (
    <div
      className={cn(
        fullWidth ? 'grid grid-cols-1 gap-2 sm:grid-cols-3' : 'flex justify-end gap-2',
      )}
    >
      <Button variant="outline" className={button} onClick={onReplace}>
        <Upload aria-hidden="true" />
        {t('transfers.actions.replaceReceipt')}
      </Button>
      {hasProof ? (
        <Button variant="ghost" className={cn(button, TERTIARY)} onClick={onView}>
          {t('transfers.actions.viewReceipt')}
        </Button>
      ) : null}
      <Button variant="ghost" className={cn(button, TERTIARY)} onClick={onWithdraw}>
        {t('transfers.actions.withdraw')}
      </Button>
    </div>
  );
}

/**
 * The receipt of a declaration in flight, with what was wired (the
 * doctor's own payment row: cash, stamp, retenue).
 */
function InstallmentReceiptViewer({
  quote,
  target,
  orderCode,
  onClose,
}: {
  quote: Quotation;
  target: TransferTarget;
  orderCode?: string | null;
  onClose: () => void;
}) {
  const { t } = useT();
  const { installment, transfer } = target;
  const own = useOwnPayment(quote.id, transfer.paymentId);
  const payment = own.data;
  const code = orderCode || quote.quotationNumber || '—';
  return (
    <ReceiptViewerDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      source={{ kind: 'installment', paymentId: transfer.paymentId }}
      version={transfer.declaredAt}
      description={t('transfers.viewer.descInstallment', {
        n: installment.installmentNumber,
        code,
      })}
      fileBaseName={`${code}-${installment.installmentNumber}`}
      details={
        <ReceiptSummary
          state={transferStateOf(transfer)}
          cash={payment?.amount ?? null}
          split={
            payment
              ? recordedSplit(
                  payment.amount,
                  payment.withholdingAmount,
                  payment.withholdingRate,
                  payment.stampAmount,
                  payment.settledAmount,
                )
              : null
          }
          currency={quote.currency}
          sentAt={transfer.declaredAt}
          rejectionReason={transfer.rejectionReason}
        />
      }
    />
  );
}

function PaymentMethodDialog({
  open,
  onClose,
  quote,
  installment,
  payable,
  defaultScope,
  mode = 'pay',
  transfer = null,
  patientName,
  doctorName,
  orderCode,
}: {
  open: boolean;
  onClose: () => void;
  quote: Quotation;
  installment: QuoteInstallment;
  payable: QuoteInstallment[];
  defaultScope: PayScope;
  mode?: PayMode;
  /** The installment's latest declaration (replace: the one replaced; resubmit: the refused one). */
  transfer?: InstallmentLatestTransfer | null;
  patientName?: string | null;
  doctorName?: string | null;
  orderCode?: string | null;
}) {
  const { t, lang } = useT();
  const replacing = mode === 'replace';
  const { data: billingDefaults, isLoading: billingDefaultsLoading } =
    useBillingPublicDefaults(open);
  const rates = useQuoteTaxRates(quote, open);
  // Replacing a receipt keeps what the declaration was made with: its
  // retenue choice comes from the doctor's own payment row.
  const ownPayment = useOwnPayment(quote.id, transfer?.paymentId, open && replacing);
  // Retenue à la source: one choice for the whole payment, applied to each
  // installment separately (each one is its own invoice). null = not
  // touched yet (a replacement then keeps the declaration's choice).
  const [withholdingChoice, setWithholdingChoice] = useState<boolean | null>(null);
  const applyWithholding =
    withholdingChoice ??
    (replacing && ownPayment.data ? toDec(ownPayment.data.withholdingAmount) > 0 : false);
  // A card session refused because one is already open with the other choice.
  const [attemptConflict, setAttemptConflict] = useState(false);
  // Backend currently allows all three methods. If the project later
  // adds `allowedPaymentMethods` on the quote, swap this constant for
  // `quote.allowedPaymentMethods ?? QUOTE_PAYMENT_METHODS`. After a refused
  // transfer the doctor most likely sends a new receipt: transfer first.
  const [method, setMethod] = useState<PaymentMethod>(
    mode === 'pay' ? PaymentMethod.CARD : PaymentMethod.BANK_TRANSFER,
  );
  const [scope, setScope] = useState<PayScope>(
    defaultScope === 'all' ? 'single' : defaultScope,
  );

  const payCard = usePayByCard();
  const declareBT = useDeclareBankTransfer();
  const [bankReference, setBankReference] = useState('');
  // The receipt, prepared (compressed / converted) by the picker.
  const [receipt, setReceipt] = useState<PreparedReceipt | null>(null);
  const [uploadFraction, setUploadFraction] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<ReceiptErrorView | null>(null);
  const [triedWithoutReceipt, setTriedWithoutReceipt] = useState(false);
  // One base key per receipt sent; each installment derives its own from
  // it, so a retry replays what already reached the server.
  const baseKeyRef = useRef<string | null>(null);
  // Installments already declared by this dialog: a retry after a partial
  // failure sends only the others.
  const declaredIdsRef = useRef<Set<string>>(new Set());
  // The rows of a declaration in progress stay fixed: each success
  // refetches the plan, which would otherwise shrink the list mid-way.
  const [lockedTargets, setLockedTargets] = useState<QuoteInstallment[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const bankTransferRef = useRef<HTMLDivElement | null>(null);

  // The "all" path fires one request per installment — we surface
  // progress to the doctor so it doesn't look frozen on the 2nd of N.
  const [progress, setProgress] = useState<
    { done: number; total: number } | null
  >(null);

  const canPickAll = payable.length > 1 && !replacing;
  const targets = lockedTargets ?? (scope === 'all' ? payable : [installment]);
  const total = targets.reduce((acc, t) => acc + toDec(t.amount), 0);
  const isResolvingPaymentOptions = billingDefaultsLoading && open;
  const hasBalanceDue = total > 0;
  const hasBankTransfer = hasUsableBankTransferDetails(
    billingDefaults?.bankDetails,
  );
  const methods = useMemo(
    () =>
      !isResolvingPaymentOptions && hasBalanceDue
        ? QUOTE_PAYMENT_METHODS.filter(
            (m) => m !== PaymentMethod.BANK_TRANSFER || hasBankTransfer,
          ).filter((m) => !replacing || m === PaymentMethod.BANK_TRANSFER)
        : [],
    [hasBalanceDue, hasBankTransfer, isResolvingPaymentOptions, replacing],
  );
  const activeMethod = methods.includes(method) ? method : methods[0] ?? null;
  // The practitioner applies the retenue on what they pay themselves; cash
  // is recorded by the clinic, which enters the choice there.
  const offersWithholding =
    rates.withholdingRate > 0 &&
    (activeMethod === PaymentMethod.CARD ||
      activeMethod === PaymentMethod.BANK_TRANSFER);
  const withholdingApplied = offersWithholding && applyWithholding;
  // Each installment is its own payment and facture: its own stamp, its
  // own retenue. `cash` is what the card is charged / what to wire.
  const charge = previewInstallmentCharges(
    targets.map((r) => r.amount),
    rates.stampDuty,
    rates.withholdingRate,
    withholdingApplied,
  );
  const refusalReason =
    mode === 'resubmit' ? refusalReasonOf(transfer?.rejectionReason) : null;

  useEffect(() => {
    if (!open || activeMethod !== PaymentMethod.BANK_TRANSFER) return;

    const timer = window.setTimeout(() => {
      bankTransferRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 80);

    return () => window.clearTimeout(timer);
  }, [activeMethod, open]);

  const changeReceipt = (next: PreparedReceipt | null) => {
    setReceipt(next);
    setUploadError(null);
    setTriedWithoutReceipt(false);
    // Another receipt is another declaration.
    baseKeyRef.current = null;
  };

  const close = () => {
    setProgress(null);
    setBankReference('');
    changeReceipt(null);
    declaredIdsRef.current = new Set();
    setLockedTargets(null);
    setMethod(mode === 'pay' ? PaymentMethod.CARD : PaymentMethod.BANK_TRANSFER);
    setScope(defaultScope === 'all' ? 'single' : defaultScope);
    setWithholdingChoice(null);
    setAttemptConflict(false);
    onClose();
  };

  const submit = async () => {
    if (!activeMethod) return;

    if (activeMethod === PaymentMethod.CASH) {
      // Cash is admin-recorded. No doctor endpoint either way.
      toast.info(t('quoteUi.payDialog.cashToast'));
      close();
      return;
    }

    if (activeMethod === PaymentMethod.CARD) {
      setProgress({ done: 0, total: 1 });
      setAttemptConflict(false);
      try {
        const idempotencyKey =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `${quote.id}-${installment.id}`;
        const session = await payCard.mutateAsync({
          quotationId: quote.id,
          installmentId: installment.id,
          idempotencyKey,
          orderId: quote.orderId,
          language: lang === 'en' ? 'en' : 'fr',
          applyWithholding: withholdingApplied,
        });
        setProgress({ done: 1, total: 1 });
        const verificationUrl = `/payment/return?paymentId=${encodeURIComponent(
          session.paymentId,
        )}`;
        window.location.assign(session.paymentUrl ?? verificationUrl);
      } catch (err) {
        setProgress(null);
        // The hook toasts the API error; an open attempt with the other
        // retenue choice also gets a plain explanation in the dialog. Any
        // other refusal (a transfer awaiting confirmation…) is the toast's.
        if (isWithholdingChoiceConflict(err)) setAttemptConflict(true);
      }
      return;
    }

    // BANK_TRANSFER — the receipt is mandatory (the server answers a
    // dentist PROOF_REQUIRED without one).
    if (!receipt) {
      setTriedWithoutReceipt(true);
      return;
    }
    // Sequential loop — one declaration per installment, same receipt and
    // reference so the admin matches them to the doctor's single bank
    // wire; each with its own key so a retry never declares twice, and
    // partial progress shown in case one tranche fails mid-way.
    const batch = targets;
    setLockedTargets(batch);
    baseKeyRef.current ??= newIdempotencyKey();
    const baseKey = baseKeyRef.current;
    setUploadError(null);
    setSubmitting(true);
    const countDone = () => batch.filter((row) => declaredIdsRef.current.has(row.id)).length;
    setProgress({ done: countDone(), total: batch.length });
    try {
      for (const row of batch) {
        if (declaredIdsRef.current.has(row.id)) continue;
        setUploadFraction(null);
        await declareBT.mutateAsync({
          quotationId: quote.id,
          installmentId: row.id,
          orderId: quote.orderId,
          bankReference: bankReference.trim() || undefined,
          proofFile: receipt.file,
          applyWithholding: withholdingApplied,
          // This installment's own cash as shown (each is its own payment:
          // its stamp, its retenue). A replacement keeps the declared
          // amounts, so the server does not compare it there.
          expectedCash: replacing
            ? undefined
            : previewPaymentCharge(
                row.amount,
                rates.stampDuty,
                rates.withholdingRate,
                withholdingApplied,
              ).cash,
          idempotencyKey: installmentIdempotencyKey(baseKey, row.installmentNumber),
          onUploadProgress: setUploadFraction,
          intent: replacing ? 'replace' : 'declare',
          silent: batch.length > 1,
        });
        declaredIdsRef.current.add(row.id);
        setProgress({ done: countDone(), total: batch.length });
      }
      if (batch.length > 1) {
        toast.success(t('transfers.dialog.declaredAll', { count: batch.length }));
      }
      close();
    } catch (err) {
      // Explained inline under the receipt, with a retry when it helps.
      const view = receiptErrorOf(err);
      if (view.newKey) baseKeyRef.current = null;
      setUploadError(view);
      const done = countDone();
      setProgress(done > 0 ? { done, total: batch.length } : null);
    } finally {
      setSubmitting(false);
      setUploadFraction(null);
    }
  };

  const isPending = payCard.isPending || declareBT.isPending || submitting;
  const partialDone =
    !isPending && progress && progress.total > 1 && progress.done > 0 && progress.done < progress.total
      ? progress
      : null;

  // Right-column status pill: changes tone with the chosen scope —
  // single tranche reads as a focused action; "all remaining" reads as
  // a heavier multi-payment commitment. Both hint at the scope without
  // forcing the doctor to re-read the header.
  const scopeLabel =
    scope === 'all'
      ? t('quoteUi.payDialog.scopeAllLabel', { count: targets.length })
      : t('quoteUi.payDialog.scopeSingleLabel', {
          n: installment.installmentNumber,
        });

  const dueDayLabel =
    scope === 'single' && installment.dueDate
      ? formatTimestampDay(installment.dueDate, lang)
      : null;

  // The facts of the payment. Beside the methods on a wide screen; after
  // them on a phone, where the methods are the reason the dialog is open.
  const summaryBlock = (
    <>
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        {t('quoteUi.payDialog.summary')}
      </h3>
      <dl className="space-y-2.5">
        <DetailRow label={t('quoteUi.payDialog.scope')} value={scopeLabel} />
        {dueDayLabel ? (
          <DetailRow
            label={t('quoteUi.payDialog.dueDate')}
            value={<span className="tabular-nums">{dueDayLabel}</span>}
          />
        ) : null}
        {quote.pack || quote.packName ? (
          <DetailRow
            label={t('quoteUi.payDialog.pack')}
            value={
              quote.pack
                ? pickLocalized(quote.pack.nameI18n ?? quote.pack.name, lang) ||
                  quote.pack.name
                : (quote.packName as string)
            }
          />
        ) : null}
        {patientName ? (
          <DetailRow label={t('quoteUi.payDialog.patient')} value={patientName} />
        ) : null}
        {doctorName ? (
          <DetailRow label={t('quoteUi.payDialog.doctor')} value={`Dr. ${doctorName}`} />
        ) : null}
        {orderCode ? (
          <DetailRow
            label={t('quoteUi.payDialog.order')}
            value={<span className="break-all">{orderCode}</span>}
          />
        ) : null}
      </dl>

      {/* Secure-payment reassurance. */}
      <p className="mt-5 flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        <span>{t('quoteUi.payDialog.secureNote')}</span>
      </p>
    </>
  );
  const footNote = (
    <p className="text-xs text-muted-foreground">
      {activeMethod === PaymentMethod.CARD
        ? t('quoteUi.payDialog.footCard')
        : activeMethod === PaymentMethod.BANK_TRANSFER
          ? t('quoteUi.payDialog.footBank')
          : activeMethod === PaymentMethod.CASH
            ? t('quoteUi.payDialog.footCash')
            : t('quoteUi.payDialog.footDefault')}
    </p>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isPending) return;
        if (!next) close();
      }}
    >
      <DialogContent className="flex h-[calc(100dvh-1rem)] max-h-[900px] w-full max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0 sm:h-[90dvh] sm:max-w-[600px] lg:h-[82dvh] lg:max-w-[920px]">
        {/* ─── Header ─────────────────────────────────────────────── */}
        <DialogHeader className="shrink-0 space-y-1 border-b bg-card py-4 pl-5 pr-14 text-left sm:py-5 sm:pl-8 sm:pr-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold leading-snug sm:text-lg">
                {replacing
                  ? t('transfers.dialog.replaceTitle')
                  : t('quoteUi.payDialog.title', {
                      amount: money(charge.cash, quote.currency),
                    })}
              </DialogTitle>
              <DialogDescription>
                {scope === 'all'
                  ? t('quoteUi.payDialog.descAll', { count: targets.length })
                  : t('quoteUi.payDialog.descSingle', {
                      n: installment.installmentNumber,
                    })}
              </DialogDescription>
            </div>
            <Badge variant="outline" className={BADGE_TONE.waiting}>
              <Clock aria-hidden="true" />
              {t('quoteUi.payDialog.dueBadge')}
            </Badge>
          </div>
        </DialogHeader>

        {/*
          One natural body scroller below lg prevents nested-scroll
          traps on phones. At desktop size the summary remains visible
          while only the payment workspace scrolls.
         */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] lg:grid lg:grid-cols-[38%_minmax(0,1fr)] lg:overflow-hidden">
          {/* Amount and order context. On a phone only the amount and the
              due date sit above the methods; the summary follows them. */}
          <aside className="flex flex-col border-b bg-muted/30 p-5 sm:p-6 lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-7">
            {/* What changes hands: the installment(s) + one stamp each -
                the retenue when ticked. The breakdown sits by the method. */}
            <p className="text-sm text-muted-foreground">
              {t('quoteUi.payDialog.amountToPay')}
            </p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">
              {money(charge.cash, quote.currency)}
            </p>
            <PriceIncludesTaxNote
              className="mt-1.5 shrink-0"
              tvaRate={rates.tvaRate}
              stamp={rates.stampDuty}
              currency={quote.currency}
            />
            {dueDayLabel ? (
              <p className="mt-3 flex items-baseline justify-between gap-4 text-sm lg:hidden">
                <span className="text-muted-foreground">{t('quoteUi.payDialog.dueDate')}</span>
                <span className="tabular-nums">{dueDayLabel}</span>
              </p>
            ) : null}
            <p className="mt-3 hidden text-sm text-muted-foreground lg:block">
              {scope === 'all'
                ? t('quoteUi.payDialog.asideAll', { count: targets.length })
                : t('quoteUi.payDialog.asideSingle', {
                    n: installment.installmentNumber,
                  })}
            </p>

            <div className="mt-7 hidden lg:flex lg:flex-1 lg:flex-col">
              {summaryBlock}
              <div className="mt-auto pt-6">{footNote}</div>
            </div>
          </aside>

          {/* Payment workspace */}
          <section
            aria-label={t('quoteUi.payDialog.sectionAria')}
            tabIndex={0}
            className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-gutter:stable]"
          >
            <div className="space-y-5 p-5 sm:p-6 lg:p-7">
              {/* After a refusal: why, before anything else. */}
              {mode === 'resubmit' ? (
                <div
                  role="note"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
                >
                  <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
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
                  {transfer?.declaredAt
                    ? t('transfers.dialog.replaceDesc', {
                        date: formatBusinessDay(transfer.declaredAt, lang),
                      })
                    : t('transfers.dialog.replaceDescUndated')}
                </p>
              ) : null}

              {canPickAll && !lockedTargets ? (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">
                    {t('quoteUi.payDialog.scopeHeading')}
                  </h3>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                    <button
                      type="button"
                      aria-pressed={scope === 'single'}
                      onClick={() => setScope('single')}
                      disabled={isPending}
                      className={cn(
                        'min-h-11 min-w-0 rounded-md px-3 py-2 text-left text-sm transition-colors',
                        scope === 'single' ? SEGMENT_ON : SEGMENT_OFF,
                      )}
                    >
                      <span className="block font-medium">
                        {t('quoteUi.payDialog.thisInstallment')}
                      </span>
                      {/* Wraps on a phone; the amount itself never splits. */}
                      <span className="mt-0.5 block text-xs tabular-nums opacity-80">
                        #{installment.installmentNumber} ·{' '}
                        <span className="whitespace-nowrap">
                          {money(installment.amount, quote.currency)}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={scope === 'all'}
                      onClick={() => setScope('all')}
                      disabled={
                        isPending || activeMethod === PaymentMethod.CARD
                      }
                      className={cn(
                        'min-h-11 min-w-0 rounded-md px-3 py-2 text-left text-sm transition-colors disabled:opacity-50',
                        scope === 'all' ? SEGMENT_ON : SEGMENT_OFF,
                      )}
                    >
                      <span className="block font-medium">
                        {t('quoteUi.payDialog.allRemaining')}
                      </span>
                      <span className="mt-0.5 block text-xs tabular-nums opacity-80">
                        {t('quoteUi.payDialog.installmentsCount', {
                          count: payable.length,
                        })}{' '}
                        ·{' '}
                        <span className="whitespace-nowrap">
                          {money(
                            sumAmounts(payable.map((r) => r.amount)),
                            quote.currency,
                          )}
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}

              {methods.length > 0 && !replacing ? (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">
                    {t('quoteUi.payDialog.methodHeading')}
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {methods.map((m) => {
                      const isSelected = activeMethod === m;
                      const Icon =
                        m === PaymentMethod.CARD
                          ? CreditCard
                          : m === PaymentMethod.BANK_TRANSFER
                            ? Landmark
                            : Wallet;
                      const description =
                        m === PaymentMethod.CARD
                          ? t('quoteUi.payDialog.methodCardDesc')
                          : m === PaymentMethod.BANK_TRANSFER
                            ? t('quoteUi.payDialog.methodBankDesc')
                            : t('quoteUi.payDialog.methodCashDesc');
                      return (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setMethod(m);
                            if (m === PaymentMethod.CARD) setScope('single');
                          }}
                          disabled={isPending || !!lockedTargets}
                          className={cn(
                            'flex min-h-14 items-start gap-3 rounded-lg border bg-card p-3 text-left transition-colors',
                            isSelected
                              ? 'border-foreground ring-1 ring-foreground'
                              : 'hover:border-foreground/30',
                          )}
                        >
                          <Icon
                            aria-hidden="true"
                            className={cn(
                              'mt-0.5 size-4 shrink-0',
                              isSelected ? 'text-foreground' : 'text-muted-foreground',
                            )}
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">
                              {t(`paymentsCommon.method.${m}`)}
                            </span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* The breakdown: installment(s) TTC, one stamp each, the
                  retenue when ticked (card and transfer only: cash is
                  recorded by the clinic with the choice made there). */}
              {activeMethod && !isResolvingPaymentOptions ? (
                <WithholdingChoice
                  rate={rates.withholdingRate}
                  offer={offersWithholding}
                  checked={applyWithholding}
                  onCheckedChange={(checked) => {
                    setWithholdingChoice(checked);
                    setAttemptConflict(false);
                  }}
                  charge={charge}
                  kind={scope === 'all' ? 'installments' : 'installment'}
                  currency={quote.currency}
                  disabled={isPending || !!lockedTargets}
                  netLabel={
                    activeMethod === PaymentMethod.BANK_TRANSFER
                      ? t('withholdingUi.toTransfer')
                      : undefined
                  }
                />
              ) : null}

              {isResolvingPaymentOptions || methods.length === 0 ? (
                <PaymentOptionNotice
                  hasBalanceDue={hasBalanceDue}
                  isLoading={isResolvingPaymentOptions}
                />
              ) : activeMethod === PaymentMethod.CARD ? (
                <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/40">
                  <div className="flex items-start gap-3">
                    <CreditCard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-blue-700 dark:text-blue-300" />
                    <div>
                      <p className="text-sm font-medium text-blue-950 dark:text-blue-100">
                        {t('quoteUi.payDialog.cardTitle')}
                      </p>
                      <p className="mt-1 text-xs text-blue-900/80 dark:text-blue-200/80">
                        {scope === 'all'
                          ? t('quoteUi.payDialog.cardAllDesc')
                          : t('quoteUi.payDialog.cardSingleDesc')}
                      </p>
                    </div>
                  </div>
                </div>
              ) : activeMethod === PaymentMethod.BANK_TRANSFER ? (
                <div ref={bankTransferRef} className="scroll-mt-4 space-y-3">
                {/* Where to wire first (the same account as the treatment
                    fee, from the billing settings), then the declaration.
                    The amount: stamps included, net of the retenue when
                    applied. */}
                <BankTransferInstructions
                  bankDetails={billingDefaults?.bankDetails ?? null}
                  {...transferBeneficiary(billingDefaults)}
                  amount={charge.cash}
                  amountNote={
                    charge.stamp > 0 && charge.withholding > 0
                      ? t('quoteUi.payDialog.btAmountStampWithholding', {
                          stamp: money(charge.stamp, quote.currency),
                          amount: money(charge.withholding, quote.currency),
                        })
                      : charge.stamp > 0
                        ? t('quoteUi.payDialog.btAmountStamp', {
                            stamp: money(charge.stamp, quote.currency),
                          })
                        : charge.withholding > 0
                          ? t('quoteUi.payDialog.btAmountWithholding', {
                              amount: money(charge.withholding, quote.currency),
                            })
                          : undefined
                  }
                  currency={quote.currency}
                  paymentReference={orderCode || quote.quotationNumber}
                />
                <Card id="installment-bank-transfer">
                  <CardContent className="space-y-4 pt-5">
                    <div className="flex items-start gap-3">
                      <Landmark
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      />
                      <div>
                        <p className="text-sm font-medium">
                          {t('quoteUi.payDialog.btTitle')}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {t('quoteUi.payDialog.btDesc')}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="installment-bank-reference">
                        {t('quoteUi.payDialog.bankRefLabel')}{' '}
                        <span className="font-normal text-muted-foreground">
                          {t('quoteUi.payDialog.optionalSuffix')}
                        </span>
                      </Label>
                      <Input
                        id="installment-bank-reference"
                        value={bankReference}
                        onChange={(e) => setBankReference(e.target.value)}
                        placeholder={t('quoteUi.payDialog.bankRefPlaceholder')}
                        disabled={isPending}
                        maxLength={120}
                        className={FIELD}
                      />
                    </div>

                    <ReceiptPicker
                      value={receipt}
                      onChange={changeReceipt}
                      disabled={isPending}
                      uploading={declareBT.isPending}
                      progress={uploadFraction}
                      error={uploadError}
                      onRetry={() => void submit()}
                      showRequired={triedWithoutReceipt}
                    />

                    <p className="rounded-lg border border-blue-100 bg-blue-50/60 p-3 text-xs text-blue-900/85 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-100">
                      {scope === 'all'
                        ? t('quoteUi.payDialog.btNoteAll', {
                            count: targets.length,
                          })
                        : t('quoteUi.payDialog.btNoteSingle')}
                    </p>
                  </CardContent>
                </Card>
                </div>
              ) : (
                <div className="rounded-lg border border-amber-100 bg-amber-50/60 p-4 dark:border-amber-900/60 dark:bg-amber-950/40">
                  <div className="flex items-start gap-3">
                    <Wallet aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
                    <div>
                      <p className="text-sm font-medium text-amber-950 dark:text-amber-100">
                        {t('quoteUi.payDialog.cashTitle')}
                      </p>
                      <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80">
                        {t('quoteUi.payDialog.cashDesc')}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {attemptConflict ? (
                <p
                  role="alert"
                  className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  {t('withholdingUi.choiceConflict')}
                </p>
              ) : null}

              {isPending && progress && progress.total > 1 ? (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border bg-card p-3 text-xs"
                >
                  <Loader2 aria-hidden="true" className="size-4 animate-spin text-muted-foreground" />
                  {t('quoteUi.payDialog.progress', {
                    done: progress.done,
                    total: progress.total,
                  })}
                </div>
              ) : partialDone ? (
                <p
                  role="status"
                  className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  {t('transfers.dialog.partial', {
                    done: partialDone.done,
                    total: partialDone.total,
                  })}
                </p>
              ) : isPending && activeMethod === PaymentMethod.CARD && progress ? (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border bg-card p-3 text-xs"
                >
                  <Loader2 aria-hidden="true" className="size-4 animate-spin text-muted-foreground" />
                  {t('quoteUi.payDialog.progress', {
                    done: progress.done,
                    total: progress.total,
                  })}
                </div>
              ) : null}
            </div>
          </section>

          {/* Phone and tablet: the summary after the methods. */}
          <div className="border-t p-5 sm:p-6 lg:hidden">
            {summaryBlock}
            <div className="mt-4">{footNote}</div>
          </div>
        </div>

        {/* ─── Footer ─────────────────────────────────────────────── */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-card px-5 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-8 sm:py-4">
          <Button
            variant="ghost"
            onClick={close}
            disabled={isPending}
            className={cn('w-full sm:w-auto', TERTIARY, TAP)}
          >
            {activeMethod ? t('common.cancel') : t('common.close')}
          </Button>
          {activeMethod ? (
            <Button
              onClick={() => void submit()}
              disabled={isPending}
              className={cn('w-full tabular-nums sm:w-auto sm:min-w-[180px]', TAP)}
            >
              {isPending ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : activeMethod === PaymentMethod.CARD ? (
                <CreditCard aria-hidden="true" />
              ) : activeMethod === PaymentMethod.BANK_TRANSFER ? (
                <Send aria-hidden="true" />
              ) : null}
              {activeMethod === PaymentMethod.CARD
                ? scope === 'all'
                  ? t('quoteUi.payDialog.payTranches', {
                      count: targets.length,
                    })
                  : t('quoteUi.payDialog.payByCard', {
                      amount: money(charge.cash, quote.currency),
                    })
                : activeMethod === PaymentMethod.BANK_TRANSFER
                  ? replacing
                    ? t('transfers.dialog.replaceSubmit')
                    : scope === 'all'
                      ? t('quoteUi.payDialog.submitDeclarations', {
                          count: targets.length,
                        })
                      : t('quoteUi.payDialog.submitDeclaration')
                  : t('quoteUi.payDialog.gotIt')}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PaymentOptionNotice({
  hasBalanceDue,
  isLoading,
}: {
  hasBalanceDue: boolean;
  isLoading: boolean;
}) {
  const { t } = useT();
  return (
    <Card
      className={
        isLoading
          ? 'border-border bg-muted/30'
          : hasBalanceDue
            ? 'border-amber-200 bg-amber-50/50'
            : 'border-emerald-200 bg-emerald-50/50'
      }
    >
      <CardContent className="flex items-start gap-3 pt-4 text-sm">
        {isLoading ? (
          <Loader2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground" />
        ) : hasBalanceDue ? (
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
        ) : (
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        )}
        <div className="space-y-1">
          <p
            className={cn(
              'font-medium',
              isLoading
                ? 'text-foreground'
                : hasBalanceDue
                  ? 'text-amber-900'
                  : 'text-emerald-900',
            )}
          >
            {isLoading
              ? t('common.loading')
              : hasBalanceDue
                ? t('quoteUi.payDialog.noAvailableMethodsTitle')
                : t('quoteUi.payDialog.noBalanceTitle')}
          </p>
          <p
            className={cn(
              'text-xs',
              isLoading
                ? 'text-muted-foreground'
                : hasBalanceDue
                  ? 'text-amber-800/90'
                  : 'text-emerald-800/90',
            )}
          >
            {isLoading
              ? t('quoteUi.payDialog.loadingOptionsDesc')
              : hasBalanceDue
                ? t('quoteUi.payDialog.noAvailableMethodsDesc')
                : t('quoteUi.payDialog.noBalanceDesc')}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Label / value row of the pay dialog's summary: the label on the left,
 * the value on the right, no icon.
 */
function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-foreground">{value}</dd>
    </div>
  );
}

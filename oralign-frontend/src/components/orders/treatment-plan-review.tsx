'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { format } from 'date-fns';
import {
  Check,
  ClipboardPaste,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Maximize2,
  Send,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
// Full-view image modals go through the shared <ImageLightbox> below, while
// the compact reject-reason form uses the standard shadcn dialog.
import { ImageLightbox } from '@/components/ui/image-lightbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/lang-context';
import { authedFetch } from '@/lib/api/authed-fetch';
import { inertBlob } from '@/lib/api/blob-download';
import { extractApiError, extractApiErrorMessage } from '@/lib/api/error';
import { ordersService } from '@/lib/api/orders.service';
import { treatmentPlansService } from '@/lib/api/treatment-plans.service';
import {
  PLAN_TOTALS_REQUIRED,
  useApproveTreatmentPlan,
  useDeleteDentalTreatmentTableImage,
  useDeleteMovementTableImage,
  useMarkTreatmentPlanReady,
  useRejectTreatmentPlan,
  useReplaceTreatmentPlanIprContact,
  useTreatmentPlanReview,
  useUpdateResultViewUrl,
  useUpdateTreatmentPlanTotals,
  useUploadDentalTreatmentTableImage,
  useUploadMovementTableImage,
} from '@/lib/hooks/use-treatment-plans';
import { isPlanRequestClosed } from '@/lib/hooks/plan-approval-refusal';
import { planStatusLabelKey } from '@/lib/orders/plan-status';
import {
  formatIprMm,
  groupIprByContact,
  iprArchTotals,
  iprContactPlace,
  iprStepLimit,
  type IprContactPlace,
  type IprEntryInput,
} from '@/lib/orders/ipr-steps';
import { orderKeys, useUpdateToothInstructions } from '@/lib/hooks/use-orders';
import { useAuth } from '@/lib/providers/auth-provider';
import { dateLocaleOf, PatientLinkPanel } from './treatment-plan-patient-link';
import { TreatmentConversation } from './treatment-conversation';
import { TreatmentPlanDocumentsSection } from './treatment-plan-documents';
import { IprStepsEditor } from './ipr-steps-editor';
import { IprStepsSummary } from './ipr-steps-summary';
import type { OdontogramIprStage } from './odontogram-selector';
import {
  ArchTreatment,
  OrderFile,
  OrderFileCategory,
  ToothInstruction,
  ToothInstructionType,
  TreatmentPlanStatus,
  UserRole,
  type DentalOrder,
  type TreatmentPlan,
} from '@/lib/types';

// Defer the odontogram (its sprite payload is heavy) — same pattern as the
// order-detail page, so React only loads the SVG sprite once per session.
// The loading fallback is its own client component so the placeholder text
// can flip with the language toggle (can't call a hook at module scope).
function OdontogramLoading() {
  const { t } = useT();
  return (
    <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
      {t('orderDetail.loadingOdontogram')}
    </div>
  );
}

const OdontogramSelector = dynamic(
  () =>
    import('@/components/orders/odontogram-selector').then((m) => ({
      default: m.OdontogramSelector,
    })),
  {
    ssr: false,
    loading: () => <OdontogramLoading />,
  },
);

// ─── Viewer mode helpers (Internal vs External smart-shell) ─────────────────
// All the actual logic lives in `@/lib/viewer/smart-shell` — shared with
// the public patient page (`/created_for_you/[token]`) and the /test QA
// page so the branding behaviour is identical everywhere.
//
// Mode is encoded in the resultViewUrl as a `#external` / `#internal`
// hash so we don't need a Prisma migration. No hash defaults to
// external (branded). Internal must be an explicit opt-out.

import {
  type ViewerMode,
  parseViewerMode,
  prepareViewer,
  stripViewerHash,
  withViewerHash,
} from '@/lib/viewer/smart-shell';


interface Props {
  treatmentPlanId: string;
  /** Current user's role — used for client-side affordances only. The
   *  backend re-enforces every action. */
  role: UserRole;
  /** WebSocket-live status driven by the parent's order-scoped subscription
   *  (see TreatmentPlansSection in /dashboard/orders/[id]/page.tsx). The
   *  socket lives at the order level so plan-list and chat updates flow
   *  through a single shared connection. */
  socketConnected?: boolean;
  /** Selects the editable vNext draft created from a rejected plan. */
  onPlanCreated?: (planId: string) => void;
  /**
   * The order is a supplemental request an admin closed (canceled,
   * cancelled, rejected: lib/orders/closed-request.ts). The API refuses
   * every plan step on it, so the send / renew and approve / reject
   * actions give way to a read-only « Demande clôturée » card under the
   * plan header, and the approved banner no longer says the order is in
   * manufacturing.
   */
  requestClosed?: boolean;
}

/**
 * The doctor / admin / designer review screen for a single Treatment Plan.
 *
 * Layout (spec):
 *   1. Treatment Viewer
 *   2. Movement Table / Odontogram, Dental treatment table
 *   3. Analyses (CBCT, cephalometric PDFs)
 *   4. Conversation / Chat
 */
export function TreatmentPlanReview({
  treatmentPlanId,
  role,
  socketConnected = false,
  onPlanCreated,
  requestClosed = false,
}: Props) {
  const { t, lang } = useT();
  const reviewQuery = useTreatmentPlanReview(treatmentPlanId);
  const review = reviewQuery.data;
  const { user } = useAuth();

  if (reviewQuery.isLoading || !review) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        {reviewQuery.error
          ? t('treatmentReview.loadFailed')
          : t('treatmentReview.loading')}
      </div>
    );
  }

  const isPlanner =
    role === UserRole.ADMIN ||
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.DESIGNER;
  const isDoctor = role === UserRole.DENTIST;
  const isApproved = review.status === TreatmentPlanStatus.APPROVED;
  // Approve / Reject is a DOCTOR-only action. It becomes actionable only
  // while the plan is READY; final states render a read-only decision card
  // so doctors do not see dead approval buttons after a decision. On a
  // closed request every plan step is refused: the closed card replaces it.
  const showApproval = isDoctor && !requestClosed;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PlanHeader review={review} role={role} isDoctor={isDoctor} />

      {/* A closed request is read first, right under the plan header: it
          explains why no action follows, and it stays clear of the
          doctor's support bubble at the bottom of a phone screen. */}
      {requestClosed && <ClosedRequestCard />}

      {/* Persistent celebration banner once the plan is approved — gives
          everyone a clear "this is locked in" signal at the top. A closed
          request never goes to manufacturing: the banner keeps the
          approval and its date only. */}
      {isApproved && (
        <Card className="border-2 border-emerald-300 bg-emerald-50 shadow-sm">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-emerald-900">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-4 w-4" />
            </span>
            <div>
              <p className="font-semibold">
                {t('treatmentReview.approvedBanner.title')}
              </p>
              <p className="text-xs text-emerald-900/80">
                {t('treatmentReview.approvedBanner.approvedPrefix')}
                {review.approvedAt
                  ? ` ${t('treatmentReview.approvedBanner.approvedOn', {
                      date: format(new Date(review.approvedAt), 'PP', {
                        locale: dateLocaleOf(lang),
                      }),
                    })}`
                  : ''}
                .
                {!requestClosed &&
                  ` ${t('treatmentReview.approvedBanner.inManufacturing')}`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <TreatmentViewerCard review={review} canEdit={isPlanner} isDoctor={isDoctor} />

      <MovementTableSection
        review={review}
        canEdit={isPlanner}
        treatmentPlanId={treatmentPlanId}
      />

      {/* New clinical artefact, placed AFTER the Treatment odontogram
          (which lives inside MovementTableSection) and BEFORE the
          clinical image gallery — per the clinical team's layout
          request. */}
      <DentalTreatmentTableSection
        review={review}
        canEdit={isPlanner}
        treatmentPlanId={treatmentPlanId}
      />

      {/* The analyses (CBCT, cephalometric) as PDFs, after the two tables
          and before the clinical photos. */}
      <TreatmentPlanDocumentsSection
        review={review}
        canEdit={isPlanner}
        treatmentPlanId={treatmentPlanId}
      />

      {/* Clinical image gallery — extracted from MovementTableSection
          so it can sit after the Dental treatment table. The order
          now reads: odontogram (inside MovementTable) → Dental
          treatment table → Clinical photos → Chat. */}
      <ClinicalImagesSection review={review} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-4 w-4 text-primary" />
            {t('treatmentReview.conversationCardTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TreatmentConversation
            orderId={review.orderId}
            activePlanId={treatmentPlanId}
            messages={review.messages}
            role={role}
            currentUserId={user?.id ?? ''}
            connected={socketConnected}
          />
        </CardContent>
      </Card>

      {isPlanner &&
        !requestClosed &&
        (review.status === TreatmentPlanStatus.PENDING ||
          review.status === TreatmentPlanStatus.REJECTED) && (
          <ReadyAction review={review} onPlanCreated={onPlanCreated} />
        )}

      {/* ─── Decision area sits at the BOTTOM of the page so the doctor
            scrolls through the plan + chat first, then commits. Once the
            plan is approved/rejected, this becomes a status card instead
            of disabled buttons. */}
      {showApproval && <ApprovalActions review={review} />}
    </div>
  );
}

/**
 * A supplemental request an admin closed: no plan step can move it any
 * more (the API answers 409), so every role reads this instead of the
 * send / renew or approve / reject actions.
 */
function ClosedRequestCard() {
  const { t } = useT();
  return (
    <Card className="border-muted bg-muted/30 shadow-sm">
      <CardContent className="flex items-start gap-3 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-background text-muted-foreground">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t('treatmentReview.closedRequest.title')}</p>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {t('treatmentReview.closedRequest.body')}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Aligner totals (D4): required per treated arch before the send ─────────

type PlanArch = 'upper' | 'lower';
const PLAN_ARCHES: readonly PlanArch[] = ['upper', 'lower'];
const TOTAL_KEY = {
  upper: 'totalUpperAligners',
  lower: 'totalLowerAligners',
} as const satisfies Record<PlanArch, keyof TreatmentPlan>;
const MAX_ALIGNERS_PER_ARCH = 200;

/**
 * The arches the case treats, as the server decides it at mark-ready
 * (production kernel `treatedArches`): the order's archTreatment, else
 * both with treatBothArch, else the arches the plan already sizes, else
 * both. The server stays the judge (400 PLAN_TOTALS_REQUIRED).
 */
function treatedArchesOf(
  order: Pick<DentalOrder, 'archTreatment' | 'treatBothArch'> | undefined,
  plan: Pick<TreatmentPlan, 'totalUpperAligners' | 'totalLowerAligners'>,
): PlanArch[] {
  if (order?.archTreatment === ArchTreatment.UPPER) return ['upper'];
  if (order?.archTreatment === ArchTreatment.LOWER) return ['lower'];
  if (order?.archTreatment === ArchTreatment.BOTH || order?.treatBothArch) {
    return ['upper', 'lower'];
  }
  const sized = PLAN_ARCHES.filter((arch) => plan[TOTAL_KEY[arch]] != null);
  return sized.length > 0 ? sized : ['upper', 'lower'];
}

/** The arches a 400 PLAN_TOTALS_REQUIRED names, or null for any other error. */
function missingTotalsOf(error: unknown): PlanArch[] | null {
  if (!isAxiosError(error)) return null;
  const body = error.response?.data as { errorCode?: string; missing?: unknown } | undefined;
  if (body?.errorCode !== PLAN_TOTALS_REQUIRED) return null;
  const missing = Array.isArray(body.missing)
    ? PLAN_ARCHES.filter((arch) => (body.missing as unknown[]).includes(arch))
    : [];
  return missing.length > 0 ? missing : [...PLAN_ARCHES];
}

/**
 * A 400 IPR_STEPS_ABOVE_TOTAL: the arch whose new total is below its
 * highest IPR step, and that step. Null for any other error.
 */
function iprStepAboveTotalOf(error: unknown): { arch: PlanArch; step: number } | null {
  if (!isAxiosError(error)) return null;
  const body = error.response?.data as
    | { errorCode?: string; arch?: unknown; step?: unknown }
    | undefined;
  if (body?.errorCode !== 'IPR_STEPS_ABOVE_TOTAL') return null;
  const arch = PLAN_ARCHES.find((a) => a === body.arch);
  return arch && typeof body.step === 'number' ? { arch, step: body.step } : null;
}

/** '' = not filled; NaN = not a whole number. */
function parseTotal(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  return /^\d{1,3}$/.test(value) ? Number(value) : Number.NaN;
}

type TotalsDraft = Record<PlanArch, string>;

const draftOf = (
  plan: Pick<TreatmentPlan, 'totalUpperAligners' | 'totalLowerAligners'>,
): TotalsDraft => ({
  upper: plan.totalUpperAligners?.toString() ?? '',
  lower: plan.totalLowerAligners?.toString() ?? '',
});

function ReadyAction({
  review,
  onPlanCreated,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
  onPlanCreated?: (planId: string) => void;
}) {
  const { t } = useT();
  const ids = useId();
  const markReady = useMarkTreatmentPlanReady();
  const saveTotals = useUpdateTreatmentPlanTotals();
  const isResend = review.status === TreatmentPlanStatus.REJECTED;

  // The order page has this order in the cache already: read it, never
  // fetch it again from here (enabled: false).
  const { data: order } = useQuery({
    queryKey: orderKeys.detail(review.orderId),
    queryFn: () => ordersService.getOrderById(review.orderId),
    enabled: false,
  });

  // Arches the server named as missing stay on screen even if the local
  // rule disagrees (it is only a mirror of the server's).
  const [serverMissing, setServerMissing] = useState<PlanArch[]>([]);
  const treated = treatedArchesOf(order, review);
  const arches = PLAN_ARCHES.filter(
    (arch) => treated.includes(arch) || serverMissing.includes(arch),
  );

  const [draft, setDraft] = useState<TotalsDraft>(() => draftOf(review));
  const [errors, setErrors] = useState<Partial<Record<PlanArch, string>>>({});
  const [summary, setSummary] = useState<string | null>(null);
  const inputRefs = useRef<Partial<Record<PlanArch, HTMLInputElement | null>>>({});

  // Follow the server copy when it changes (a save, another tab).
  const savedKey = `${review.totalUpperAligners ?? ''}|${review.totalLowerAligners ?? ''}`;
  const [seenKey, setSeenKey] = useState(savedKey);
  if (seenKey !== savedKey) {
    setSeenKey(savedKey);
    setDraft(draftOf(review));
  }

  const changed = arches.filter(
    (arch) => parseTotal(draft[arch]) !== (review[TOTAL_KEY[arch]] ?? null),
  );
  const busy = markReady.isPending || saveTotals.isPending;

  /** Field errors; `required` on the send of a pending plan. */
  const check = (required: boolean) => {
    const next: Partial<Record<PlanArch, string>> = {};
    for (const arch of arches) {
      const value = parseTotal(draft[arch]);
      if (value === null) {
        // A saved total cannot be emptied again, only corrected.
        if (required || review[TOTAL_KEY[arch]] != null) {
          next[arch] = t('treatmentReview.ready.totals.required');
        }
      } else if (!Number.isInteger(value) || value < 1 || value > MAX_ALIGNERS_PER_ARCH) {
        next[arch] = t('treatmentReview.ready.totals.invalid');
      }
    }
    return next;
  };

  const showErrors = (next: Partial<Record<PlanArch, string>>) => {
    setErrors(next);
    // PLAN_ARCHES, not `arches`: an arch the server just named may not be
    // in this render's list yet (its input mounts on the next one).
    const first = PLAN_ARCHES.find((arch) => next[arch]);
    if (first) {
      setSummary(t('treatmentReview.ready.totals.missing'));
      inputRefs.current[first]?.focus();
    }
  };

  /** Saves the edited totals; false when it failed (errors shown). */
  const persistTotals = async (): Promise<boolean> => {
    const payload: { totalUpperAligners?: number; totalLowerAligners?: number } = {};
    for (const arch of changed) {
      const value = parseTotal(draft[arch]);
      if (value !== null) payload[TOTAL_KEY[arch]] = value;
    }
    if (Object.keys(payload).length === 0) return true;
    try {
      await saveTotals.mutateAsync({ id: review.id, ...payload });
      return true;
    } catch (error) {
      const above = iprStepAboveTotalOf(error);
      if (above) {
        setErrors({
          [above.arch]: t('treatmentReview.ready.totals.belowIpr', { step: above.step }),
        });
        inputRefs.current[above.arch]?.focus();
        return false;
      }
      setSummary(extractApiErrorMessage(error));
      return false;
    }
  };

  const onSave = async () => {
    setSummary(null);
    const next = check(false);
    if (Object.keys(next).length > 0) return showErrors(next);
    setErrors({});
    if (await persistTotals()) toast.success(t('treatmentReview.ready.totals.saved'));
  };

  const onSend = async () => {
    setSummary(null);
    // The resend only opens a new draft (it inherits the totals): the
    // totals are required when that draft is sent, not now.
    const next = check(!isResend);
    if (Object.keys(next).length > 0) return showErrors(next);
    setErrors({});
    if (!(await persistTotals())) return;
    markReady.mutate(review.id, {
      onSuccess: (plan) => {
        setServerMissing([]);
        if (plan.id !== review.id) onPlanCreated?.(plan.id);
      },
      onError: (error) => {
        const missing = missingTotalsOf(error);
        if (!missing) return;
        setServerMissing(missing);
        // The inputs of a newly shown arch mount on this render: focus
        // after it.
        window.setTimeout(() =>
          showErrors(
            Object.fromEntries(
              missing.map((arch) => [arch, t('treatmentReview.ready.totals.required')]),
            ),
          ),
        );
      },
    });
  };

  return (
    <Card
      className={cn(
        isResend && 'border-2 border-orange-300 bg-orange-50/40',
      )}
    >
      <CardContent className="space-y-4 p-4">
        <div>
          <p className="text-sm font-semibold">
            {isResend
              ? t('treatmentReview.ready.resendTitle')
              : t('treatmentReview.ready.sendTitle')}
          </p>
          <p className="text-xs text-muted-foreground">
            {isResend
              ? `${t('treatmentReview.ready.resendDescBefore')} (v${
                  review.version + 1
                }) ${t('treatmentReview.ready.resendDescAfter')}`
              : t('treatmentReview.ready.sendDesc')}
          </p>
        </div>

        <fieldset className="space-y-3 rounded-lg border bg-background/60 p-3">
          <legend className="px-1 text-sm font-medium">
            {t('treatmentReview.ready.totals.title')}
          </legend>
          <p id={`${ids}-hint`} className="text-xs text-muted-foreground">
            {t('treatmentReview.ready.totals.hint')}
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {arches.map((arch) => {
              const id = `${ids}-${arch}`;
              const error = errors[arch];
              return (
                <div key={arch} className="space-y-1.5">
                  <Label htmlFor={id}>{t(`treatmentReview.ready.totals.${arch}`)}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id={id}
                      ref={(node) => {
                        inputRefs.current[arch] = node;
                      }}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={3}
                      autoComplete="off"
                      value={draft[arch]}
                      onChange={(event) => {
                        const value = event.target.value;
                        setDraft((prev) => ({ ...prev, [arch]: value }));
                        setErrors((prev) => ({ ...prev, [arch]: undefined }));
                        setSummary(null);
                      }}
                      aria-invalid={!!error}
                      aria-describedby={error ? `${id}-error` : `${ids}-hint`}
                      disabled={busy}
                      className="h-9 w-20 tabular-nums"
                    />
                    <span className="text-sm text-muted-foreground">
                      {t('treatmentReview.ready.totals.unit')}
                    </span>
                  </div>
                  {error && (
                    <p id={`${id}-error`} className="text-xs text-destructive">
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          {PLAN_ARCHES.filter((arch) => !arches.includes(arch)).map((arch) => (
            <p key={arch} className="text-xs text-muted-foreground">
              {t('treatmentReview.ready.totals.notTreated', {
                arch: t(`treatmentReview.ready.totals.${arch}`),
              })}{' '}
              <span aria-hidden="true">—</span>
            </p>
          ))}
        </fieldset>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          {changed.length > 0 && (
            <Button type="button" variant="outline" onClick={() => void onSave()} disabled={busy}>
              {saveTotals.isPending && !markReady.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {saveTotals.isPending
                ? t('treatmentReview.ready.totals.saving')
                : t('treatmentReview.ready.totals.save')}
            </Button>
          )}
          <Button
            type="button"
            onClick={() => void onSend()}
            disabled={busy}
            className={cn('gap-2', isResend && 'bg-orange-600 hover:bg-orange-700')}
          >
            {markReady.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {isResend
              ? t('treatmentReview.ready.createNewVersion')
              : t('treatmentReview.ready.markReady')}
          </Button>
          {/* Always mounted (a live region must exist before it speaks);
              empty, it takes no room in the row. Last child: on top of the
              buttons on a phone, at their left from sm. */}
          <p
            role="status"
            aria-live="polite"
            className="text-sm text-destructive sm:order-first sm:mr-auto"
          >
            {summary}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Header (title + status + public-link generator) ────────────────────────

function PlanHeader({
  review,
  role,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
  role: UserRole;
  /** Reserved for future per-role customisations of the header — kept on
   *  the prop signature so callers don't need to know which child reads
   *  it. Currently unused. */
  isDoctor: boolean;
}) {
  const { t, lang } = useT();
  const dateLocale = dateLocaleOf(lang);
  // Public-link generation is now also available to doctors (the order
  // owner) so they can hand the link directly to their patient without
  // routing through an admin.
  const canSharePublicly =
    role === UserRole.ADMIN ||
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.DESIGNER ||
    role === UserRole.DENTIST;

  return (
    <Card>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
            {review.name}
            <Badge variant="outline" className="text-xs">
              v{review.version}
            </Badge>
            <StatusBadge status={review.status} />
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {t('treatmentReview.header.createdLabel')}{' '}
            {format(new Date(review.createdAt), 'PP HH:mm', { locale: dateLocale })}
            {review.approvedAt &&
              ` · ${t('treatmentReview.header.approvedLabel')} ${format(new Date(review.approvedAt), 'PP', { locale: dateLocale })}`}
            {review.rejectedAt &&
              ` · ${t('treatmentReview.header.rejectedLabel')} ${format(new Date(review.rejectedAt), 'PP', { locale: dateLocale })}`}
          </p>
        </div>
      </CardHeader>
      {canSharePublicly && (
        <PatientLinkPanel
          planId={review.id}
          token={review.publicToken}
          expiresAt={review.publicExpiresAt}
        />
      )}
    </Card>
  );
}

const STATUS_BADGE_CLASS: Record<TreatmentPlanStatus, string> = {
  [TreatmentPlanStatus.PENDING]: 'bg-amber-100 text-amber-800 border-amber-200',
  [TreatmentPlanStatus.READY]: 'bg-blue-100 text-blue-800 border-blue-200',
  [TreatmentPlanStatus.APPROVED]: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  [TreatmentPlanStatus.REJECTED]: 'bg-red-100 text-red-800 border-red-200',
};

// The words come from planStatusLabelKey, shared with the plan tabs of
// the order page, so both places read the same status.
function StatusBadge({ status }: { status: TreatmentPlanStatus }) {
  const { t } = useT();
  return (
    <Badge variant="outline" className={cn('border', STATUS_BADGE_CLASS[status])}>
      {t(planStatusLabelKey(status))}
    </Badge>
  );
}

// ─── 1 · Treatment Viewer ───────────────────────────────────────────────────

function TreatmentViewerCard({
  review,
  canEdit,
  isDoctor,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
  canEdit: boolean;
  /** Doctors don't need to know whether the viewer is internal or
   *  external — the smart-shell branding makes it look the same. We
   *  hide the badge + mode toggle for them. */
  isDoctor: boolean;
}) {
  const { t } = useT();
  // Saved URL → derive both the displayable URL (hash stripped) and the
  // viewer mode (internal vs external smart-shell) from the hash.
  const savedMode = parseViewerMode(review.resultViewUrl);
  const savedCleanUrl = review.resultViewUrl
    ? stripViewerHash(review.resultViewUrl)
    : '';

  const [urlDraft, setUrlDraft] = useState(savedCleanUrl);
  const [modeDraft, setModeDraft] = useState<ViewerMode>(savedMode);
  const [iframeBlocked, setIframeBlocked] = useState(false);
  const updateUrl = useUpdateResultViewUrl();

  // Resync drafts when the upstream plan changes (e.g. someone else saved
  // a URL via WebSocket invalidation).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrlDraft(savedCleanUrl);
    setModeDraft(savedMode);
  }, [savedCleanUrl, savedMode]);

  // prepareViewer does the right thing for every URL:
  //   • Hirsch.html → rewrite to Viewer/main.html (logo gone at the
  //     source — no CSS occlusion needed) and wrap in branded shell.
  //   • Other URLs + external mode → wrap in branded srcDoc shell.
  //   • Other URLs + internal mode → plain iframe `src`, no shell.
  const viewerSlot = useMemo(() => {
    if (!savedCleanUrl) return { src: undefined, srcDoc: undefined };
    return prepareViewer(savedCleanUrl, savedMode);
  }, [savedMode, savedCleanUrl]);
  const srcDoc = viewerSlot.srcDoc ?? '';
  const directSrc = viewerSlot.src ?? '';

  const handleSave = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    updateUrl.mutate({
      id: review.id,
      resultViewUrl: withViewerHash(trimmed, modeDraft),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {t('treatmentReview.viewer.title')}
          {/* Internal/External is a planner concept — never shown to
              doctors. They see the branded viewer regardless of mode. */}
          {review.resultViewUrl && !isDoctor && (
            <Badge
              variant="outline"
              className={cn(
                'text-xs',
                savedMode === 'external'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900',
              )}
            >
              {savedMode === 'external' ? (
                <Globe className="mr-1 h-3 w-3" />
              ) : (
                <Lock className="mr-1 h-3 w-3" />
              )}
              {savedMode === 'external'
                ? t('treatmentReview.viewer.externalBadge')
                : t('treatmentReview.viewer.internalBadge')}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {review.resultViewUrl ? (
          <>
            {/* Generous viewer box — patients and doctors rotate the 3D
                model here, so it deserves real screen real-estate.
                Phones: 3:4 portrait. Tablets+: 4:3. Desktop capped at
                75vh so the page chrome still fits on tall monitors. */}
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border bg-muted sm:aspect-[4/3] lg:max-h-[75vh]">
              {!iframeBlocked ? (
                <iframe
                  // Re-key on URL+mode so toggling actually swaps the iframe.
                  key={`${savedCleanUrl}::${savedMode}`}
                  src={srcDoc ? undefined : directSrc || undefined}
                  srcDoc={srcDoc || undefined}
                  title={t('treatmentReview.viewer.iframeTitle')}
                  className="absolute inset-0 h-full w-full"
                  // Internal trusted viewers can keep allow-same-origin (they
                  // run on our infrastructure). External smart-shells live
                  // in srcDoc — same-origin is fine there too because the
                  // outer shell is same-origin; only the inner iframe is
                  // cross-origin and gets its own sandbox.
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation"
                  allow="fullscreen; xr-spatial-tracking; gyroscope; accelerometer; autoplay"
                  onError={() => setIframeBlocked(true)}
                />
              ) : (
                <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
                  {t('treatmentReview.viewer.cannotEmbed')}
                </div>
              )}
            </div>
            {/* "Open in full view" link removed — the embedded viewer is
                already big enough and the extra button just made the
                card noisy. */}
          </>
        ) : isDoctor ? (
          <NotAddedYet />
        ) : (
          <div className="rounded-md border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            {t('treatmentReview.viewer.notAvailable')}
          </div>
        )}

        {canEdit && (
          <div className="space-y-3 rounded-md border bg-muted/20 p-3">
            <div className="space-y-2">
              <label
                htmlFor={`viewer-url-${review.id}`}
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {t('treatmentReview.viewer.urlLabel')}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id={`viewer-url-${review.id}`}
                  type="url"
                  placeholder="https://viewer.example.com/cases/abc"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  className="flex-1"
                />
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('treatmentReview.viewer.typeLabel')}
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <ViewerModeOption
                  selected={modeDraft === 'internal'}
                  icon={<Lock className="h-4 w-4 text-emerald-600" />}
                  title={t('treatmentReview.viewer.internalTitle')}
                  description={t('treatmentReview.viewer.internalDesc')}
                  onSelect={() => setModeDraft('internal')}
                />
                <ViewerModeOption
                  selected={modeDraft === 'external'}
                  icon={<Globe className="h-4 w-4 text-amber-600" />}
                  title={t('treatmentReview.viewer.externalTitle')}
                  description={t('treatmentReview.viewer.externalDesc')}
                  onSelect={() => setModeDraft('external')}
                />
              </div>
            </fieldset>

            <div className="flex justify-end">
              <Button
                type="button"
                onClick={handleSave}
                disabled={!urlDraft.trim() || updateUrl.isPending}
                className="gap-2"
              >
                {updateUrl.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                {t('treatmentReview.viewer.saveViewer')}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * A part of the plan the lab has not added: one line for the doctor. The
 * empty frames of the planner's page pushed the plan itself off a phone.
 */
function NotAddedYet() {
  const { t } = useT();
  return (
    <p className="text-sm text-muted-foreground">
      {t('treatmentReview.reader.notAddedYet')}
    </p>
  );
}

function ViewerModeOption({
  selected,
  icon,
  title,
  description,
  onSelect,
}: {
  selected: boolean;
  icon: React.ReactNode;
  title: string;
  description: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex items-start gap-3 rounded-lg border p-3 text-left transition',
        'hover:border-primary/60 hover:bg-background',
        selected
          ? 'border-primary bg-background shadow-sm ring-1 ring-primary/30'
          : 'border-muted bg-muted/30',
      )}
    >
      <span
        className={cn(
          'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border',
          selected
            ? 'border-primary/50 bg-primary/10 text-primary'
            : 'border-muted-foreground/20 bg-background text-muted-foreground',
        )}
        aria-hidden
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
    </button>
  );
}

// ─── 2 · Movement Table / Odontogram ────────────────────────────────────────
// The OdontogramSelector handles color-coded per-tooth instructions
// (NO_ATTACHMENTS, DO_NOT_MOVE, NO_IPR, EXTRACT). On top of that the
// planner picks ONE of two ways to record interproximal reduction (IPR):
//   • "Per-tooth" — black bars rendered BETWEEN adjacent teeth in the
//     odontogram, with mm values inline. Click a slot to set/edit.
//   • "Reference image" — upload an annotated CAD-software export.
// Both are persisted: the toggle is purely a UI choice that selects which
// editor to show. The doctor and public viewer see whichever is populated.

type IprMode = 'per-tooth' | 'image';

// ── Two strictly-disjoint type sets ───────────────────────────────
// The treatment odontogram now renders TWO layers:
//
//   1. DOCTOR_ORDER_COLOR_TYPES — set by the prescribing doctor on
//      the order itself (No Attachments / Do Not Move / No IPR /
//      Extract). On this surface they are READ-ONLY: shown as a
//      coloured background so the planner can see clinical context
//      while placing attachments, but not clickable.
//
//   2. PLANNER_TREATMENT_COLOR_TYPES — set by the planner on this
//      editor (Attachment only, in pink). This is what the picker
//      shows in `mode="attachments"`.
//
// Keep these disjoint — a tooth that has BOTH a doctor flag AND a
// planner attachment is rendered pink on this treatment surface, with
// the doctor colour retained as a small reference marker.
const DOCTOR_ORDER_COLOR_TYPES = new Set<string>([
  ToothInstructionType.NO_ATTACHMENTS,
  ToothInstructionType.DO_NOT_MOVE,
  ToothInstructionType.NO_IPR,
  ToothInstructionType.EXTRACT,
]);

const PLANNER_TREATMENT_COLOR_TYPES = new Set<string>([
  ToothInstructionType.ATTACHMENT,
]);

// Each slot carries an i18n LABEL KEY (not a raw title string) so the
// label flips with the language toggle — resolved with t() inside the
// component (see ClinicalImagesSection's useMemo). Mirrors the
// `titleKey` pattern in order-file-upload.tsx; no t() at module scope.
const TREATMENT_CLINICAL_IMAGE_SLOTS = [
  {
    category: OrderFileCategory.LEFT_PHOTO,
    labelKey: 'treatmentReview.clinical.slots.leftLateral',
  },
  {
    category: OrderFileCategory.FRONT_PHOTO,
    labelKey: 'treatmentReview.clinical.slots.frontalOcclusion',
  },
  {
    category: OrderFileCategory.RIGHT_PHOTO,
    labelKey: 'treatmentReview.clinical.slots.rightLateral',
  },
  {
    category: OrderFileCategory.UPPER_PHOTO,
    labelKey: 'treatmentReview.clinical.slots.upperOcclusal',
  },
  {
    category: OrderFileCategory.LOWER_PHOTO,
    labelKey: 'treatmentReview.clinical.slots.lowerOcclusal',
  },
] as const;

function isDoctorOrderColorType(type: string): type is ToothInstructionType {
  return DOCTOR_ORDER_COLOR_TYPES.has(type);
}

function isPlannerTreatmentColorType(
  type: string,
): type is ToothInstructionType {
  return PLANNER_TREATMENT_COLOR_TYPES.has(type);
}

function useAuthenticatedObjectUrl(url?: string | null) {
  const [state, setState] = useState<{
    objectUrl: string | null;
    loading: boolean;
    error: string | null;
  }>({ objectUrl: null, loading: !!url, error: null });
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!url) {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ objectUrl: null, loading: false, error: null });
      return undefined;
    }

    let active = true;
    setState({ objectUrl: null, loading: true, error: null });

    authedFetch(url)
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load image preview');
        return response.blob();
      })
      .then((blob) => {
        if (!active) return;
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        // Pictures only keep their type: "Open image in new tab" on an SVG
        // or HTML blob would run its script on the app's origin.
        const objectUrl = URL.createObjectURL(inertBlob(blob));
        objectUrlRef.current = objectUrl;
        setState({ objectUrl, loading: false, error: null });
      })
      .catch((error: Error) => {
        if (!active) return;
        setState({ objectUrl: null, loading: false, error: error.message });
      });

    return () => {
      active = false;
    };
  }, [url]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  return state;
}

function MovementTableSection({
  review,
  canEdit,
  treatmentPlanId,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
  canEdit: boolean;
  treatmentPlanId: string;
}) {
  const { t, lang } = useT();
  const upload = useUploadMovementTableImage();
  const remove = useDeleteMovementTableImage();
  const updateInstructions = useUpdateToothInstructions();
  // IPR by aligner step lives in its own table: a contact's entries are
  // replaced in one request — no race with the tooth-instructions endpoint.
  const replaceIprContact = useReplaceTreatmentPlanIprContact(treatmentPlanId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fullView, setFullView] = useState(false);

  const imageUrl = useMemo(
    () =>
      review.movementTableImagePath
        ? `${treatmentPlansService.movementTableImageUrl(treatmentPlanId)}?t=${review.updatedAt}`
        : null,
    [review.movementTableImagePath, review.updatedAt, treatmentPlanId],
  );
  const iprImage = useAuthenticatedObjectUrl(imageUrl);

  // Clinical-image-gallery state was hoisted to a sibling section
  // (`ClinicalImagesSection`) so it can be reordered independently of
  // the odontogram/IPR block above. See the parent render in
  // `TreatmentPlanReview` for the new section order:
  //   MovementTable → DentalTreatmentTable → ClinicalImages → Chat.

  // ── Decompose the review payload into THREE cleanly-separated layers:
  //
  //     • orderColors — doctor's prescription flags (No Attachments /
  //       Do Not Move / No IPR / Extract). Rendered as a READ-ONLY
  //       background so the planner sees clinical context while
  //       placing attachments. The planner CANNOT change these on
  //       this surface — they live on the order and are edited on
  //       the order detail page only.
  //
  //     • colorInstructions — planner-set ATTACHMENT marks (pink).
  //       Stored in OrderToothInstruction, written via
  //       `updateToothInstructions`. The picker in `mode="attachments"`
  //       only shows the pink swatch, so the planner can't write any
  //       other type from here.
  //
  //     • IPR by step — per-CONTACT entries (one amount per aligner
  //       step), keyed by the right-anchor tooth number to match the
  //       OdontogramSelector's render contract. Sourced from the
  //       dedicated TreatmentPlanIpr table (`review.iprEntries`),
  //       written a contact at a time via replaceIprContact (below).
  const { orderColors, colorInstructions } = useMemo(() => {
    const doctorColors: ToothInstruction[] = [];
    const plannerColors: ToothInstruction[] = [];
    for (const { toothNumber, entries } of review.odontogram ?? []) {
      for (const e of entries) {
        if (isDoctorOrderColorType(e.type)) {
          doctorColors.push({ toothNumber, type: e.type });
        } else if (isPlannerTreatmentColorType(e.type)) {
          plannerColors.push({ toothNumber, type: e.type });
        }
        // Ignore any stray `ipr_value` rows — they're legacy data
        // from before the migration. The backend will eventually
        // catch up on the migration's DELETE if any slipped through.
      }
    }
    return {
      orderColors: doctorColors,
      colorInstructions: plannerColors,
    };
  }, [review.odontogram]);

  // ── IPR by aligner step ─────────────────────────────────────────────
  // Contacts with their entries (steps ascending) and totals, the chart's
  // stacks built from them, and the arch totals of the chart's footer.
  const iprLang = lang === 'fr' ? 'fr' : 'en';
  const iprRows = review.iprEntries;
  const iprGroups = useMemo(() => groupIprByContact(iprRows ?? []), [iprRows]);
  const iprStages = useMemo(() => {
    const stages = new Map<number, OdontogramIprStage>();
    for (const group of iprGroups.values()) {
      const total = formatIprMm(group.totalHundredths, iprLang);
      const entries = group.entries.map((entry) => ({
        key: entry.row.id,
        step: entry.step,
        mm:
          entry.hundredths !== null
            ? formatIprMm(entry.hundredths, iprLang)
            : entry.mm,
        note: entry.note,
      }));
      stages.set(group.anchor, {
        entries,
        total,
        description: [
          ...entries.map((entry) =>
            entry.step !== null
              ? t('treatmentReview.iprSteps.a11yEntry', {
                  step: entry.step,
                  mm: entry.mm,
                })
              : t('treatmentReview.iprSteps.a11yLegacy', { mm: entry.mm }),
          ),
          t('treatmentReview.iprSteps.a11yTotal', { mm: total }),
        ].join(', '),
      });
    }
    return stages;
  }, [iprGroups, iprLang, t]);
  const iprTotals = useMemo(() => iprArchTotals(iprRows ?? []), [iprRows]);

  // The contact editor: which contact, and the slot it opened from.
  const [iprEditor, setIprEditor] = useState<{
    place: IprContactPlace;
    anchorEl: HTMLElement | null;
  } | null>(null);
  // Last step saved: offered first on the next contact (a step's IPR
  // usually spans several contacts).
  const [lastIprStep, setLastIprStep] = useState<number | null>(null);
  const openIprFromChart = useCallback(
    (
      contact: { fromTooth: number; toTooth: number },
      slot: HTMLButtonElement,
    ) => {
      const place = iprContactPlace(contact.fromTooth, contact.toTooth);
      if (place) setIprEditor({ place, anchorEl: slot });
    },
    [],
  );
  // From the « IPR by step » list: anchor on the contact's slot when the
  // chart draws one (the popover of wide screens), scrolled into view.
  const openIprFromList = useCallback((place: IprContactPlace) => {
    const slot = document.querySelector<HTMLElement>(
      `button[data-ipr-anchor="${place.anchor}"]`,
    );
    slot?.scrollIntoView({ block: 'center', inline: 'center' });
    setIprEditor({ place, anchorEl: slot });
  }, []);
  const closeIprEditor = useCallback(() => setIprEditor(null), []);
  const { mutateAsync: replaceIprContactAsync } = replaceIprContact;
  const commitIprContact = useCallback(
    (entries: IprEntryInput[]) => {
      if (!iprEditor) return Promise.resolve();
      return replaceIprContactAsync({
        fromTooth: iprEditor.place.left,
        toTooth: iprEditor.place.right,
        entries,
      });
    },
    [iprEditor, replaceIprContactAsync],
  );

  // Default the toggle based on what data the plan already has — if an image
  // was uploaded, show the image tab; otherwise show per-tooth.
  const [iprMode, setIprMode] = useState<IprMode>(() =>
    review.movementTableImagePath ? 'image' : 'per-tooth',
  );
  const iprEditable = iprMode === 'per-tooth' && canEdit;

  /**
   * Persist the colour layer of the treatment odontogram (No Attachments
   * / Do Not Move / No IPR / Extract / Attachment). This endpoint is
   * REPLACE-ALL on the order's tooth instructions — sending an array
   * with `colors` wipes everything else of those types and rewrites.
   *
   * Defence-in-depth dedupe by (toothNumber, type) so any stale state
   * never ships a duplicate row that would trip the unique constraint.
   * IPR no longer flows through this endpoint at all — it lives in
   * TreatmentPlanIpr with its own dedicated mutations below.
   */
  // Depend on the STABLE `.mutate` references (react-query keeps their
  // identity across renders) rather than the mutation result objects,
  // which are recreated on every pending/success flip — otherwise these
  // callbacks (and the memoized odontogram they feed) would churn on
  // each render.
  const { mutate: mutateInstructions } = updateInstructions;

  const persistInstructions = useCallback(
    (colors: ToothInstruction[]) => {
      const deduped = new Map<string, ToothInstruction>();
      for (const row of colors) {
        deduped.set(`${row.toothNumber}:${row.type}`, row);
      }
      // Scope this save to ATTACHMENT only — the treatment-plan editor
      // owns just that one type. The backend will wipe + recreate ONLY
      // ATTACHMENT rows for this order, preserving the doctor's
      // No Attachments / Do Not Move / No IPR / Extract prescriptions
      // that show as the read-only background layer.
      //
      // Bug this fixes: without the scope, the very first save from
      // this surface deleted every OrderToothInstruction row including
      // the doctor's, so the order odontogram appeared to "lose" all
      // four flags as soon as the planner placed any attachment.
      mutateInstructions({
        id: review.orderId,
        instructions: Array.from(deduped.values()),
        replaceTypes: [ToothInstructionType.ATTACHMENT],
      });
    },
    [review.orderId, mutateInstructions],
  );


  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2">
          <Stethoscope className="h-4 w-4 text-primary" />
          {canEdit
            ? t('treatmentReview.odontogram.cardTitle')
            : t('treatmentReview.reader.chartTitle')}
        </CardTitle>
        {canEdit && (
          <IprModeToggle value={iprMode} onChange={setIprMode} />
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        <OdontogramSelector
          // The doctor reads the plan: a short key instead of the planner's
          // instructions and colour guide.
          reader={!canEdit}
          // mode="attachments" → the picker shows ONLY the pink
          // ATTACHMENT swatch. The planner can click teeth to add /
          // remove attachments and can click between-tooth contacts
          // for IPR + Step values. Doctor-level flags are NOT
          // editable here — they come in via `readonlyValue` below.
          mode="attachments"
          value={colorInstructions}
          onChange={persistInstructions}
          // ── Doctor's order odontogram painted as a read-only
          //    background. Lets the planner see clinical context
          //    (No Attachments / Do Not Move / No IPR / Extract)
          //    while placing attachments, without risking accidental
          //    edits. If both layers paint the same tooth, the
          //    OdontogramSelector renders the planner attachment as
          //    the pink fill and keeps the doctor colour as a small
          //    reference marker.
          readonlyValue={orderColors}
          // An IPR save does not lock the chart: its editor shows its own
          // progress and keeps the focus.
          disabled={!canEdit || updateInstructions.isPending}
          // Non-blocking "Enregistrement…" chip next to the heading while
          // a tooth/IPR persist is in flight (the disabled flip above
          // already prevents double submits — this makes it VISIBLE).
          saving={updateInstructions.isPending || replaceIprContact.isPending}
          // IPR by aligner step: a stack per contact (steps + total).
          // Planners open the contact editor from a slot.
          iprStages={iprStages}
          onIprStageOpen={iprEditable ? openIprFromChart : undefined}
          activeIprAnchor={iprEditor?.place.anchor ?? null}
          chartFooter={
            iprStages.size > 0 ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {t('treatmentReview.iprSteps.chartTotals')}
                </span>
                <span className="tabular-nums">
                  {t('treatmentReview.iprSteps.upperShort')}{' '}
                  <span className="font-semibold text-foreground">
                    {t('treatmentReview.iprSteps.mm', {
                      mm: formatIprMm(iprTotals.upper, iprLang),
                    })}
                  </span>
                </span>
                <span className="tabular-nums">
                  {t('treatmentReview.iprSteps.lowerShort')}{' '}
                  <span className="font-semibold text-foreground">
                    {t('treatmentReview.iprSteps.mm', {
                      mm: formatIprMm(iprTotals.lower, iprLang),
                    })}
                  </span>
                </span>
              </p>
            ) : undefined
          }
          title={t('treatmentReview.odontogram.selectorTitle')}
          subtitle={t('treatmentReview.odontogram.selectorSubtitle')}
        />

        {/* Editor instructions — only relevant when the planner is in
            per-tooth mode and can actually click slots. */}
        {iprEditable && (
          <div className="grid gap-3 rounded-xl border border-[#e6e0d2] bg-[#f7f5ef] p-3 text-xs text-[#141414] sm:grid-cols-[auto_1fr] dark:border-[#3b382f] dark:bg-[#26241f] dark:text-[#f3efe4]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#feca16] text-[#141414]">
              <Stethoscope className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold">
                {t('treatmentReview.odontogram.perToothTitle')}
              </p>
              <p className="text-[#6f6a5f] dark:text-[#b8b1a1]">
                {t('treatmentReview.odontogram.perToothDesc')}
              </p>
            </div>
          </div>
        )}

        {/* « IPR by step »: the plan read step by step — what the clinic
            follows at each aligner change. Every role reads it; planners
            open a contact from it (the comfortable path on a phone). */}
        {(iprEditable || iprGroups.size > 0) && (
          <IprStepsSummary
            rows={iprRows ?? []}
            onOpenContact={iprEditable ? openIprFromList : undefined}
          />
        )}

        {iprEditable && (
          <IprStepsEditor
            contact={iprEditor?.place ?? null}
            anchorEl={iprEditor?.anchorEl ?? null}
            group={
              iprEditor ? iprGroups.get(iprEditor.place.anchor) : undefined
            }
            stepLimit={iprStepLimit(review, iprEditor?.place.arch ?? 'upper')}
            suggestedStep={lastIprStep}
            onCommit={commitIprContact}
            onStepUsed={setLastIprStep}
            onClose={closeIprEditor}
          />
        )}

        {/* ── 2b · IPR reference image (planner uploads CAD export) ──
              Show the image whenever it exists — regardless of which mode
              the admin/designer has the editor on, and regardless of
              role. The image is data, not a mode-specific affordance. The
              empty "Upload an image" placeholder only renders when the
              admin is in image-edit mode. */}
        {(imageUrl || (iprMode === 'image' && canEdit)) && (
          <div className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold">
                  {t('treatmentReview.iprImage.title')}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t('treatmentReview.iprImage.desc')}
                </p>
              </div>
              {canEdit && iprMode === 'image' && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={upload.isPending}
                    className="gap-2"
                  >
                    {upload.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {imageUrl
                      ? t('treatmentReview.iprImage.replaceImage')
                      : t('treatmentReview.iprImage.uploadImage')}
                  </Button>
                  {imageUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => remove.mutate(treatmentPlanId)}
                      disabled={remove.isPending}
                      className="gap-2 text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                      {t('treatmentReview.iprImage.remove')}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {imageUrl ? (
              <>
                <div className="w-full overflow-x-auto rounded-lg border bg-white">
                  {iprImage.loading ? (
                    <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('treatmentReview.iprImage.loadingImage')}
                    </div>
                  ) : iprImage.objectUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={iprImage.objectUrl}
                        alt={t('treatmentReview.iprImage.alt')}
                        className="block max-h-[480px] w-full object-contain"
                      />
                    </>
                  ) : (
                    <div className="flex h-48 items-center justify-center text-sm text-red-600">
                      {iprImage.error ?? t('treatmentReview.iprImage.loadError')}
                    </div>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFullView(true)}
                    disabled={!iprImage.objectUrl}
                    className="gap-2"
                  >
                    <Maximize2 className="h-4 w-4" />
                    {t('treatmentReview.iprImage.viewFullSize')}
                  </Button>
                </div>
              </>
            ) : (
              <div className="rounded-md border border-dashed bg-muted/30 p-4 text-center text-sm text-muted-foreground">
                <ImageIcon className="mx-auto mb-1 h-4 w-4 opacity-50" />
                {t('treatmentReview.iprImage.noImage')}
              </div>
            )}
          </div>
        )}

        {/* ClinicalImageGallery moved to its own sibling section so
            the planner can see Dental treatment table BEFORE the
            clinical photo strip — see <ClinicalImagesSection> below
            and the parent render in <TreatmentPlanReview>. */}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.currentTarget.value = '';
            if (file) upload.mutate({ id: treatmentPlanId, file });
          }}
        />

        {/* Full-screen IPR reference image. The shared <ImageLightbox>
            avoids the default DialogContent's rounded-corners + ring +
            popover-bg artefacts that used to bleed through the dark
            backdrop and made the modal look "corrupt" at the edges. */}
        <ImageLightbox
          open={fullView}
          onOpenChange={setFullView}
          src={iprImage.objectUrl}
          alt={t('treatmentReview.iprImage.lightboxAlt')}
          caption={t('treatmentReview.iprImage.lightboxCaption')}
        />

        {/* The clinical-image preview Dialog moved with the gallery —
            it now lives inside <ClinicalImagesSection>. */}
      </CardContent>
    </Card>
  );
}

// ─── Clinical image views (sibling section) ──────────────────────────────
//
// Hoisted out of MovementTableSection so its position can be reordered
// independently. The clinical team asked to see the Dental treatment
// table BEFORE this gallery — keeping it as its own card under the
// parent gives a clean section stack:
//
//   MovementTable → DentalTreatmentTable → ClinicalImages → Chat
//
// Owns the preview-modal state because that modal is gallery-local;
// no other surface opens a "clinical photo full view" dialog.

function ClinicalImagesSection({
  review,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
}) {
  const { t } = useT();
  const [clinicalPreview, setClinicalPreview] = useState<{
    src: string;
    label: string;
    name?: string;
  } | null>(null);

  const getOrderImageUrl = useCallback(
    (file: OrderFile) => {
      const base =
        process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      // `variant=lg` — one ~1600px WebP serves BOTH the gallery card and
      // the lightbox (they share the same blob), replacing the multi-MB
      // original this used to pull per slot. The backend falls back to
      // the original automatically for legacy/unprocessed files.
      return `${base}${ordersService.getDownloadUrl(review.orderId, file.id)}?variant=lg&t=${file.createdAt}`;
    },
    [review.orderId],
  );

  const clinicalImageSlots = useMemo(() => {
    const latestByCategory = new Map<OrderFileCategory, OrderFile>();
    for (const file of review.clinicalImages ?? []) {
      if (!latestByCategory.has(file.category)) {
        latestByCategory.set(file.category, file);
      }
    }
    return TREATMENT_CLINICAL_IMAGE_SLOTS.map((slot) => ({
      category: slot.category,
      label: t(slot.labelKey),
      file: latestByCategory.get(slot.category),
    }));
  }, [review.clinicalImages, t]);

  return (
    <>
      <ClinicalImageGallery
        slots={clinicalImageSlots}
        getImageUrl={getOrderImageUrl}
        onPreview={setClinicalPreview}
      />

      {/* Clinical photo full-view — shared lightbox, solid black bg,
          no rounded-corners / ring artefacts. */}
      <ImageLightbox
        open={!!clinicalPreview}
        onOpenChange={(next) => {
          if (!next) setClinicalPreview(null);
        }}
        src={clinicalPreview?.src}
        alt={clinicalPreview?.label ?? t('treatmentReview.clinical.fallbackAlt')}
        caption={clinicalPreview?.label}
        subCaption={clinicalPreview?.name}
      />
    </>
  );
}

type ClinicalImageSlot = {
  category: OrderFileCategory;
  label: string;
  file?: OrderFile;
};

function ClinicalImageGallery({
  slots,
  getImageUrl,
  onPreview,
}: {
  slots: ClinicalImageSlot[];
  getImageUrl: (file: OrderFile) => string;
  onPreview: (preview: { src: string; label: string; name?: string }) => void;
}) {
  const { t } = useT();
  const missing = slots.filter((slot) => !slot.file);
  const uploadedCount = slots.length - missing.length;

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="mb-4 flex justify-between gap-3 max-sm:items-start sm:items-end">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">
            {t('treatmentReview.clinical.galleryTitle')}
          </h3>
          <p className="text-xs text-muted-foreground max-sm:hidden">
            {t('treatmentReview.clinical.galleryDesc')}
          </p>
        </div>
        <Badge variant="secondary" className="w-fit shrink-0 rounded-full">
          {t('treatmentReview.clinical.uploadedBadge', {
            n: uploadedCount,
            total: slots.length,
          })}
        </Badge>
      </div>

      {/* Phones and tablets show the photos that exist, two by two, and name
          the others in one line instead of an empty frame for each. */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {slots.map((slot) => (
          <ClinicalImageCard
            key={slot.category}
            slot={slot}
            imageUrl={slot.file ? getImageUrl(slot.file) : null}
            onPreview={onPreview}
          />
        ))}
      </div>
      {missing.length > 0 ? (
        <p
          className={cn(
            'text-sm text-muted-foreground lg:hidden',
            uploadedCount > 0 && 'mt-3',
          )}
        >
          {uploadedCount === 0
            ? t('treatmentReview.reader.noPhotos')
            : t('treatmentReview.reader.missingPhotos', {
                list: missing.map((slot) => slot.label).join(', '),
              })}
        </p>
      ) : null}
    </div>
  );
}

function ClinicalImageCard({
  slot,
  imageUrl,
  onPreview,
}: {
  slot: ClinicalImageSlot;
  imageUrl: string | null;
  onPreview: (preview: { src: string; label: string; name?: string }) => void;
}) {
  const { t } = useT();
  const preview = useAuthenticatedObjectUrl(imageUrl);
  const file = slot.file;

  return (
    <div
      className={cn(
        'min-w-0 sm:rounded-xl sm:border sm:bg-background sm:p-3',
        !file && 'max-lg:hidden',
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm leading-tight max-sm:truncate max-sm:text-xs max-sm:text-muted-foreground sm:font-medium">
          {slot.label}
        </p>
        {file && <ImageIcon className="h-4 w-4 text-primary max-sm:hidden" />}
      </div>

      {file ? (
        <>
          <button
            type="button"
            onClick={() =>
              preview.objectUrl &&
              onPreview({
                src: preview.objectUrl,
                label: slot.label,
                name: file.originalName,
              })
            }
            disabled={!preview.objectUrl}
            className="group relative flex h-32 w-full items-center justify-center overflow-hidden rounded-lg border bg-muted/20 disabled:cursor-not-allowed sm:h-44"
          >
            {preview.loading ? (
              <span className="flex items-center text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                {t('treatmentReview.clinical.loading')}
              </span>
            ) : preview.objectUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview.objectUrl}
                  alt={slot.label}
                  className="h-full w-full object-contain sm:p-2"
                />
                <span className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Maximize2 className="h-3.5 w-3.5" />
                  {t('treatmentReview.clinical.view')}
                </span>
              </>
            ) : (
              <span className="px-3 text-center text-xs text-red-600">
                {preview.error ?? t('treatmentReview.clinical.loadError')}
              </span>
            )}
          </button>
          <p
            className="mt-2 truncate text-[11px] text-muted-foreground max-sm:hidden"
            title={file.originalName}
          >
            {file.originalName}
          </p>
        </>
      ) : (
        <div className="flex h-40 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 text-center text-xs text-muted-foreground sm:h-44">
          <ImageIcon className="mb-2 h-5 w-5 opacity-50" />
          {t('treatmentReview.clinical.notUploaded')}
        </div>
      )}
    </div>
  );
}

/**
 * Segmented control for choosing between the per-tooth IPR editor (black
 * bars in the odontogram) and the image-upload editor. Visually styled to
 * match the rest of the dashboard — pill background with a sliding active
 * indicator.
 */
function IprModeToggle({
  value,
  onChange,
}: {
  value: IprMode;
  onChange: (mode: IprMode) => void;
}) {
  const { t } = useT();
  return (
    <div
      role="tablist"
      aria-label={t('treatmentReview.iprToggle.ariaLabel')}
      className="inline-flex items-center rounded-lg border bg-muted p-1"
    >
      <button
        type="button"
        role="tab"
        aria-selected={value === 'per-tooth'}
        onClick={() => onChange('per-tooth')}
        className={cn(
          'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition',
          value === 'per-tooth'
            ? 'bg-background text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <Stethoscope className="h-3.5 w-3.5" />
        {t('treatmentReview.iprToggle.perTooth')}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={value === 'image'}
        onClick={() => onChange('image')}
        className={cn(
          'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition',
          value === 'image'
            ? 'bg-background text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        {t('treatmentReview.iprToggle.byImage')}
      </button>
    </div>
  );
}
// ─── Dental treatment table ("traitement dentaire") ──────────────────────
//
// Second image artefact on every treatment plan, distinct from the
// orthodontic movement table inside `MovementTableSection`. The clinical
// team uploads a per-tooth restorative / endo / extraction plan as an
// image — the doctor reads it inline.
//
// Surfaced as its own card so the planner + doctor both immediately
// recognise it as a separate document, not a variant of the movement
// table. Rendered AFTER the Treatment odontogram per the clinical
// team's layout request.
function DentalTreatmentTableSection({
  review,
  canEdit,
  treatmentPlanId,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
  canEdit: boolean;
  treatmentPlanId: string;
}) {
  const { t } = useT();
  const upload = useUploadDentalTreatmentTableImage();
  const remove = useDeleteDentalTreatmentTableImage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fullView, setFullView] = useState(false);

  // ?t=updatedAt cache-buster — the URL stays stable across uploads
  // but the query string changes, so the browser re-fetches the new
  // bytes instead of serving the previous image from cache.
  const imageUrl = useMemo(
    () =>
      review.dentalTreatmentTableImagePath
        ? `${treatmentPlansService.dentalTreatmentTableImageUrl(treatmentPlanId)}?t=${review.updatedAt}`
        : null,
    [review.dentalTreatmentTableImagePath, review.updatedAt, treatmentPlanId],
  );
  // Same authenticated-blob-URL pattern the movement-table section
  // uses (see useAuthenticatedObjectUrl above) — required because
  // the GET endpoint is behind the JWT guard.
  const imageBlob = useAuthenticatedObjectUrl(imageUrl);

  const handlePickFile = (file: File) => {
    upload.mutate({ id: treatmentPlanId, file });
  };

  // ── Paste-from-clipboard ─────────────────────────────────────────
  // Two entry points so the planner can paste a screenshot without
  // ever leaving the keyboard:
  //
  //   1. Ctrl-V / Cmd-V on a focused dropzone — `onPaste` reads the
  //      bytes directly out of the React clipboard event. Works in
  //      every browser; the dropzone is `tabIndex=0` so a click
  //      (or Tab-to-focus) puts it in receive-paste mode.
  //
  //   2. A dedicated "Paste" button that uses the asynchronous
  //      `navigator.clipboard.read()` API. Slicker when it works
  //      but requires the page to be in focus AND the user to
  //      have granted clipboard read permission (the browser asks
  //      on first use). We fall back to a toast when either of
  //      those fails so the user knows the Ctrl-V path still works.
  //
  // Either path goes through `handlePastedFile`, which validates
  // the file LOCALLY (mime + size) before hitting the upload
  // mutation. The backend re-validates on its own; the client
  // check just avoids a pointless round-trip on obvious failures.

  const handlePastedFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('treatmentReview.dentalTable.toasts.notImage'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error(t('treatmentReview.dentalTable.toasts.tooLarge'));
      return;
    }
    upload.mutate({ id: treatmentPlanId, file });
  };

  const handleClipboardEventPaste = (
    event: React.ClipboardEvent<HTMLDivElement>,
  ) => {
    if (!canEdit || upload.isPending || remove.isPending) return;
    const items = event.clipboardData?.items;
    if (!items || items.length === 0) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          handlePastedFile(file);
          return;
        }
      }
    }
  };

  const handlePasteButtonClick = async () => {
    if (!canEdit) return;
    // Modern Clipboard API path. Browsers gate this behind a user
    // gesture + permission prompt, so it can throw — fall through
    // to a friendly toast pointing the user at Ctrl-V.
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      'read' in navigator.clipboard
    ) {
      try {
        const clipboardItems = await navigator.clipboard.read();
        for (const clipItem of clipboardItems) {
          const imgType = clipItem.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await clipItem.getType(imgType);
            const ext = imgType.split('/')[1] ?? 'png';
            const file = new File([blob], `pasted-image.${ext}`, {
              type: imgType,
            });
            handlePastedFile(file);
            return;
          }
        }
        toast.error(t('treatmentReview.dentalTable.toasts.noImageOnClipboard'));
        return;
      } catch (err) {
        // Permission denied, no clipboard data, or browser doesn't
        // support read(). Surface a hint pointing at Ctrl-V — that
        // path doesn't need any permission grant.
        const message =
          err instanceof Error && err.message
            ? err.message
            : t('treatmentReview.dentalTable.toasts.clipboardReadFailed');
        toast.error(
          `${message}. ${t('treatmentReview.dentalTable.toasts.clipboardReadTip')}`,
        );
        return;
      }
    }
    toast.error(t('treatmentReview.dentalTable.toasts.noProgrammaticRead'));
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-primary" />
          {t('treatmentReview.dentalTable.cardTitle')}
          {canEdit ? (
            <span className="text-xs font-normal text-muted-foreground">
              {t('treatmentReview.dentalTable.cardSubtitle')}
            </span>
          ) : null}
        </CardTitle>
        {canEdit && imageUrl && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={upload.isPending || remove.isPending}
              className="gap-2"
            >
              {upload.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {t('treatmentReview.dentalTable.replace')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handlePasteButtonClick}
              disabled={upload.isPending || remove.isPending}
              className="gap-2"
            >
              <ClipboardPaste className="h-4 w-4" />
              {t('treatmentReview.dentalTable.paste')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => remove.mutate(treatmentPlanId)}
              disabled={upload.isPending || remove.isPending}
              className="gap-2 text-destructive hover:text-destructive"
            >
              {remove.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {t('treatmentReview.dentalTable.remove')}
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {canEdit || imageUrl ? (
          <p className="text-sm text-muted-foreground">
            {canEdit
              ? t('treatmentReview.dentalTable.desc')
              : t('treatmentReview.reader.tableDesc')}
          </p>
        ) : null}

        {imageUrl ? (
          // tabIndex + onPaste mirror the empty-state dropzone so the
          // planner can also paste a NEW screenshot directly over the
          // existing one (replace via Ctrl-V) without going through
          // the file picker.
          <div
            tabIndex={canEdit ? 0 : -1}
            onPaste={handleClipboardEventPaste}
            className="overflow-hidden rounded-2xl border bg-card shadow-sm outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label={
              canEdit
                ? t('treatmentReview.dentalTable.pasteAriaExisting')
                : undefined
            }
          >
            {imageBlob.loading ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('treatmentReview.dentalTable.loadingImage')}
              </div>
            ) : imageBlob.error ? (
              <div className="flex h-40 items-center justify-center text-sm text-destructive">
                {imageBlob.error}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setFullView(true)}
                className="group block w-full"
                aria-label={t('treatmentReview.dentalTable.viewFullAria')}
              >
                {imageBlob.objectUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageBlob.objectUrl}
                    alt={t('treatmentReview.dentalTable.imageAlt')}
                    className="max-h-[640px] w-full object-contain transition group-hover:scale-[1.005]"
                  />
                )}
              </button>
            )}
            {review.dentalTreatmentTableImageName && (
              <div className="flex items-center justify-between gap-2 border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <span className="truncate">
                  {review.dentalTreatmentTableImageName}
                </span>
                <button
                  type="button"
                  onClick={() => setFullView(true)}
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  <Maximize2 className="h-3 w-3" />
                  {t('treatmentReview.dentalTable.openFullView')}
                </button>
              </div>
            )}
          </div>
        ) : canEdit ? (
          // Dropzone is `tabIndex=0` + `onPaste` so the planner can
          // click it once (giving it keyboard focus) and then press
          // Ctrl-V to upload a screenshot directly. The focus-visible
          // ring tells them paste is armed.
          <div
            tabIndex={0}
            onPaste={handleClipboardEventPaste}
            className="rounded-2xl border-2 border-dashed bg-muted/20 p-6 outline-none transition focus-visible:border-primary focus-visible:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label={t('treatmentReview.dentalTable.dropzoneAria')}
          >
            <div className="flex flex-col items-center justify-center gap-3 text-center">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {t('treatmentReview.dentalTable.noImageYet')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('treatmentReview.dentalTable.dropHintBefore')}{' '}
                  <kbd className="rounded border bg-background px-1 font-mono text-[10px]">
                    Ctrl
                  </kbd>{' '}
                  +{' '}
                  <kbd className="rounded border bg-background px-1 font-mono text-[10px]">
                    V
                  </kbd>{' '}
                  {t('treatmentReview.dentalTable.dropHintAfter')}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={upload.isPending}
                  className="gap-2"
                >
                  {upload.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {t('treatmentReview.dentalTable.uploadImage')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePasteButtonClick}
                  disabled={upload.isPending}
                  className="gap-2"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  {t('treatmentReview.dentalTable.pasteFromClipboard')}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <NotAddedYet />
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handlePickFile(file);
            e.currentTarget.value = '';
          }}
        />
      </CardContent>

      {/* Full-screen viewer — shared <ImageLightbox> so the dental
          treatment table opens with the same clean solid-black
          experience as the clinical photo gallery. ESC, X button,
          click-outside-image all close. */}
      <ImageLightbox
        open={fullView}
        onOpenChange={setFullView}
        src={imageBlob.objectUrl}
        alt={t('treatmentReview.dentalTable.lightboxAlt')}
        caption={t('treatmentReview.dentalTable.lightboxCaption')}
        subCaption={review.dentalTreatmentTableImageName ?? undefined}
      />
    </Card>
  );
}

// ─── Approve / Reject ──────────────────────────────────────────────────────
// Visually elevated to a "decision card" because the doctor lands on this
// page specifically to make this call. Amber border + "Action required"
// header make it unmissable when scrolling, even with the chat below it.

/**
 * Doctor decision area.
 *
 * READY plans show the sticky Approve / Reject action bar. Final or
 * non-ready states show a calm read-only status card instead of disabled
 * buttons, which avoids suggesting the doctor can approve twice.
 */
function ApprovalActions({
  review,
}: {
  review: NonNullable<ReturnType<typeof useTreatmentPlanReview>['data']>;
}) {
  const { t, lang } = useT();
  const approve = useApproveTreatmentPlan();
  const reject = useRejectTreatmentPlan();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const isReady = review.status === TreatmentPlanStatus.READY;
  const isApproved = review.status === TreatmentPlanStatus.APPROVED;
  const isRejected = review.status === TreatmentPlanStatus.REJECTED;
  const busy = approve.isPending || reject.isPending;
  const normalizedRejectReason = rejectReason.trim();

  const closeRejectDialog = () => {
    if (reject.isPending) return;
    setRejectOpen(false);
    setRejectReason('');
  };

  const submitReject = () => {
    if (!normalizedRejectReason || reject.isPending) return;
    reject.mutate(
      { id: review.id, rejectionReason: normalizedRejectReason },
      {
        onSuccess: () => {
          setRejectOpen(false);
          setRejectReason('');
        },
        // The request was closed meanwhile: no reason can be sent any
        // more (the hook says so and reloads the order). Any other error
        // keeps the dialog and the typed reason for another try.
        onError: (error) => {
          if (!isPlanRequestClosed(extractApiError(error))) return;
          setRejectOpen(false);
          setRejectReason('');
        },
      },
    );
  };

  if (!isReady) {
    const status =
      isApproved
        ? {
            title: t('treatmentReview.approval.approvedTitle'),
            description: t('treatmentReview.approval.alreadyApproved'),
            date: review.approvedAt
              ? t('treatmentReview.approval.approvedDate', {
                  date: format(new Date(review.approvedAt), 'PP', {
                    locale: dateLocaleOf(lang),
                  }),
                })
              : null,
            icon: Check,
            className: 'border-emerald-200 bg-emerald-50/80 text-emerald-950',
            iconClassName: 'bg-emerald-100 text-emerald-700',
            badgeClassName: 'border-emerald-200 bg-white text-emerald-800',
          }
        : isRejected
          ? {
              title: t('treatmentReview.approval.rejectedTitle'),
              description: t('treatmentReview.approval.wasRejected'),
              date: review.rejectedAt
                ? t('treatmentReview.approval.rejectedDate', {
                    date: format(new Date(review.rejectedAt), 'PP', {
                      locale: dateLocaleOf(lang),
                    }),
                  })
                : null,
              icon: X,
              className: 'border-red-200 bg-red-50/80 text-red-950',
              iconClassName: 'bg-red-100 text-red-700',
              badgeClassName: 'border-red-200 bg-white text-red-800',
            }
          : {
              title: t('treatmentReview.approval.awaitingTitle'),
              description: t('treatmentReview.approval.awaitingDesigner'),
              date: null,
              icon: Lock,
              className: 'border-muted bg-muted/30 text-foreground',
              iconClassName: 'bg-background text-muted-foreground',
              badgeClassName: 'border-muted bg-background text-muted-foreground',
            };
    const Icon = status.icon;

    return (
      <Card className={cn('shadow-sm', status.className)}>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cn(
                'grid h-10 w-10 shrink-0 place-items-center rounded-full',
                status.iconClassName,
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{status.title}</p>
              <p className="mt-1 max-w-2xl text-sm opacity-80">
                {status.description}
              </p>
            </div>
          </div>
          {status.date && (
            <Badge
              variant="outline"
              className={cn(
                'w-fit shrink-0 rounded-full px-3 py-1',
                status.badgeClassName,
              )}
            >
              {status.date}
            </Badge>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Edge to edge: the negative margins follow the order page's padding
          (p-4, lg:p-6). The end padding keeps both buttons 8 px clear of
          the doctor's support bubble (fixed, 16 px from the edge then 24 px
          from md, 56 px wide), which would otherwise sit on the end of
          « Approuver » while this bar is pinned.
          On a phone the decision and the bubble share ONE line, centred on
          each other (44 px above the safe area): « Rejeter », « Approuver »,
          chat. Two stacked buttons hid a fifth of the plan. The ground is
          solid there, so the chart's colours do not show through. */}
      <div className="sticky bottom-0 -mx-4 mt-4 border-t bg-background ps-4 pe-20 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:bg-background/95 sm:pb-3 sm:backdrop-blur sm:supports-[backdrop-filter]:bg-background/80 md:pe-[5.5rem] lg:-mx-6 lg:ps-6">
        <div className="mx-auto grid max-w-3xl grid-cols-[minmax(5.75rem,2fr)_minmax(0,3fr)] gap-2 sm:grid-cols-2 sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => setRejectOpen(true)}
            disabled={busy}
            className="h-12 gap-2 border-red-300 bg-white max-sm:gap-1.5 max-sm:px-2 text-red-700 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {reject.isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <X className="h-5 w-5" />
            )}
            {t('treatmentReview.approval.reject')}
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={() => approve.mutate(review.id)}
            disabled={busy}
            className="h-12 gap-2 bg-emerald-600 font-semibold text-white max-sm:gap-1.5 max-sm:px-2 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {approve.isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Check className="h-5 w-5" />
            )}
            {t('treatmentReview.approval.approve')}
          </Button>
        </div>
      </div>

      <Dialog
        open={rejectOpen}
        onOpenChange={(open) => {
          if (open) {
            setRejectOpen(true);
            return;
          }
          closeRejectDialog();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t('treatmentReview.approval.rejectDialogTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('treatmentReview.approval.rejectDialogDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label
              htmlFor="treatment-rejection-reason"
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {t('treatmentReview.approval.rejectReasonLabel')}
            </label>
            <Textarea
              id="treatment-rejection-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder={t('treatmentReview.approval.rejectReasonPlaceholder')}
              rows={5}
              maxLength={1000}
              className="min-h-32 resize-none"
              disabled={reject.isPending}
            />
            <p className="text-xs text-muted-foreground">
              {t('treatmentReview.approval.rejectReasonHelp')}
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeRejectDialog}
              disabled={reject.isPending}
            >
              {t('treatmentReview.approval.cancelReject')}
            </Button>
            <Button
              type="button"
              onClick={submitReject}
              disabled={!normalizedRejectReason || reject.isPending}
              className="gap-2 bg-red-600 text-white hover:bg-red-700"
            >
              {reject.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <X className="h-4 w-4" />
              )}
              {t('treatmentReview.approval.confirmReject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

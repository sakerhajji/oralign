'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import {
  treatmentPlansService,
  type UpdateTreatmentPlanTotalsDto,
} from '@/lib/api/treatment-plans.service';
import { extractApiError, extractApiErrorMessage } from '@/lib/api/error';
import { useT } from '@/lib/i18n/lang-context';
import { orderKeys } from './use-orders';
import { planStepRefusalKey, type PlanStep } from './plan-approval-refusal';
import { supplementalErrorMessage } from './use-supplemental-orders';
import {
  TREATMENT_PLAN_DOCUMENT_KINDS,
  TreatmentPlanStatus,
  type TreatmentAttachmentCategory,
  type TreatmentMessage,
  type TreatmentPlan,
  type TreatmentPlanDocument,
  type TreatmentPlanDocumentKind,
  type TreatmentPlanIpr,
  type TreatmentPlanIprEntryInput,
  type TreatmentPlanReview,
  type UpsertTreatmentPlanIprDto,
} from '@/lib/types';

export const treatmentPlanKeys = {
  all: ['treatment-plans'] as const,
  byOrder: (orderId: string) =>
    [...treatmentPlanKeys.all, 'order', orderId] as const,
  detail: (id: string) => [...treatmentPlanKeys.all, 'detail', id] as const,
  review: (id: string) => [...treatmentPlanKeys.all, 'review', id] as const,
  messages: (id: string) => [...treatmentPlanKeys.all, 'messages', id] as const,
  /** The PDF bytes of one analysis; `version` is its `updatedAt`. */
  document: (id: string, kind: TreatmentPlanDocumentKind, version: string) =>
    [...treatmentPlanKeys.all, 'document', id, kind, version] as const,
};

const PLAN_LIST_STALE_TIME = 15_000;
const PLAN_REVIEW_STALE_TIME = 30_000;

// ─── Queries ────────────────────────────────────────────────────────────────

export function useTreatmentPlansByOrder(
  orderId: string,
): UseQueryResult<TreatmentPlan[], Error> {
  return useQuery({
    queryKey: treatmentPlanKeys.byOrder(orderId),
    queryFn: () => treatmentPlansService.listByOrder(orderId),
    enabled: !!orderId,
    staleTime: PLAN_LIST_STALE_TIME,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 2,
  });
}

export function useTreatmentPlanReview(
  id: string,
): UseQueryResult<TreatmentPlanReview, Error> {
  // This payload is heavy, so the order page lazy-mounts this tab. Once a
  // user opens it, though, it must reconcile on real navigation/focus because
  // production tabs can miss websocket events while sleeping in the background.
  return useQuery({
    queryKey: treatmentPlanKeys.review(id),
    queryFn: () => treatmentPlansService.getReview(id),
    enabled: !!id,
    staleTime: PLAN_REVIEW_STALE_TIME,
    gcTime: 1000 * 60 * 5,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 2,
  });
}

// ─── Mutations ─────────────────────────────────────────────────────────────

function invalidatePlan(queryClient: ReturnType<typeof useQueryClient>, plan: TreatmentPlan) {
  queryClient.invalidateQueries({ queryKey: treatmentPlanKeys.byOrder(plan.orderId) });
  queryClient.invalidateQueries({ queryKey: treatmentPlanKeys.review(plan.id) });
  queryClient.invalidateQueries({ queryKey: treatmentPlanKeys.detail(plan.id) });
  queryClient.invalidateQueries({ queryKey: orderKeys.history(plan.orderId) });
}

/**
 * A plan step refused because an admin closed the supplemental request
 * (409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED, English-only message): says it in
 * the user's language and reloads the orders, so the page shows the
 * request closed (read-only, its plan actions gone). False for any other
 * error, which the caller words itself.
 */
function toastPlanRequestClosed(
  queryClient: ReturnType<typeof useQueryClient>,
  t: (path: string) => string,
  step: PlanStep,
  err: unknown,
): boolean {
  const key = planStepRefusalKey(step, extractApiError(err));
  if (!key) return false;
  queryClient.invalidateQueries({ queryKey: orderKeys.all });
  toast.error(t(key));
  return true;
}

/**
 * The status of a plan as this tab last read it (its review, else its
 * detail): a mark-ready on a rejected plan is a renewal, else a send.
 */
function cachedPlanStatus(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string,
): TreatmentPlanStatus | undefined {
  return (
    queryClient.getQueryData<TreatmentPlanReview>(treatmentPlanKeys.review(id))?.status ??
    queryClient.getQueryData<TreatmentPlan>(treatmentPlanKeys.detail(id))?.status
  );
}

export function useCreateTreatmentPlan(): UseMutationResult<
  TreatmentPlan,
  Error,
  { orderId: string; name?: string; resultViewUrl?: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ orderId, name, resultViewUrl }) =>
      treatmentPlansService.create(orderId, { name, resultViewUrl }),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.created', { name: plan.name }));
    },
    onError: (err) => {
      // A closed request first: supplementalErrorMessage words the same
      // code as an amount refusal, which is wrong here.
      if (toastPlanRequestClosed(queryClient, t, 'create', err)) return;
      // A supplemental request may be refused by code (not quotable / no
      // plan for its kind): show the translated reason.
      toast.error(supplementalErrorMessage(err, t));
    },
  });
}

export function useUpdateResultViewUrl(): UseMutationResult<
  TreatmentPlan,
  Error,
  { id: string; resultViewUrl: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, resultViewUrl }) =>
      treatmentPlansService.updateResultViewUrl(id, resultViewUrl),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.viewerUrlSaved'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

/** 400 from mark-ready: a treated arch has no aligner total yet. */
export const PLAN_TOTALS_REQUIRED = 'PLAN_TOTALS_REQUIRED';

/**
 * The per-arch aligner totals (`PUT /treatment-plans/:id`). The answer is
 * the plan row: it is written into the cached review / list / detail
 * instead of refetching the heavy review payload. Errors are left to the
 * form, which shows them next to the fields.
 */
export function useUpdateTreatmentPlanTotals(): UseMutationResult<
  TreatmentPlan,
  Error,
  { id: string } & UpdateTreatmentPlanTotalsDto
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...totals }) => treatmentPlansService.updateTotals(id, totals),
    onSuccess: (plan) => {
      const totals = {
        totalUpperAligners: plan.totalUpperAligners,
        totalLowerAligners: plan.totalLowerAligners,
      };
      queryClient.setQueryData<TreatmentPlanReview>(
        treatmentPlanKeys.review(plan.id),
        (review) => (review ? { ...review, ...totals } : review),
      );
      queryClient.setQueryData<TreatmentPlan>(
        treatmentPlanKeys.detail(plan.id),
        (detail) => (detail ? { ...detail, ...totals } : detail),
      );
      queryClient.setQueryData<TreatmentPlan[]>(
        treatmentPlanKeys.byOrder(plan.orderId),
        (plans) => plans?.map((p) => (p.id === plan.id ? { ...p, ...totals } : p)),
      );
    },
  });
}

export function useMarkTreatmentPlanReady(): UseMutationResult<
  TreatmentPlan,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (id: string) => treatmentPlansService.markReady(id),
    onSuccess: (plan, sourceId) => {
      invalidatePlan(queryClient, plan);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      // Renew-after-rejection creates a NEW editable draft — surface that
      // in the toast so the planner knows it still needs review/edit/send.
      const isNewVersion = plan.id !== sourceId;
      toast.success(
        isNewVersion
          ? t(
              plan.status === TreatmentPlanStatus.PENDING
                ? 'toasts.treatmentPlans.draftNewVersion'
                : 'toasts.treatmentPlans.readyNewVersion',
              { name: plan.name },
            )
          : t('toasts.treatmentPlans.markedReady'),
      );
    },
    onError: (err, sourceId) => {
      const step: PlanStep =
        cachedPlanStatus(queryClient, sourceId) === TreatmentPlanStatus.REJECTED
          ? 'renew'
          : 'send';
      if (toastPlanRequestClosed(queryClient, t, step, err)) return;
      // Missing aligner totals are shown on their fields by the form.
      if (extractApiError(err).errorCode === PLAN_TOTALS_REQUIRED) return;
      toast.error(extractApiErrorMessage(err));
    },
  });
}

export function useApproveTreatmentPlan(): UseMutationResult<
  TreatmentPlan,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (id: string) => treatmentPlansService.approve(id),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success(t('toasts.treatmentPlans.approved'));
    },
    onError: (err) => {
      if (toastPlanRequestClosed(queryClient, t, 'approve', err)) return;
      toast.error(extractApiErrorMessage(err));
    },
  });
}

export function useRejectTreatmentPlan(): UseMutationResult<
  TreatmentPlan,
  Error,
  { id: string; rejectionReason: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, rejectionReason }) =>
      treatmentPlansService.reject(id, rejectionReason),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success(t('toasts.treatmentPlans.rejected'));
    },
    // The reject dialog closes itself on this refusal (ApprovalActions).
    onError: (err) => {
      if (toastPlanRequestClosed(queryClient, t, 'reject', err)) return;
      toast.error(extractApiErrorMessage(err));
    },
  });
}

export function useUploadMovementTableImage(): UseMutationResult<
  TreatmentPlan,
  Error,
  { id: string; file: File }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, file }) =>
      treatmentPlansService.uploadMovementTableImage(id, file),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.movementImageUploaded'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

export function useDeleteMovementTableImage(): UseMutationResult<
  TreatmentPlan,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (id: string) =>
      treatmentPlansService.deleteMovementTableImage(id),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.movementImageRemoved'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

// ─── Dental treatment table image ("traitement dentaire") ─────────────────
// Same mutation shape as the movement-table-image hooks above; they're
// separated so the success toast and the cache-invalidation key are
// each unambiguous to the planner. Both hooks share `invalidatePlan`
// so the review payload re-fetches and the new image flows into the UI.

export function useUploadDentalTreatmentTableImage(): UseMutationResult<
  TreatmentPlan,
  Error,
  { id: string; file: File }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, file }) =>
      treatmentPlansService.uploadDentalTreatmentTableImage(id, file),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.dentalImageUploaded'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

export function useDeleteDentalTreatmentTableImage(): UseMutationResult<
  TreatmentPlan,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (id: string) =>
      treatmentPlansService.deleteDentalTreatmentTableImage(id),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.dentalImageRemoved'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

export function useSendTreatmentMessage(): UseMutationResult<
  TreatmentMessage,
  Error,
  {
    id: string;
    message?: string;
    files?: File[];
    category?: TreatmentAttachmentCategory;
  }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, message, files, category }) =>
      files && files.length > 0
        ? treatmentPlansService.sendMessageWithAttachments(id, {
            message,
            files,
            category,
          })
        : treatmentPlansService.sendMessage(id, message ?? ''),
    onSuccess: (msg) => {
      queryClient.invalidateQueries({
        queryKey: treatmentPlanKeys.review(msg.treatmentPlanId),
      });
      queryClient.invalidateQueries({
        queryKey: treatmentPlanKeys.messages(msg.treatmentPlanId),
      });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

export function useGeneratePublicLink(): UseMutationResult<
  TreatmentPlan,
  Error,
  { id: string; validDays?: number }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, validDays }) =>
      treatmentPlansService.generatePublicLink(id, validDays),
    onSuccess: (plan) => {
      invalidatePlan(queryClient, plan);
      toast.success(t('toasts.treatmentPlans.publicLinkGenerated'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

// ─── IPR / stripping (per treatment plan) ─────────────────────────────
// Dedicated hooks for the new TreatmentPlanIpr table. Reads come back
// via the parent useTreatmentPlanReview payload (review.iprEntries), so
// these hooks focus on writes. Each mutation invalidates the review so
// the odontogram re-renders with the fresh list.

export const treatmentPlanIprKeys = {
  all: ['treatment-plan-ipr'] as const,
  list: (planId: string) =>
    [...treatmentPlanIprKeys.all, 'list', planId] as const,
};

/**
 * Optional standalone read — most callers should use the iprEntries
 * field on `useTreatmentPlanReview()` to avoid double-fetching.
 */
export function useTreatmentPlanIprList(
  planId: string,
): UseQueryResult<TreatmentPlanIpr[], Error> {
  return useQuery({
    queryKey: treatmentPlanIprKeys.list(planId),
    queryFn: () => treatmentPlansService.listIpr(planId),
    enabled: !!planId,
    staleTime: 30_000,
  });
}

/**
 * Upsert one IPR contact (fromTooth, toTooth, value, optional note).
 * Idempotent on the backend — re-running with the same pair updates
 * the existing row instead of inserting a duplicate. No P2002.
 */
/**
 * Patch ONE contact into the cached review payload instead of refetching
 * it. The review is the heaviest query on the page (odontogram + full
 * chat history + clinical images) — a full round-trip per IPR chip edit
 * made every save feel slow, silently re-downloaded the movement/dental
 * table images (their URLs embed `review.updatedAt` as a cache-buster)
 * and repainted the whole plan editor. The row returned by the PUT is
 * the source of truth; the review still reconciles on focus/remount per
 * its own query settings.
 */
function patchReviewIprEntries(
  queryClient: ReturnType<typeof useQueryClient>,
  planId: string,
  fromTooth: number,
  toTooth: number,
  rows: TreatmentPlanIpr[] | null,
  /** Only the step-less row (the legacy single-entry route). */
  steplessOnly = false,
) {
  // A contact is the same gap whichever tooth was stored first.
  const sameContact = (e: TreatmentPlanIpr) =>
    (e.fromTooth === fromTooth && e.toTooth === toTooth) ||
    (e.fromTooth === toTooth && e.toTooth === fromTooth);
  queryClient.setQueryData<TreatmentPlanReview>(
    treatmentPlanKeys.review(planId),
    (cached) => {
      if (!cached) return cached;
      const others = (cached.iprEntries ?? []).filter(
        (e) => !(sameContact(e) && (!steplessOnly || e.step == null)),
      );
      return {
        ...cached,
        iprEntries: rows ? [...others, ...rows] : others,
      };
    },
  );
}

export function useUpsertTreatmentPlanIpr(
  planId: string,
): UseMutationResult<TreatmentPlanIpr, Error, UpsertTreatmentPlanIprDto> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto) => treatmentPlansService.upsertIpr(planId, dto),
    onSuccess: (row) => {
      // The standalone list is cheap — let it refetch. The heavy review
      // payload is patched in place from the mutation response.
      queryClient.invalidateQueries({
        queryKey: treatmentPlanIprKeys.list(planId),
      });
      patchReviewIprEntries(
        queryClient,
        planId,
        row.fromTooth,
        row.toTooth,
        [row],
        true,
      );
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

/**
 * Replace every entry (one per aligner step) of one contact. No toast:
 * the IPR editor shows the error next to the field it concerns.
 */
export function useReplaceTreatmentPlanIprContact(
  planId: string,
): UseMutationResult<
  TreatmentPlanIpr[],
  Error,
  {
    fromTooth: number;
    toTooth: number;
    entries: TreatmentPlanIprEntryInput[];
  }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fromTooth, toTooth, entries }) =>
      treatmentPlansService.replaceIprContact(
        planId,
        fromTooth,
        toTooth,
        entries,
      ),
    onSuccess: (rows, { fromTooth, toTooth }) => {
      queryClient.invalidateQueries({
        queryKey: treatmentPlanIprKeys.list(planId),
      });
      patchReviewIprEntries(queryClient, planId, fromTooth, toTooth, rows);
    },
  });
}

export function useRemoveTreatmentPlanIpr(
  planId: string,
): UseMutationResult<
  { deleted: boolean },
  Error,
  { fromTooth: number; toTooth: number }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fromTooth, toTooth }) =>
      treatmentPlansService.removeIpr(planId, fromTooth, toTooth),
    onSuccess: (_res, { fromTooth, toTooth }) => {
      queryClient.invalidateQueries({
        queryKey: treatmentPlanIprKeys.list(planId),
      });
      patchReviewIprEntries(queryClient, planId, fromTooth, toTooth, null);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

// ─── Analyses (PDF slots: CBCT, cephalometric) ───────────────────────────
// The review payload lists the documents; a write answers with the
// document (or nothing for a delete), which is patched into the cached
// review instead of refetching the heavy payload. Other open tabs follow
// through the `plan:changed` broadcast.

/** The server's upload limit, mirrored for an instant refusal. */
export const TREATMENT_PLAN_DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;

/** errorCodes of the document routes → keys under treatmentReview.analyses.errors. */
const DOCUMENT_ERROR_KEYS: Record<string, string> = {
  DOCUMENT_FILE_REQUIRED: 'fileRequired',
  DOCUMENT_NOT_PDF: 'notPdf',
  DOCUMENT_TOO_LARGE: 'tooLarge',
  DOCUMENT_ACTIVE_CONTENT: 'activeContent',
  DOCUMENT_UNSAFE: 'unsafe',
};

/** The translated reason a document write failed. */
export function documentErrorMessage(
  error: unknown,
  t: (path: string, vars?: Record<string, string | number>) => string,
): string {
  const { status, errorCode, message } = extractApiError(error);
  // 413 comes from the upload limit (multer) or from nginx, without a code.
  if (status === 413) return t('treatmentReview.analyses.errors.tooLarge');
  const key = errorCode ? DOCUMENT_ERROR_KEYS[errorCode] : undefined;
  return key ? t(`treatmentReview.analyses.errors.${key}`) : message;
}

function patchReviewDocument(
  queryClient: ReturnType<typeof useQueryClient>,
  planId: string,
  kind: TreatmentPlanDocumentKind,
  document: TreatmentPlanDocument | null,
) {
  queryClient.setQueryData<TreatmentPlanReview>(
    treatmentPlanKeys.review(planId),
    (cached) => {
      if (!cached) return cached;
      const others = (cached.documents ?? []).filter((d) => d.kind !== kind);
      const documents = document ? [...others, document] : others;
      documents.sort(
        (a, b) =>
          TREATMENT_PLAN_DOCUMENT_KINDS.indexOf(a.kind) -
          TREATMENT_PLAN_DOCUMENT_KINDS.indexOf(b.kind),
      );
      return { ...cached, documents };
    },
  );
}

/**
 * The PDF bytes of a document. Keyed by its `updatedAt`, so a replace is
 * a new entry and an unchanged document is never fetched twice while the
 * page is open.
 */
export function useTreatmentPlanDocumentBlob(
  planId: string,
  document: TreatmentPlanDocument | null,
): UseQueryResult<Blob, Error> {
  return useQuery({
    queryKey: treatmentPlanKeys.document(
      planId,
      document?.kind ?? ('' as TreatmentPlanDocumentKind),
      document?.updatedAt ?? '',
    ),
    queryFn: () => {
      if (!document) throw new Error('No document.');
      return treatmentPlansService.fetchDocumentBlob(planId, document.kind);
    },
    enabled: !!planId && !!document,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useUploadTreatmentPlanDocument(): UseMutationResult<
  TreatmentPlanDocument,
  Error,
  {
    id: string;
    kind: TreatmentPlanDocumentKind;
    file: File;
    onProgress?: (percent: number) => void;
  }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, kind, file, onProgress }) =>
      treatmentPlansService.uploadDocument(id, kind, file, onProgress),
    onSuccess: (document, { id }) => {
      patchReviewDocument(queryClient, id, document.kind, document);
      toast.success(
        t('treatmentReview.analyses.toasts.uploaded', {
          title: t(`treatmentReview.analyses.kinds.${document.kind}.title`),
        }),
      );
    },
    onError: (err) => toast.error(documentErrorMessage(err, t)),
  });
}

export function useDeleteTreatmentPlanDocument(): UseMutationResult<
  void,
  Error,
  { id: string; kind: TreatmentPlanDocumentKind }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, kind }) => treatmentPlansService.deleteDocument(id, kind),
    onSuccess: (_res, { id, kind }) => {
      patchReviewDocument(queryClient, id, kind, null);
      toast.success(
        t('treatmentReview.analyses.toasts.removed', {
          title: t(`treatmentReview.analyses.kinds.${kind}.title`),
        }),
      );
    },
    onError: (err) => toast.error(documentErrorMessage(err, t)),
  });
}

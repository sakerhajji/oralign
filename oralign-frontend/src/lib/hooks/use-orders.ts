'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationResult,
  UseQueryResult,
} from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import {
  extractApiError,
  extractApiErrorMessage,
  toastMutationError,
  ordersService,
} from '@/lib/api';
import { classifyApiError } from '@/lib/api/error';
import type { TreatmentFeeRow } from '@/lib/api/orders.service';
import { isWelcomeGiftNothingDue } from '@/lib/api/welcome-gift.service';
import { receiptUploadError } from '@/lib/payments/receipt-errors';
import {
  inFlightPaymentOf,
  inFlightRefusalKey,
  isPaymentAttemptInProgress,
  withholdingRefusalText,
  type RefusedMethod,
} from '@/lib/payments/payment-refusals';
import { isTransferInFlight, treatmentFeeTransferState } from '@/lib/payments/transfer-state';
import { useT } from '@/lib/i18n/lang-context';
import { formatPrice } from '@/lib/utils/currency';
import { invalidatePaymentViews, treatmentFeeKeys } from './payment-keys';
import { companyBillingKeys } from './use-company-billing';
import { welcomeGiftKeys } from './use-welcome-gift';
import {
  CreateOrderDto,
  DentalOrder,
  MessageResponse,
  OrderFile,
  OrderFileCategory,
  OrderFilterParams,
  OrderHistoryEntry,
  OrderStatus,
  PaginatedResponse,
  ToothInstruction,
  ToothInstructionType,
  TreatmentFeeFilterParams,
  UpdateOrderDto,
} from '@/lib/types';

const ORDER_LIST_STALE_TIME = 15_000;
const ORDER_DETAIL_STALE_TIME = 10_000;

/**
 * Root of the supplemental-request queries (`supplementalOrderKeys.all`).
 * Spelled out rather than imported: that module imports `orderKeys` from
 * here, and an order status change or delete must refresh both.
 */
const SUPPLEMENTAL_ORDERS_KEY = ['supplemental-orders'] as const;

/**
 * Refusals the generic order endpoints return for a supplemental child,
 * or for a case that still has live ones. The backend words them in
 * English on purpose; their copy lives with the supplemental feature.
 */
const SUPPLEMENTAL_FLOW_ERROR_CODES: ReadonlySet<string> = new Set([
  'SUPPLEMENTAL_DEDICATED_FLOW',
  'SUPPLEMENTAL_ACTIVE_CHILDREN',
  'TREATMENT_FEE_INITIAL_ONLY',
]);

/** Same on-screen time `toastMutationError` gives a 409 explanation. */
const REFUSAL_TOAST_MS = 9_000;

type Translate = (path: string, vars?: Record<string, string | number>) => string;

function toastOrderMutationError(t: Translate, error: unknown): void {
  const { errorCode } = extractApiError(error);
  if (errorCode && SUPPLEMENTAL_FLOW_ERROR_CODES.has(errorCode)) {
    const key = `supplemental.errors.${errorCode}`;
    const copy = t(key);
    if (copy !== key) {
      toast.error(copy, { duration: REFUSAL_TOAST_MS });
      return;
    }
  }
  toastMutationError(error);
}

function patchOrderInLists(
  queryClient: ReturnType<typeof useQueryClient>,
  order: DentalOrder,
) {
  queryClient.setQueriesData<PaginatedResponse<DentalOrder>>(
    { queryKey: orderKeys.lists() },
    (cached) => {
      if (!cached) return cached;
      const nextData = cached.data.map((item) =>
        item.id === order.id ? { ...item, ...order } : item,
      );
      return { ...cached, data: nextData };
    },
  );
}

function removeOrderFromLists(
  queryClient: ReturnType<typeof useQueryClient>,
  orderId: string,
) {
  queryClient.setQueriesData<PaginatedResponse<DentalOrder>>(
    { queryKey: orderKeys.lists() },
    (cached) => {
      if (!cached) return cached;
      const nextData = cached.data.filter((item) => item.id !== orderId);
      const removed = cached.data.length - nextData.length;
      return {
        ...cached,
        data: nextData,
        total: Math.max(0, cached.total - removed),
      };
    },
  );
}

function syncOrderCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  order: DentalOrder,
) {
  queryClient.setQueryData(orderKeys.detail(order.id), order);
  patchOrderInLists(queryClient, order);
}

/**
 * Failure handler of the treatment-fee writes. A refusal with
 * WELCOME_GIFT_NOTHING_DUE means the order's fees were waived by the
 * welcome gift: say so in the UI language (the generic copy
 * would read like a bug) and refetch the order so its gift state shows.
 */
function onTreatmentFeeError(
  queryClient: ReturnType<typeof useQueryClient>,
  t: Translate,
  error: unknown,
  orderId: string,
) {
  if (isWelcomeGiftNothingDue(error)) {
    queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
    toast.error(t('welcomeGift.errors.nothingDue'));
    return;
  }
  toastOrderMutationError(t, error);
}

/** The API's body of a failed request (its details: withholdingThreshold…). */
function errorBodyOf(error: unknown): unknown {
  return (error as { response?: { data?: unknown } } | null)?.response?.data;
}

/**
 * A payment of the fee received in person (cash / cheque, admin) refused:
 *   • 400 WITHHOLDING_DISABLED / _BELOW_THRESHOLD, in the admin's language
 *     (the server writes it in French only); the public defaults are read
 *     again so the retenue choice unticks itself;
 *   • 409 PAYMENT_ATTEMPT_IN_PROGRESS: another payment of the fee is open.
 *     The order is read again (the banner then shows it) and says which:
 *     a transfer to confirm or refuse first, or a card attempt.
 * Anything else as every fee write (onTreatmentFeeError).
 */
function onFeeInPersonError(
  queryClient: ReturnType<typeof useQueryClient>,
  t: Translate,
  error: unknown,
  orderId: string,
  method: RefusedMethod,
) {
  const { errorCode } = extractApiError(error);
  const withholding = withholdingRefusalText(errorCode, errorBodyOf(error), t, (value) =>
    formatPrice(value),
  );
  if (withholding) {
    void queryClient.invalidateQueries({ queryKey: companyBillingKeys.publicDefaults() });
    toast.error(withholding, { duration: REFUSAL_TOAST_MS });
    return;
  }
  if (isPaymentAttemptInProgress(errorCode)) {
    const queryKey = orderKeys.detail(orderId);
    void queryClient
      .invalidateQueries({ queryKey })
      .then(() => {
        const order = queryClient.getQueryData<DentalOrder>(queryKey);
        return order ? isTransferInFlight(treatmentFeeTransferState(order)) : null;
      })
      .catch(() => null)
      .then((transferAwaiting) => {
        void queryClient.invalidateQueries({ queryKey: orderKeys.history(orderId) });
        invalidatePaymentViews(queryClient);
        toast.error(t(inFlightRefusalKey('admin', inFlightPaymentOf(method, transferAwaiting))), {
          duration: REFUSAL_TOAST_MS,
        });
      });
    return;
  }
  onTreatmentFeeError(queryClient, t, error, orderId);
}

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (params?: OrderFilterParams) => [...orderKeys.lists(), params] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  files: (id: string) => [...orderKeys.detail(id), 'files'] as const,
  history: (id: string) => [...orderKeys.detail(id), 'history'] as const,
  /** Rendered treatment-fee invoice PDF for an order, per language. */
  treatmentFeeInvoicePdf: (id: string, lang: string) =>
    [...orderKeys.detail(id), 'treatment-fee-invoice-pdf', lang] as const,
};

export function useOrders(
  params?: OrderFilterParams,
): UseQueryResult<PaginatedResponse<DentalOrder>, Error> {
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: () => ordersService.getOrders(params),
    staleTime: ORDER_LIST_STALE_TIME,
    placeholderData: (previousData) => previousData,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 2,
  });
}

/**
 * Hover/focus-triggered prefetch for the order-detail page. Pulled
 * from the list page so the moment the user moves the mouse over a
 * row, React Query starts the GET /orders/:id request in the
 * background — by the time the click navigates, the cache is warm
 * and the detail page paints instantly.
 *
 * Returns a callback that the row can bind to `onMouseEnter` /
 * `onFocus`. Re-binding is cheap (queryClient is stable) so a
 * `useCallback` wrap isn't necessary in callers.
 */
export function useOrderPrefetch(): (id: string) => void {
  const queryClient = useQueryClient();
  return (id: string) => {
    if (!id) return;
    queryClient.prefetchQuery({
      queryKey: orderKeys.detail(id),
      queryFn: () => ordersService.getOrderById(id),
      // Match the live query's staleness so the prefetched result is
      // accepted as fresh by useOrder() when the detail page mounts.
      staleTime: ORDER_DETAIL_STALE_TIME,
    });
  };
}

/**
 * While the order's treatment-fee transfer waits on the lab, the order is
 * read again every 30 s (on a visible tab), so the doctor sees « Payé »
 * or « Refusé » without a reload once an admin decides.
 */
const FEE_IN_FLIGHT_REFRESH_MS = 30_000;

function feeTransferInFlight(order: DentalOrder | undefined): boolean {
  return !!order && isTransferInFlight(treatmentFeeTransferState(order));
}

export function useOrder(id?: string): UseQueryResult<DentalOrder, Error> {
  return useQuery({
    queryKey: orderKeys.detail(id ?? ''),
    queryFn: () => ordersService.getOrderById(id ?? ''),
    enabled: !!id,
    staleTime: ORDER_DETAIL_STALE_TIME,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: (query) =>
      feeTransferInFlight(query.state.data) ? FEE_IN_FLIGHT_REFRESH_MS : false,
    retry: 2,
  });
}

export function useOrderHistory(
  id?: string,
  enabled = true,
): UseQueryResult<OrderHistoryEntry[], Error> {
  return useQuery({
    queryKey: orderKeys.history(id ?? ''),
    queryFn: () => ordersService.getOrderHistory(id ?? ''),
    enabled: !!id && enabled,
    staleTime: 15_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: 2,
  });
}

export function useCreateOrder(): UseMutationResult<
  DentalOrder,
  Error,
  { data: CreateOrderDto; idempotencyKey?: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ data, idempotencyKey }) =>
      ordersService.createOrder(data, { idempotencyKey }),
    onSuccess: (order) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      toast.success(t('toasts.orders.draftSaved'));
    },
    onError: (error) => toastMutationError(error),
  });
}

export function useUpdateOrder(): UseMutationResult<
  DentalOrder,
  Error,
  { id: string; data: UpdateOrderDto }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, data }) => ordersService.updateOrder(id, data),
    onSuccess: (order, variables) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(variables.id) });
      toast.success(t('toasts.orders.updated'));
    },
    onError: (error) => toastOrderMutationError(t, error),
  });
}

export function useSubmitOrder(): UseMutationResult<
  DentalOrder,
  Error,
  { id: string; termsAccepted: boolean }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, termsAccepted }) =>
      ordersService.submitOrder(id, termsAccepted),
    onSuccess: (order, { id }) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
      // A submit can consume the welcome gift (and always ends the
      // "first case" copy): the banner (dashboard + orders list) must
      // follow on the next render.
      queryClient.invalidateQueries({ queryKey: welcomeGiftKeys.status() });
      toast.success(t('toasts.orders.submitted'));
    },
    onError: (error) => toastOrderMutationError(t, error),
  });
}

/**
 * Pay the treatment fee on an order. Routes by method:
 *   • cash / cheque       → instant success (admin only)
 *   • bank_transfer       → admins only; a dentist declares the transfer
 *     WITH its receipt through `useUploadTreatmentFeeProof`, and an admin
 *     confirms it in the pending-payments desk (useConfirmTransfer).
 * A card goes through `useCreateTreatmentFeeCardSession` (ClicToPay).
 * Refusals: onFeeInPersonError.
 */
export function usePayTreatmentFee(): UseMutationResult<
  DentalOrder,
  Error,
  {
    id: string;
    method: 'card' | 'cash' | 'cheque' | 'bank_transfer';
    amount: number;
    applyWithholding?: boolean;
  }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, method, amount, applyWithholding }) =>
      ordersService.payTreatmentFee(id, method, amount, applyWithholding),
    onSuccess: (order, { id, method }) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
      // Cash lands in the day's takings; a declared transfer joins the
      // fees to confirm.
      invalidatePaymentViews(queryClient);
      if (method === 'bank_transfer') {
        toast.success(t('toasts.orders.bankTransferRecorded'));
      } else {
        toast.success(t('toasts.orders.treatmentFeePaid'));
      }
    },
    onError: (error, { id, method }) =>
      onFeeInPersonError(
        queryClient,
        t,
        error,
        id,
        // Cash, a cheque, or an admin's transfer: what blocks it is told
        // apart from the order read afresh.
        method === 'card' ? 'card' : method === 'cheque' ? 'cheque' : 'cash',
      ),
  });
}

/**
 * Declare the treatment-fee transfer with its receipt, or replace the
 * receipt of one still awaiting confirmation (`intent: 'replace'`).
 * Failures are explained inline by the receipt picker (not toasted),
 * except the welcome gift's "nothing due"; one that means the fee moved
 * on the server reloads the order.
 */
export function useUploadTreatmentFeeProof(): UseMutationResult<
  DentalOrder,
  Error,
  {
    id: string;
    proof: File;
    amount: number;
    applyWithholding?: boolean;
    /** One key per declaration intent, reused by its retries. */
    idempotencyKey?: string;
    onUploadProgress?: (fraction: number) => void;
    intent?: 'declare' | 'replace';
  }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, proof, amount, applyWithholding, idempotencyKey, onUploadProgress }) =>
      ordersService.uploadTreatmentFeeProof(id, proof, amount, applyWithholding, {
        idempotencyKey,
        onUploadProgress,
      }),
    onSuccess: (order, { id, intent }) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
      invalidatePaymentViews(queryClient);
      toast.success(
        intent === 'replace'
          ? t('transfers.toasts.receiptReplaced')
          : t('toasts.orders.receiptUploaded'),
      );
    },
    onError: (error, { id }) => {
      if (isWelcomeGiftNothingDue(error)) {
        onTreatmentFeeError(queryClient, t, error, id);
        return;
      }
      const { status, errorCode, kind } = classifyApiError(error);
      if (receiptUploadError({ status, errorCode, kind }).refetch) {
        refreshOrderFee(queryClient, id);
      }
    },
  });
}

/**
 * Admin: record the treatment-fee transfer the doctor made, already seen
 * on the statement (« Saisir un virement »): the fee is paid at once, the
 * invoice issued, a declaration still awaiting superseded. The order, its
 * history and every payment view (desk, pending desk, badge) refresh.
 * Failures are explained inline by the dialog (not toasted), except the
 * welcome gift's "nothing due"; one that means the fee moved reloads it.
 */
export function useRecordTreatmentFeeTransfer(): UseMutationResult<
  DentalOrder,
  Error,
  {
    id: string;
    proofFile?: File | Blob | null;
    bankReference?: string;
    transferDate?: string;
    applyWithholding?: boolean;
    overrideNote?: string;
    /** One key per record intent, reused by its retries. */
    idempotencyKey?: string;
    onUploadProgress?: (fraction: number) => void;
  }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, ...args }) => ordersService.recordTreatmentFeeTransfer(id, args),
    onSuccess: (order, { id }) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      refreshOrderFee(queryClient, id);
      toast.success(t('transfers.record.toasts.fee'));
    },
    onError: (error, { id }) => {
      if (isWelcomeGiftNothingDue(error)) {
        onTreatmentFeeError(queryClient, t, error, id);
        return;
      }
      const { status, errorCode, kind } = classifyApiError(error);
      if (receiptUploadError({ status, errorCode, kind }).refetch) {
        refreshOrderFee(queryClient, id);
      }
    },
  });
}

/** Reload an order and everything that shows its fee. */
function refreshOrderFee(queryClient: ReturnType<typeof useQueryClient>, id: string) {
  void queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
  void queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
  invalidatePaymentViews(queryClient);
}

/**
 * Withdraw the treatment-fee transfer still awaiting confirmation: the
 * fee is payable again, the receipt stays archived. A transfer the lab
 * processed meanwhile answers 409: say so and show its new state.
 */
export function useWithdrawTreatmentFeeProof(): UseMutationResult<DentalOrder, Error, string> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (id) => ordersService.withdrawTreatmentFeeProof(id),
    onSuccess: (order, id) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      refreshOrderFee(queryClient, id);
      toast.success(t('transfers.toasts.withdrawn'));
    },
    onError: (error, id) => {
      const { status, errorCode, kind, message } = classifyApiError(error);
      const view = receiptUploadError({ status, errorCode, kind });
      if (view.refetch) refreshOrderFee(queryClient, id);
      toast.error(view.kind === 'server' ? message : t(view.messageKey));
    },
  });
}

const TREATMENT_FEE_STALE_TIME = 10_000;

/**
 * Treatment fees, filtered and paged (a dentist gets their own). The
 * previous rows stay on screen while another filter or page loads.
 */
export function useTreatmentFeesHistory(
  filters: TreatmentFeeFilterParams = {},
  options: { enabled?: boolean; refetchInterval?: number | false } = {},
): UseQueryResult<PaginatedResponse<TreatmentFeeRow>, Error> {
  return useQuery({
    queryKey: treatmentFeeKeys.history(filters as Record<string, unknown>),
    queryFn: () => ordersService.listTreatmentFees(filters),
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval ?? false,
    placeholderData: keepPreviousData,
    staleTime: TREATMENT_FEE_STALE_TIME,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}

/** How many treatment fees match `filters` (one `limit: 1` request). */
export function useTreatmentFeesTotal(
  filters: TreatmentFeeFilterParams,
  options: { enabled?: boolean } = {},
): UseQueryResult<number, Error> {
  const countFilters: TreatmentFeeFilterParams = { ...filters, page: 1, limit: 1 };
  return useQuery({
    queryKey: treatmentFeeKeys.history(countFilters as Record<string, unknown>),
    queryFn: () => ordersService.listTreatmentFees(countFilters),
    select: (data: PaginatedResponse<TreatmentFeeRow>) => data.total,
    enabled: options.enabled ?? true,
    placeholderData: keepPreviousData,
    staleTime: TREATMENT_FEE_STALE_TIME,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}

/**
 * Admin-only manual status override (roll forward or roll back the
 * order to any lifecycle value). The backend enforces the role check;
 * the UI hides the affordance for non-admins.
 */
export function useOverrideOrderStatus(): UseMutationResult<
  DentalOrder,
  Error,
  { id: string; status: OrderStatus; reason?: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, status, reason }) =>
      ordersService.overrideStatus(id, status, reason),
    onSuccess: (order, { id }) => {
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
      // Treatment plan + quote views read order status indirectly via
      // their order include — refresh those too so the status badges
      // shown next to those tabs stay accurate.
      queryClient.invalidateQueries({ queryKey: ['treatment-plans'] });
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: SUPPLEMENTAL_ORDERS_KEY });
      toast.success(t('toasts.orders.statusUpdated'));
    },
    onError: (error) => toastMutationError(error),
  });
}

export function useDeleteOrder(): UseMutationResult<
  MessageResponse,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ordersService.deleteOrder,
    onSuccess: (_data, id) => {
      removeOrderFromLists(queryClient, id);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: SUPPLEMENTAL_ORDERS_KEY });
      queryClient.removeQueries({ queryKey: orderKeys.detail(id) });
      toast.success(t('toasts.orders.deleted'));
    },
    onError: (error) => toastOrderMutationError(t, error),
  });
}

export function usePermanentDeleteOrder(): UseMutationResult<
  MessageResponse,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ordersService.permanentDeleteOrder,
    onSuccess: (_data, id) => {
      removeOrderFromLists(queryClient, id);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.removeQueries({ queryKey: orderKeys.detail(id) });
      toast.success(t('toasts.orders.permanentlyDeleted'));
    },
    onError: (error) => toastMutationError(error),
  });
}

/**
 * Restore a soft-deleted order. Wipes the cached row from any list
 * (so the trash bin drops it) and invalidates both the live lists
 * and the detail query so the restored row shows up in the standard
 * catalogue on next fetch.
 */
export function useRestoreOrder(): UseMutationResult<
  MessageResponse,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ordersService.restoreOrder,
    onSuccess: (_data, id) => {
      removeOrderFromLists(queryClient, id);
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      toast.success(t('toasts.orders.restored'));
    },
    onError: (error) => toastOrderMutationError(t, error),
  });
}

/**
 * Bulk admin-only status update for N orders. Invalidates the LIST
 * caches (one re-fetch covers the whole table) and each affected
 * DETAIL cache so an open detail page re-syncs to the new status.
 *
 * The toast leans on the `{ updated, skipped }` payload returned by
 * the backend so the planner sees the exact count of rows that
 * actually moved.
 */
export function useBulkUpdateOrderStatus(): UseMutationResult<
  { updated: number; skipped: number },
  Error,
  { ids: string[]; status: OrderStatus; reason?: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ ids, status, reason }) =>
      ordersService.bulkUpdateStatus(ids, status, reason),
    onSuccess: ({ updated, skipped }, { ids }) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      for (const id of ids) {
        queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
        queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
      }
      queryClient.invalidateQueries({ queryKey: ['treatment-plans'] });
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: SUPPLEMENTAL_ORDERS_KEY });
      if (updated === 0) {
        toast.info(t('toasts.orders.bulkNoChange'));
      } else if (skipped > 0) {
        toast.success(
          t('toasts.orders.bulkUpdatedSkipped', { count: updated, skipped }),
        );
      } else {
        toast.success(t('toasts.orders.bulkUpdated', { count: updated }));
      }
    },
    onError: (error) => toastMutationError(error),
  });
}

/**
 * Bulk soft-delete (sets deletedAt). Removes the deleted ids from
 * any cached list pages so the table re-paints instantly without
 * waiting for the refetch — same optimistic-removal helper the
 * single-row delete uses.
 */
export function useBulkDeleteOrders(): UseMutationResult<
  { deleted: number; skipped: number },
  Error,
  string[]
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (ids: string[]) => ordersService.bulkDelete(ids),
    onSuccess: ({ deleted, skipped }, ids) => {
      for (const id of ids) {
        removeOrderFromLists(queryClient, id);
        queryClient.removeQueries({ queryKey: orderKeys.detail(id) });
      }
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      if (skipped > 0) {
        toast.success(
          t('toasts.orders.bulkDeletedSkipped', { count: deleted, skipped }),
        );
      } else {
        toast.success(t('toasts.orders.bulkDeleted', { count: deleted }));
      }
    },
    onError: (error) => toastOrderMutationError(t, error),
  });
}

/**
 * Bulk restore N soft-deleted orders. Invalidates every list query so
 * the rows hop from the trash view back into the active list.
 */
export function useBulkRestoreOrders(): UseMutationResult<
  { restored: number; skipped: number },
  Error,
  string[]
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (ids: string[]) => ordersService.bulkRestore(ids),
    onSuccess: ({ restored, skipped }) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      if (skipped > 0) {
        toast.success(
          t('toasts.orders.bulkRestoredSkipped', { count: restored, skipped }),
        );
      } else {
        toast.success(t('toasts.orders.bulkRestored', { count: restored }));
      }
    },
    onError: (error) => toastMutationError(error),
  });
}

/**
 * Bulk PERMANENT delete — hard-delete N orders + their files.
 * Removes both the list cache entries AND any detail cache so a
 * stale prefetched detail doesn't keep showing the gone order.
 */
export function useBulkPermanentDeleteOrders(): UseMutationResult<
  { deleted: number; skipped: number },
  Error,
  string[]
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (ids: string[]) => ordersService.bulkPermanentDelete(ids),
    onSuccess: ({ deleted, skipped }, ids) => {
      for (const id of ids) {
        removeOrderFromLists(queryClient, id);
        queryClient.removeQueries({ queryKey: orderKeys.detail(id) });
      }
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      if (skipped > 0) {
        toast.success(
          t('toasts.orders.bulkPermanentlyDeletedSkipped', {
            count: deleted,
            skipped,
          }),
        );
      } else {
        toast.success(
          t('toasts.orders.bulkPermanentlyDeleted', { count: deleted }),
        );
      }
    },
    onError: (error) => toastMutationError(error),
  });
}

export function useUpdateToothInstructions(): UseMutationResult<
  DentalOrder,
  Error,
  {
    id: string;
    instructions: ToothInstruction[];
    /**
     * Limits the backend's REPLACE-ALL to these types. Required for any
     * caller that doesn't own the whole odontogram — otherwise the save
     * would wipe rows that belong to a different surface (e.g. doctor
     * flags when the planner saves attachments). See
     * `UpdateToothInstructionsDto.replaceTypes` on the backend.
     */
    replaceTypes?: ToothInstructionType[];
  }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, instructions, replaceTypes }) =>
      ordersService.updateToothInstructions(id, instructions, replaceTypes),
    onSuccess: (order, { id }) => {
      // The PUT already returns the FULL updated order — write it into
      // the detail cache and the lists. Do NOT also invalidate the
      // detail key: that refired GET /orders/:id (files + variants
      // included) right after every odontogram save for data we
      // already hold.
      syncOrderCaches(queryClient, order);
      queryClient.invalidateQueries({ queryKey: orderKeys.history(id) });
      // The treatment plan review payload also includes the tooth
      // instructions (grouped odontogram + IPR map). Without this
      // invalidation, the IPR purple bars in the plan editor stay
      // stale until the user manually refreshes.
      queryClient.invalidateQueries({ queryKey: ['treatment-plans'] });
      toast.success(t('toasts.orders.odontogramSaved'));
    },
    onError: (error) => toastOrderMutationError(t, error),
  });
}

export function useOrderFiles(id?: string): UseQueryResult<OrderFile[], Error> {
  return useQuery({
    queryKey: orderKeys.files(id ?? ''),
    queryFn: () => ordersService.getFiles(id ?? ''),
    enabled: !!id,
    staleTime: 30_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    // Right after an upload the media pipeline is still deriving
    // thumbnails/previews in the background (processingStatus pending/
    // processing). Poll gently until every file settles so thumbnails
    // pop in without a manual reload — then stop entirely.
    refetchInterval: (query) => {
      const busy = query.state.data?.some(
        (file) =>
          file.processingStatus === 'pending' ||
          file.processingStatus === 'processing',
      );
      return busy ? 5_000 : false;
    },
  });
}

export function useUploadOrderFiles(): UseMutationResult<
  OrderFile[],
  Error,
  {
    id: string;
    files: File[];
    category: OrderFileCategory;
    /** Optional 0–100 progress callback for big ZIP / CBCT uploads. */
    onProgress?: (percent: number) => void;
  }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, files, category, onProgress }) =>
      ordersService.uploadFiles(id, files, category, onProgress),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.files(variables.id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(variables.id) });
      toast.success(t('toasts.orders.filesUploaded'));
    },
    onError: (error) => {
      // Friendlier message for the most common big-upload failures.
      // Plain `axios.isAxiosError` would be cleaner but we already lean
      // on the shared extractor for status-code → human-readable text.
      const msg = extractApiErrorMessage(error);
      if (/network error|timeout/i.test(msg)) {
        toast.error(t('toasts.orders.uploadConnectionLost'));
      } else if (/413|payload too large|file too large/i.test(msg)) {
        toast.error(t('toasts.orders.uploadTooLarge'));
      } else {
        toast.error(msg);
      }
    },
  });
}

export function useDeleteOrderFile(): UseMutationResult<
  MessageResponse,
  Error,
  { id: string; fileId: string }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: ({ id, fileId }) => ordersService.deleteFile(id, fileId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.files(variables.id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.history(variables.id) });
      toast.success(t('toasts.orders.fileDeleted'));
    },
    onError: (error) => toastMutationError(error),
  });
}

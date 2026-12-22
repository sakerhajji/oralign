'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { format, type Locale } from 'date-fns';
import { fr as frLocale } from 'date-fns/locale';
import {
  ArrowLeft,
  Camera,
  ClipboardCheck,
  Edit,
  Eye,
  FileArchive,
  History,
  ListChecks,
  Loader2,
  Moon,
  ScanLine,
  ShieldCheck,
  Target,
  Trash2,
  Undo2,
  Upload,
  UserRound,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ClinicalOrderFiles } from '@/components/orders/order-file-upload';
import { formatChiefComplaint } from '@/lib/chief-complaint';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { OrderStatusChangeDialog } from '@/components/orders/order-status-change-dialog';
import { TreatmentPlanReview } from '@/components/orders/treatment-plan-review';
import { QuoteReview } from '@/components/orders/quote-review';
import { AlignerDeliveriesPanel } from '@/components/orders/aligner-deliveries-panel';
import {
  useCreateTreatmentPlan,
  useTreatmentPlansByOrder,
} from '@/lib/hooks/use-treatment-plans';
import { useTreatmentChatSocket } from '@/lib/hooks/use-treatment-chat-socket';
import {
  isClosedSupplementalRequest,
  needsTreatmentAttention,
} from '@/lib/orders/closed-request';
import { FileText, PackageCheck, Plus, Sparkles } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  dashboardKeys,
  useDeleteOrder,
  useOrder,
  useOrderChargeDue,
  useOrderFiles,
  usePatient,
  useWithdrawTreatmentFeeProof,
} from '@/lib/hooks';
import {
  chargeVersionMoved,
  feeVersion,
  orderKeys,
  type ChargeVersionRef,
} from '@/lib/hooks/order-keys';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useQuotationForOrder } from '@/lib/hooks/use-quotations';
import { ordersService } from '@/lib/api/orders.service';
import { extractApiErrorMessage } from '@/lib/api/error';
import {
  TreatmentFeePaymentDialog,
  type FeeDialogMode,
  type MethodKey,
} from '@/components/orders/treatment-fee-payment-dialog';
import { TreatmentFeeReceiptDialog } from '@/components/orders/treatment-fee-receipt-dialog';
import { OrderHistory } from '@/components/orders/order-history';
import { ReceiptSummary, ReceiptViewerDialog } from '@/components/payments/receipt-viewer';
import { TransferStateBadge } from '@/components/payments/transfer-state-badge';
import { WithdrawTransferDialog } from '@/components/payments/withdraw-transfer-dialog';
import { recordedSplit } from '@/components/payments/withholding';
import {
  isTransferInFlight,
  refusalReasonOf,
  treatmentFeeTransferState,
} from '@/lib/payments/transfer-state';
import { formatBusinessDay, formatBusinessTime } from '@/lib/utils/business-day';
import {
  RequestPhotos,
  requestPhotoSections,
  SupplementalChargeDialog,
  SupplementalOrdersPanel,
  SupplementalRequestCard,
} from '@/components/orders/supplemental';
import {
  chargeBannerCanPay,
  chargeBannerState,
} from '@/components/orders/supplemental/charge-banner-state';
import { OrderKindBadge } from '@/components/dashboard/order-kind-badge';
import {
  supplementalOrderKeys,
  useDeleteSupplementalOrder,
  useSupplementalOrder,
} from '@/lib/hooks/use-supplemental-orders';
import { WelcomeGiftDetailCard } from '@/components/welcome-gift/welcome-gift-detail-card';
import { FreeBadge } from '@/components/welcome-gift/welcome-gift-note';
import { StruckAmount } from '@/components/welcome-gift/struck-price';
import { useAuth } from '@/lib/providers/auth-provider';
import { useCanOrder } from '@/lib/hooks/use-can-order';
import { useT } from '@/lib/i18n/lang-context';
import {
  Gender,
  OrderFileCategory,
  OrderStatus,
  OrderType,
  QuotationStatus,
  SupplementalReviewStatus,
  UserRole,
  type DentalOrder,
  type OrderChargeView,
  type OrderFile,
  type Patient,
  type SupplementalOrderView,
  type SupplementalPermissions,
} from '@/lib/types';
import { formatPrice } from '@/lib/utils/currency';
import { formatBytes } from '@/lib/utils/bytes';
import {
  SUPPLEMENTAL_REQUESTS_ANCHOR,
  buildOrderEditHref,
  buildParentCaseHref,
  buildSupplementalRequestsHref,
  isSupplementalOrder,
  orderKindLabelKey,
  safeDashboardReturnTo,
} from '@/lib/orders/order-navigation';
import { cbctMetadataFigure } from '@/lib/orders/cbct-figure';
import { planStatusLabelKey } from '@/lib/orders/plan-status';
import {
  feeReceiptDescription,
  feeWithdrawDescription,
  subjectLabelText,
} from '@/components/payments/pending/queue-format';
import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * CBCT delivery status derived from the order's ZIP bundle files:
 * none uploaded → awaiting; any still in the async pipeline →
 * processing; any failed → failed; otherwise uploaded.
 */
function cbctFilesStatus(
  files: OrderFile[],
): 'awaiting' | 'processing' | 'failed' | 'uploaded' {
  const zips = files.filter((f) => f.category === OrderFileCategory.ZIP);
  if (zips.length === 0) return 'awaiting';
  if (zips.some((f) => f.processingStatus === 'failed')) return 'failed';
  if (
    zips.some(
      (f) =>
        f.processingStatus === 'pending' || f.processingStatus === 'processing',
    )
  ) {
    return 'processing';
  }
  return 'uploaded';
}

// Defer the odontogram (its sprite payload is heavy) until the page mounts.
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

type OrderDetailTab = 'order' | 'treatment-plans' | 'quote' | 'history';

// gap-1 / px-1.5 on a phone: at 320 px the active « Plan de traitement »
// needs those few pixels to show « traitement » whole beside the count pill.
const ORDER_DETAIL_TAB_TRIGGER_CLASS =
  'group flex h-12 min-w-0 w-full items-center justify-center gap-1 rounded-lg border border-transparent px-1.5 text-center text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=active]:border-border data-[state=active]:bg-background data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-sm sm:h-14 sm:gap-2.5 sm:px-4';

// The icon is left out on a phone: two tabs share 375 px and the label
// matters more than the glyph.
const ORDER_DETAIL_TAB_ICON_CLASS =
  'hidden shrink-0 text-muted-foreground group-data-[state=active]:text-foreground sm:inline-flex';

// A phone wraps a long label onto two lines (« Plan de / traitement »)
// instead of cutting it; wider screens keep one truncated line. A word
// still too wide (large text, 320 px) ends in « … » rather than running
// under the plan-count pill.
const ORDER_DETAIL_TAB_LABEL_CLASS =
  'min-w-0 overflow-hidden text-ellipsis text-balance leading-tight sm:truncate sm:leading-normal';

// Stable no-op + empty fallback for the read-only odontogram — inline
// `() => undefined` / `?? []` literals would mint new identities per page
// render and defeat the selector's memo boundary.
const NOOP_TOOTH_CHANGE = () => undefined;
const EMPTY_INSTRUCTIONS: never[] = [];

// Locale-aware date helpers. FR uses "d MMM yyyy" (e.g. "8 juin 2026")
// matching the orders list page so dates read consistently.
const dateLocale = (lang: 'en' | 'fr'): Locale | undefined =>
  lang === 'fr' ? frLocale : undefined;
const dateFmt = (lang: 'en' | 'fr') =>
  lang === 'fr' ? 'd MMM yyyy' : 'MMM d, yyyy';

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderQuery = useOrder(params.id);
  const deleteOrder = useDeleteOrder();
  const deleteSupplemental = useDeleteSupplementalOrder();
  const { isAdmin, isDentist, user } = useAuth();
  // A dormant practitioner (spec §5) keeps his drafts but cannot submit
  // them; an admin's own account is always open (the wizard checks the
  // doctor it orders for, the server answers 403 ACCOUNT_DORMANT).
  const ordering = useCanOrder();
  const { t, lang } = useT();
  const requestedTab = parseOrderDetailTab(searchParams.get('tab'));
  const explicitReturnHref = safeDashboardReturnTo(searchParams.get('returnTo'));
  const returnHref = explicitReturnHref ?? '/dashboard/orders';

  // A supplemental child carries its request: the server's permissions
  // for the caller drive its header actions, its review state its tabs.
  const childOrderId =
    orderQuery.data && isSupplementalOrder(orderQuery.data)
      ? orderQuery.data.id
      : undefined;
  const requestQuery = useSupplementalOrder(childOrderId);
  const requestView = requestQuery.data;
  // Tabs are picked once per visit; for a child, wait for its request so a
  // requested tab is not dropped before the review state is known.
  const tabsReady = !childOrderId || !requestQuery.isPending;

  // Pull the full patient record separately — the order endpoint only
  // returns a slim {id,fullName,email,phone} on purpose, but the detail
  // page needs the full demographic profile (sex, DOB, age) clinicians
  // expect to see for a treatment plan review.
  const patientQuery = usePatient(orderQuery.data?.patientId ?? '');

  // Order-scoped quote — drives both whether the Quote tab is shown and
  // which decision badge it carries. Doctors can read their own order's
  // quote (RBAC allows owning dentist); admins always see it.
  const quotationQuery = useQuotationForOrder(orderQuery.data?.id ?? '');
  const [activeTab, setActiveTab] = useState<OrderDetailTab>('order');
  const [mountedTabs, setMountedTabs] = useState<Set<OrderDetailTab>>(
    () => new Set(['order']),
  );
  const initializedOrderIdRef = useRef<string | null>(null);

  // ── Admin "seen" marker ─────────────────────────────────────────────
  // The first time an admin opens an order, stamp `adminSeenAt` server-
  // side so the sidebar "new orders" badge clears once the order has been
  // checked. Idempotent on the backend; the ref limits it to one call per
  // order id, and on a fresh stamp we refresh the badge immediately rather
  // than waiting for the 30s poll. Non-admins are skipped entirely.
  const queryClient = useQueryClient();
  const seenMarkedForRef = useRef<string | null>(null);
  useEffect(() => {
    const id = orderQuery.data?.id;
    if (!id || !isAdmin || seenMarkedForRef.current === id) return;
    seenMarkedForRef.current = id;
    ordersService
      .markSeen(id)
      .then((res) => {
        if (res.seen) {
          queryClient.invalidateQueries({
            queryKey: dashboardKeys.adminSidebarBadges(),
          });
        }
      })
      .catch(() => {
        // Non-critical — the badge's 30s poll reconciles regardless.
        seenMarkedForRef.current = null;
      });
  }, [orderQuery.data?.id, isAdmin, queryClient]);

  // A child's request view is read once (no poll, no focus refetch) while
  // its order is polled: when the charge moves under it (a transfer
  // refused, a price set from another screen), read the view again so the
  // request card and the price dialog follow the banner.
  const childChargeVersion =
    childOrderId && orderQuery.data ? feeVersion(orderQuery.data) : null;
  const seenChargeRef = useRef<ChargeVersionRef | null>(null);
  useEffect(() => {
    if (!childOrderId || childChargeVersion === null) return;
    const next = { id: childOrderId, version: childChargeVersion };
    if (chargeVersionMoved(seenChargeRef.current, next)) {
      void queryClient.invalidateQueries({
        queryKey: supplementalOrderKeys.detail(childOrderId),
      });
    }
    seenChargeRef.current = next;
  }, [childOrderId, childChargeVersion, queryClient]);

  // Links to a case's supplemental requests (orders list, request card)
  // land before the order has loaded, so the browser finds no target:
  // scroll once the section is on the page.
  const loadedOrderId = orderQuery.data?.id;
  useEffect(() => {
    if (!loadedOrderId) return;
    if (window.location.hash !== `#${SUPPLEMENTAL_REQUESTS_ANCHOR}`) return;
    document
      .getElementById(SUPPLEMENTAL_REQUESTS_ANCHOR)
      ?.scrollIntoView({ block: 'start' });
  }, [loadedOrderId]);

  // ── Admin / designer: download ALL files + data as one ZIP ──────────
  // Fetches the archive as a blob through the authed apiClient (a plain
  // <a href> can't carry the Bearer token), then triggers a browser
  // save. State guards against a double-click while a large CBCT order
  // is still streaming.
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadingSheet, setDownloadingSheet] = useState(false);
  // Fiche commande seule (PDF): donnees + plan approuve. Contrairement au
  // ZIP labo, le dentiste proprietaire y a droit — le backend refuse les
  // commandes d'autrui.
  const handleDownloadSheet = async () => {
    const current = orderQuery.data;
    if (!current || downloadingSheet) return;
    setDownloadingSheet(true);
    const pendingToast = toast.loading(t('orderDetail.sheet.preparing'));
    try {
      const blob = await ordersService.downloadOrderSheet(current.id, lang);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${lang === 'en' ? 'ORDER SHEET' : 'FICHE COMMANDE'} - ${current.orderCode}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success(t('orderDetail.sheet.success'), { id: pendingToast });
    } catch {
      toast.error(t('orderDetail.sheet.error'), { id: pendingToast });
    } finally {
      setDownloadingSheet(false);
    }
  };
  const handleDownloadAllZip = async () => {
    const current = orderQuery.data;
    if (!current || downloadingZip) return;
    setDownloadingZip(true);
    const pendingToast = toast.loading(t('orderDetail.downloadAll.preparing'));
    try {
      // Swap the static "preparing" label for live received-bytes as soon
      // as the stream starts, so a multi-hundred-MB CBCT export visibly
      // progresses instead of looking stuck. Throttled to whole MB so the
      // toast doesn't re-render on every chunk.
      let lastShownMb = -1;
      const blob = await ordersService.downloadAllZip(current.id, (loaded) => {
        const mb = Math.floor(loaded / (1024 * 1024));
        if (mb <= lastShownMb) return;
        lastShownMb = mb;
        toast.loading(
          t('orderDetail.downloadAll.downloading', {
            size: formatBytes(loaded),
          }),
          { id: pendingToast },
        );
      }, lang);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      const safeCode = (current.orderCode || current.id).replace(
        /[^\w.-]+/g,
        '_',
      );
      link.download = `order-${safeCode}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success(t('orderDetail.downloadAll.success'), { id: pendingToast });
    } catch (error) {
      toast.error(extractApiErrorMessage(error), { id: pendingToast });
    } finally {
      setDownloadingZip(false);
    }
  };

  const quotable = orderQuery.data ? isQuotable(orderQuery.data) : false;
  const workflowTabs = orderQuery.data
    ? visibleWorkflowTabs({
        order: orderQuery.data,
        reviewStatus: requestView?.request.reviewStatus,
        quotable,
        isPlanner: isAdmin || user?.role === UserRole.DESIGNER,
        hasQuotation: !!quotationQuery.data,
      })
    : NO_WORKFLOW_TABS;

  const defaultTab = useMemo<OrderDetailTab>(() => {
    if (!orderQuery.data) return 'order';
    return computeDefaultTab({
      status: orderQuery.data.status,
      isChild: isSupplementalOrder(orderQuery.data),
      hasTreatmentPlans: (orderQuery.data.treatmentPlansCount ?? 0) > 0,
      hasQuotation: !!quotationQuery.data,
    });
  }, [
    orderQuery.data,
    quotationQuery.data,
  ]);

  const { treatmentPlans: showsTreatmentPlans, quote: showsQuote } = workflowTabs;
  const initialTab = useMemo<OrderDetailTab>(() => {
    if (!orderQuery.data) return 'order';
    return resolveRequestedTab({
      requestedTab,
      defaultTab,
      visible: { treatmentPlans: showsTreatmentPlans, quote: showsQuote },
    });
  }, [defaultTab, orderQuery.data, requestedTab, showsQuote, showsTreatmentPlans]);

  useEffect(() => {
    const orderId = orderQuery.data?.id;
    if (!orderId || !tabsReady) return;

    const initKey = `${orderId}:${requestedTab ?? 'default'}`;
    if (initializedOrderIdRef.current === initKey) return;

    initializedOrderIdRef.current = initKey;
    setActiveTab(initialTab);
    setMountedTabs(new Set([initialTab]));
  }, [initialTab, orderQuery.data?.id, requestedTab, tabsReady]);

  useEffect(() => {
    setMountedTabs((current) => {
      if (current.has(activeTab)) return current;
      const next = new Set(current);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  const handleTabChange = (value: string) => {
    const nextTab = parseOrderDetailTab(value);
    if (!nextTab) return;

    setActiveTab(nextTab);
    setMountedTabs((current) => new Set([...current, nextTab]));

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set('tab', nextTab);
    router.replace(`${pathname}?${nextParams.toString()}`, { scroll: false });
  };

  // Legacy per-tooth IPR map for the read-only odontogram. Memoized —
  // this used to be built inline in JSX, so EVERY page render (tab
  // switches, dialog toggles, query settles) re-filtered the instruction
  // list, built a fresh Map and broke the odontogram's memo boundary.
  const orderToothInstructions = orderQuery.data?.toothInstructions;
  const legacyIprValues = useMemo(() => {
    const instructions = orderToothInstructions ?? [];
    return new Map(
      instructions
        .filter(
          (i) =>
            i.type === 'ipr_value' && !!i.value && i.value.trim().length > 0,
        )
        .map((i) => [i.toothNumber, i.value as string]),
    );
  }, [orderToothInstructions]);

  if (orderQuery.isLoading) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-4 p-4 lg:p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (orderQuery.error || !orderQuery.data) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-4 p-4 lg:p-6">
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
            <p className="font-medium text-red-600">
              {t('orderDetail.orderNotFound')}
            </p>
            <Button asChild variant="outline">
              <Link href={returnHref}>{t('orderDetail.backToOrders')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const order = orderQuery.data;
  const patient = patientQuery.data;
  const isChild = isSupplementalOrder(order);
  const canManage = isAdmin || isDentist;
  // Once the treatment fee is paid, a non-admin (the owning doctor) can no
  // longer edit or delete the order — mirrors the backend guard. Admins
  // keep full control.
  const paidLocked = !!order.treatmentFeePaidAt && !isAdmin;
  // The practitioner's own draft while his account is dormant.
  const dormantDraft = order.status === OrderStatus.DRAFT && !ordering.canOrder;
  const { canEdit: canEditOrder, canDelete: canDeleteOrder } = headerActions({
    isChild,
    permissions: requestView?.permissions,
    canManage,
    paidLocked,
  });
  // A child without a returnTo goes back to its case, not to the list.
  const backToCase = isChild && !explicitReturnHref && !!order.parentOrderId;
  const backHref = backToCase ? buildParentCaseHref(order) : returnHref;
  const hasTreatmentPlans = (order.treatmentPlansCount ?? 0) > 0;
  const handleDelete = () => {
    // A child draft is withdrawn through its request, which logs it on
    // the case and frees its kind; the generic delete refuses children.
    if (isSupplementalOrder(order) && order.parentOrderId) {
      deleteSupplemental.mutate(
        {
          requestId: order.id,
          parentOrderId: order.parentOrderId,
          patientId: order.patientId,
        },
        { onSuccess: () => router.push(buildSupplementalRequestsHref(order)) },
      );
      return;
    }
    deleteOrder.mutate(order.id, {
      onSuccess: () => router.push(returnHref),
    });
  };
  const visibleTabCount =
    2 + Number(showsTreatmentPlans) + Number(showsQuote);
  // Three tabs share one line on a phone too: a lone tab on a second line
  // read as something else, and pushed the plan down.
  const tabListColumns =
    visibleTabCount === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : visibleTabCount === 3
        ? 'grid-cols-[minmax(0,5fr)_minmax(0,7fr)_minmax(0,6fr)] sm:grid-cols-3'
        : 'grid-cols-2';

  // Extractions summary — the doctor marks teeth for extraction on the
  // odontogram (tooth instructions of type 'extract'); `order.extractions`
  // is only the free-text note. Combine the flagged FDI teeth (sorted) with
  // the note so the résumé reflects what was actually selected, not just the
  // optional comment. Mirrors the wizard's ReviewStep summary.
  const extractionTeeth = (order.toothInstructions ?? [])
    .filter((i) => i.type === 'extract')
    .map((i) => i.toothNumber)
    .sort((a, b) => a - b);
  const extractionsSummary =
    [extractionTeeth.join(', '), (order.extractions ?? '').trim()]
      .filter(Boolean)
      .join(' · ') || undefined;
  // The « Supplément CBCT » line: one figure per waiver (lib/orders/cbct-figure).
  const cbctFigure = cbctMetadataFigure(order);

  // ── View-page section layout ────────────────────────────────────────────
  // Mirrors the order-creation wizard but flattened into a single scrollable
  // page (no step navigation). Order of sections mirrors the wizard:
  //   1. Patient information
  //   2. Patient images
  //   3. Radiography & STL scans
  //   4. Treatment plan
  //   5. Movement & tooth-level instructions  (Odontogram first, then mechanics)
  // Each is a borderless card with a coloured icon + clear heading.

  return (
    // Bottom room at every width: the doctor's support bubble floats there
    // (16 px, or 24 px from md, + 56 px + the safe area), over the end of
    // the last card.
    <div className="@container/main flex flex-1 flex-col gap-6 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:p-6 lg:pb-[calc(6rem+env(safe-area-inset-bottom))]">
      {/* ─── Sticky-ish header with the order code, status, and actions ─── */}
      <header className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="min-w-0">
          <Button asChild variant="ghost" size="sm" className="mb-1 px-0">
            <Link href={backHref}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {backToCase
                ? t('orderDetail.backToParentCase')
                : t('orderDetail.backToList')}
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 break-all text-xl font-semibold tracking-tight sm:text-2xl">
              {order.orderCode}
            </h1>
            <OrderStatusBadge status={order.status} />
            <OrderKindBadge order={order} />
            {/* Admin manual override — small, low-visual-weight chip
                tucked next to the status badge so it doesn't compete
                with the doctor-facing actions. Backend re-enforces
                the role check; hiding the trigger is affordance only. */}
            {isAdmin && (
              <OrderStatusChangeDialog
                orderId={order.id}
                orderCode={order.orderCode}
                currentStatus={order.status}
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {t('orderDetail.changeStatus')}
                  </Button>
                }
              />
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t('orderDetail.createdOn')}{' '}
            {format(new Date(order.createdAt), dateFmt(lang), { locale: dateLocale(lang) })}
            {order.submittedAt
              ? ` · ${t('orderDetail.submittedOn')} ${format(new Date(order.submittedAt), dateFmt(lang), { locale: dateLocale(lang) })}`
              : ''}
          </p>
        </div>
        <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-none sm:flex sm:flex-wrap sm:justify-end">
          {/* Fiche commande (PDF) — pour TOUS les roles, y compris le
              dentiste: c'est sa commande et le plan qu'il a approuve. */}
          <Button
            type="button"
            variant="outline"
            onClick={handleDownloadSheet}
            disabled={downloadingSheet}
            className="h-10 w-full justify-center sm:w-auto"
          >
            {downloadingSheet ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FileText className="mr-2 h-4 w-4" />
            )}
            {t('orderDetail.sheet.label')}
          </Button>
          {/* Admin / designer bulk export — pulls EVERY order file plus
              an order-data.json into a single ZIP. Hidden from doctors:
              the backend also rejects them (planner-only RBAC). */}
          {(isAdmin || user?.role === UserRole.DESIGNER) && (
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadAllZip}
              disabled={downloadingZip}
              className="h-10 w-full justify-center sm:w-auto"
            >
              {downloadingZip ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileArchive className="mr-2 h-4 w-4" />
              )}
              {t('orderDetail.downloadAll.label')}
            </Button>
          )}
          {canEditOrder && (
            <Button asChild>
              <Link
                href={buildOrderEditHref(order)}
                className="h-10 w-full justify-center sm:w-auto"
                // The draft stays editable; the notice below says why it
                // cannot be submitted yet.
                aria-describedby={dormantDraft ? DORMANT_DRAFT_NOTE_ID : undefined}
              >
                <Edit className="mr-2 h-4 w-4" />
                {t('common.edit')}
              </Link>
            </Button>
          )}
          {canDeleteOrder && (
            <OrderDeleteAction
              title={
                isChild
                  ? t('orderDetail.deleteSupplementalTitle')
                  : t('orderDetail.delete') + ' ?'
              }
              description={
                isChild
                  ? t('orderDetail.deleteSupplementalDescription')
                  : t('orderDetail.deleteDescription')
              }
              actionLabel={t('common.delete')}
              cancelLabel={t('common.cancel')}
              icon={<Trash2 className="mr-2 h-4 w-4" />}
              disabled={deleteOrder.isPending || deleteSupplemental.isPending}
              onConfirm={handleDelete}
            />
          )}
          {/* Permanent deletion is trash-first: it lives in the orders
              trash view (admin), never on a live order's page. */}
        </div>
      </header>

      {dormantDraft ? <DormantDraftNotice /> : null}

      {/* A case lists its supplemental requests (and offers a new one);
          a child shows its own request in the details tab instead. */}
      {isChild ? null : (
        <div id={SUPPLEMENTAL_REQUESTS_ANCHOR} className="scroll-mt-24 empty:hidden">
          <SupplementalOrdersPanel parentOrderId={order.id} />
        </div>
      )}

      {/* ─── Charge gate banner ────────────────────────────────────────────
          What the order charges, read from GET …/treatment-fee/due: the
          case's treatment fee (+ CBCT), or a paid child's supplemental
          charge. The doctor sees the pay CTA; the admin records cash /
          transfer collection, and sets a child's missing price. Paying
          stamps `treatmentFeePaidAt`, which unlocks treatment-plan creation
          on a case and production on a child. Above the tabs, so it shows
          on every tab. */}
      <TreatmentFeeGateBanner
        order={order}
        canActAsAdmin={isAdmin}
        canActAsDoctor={isDentist}
        isChild={isChild}
        supplementalView={requestView}
      />

      {/* ─── Tab visibility + default selection ─────────────────────────────
            Doctors only see what's been created — no empty Quote tab on a
            brand-new order. Admins/designers ALWAYS see both tabs because
            they need an entry-point to create the first plan / first quote.

            Default tab priority (mirrors what's "live" in the order):
              1. Quote exists                       → 'quote'
              2. At least one treatment plan exists → 'treatment-plans'
              3. Otherwise                          → 'order'
            Computed from order.status as a synchronous fallback so the tab
            picks correctly even before the /quotations/order/:id query
            settles — the status itself encodes the lifecycle.

            "Needs attention" dot on a tab:
              • Doctor side: status awaits THEIR action
                  - plan.status === 'ready'         → review treatment plan
                  - quote.status === 'sent'         → approve / reject quote
              • Admin / designer side: doctor reacted recently
                  - plan.status approved / rejected
                  - quote.status approved / rejected

            Heavy tabs are lazy-mounted the first time they are opened, then
            kept mounted while switching tabs. This avoids loading treatment
            viewers / chat / quote forms while the user is only reading the
            order summary. */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
      >
        <div className="w-full rounded-xl border bg-muted/50 p-1.5 shadow-sm">
          <TabsList
            className={`grid !h-auto w-full items-stretch gap-1 bg-transparent p-0 ${tabListColumns}`}
          >
            <TabsTrigger value="order" className={ORDER_DETAIL_TAB_TRIGGER_CLASS}>
              <span className={ORDER_DETAIL_TAB_ICON_CLASS}>
                <ListChecks aria-hidden="true" className="size-4" />
              </span>
              <span className={ORDER_DETAIL_TAB_LABEL_CLASS}>
                {t('orderDetail.tabs.details')}
              </span>
            </TabsTrigger>
            {showsTreatmentPlans && (
              <TabsTrigger
                value="treatment-plans"
                className={ORDER_DETAIL_TAB_TRIGGER_CLASS}
              >
                <span className={ORDER_DETAIL_TAB_ICON_CLASS}>
                  <Sparkles aria-hidden="true" className="size-4" />
                </span>
                <span className={ORDER_DETAIL_TAB_LABEL_CLASS}>
                  {t('orderDetail.tabs.treatmentPlan')}
                </span>
                {hasTreatmentPlans && (
                  // « 1 » says nothing on a phone, where the room is short.
                  <span
                    className={`shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary tabular-nums ${
                      (order.treatmentPlansCount ?? 0) > 1 ? '' : 'max-sm:hidden'
                    }`}
                  >
                    {order.treatmentPlansCount}
                  </span>
                )}
                {needsTreatmentAttention({
                  role: user?.role,
                  latestPlanStatus: order.latestPlanStatus,
                  requestClosed: isClosedSupplementalRequest(order),
                }) && <AttentionDot />}
              </TabsTrigger>
            )}
            {showsQuote && (
              <TabsTrigger
                value="quote"
                className={ORDER_DETAIL_TAB_TRIGGER_CLASS}
              >
                <span className={ORDER_DETAIL_TAB_ICON_CLASS}>
                  <FileText aria-hidden="true" className="size-4" />
                </span>
                <span className={ORDER_DETAIL_TAB_LABEL_CLASS}>
                  {t('orderDetail.tabs.quote')}
                </span>
                {needsQuoteAttention({
                  role: user?.role,
                  status: quotationQuery.data?.status,
                }) && <AttentionDot />}
              </TabsTrigger>
            )}
            <TabsTrigger
              value="history"
              className={ORDER_DETAIL_TAB_TRIGGER_CLASS}
            >
              <span className={ORDER_DETAIL_TAB_ICON_CLASS}>
                <History aria-hidden="true" className="size-4" />
              </span>
              <span className={ORDER_DETAIL_TAB_LABEL_CLASS}>
                {t('orderDetail.tabs.history')}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent
          value="order"
          forceMount
          className="space-y-6 data-[state=inactive]:hidden"
        >
          {!mountedTabs.has('order') ? null : isChild ? (
            <SupplementalChildDetails order={order} patient={patient} />
          ) : (
            <>
      {/* ─── 1 · Patient information ──────────────────────────────────── */}
      <PatientSection order={order} patient={patient} />

      {/* ─── 2 · Patient images ───────────────────────────────────────── */}
      <Section icon={Camera} title={t('orderDetail.sections.patientImages')}>
        <ClinicalOrderFiles
          orderId={order.id}
          readOnly
          section="patient-images"
        />
      </Section>

      {/* ─── 3 · Radiography & STL scans ──────────────────────────────── */}
      <Section icon={ScanLine} title={t('orderDetail.sections.radiographyScans')}>
        <ClinicalOrderFiles
          orderId={order.id}
          readOnly
          section="radiography-stl"
          cbctRequested={!!order.useCbctWithScans}
        />
      </Section>

      {/* ─── 4 · Treatment plan ───────────────────────────────────────── */}
      <Section icon={Target} title={t('orderDetail.sections.clinicalObjective')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Info label={t('orderForm.treatment.chiefComplaint')} value={formatChiefComplaint(order.chiefComplaint, t)} wide />
          <Info label={t('orderForm.steps.treatment')} value={order.treatmentPlan} wide />
          <Info label={t('orderForm.treatment.apRelationship')} value={order.apRelationship} />
        </div>
      </Section>

      {/* ─── 5 · Movement & tooth-level instructions ──────────────────── */}
      <Section
        icon={ListChecks}
        title={t('orderDetail.sections.toothLevel')}
      >
        <div className="space-y-8">
          {/* Odontogram FIRST — same as in the wizard's step 5. We pass
              the planner-added IPR map so the read-only view also shows
              purple bars between teeth where IPR is planned. The setter is
              omitted intentionally — the order page is view-only here;
              IPR editing lives in the treatment-plan review screen. */}
          <OdontogramSelector
            value={order.toothInstructions ?? EMPTY_INSTRUCTIONS}
            onChange={NOOP_TOOTH_CHANGE}
            disabled
            iprValues={legacyIprValues}
          />

          {/* Mechanics summary below the chart */}
          <div className="border-t pt-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Info label={t('orderDetail.movement.elastics')} value={order.elastics} wide />
              <Info label={t('orderDetail.movement.openBite')} value={order.openBite} />
              <Info label={t('orderDetail.movement.midline')} value={order.midline} />
              <Info label={t('orderDetail.movement.ipr')} value={order.ipr} />
              <Info label={t('orderDetail.movement.biteRamps')} value={order.biteRamps} />
              <Info
                label={t('orderDetail.movement.expansion')}
                value={order.expansion ?? t('orderDetail.movement.noExpansion')}
              />
              <Info label={t('orderDetail.movement.crossbite')} value={order.crossbite} />
              <Info label={t('orderDetail.movement.spaces')} value={order.spaces} wide />
              <Info label={t('orderDetail.movement.extractions')} value={extractionsSummary} wide />
            </div>
          </div>

          {(order.specialInstructions || order.additionalInstructions) && (
            <div className="border-t pt-6">
              <div className="grid gap-4">
                <Info
                  label={t('orderDetail.movement.specialInstructions')}
                  value={order.specialInstructions}
                  wide
                />
                <Info
                  label={t('orderDetail.movement.additionalNotes')}
                  value={order.additionalInstructions}
                  wide
                />
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* Aligners physically handed to the patient: summary (click to
          open the delivery log) and, for an admin or the owning dentist,
          recording a new batch. */}
      <Section icon={PackageCheck} title={t('alignerDeliveries.sectionTitle')}>
        <AlignerDeliveriesPanel orderId={order.id} />
      </Section>

      {/* Bottom meta block — small, low-priority info that used to be
          in a "Summary" sidebar but is more honest at the end.
          Manufacturing + Materials were dropped at the clinic's
          request: the lab handles fabrication + material choice
          internally, so surfacing them on the doctor-facing order
          was noise. CBCT + order code are the meaningful metadata. */}
      <Section icon={ClipboardCheck} title={t('orderDetail.sections.orderMetadata')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Info
            label={t('orderDetail.metadata.cbctRequested')}
            value={order.useCbctWithScans ? t('orderDetail.metadata.yes') : t('orderDetail.metadata.no')}
          />
          <Info
            label={t('orderDetail.metadata.orderCode')}
            value={order.orderCode}
          />
          {/* CBCT paid supplement — the price snapshotted on THIS order
              when CBCT was requested (config changes never reprice it),
              labelled with its basis: HT, except on a fee settled while
              prices were TTC (the server says which: cbctBasis). Waived by
              the Oralign gift: the gift's own TTC amount struck, the same
              figure as the gift card above — never a price to pay. */}
          {cbctFigure ? (
            <Info
              label={t(cbctFigure.basis === 'ttc' ? 'taxBasis.ttcLabel' : 'taxBasis.htLabel', {
                label: t('orderDetail.metadata.cbctSupplement'),
              })}
              value={formatPrice(cbctFigure.amount, cbctFigure.currency)}
            >
              {cbctFigure.waived ? (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <StruckAmount
                    value={formatPrice(cbctFigure.amount, cbctFigure.currency)}
                    className="text-muted-foreground"
                  />
                  <FreeBadge />
                </span>
              ) : null}
            </Info>
          ) : null}
          {/* CBCT delivery status, derived from the ZIP bundle files. */}
          {order.useCbctWithScans && (
            <Info
              label={t('orderDetail.metadata.cbctFiles')}
              value={t(`orderDetail.metadata.cbctStatus.${cbctFilesStatus(order.files ?? [])}`)}
            />
          )}
        </div>
      </Section>
            </>
          )}
        </TabsContent>

        {/* Treatment-plans tab — separate so the chat/timeline doesn't
            fight the patient record for visual real-estate. It mounts only
            after first open, then stays alive so the WebSocket connection
            isn't torn down when the doctor flips back to Order details.

            The "Action required — review this plan" message + approve /
            reject buttons live at the BOTTOM of this tab (rendered by
            TreatmentPlanReview's ApprovalActions card). No separate
            page-level footer — the action card is the message. */}
        <TabsContent
          value="treatment-plans"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {mountedTabs.has('treatment-plans') ? (
            <TreatmentPlansSection
              orderId={order.id}
              role={user?.role as UserRole}
              requestClosed={isClosedSupplementalRequest(order)}
            />
          ) : null}
        </TabsContent>

        {/* Quote tab — admin issues, doctor approves / rejects. Also
            lazy-mounted, so quotation forms don't block the order summary. */}
        <TabsContent
          value="quote"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {mountedTabs.has('quote') ? (
            <QuoteReview
              orderId={order.id}
              role={user?.role as UserRole}
              canCreate={quotable}
            />
          ) : null}
        </TabsContent>

        <TabsContent
          value="history"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {mountedTabs.has('history') ? (
            <OrderHistory orderId={order.id} />
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Tab visibility / default / attention helpers ─────────────────────────

/**
 * Order statuses that imply a quotation has already been issued. Used as
 * a synchronous fallback for the default-tab calculation so the page
 * doesn't have to wait for the /quotations/order/:id query to settle
 * before deciding which tab opens first.
 */
const POST_QUOTE_STATUSES = new Set<OrderStatus>([
  OrderStatus.QUOTATION_SENT,
  OrderStatus.PAYMENT_PLAN_SELECTED,
  OrderStatus.PAYMENT_PENDING,
  OrderStatus.PAYMENT_REVIEW,
  OrderStatus.PAID,
  OrderStatus.FABRICATION,
  OrderStatus.READY_TO_SHIP,
  OrderStatus.SHIPPED,
  OrderStatus.FINISHED,
]);

function parseOrderDetailTab(value: string | null): OrderDetailTab | null {
  // Bell notifications sent before 2026-12-17 link to ?tab=treatment.
  if (value === 'treatment') {
    return 'treatment-plans';
  }
  if (
    value === 'order' ||
    value === 'treatment-plans' ||
    value === 'quote' ||
    value === 'history'
  ) {
    return value;
  }
  return null;
}

function resolveRequestedTab(args: {
  requestedTab: OrderDetailTab | null;
  defaultTab: OrderDetailTab;
  visible: WorkflowTabs;
}): OrderDetailTab {
  if (!args.requestedTab) {
    return args.defaultTab;
  }
  if (args.requestedTab === 'order') {
    return 'order';
  }
  if (args.requestedTab === 'history') {
    return 'history';
  }
  if (args.requestedTab === 'treatment-plans' && args.visible.treatmentPlans) {
    return 'treatment-plans';
  }
  if (args.requestedTab === 'quote' && args.visible.quote) {
    return 'quote';
  }
  return args.defaultTab;
}

/** Whether the Treatment plan and Quote tabs are shown. */
interface WorkflowTabs {
  treatmentPlans: boolean;
  quote: boolean;
}

const NO_WORKFLOW_TABS: WorkflowTabs = { treatmentPlans: false, quote: false };

/**
 * Whether a quote may be started for the order (the backend's rule): a
 * case only. A child never gets a new quote: a paid request is priced at
 * its approval and paid from its banner (400 SUPPLEMENTAL_NOT_QUOTABLE);
 * an older child quote still shows its tab (`hasQuotation`).
 */
function isQuotable(order: Pick<DentalOrder, 'orderType'>): boolean {
  return !isSupplementalOrder(order);
}

/**
 * Planners get the empty tabs as entry points to start a plan or a quote;
 * everyone else only sees a tab with content. A child earns the plan entry
 * point once its request is approved, and only additional aligners are
 * ever planned; it never earns the quote entry point (see `isQuotable`).
 * An existing quote always shows its tab; a post-quote status stands in
 * for it on a case only (a paid child reaches fabrication without one).
 */
function visibleWorkflowTabs(args: {
  order: Pick<DentalOrder, 'orderType' | 'status' | 'treatmentPlansCount'>;
  reviewStatus: SupplementalReviewStatus | undefined;
  quotable: boolean;
  isPlanner: boolean;
  hasQuotation: boolean;
}): WorkflowTabs {
  const { order } = args;
  const child = isSupplementalOrder(order);
  const approved = args.reviewStatus === SupplementalReviewStatus.APPROVED;
  const canStartPlan =
    !child || (approved && order.orderType === OrderType.ADDITIONAL_ALIGNERS);
  return {
    treatmentPlans: showTreatmentTab({
      isPlanner: args.isPlanner && canStartPlan,
      hasTreatmentPlans: (order.treatmentPlansCount ?? 0) > 0,
    }),
    quote: showQuoteTab({
      isPlanner: args.isPlanner && args.quotable,
      hasQuotation: args.hasQuotation || (!child && POST_QUOTE_STATUSES.has(order.status)),
    }),
  };
}

/**
 * Edit / delete in the header. A case keeps its role rules (the paid lock
 * mirrors the backend); a child shows exactly what the server grants the
 * caller on its request, and nothing until that is known.
 */
function headerActions(args: {
  isChild: boolean;
  permissions: SupplementalPermissions | undefined;
  canManage: boolean;
  paidLocked: boolean;
}): { canEdit: boolean; canDelete: boolean } {
  if (args.isChild) {
    return {
      canEdit: !!args.permissions?.canEdit,
      canDelete: !!args.permissions?.canDelete,
    };
  }
  const allowed = args.canManage && !args.paidLocked;
  return { canEdit: allowed, canDelete: allowed };
}

/**
 * Pick the initial tab on first mount.
 * Priority: existing quote → existing treatment plan → order details.
 * `hasQuotation` lags by one render-tick on first paint (async query);
 * we compensate by also treating any post-quote OrderStatus as proof
 * that a quote exists — on a case only: a child reaches fabrication by
 * paying its charge, with no quote.
 */
function computeDefaultTab(args: {
  status: OrderStatus;
  isChild: boolean;
  hasTreatmentPlans: boolean;
  hasQuotation: boolean;
}): 'order' | 'treatment-plans' | 'quote' {
  if (args.hasQuotation || (!args.isChild && POST_QUOTE_STATUSES.has(args.status))) {
    return 'quote';
  }
  if (args.hasTreatmentPlans) {
    return 'treatment-plans';
  }
  return 'order';
}

/** Treatment-plans tab is shown for planners always, doctors only when content exists. */
function showTreatmentTab(args: {
  isPlanner: boolean;
  hasTreatmentPlans: boolean;
}): boolean {
  return args.isPlanner || args.hasTreatmentPlans;
}

/** Quote tab is shown for planners always, doctors only when a quote exists. */
function showQuoteTab(args: {
  isPlanner: boolean;
  hasQuotation: boolean;
}): boolean {
  return args.isPlanner || args.hasQuotation;
}

// The treatment tab's attention rule (needsTreatmentAttention) lives in
// lib/orders/closed-request.ts: a closed supplemental request never lights it.

/** The quote tab's attention rule (the same idea, for the quotation lifecycle). */
function needsQuoteAttention(args: {
  role: UserRole | undefined;
  status?: QuotationStatus;
}): boolean {
  if (!args.status) return false;
  if (args.role === UserRole.DENTIST) {
    return args.status === QuotationStatus.SENT;
  }
  if (
    args.role === UserRole.ADMIN ||
    args.role === UserRole.SUPER_ADMIN ||
    args.role === UserRole.DESIGNER
  ) {
    return (
      args.status === QuotationStatus.APPROVED ||
      args.status === QuotationStatus.REJECTED
    );
  }
  return false;
}

/**
 * Small pulsing dot rendered inside a TabsTrigger to signal "you have
 * something to look at here". Pulses primary so it pops without being
 * shouty like a destructive red would.
 */
const DORMANT_DRAFT_NOTE_ID = 'order-dormant-draft-note';

/**
 * A dormant practitioner's draft (spec §5, doctor inactivity): kept, and
 * still editable in the wizard, but it cannot be submitted until the
 * Oralign team reactivates the account (the server answers 403
 * ACCOUNT_DORMANT; the wizard disables its submit button with the same
 * words).
 */
function DormantDraftNotice() {
  const { t } = useT();
  return (
    <div
      id={DORMANT_DRAFT_NOTE_ID}
      role="note"
      className="flex items-start gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-900/50"
    >
      <Moon
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-slate-600 dark:text-slate-300"
      />
      <div className="min-w-0 space-y-1">
        <p className="font-medium text-slate-900 dark:text-slate-100">
          {t('accountActivity.wizard.blockedTitle')}
        </p>
        <p className="max-w-[68ch] leading-6 text-slate-700 dark:text-slate-300">
          {t('accountActivity.wizard.blockedSelf')}
        </p>
      </div>
    </div>
  );
}

function AttentionDot() {
  const { t } = useT();
  return (
    <span className="relative ml-1 flex h-2 w-2 shrink-0" aria-label={t('orderDetail.newActivity')}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
    </span>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Target;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card shadow-sm">
      <header className="flex items-center gap-3 border-b px-4 py-3 sm:px-6 sm:py-4">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="text-base font-semibold sm:text-lg">{title}</h2>
      </header>
      <div className="px-4 py-4 sm:px-6 sm:py-5">{children}</div>
    </section>
  );
}

function Info({
  label,
  value,
  wide,
  children,
}: {
  label: string;
  value?: string | null;
  wide?: boolean;
  /** Inline rich value (e.g. a struck price + badge); wins over `value`. */
  children?: ReactNode;
}) {
  return (
    <div className={wide ? 'sm:col-span-2 lg:col-span-3' : undefined}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-foreground">
        {children ?? (value && value.trim().length > 0 ? value : '—')}
      </p>
    </div>
  );
}

/** Patient record of the order, the first section of the details tab. */
function PatientSection({
  order,
  patient,
}: {
  order: DentalOrder;
  patient: Patient | undefined;
}) {
  const { t, lang } = useT();
  return (
    <Section icon={UserRound} title={t('orderDetail.patientCard.title')}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Info label={t('orderForm.patient.pickerLabel')} value={order.patient?.fullName} />
        <Info label={t('orderDetail.patientCard.dentist')} value={order.doctor?.fullName} />
        <Info label={t('orderDetail.patientCard.stage')} value={patientStageLabel(order.patientStage, t)} />
        <Info label={t('orderDetail.patientCard.sex')} value={genderLabel(patient?.gender, t)} />
        <Info label={t('orderDetail.patientCard.dob')} value={formatBirthDate(patient?.dateOfBirth, lang)} />
        <Info label={t('orderForm.patient.age')} value={ageFromDob(patient?.dateOfBirth, t)} />
        <Info label={t('orderDetail.patientCard.email')} value={order.patient?.email} />
        <Info label={t('orderDetail.patientCard.phone')} value={order.patient?.phone} />
        <Info label={t('orderDetail.patientCard.arch')} value={archLabel(order.archTreatment, t)} />
        {patient?.address && (
          <Info label={t('orderDetail.patientCard.address')} value={patient.address} wide />
        )}
        {patient?.notes && (
          <Info label={t('orderDetail.patientCard.notes')} value={patient.notes} wide />
        )}
      </div>
    </Section>
  );
}

/**
 * Details tab of a supplemental child: the doctor's request first (its
 * summary, review and conversion live in the request card), then the
 * patient, the files sent with the request and its deliveries. The
 * initial-order sections (clinical objective, odontogram, CBCT, fee) do
 * not apply to a child.
 */
function SupplementalChildDetails({
  order,
  patient,
}: {
  order: DentalOrder;
  patient: Patient | undefined;
}) {
  const { t } = useT();
  const files = useOrderFiles(order.id).data ?? [];
  const photoSections = requestPhotoSections(order.orderType, files);
  const alignerNumbers = useSupplementalOrder(order.id).data?.request.defectiveAligners ?? [];
  return (
    <>
      <SupplementalRequestCard requestId={order.id} />
      <PatientSection order={order} patient={patient} />
      {photoSections.length > 0 && (
        <Section icon={Camera} title={t('supplemental.steps.photos.title')}>
          <RequestPhotos
            orderId={order.id}
            readOnly
            sections={photoSections}
            alignerNumbers={alignerNumbers}
          />
        </Section>
      )}
      <Section icon={ScanLine} title={t('orderDetail.sections.radiographyScans')}>
        <ClinicalOrderFiles orderId={order.id} readOnly section="radiography-stl" />
      </Section>
      <Section icon={PackageCheck} title={t('alignerDeliveries.sectionTitle')}>
        <AlignerDeliveriesPanel orderId={order.id} />
      </Section>
    </>
  );
}

// ─── Patient demographic helpers ───────────────────────────────────────────

type TFn = (path: string, vars?: Record<string, string | number>) => string;

const PATIENT_STAGE_KEYS: Record<string, string> = {
  initial: 'orderForm.patient.stageInitial',
  refinement: 'orderForm.patient.stageRefinement',
  retainer: 'orderForm.patient.stageRetainer',
};

/** The stored enum value shown in words ("Finition"), never raw. */
function patientStageLabel(stage: string | null | undefined, t: TFn): string | undefined {
  if (!stage) return undefined;
  const key = PATIENT_STAGE_KEYS[stage];
  return key ? t(key) : stage;
}

const ARCH_KEYS = new Set(['both', 'upper', 'lower']);

function archLabel(arch: string | null | undefined, t: TFn): string | undefined {
  if (!arch) return undefined;
  return ARCH_KEYS.has(arch) ? t(`supplemental.options.archTreatment.${arch}`) : arch;
}

function genderLabel(gender: string | null | undefined, t: TFn): string | undefined {
  switch (gender) {
    case Gender.MALE:
      return t('orderDetail.gender.male');
    case Gender.FEMALE:
      return t('orderDetail.gender.female');
    case Gender.OTHER:
      return t('orderDetail.gender.other');
    default:
      return undefined;
  }
}

function formatBirthDate(dob: string | null | undefined, lang: 'en' | 'fr'): string | undefined {
  if (!dob) return undefined;
  const date = new Date(dob);
  if (Number.isNaN(date.getTime())) return undefined;
  return format(date, dateFmt(lang), { locale: dateLocale(lang) });
}

/**
 * Compute the patient's age from their date of birth.
 * Returns "32 yrs" for adults, "2 yrs 4 mo" for toddlers (treatment-planning
 * for paediatric / growing patients hinges on this granularity).
 */
function ageFromDob(dob: string | null | undefined, t: TFn): string | undefined {
  if (!dob) return undefined;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return undefined;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return undefined;
  if (years < 5) {
    const yrLabel = years === 1 ? t('orderDetail.age.yr') : t('orderDetail.age.yrs');
    return `${years} ${yrLabel}${months > 0 ? ` ${months} ${t('orderDetail.age.mo')}` : ''}`;
  }
  return `${years} ${t('orderDetail.age.yrs')}`;
}

// ─── Treatment plans list + review ─────────────────────────────────────────

/** Plan pills and create buttons: 44 px tall on phones, the compact sm size from sm: up. */
const PLAN_TAB_TAP = 'h-11 sm:h-7 pointer-coarse:h-12';

function TreatmentPlansSection({
  orderId,
  role,
  requestClosed,
}: {
  orderId: string;
  role: UserRole;
  /** A supplemental request an admin closed: no plan can be created. */
  requestClosed: boolean;
}) {
  const plansQuery = useTreatmentPlansByOrder(orderId);
  const create = useCreateTreatmentPlan();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { t } = useT();

  // Order-scoped socket: keeps the plan list in sync (admin creating a
  // new plan → doctor sees it appear without a refresh) AND drives the
  // conversation's live indicator. Mounted once per order, so it
  // survives plan-tab switches and is alive even when zero plans exist.
  const { connected: socketConnected } = useTreatmentChatSocket(orderId);

  const plans = plansQuery.data ?? [];
  const activeId = selectedId ?? plans[0]?.id ?? null;
  const isPlanner =
    role === UserRole.ADMIN ||
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.DESIGNER;
  // The API refuses a new plan on a closed request (409): no button for it.
  const canCreate = isPlanner && !requestClosed;

  if (plansQuery.isLoading) {
    return (
      <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
        {t('orderDetail.plans.loading')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* One plan and nothing to create: its card right below already gives
          its name and status, a single button would only repeat them. */}
      {(plans.length > 1 || (plans.length === 1 && canCreate)) && (
        <div className="flex flex-wrap items-center gap-2">
          {plans.map((p) => (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant={activeId === p.id ? 'default' : 'outline'}
              onClick={() => setSelectedId(p.id)}
              className={`${PLAN_TAB_TAP} max-w-full gap-2`}
            >
              {/* A long plan name gives way on a phone, never the status. */}
              <span className="min-w-0 truncate" title={p.name}>
                {p.name}
              </span>
              {/* The plan header's words (« Prêt pour examen »), not the raw enum. */}
              <span className="shrink-0 rounded-full bg-background/30 px-1.5 py-0.5 text-[10px]">
                {t(planStatusLabelKey(p.status))}
              </span>
            </Button>
          ))}
          {canCreate && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => create.mutate({ orderId })}
              disabled={create.isPending}
              className={`${PLAN_TAB_TAP} gap-2`}
            >
              <Plus className="h-4 w-4" />
              {t('orderDetail.plans.newPlan')}
            </Button>
          )}
        </div>
      )}
      {plans.length === 0 ? (
        <div className="rounded-md border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          {requestClosed
            ? t('treatmentReview.closedRequest.refusals.create')
            : t('orderDetail.plans.empty')}
          {canCreate && (
            <div className="mt-3">
              <Button
                type="button"
                size="sm"
                onClick={() => create.mutate({ orderId })}
                disabled={create.isPending}
                className={`${PLAN_TAB_TAP} gap-2`}
              >
                <Plus className="h-4 w-4" />
                {t('orderDetail.plans.createFirst')}
              </Button>
            </div>
          )}
        </div>
      ) : activeId ? (
        <TreatmentPlanReview
          treatmentPlanId={activeId}
          role={role}
          socketConnected={socketConnected}
          onPlanCreated={setSelectedId}
          requestClosed={requestClosed}
        />
      ) : null}
    </div>
  );
}

function OrderDeleteAction({
  title,
  description,
  actionLabel,
  cancelLabel,
  icon,
  disabled,
  destructive,
  onConfirm,
}: {
  title: string;
  description: string;
  actionLabel: string;
  cancelLabel: string;
  icon: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant={destructive ? 'destructive' : 'outline'}
          disabled={disabled}
          className="h-10 w-full justify-center sm:w-auto"
        >
          {icon}
          {actionLabel}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
          >
            {actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * The latest charge view cached for the order under any fee version: while
 * a new version loads (the order just moved: a payment, a declaration, a
 * price), the banner keeps the state it showed instead of blinking out.
 */
function lastKnownChargeDue(
  queryClient: QueryClient,
  orderId: string,
): OrderChargeView | undefined {
  let latest: OrderChargeView | undefined;
  let latestAt = -1;
  for (const [key, data] of queryClient.getQueriesData<OrderChargeView>({
    queryKey: orderKeys.chargeDue(orderId),
  })) {
    const updatedAt = queryClient.getQueryState(key)?.dataUpdatedAt ?? 0;
    if (data && data.orderId === orderId && updatedAt > latestAt) {
      latest = data;
      latestAt = updatedAt;
    }
  }
  return latest;
}

/**
 * Charge gate banner: the case's treatment fee (+ CBCT), or a paid
 * supplemental request's charge on a child.
 *
 * Which banner shows comes from GET …/treatment-fee/due
 * (useOrderChargeDue → chargeBannerState), never from a figure of the
 * client's own:
 *  • Nothing on a draft, when nothing is due (none: a fee of 0 without
 *    CBCT, a child not approved as chargeable, an abandoned child), on a
 *    child paid through its quote (quoted), and for a role that cannot
 *    read the due (designer).
 *  • The welcome gift waived the fees → the gift card.
 *  • A child without a price (needs_amount) → an admin sets it (amber,
 *    « Définir le montant »); the practitioner reads that the lab sets it.
 *  • Paid → green confirmation card.
 *  • A transfer waiting on the lab (« Reçu envoyé » / « En cours de
 *    vérification ») → blue card: the doctor views, replaces or withdraws
 *    the receipt; an admin reviews and confirms it.
 *  • A refused transfer → red card with the lab's reason (« Motif : … »):
 *    the doctor sends a new receipt or pays another way.
 *  • Otherwise (payable) → amber card with the pay action: the amount is
 *    the server's due, TTC (the stamp is added in the dialog).
 *
 * The doctor's receipt is read through the authenticated stream
 * (ReceiptViewerDialog); the order refetches every 30 s while the
 * transfer waits (useOrder), so the lab's decision shows without a reload.
 */
function TreatmentFeeGateBanner({
  order,
  canActAsAdmin,
  canActAsDoctor,
  isChild,
  supplementalView,
}: {
  order: DentalOrder;
  canActAsAdmin: boolean;
  canActAsDoctor: boolean;
  isChild: boolean;
  /** A child's request view: its permissions, and what the price dialog needs. */
  supplementalView: SupplementalOrderView | undefined;
}) {
  const isSubmitted = order.status !== OrderStatus.DRAFT;
  // Owner dentist and admins read the due (404 for anyone else).
  const dueQuery = useOrderChargeDue(
    order,
    isSubmitted && !order.welcomeGift && (canActAsAdmin || canActAsDoctor),
  );
  const queryClient = useQueryClient();
  const due = dueQuery.data ?? lastKnownChargeDue(queryClient, order.id);
  // The pay dialog, remounted per opening (`seq`) so its mode and its
  // first method seed fresh state: a first payment, a new receipt for a
  // transfer still waiting (replace), or a payment after a refusal.
  const [payDialog, setPayDialog] = useState<{
    mode: FeeDialogMode;
    method?: MethodKey;
    seq: number;
  } | null>(null);
  const openPay = (mode: FeeDialogMode, method?: MethodKey) =>
    setPayDialog((current) => ({ mode, method, seq: (current?.seq ?? 0) + 1 }));
  // The admin's receipt-review modal (view the proof → Confirm in it).
  const [receiptOpen, setReceiptOpen] = useState(false);
  // The doctor's read-only receipt viewer and the withdraw confirmation.
  const [viewerOpen, setViewerOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  // A child's price (admin, needs_amount).
  const [chargeOpen, setChargeOpen] = useState(false);
  const withdraw = useWithdrawTreatmentFeeProof();
  const { t, lang } = useT();

  // Welcome gift: the fees were waived at submit — nothing to
  // pay, for the doctor and the admin alike. Takes precedence over every
  // state below (above all the amber "awaiting payment" one) and does
  // not depend on the live fee: the amounts are the order's snapshot.
  if (order.welcomeGift) {
    return <WelcomeGiftDetailCard gift={order.welcomeGift} />;
  }

  const state = chargeBannerState(due, isChild, supplementalView?.permissions);
  if (!isSubmitted || state === 'hidden') return null;

  const currency = due?.currency ?? 'TND';
  // What the payment settles, TTC (the server's due: live while payable,
  // the stored figure once declared or paid).
  const dueTtc = due?.due ?? 0;
  const kindKey = orderKindLabelKey(order);
  const kind = kindKey ? t(kindKey) : '';
  // The due decides (pay / refused), for the owner or an admin, on a case
  // and a child alike: never the child's cached request view, which is not
  // refetched when the charge moves (charge-banner-state.ts).
  const canPay = chargeBannerCanPay(state, { canActAsAdmin, canActAsDoctor });
  // Phone-sized targets (48 px under a finger), compact from sm up.
  const bannerButton = 'h-11 w-full justify-center sm:h-8 sm:w-auto pointer-coarse:h-12';

  if (state === 'set_amount' || state === 'waiting_amount') {
    // Only a child: approved as chargeable, its price not set yet.
    if (state === 'waiting_amount') {
      return (
        <Card className="border-border bg-muted/40">
          <CardContent className="space-y-1 p-4">
            <p className="text-sm font-semibold">{t('supplemental.gate.setAmountTitle', { kind })}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('supplemental.charge.waitingAmount')}
            </p>
          </CardContent>
        </Card>
      );
    }
    return (
      <>
        <Card className="border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                {t('supplemental.gate.setAmountTitle', { kind })}
              </p>
              <p className="text-xs leading-relaxed text-amber-800/80 dark:text-amber-200/80">
                {t('supplemental.gate.setAmountHint')}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              className={`${bannerButton} bg-amber-600 hover:bg-amber-700`}
              onClick={() => setChargeOpen(true)}
            >
              {t('supplemental.gate.setAmount')}
            </Button>
          </CardContent>
        </Card>
        {supplementalView ? (
          <SupplementalChargeDialog
            view={supplementalView}
            open={chargeOpen}
            onOpenChange={setChargeOpen}
          />
        ) : null}
      </>
    );
  }

  const isPaid = state === 'paid';
  // The derived transfer state (CONTRACT §7): receipt_sent / to_verify
  // wait on the lab (the doctor may still replace or withdraw), refused
  // carries the lab's reason, awaiting_receipt is payable.
  const transferState = treatmentFeeTransferState(order);
  const hasProof = order.treatmentFeeHasProof ?? !!order.treatmentFeeProofPath;
  const declaredAt = order.treatmentFeeDeclaredAt ?? null;
  const amountLabel = formatPrice(order.treatmentFeeAmount ?? dueTtc, currency);
  const sentLine = declaredAt
    ? t('transfers.sentOn', {
        date: `${formatBusinessDay(declaredAt, lang)} · ${formatBusinessTime(declaredAt, lang)}`,
      })
    : null;
  const payDialogElement = payDialog ? (
    <TreatmentFeePaymentDialog
      key={payDialog.seq}
      open
      onOpenChange={(next) => {
        if (!next) setPayDialog(null);
      }}
      order={order}
      isAdmin={canActAsAdmin}
      mode={payDialog.mode}
      initialMethod={payDialog.method}
    />
  ) : null;
  // The doctor's viewer; on a paid fee, the admin's too (a transfer the
  // lab confirmed or recorded keeps its private receipt).
  const viewerElement =
    hasProof && (canActAsDoctor || (canActAsAdmin && isPaid)) ? (
      <ReceiptViewerDialog
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        source={{ kind: 'treatment_fee', orderId: order.id }}
        version={declaredAt}
        // A child names its request (« Supplément — {kind} — {code} »).
        description={subjectLabelText(feeReceiptDescription(order), t)}
        fileBaseName={order.orderCode}
        details={
          <ReceiptSummary
            state={transferState}
            cash={order.treatmentFeeAmount}
            split={recordedSplit(
              order.treatmentFeeAmount,
              order.treatmentFeeWithholdingAmount,
              order.treatmentFeeWithholdingRate,
              order.treatmentFeeStampAmount,
            )}
            currency={currency}
            kind="fee"
            orderType={order.orderType}
            sentAt={declaredAt}
            rejectionReason={order.treatmentFeeRejectionReason}
          />
        }
      />
    ) : null;

  if (isPaid) {
    return (
      <Card className="border-emerald-200 bg-emerald-50 max-sm:py-0">
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-900">
              {isChild
                ? t('supplemental.gate.paidTitle', { kind })
                : t('orderDetail.fee.titlePaid')}
            </p>
            <p className="text-xs text-emerald-800/80">
              <span className="whitespace-nowrap tabular-nums">
                {formatPrice(order.treatmentFeeAmount ?? dueTtc, currency)}
              </span>
              {order.treatmentFeePaymentMethod &&
                ` · ${t('orderDetail.feeBanner.paidViaSuffix', {
                  // « via virement bancaire », never the raw « bank transfer ».
                  method: t(
                    `paymentsCommon.method.${order.treatmentFeePaymentMethod}`,
                  ).toLocaleLowerCase(lang),
                })}`}
              {order.treatmentFeePaidAt &&
                ` · ${format(new Date(order.treatmentFeePaidAt), dateFmt(lang), { locale: dateLocale(lang) })}`}
              {/* « The plan can now be sent » is about the case's fee. */}
              {isChild ? '.' : `. ${t('orderDetail.feeBanner.paidHint')}`}
            </p>
          </div>
          {viewerElement ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-11 w-full shrink-0 justify-center border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100 sm:h-8 sm:w-auto pointer-coarse:h-12 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100 dark:hover:bg-emerald-900/40"
              onClick={() => setViewerOpen(true)}
            >
              <Eye aria-hidden="true" />
              {t('transfers.actions.viewReceipt')}
            </Button>
          ) : null}
        </CardContent>
        {viewerElement}
      </Card>
    );
  }

  if (state === 'awaiting') {
    const underReview = transferState === 'to_verify';
    return (
      <>
        <Card
          className={
            underReview
              ? 'border-sky-200 bg-sky-50 dark:border-sky-900/60 dark:bg-sky-950/30'
              : 'border-blue-200 bg-blue-50 dark:border-blue-900/60 dark:bg-blue-950/30'
          }
        >
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-blue-950 dark:text-blue-100">
                  {underReview
                    ? t('transfers.fee.reviewTitle', { amount: amountLabel })
                    : t('transfers.fee.sentTitle', { amount: amountLabel })}
                </p>
                <TransferStateBadge
                  state={isTransferInFlight(transferState) ? transferState : 'receipt_sent'}
                  audience={canActAsAdmin ? 'admin' : 'doctor'}
                />
              </div>
              {isChild ? (
                <p className="text-xs font-medium text-blue-950/80 dark:text-blue-100/80">{kind}</p>
              ) : null}
              <p className="text-xs leading-relaxed text-blue-900/80 dark:text-blue-200/80">
                {canActAsAdmin
                  ? t('orderDetail.fee.adminPendingHint')
                  : t(
                      underReview
                        ? 'transfers.state.hint.to_verify'
                        : 'transfers.state.hint.receipt_sent',
                    )}
              </p>
              {sentLine ? (
                <p className="text-xs text-blue-900/70 tabular-nums dark:text-blue-200/70">
                  {sentLine}
                </p>
              ) : null}
            </div>
            {canActAsAdmin ? (
              // Admins review the proof and confirm it in one modal.
              <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
                {hasProof ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`${bannerButton} border-blue-300 bg-white text-blue-900 hover:bg-blue-100`}
                    onClick={() => setReceiptOpen(true)}
                  >
                    {t('orderDetail.fee.viewReceipt')}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  className={`${bannerButton} bg-blue-600 hover:bg-blue-700`}
                  onClick={() => setReceiptOpen(true)}
                >
                  {t('orderDetail.fee.adminConfirm')}
                </Button>
                {/* A transfer already on the statement: record it (the
                    declaration is superseded), paid at once. */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={`${bannerButton} border-blue-300 bg-white text-blue-900 hover:bg-blue-100`}
                  onClick={() => openPay('pay', 'record_transfer')}
                >
                  {t('transfers.record.action')}
                </Button>
              </div>
            ) : canActAsDoctor ? (
              // The doctor checks what was sent, replaces it, or withdraws
              // it, as long as the lab has not decided.
              <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
                {hasProof ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`${bannerButton} bg-white`}
                    onClick={() => setViewerOpen(true)}
                  >
                    <Eye aria-hidden="true" />
                    {t('transfers.actions.viewReceipt')}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  className={`${bannerButton} bg-blue-600 hover:bg-blue-700`}
                  onClick={() => openPay('replace', 'bank_transfer')}
                >
                  <Upload aria-hidden="true" />
                  {t('transfers.actions.replaceReceipt')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={`${bannerButton} text-blue-950 hover:bg-blue-100 dark:text-blue-100`}
                  onClick={() => setWithdrawOpen(true)}
                >
                  <Undo2 aria-hidden="true" />
                  {t('transfers.actions.withdrawLong')}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
        {canActAsAdmin ? (
          <TreatmentFeeReceiptDialog
            open={receiptOpen}
            onOpenChange={setReceiptOpen}
            orderId={order.id}
            orderCode={order.orderCode}
            // The receipt is read through GET orders/:id/treatment-fee/proof;
            // the real declaration instant keys its cache and makes Confirm
            // refuse (409) a receipt replaced since it was opened.
            hasProof={hasProof}
            declaredAt={declaredAt}
            amount={Number(order.treatmentFeeAmount ?? dueTtc)}
            withholdingAmount={order.treatmentFeeWithholdingAmount}
            withholdingRate={order.treatmentFeeWithholdingRate}
            stampAmount={order.treatmentFeeStampAmount}
            kind="fee"
            // A child's due line names its request (« Remplacement
            // d'aligneurs (TTC) »), not the treatment fee.
            orderType={order.orderType}
            currency={currency}
            doctorName={order.doctor?.fullName ?? null}
            patientName={order.patient?.fullName ?? null}
            method={order.treatmentFeePaymentMethod ?? null}
            // The declaration instant (P0 column); updatedAt only on rows
            // older than it.
            submittedAt={declaredAt ?? order.updatedAt ?? null}
            canConfirm={canActAsAdmin}
          />
        ) : null}
        {viewerElement}
        <WithdrawTransferDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          description={subjectLabelText(feeWithdrawDescription(order), t)}
          pending={withdraw.isPending}
          onConfirm={() =>
            withdraw.mutate(order.id, { onSettled: () => setWithdrawOpen(false) })
          }
        />
        {payDialogElement}
      </>
    );
  }

  if (state === 'refused') {
    const reason = refusalReasonOf(order.treatmentFeeRejectionReason);
    const rejectedAt = order.treatmentFeeRejectedAt ?? null;
    return (
      <>
        <Card className="border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30">
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1.5" role="status">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-red-950 dark:text-red-100">
                  {t('transfers.fee.refusedTitle')}
                </p>
                <TransferStateBadge state="refused" />
              </div>
              {isChild ? (
                <p className="text-xs font-medium text-red-950/80 dark:text-red-100/80">{kind}</p>
              ) : null}
              <p className="rounded-md border-l-2 border-red-300 bg-white/70 px-3 py-2 text-sm text-red-950 dark:bg-red-950/40 dark:text-red-100">
                <span className="font-medium">{t('transfers.refused.reasonLabel')} :</span>{' '}
                {reason ?? t('transfers.refused.noReason')}
              </p>
              <p className="text-xs leading-relaxed text-red-900/80 dark:text-red-200/80">
                {canActAsAdmin
                  ? t('transfers.fee.adminRefusedHint')
                  : t('transfers.state.hint.refused')}
                {rejectedAt
                  ? ` · ${t('transfers.refused.on', { date: formatBusinessDay(rejectedAt, lang) })}`
                  : ''}
              </p>
            </div>
            {canPay ? (
              <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
                {canActAsDoctor && hasProof ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className={`${bannerButton} text-red-950 hover:bg-red-100 dark:text-red-100`}
                    onClick={() => setViewerOpen(true)}
                  >
                    <Eye aria-hidden="true" />
                    {t('transfers.actions.viewReceipt')}
                  </Button>
                ) : null}
                {canActAsDoctor ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className={`${bannerButton} bg-white`}
                      onClick={() => openPay('resubmit')}
                    >
                      {t('transfers.fee.payOtherwise')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className={`${bannerButton} bg-red-700 text-white hover:bg-red-800`}
                      onClick={() => openPay('resubmit', 'bank_transfer')}
                    >
                      <Upload aria-hidden="true" />
                      {t('transfers.actions.resubmit')}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`${bannerButton} bg-white`}
                    onClick={() => openPay('resubmit')}
                  >
                    {t('transfers.fee.recordPayment')}
                  </Button>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
        {viewerElement}
        {payDialogElement}
      </>
    );
  }

  // Payable: the server's due, TTC; the dialog adds the stamp and the
  // retenue and sends back the cash it showed.
  return (
    <>
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-900">
              {isChild
                ? t('supplemental.gate.payTitle', { kind, amount: formatPrice(dueTtc, currency) })
                : t('taxBasis.fee.awaitingTitle', { amount: formatPrice(dueTtc, currency) })}
            </p>
            <p className="text-xs text-amber-800/80">
              {isChild ? t('supplemental.gate.payHint') : t('taxBasis.fee.awaitingHint')}
            </p>
            {isChild && due?.chargeNote ? (
              <p className="mt-1 break-words text-xs text-amber-900/80 [overflow-wrap:anywhere]">
                {due.chargeNote}
              </p>
            ) : null}
          </div>
          {canPay && (
            <Button
              type="button"
              size="sm"
              className={`${bannerButton} bg-amber-600 hover:bg-amber-700`}
              onClick={() => openPay('pay')}
            >
              {isChild ? t('supplemental.gate.pay') : t('orderDetail.fee.doctorPay')}
            </Button>
          )}
        </CardContent>
      </Card>
      {payDialogElement}
    </>
  );
}

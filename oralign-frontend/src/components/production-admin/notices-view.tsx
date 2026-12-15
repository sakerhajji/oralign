'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import {
  Bell,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  Loader2,
  Mail,
  RotateCw,
  Send,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { ListPagination } from '@/components/shared/list-pagination';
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
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  useDeleteProductionNotice,
  useProductionNotices,
  useRetryProductionNotice,
} from '@/lib/hooks/use-production-admin';
import { useT } from '@/lib/i18n/lang-context';
import type {
  ProductionNoticeChannel,
  ProductionNoticesParams,
  ProductionNoticeStatus,
  ProductionNoticeView,
} from '@/lib/types/production';
import { NOTICE_MAX_ATTEMPTS, PAGE_SIZE } from '@/lib/production/limits';
import { cn } from '@/lib/utils';
import { formatBusinessDayShort, formatBusinessTime } from '@/lib/utils/business-day';
import { pastEndPage } from './format';
import { groupNotices, noticeErrorKind, type NoticeGroup } from './notice-groups';
import { BlockError, BlockMessage, caseSheetHref } from './parts';
import type { NoticeFilter, NoticeFilters } from './pilotage-state';

/** The filters, the statuses that need a hand first. */
const FILTERS: readonly NoticeFilter[] = ['all', 'failed', 'skipped', 'pending', 'sending', 'sent'];

/** Each status reads by its colour and its icon, never by the colour alone. */
const STATUS_LOOK: Record<ProductionNoticeStatus, { icon: LucideIcon; className: string }> = {
  pending: { icon: Clock, className: 'text-foreground/70' },
  sending: { icon: Send, className: 'text-foreground/80' },
  sent: { icon: CircleCheck, className: 'text-emerald-700 dark:text-emerald-400' },
  failed: { icon: CircleX, className: 'text-red-700 dark:text-red-400' },
  skipped: { icon: CircleMinus, className: 'text-amber-700 dark:text-amber-400' },
};

const CHANNEL_ICON: Record<ProductionNoticeChannel, LucideIcon> = { in_app: Bell, email: Mail };

/**
 * The block of one delivery: a card on a phone, a row of one shared panel
 * from 56rem of desk width, where the order sits on the left of its
 * channels (the columns line up with the header row).
 */
const GROUP_GRID = '@4xl/main:grid-cols-[13rem_minmax(0,1fr)]';
const LINE_GRID = '@xl/main:grid-cols-[12rem_minmax(0,1fr)_auto]';

/**
 * "Notifications": what each delivery told the practitioner, one block per
 * delivery (or correction) with its channels, in the app and by e-mail.
 * Every channel says where it stands in words (sent when, due when, tried
 * how many times, why it failed in plain words with the raw error under
 * it), with "Relancer" where the server would accept it again and
 * "Supprimer" after a confirmation. A status filter, the problems first.
 */
export function NoticesView({
  filters,
  today,
  onStatus,
  onPage,
}: {
  filters: NoticeFilters;
  today: string;
  onStatus: (status: NoticeFilter) => void;
  onPage: (page: number) => void;
}) {
  const { t } = useT();
  const params = useMemo<ProductionNoticesParams>(
    () => ({
      status: filters.status === 'all' ? undefined : filters.status,
      page: filters.page,
      limit: PAGE_SIZE,
    }),
    [filters.status, filters.page],
  );
  const query = useProductionNotices(params);
  const page = query.data;
  const busy = query.isPlaceholderData;
  // A page past the end (a shared ?page=9) goes back to the last one
  // instead of saying there is no notice; see ProgressView.
  const lastPage = pastEndPage(page, busy, filters.page);
  useEffect(() => {
    if (lastPage !== null) onPage(lastPage);
  }, [lastPage, onPage]);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted-foreground">{t('productionAdmin.notices.intro')}</p>
      {/* The padding keeps the focus rings inside the phone scroller. */}
      <div className="no-scrollbar -mx-4 -my-1 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-0">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          spacing={1}
          value={filters.status}
          onValueChange={(value) => {
            if (value) onStatus(value as NoticeFilter);
          }}
          aria-label={t('productionAdmin.notices.statusAria')}
          className="w-max"
        >
          {FILTERS.map((status) => (
            <ToggleGroupItem
              key={status}
              value={status}
              className="h-11 px-3 text-[13px] sm:h-8 data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background"
            >
              {status === 'all'
                ? t('productionAdmin.notices.all')
                : t(`productionAdmin.notices.statusesMany.${status}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {page && lastPage === null ? (
        page.data.length === 0 ? (
          filters.status === 'all' ? (
            <BlockMessage
              title={t('productionAdmin.notices.emptyTitle')}
              detail={t('productionAdmin.notices.emptyBody')}
            />
          ) : (
            <BlockMessage
              title={t('productionAdmin.notices.noMatchTitle')}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 sm:h-8"
                  onClick={() => onStatus('all')}
                >
                  {t('productionAdmin.notices.showAll')}
                </Button>
              }
            />
          )
        ) : (
          <div
            aria-busy={busy || undefined}
            className={cn('flex flex-col gap-3 transition-opacity duration-150', busy && 'opacity-60')}
          >
            <NoticeList notices={page.data} today={today} />
            <ListPagination
              page={page.page}
              totalPages={page.totalPages}
              total={page.total}
              pageSize={page.limit}
              onPageChange={onPage}
            />
          </div>
        )
      ) : query.isError && !page ? (
        <BlockError
          title={t('productionAdmin.notices.loadFailed')}
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <NoticesSkeleton />
      )}
      {page && query.isError && !query.isFetching ? (
        <BlockError
          title={t('productionAdmin.notices.loadFailed')}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : null}
    </div>
  );
}

/** "15 déc. à 11:10" / "Dec 15, 11:10" (the year when it is not this one). */
function useWhen(today: string) {
  const { t, lang } = useT();
  return (iso: string) =>
    t('productionAdmin.notices.dateAt', {
      day: formatBusinessDayShort(iso, lang, today),
      time: formatBusinessTime(iso, lang),
    });
}

// ─── List ───────────────────────────────────────────────────────────

/**
 * Cards on a phone; one panel with a header row from 56rem of desk width.
 * The page's notices come in pairs (one per channel): grouping them by
 * delivery halves the list and keeps each delivery's story in one place.
 */
function NoticeList({ notices, today }: { notices: ProductionNoticeView[]; today: string }) {
  const { t } = useT();
  const groups = useMemo(() => groupNotices(notices), [notices]);
  return (
    <div className="flex min-w-0 flex-col @4xl/main:rounded-xl @4xl/main:bg-card @4xl/main:ring-1 @4xl/main:ring-foreground/10">
      <div
        aria-hidden="true"
        className={cn(
          'hidden h-10 items-center gap-x-4 border-b px-4 text-xs text-muted-foreground @4xl/main:grid',
          '@4xl/main:grid-cols-[13rem_12rem_minmax(0,1fr)]',
        )}
      >
        <span>{t('productionAdmin.notices.colOrder')}</span>
        <span>{t('productionAdmin.notices.colChannel')}</span>
        <span>{t('productionAdmin.notices.colStatus')}</span>
      </div>
      <ul
        aria-label={t('productionAdmin.notices.listAria')}
        className="flex flex-col gap-3 @4xl/main:gap-0 @4xl/main:divide-y"
      >
        {groups.map((group) => (
          <GroupItem key={group.key} group={group} today={today} />
        ))}
      </ul>
    </div>
  );
}

function GroupItem({ group, today }: { group: NoticeGroup; today: string }) {
  const { t } = useT();
  const when = useWhen(today);
  return (
    <li
      className={cn(
        'min-w-0 rounded-xl bg-card text-sm ring-1 ring-foreground/10',
        '@4xl/main:grid @4xl/main:gap-x-4 @4xl/main:rounded-none @4xl/main:bg-transparent @4xl/main:px-4 @4xl/main:ring-0',
        GROUP_GRID,
      )}
    >
      <div className="min-w-0 border-b px-4 py-3 @4xl/main:border-0 @4xl/main:px-0">
        {/* Codes carry the patient's name: long, so they wrap between their words. */}
        <Link
          href={caseSheetHref(group.orderId)}
          className="rounded-sm font-semibold [overflow-wrap:anywhere] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={t('productionAdmin.rows.openSheet', { code: group.orderCode })}
        >
          <BreakableCode code={group.orderCode} />
        </Link>
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
          {t(`productionAdmin.notices.kinds.${group.kind}`)} · {when(group.createdAt)}
        </p>
      </div>
      <div className="min-w-0 divide-y divide-border/70">
        {group.notices.map((notice) => (
          <ChannelLine key={notice.id} notice={notice} today={today} />
        ))}
      </div>
    </li>
  );
}

/**
 * One channel of a delivery. Phone: the channel and its buttons on top,
 * where it stands under them. From 36rem: channel · status · buttons.
 */
function ChannelLine({ notice, today }: { notice: ProductionNoticeView; today: string }) {
  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3',
        '@xl/main:items-start @xl/main:gap-x-4 @4xl/main:px-0',
        LINE_GRID,
      )}
    >
      <ChannelLabel notice={notice} />
      <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 @xl/main:col-start-3 @xl/main:-my-1.5">
        <RetryButton notice={notice} />
        <DeleteButton notice={notice} />
      </div>
      <NoticeState
        notice={notice}
        today={today}
        className="col-span-2 row-start-2 pl-6 @xl/main:col-span-1 @xl/main:col-start-2 @xl/main:row-start-1 @xl/main:pl-0"
      />
    </div>
  );
}

function ChannelLabel({ notice }: { notice: ProductionNoticeView }) {
  const { t } = useT();
  const Icon = CHANNEL_ICON[notice.channel];
  return (
    <div className="col-start-1 row-start-1 flex min-w-0 items-start gap-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <p>{t(`productionAdmin.notices.channels.${notice.channel}`)}</p>
        {/* An in-app notice's "address" is the practitioner's account id: nothing to read. */}
        {notice.channel === 'email' && notice.recipientAddress ? (
          <p className="truncate text-xs text-muted-foreground" title={notice.recipientAddress}>
            {t('productionAdmin.notices.to', { address: notice.recipientAddress })}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Where a channel stands: the status with its icon and the one time that
 * matters for it, then why it did not leave (the skip reason, or the send
 * error in plain words over the raw text the server kept).
 */
function NoticeState({
  notice,
  today,
  className,
}: {
  notice: ProductionNoticeView;
  today: string;
  className?: string;
}) {
  const { t } = useT();
  const when = useWhen(today);
  const look = STATUS_LOOK[notice.status];
  const Icon = look.icon;

  let meta: string | null = null;
  if (notice.status === 'sent' && notice.sentAt) meta = when(notice.sentAt);
  else if (notice.status === 'pending') {
    meta = t('productionAdmin.notices.due', { date: when(notice.notBefore) });
  } else if (notice.status === 'failed') {
    meta =
      notice.attempts >= NOTICE_MAX_ATTEMPTS
        ? t('productionAdmin.notices.givenUp', { count: notice.attempts })
        : t('productionAdmin.notices.retryAt', {
            count: notice.attempts,
            max: NOTICE_MAX_ATTEMPTS,
            date: when(notice.notBefore),
          });
  }

  const reasonKey = `productionAdmin.notices.skipReasons.${notice.skipReason ?? ''}`;
  const reasonText = notice.skipReason ? t(reasonKey) : null;
  const reason = reasonText === reasonKey ? notice.skipReason : reasonText;
  const error = notice.status !== 'sent' ? notice.lastError : null;
  const errorKind = noticeErrorKind(error);

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className={cn('inline-flex items-center gap-1.5 font-semibold', look.className)}>
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          {t(`productionAdmin.notices.statuses.${notice.status}`)}
        </span>
        {meta ? (
          <span className="text-xs text-muted-foreground tabular-nums">{meta}</span>
        ) : null}
      </p>
      {reason ? <p>{reason}</p> : null}
      {error && errorKind ? <p>{t(`productionAdmin.notices.errors.${errorKind}`)}</p> : null}
      {error ? (
        <p
          className={cn(
            'break-words',
            errorKind ? 'line-clamp-2 text-xs text-muted-foreground' : 'line-clamp-3',
          )}
          title={error}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

// ─── Actions ────────────────────────────────────────────────────────

/**
 * An order code (Patient_Name_20261125) may break after each "_", so a
 * long one wraps between its words, never inside the date; a single part
 * longer than the column still breaks anywhere.
 */
function BreakableCode({ code }: { code: string }) {
  const parts = code.split('_');
  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 ? (
            <>
              _<wbr />
            </>
          ) : null}
        </span>
      ))}
    </>
  );
}

/**
 * Each row owns its mutation, so two rows resent one after the other each
 * keep their own "Relance…" state.
 */
function RetryButton({ notice }: { notice: ProductionNoticeView }) {
  const { t } = useT();
  const retry = useRetryProductionNotice();
  if (!notice.retryable && !retry.isPending) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-11 sm:h-8"
      disabled={retry.isPending}
      aria-busy={retry.isPending || undefined}
      aria-label={t('productionAdmin.notices.retryAria', {
        channel: t(`productionAdmin.notices.channels.${notice.channel}`),
        code: notice.orderCode,
      })}
      onClick={() => retry.mutate(notice.id)}
    >
      {retry.isPending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <RotateCw aria-hidden="true" />
      )}
      {retry.isPending ? t('productionAdmin.notices.retrying') : t('productionAdmin.notices.retry')}
    </Button>
  );
}

/**
 * Supprimer, for any status, after a confirmation that says what happens
 * to the practitioner. The row leaves the list at once (optimistic).
 */
function DeleteButton({ notice }: { notice: ProductionNoticeView }) {
  const { t } = useT();
  const remove = useDeleteProductionNotice();
  const channel = t(`productionAdmin.notices.channels.${notice.channel}`);
  const body =
    notice.status === 'sent'
      ? 'deleteBodySent'
      : notice.status === 'sending'
        ? 'deleteBodySending'
        : 'deleteBodyUnsent';
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-8"
          disabled={remove.isPending}
          aria-label={t('productionAdmin.notices.deleteAria', { channel, code: notice.orderCode })}
          title={t('productionAdmin.notices.delete')}
        >
          {remove.isPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 aria-hidden="true" />
          )}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('productionAdmin.notices.deleteTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="block font-semibold text-foreground [overflow-wrap:anywhere]">
              {notice.orderCode} · {channel}
            </span>
            {t(`productionAdmin.notices.${body}`)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('productionAdmin.notices.deleteKeep')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => remove.mutate(notice.id)}>
            {t('productionAdmin.notices.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ─── Skeleton ───────────────────────────────────────────────────────

/** The list's own shape in grey: cards on a phone, the panel on a desk. */
function NoticesSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 @4xl/main:gap-0 @4xl/main:divide-y @4xl/main:rounded-xl @4xl/main:bg-card @4xl/main:ring-1 @4xl/main:ring-foreground/10"
      aria-busy="true"
    >
      <div className="hidden h-10 items-center px-4 @4xl/main:flex" aria-hidden="true">
        <Skeleton className="h-3 w-full max-w-md" />
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={cn(
            'rounded-xl bg-card ring-1 ring-foreground/10',
            '@4xl/main:grid @4xl/main:gap-x-4 @4xl/main:rounded-none @4xl/main:bg-transparent @4xl/main:px-4 @4xl/main:ring-0',
            GROUP_GRID,
          )}
        >
          <div className="space-y-2 border-b px-4 py-3 @4xl/main:border-0 @4xl/main:px-0">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
          <div className="divide-y divide-border/70">
            {[0, 1].map((line) => (
              <div
                key={line}
                className={cn('grid gap-2 px-4 py-3 @xl/main:gap-x-4 @4xl/main:px-0', LINE_GRID)}
              >
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

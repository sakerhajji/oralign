'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { fr as frLocale } from 'date-fns/locale';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  CircleDollarSign,
  Factory,
  FilePen,
  Landmark,
  LockOpen,
  Receipt,
  Undo2,
  UserCheck,
  UserX,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '@/lib/hooks';
import { useAccountNoticeRefresh } from '@/lib/hooks/use-can-order';
import { useAuth } from '@/lib/providers/auth-provider';
import { useT } from '@/lib/i18n/lang-context';
import { NotificationType, type Notification } from '@/lib/types';

// 44 px narrow, 36 px desktop, 48 px touch.
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';

/**
 * What a row is about, at a glance: a bank transfer to check, a payment
 * received, confirmed or refused, steps released, an account change, a lab
 * act a technician declared (the production nav icon) or cancelled (the
 * cancel action's icon in the case sheet journal), a draft waiting to be
 * finished, a quote re-priced when prices became HT, a supplemental
 * request's amount to pay. The title says it in words;
 * the icon only helps the eye sweep the list.
 */
const TYPE_ICON: Partial<Record<NotificationType, LucideIcon>> = {
  [NotificationType.PAYMENT_DECLARED]: Landmark,
  [NotificationType.TREATMENT_FEE_DECLARED]: Landmark,
  [NotificationType.PAYMENT_CONFIRMED]: CheckCircle2,
  [NotificationType.TREATMENT_FEE_PAID]: CheckCircle2,
  [NotificationType.TREATMENT_FEE_CONFIRMED]: CheckCircle2,
  [NotificationType.PAYMENT_REJECTED]: XCircle,
  [NotificationType.TREATMENT_FEE_REJECTED]: XCircle,
  [NotificationType.BATCH_UNLOCKED]: LockOpen,
  [NotificationType.ACCOUNT_INACTIVITY_WARNING]: UserX,
  [NotificationType.ACCOUNT_DEACTIVATED]: UserX,
  [NotificationType.DOCTOR_DEACTIVATED_INACTIVITY]: UserX,
  [NotificationType.ACCOUNT_REACTIVATED]: UserCheck,
  [NotificationType.PRODUCTION_ACT_DECLARED]: Factory,
  [NotificationType.PRODUCTION_ACT_CANCELLED]: Undo2,
  [NotificationType.ORDER_DRAFT_REMINDER]: FilePen,
  [NotificationType.QUOTATION_REPRICED]: Receipt,
  [NotificationType.SUPPLEMENTAL_CHARGE_SET]: CircleDollarSign,
};

/**
 * Messages whose END matters get room to show it: refusals end with
 * « Motif : … », a technician's act ends with « · patient … » (about
 * 105 characters, so 3 lines in the bell of a 375 px phone), a re-priced
 * quote with its new TTC total and rate (about 150), a priced request
 * with its amount, and an approved paid request's decision with
 * « Montant : … TTC (… HT + TVA … %) » (order_status_changed).
 */
const ROOMY_TYPES: ReadonlySet<string> = new Set([
  NotificationType.PAYMENT_REJECTED,
  NotificationType.TREATMENT_FEE_REJECTED,
  NotificationType.PRODUCTION_ACT_DECLARED,
  NotificationType.PRODUCTION_ACT_CANCELLED,
  NotificationType.QUOTATION_REPRICED,
  NotificationType.SUPPLEMENTAL_CHARGE_SET,
  NotificationType.ORDER_STATUS_CHANGED,
]);

/**
 * Header bell — unread badge + dropdown that lists the **20** most-
 * recent notifications and links out to the full `/dashboard/
 * notifications` page for the long-tail history. Click a row → marks
 * it read + navigates to the `link` the backend stored. "Mark all
 * read" sweeps the inbox in one shot.
 *
 * The panel is one list: a header row (title, unread count, mark all),
 * divided rows (type icon, title, message, time, a dot when unread) and
 * a footer link. Unread rows are told apart by the dot and the title's
 * weight; the word « Nouveau » stays for screen readers.
 *
 * Hook flow:
 *   • `useUnreadNotificationCount` polls every 20 s for the badge.
 *   • `useNotifications({ limit: 20 })` only runs when the dropdown
 *      is open — we don't keep 20 rows hot in cache for every signed-
 *      in user.
 *   • Marking invalidates both queries so badge + list stay aligned.
 */
export function NotificationBell() {
  const { t } = useT();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);

  const unreadQuery = useUnreadNotificationCount(isAuthenticated);
  // Dropdown shows the last 20 rows. The full history (with read/
  // unread filter + pagination) lives at /dashboard/notifications,
  // reachable via the "View all" footer link at the bottom of this
  // menu.
  const listQuery = useNotifications({ limit: 20 }, isAuthenticated && open);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  // A doctor's account notice (« compte réactivé », « compte désactivé »)
  // re-reads /users/me when it is listed or opened, so the ordering gates
  // follow at once.
  const onAccountNotice = useAccountNoticeRefresh(listQuery.data?.data);

  if (!isAuthenticated) return null;

  const unread = unreadQuery.data ?? 0;
  const items = listQuery.data?.data ?? [];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          // The header row's height; 48 px on a touch screen.
          className="relative size-10 pointer-coarse:size-12"
          aria-label={t('notifBell.bellAria', { count: unread })}
        >
          <Bell aria-hidden className="size-5" />
          {unread > 0 ? (
            <span
              aria-hidden
              // text-white explicitly so the count is legible on the
              // red badge under every theme — `destructive-foreground`
              // resolves to near-black on the light theme. Anchored just
              // right of the glyph's centre so it grows rightwards.
              className="absolute top-1 left-[calc(50%+1px)] grid h-[18px] min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[11px] font-semibold leading-none tabular-nums text-white ring-2 ring-background"
            >
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        // flex-col: when the panel reaches the available height (short
        // phone, wrapped header, large text), the scrolling list shrinks
        // instead of the « Voir toutes les notifications » footer being cut.
        className="flex w-[min(calc(100vw-1.5rem),420px)] flex-col overflow-hidden rounded-xl p-0 shadow-lg"
      >
        {/* flex-wrap: on a narrow phone « Tout marquer comme lu » drops under
            the title instead of covering it (and swallowing taps on it);
            ms-auto keeps it on the right edge there. */}
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-4 py-3">
          <div className="min-w-0">
            <p className="text-base font-semibold leading-snug">{t('notifBell.title')}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {unread > 0
                ? unread > 1
                  ? t('notifBell.unreadMany', { count: unread })
                  : t('notifBell.unreadOne')
                : t('notifBell.allCaughtUp')}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            // Reads as live while something is unread; quiet (and off)
            // once everything is read.
            className={cn(
              TAP,
              '-mr-2 ms-auto shrink-0 px-2',
              unread > 0 ? 'text-foreground' : 'text-muted-foreground',
            )}
            disabled={unread === 0 || markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            {t('notifBell.markAll')}
          </Button>
        </header>

        <div className="max-h-[min(60dvh,430px)] overflow-y-auto overscroll-contain">
          {listQuery.isLoading ? (
            <div className="divide-y" aria-busy>
              {[0, 1, 2].map((key) => (
                <div key={key} className="flex gap-3 px-4 py-3">
                  <Skeleton className="mt-0.5 size-4 shrink-0 rounded" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-foreground">{t('notifBell.emptyTitle')}</p>
              <p className="mx-auto mt-1 max-w-64 text-sm text-muted-foreground">
                {t('notifBell.emptyHint')}
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((n) => (
                <NotificationRow
                  key={n.id}
                  notification={n}
                  onActivate={() => {
                    if (!n.readAt) markRead.mutate(n.id);
                    onAccountNotice(n.type);
                    setOpen(false);
                  }}
                />
              ))}
            </ul>
          )}
        </div>

        {/* The history page: filters, pagination, every notification. */}
        <Link
          href="/dashboard/notifications"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center justify-between gap-3 border-t px-4 text-sm font-medium hover:bg-muted focus-visible:bg-muted focus-visible:outline-none pointer-coarse:min-h-12"
        >
          {t('notifBell.viewAll')}
          <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationRow({
  notification,
  onActivate,
}: {
  notification: Notification;
  onActivate: () => void;
}) {
  const { t, lang } = useT();
  const isUnread = !notification.readAt;
  const createdAt = new Date(notification.createdAt);
  const Icon = TYPE_ICON[notification.type] ?? Bell;
  const roomy = ROOMY_TYPES.has(notification.type);
  // When the backend provided a deep link we render the whole row as a
  // Next.js <Link>; otherwise it's just a clickable mark-read button.
  // Either way `onActivate` fires.
  const Inner = (
    <div className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60">
      <Icon
        aria-hidden
        className={cn(
          'mt-0.5 size-4 shrink-0',
          isUnread ? 'text-foreground' : 'text-muted-foreground',
        )}
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            // anywhere: a long order code (« Acte annulé — <code> ») must
            // wrap, not widen the list past a 375 px phone.
            'text-sm leading-5 text-foreground [overflow-wrap:anywhere]',
            isUnread ? 'font-semibold' : 'font-normal',
          )}
        >
          {notification.title}
          {isUnread ? (
            <>
              {' '}
              <span className="sr-only">{t('notifBell.newBadge')}</span>
            </>
          ) : null}
        </p>
        <p
          className={cn(
            'mt-0.5 text-sm leading-5 text-muted-foreground',
            roomy ? 'line-clamp-4' : 'line-clamp-2',
          )}
        >
          {notification.message}
        </p>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          {formatDistanceToNowStrict(createdAt, {
            addSuffix: true,
            locale: lang === 'fr' ? frLocale : undefined,
          })}
        </p>
      </div>
      {/* The unread mark; a read row keeps the slot so the text lines up. */}
      <span
        aria-hidden
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', isUnread ? 'bg-primary' : 'bg-transparent')}
      />
    </div>
  );

  const focusRing =
    'focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

  return (
    <li>
      {notification.link ? (
        <Link href={notification.link} onClick={onActivate} className={cn('block', focusRing)}>
          {Inner}
        </Link>
      ) : (
        <button type="button" onClick={onActivate} className={cn('block w-full text-left', focusRing)}>
          {Inner}
        </button>
      )}
    </li>
  );
}

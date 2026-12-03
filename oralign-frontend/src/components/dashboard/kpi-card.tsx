'use client';

import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { type LucideIcon, ArrowUpRightIcon } from 'lucide-react';

/**
 * Reusable KPI card used by both admin + doctor dashboards.
 *
 * Anatomy (top to bottom):
 *   • the label, in sentence case (up to two lines, never cut mid-word)
 *   • the value — large, tabular-nums — then the optional change as
 *     plain text (green up, red down, grey when flat or under 0.05 %)
 *   • a footer line for the secondary stat; interactive cards close it
 *     with an arrow that nudges on hover so the affordance is visible
 *     without reading any copy
 *
 * Inside a KpiGrid on a narrow `@container/main` (a phone), the tiles
 * become the rows of one list: label left, value right, the footer under
 * them. Outside a KpiGrid, or on a wider container, it stays a card.
 *
 * Pass `loading` to render a skeleton with the exact same geometry (no
 * layout shift when data lands). `icon` and `tone` are still accepted
 * so callers compile, but the card no longer draws an icon chip: the
 * label says what the figure is.
 */

export type KpiTone =
  | 'primary'
  | 'emerald'
  | 'red'
  | 'amber'
  | 'violet'
  | 'sky'
  | 'neutral';

export interface KpiCardProps {
  label: string;
  value: string | number;
  /** Accepted for compatibility; not rendered. */
  icon?: LucideIcon;
  /** Accepted for compatibility; not rendered. */
  tone?: KpiTone;
  delta?: { value: number; direction: 'up' | 'down' | 'neutral'; label?: string };
  footerLabel?: string;
  footerDetail?: string;
  loading?: boolean;
  className?: string;
  /** Tweaks the value size so cramped grids stay readable. */
  compact?: boolean;
  /**
   * Extra Tailwind classes applied to the value. Most KPIs use the
   * default neutral tone — this hook is here for the rare surface
   * that needs e.g. a destructive red on a negative number.
   */
  valueClassName?: string;
  /**
   * When set, the entire card becomes a Next.js Link to that route.
   * The card gets a hover lift + a footer arrow so the user knows
   * it's clickable.
   */
  href?: string;
  /**
   * When set, the entire card becomes a button that fires `onClick`
   * instead of navigating (e.g. KPI tiles that open a popup).
   * Mutually exclusive with `href` — if both are passed, `href`
   * wins because navigation is the stricter contract.
   */
  onClick?: () => void;
}

/**
 * Phone list look, only for a card inside a KpiGrid (`data-slot=kpi-grid`)
 * on a narrow `@container/main`: the grid draws the one surface, the
 * cards lose theirs. A KpiCard laid out by its own grid keeps the card.
 */
const ROW_CARD =
  '@max-xl/main:in-data-[slot=kpi-grid]:rounded-none @max-xl/main:in-data-[slot=kpi-grid]:bg-transparent @max-xl/main:in-data-[slot=kpi-grid]:shadow-none @max-xl/main:in-data-[slot=kpi-grid]:ring-0';
const ROW_HEAD =
  '@max-xl/main:in-data-[slot=kpi-grid]:grid @max-xl/main:in-data-[slot=kpi-grid]:grid-cols-[minmax(0,1fr)_auto] @max-xl/main:in-data-[slot=kpi-grid]:items-baseline @max-xl/main:in-data-[slot=kpi-grid]:gap-x-3 @max-xl/main:in-data-[slot=kpi-grid]:px-4 @max-xl/main:in-data-[slot=kpi-grid]:pt-3';
const ROW_VALUE =
  '@max-xl/main:in-data-[slot=kpi-grid]:mt-0 @max-xl/main:in-data-[slot=kpi-grid]:text-right @max-xl/main:in-data-[slot=kpi-grid]:text-lg';
const ROW_DELTA =
  '@max-xl/main:in-data-[slot=kpi-grid]:col-start-2 @max-xl/main:in-data-[slot=kpi-grid]:text-right';
const ROW_FOOTER =
  '@max-xl/main:in-data-[slot=kpi-grid]:mt-1 @max-xl/main:in-data-[slot=kpi-grid]:border-t-0 @max-xl/main:in-data-[slot=kpi-grid]:px-4 @max-xl/main:in-data-[slot=kpi-grid]:pt-0 @max-xl/main:in-data-[slot=kpi-grid]:pb-3';
const ROW_END = '@max-xl/main:in-data-[slot=kpi-grid]:pb-3';

/** Under this many percent, a change reads as flat. */
const FLAT_DELTA = 0.05;

export function KpiCard({
  label,
  value,
  delta,
  footerLabel,
  footerDetail,
  loading,
  className,
  compact,
  valueClassName,
  href,
  onClick,
}: KpiCardProps) {
  const hasFooter = !!footerLabel || !!footerDetail;
  const isInteractive = !!href || !!onClick;

  if (loading) {
    // Mirrors the loaded card's geometry — same paddings, same row
    // heights — so the grid doesn't shift when the data lands.
    return (
      <Card className={cn('@container/card gap-0 py-0', ROW_CARD, className)}>
        <div className={cn('space-y-3 px-5 pt-5', ROW_HEAD, '@max-xl/main:in-data-[slot=kpi-grid]:space-y-0')}>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-24 @max-xl/main:in-data-[slot=kpi-grid]:h-5 @max-xl/main:in-data-[slot=kpi-grid]:w-20" />
        </div>
        <div className={cn('mt-4 border-t px-5 py-3', ROW_FOOTER)}>
          <Skeleton className="h-4 w-40" />
        </div>
      </Card>
    );
  }

  const flat =
    !delta ||
    delta.direction === 'neutral' ||
    !Number.isFinite(delta.value) ||
    Math.abs(delta.value) < FLAT_DELTA;
  const deltaTone = flat
    ? 'text-muted-foreground'
    : delta?.direction === 'up'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-red-700 dark:text-red-400';
  const deltaText = delta
    ? Number.isFinite(delta.value)
      ? `${!flat && delta.value > 0 ? '+' : ''}${delta.value.toLocaleString('fr-FR', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} %`
      : '—'
    : null;

  const cardBody = (
    <Card
      className={cn(
        '@container/card h-full gap-0 py-0',
        isInteractive &&
          'transition-all duration-200 group-hover:shadow-md group-hover:ring-primary/30 group-focus-visible:ring-primary/40',
        ROW_CARD,
        className,
      )}
    >
      {/* ── Label, value, change (a two-column row in a phone list) ── */}
      <div className={cn('px-5 pt-5', ROW_HEAD)}>
        <p className="line-clamp-2 text-sm text-muted-foreground">{label}</p>
        <p
          className={cn(
            'mt-1 font-semibold leading-tight tabular-nums text-foreground',
            compact ? 'text-xl @[250px]/card:text-2xl' : 'text-2xl',
            'whitespace-nowrap',
            ROW_VALUE,
            valueClassName,
          )}
        >
          {value}
        </p>
        {delta ? (
          <p className={cn('mt-1 text-xs tabular-nums', ROW_DELTA)}>
            <span className={deltaTone}>{deltaText}</span>
            {delta.label ? <span className="text-muted-foreground"> {delta.label}</span> : null}
          </p>
        ) : null}
      </div>

      {/* ── Footer: secondary stat + interaction affordance ── */}
      {hasFooter || isInteractive ? (
        <div className={cn('mt-4 flex items-center justify-between gap-3 border-t px-5 py-3', ROW_FOOTER)}>
          <div className="min-w-0 space-y-0.5">
            {footerLabel ? <p className="text-sm text-foreground">{footerLabel}</p> : null}
            {footerDetail ? (
              <p className="text-xs text-muted-foreground">{footerDetail}</p>
            ) : null}
          </div>
          {isInteractive ? (
            <ArrowUpRightIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
            />
          ) : null}
        </div>
      ) : (
        // Keep a consistent bottom rhythm on purely informational
        // cards that carry no footer copy.
        <div className={cn('pb-5', ROW_END)} />
      )}
    </Card>
  );

  // The focus ring lives on the interactive WRAPPER (the element that
  // actually receives keyboard focus), not on the inner card — with
  // the ring on the card and outline-none on the wrapper, keyboard
  // users had no visible focus indicator at all.
  const interactiveWrapper =
    'group block h-full w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background @max-xl/main:in-data-[slot=kpi-grid]:rounded-none';

  if (href) {
    return (
      <Link href={href} aria-label={label} className={interactiveWrapper}>
        {cardBody}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={interactiveWrapper}
      >
        {cardBody}
      </button>
    );
  }
  return cardBody;
}

/**
 * Standard responsive grid wrapper for KPI cards. On a narrow
 * `@container/main` (a phone) the grid becomes one list surface with a
 * divider between the rows, instead of a column of separate cards.
 */
export function KpiGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="kpi-grid"
      className={cn(
        'grid grid-cols-1 items-stretch gap-4 @xl/main:grid-cols-2 @4xl/main:grid-cols-3 @5xl/main:grid-cols-4',
        '@max-xl/main:gap-0 @max-xl/main:divide-y @max-xl/main:overflow-hidden @max-xl/main:rounded-xl @max-xl/main:bg-card @max-xl/main:ring-1 @max-xl/main:ring-foreground/10',
        className,
      )}
    >
      {children}
    </div>
  );
}

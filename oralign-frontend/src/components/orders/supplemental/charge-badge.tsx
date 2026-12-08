'use client';

import { AlertCircle, CircleDashed } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/lib/i18n/lang-context';
import type { ChargeStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * A paid supplemental request's charge on a list row (orders list, the
 * case's request rows): « Supplément à régler » while it is payable or its
 * transfer was refused, « Montant à définir » for the admins who must set
 * the price. Nothing otherwise: a quoted child is paid through its quote,
 * a transfer waiting or a paid charge show elsewhere (in-flight badge,
 * order status). The initial case keeps its TreatmentFeeBadge.
 */
export function ChargeBadge({
  status,
  adminView,
  className,
}: {
  /** `order.supplementalCharge?.status` or `request.charge?.status`. */
  status: ChargeStatus | null | undefined;
  /** Shows « Montant à définir »: admins only. */
  adminView: boolean;
  className?: string;
}) {
  const { t } = useT();
  if (status === 'payable' || status === 'refused') {
    const label = t('supplemental.charge.badge.due');
    return (
      <Badge
        variant="outline"
        title={label}
        className={cn(
          'gap-1 whitespace-nowrap border border-amber-200 bg-amber-50 font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300',
          className,
        )}
      >
        <AlertCircle className="h-3 w-3" aria-hidden />
        {label}
      </Badge>
    );
  }
  if (status === 'needs_amount' && adminView) {
    const label = t('supplemental.charge.badge.missing');
    return (
      <Badge
        variant="outline"
        title={label}
        className={cn('gap-1 whitespace-nowrap border border-border bg-muted font-medium text-muted-foreground', className)}
      >
        <CircleDashed className="h-3 w-3" aria-hidden />
        {label}
      </Badge>
    );
  }
  return null;
}

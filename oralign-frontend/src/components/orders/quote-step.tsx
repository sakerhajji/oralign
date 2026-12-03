'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { SectionCard } from '@/components/ui/section-card';

/**
 * One section of the admin quote editor (Pack → Adjustments → Payment).
 * A finished section gets a quiet check after its title, so the page
 * reads as a short checklist rather than a stack of cards.
 */
export function QuoteStep({
  title,
  description,
  done = false,
  optionalLabel,
  action,
  flush = false,
  className,
  children,
}: {
  /**
   * The section's place in the editor. Callers still pass it; it is no
   * longer drawn (the order of the cards already says it).
   */
  step?: number;
  title: string;
  description?: ReactNode;
  done?: boolean;
  /** Shown next to the title for steps that can be skipped. */
  optionalLabel?: string;
  /** Right-aligned header control, e.g. an "Edit" button. */
  action?: ReactNode;
  /** Let the body run edge to edge (tables). */
  flush?: boolean;
  className?: string;
  /** Omit for a header-only step (e.g. one waiting on a previous step). */
  children?: ReactNode;
}) {
  return (
    <SectionCard
      title={title}
      titleSuffix={
        optionalLabel || done ? (
          <>
            {optionalLabel ? (
              <span className="text-xs font-normal text-muted-foreground">{optionalLabel}</span>
            ) : null}
            {done ? (
              <Check
                aria-hidden="true"
                className="size-4 self-center text-emerald-700 dark:text-emerald-400"
              />
            ) : null}
          </>
        ) : null
      }
      description={description}
      action={action}
      flush={flush}
      className={className}
    >
      {children}
    </SectionCard>
  );
}

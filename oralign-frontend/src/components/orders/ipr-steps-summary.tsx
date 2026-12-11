'use client';

/**
 * « IPR by step »: the plan's IPR read step by step, as the clinic follows
 * it at each aligner change (« Étape 5 : 32|33 0,5 mm »). The step-less
 * rows written before steps existed come last, with their note as typed.
 *
 * Read-only for the doctor. For the planner each contact opens its editor,
 * and a contact picker adds IPR without aiming at the chart's thin slots —
 * the comfortable path on a phone.
 */

import { useId, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/lang-context';
import {
  allIprContacts,
  formatIprMm,
  groupIprByStep,
  iprContactFromAnchor,
  iprContactLabel,
  type IprArch,
  type IprContactPlace,
  type IprLang,
  type IprRowLike,
} from '@/lib/orders/ipr-steps';
import { cn } from '@/lib/utils';

export function IprStepsSummary<R extends IprRowLike & { id: string }>({
  rows,
  onOpenContact,
}: {
  rows: readonly R[];
  /** Planner only: opens a contact's editor. */
  onOpenContact?: (place: IprContactPlace) => void;
}) {
  const { t, lang: uiLang } = useT();
  const lang: IprLang = uiLang === 'fr' ? 'fr' : 'en';
  const titleId = useId();
  const pickerId = useId();
  const [picked, setPicked] = useState('');
  const groups = useMemo(() => groupIprByStep(rows), [rows]);
  const contacts = useMemo(() => allIprContacts(), []);

  if (groups.length === 0 && !onOpenContact) return null;

  const archLabel = (arch: IprArch) =>
    arch === 'upper'
      ? t('treatmentReview.iprSteps.upperShort')
      : t('treatmentReview.iprSteps.lowerShort');

  return (
    <section aria-labelledby={titleId} className="rounded-xl border bg-card">
      <div className="flex flex-col gap-3 border-b px-4 py-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h3 id={titleId} className="text-sm font-semibold text-foreground">
            {t('treatmentReview.iprSteps.summaryTitle')}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t('treatmentReview.iprSteps.summaryHint')}
          </p>
        </div>
        {onOpenContact ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <label htmlFor={pickerId} className="text-xs font-semibold text-foreground">
                {t('treatmentReview.iprSteps.pickContact')}
              </label>
              <select
                id={pickerId}
                value={picked}
                onChange={(event) => setPicked(event.target.value)}
                className="h-11 w-full rounded-md border bg-background px-2 text-sm tabular-nums sm:min-w-40 md:h-9"
              >
                <option value="">{t('treatmentReview.iprSteps.pickContactPlaceholder')}</option>
                {(['upper', 'lower'] as const).map((arch) => (
                  <optgroup key={arch} label={archLabel(arch)}>
                    {contacts
                      .filter((contact) => contact.arch === arch)
                      .map((contact) => (
                        <option key={contact.anchor} value={contact.anchor}>
                          {iprContactLabel(contact)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <Button
              type="button"
              className="h-11 w-full shrink-0 font-semibold sm:w-auto md:h-9"
              disabled={!picked}
              onClick={() => {
                const place = iprContactFromAnchor(Number(picked));
                if (place) onOpenContact(place);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t('treatmentReview.iprSteps.addIpr')}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="p-3 sm:p-4">
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('treatmentReview.iprSteps.emptyPlanner')}
          </p>
        ) : (
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {groups.map((group) => (
              <li
                key={group.step ?? 'none'}
                className="flex flex-col gap-2 rounded-lg border bg-background p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={cn(
                      'inline-flex h-7 items-center rounded-md px-2 text-sm font-semibold tabular-nums',
                      group.step === null
                        ? 'border border-dashed border-violet-500/70 text-violet-700 dark:text-violet-300'
                        : 'bg-violet-600 text-white',
                    )}
                  >
                    {group.step === null
                      ? t('treatmentReview.iprSteps.noStepHeading')
                      : t('treatmentReview.iprSteps.stepHeading', { step: group.step })}
                  </h4>
                  <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                    {t('treatmentReview.iprSteps.stepTotal', {
                      mm: formatIprMm(group.totalHundredths, lang),
                    })}
                  </span>
                </div>
                {group.step === null ? (
                  <p className="text-xs text-muted-foreground">
                    {t('treatmentReview.iprSteps.noStepHint')}
                  </p>
                ) : null}
                {(['upper', 'lower'] as const).map((arch) => {
                  const items = group.items.filter(({ place }) => place.arch === arch);
                  if (items.length === 0) return null;
                  return (
                    <div key={arch} className="flex flex-col gap-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {archLabel(arch)}
                      </p>
                      <ul className="flex flex-wrap gap-1.5">
                        {items.map(({ place, entry }) => {
                          const contact = iprContactLabel(place);
                          const amount =
                            entry.hundredths !== null
                              ? formatIprMm(entry.hundredths, lang)
                              : entry.mm;
                          const content = (
                            <>
                              <span className="font-semibold">{contact}</span>
                              <span>{t('treatmentReview.iprSteps.mm', { mm: amount })}</span>
                              {entry.note ? (
                                <span className="text-xs text-muted-foreground">
                                  · {entry.note}
                                </span>
                              ) : null}
                            </>
                          );
                          const chip =
                            'inline-flex items-center gap-1.5 rounded-md border px-2 text-sm tabular-nums';
                          return (
                            <li key={entry.row.id}>
                              {onOpenContact ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenContact(place)}
                                  aria-label={`${t('treatmentReview.iprSteps.editContactAria', {
                                    contact,
                                  })} · ${amount} mm`}
                                  className={cn(
                                    chip,
                                    'min-h-11 bg-card hover:bg-muted md:min-h-8',
                                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                  )}
                                >
                                  {content}
                                </button>
                              ) : (
                                <span className={cn(chip, 'min-h-8 bg-card')}>{content}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

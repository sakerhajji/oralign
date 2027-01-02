'use client';

/**
 * IPR contact editor: the entries of ONE contact, one amount per aligner
 * step (12|11 → step 12 · 0,3 mm, step 19 · 0,1 mm, total 0,4 mm).
 *
 * A bottom sheet on phones, a popover on the contact's slot on wider
 * screens. Every add / change / removal is saved at once (the whole
 * contact is replaced in one request), so « Done » only closes.
 */

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react';
import { Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { usePhoneLayout } from '@/hooks/use-phone-layout';
import { extractApiError } from '@/lib/api/error';
import { useT } from '@/lib/i18n/lang-context';
import {
  IPR_MM_CHIPS,
  formatIprMm,
  iprContactLabel,
  iprEntryInputs,
  iprNoteStep,
  parseIprMm,
  validateIprDraft,
  type IprContactGroup,
  type IprContactPlace,
  type IprDraftProblem,
  type IprEntryInput,
  type IprEntryView,
  type IprLang,
} from '@/lib/orders/ipr-steps';
import type { TreatmentPlanIpr } from '@/lib/types';
import { cn } from '@/lib/utils';
import { IPR_NO_STEP_SIGN, IPR_STEP_SIGN } from './ipr-signs';

type Translate = ReturnType<typeof useT>['t'];

export interface IprStepsEditorProps {
  /** The contact being edited; null = closed. */
  contact: IprContactPlace | null;
  /** Its slot button: anchors the popover and takes the focus back. */
  anchorEl: HTMLElement | null;
  /** The contact's current entries (undefined = none yet). */
  group: IprContactGroup<TreatmentPlanIpr> | undefined;
  /** Highest step of the contact's arch. */
  stepLimit: { max: number; known: boolean };
  /** Step offered first for a new entry: the last one used. */
  suggestedStep: number | null;
  /** Saves the contact's whole list; rejects with the API error. */
  onCommit: (entries: IprEntryInput[]) => Promise<unknown>;
  /** A step was just saved (offered first on the next contact). */
  onStepUsed: (step: number) => void;
  onClose: () => void;
}

export function IprStepsEditor(props: IprStepsEditorProps) {
  const { contact, anchorEl, onClose } = props;
  const phone = usePhoneLayout();
  const { t } = useT();
  const virtualRef = useMemo(() => ({ current: anchorEl }), [anchorEl]);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const open = contact !== null;
  // Focus goes back to the contact's slot, wherever the editor closes from.
  // The sheet calls this after its closing animation, once the parent has
  // already cleared `anchorEl`: keep the last slot aside.
  const lastAnchorRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (anchorEl) lastAnchorRef.current = anchorEl;
  }, [anchorEl]);
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    const slot = anchorEl ?? lastAnchorRef.current;
    if (slot?.isConnected) slot.focus({ preventScroll: true });
  };

  if (phone === null) return null;

  if (phone) {
    return (
      <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
        <DrawerContent
          onCloseAutoFocus={restoreFocus}
          // No keyboard on open: the sheet shows the list first, and
          // screen readers start on its title.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            titleRef.current?.focus();
          }}
        >
          {contact ? (
            <>
              <DrawerHeader className="pb-1 text-left">
                <DrawerTitle
                  ref={titleRef}
                  tabIndex={-1}
                  className="font-semibold outline-none"
                >
                  {t('treatmentReview.iprSteps.contactTitle', {
                    contact: iprContactLabel(contact),
                  })}
                </DrawerTitle>
                <DrawerDescription>
                  <ContactSummary {...props} contact={contact} />
                </DrawerDescription>
              </DrawerHeader>
              <div className="overflow-y-auto px-4 pb-4">
                <EditorBody key={contact.anchor} {...props} contact={contact} touch />
              </div>
            </>
          ) : null}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={(next) => !next && onClose()}>
      <PopoverAnchor virtualRef={virtualRef as RefObject<HTMLElement>} />
      {contact ? (
        <PopoverContent
          side={contact.arch === 'upper' ? 'bottom' : 'top'}
          sideOffset={10}
          collisionPadding={12}
          className="w-[23rem] max-w-[calc(100vw-24px)] p-0"
          onCloseAutoFocus={restoreFocus}
          // The editor puts the keyboard on its step field itself.
          onOpenAutoFocus={(event) => event.preventDefault()}
          aria-labelledby={`ipr-editor-title-${contact.anchor}`}
        >
          <div className="border-b px-4 py-3">
            <p
              id={`ipr-editor-title-${contact.anchor}`}
              className="text-sm font-semibold text-foreground"
            >
              {t('treatmentReview.iprSteps.contactTitle', {
                contact: iprContactLabel(contact),
              })}
            </p>
            <div className="mt-0.5 text-xs text-muted-foreground">
              <ContactSummary {...props} contact={contact} />
            </div>
          </div>
          <div className="max-h-[min(70vh,34rem)] overflow-y-auto px-4 py-3">
            <EditorBody key={contact.anchor} {...props} contact={contact} touch={false} />
          </div>
        </PopoverContent>
      ) : null}
    </Popover>
  );
}

function useIprLang(): IprLang {
  const { lang } = useT();
  return lang === 'fr' ? 'fr' : 'en';
}

/** "Upper arch · Total 0,4 mm" under the title. */
function ContactSummary({
  contact,
  group,
}: IprStepsEditorProps & { contact: IprContactPlace }) {
  const { t } = useT();
  const lang = useIprLang();
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>
        {contact.arch === 'upper'
          ? t('treatmentReview.iprSteps.archUpper')
          : t('treatmentReview.iprSteps.archLower')}
      </span>
      {group && group.entries.length > 0 ? (
        <span className="rounded-full bg-[#feca16] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#191919]">
          {t('treatmentReview.iprSteps.totalMm', {
            mm: formatIprMm(group.totalHundredths, lang),
          })}
        </span>
      ) : null}
    </span>
  );
}

/**
 * What the form is doing: a new entry, or changing one. The entry is
 * known by its step (null: the contact's one step-less row), never by its
 * row id: every save writes the contact's rows again, with new ids.
 */
type Editing = { kind: 'new' } | { kind: 'entry'; step: number | null };

function draftProblemMessage(
  t: Translate,
  problem: IprDraftProblem,
  context: { max: number; step: string },
): string {
  switch (problem) {
    case 'stepRequired':
      return t('treatmentReview.iprSteps.errors.stepRequired');
    case 'stepRange':
      return t('treatmentReview.iprSteps.errors.stepRange', { max: context.max });
    case 'stepTaken':
      return t('treatmentReview.iprSteps.errors.stepTaken', { step: context.step.trim() });
    default:
      return t(`treatmentReview.iprSteps.errors.${problem}`);
  }
}

/** The server's refusal, on the field it concerns when there is one. */
function serverProblem(
  t: Translate,
  error: unknown,
  context: { max: number; step: string },
): { field: 'step' | 'mm' | null; message: string } {
  const info = extractApiError(error);
  switch (info.errorCode) {
    case 'IPR_STEP_OUT_OF_RANGE':
      return { field: 'step', message: draftProblemMessage(t, 'stepRange', context) };
    case 'IPR_STEP_DUPLICATE':
      return { field: 'step', message: draftProblemMessage(t, 'stepTaken', context) };
    case 'IPR_VALUE_INVALID':
      return { field: 'mm', message: draftProblemMessage(t, 'format', context) };
    case 'IPR_CONTACT_INVALID':
      return { field: null, message: t('treatmentReview.iprSteps.errors.contact') };
    case 'IPR_UNSTAGED_DUPLICATE':
      return { field: null, message: t('treatmentReview.iprSteps.errors.unstaged') };
    default:
      return { field: null, message: info.message };
  }
}

function EditorBody({
  group,
  stepLimit,
  suggestedStep,
  onCommit,
  onStepUsed,
  onClose,
  touch,
}: IprStepsEditorProps & { contact: IprContactPlace; touch: boolean }) {
  const { t } = useT();
  const lang = useIprLang();
  const ids = useId();
  const stepId = `${ids}-step`;
  const mmId = `${ids}-mm`;
  const stepErrorId = `${ids}-step-error`;
  const mmErrorId = `${ids}-mm-error`;
  const entries = useMemo(() => group?.entries ?? [], [group]);
  const takenSteps = useMemo(
    () => entries.flatMap((entry) => (entry.step === null ? [] : [entry.step])),
    [entries],
  );
  const firstStep = (taken: readonly number[]) =>
    suggestedStep !== null && suggestedStep <= stepLimit.max && !taken.includes(suggestedStep)
      ? String(suggestedStep)
      : '';

  const [editing, setEditing] = useState<Editing>({ kind: 'new' });
  const [step, setStep] = useState(() => firstStep(takenSteps));
  const [mm, setMm] = useState('');
  const [error, setError] = useState<{ field: 'step' | 'mm' | null; message: string } | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  const stepInputRef = useRef<HTMLInputElement>(null);

  // Desktop: the keyboard starts on the step field.
  useEffect(() => {
    if (!touch) stepInputRef.current?.focus();
  }, [touch]);

  const editedEntry =
    editing.kind === 'entry' ? entries.find((entry) => entry.step === editing.step) : undefined;
  const stepsTakenByOthers = takenSteps.filter((s) => s !== editedEntry?.step);
  const mmOf = (entry: IprEntryView<TreatmentPlanIpr>) =>
    entry.hundredths !== null ? formatIprMm(entry.hundredths, lang) : entry.mm;
  const parsedMm = parseIprMm(mm);
  const tightTarget = touch ? 'h-11 min-w-11' : 'h-9 min-w-9';

  const resetForm = (taken: readonly number[]) => {
    setEditing({ kind: 'new' });
    setStep(firstStep(taken));
    setMm('');
  };

  /** Saves the contact's new list; true when it went through. */
  const commit = async (next: IprEntryInput[], usedStep: number | null) => {
    setPending(true);
    setError(null);
    setStatus(t('treatmentReview.iprSteps.saving'));
    try {
      await onCommit(next);
      if (usedStep !== null) onStepUsed(usedStep);
      setStatus(t('treatmentReview.iprSteps.saved'));
      return true;
    } catch (err) {
      setError(serverProblem(t, err, { max: stepLimit.max, step }));
      setStatus('');
      return false;
    } finally {
      setPending(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const result = validateIprDraft(
      { step, mm },
      { max: stepLimit.max, takenSteps: stepsTakenByOthers },
    );
    if (!result.ok) {
      setError({
        field: result.field,
        message: draftProblemMessage(t, result.problem, { max: stepLimit.max, step }),
      });
      return;
    }
    const current = iprEntryInputs(entries);
    const entry: IprEntryInput = { step: result.step, value: result.value, note: null };
    const next = editedEntry
      ? current.map((input, i) => (entries[i] === editedEntry ? entry : input))
      : [...current, entry];
    const saved = await commit(next, result.step);
    if (saved) {
      resetForm([...stepsTakenByOthers, result.step]);
      if (!touch) stepInputRef.current?.focus();
    }
  };

  const removeEntry = async (target: IprEntryView<TreatmentPlanIpr>) => {
    if (pending) return;
    const next = iprEntryInputs(entries.filter((entry) => entry !== target));
    const saved = await commit(next, null);
    if (saved && editedEntry === target) {
      resetForm(takenSteps.filter((s) => s !== target.step));
    }
    // The row's buttons are gone: keep the keyboard in the editor.
    if (saved && !touch) stepInputRef.current?.focus();
  };

  const startEdit = (entry: IprEntryView<TreatmentPlanIpr>) => {
    setEditing({ kind: 'entry', step: entry.step });
    setStep(
      entry.step !== null
        ? String(entry.step)
        : String(iprNoteStep(entry.note, stepLimit.max) ?? firstStep(takenSteps)),
    );
    setMm(entry.hundredths !== null && entry.hundredths > 0 ? mmOf(entry) : '');
    setError(null);
    stepInputRef.current?.focus();
  };

  // An old row whose note is a bare step number: one tap gives it that step.
  const applyNoteStep = async (entry: IprEntryView<TreatmentPlanIpr>, noteStep: number) => {
    const amount = parseIprMm(entry.mm);
    if (!amount.ok || takenSteps.includes(noteStep)) {
      startEdit(entry);
      return;
    }
    const next = iprEntryInputs(entries).map((input, i) =>
      entries[i] === entry ? { step: noteStep, value: amount.value, note: null } : input,
    );
    const saved = await commit(next, noteStep);
    // The row the form was changing now has a step: the form starts over.
    if (saved && editedEntry === entry) resetForm([...takenSteps, noteStep]);
  };

  const nudgeStep = (delta: number) => {
    const current = Number(step.trim());
    const base = Number.isInteger(current) && current >= 1 ? current : delta > 0 ? 0 : 2;
    setStep(String(Math.min(stepLimit.max, Math.max(1, base + delta))));
    if (error?.field === 'step') setError(null);
  };

  const formTitle = editedEntry
    ? editedEntry.step !== null
      ? t('treatmentReview.iprSteps.editingStep', { step: editedEntry.step })
      : t('treatmentReview.iprSteps.editingLegacy')
    : t('treatmentReview.iprSteps.newEntry');

  return (
    <div className="flex flex-col gap-4">
      {/* ── Current entries ─────────────────────────────────────────── */}
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('treatmentReview.iprSteps.emptyContact')}
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {entries.map((entry) => {
            const amount = mmOf(entry);
            const legacy = entry.step === null;
            const noteStep = legacy ? iprNoteStep(entry.note, stepLimit.max) : null;
            const isEdited = editedEntry === entry;
            // A step past the arch's aligner count (the total was lowered
            // before totals were checked against the IPR): flag it.
            const beyondTotal =
              !legacy && stepLimit.known && (entry.step ?? 0) > stepLimit.max;
            return (
              <li
                key={entry.row.id}
                className={cn(
                  'flex flex-col gap-1 px-3 py-1.5',
                  isEdited && 'bg-[#feca16]/15',
                )}
              >
                <div className="flex items-center gap-2">
                  {legacy ? (
                    <span
                      className={cn(
                        'inline-flex h-6 shrink-0 items-center rounded-md px-1.5 text-xs font-semibold',
                        IPR_NO_STEP_SIGN,
                      )}
                    >
                      {t('treatmentReview.iprSteps.noStep')}
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'inline-flex h-6 shrink-0 items-center rounded-md px-1.5 text-xs font-semibold tabular-nums',
                        beyondTotal ? 'bg-amber-600 text-white' : IPR_STEP_SIGN,
                      )}
                    >
                      {t('treatmentReview.iprSteps.stepBadge', { step: entry.step ?? '' })}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold tabular-nums">
                    {t('treatmentReview.iprSteps.mm', { mm: amount })}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn('shrink-0', tightTarget)}
                    disabled={pending}
                    onClick={() => startEdit(entry)}
                    aria-label={
                      legacy
                        ? t('treatmentReview.iprSteps.editLegacy', { mm: amount })
                        : t('treatmentReview.iprSteps.editEntry', { step: entry.step ?? '', mm: amount })
                    }
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn('shrink-0 text-destructive hover:text-destructive', tightTarget)}
                    disabled={pending}
                    onClick={() => void removeEntry(entry)}
                    aria-label={
                      legacy
                        ? t('treatmentReview.iprSteps.removeLegacy', { mm: amount })
                        : t('treatmentReview.iprSteps.removeEntry', { step: entry.step ?? '', mm: amount })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                {beyondTotal ? (
                  <p className="pb-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                    {t('treatmentReview.iprSteps.beyondTotal', { max: stepLimit.max })}
                  </p>
                ) : null}
                {legacy ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1 text-xs text-muted-foreground">
                    {entry.note ? (
                      <span>{t('treatmentReview.iprSteps.legacyNote', { note: entry.note })}</span>
                    ) : null}
                    <span>{t('treatmentReview.iprSteps.legacyHint')}</span>
                    {noteStep !== null ? (
                      <Button
                        type="button"
                        variant="link"
                        className={cn('h-auto p-0 text-xs font-semibold', touch && 'min-h-11')}
                        disabled={pending}
                        onClick={() => void applyNoteStep(entry, noteStep)}
                      >
                        {t('treatmentReview.iprSteps.useStep', { step: noteStep })}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {/* ── New entry / change ─────────────────────────────────────── */}
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3"
        aria-labelledby={`${ids}-form-title`}
      >
        <p id={`${ids}-form-title`} className="text-sm font-semibold">
          {formTitle}
        </p>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor={stepId} className="text-xs font-semibold text-foreground">
              {t('treatmentReview.iprSteps.stepLabel')}
            </label>
            <span className="text-xs text-muted-foreground">
              {stepLimit.known
                ? t('treatmentReview.iprSteps.stepOf', { max: stepLimit.max })
                : t('treatmentReview.iprSteps.stepRangeHint', { max: stepLimit.max })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={tightTarget}
              onClick={() => nudgeStep(-1)}
              disabled={pending}
              aria-label={t('treatmentReview.iprSteps.stepDown')}
              aria-controls={stepId}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </Button>
            <Input
              ref={stepInputRef}
              id={stepId}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              enterKeyHint="next"
              value={step}
              onChange={(event) => {
                setStep(event.target.value.replace(/[^\d]/g, '').slice(0, 3));
                if (error?.field === 'step') setError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  nudgeStep(1);
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  nudgeStep(-1);
                }
              }}
              aria-invalid={error?.field === 'step' || undefined}
              aria-describedby={error?.field === 'step' ? stepErrorId : undefined}
              className={cn(
                'w-20 text-center text-base font-semibold tabular-nums',
                touch ? 'h-11' : 'h-9',
              )}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={tightTarget}
              onClick={() => nudgeStep(1)}
              disabled={pending}
              aria-label={t('treatmentReview.iprSteps.stepUp')}
              aria-controls={stepId}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          {error?.field === 'step' ? (
            <p id={stepErrorId} role="alert" className="text-xs font-semibold text-destructive">
              {error.message}
            </p>
          ) : null}
        </div>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-xs font-semibold text-foreground">
            {t('treatmentReview.iprSteps.mmLabel')}
          </legend>
          <div className="grid grid-cols-6 gap-1.5">
            {IPR_MM_CHIPS.map((chip) => {
              const chipHundredths = parseIprMm(chip);
              const selected =
                parsedMm.ok && chipHundredths.ok && parsedMm.hundredths === chipHundredths.hundredths;
              const label = lang === 'fr' ? chip.replace('.', ',') : chip;
              return (
                <button
                  key={chip}
                  type="button"
                  aria-pressed={selected}
                  aria-label={t('treatmentReview.iprSteps.mmChip', { mm: label })}
                  disabled={pending}
                  onClick={() => {
                    setMm(label);
                    if (error?.field === 'mm') setError(null);
                  }}
                  className={cn(
                    'rounded-md border text-sm font-semibold tabular-nums transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                    'disabled:opacity-50',
                    touch ? 'h-11' : 'h-9',
                    selected
                      ? 'border-[#e0b000] bg-[#feca16] text-[#191919]'
                      : 'bg-background hover:bg-muted',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={mmId} className="text-xs text-muted-foreground">
              {t('treatmentReview.iprSteps.mmOther')}
            </label>
            <Input
              id={mmId}
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder={lang === 'fr' ? '0,15' : '0.15'}
              value={mm}
              onChange={(event) => {
                setMm(event.target.value.slice(0, 8));
                if (error?.field === 'mm') setError(null);
              }}
              aria-label={t('treatmentReview.iprSteps.mmOtherAria')}
              aria-invalid={error?.field === 'mm' || undefined}
              aria-describedby={error?.field === 'mm' ? mmErrorId : undefined}
              className={cn('w-24 text-base tabular-nums', touch ? 'h-11' : 'h-9')}
            />
            <span className="text-xs text-muted-foreground">mm</span>
          </div>
          {error?.field === 'mm' ? (
            <p id={mmErrorId} role="alert" className="text-xs font-semibold text-destructive">
              {error.message}
            </p>
          ) : null}
        </fieldset>

        {error && error.field === null ? (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {error.message}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            disabled={pending}
            className={cn('font-semibold', touch ? 'h-11 flex-1' : 'h-9')}
          >
            {editedEntry ? t('treatmentReview.iprSteps.save') : t('treatmentReview.iprSteps.add')}
          </Button>
          {editedEntry ? (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              className={touch ? 'h-11' : 'h-9'}
              onClick={() => {
                resetForm(takenSteps);
                setError(null);
              }}
            >
              {t('treatmentReview.iprSteps.cancelEdit')}
            </Button>
          ) : null}
          <span role="status" aria-live="polite" className="ml-auto text-xs text-muted-foreground">
            {status}
          </span>
        </div>
      </form>

      <Button
        type="button"
        variant="outline"
        className={cn('font-semibold', touch ? 'h-11 w-full' : 'h-9 self-end')}
        onClick={onClose}
      >
        {t('treatmentReview.iprSteps.done')}
      </Button>
    </div>
  );
}

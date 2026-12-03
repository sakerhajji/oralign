'use client';

import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useT } from '@/lib/i18n/lang-context';

/**
 * Status badge tones of a settings rule, from the transfer-state palette:
 * active (success) and inactive (off). Used with `<Badge variant="outline">`.
 */
export const RULE_ON =
  'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300';
export const RULE_OFF = 'text-muted-foreground';

/**
 * A rule's long "what it does" paragraph, folded behind « Comment la règle
 * s'applique » so the card reads as title, one-line description, switch.
 * Native <details>: keyboard and screen readers get it for free.
 */
export function RuleDetails({ children }: { children: ReactNode }) {
  const { t } = useT();
  return (
    <details className="group text-sm text-muted-foreground">
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 font-medium text-foreground pointer-coarse:min-h-12 pointer-fine:min-h-0 [&::-webkit-details-marker]:hidden">
        {t('settingsDesk.ruleDetails')}
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <p className="mt-2">{children}</p>
    </details>
  );
}

/**
 * One switch of the billing settings: the label (and its help line) on the
 * left, the switch on the right, a hairline above. The whole label is the
 * target, so the row is at least 44 px tall on a touch screen.
 *
 * `describedBy` defaults to the help line's id; pass it to add more ids (the
 * retenue's accountant notice). `helpLive` announces the help line when it
 * changes (the gift switch's « Enregistrement… »). `nameIsLabel` names the
 * switch by its label alone (the help line stays its description), for the
 * switches whose help used to sit outside their label.
 */
export function SettingsSwitchRow({
  id,
  label,
  help,
  helpId,
  describedBy,
  helpLive,
  nameIsLabel,
  checked,
  onCheckedChange,
  disabled,
}: {
  id: string;
  label: ReactNode;
  help?: ReactNode;
  helpId?: string;
  describedBy?: string;
  helpLive?: boolean;
  nameIsLabel?: boolean;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const labelId = useId();
  return (
    <div className="flex items-start justify-between gap-4 border-t pt-4">
      <Label
        htmlFor={id}
        className="flex min-h-11 flex-1 cursor-pointer flex-col items-start justify-center gap-1 leading-snug pointer-coarse:min-h-12 pointer-fine:min-h-0"
      >
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        {help ? (
          <span
            id={helpId}
            className="text-sm font-normal text-muted-foreground"
            aria-live={helpLive ? 'polite' : undefined}
          >
            {help}
          </span>
        ) : null}
      </Label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-labelledby={nameIsLabel ? labelId : undefined}
        aria-describedby={describedBy ?? helpId}
        className="mt-0.5 data-unchecked:border-muted-foreground/50"
      />
    </div>
  );
}

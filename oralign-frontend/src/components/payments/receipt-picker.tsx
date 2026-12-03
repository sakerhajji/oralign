'use client';

import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { AlertCircle, Camera, FileText, Loader2, RotateCcw, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IndeterminateBar, Progress } from '@/components/ui/progress';
import { useT } from '@/lib/i18n/lang-context';
import {
  RECEIPT_CAMERA_ACCEPT,
  RECEIPT_FILE_ACCEPT,
  prepareReceipt,
  type PreparedReceipt,
} from '@/lib/payments/compress-receipt';
import { receiptRefusalError, type ReceiptErrorView } from '@/lib/payments/receipt-errors';
import { cn } from '@/lib/utils';
import { formatBytes } from '@/lib/utils/bytes';

export type { PreparedReceipt } from '@/lib/payments/compress-receipt';

/** 48 px under a finger (DECISIONS: pointer-coarse targets), compact with a mouse. */
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';
const TAP_ICON = 'size-11 sm:size-9 pointer-coarse:size-12';

/**
 * Is « Prendre une photo » on screen? The buttons show on a coarse pointer
 * only (`pointer-coarse:inline-flex`): an error may point at them only
 * then. Read when a file is refused, never during the render.
 */
function offersCamera(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

export interface ReceiptPickerProps {
  /** The receipt chosen, prepared for the upload; owned by the parent, which sends it. */
  value: PreparedReceipt | null;
  onChange: (receipt: PreparedReceipt | null) => void;
  disabled?: boolean;
  /** The parent is sending the receipt. */
  uploading?: boolean;
  /** Upload progress 0..1 while `uploading`; null = unknown (indeterminate bar). */
  progress?: number | null;
  /** A failed upload, explained under the receipt (lib/payments/receipt-errors.ts). */
  error?: ReceiptErrorView | null;
  /** "Try again", shown with a retryable `error`. */
  onRetry?: () => void;
  /** Say a receipt is missing (after a submit attempt without one). */
  showRequired?: boolean;
  title?: string;
  hint?: string;
  className?: string;
}

/**
 * The one receipt picker of the bank-transfer flows (pack installments and
 * treatment fee), spec §1 + §9:
 *
 *   - « Prendre une photo » opens the rear camera on a phone
 *     (`capture="environment"`); it only shows on a touch screen, where a
 *     camera is the point. « Choisir un fichier » opens the gallery / the
 *     files (images and PDF), and a file can be dropped on desktop;
 *   - the file is prepared here (lib/payments/compress-receipt.ts): photos
 *     lightened to about 2000 px, HEIC converted when the browser can,
 *     anything else refused inline before any upload;
 *   - a preview to check the receipt is legible, with Replace / Remove;
 *   - the upload's byte progress and its failure, inline, with a retry.
 *
 * Every target is 48 px on a coarse pointer; the inputs stay out of the tab
 * order (the buttons open them); status and errors are announced.
 */
export function ReceiptPicker({
  value,
  onChange,
  disabled = false,
  uploading = false,
  progress = null,
  error = null,
  onRetry,
  showRequired = false,
  title,
  hint,
  className,
}: ReceiptPickerProps) {
  const { t } = useT();
  const baseId = useId();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // The latest pick wins when two are prepared at once.
  const pickRef = useRef(0);
  const [preparing, setPreparing] = useState(false);
  const [refusal, setRefusal] = useState<ReceiptErrorView | null>(null);
  const [dragging, setDragging] = useState(false);
  const locked = disabled || uploading || preparing;

  // Object-URL preview of an image, revoked when the file changes or the
  // picker unmounts (derived, not effect-driven state).
  const file = value?.file ?? null;
  const isImage = !!value && value.kind !== 'pdf';
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const pick = async (picked: File | null | undefined) => {
    if (!picked || locked) return;
    const ticket = ++pickRef.current;
    setRefusal(null);
    setPreparing(true);
    try {
      const result = await prepareReceipt(picked);
      if (ticket !== pickRef.current) return;
      if (result.ok) {
        onChange(result.receipt);
      } else {
        onChange(null);
        setRefusal(receiptRefusalError(result.reason, { camera: offersCamera() }));
      }
    } finally {
      if (ticket === pickRef.current) setPreparing(false);
    }
  };

  const openCamera = () => cameraRef.current?.click();
  const openFiles = () => fileRef.current?.click();

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (locked) return;
    void pick(event.dataTransfer.files?.[0]);
  };

  const shownError = error ?? refusal;
  const percent = progress === null ? null : Math.round(progress * 100);
  const titleId = `${baseId}-title`;
  const hintId = `${baseId}-hint`;

  return (
    <section
      aria-labelledby={titleId}
      aria-describedby={hintId}
      aria-busy={preparing || uploading || undefined}
      className={cn('relative space-y-3', className)}
    >
      <div>
        <p id={titleId} className="text-sm font-medium">
          {title ?? t('transfers.picker.title')}
        </p>
        <p id={hintId} className="mt-0.5 text-xs text-muted-foreground">
          {hint ?? t('transfers.picker.hint')}
        </p>
      </div>

      {value ? (
        // No box: the file row, the preview, then the actions.
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p
                className="flex min-w-0 items-center gap-1.5 text-sm font-medium"
                title={value.file.name}
              >
                {isImage ? null : (
                  <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                )}
                <span className="truncate">{value.file.name}</span>
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {value.compressed
                  ? t('transfers.picker.compressed', {
                      from: formatBytes(value.originalBytes),
                      to: formatBytes(value.file.size),
                    })
                  : isImage
                    ? formatBytes(value.file.size)
                    : `${t('transfers.picker.pdf')} · ${formatBytes(value.file.size)}`}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn('shrink-0 text-muted-foreground hover:text-foreground', TAP_ICON)}
              disabled={locked}
              aria-label={t('transfers.picker.removeAria', { name: value.file.name })}
              onClick={() => {
                setRefusal(null);
                onChange(null);
              }}
            >
              <X aria-hidden="true" />
            </Button>
          </div>

          {isImage && previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local blob preview
            <img
              src={previewUrl}
              alt={t('transfers.picker.previewAlt')}
              className="max-h-48 w-full rounded-lg border bg-muted/30 object-contain sm:max-h-72"
            />
          ) : previewUrl ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none pointer-fine:min-h-0"
            >
              {t('transfers.picker.openPreview')}
            </a>
          ) : null}

          {/* A phone: a new photo and Replace side by side, half width
              each; stacked full width when both labels do not fit (French
              at 320 px, large text). A mouse: Replace alone, at its own
              width. */}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className={cn(
                'hidden flex-1 justify-center pointer-coarse:inline-flex pointer-fine:flex-none',
                TAP,
              )}
              disabled={locked}
              onClick={openCamera}
            >
              <Camera aria-hidden="true" />
              {t('transfers.picker.newPhoto')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className={cn('flex-1 justify-center pointer-fine:flex-none', TAP)}
              disabled={locked}
              onClick={openFiles}
            >
              <Upload aria-hidden="true" />
              {t('transfers.picker.replace')}
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            if (locked) return;
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          // The dashed drop zone is for a mouse; on a touch screen the
          // buttons stand alone.
          className={cn(
            'rounded-lg border border-dashed bg-muted/30 p-3 transition-colors sm:py-5 pointer-coarse:border-0 pointer-coarse:bg-transparent pointer-coarse:p-0',
            dragging && 'border-primary bg-primary/5',
            // Required: the amber zone with a mouse; on a touch screen (no
            // zone) the buttons themselves carry the amber edge.
            showRequired &&
              !shownError &&
              'border-amber-400 bg-amber-50/60 dark:bg-amber-950/20 pointer-coarse:[&_button]:border-amber-400',
          )}
        >
          {/* A phone: the camera first, full width, the files under it. A
              mouse: the files alone (capture is ignored there), or a drop.
              No flex-1: in the column its 0 basis would override the TAP
              height (22 px buttons on a phone). */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-center">
            <Button
              type="button"
              variant="outline"
              className={cn('hidden justify-center bg-background pointer-coarse:inline-flex', TAP)}
              disabled={locked}
              onClick={openCamera}
            >
              <Camera aria-hidden="true" />
              {t('transfers.picker.takePhoto')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className={cn('justify-center bg-background', TAP)}
              disabled={locked}
              onClick={openFiles}
            >
              <Upload aria-hidden="true" />
              {t('transfers.picker.chooseFile')}
            </Button>
          </div>
          <p className="mt-2 hidden text-center text-sm text-muted-foreground pointer-fine:block">
            {t('transfers.picker.dropHint')}
          </p>
        </div>
      )}

      {preparing ? (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          {t('transfers.picker.preparing')}
        </p>
      ) : null}

      {uploading ? (
        <div role="status" className="space-y-1.5">
          {percent === null ? (
            <IndeterminateBar aria-label={t('transfers.picker.uploadingPlain')} />
          ) : (
            <Progress value={percent} aria-label={t('transfers.picker.uploadingPlain')} />
          )}
          <p className="text-xs text-muted-foreground tabular-nums">
            {percent === null
              ? t('transfers.picker.uploadingPlain')
              : t('transfers.picker.uploading', { percent })}
          </p>
        </div>
      ) : null}

      {shownError && !uploading ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <span className="flex items-start gap-2">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t(shownError.messageKey)}
          </span>
          {error && error.retryable && onRetry ? (
            <Button
              type="button"
              variant="outline"
              className={cn('shrink-0 bg-background', TAP)}
              onClick={onRetry}
              disabled={disabled}
            >
              <RotateCcw aria-hidden="true" />
              {t('transfers.picker.retry')}
            </Button>
          ) : !error || error.kind === 'type' || error.kind === 'too_large' ? (
            <Button
              type="button"
              variant="outline"
              className={cn('shrink-0 bg-background', TAP)}
              onClick={openFiles}
              disabled={locked}
            >
              <Upload aria-hidden="true" />
              {t('transfers.picker.chooseAnother')}
            </Button>
          ) : null}
        </div>
      ) : showRequired && !value && !preparing ? (
        <p role="alert" className="text-xs font-medium text-amber-800 dark:text-amber-300">
          {t('transfers.picker.required')}
        </p>
      ) : null}

      {/* Opened by the buttons above: out of the tab order and of the
          accessibility tree, so each control is announced once. */}
      <input
        ref={cameraRef}
        type="file"
        accept={RECEIPT_CAMERA_ACCEPT}
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={locked}
        onChange={(event) => {
          const picked = event.target.files?.[0];
          // Picking the same file again must fire `change` again.
          event.target.value = '';
          void pick(picked);
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept={RECEIPT_FILE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={locked}
        onChange={(event) => {
          const picked = event.target.files?.[0];
          event.target.value = '';
          void pick(picked);
        }}
      />
    </section>
  );
}

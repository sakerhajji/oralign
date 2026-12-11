'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Pencil, Upload } from 'lucide-react';
import { ImageEditDialog } from '@/components/orders/image-edit-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/lang-context';
import { NO_EDITS, type PhotoEdits } from '@/lib/orders/photo-edit';
import { getAvatarUrl } from '@/lib/utils';

interface PatientProfilePhotoFieldProps {
  value: File | null;
  existingUrl?: string | null;
  disabled?: boolean;
  label: string;
  hint: string;
  uploadLabel: string;
  changeLabel: string;
  editorTitle: string;
  alt: string;
  onChange: (file: File | null) => void;
}

/**
 * Patient identity photo field shared by the patient sheet and the inline
 * patient form in the order wizard. The edit dialog is the same crop/rotate/
 * flip workflow used by order images, so photos are normalized before upload.
 *
 * The photo is uploaded with the form, so until then it lives in the form
 * state; the field keeps the picked ORIGINAL and its edits beside it, and
 * « Modifier » reopens the editor where the doctor left it (with
 * « Rétablir l'original ») instead of re-editing an already edited copy.
 */
export function PatientProfilePhotoField({
  value,
  existingUrl,
  disabled = false,
  label,
  hint,
  uploadLabel,
  changeLabel,
  editorTitle,
  alt,
  onChange,
}: PatientProfilePhotoFieldProps) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [editor, setEditor] = useState<{ file: File; edits: PhotoEdits } | null>(null);
  // The original behind `value` and its edits (null: nothing re-editable).
  const [edited, setEdited] = useState<{
    original: File;
    edits: PhotoEdits;
    result: File;
  } | null>(null);
  const canAdjust = !!value && edited?.result === value;
  const localPreview = useMemo(
    () => (value ? URL.createObjectURL(value) : null),
    [value],
  );

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const imageUrl = localPreview ?? getAvatarUrl(existingUrl);

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div className="rounded-lg border bg-muted/20 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Avatar className="size-16 shrink-0 ring-2 ring-background ring-offset-1 ring-offset-border">
            {imageUrl ? <AvatarImage src={imageUrl} alt={alt} /> : null}
            <AvatarFallback className="bg-primary/10 text-primary">
              <Camera className="size-6" aria-hidden="true" />
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{label}</p>
            <p className="mt-0.5 max-w-md text-xs leading-relaxed text-muted-foreground">
              {hint}
            </p>
          </div>
        </div>

        <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-2 sm:flex">
          {canAdjust && edited && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 gap-1.5 font-semibold sm:h-8"
              disabled={disabled}
              onClick={() => setEditor({ file: edited.original, edits: edited.edits })}
            >
              <Pencil className="size-4" aria-hidden="true" />
              {t('common.edit')}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 gap-1.5 font-semibold sm:h-8"
            disabled={disabled}
            onClick={openPicker}
          >
            <Upload className="size-4" aria-hidden="true" />
            {value || existingUrl ? changeLabel : uploadLabel}
          </Button>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          disabled={disabled}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = '';
            if (file) setEditor({ file, edits: NO_EDITS });
          }}
        />
      </div>

      <ImageEditDialog
        file={editor?.file ?? null}
        initialEdits={editor?.edits}
        title={editorTitle}
        onCancel={() => setEditor(null)}
        onConfirm={(file, edits) => {
          if (editor) setEdited({ original: editor.file, edits, result: file });
          onChange(file);
          setEditor(null);
        }}
      />
    </div>
  );
}

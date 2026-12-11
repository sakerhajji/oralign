'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
  Check,
  Crop as CropIcon,
  FlipHorizontal,
  FlipVertical,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Undo2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/lang-context';
import {
  FULL_BOX,
  NO_EDITS,
  cropOnScreen,
  drawPhoto,
  flipHorizontal,
  flipVertical,
  isUnedited,
  orientedSize,
  renderPlan,
  rotateLeft,
  rotateRight,
  withCropFromScreen,
  type PhotoEdits,
} from '@/lib/orders/photo-edit';

// Zoom range used by the crop-mode slider. The minimum is 1× because going
// below "fits the editor" gains nothing — react-image-crop already lets
// the user draw arbitrarily small rectangles. The maximum is 4× because
// past that the displayed image becomes pixelated on small source photos
// and the crop precision gain is illusory.
const ZOOM_MIN = 1;
const ZOOM_MAX = 4;
const ZOOM_STEP = 0.25;

// In crop mode the image is contain-fitted to the editor canvas MINUS this
// inset (px) on every side. react-image-crop renders its edge & corner drag
// handles centred ON the selection boundary, so when a full-frame selection
// sits flush against the canvas edge the top/bottom/corner handles land on
// (and get clipped by) the canvas border — only the left/right mid handles
// stay grabbable. The inset keeps the whole image (and therefore every
// handle) clear of the border so the user can trim ANY side.
const CROP_CANVAS_INSET = 28;

// A small source photo is allowed to scale UP to fill the inset canvas so its
// crop surface and handles are a comfortable size to drag. The crop is stored
// in fractions and mapped to natural pixels only when the file is rendered,
// so scaling the DISPLAY never changes the saved pixels — this cap is purely
// about display ergonomics (no tiny thumbnail blown up into a blurry wall).
const CROP_MAX_DISPLAY_UPSCALE = 6;

// On-screen previews are rendered at most this long on their long edge:
// sharp at the 4× crop zoom of a phone, and fast to re-render on every tap.
// The saved file is rendered from the full-size original, never from this.
const PREVIEW_MAX_EDGE = 2048;

// Phone first: 44 px+ under a finger, the compact desktop size from sm up.
const TAP = 'h-11 sm:h-9';

export interface ImageEditDialogProps {
  /** The ORIGINAL photo (as picked, or as stored). Null = closed. */
  file: File | null;
  /**
   * Edits to continue from (a draft kept in the browser). Read when a new
   * `file` opens; "Restore the original" goes back to no edits.
   */
  initialEdits?: PhotoEdits | null;
  /** Reference / example image shown next to the editor so the user can compare. */
  referenceImage?: string;
  /** Short label for the slot (e.g. "Smile photo") — shown in the title. */
  title: string;
  /** Label of the main button (default « Utiliser cette image »). */
  saveLabel?: string;
  /** The caller keeps the edits on the device until saved: say so. */
  keepsDraft?: boolean;
  /** Every change of the edits (to keep a draft). */
  onEditsChange?: (edits: PhotoEdits) => void;
  /** Closed without saving; receives the edits as they stand. */
  onCancel: (edits: PhotoEdits) => void;
  /**
   * The photo as shown: rotation / mirror / crop rendered into the pixels
   * from the original in ONE encode. Unedited = the original file itself.
   */
  onConfirm: (edited: File, edits: PhotoEdits) => void;
}

/**
 * Photo editor — crop, rotate 90° left / right, mirror left-right / top-
 * bottom, phone first.
 *
 * The edits are a state relative to the original (lib/orders/photo-edit),
 * never a chain of re-encoded buffers. Everything on screen is a render of
 * the original through that state, crop mode included: crop mode shows the
 * turned / mirrored photo (the old editor showed the unturned buffer there,
 * so a rotation looked lost the moment the doctor pressed « Recadrer »),
 * pre-selects the current crop, and a crop can be widened again. Saving
 * renders the original once at full size, so rotate → crop → rotate →
 * crop → mirror costs a single JPEG encode, and an unedited photo is
 * passed on untouched (no re-encode at all).
 */
export function ImageEditDialog({
  file,
  initialEdits,
  referenceImage,
  title,
  saveLabel,
  keepsDraft = false,
  onEditsChange,
  onCancel,
  onConfirm,
}: ImageEditDialogProps) {
  const { t } = useT();
  const [edits, setEdits] = useState<PhotoEdits>(initialEdits ?? NO_EDITS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Crop state — the selection rectangle in PERCENT of the turned /
  // mirrored full photo (resolution- and zoom-independent). Applying it
  // maps it back onto the original (withCropFromScreen).
  const [cropMode, setCropMode] = useState(false);
  const [crop, setCrop] = useState<Crop | undefined>(undefined);
  // Zoom factor in crop mode. Drives the explicit px width/height of the
  // contain-fitted crop image (see `cropFit`).
  const [zoom, setZoom] = useState(1);

  // A new photo opens a new session: its own edits, out of crop mode.
  // (State adjusted during render, React's pattern for "reset on prop".)
  const [session, setSession] = useState<File | null>(file);
  if (file !== session) {
    setSession(file);
    setEdits(initialEdits ?? NO_EDITS);
    setCropMode(false);
    setCrop(undefined);
    setZoom(1);
    setError(null);
    setBusy(false);
  }

  const apply = (next: PhotoEdits) => {
    if (next === edits) return;
    setEdits(next);
    setError(null);
    onEditsChange?.(next);
  };

  // ── The original, decoded once ───────────────────────────────────────
  const [source, setSource] = useState<DecodedPhoto | null>(null);
  const [undecodable, setUndecodable] = useState(false);
  useEffect(() => {
    setSource(null);
    setUndecodable(false);
    if (!file) return;
    const url = URL.createObjectURL(file);
    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!cancelled) setSource({ img, url, w: img.naturalWidth, h: img.naturalHeight });
    };
    // A format the browser cannot draw (HEIC outside Safari…): the tools
    // stay off, the photo can still be saved as it is.
    img.onerror = () => {
      if (!cancelled) setUndecodable(true);
    };
    img.src = url;
    return () => {
      cancelled = true;
      revokeLater(url);
    };
  }, [file]);

  const previewType = file?.type === 'image/png' ? 'image/png' : 'image/jpeg';
  // What transform mode shows: the photo with every edit.
  const view = useRenderedPhoto(source, edits, previewType);
  // What crop mode shows: turned / mirrored, uncropped (the selection
  // carries the crop, so it can be moved or widened).
  const cropBaseEdits = useMemo<PhotoEdits | null>(
    () =>
      cropMode ? { turns: edits.turns, mirrored: edits.mirrored, crop: FULL_BOX } : null,
    [cropMode, edits.turns, edits.mirrored],
  );
  const cropBase = useRenderedPhoto(source, cropBaseEdits, previewType);

  // ── Editor canvas measurement ────────────────────────────────────────
  // The crop image is sized to CONTAIN-fit this box at zoom 1 (so
  // portrait, landscape AND square photos are fully visible without being
  // clipped), then scaled up from that fit by the zoom slider. Measured
  // with a ResizeObserver so the fit follows viewport changes / phone
  // rotation / dialog resize.
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number } | null>(
    null,
  );
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Seed synchronously — the observer's first async callback can lag a
    // frame. This effect re-attaches whenever the dialog (re)opens [dep:
    // file]: with empty deps it ran before the Radix dialog had mounted
    // its content, `canvasRef` was null and the cropper deadlocked on a
    // spinner.
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCanvasSize({ w: rect.width, h: rect.height });
    }
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr && cr.width > 0 && cr.height > 0) {
        setCanvasSize({ w: cr.width, h: cr.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [file]);

  // CONTAIN-fit size of the crop image: the largest size inside the editor
  // canvas (minus the handle-clearance inset) keeping the TURNED photo's
  // aspect ratio, capped at CROP_MAX_DISPLAY_UPSCALE of its real pixels,
  // times the zoom. The cropper gets this explicit px size, so its
  // selection matches what the user sees; the selection itself is kept in
  // percent, so the saved pixels never depend on this display size.
  const cropFit = useMemo(() => {
    if (!canvasSize || !source) return null;
    if (canvasSize.w <= 0 || canvasSize.h <= 0) return null;
    const oriented = orientedSize(edits, { w: source.w, h: source.h });
    const availW = Math.max(1, canvasSize.w - CROP_CANVAS_INSET * 2);
    const availH = Math.max(1, canvasSize.h - CROP_CANVAS_INSET * 2);
    const containScale = Math.min(availW / oriented.w, availH / oriented.h);
    const scale = Math.min(containScale, CROP_MAX_DISPLAY_UPSCALE) * zoom;
    return {
      width: Math.max(1, Math.round(oriented.w * scale)),
      height: Math.max(1, Math.round(oriented.h * scale)),
    };
  }, [canvasSize, source, edits, zoom]);

  // When the user changes zoom in crop mode, re-centre the scroll viewport on
  // the middle of the photo. Without this a zoom-in throws the view to the
  // top-left corner (auto-margin centring collapses once the image overflows),
  // which feels like the image "jumped". Centring keeps the focus stable.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !cropMode) return;
    el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
    el.scrollTop = Math.max(0, (el.scrollHeight - el.clientHeight) / 2);
  }, [zoom, cropMode, cropFit]);

  // ── Actions ──────────────────────────────────────────────────────────
  const ready = !!source && !busy;
  const edited = !isUnedited(edits);

  const enterCropMode = () => {
    // Pre-select the current crop on the turned photo: the first visit
    // covers the whole frame (so « Appliquer » without dragging changes
    // nothing), a later visit shows the last crop, ready to adjust.
    const box = cropOnScreen(edits);
    setCrop({
      unit: '%',
      x: box.x * 100,
      y: box.y * 100,
      width: box.w * 100,
      height: box.h * 100,
    });
    setZoom(1);
    setError(null);
    setCropMode(true);
  };

  const leaveCropMode = () => {
    setCropMode(false);
    setCrop(undefined);
    setZoom(1);
  };

  const applyCrop = () => {
    if (!crop || crop.width <= 0 || crop.height <= 0) {
      setError(t('orderForm.files.imageEdit.errorPickRegion'));
      return;
    }
    // An untouched selection returns the same edits: nothing re-renders.
    apply(
      withCropFromScreen(edits, {
        x: crop.x / 100,
        y: crop.y / 100,
        w: crop.width / 100,
        h: crop.height / 100,
      }),
    );
    leaveCropMode();
  };

  const restoreOriginal = () => {
    apply(NO_EDITS);
    leaveCropMode();
  };

  const close = () => {
    if (busy) return;
    onCancel(edits);
  };

  const save = async () => {
    if (!file || busy) return;
    // Nothing to render (or nothing the browser can draw): the original
    // goes as it is — no lossy re-encode.
    if (!source || isUnedited(edits)) {
      onConfirm(file, edits);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const type = outputTypeFor(file);
      const blob = await renderPhoto(source, edits, {}, type, 0.95);
      const finalType = blob.type || type;
      onConfirm(
        new File([blob], fileNameFor(file.name, finalType), {
          type: finalType,
          lastModified: Date.now(),
        }),
        edits,
      );
    } catch {
      setError(t('orderForm.files.imageEdit.errorSaveEdits'));
    } finally {
      setBusy(false);
    }
  };

  const shown = cropMode ? cropBase : view;
  const previewFailed = shown.failed;

  // The re-render badge appears only past 200 ms: most renders finish
  // well before, and a badge blinking on every tap would be noise.
  const [slowRender, setSlowRender] = useState(false);
  useEffect(() => {
    if (!shown.pending) {
      setSlowRender(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowRender(true), 200);
    return () => window.clearTimeout(timer);
  }, [shown.pending]);

  return (
    <Dialog
      open={!!file}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        // A stray tap beside the photo must not close the editor.
        onInteractOutside={(event) => event.preventDefault()}
        // Escape leaves crop mode first, then closes.
        onEscapeKeyDown={(event) => {
          if (cropMode) {
            event.preventDefault();
            leaveCropMode();
          }
        }}
        className={cn(
          // Phone: a full-screen editor — the photo gets every free pixel.
          'flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none p-0',
          // From sm up: a centred window.
          'sm:h-auto sm:max-h-[95dvh] sm:w-[min(96vw,880px)] sm:max-w-none sm:rounded-xl',
        )}
      >
        <header className="flex items-center gap-2 border-b px-3 py-2 sm:px-5 sm:py-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-sm font-semibold leading-tight sm:text-base">
              {t('orderForm.files.imageEdit.title', {
                slot: title.toLowerCase(),
              })}
            </DialogTitle>
            <DialogDescription className="mt-0.5 line-clamp-2 text-xs leading-snug">
              {keepsDraft
                ? t('photoEdit.keptOnDevice')
                : t('orderForm.files.imageEdit.subtitle')}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 sm:size-9"
            onClick={close}
            disabled={busy}
            aria-label={t('photoEdit.close')}
            title={t('photoEdit.close')}
          >
            <X className="size-5 sm:size-4" />
          </Button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 sm:grid sm:flex-none sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-5 sm:p-5">
          {/* Editor canvas. The checker pattern is a neutral, ignore-the-
              background frame. In crop mode it scrolls so a zoomed-in photo
              can be panned to any edge. */}
          <div
            ref={canvasRef}
            className={cn(
              'oralign-crop-canvas relative flex min-h-[220px] flex-1 items-center rounded-lg border bg-[linear-gradient(135deg,_#f8fafc_25%,_#f1f5f9_25%,_#f1f5f9_50%,_#f8fafc_50%,_#f8fafc_75%,_#f1f5f9_75%)] bg-[length:24px_24px] sm:h-[55vh] sm:flex-none',
              // `safe center` centres while the image fits but falls back to
              // start-alignment once it overflows, so every edge stays
              // scrollable (plain `justify-center` strands the left side of
              // a zoomed wide photo at a negative offset).
              cropMode
                ? 'overflow-auto [justify-content:safe_center]'
                : 'justify-center overflow-hidden',
            )}
          >
            {undecodable ? (
              <p className="mx-6 text-center text-sm text-muted-foreground">
                {t('photoEdit.errorDecode')}
              </p>
            ) : !shown.url ? (
              <Loader2
                className="h-6 w-6 animate-spin text-muted-foreground"
                aria-label={t('common.loading')}
              />
            ) : cropMode ? (
              // Crop mode — react-image-crop drives the selection on the
              // TURNED photo. Before the canvas is measured the image is
              // capped by the viewport (`maxHeight: 60vh`), never by a
              // `100%` that react-image-crop's auto-height wrapper ignores.
              <ReactCrop
                crop={crop}
                onChange={(_, percentCrop) => setCrop(percentCrop)}
                keepSelection
                ruleOfThirds
                // `m-auto` centres the cropper when it fits AND keeps it
                // scrollable to every corner once zoom makes it overflow.
                className="m-auto"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shown.url}
                  alt={t('photoEdit.cropAlt')}
                  draggable={false}
                  className="block select-none"
                  style={
                    cropFit
                      ? { width: cropFit.width, height: cropFit.height }
                      : { maxWidth: '100%', maxHeight: '60vh' }
                  }
                />
              </ReactCrop>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={shown.url}
                src={shown.url}
                alt={t('photoEdit.previewAlt')}
                draggable={false}
                className="max-h-full max-w-full select-none object-contain animate-in fade-in-0 duration-150 motion-reduce:animate-none"
              />
            )}

            {/* Re-render in flight (a tap on a big photo): a quiet badge,
                shown only if it lasts, so quick renders never flicker. */}
            {slowRender && shown.url && (
              <span
                className="pointer-events-none absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-background/90 shadow-sm ring-1 ring-border"
                aria-hidden
              >
                <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
              </span>
            )}
          </div>

          {/* Reference photo — a compact strip on phones, a full column
              from sm up. */}
          <aside className="flex shrink-0 items-center gap-3 rounded-lg border bg-muted/30 p-1.5 sm:flex-col sm:items-stretch sm:p-3">
            <div className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-md border bg-background sm:h-[180px] sm:w-full">
              {referenceImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={referenceImage}
                  alt={`${title} reference`}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="px-1 text-center text-[11px] text-muted-foreground">
                  {t('orderForm.files.imageEdit.noReference')}
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t('orderForm.files.imageEdit.reference')}
              </p>
              <p className="text-[11px] leading-tight text-muted-foreground">
                {t('orderForm.files.imageEdit.referenceHint')}
              </p>
            </div>
          </aside>
        </div>

        <footer className="space-y-2 border-t bg-muted/30 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          {(error || previewFailed) && (
            <p role="alert" className="px-1 text-xs text-destructive">
              {error ?? t('photoEdit.errorPreview')}
            </p>
          )}

          {cropMode ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {/* Zoom — the slider for precision, -/+ for a one-tap step.
                  Past 1× the canvas scrolls so any region can be reached. */}
              <div className="flex items-center gap-1 rounded-lg border bg-background px-1 sm:gap-2 sm:px-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 sm:size-8"
                  onClick={() =>
                    setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)))
                  }
                  disabled={busy || zoom <= ZOOM_MIN}
                  aria-label={t('orderForm.files.imageEdit.zoomOut')}
                >
                  <Minus className="size-4" />
                </Button>
                <input
                  type="range"
                  min={ZOOM_MIN}
                  max={ZOOM_MAX}
                  step={ZOOM_STEP}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  disabled={busy}
                  aria-label={t('orderForm.files.imageEdit.zoomLabel')}
                  className="h-11 min-w-0 flex-1 cursor-pointer accent-primary disabled:opacity-50 sm:h-8 sm:w-32 sm:flex-none"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 sm:size-8"
                  onClick={() =>
                    setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)))
                  }
                  disabled={busy || zoom >= ZOOM_MAX}
                  aria-label={t('orderForm.files.imageEdit.zoomIn')}
                >
                  <Plus className="size-4" />
                </Button>
                <span className="w-10 pr-1 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                  {zoom.toFixed(2)}×
                </span>
              </div>

              <p className="px-1 text-xs text-muted-foreground sm:hidden">
                {t('photoEdit.cropHintShort')}
              </p>

              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button
                  type="button"
                  variant="outline"
                  className={cn(TAP, 'font-semibold')}
                  onClick={leaveCropMode}
                  disabled={busy}
                  aria-label={t('orderForm.files.imageEdit.cancelCrop')}
                >
                  <span className="sm:hidden">{t('photoEdit.cancelCropShort')}</span>
                  <span className="hidden sm:inline">
                    {t('orderForm.files.imageEdit.cancelCrop')}
                  </span>
                </Button>
                <Button
                  type="button"
                  className={cn(TAP, 'gap-1.5 font-semibold')}
                  onClick={applyCrop}
                  disabled={!ready || !crop || crop.width <= 0 || crop.height <= 0}
                  aria-label={t('orderForm.files.imageEdit.applyCrop')}
                >
                  <Check className="size-4" />
                  <span className="sm:hidden">{t('photoEdit.applyCropShort')}</span>
                  <span className="hidden sm:inline">
                    {t('orderForm.files.imageEdit.applyCrop')}
                  </span>
                </Button>
              </div>
            </div>
          ) : (
            // Tools then actions; from sm up they share a row when the
            // window is wide enough, else the actions wrap to their own
            // row, kept at the right (the save button never leaves the
            // window).
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
              <div
                role="toolbar"
                aria-label={t('photoEdit.toolbar')}
                className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:gap-2"
              >
                <ToolButton
                  icon={CropIcon}
                  label={t('orderForm.files.imageEdit.crop')}
                  onClick={enterCropMode}
                  disabled={!ready}
                />
                <ToolButton
                  icon={RotateCcw}
                  label={t('orderForm.files.imageEdit.rotateLeft')}
                  shortLabel={t('photoEdit.rotateLeftShort')}
                  onClick={() => apply(rotateLeft(edits))}
                  disabled={!ready}
                />
                <ToolButton
                  icon={RotateCw}
                  label={t('orderForm.files.imageEdit.rotateRight')}
                  shortLabel={t('photoEdit.rotateRightShort')}
                  onClick={() => apply(rotateRight(edits))}
                  disabled={!ready}
                />
                <ToolButton
                  icon={FlipHorizontal}
                  label={t('orderForm.files.imageEdit.flipHorizontal')}
                  onClick={() => apply(flipHorizontal(edits))}
                  disabled={!ready}
                />
                <ToolButton
                  icon={FlipVertical}
                  label={t('orderForm.files.imageEdit.flipVertical')}
                  onClick={() => apply(flipVertical(edits))}
                  disabled={!ready}
                />
              </div>

              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 sm:ml-auto sm:flex sm:items-center">
                <Button
                  type="button"
                  variant="ghost"
                  className={cn(TAP, 'gap-1.5 px-3 font-semibold')}
                  onClick={restoreOriginal}
                  disabled={busy || !edited}
                >
                  <Undo2 className="size-4" />
                  {t('photoEdit.restoreOriginal')}
                </Button>
                <Button
                  type="button"
                  className={cn(TAP, 'gap-2 px-4 font-semibold')}
                  onClick={save}
                  disabled={busy || !file || (!source && !undecodable)}
                >
                  {busy ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t('photoEdit.saving')}
                    </>
                  ) : (
                    saveLabel ?? t('orderForm.files.imageEdit.useImage')
                  )}
                </Button>
              </div>
            </div>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One photo tool: icon over a short label in a 5-column row on phones
 * (56 px tall), icon + full label from sm up.
 */
function ToolButton({
  icon: Icon,
  label,
  shortLabel,
  onClick,
  disabled,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  shortLabel?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="h-14 min-w-0 flex-col gap-1 px-1 text-[11px] leading-none font-semibold sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm"
    >
      <Icon className="size-5 shrink-0 sm:size-4" />
      <span className="max-w-full truncate sm:hidden">{shortLabel ?? label}</span>
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}

// ── Rendering ─────────────────────────────────────────────────────────────

interface DecodedPhoto {
  img: HTMLImageElement;
  /** Object URL of the original (owned by the decode effect). */
  url: string;
  w: number;
  h: number;
}

/**
 * The photo rendered through `edits` as an object URL for an <img>. No
 * edits = the original's own URL (nothing rendered). `pending` while a
 * newer render is on its way (the previous image stays up meanwhile).
 */
function useRenderedPhoto(
  source: DecodedPhoto | null,
  edits: PhotoEdits | null,
  type: string,
): { url: string | null; pending: boolean; failed: boolean } {
  const [rendered, setRendered] = useState<{
    url: string | null;
    for: PhotoEdits | null;
    failed: boolean;
  }>({ url: null, for: null, failed: false });
  const owned = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const show = (url: string | null, own: boolean, forEdits: PhotoEdits | null, failed = false) => {
      const previous = owned.current;
      owned.current = own ? url : null;
      setRendered({ url, for: forEdits, failed });
      if (previous && previous !== url) revokeLater(previous);
    };
    if (!source || !edits) {
      show(null, false, null);
      return;
    }
    if (isUnedited(edits)) {
      show(source.url, false, edits);
      return;
    }
    renderPhoto(source, edits, { maxEdge: PREVIEW_MAX_EDGE }, type, 0.9).then(
      (blob) => {
        if (cancelled) return;
        show(URL.createObjectURL(blob), true, edits);
      },
      () => {
        if (cancelled) return;
        setRendered((current) => ({ ...current, for: edits, failed: true }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, edits, type]);

  useEffect(
    () => () => {
      if (owned.current) revokeLater(owned.current);
      owned.current = null;
    },
    [],
  );

  return {
    url: rendered.url,
    pending: !!edits && rendered.for !== edits,
    failed: rendered.failed,
  };
}

/**
 * Frees an object URL a little later: an <img> may still be fetching it
 * when it is replaced (and React's dev double effects start a load they
 * cancel at once), and revoking under a live fetch logs a load error.
 */
function revokeLater(url: string) {
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Draws the original through `edits` on a canvas and encodes it. */
async function renderPhoto(
  source: DecodedPhoto,
  edits: PhotoEdits,
  limits: { maxEdge?: number },
  type: string,
  quality: number,
): Promise<Blob> {
  const plan = renderPlan(edits, { w: source.w, h: source.h }, limits);
  const canvas = document.createElement('canvas');
  canvas.width = plan.width;
  canvas.height = plan.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.imageSmoothingQuality = 'high';
  drawPhoto(ctx, source.img, plan);
  const blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), type, quality),
  );
  // Free the bitmap now (iOS keeps canvas memory until GC otherwise).
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('Browser could not encode the edited image.');
  return blob;
}

/**
 * Keep the photo's own format when a canvas can write it back; anything
 * else (HEIC decoded by Safari, GIF…) becomes JPEG. Most dental cameras
 * emit JPEG / PNG, so this is rarely hit.
 */
function outputTypeFor(file: File): string {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    ? file.type
    : 'image/jpeg';
}

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * The name follows the bytes: a HEIC re-encoded as JPEG must not keep
 * `.heic` (the upload checks names against contents).
 */
function fileNameFor(name: string, type: string): string {
  const ext = EXTENSION[type];
  if (!ext) return name;
  const dot = name.lastIndexOf('.');
  const current = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  if (current === ext || (ext === 'jpg' && current === 'jpeg')) return name;
  return `${dot > 0 ? name.slice(0, dot) : name}.${ext}`;
}

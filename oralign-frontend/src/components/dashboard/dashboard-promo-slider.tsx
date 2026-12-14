'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/lang-context';
import { useAuth } from '@/lib/providers/auth-provider';
import { giftFonts } from '@/components/welcome-gift/fonts';
import { GIFT_STILL } from '@/components/welcome-gift/welcome-gift-parts';
import {
  useWelcomeGiftOffer,
  WelcomeGiftOfferBody,
} from '@/components/welcome-gift/welcome-gift-banner';
import styles from '@/components/welcome-gift/welcome-gift.module.css';

/** Time on each slide while the slider plays by itself. */
const AUTOPLAY_MS = 8000;

/** Touch-sized on phones, compact from sm (the dashboard's TAP rule). */
const TAP = 'size-11 sm:size-9 pointer-coarse:size-12';

const MONITORING_STEPS = ['step1', 'step2', 'step3'] as const;

type SlideKey = 'gift' | 'monitoring' | 'packs';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
}

/**
 * The dentist dashboard's slider, in the brand's black box (owner's
 * request, 2026-12-14): the welcome gift while there is one, the
 * mid-treatment monitoring, then the packs page.
 *
 * A horizontal scroll-snap track, so a phone swipes it natively; the
 * dots and arrows scroll the same track and the visible slide is read
 * back from its scroll position. It moves by itself every 8 s until the
 * dentist takes over (dots, arrows, a touch on the track), holds still
 * while hovered or focused, has a pause button, and never moves with
 * reduced motion. Shown only once the gift's answer is in, so slides do
 * not reshuffle under the reader.
 */
export function DashboardPromoSlider({
  canOrder,
  className,
}: {
  /** The gift's "New order" CTA is pointless while ordering is closed. */
  canOrder: boolean;
  className?: string;
}) {
  const { t } = useT();
  const { isDentist } = useAuth();
  const { offer, settled } = useWelcomeGiftOffer();
  const reducedMotion = usePrefersReducedMotion();

  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);

  const slides: SlideKey[] = offer ? ['gift', 'monitoring', 'packs'] : ['monitoring', 'packs'];
  const count = slides.length;
  const autoplay = playing && !reducedMotion && count > 1;

  const scrollToSlide = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track) return;
      track.scrollTo({
        left: index * track.clientWidth,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion],
  );

  // The dentist took over: stop the clock and go where asked.
  const goTo = (index: number) => {
    setPlaying(false);
    scrollToSlide((index + count) % count);
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    setActive(Math.min(Math.max(index, 0), count - 1));
  };

  useEffect(() => {
    if (!autoplay || held) return;
    const timer = window.setTimeout(() => scrollToSlide((active + 1) % count), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoplay, held, active, count, scrollToSlide]);

  if (!isDentist || !settled) return null;

  const renderSlide = (key: SlideKey) => {
    if (key === 'gift' && offer) {
      return <WelcomeGiftOfferBody offer={offer} showCta={canOrder} />;
    }
    if (key === 'monitoring') return <MonitoringSlide />;
    return <PacksSlide />;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('dashboardPromo.label')}
      className={cn('flex flex-col gap-2', className)}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
      }}
    >
      <div
        className={cn(
          styles.root,
          giftFonts,
          'overflow-hidden rounded-2xl bg-(--wg-ink) text-(--wg-porcelain)',
        )}
      >
        <div
          ref={trackRef}
          onScroll={onScroll}
          onTouchStart={() => setPlaying(false)}
          aria-live={autoplay && !held ? 'off' : 'polite'}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((key, index) => (
            <div
              key={key}
              role="group"
              aria-roledescription="slide"
              aria-label={t('dashboardPromo.slideOf', { n: index + 1, total: count })}
              className="w-full shrink-0 snap-start snap-always"
            >
              {renderSlide(key)}
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center">
            {slides.map((key, index) => (
              <button
                key={key}
                type="button"
                onClick={() => goTo(index)}
                aria-label={t('dashboardPromo.goTo', { n: index + 1 })}
                aria-current={index === active ? 'true' : undefined}
                className={cn(
                  TAP,
                  'flex items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none',
                    index === active ? 'w-6 bg-foreground' : 'w-1.5 bg-muted-foreground/40',
                  )}
                />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {!reducedMotion && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={TAP}
                onClick={() => setPlaying((value) => !value)}
                aria-label={playing ? t('dashboardPromo.pause') : t('dashboardPromo.play')}
              >
                {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={TAP}
              onClick={() => goTo(active - 1)}
              aria-label={t('dashboardPromo.previous')}
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={TAP}
              onClick={() => goTo(active + 1)}
              aria-label={t('dashboardPromo.next')}
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * The owner's « Monitoring à mi-traitement » card, word for word, on ink:
 * the packs it comes with as an amber-ringed badge, the three steps
 * (side by side from lg, stacked before), the promise underneath.
 */
function MonitoringSlide() {
  const { t } = useT();
  return (
    <div className="flex h-full flex-col items-start p-6 sm:p-8 lg:p-10">
      <p className="rounded-full border border-(--wg-amber) px-3 py-1 text-[12px] font-medium tracking-[0.14em] uppercase">
        {t('dashboardPromo.monitoring.packs')}
      </p>
      <h2 className={cn(styles.display, 'mt-4 text-[26px] leading-[1.12] sm:text-[30px]')}>
        {t('dashboardPromo.monitoring.title')}
      </h2>
      <ol className="mt-6 grid w-full gap-4 lg:grid-cols-3 lg:gap-8">
        {MONITORING_STEPS.map((step, index) => (
          <li key={step} className="flex gap-3 text-[16px] leading-[1.5]">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-(--wg-amber) text-[14px] font-semibold text-(--wg-ink) tabular-nums"
            >
              {index + 1}
            </span>
            <span className="pt-0.5 text-pretty">{t(`dashboardPromo.monitoring.${step}`)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 w-full border-t border-(--wg-rule) pt-5">
        <p className="max-w-[60ch] text-[16px] leading-[1.6] text-pretty text-(--wg-mute)">
          {t('dashboardPromo.monitoring.outro')}
        </p>
      </div>
    </div>
  );
}

/**
 * To the packs page: the study deduction in the owner's words (the same
 * keys as the packs page's ticker, emphasis in amber italics there too),
 * with the brand film's still of the box.
 */
function PacksSlide() {
  const { t } = useT();
  return (
    // Same frame as the gift's panel (welcome-gift-banner.tsx).
    <div className="flex h-full flex-col md:grid md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="order-2 flex flex-1 flex-col items-start p-6 sm:p-8 md:order-1 lg:p-10">
        <h2 className={cn(styles.display, 'max-w-[22ch] text-[26px] leading-[1.12] sm:text-[30px]')}>
          {t('dashboardPromo.packs.title')}
        </h2>
        <p className="mt-3 max-w-[48ch] text-[18px] leading-[1.55] text-pretty">
          {t('packEstimate.overview.band')}{' '}
          <em className="text-(--wg-amber)">{t('packEstimate.overview.bandEmphasis')}</em>
        </p>
        <div className="mt-auto pt-7">
          <Link
            href="/dashboard/packs"
            className={cn(
              styles.action,
              'inline-flex h-12 items-center rounded-full px-7 text-[16px] font-medium',
            )}
          >
            {t('dashboardPromo.packs.cta')}
          </Link>
        </div>
      </div>
      <div className="relative order-1 aspect-[16/7] md:order-2 md:aspect-auto md:min-h-[260px]">
        <Image
          src={GIFT_STILL}
          alt=""
          fill
          sizes="(min-width: 768px) 42vw, 100vw"
          className="object-cover object-[50%_66%]"
        />
      </div>
    </div>
  );
}

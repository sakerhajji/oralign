'use client';

import { useId } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/lang-context';
import { useAuth } from '@/lib/providers/auth-provider';
import { useWelcomeGiftStatus } from '@/lib/hooks/use-welcome-gift';
import { useTvaRate } from '@/lib/hooks/use-company-billing';
import type { WelcomeGiftStatus } from '@/lib/api/welcome-gift.service';
import { formatGiftAmount, giftAmountsTtc, splitAroundSlot } from './format';
import { giftFonts } from './fonts';
import { GIFT_BOX } from './welcome-gift-parts';
import styles from './welcome-gift.module.css';

/** A gift the signed-in dentist can still use, with its TTC value. */
export interface WelcomeGiftOffer {
  status: WelcomeGiftStatus;
  totalTtc: number;
}

/**
 * The dentist's unused gift, or null (loading, error, used, switched
 * off, worth nothing, every other role: the status query is not even
 * fired for them). `settled` turns true once that answer is final, so
 * a caller laying out several panels does not reshuffle them later.
 */
export function useWelcomeGiftOffer(): { offer: WelcomeGiftOffer | null; settled: boolean } {
  const { isDentist } = useAuth();
  const { data: status, isError } = useWelcomeGiftStatus();
  // The value is TTC (what the practitioner would have paid: prices are
  // HT, TVA added): the server's figure, else computed once the rate is
  // known.
  const liveRate = useTvaRate(isDentist);
  const tvaRate = status?.tvaRate ?? liveRate;

  if (!isDentist || isError) return { offer: null, settled: true };
  if (!status) return { offer: null, settled: false };
  if (!status.eligible) return { offer: null, settled: true };
  const totalTtc =
    status.totalTtc ?? (tvaRate !== null ? giftAmountsTtc(status, tvaRate).total : null);
  if (totalTtc === null) return { offer: null, settled: false };
  return { offer: { status, totalTtc }, settled: true };
}

/**
 * The gift's panel on ink: text at the start, the owner's studio shot
 * of the box at the end (on top on a phone). Shared by the banner below
 * and the dashboard's slider; the caller supplies the ink frame.
 */
export function WelcomeGiftOfferBody({
  offer,
  titleId,
  showCta = true,
}: {
  offer: WelcomeGiftOffer;
  titleId?: string;
  /** Hide the CTA where the page already offers "New order". */
  showCta?: boolean;
}) {
  const { t } = useT();
  const { status } = offer;

  // First case keeps the owner's copy; a current practitioner gets the
  // "next case" variant (the value line is shared).
  const copy = status.firstCase ? 'welcomeGift.banner' : 'welcomeGift.banner.later';
  const total = formatGiftAmount(offer.totalTtc, status.currency);
  const [valueBefore, valueAfter] = splitAroundSlot(
    (vars) => t('welcomeGift.banner.value', vars),
    'total',
  );

  return (
    // A column on a phone (a grid there would let the picture's aspect
    // ratio widen the track inside a taller slide), side by side from md.
    // The CTA sits at the foot, so it lines up from one slide to the next.
    <div className="flex h-full flex-col md:grid md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="order-2 flex flex-1 flex-col items-start p-6 sm:p-8 md:order-1 lg:p-10">
        <h2
          id={titleId}
          className={cn(styles.display, 'max-w-[22ch] text-[26px] leading-[1.12] sm:text-[30px]')}
        >
          {t(`${copy}.title`)}
        </h2>
        <p className="mt-3 max-w-[52ch] text-[16px] leading-[1.6] text-pretty text-(--wg-mute)">
          {status.cbctOffered
            ? t(`${copy}.bodyCbct`)
            : t(`${copy}.bodyTreatment`)}
        </p>
        <p className="mt-4 text-[16px] leading-[1.5] text-(--wg-mute)">
          {valueBefore}
          <span className="font-medium whitespace-nowrap text-(--wg-porcelain) tabular-nums">
            {total}
          </span>
          {valueAfter}
        </p>
        {status.cbctOffered && (
          <p className="mt-1.5 text-[14px] leading-[1.5] text-(--wg-mute)">
            {t(`${copy}.footnote`)}
          </p>
        )}
        {showCta && (
          <div className="mt-auto pt-7">
            <Link
              href="/dashboard/orders/new"
              className={cn(
                styles.action,
                'inline-flex h-12 items-center rounded-full px-7 text-[16px] font-medium',
              )}
            >
              {t(`${copy}.cta`)}
            </Link>
          </div>
        )}
      </div>

      {/* Light studio ground behind the shot while it loads; 16:9 on a
          phone keeps the whole box in the 3:2 picture. */}
      <div className="relative order-1 aspect-video bg-[#ececec] md:order-2 md:aspect-auto md:min-h-[260px]">
        <Image
          src={GIFT_BOX}
          alt=""
          fill
          sizes="(min-width: 768px) 42vw, 100vw"
          className="object-cover"
        />
      </div>
    </div>
  );
}

/**
 * "Your (first) Oralign gift is waiting" — shown to a dentist who has
 * not used the gift yet while it is on and worth something; the copy
 * says "first case" to a new practitioner and "next case" to one who
 * already submitted cases (`status.firstCase`). The brand's black box.
 * Renders nothing while loading, on error, once the gifted case is in,
 * and for every other role. The dashboard shows the same panel as the
 * first slide of its slider (dashboard-promo-slider.tsx).
 */
export function WelcomeGiftBanner({
  showCta = true,
  className,
}: {
  /** Hide the CTA where the page already offers "New order". */
  showCta?: boolean;
  className?: string;
}) {
  const { offer } = useWelcomeGiftOffer();
  const titleId = useId();
  if (!offer) return null;

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        styles.root,
        giftFonts,
        'overflow-hidden rounded-2xl bg-(--wg-ink) text-(--wg-porcelain)',
        className,
      )}
    >
      <WelcomeGiftOfferBody offer={offer} titleId={titleId} showCta={showCta} />
    </section>
  );
}

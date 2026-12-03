import { AppException } from '../../common/exceptions/app.exception';
import { TRANSFER_ERROR } from '../../common/exceptions/domain-error-codes';
import { latestInstant, recordedTransferDate } from './transfer-rules';

/**
 * The date of a transfer an admin records (POST …/record-bank-transfer):
 * a day on the Africa/Tunis calendar, today by default, never after
 * today; it becomes paidAt (now for today, noon Tunis for an earlier day).
 */
describe('recordedTransferDate', () => {
  // 10:15 in Tunis (UTC+1) on 2026-12-02.
  const now = new Date('2026-12-02T09:15:00.000Z');

  const refusal = (raw: unknown, at: Date = now): AppException => {
    try {
      recordedTransferDate(raw, at);
    } catch (error) {
      if (error instanceof AppException) return error;
      throw error;
    }
    throw new Error('expected a refusal');
  };

  it.each([undefined, null, '', '   '])(
    'absent (%p) is today, paid now',
    (raw) => {
      expect(recordedTransferDate(raw, now)).toEqual({
        day: '2026-12-02',
        paidAt: now,
      });
    },
  );

  it('today is paid at the very instant, as a confirmation would', () => {
    expect(recordedTransferDate(' 2026-12-02 ', now)).toEqual({
      day: '2026-12-02',
      paidAt: now,
    });
  });

  it('an earlier day is paid at noon Tunis (11:00 UTC)', () => {
    expect(recordedTransferDate('2026-11-28', now)).toEqual({
      day: '2026-11-28',
      paidAt: new Date('2026-11-28T11:00:00.000Z'),
    });
  });

  it('a day after today is a 400 TRANSFER_DATE_IN_FUTURE', () => {
    const error = refusal('2026-12-03');
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_DATE_IN_FUTURE);
  });

  it('today is the Tunis day: 00:30 in Tunis is already tomorrow in UTC terms', () => {
    // 2026-12-02 23:30 UTC = 2026-12-03 00:30 in Tunis.
    const lateUtc = new Date('2026-12-02T23:30:00.000Z');
    expect(recordedTransferDate('2026-12-03', lateUtc).day).toBe('2026-12-03');
    expect(refusal('2026-12-04', lateUtc).errorCode).toBe(
      TRANSFER_ERROR.TRANSFER_DATE_IN_FUTURE,
    );
  });

  it.each(['2026-02-30', '28/11/2026', '2026-11-2', 20261128])(
    'a malformed day (%p) is a 400 INVALID_DATE',
    (raw) => {
      const error = refusal(raw);
      expect(error.statusCode).toBe(400);
      expect(error.errorCode).toBe('INVALID_DATE');
    },
  );

  describe('never before the order (or quote) existed', () => {
    // Created 2026-11-20 at 00:30 in Tunis (23:30 UTC the day before).
    const created = new Date('2026-11-19T23:30:00.000Z');

    const tooEarly = (raw: unknown): AppException => {
      try {
        recordedTransferDate(raw, now, created);
      } catch (error) {
        if (error instanceof AppException) return error;
        throw error;
      }
      throw new Error('expected a refusal');
    };

    it('a day before its Tunis day is a 400 TRANSFER_DATE_TOO_EARLY naming the first allowed day', () => {
      for (const raw of ['2026-11-19', '2025-11-28']) {
        const error = tooEarly(raw);
        expect(error.statusCode).toBe(400);
        expect(error.errorCode).toBe(TRANSFER_ERROR.TRANSFER_DATE_TOO_EARLY);
        expect(error.details).toEqual({ earliest: '2026-11-20' });
      }
    });

    it('its own day and later are fine; absent is still today', () => {
      expect(recordedTransferDate('2026-11-20', now, created).day).toBe(
        '2026-11-20',
      );
      expect(recordedTransferDate(undefined, now, created)).toEqual({
        day: '2026-12-02',
        paidAt: now,
      });
    });

    it('the future is still refused first', () => {
      expect(tooEarly('2026-12-03').errorCode).toBe(
        TRANSFER_ERROR.TRANSFER_DATE_IN_FUTURE,
      );
    });

    it('no bound when the instant is unknown', () => {
      expect(recordedTransferDate('2020-01-01', now, null).day).toBe(
        '2020-01-01',
      );
    });
  });
});

describe('latestInstant', () => {
  it('the latest of the instants given, absent or invalid ones ignored', () => {
    const order = new Date('2026-11-10T09:00:00.000Z');
    const quote = new Date('2026-11-20T09:00:00.000Z');
    expect(latestInstant(order, quote)).toBe(quote);
    expect(latestInstant(quote, order)).toBe(quote);
    expect(latestInstant(order, null, undefined)).toBe(order);
    expect(latestInstant(new Date('nope'), order)).toBe(order);
    expect(latestInstant()).toBeNull();
  });
});

import { Logger } from '@nestjs/common';
import { ProductionArch, ProductionEventType } from '@prisma/client';
import { env } from '../../common/config/env';
import type { MailService } from '../../mail/mail.service';
import type { ProductionActsDigestEmailArgs } from '../../mail/templates';
import {
  NOTICE_MAX_ATTEMPTS,
  NOTICE_RETRY_BACKOFF_MS,
  NOTICE_SKIP_REASON,
} from '../production.constants';
import { ProductionAdminDigestDispatcher } from './admin-digest.dispatcher';
import type {
  ClaimedDigest,
  DigestAdmin,
  DigestEventRow,
  ProductionAdminDigestStore,
  RecoveredDigest,
} from './admin-digest.store';

const NOW = new Date('2026-11-28T12:00:00.000Z');
// 14:30 on the Tunis clock.
const PERFORMED_AT = new Date('2026-11-28T13:30:00.000Z');

const FR_ADMIN: DigestAdmin = {
  id: 'u-a',
  email: 'amel@oralign.tn',
  fullName: 'Amel Admin',
  preferredLanguage: 'fr',
};
const EN_ADMIN: DigestAdmin = {
  id: 'u-b',
  email: ' bob@oralign.tn ',
  fullName: 'Bob Admin',
  preferredLanguage: 'en',
};

const digest = (over: Partial<ClaimedDigest> = {}): ClaimedDigest => ({
  id: 'g-1',
  orderId: 'o-1',
  eventIds: ['e-up', 'e-lo', 'e-cut'],
  sentToIds: [],
  attempts: 0,
  order: { orderCode: 'ORD-2026-0042', patient: { fullName: 'Foulen' } },
  ...over,
});

const event = (
  id: string,
  over: Partial<DigestEventRow> = {},
): DigestEventRow => ({
  id,
  declarationId: 'd-1',
  type: ProductionEventType.model_printed,
  arch: ProductionArch.upper,
  stepFrom: 1,
  stepTo: 10,
  performedAt: PERFORMED_AT,
  createdAt: PERFORMED_AT,
  createdByName: 'Amira',
  cancelledAt: null,
  ...over,
});

const LIVE = [
  event('e-up'),
  event('e-lo', { arch: ProductionArch.lower }),
  event('e-cut', {
    declarationId: 'd-2',
    type: ProductionEventType.aligner_cut,
    stepFrom: 5,
    stepTo: 5,
    performedAt: new Date(PERFORMED_AT.getTime() + 6 * 60_000),
  }),
];

type SendArgs = ProductionActsDigestEmailArgs & { to: string; lang: string };

function setup(options: {
  digests?: ClaimedDigest[];
  events?: DigestEventRow[];
  admins?: DigestAdmin[];
  exhausted?: RecoveredDigest[];
}) {
  const digests = options.digests ?? [digest()];
  const store = {
    claimDue: jest
      .fn()
      .mockResolvedValueOnce({
        claimedIds: digests.map((d) => d.id),
        exhausted: options.exhausted ?? [],
      })
      .mockResolvedValue({ claimedIds: [], exhausted: [] }),
    loadClaimed: jest.fn().mockResolvedValue({
      digests,
      events: new Map((options.events ?? LIVE).map((e) => [e.id, e] as const)),
      admins: options.admins ?? [FR_ADMIN, EN_ADMIN],
    }),
    markRecipientSent: jest.fn().mockResolvedValue(undefined),
    markSent: jest.fn().mockResolvedValue(undefined),
    markSkipped: jest.fn().mockResolvedValue(true),
    markFailed: jest.fn().mockResolvedValue(true),
  };
  const send = jest.fn<Promise<boolean>, [SendArgs]>().mockResolvedValue(true);
  const mail = { sendProductionActsDigestToAdmin: send };
  const dispatcher = new ProductionAdminDigestDispatcher(
    store as unknown as ProductionAdminDigestStore,
    mail as unknown as MailService,
  );
  return { dispatcher, store, send };
}

const caseSheetUrl = `${env.frontendUrl.replace(/\/$/, '')}/dashboard/production/o-1`;

let errorSpy: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  // Failures are logged on purpose; keep the test output readable.
  errorSpy = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('ProductionAdminDigestDispatcher', () => {
  it('every act live, two admins (FR + EN): one mail each in their language, each pushed, then sent', async () => {
    const { dispatcher, store, send } = setup({});

    await dispatcher.sweep();

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toEqual({
      to: 'amel@oralign.tn',
      lang: 'fr',
      adminName: 'Amel Admin',
      orderCode: 'ORD-2026-0042',
      patientName: 'Foulen',
      caseSheetUrl,
      acts: [
        {
          label: '28/11/2026 14:30',
          value: 'Modèles imprimés · sup. + inf. · étapes 1–10 · Amira',
        },
        {
          label: '28/11/2026 14:36',
          value: 'Aligneurs découpés · sup. · étape 5 · Amira',
        },
      ],
    });
    expect(send.mock.calls[1][0]).toMatchObject({
      to: 'bob@oralign.tn',
      lang: 'en',
      adminName: 'Bob Admin',
      acts: [
        {
          label: '28/11/2026 14:30',
          value: 'Models printed · upper + lower · steps 1–10 · Amira',
        },
        {
          label: '28/11/2026 14:36',
          value: 'Aligners cut · upper · step 5 · Amira',
        },
      ],
    });
    expect(store.markRecipientSent.mock.calls).toEqual([
      ['g-1', 'u-a'],
      ['g-1', 'u-b'],
    ]);
    expect(store.markSent).toHaveBeenCalledWith('g-1', NOW);
    expect(store.markSkipped).not.toHaveBeenCalled();
    expect(store.markFailed).not.toHaveBeenCalled();
  });

  it('one row of a both-arches declaration cancelled: the line keeps the live arch', async () => {
    const { dispatcher, send, store } = setup({
      admins: [FR_ADMIN],
      events: [
        event('e-up', { cancelledAt: NOW }),
        event('e-lo', { arch: ProductionArch.lower }),
        LIVE[2],
      ],
    });

    await dispatcher.sweep();

    expect(send.mock.calls[0][0].acts[0].value).toBe(
      'Modèles imprimés · inf. · étapes 1–10 · Amira',
    );
    expect(store.markSent).toHaveBeenCalledTimes(1);
  });

  it('every act cancelled before the send: skipped cancelled_before_send, no mail', async () => {
    const { dispatcher, send, store } = setup({
      events: LIVE.map((row) => ({ ...row, cancelledAt: NOW })),
    });

    await dispatcher.sweep();

    expect(send).not.toHaveBeenCalled();
    expect(store.markSkipped).toHaveBeenCalledWith(
      'g-1',
      NOTICE_SKIP_REASON.CANCELLED_BEFORE_SEND,
    );
    expect(store.markSent).not.toHaveBeenCalled();
  });

  it.each([
    ['no admin', []],
    ['only blank addresses', [{ ...FR_ADMIN, email: '  ' }]],
  ])('%s: skipped no_recipient', async (_label, admins) => {
    const { dispatcher, send, store } = setup({ admins });

    await dispatcher.sweep();

    expect(send).not.toHaveBeenCalled();
    expect(store.markSkipped).toHaveBeenCalledWith(
      'g-1',
      NOTICE_SKIP_REASON.NO_RECIPIENT,
    );
  });

  it('SMTP not configured (the mail service answers false): skipped not_configured, nobody pushed', async () => {
    const { dispatcher, send, store } = setup({});
    send.mockResolvedValue(false);

    await dispatcher.sweep();

    expect(send).toHaveBeenCalledTimes(1);
    expect(store.markSkipped).toHaveBeenCalledWith(
      'g-1',
      NOTICE_SKIP_REASON.NOT_CONFIGURED,
    );
    expect(store.markRecipientSent).not.toHaveBeenCalled();
    expect(store.markSent).not.toHaveBeenCalled();
  });

  it('partial failure: A pushed, the row failed with backoff; the retry mails only B, then sent', async () => {
    const first = setup({});
    first.send
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(new Error('550 mailbox unavailable'));

    await first.dispatcher.sweep();

    expect(first.send).toHaveBeenCalledTimes(2);
    expect(first.store.markRecipientSent.mock.calls).toEqual([['g-1', 'u-a']]);
    expect(first.store.markSent).not.toHaveBeenCalled();
    expect(first.store.markFailed).toHaveBeenCalledWith('g-1', {
      attempts: 1,
      lastError: '550 mailbox unavailable',
      notBefore: new Date(NOW.getTime() + NOTICE_RETRY_BACKOFF_MS[0]),
    });

    // Re-claimed after the backoff, sentToIds = [A].
    const retry = setup({
      digests: [digest({ attempts: 1, sentToIds: ['u-a'] })],
    });

    await retry.dispatcher.sweep();

    expect(retry.send).toHaveBeenCalledTimes(1);
    expect(retry.send.mock.calls[0][0].to).toBe('bob@oralign.tn');
    expect(retry.store.markRecipientSent.mock.calls).toEqual([['g-1', 'u-b']]);
    expect(retry.store.markSent).toHaveBeenCalledWith('g-1', NOW);
  });

  it('an admin already in sentToIds is never mailed again', async () => {
    const { dispatcher, send, store } = setup({
      digests: [digest({ sentToIds: ['u-a', 'u-b'] })],
    });

    await dispatcher.sweep();

    expect(send).not.toHaveBeenCalled();
    expect(store.markRecipientSent).not.toHaveBeenCalled();
    expect(store.markSent).toHaveBeenCalledWith('g-1', NOW);
  });

  it('none of its events exist: a failure is recorded; the 5th one is logged, never broadcast', async () => {
    const { dispatcher, send, store } = setup({
      digests: [digest({ attempts: NOTICE_MAX_ATTEMPTS - 1 })],
      events: [],
    });

    await dispatcher.sweep();

    expect(send).not.toHaveBeenCalled();
    expect(store.markFailed).toHaveBeenCalledWith(
      'g-1',
      expect.objectContaining({
        attempts: NOTICE_MAX_ATTEMPTS,
        lastError: 'None of the events this digest reports on exist.',
      }),
    );
    expect(
      errorSpy.mock.calls.some(([message]) =>
        String(message).includes(
          `failed ${NOTICE_MAX_ATTEMPTS} times; not retried`,
        ),
      ),
    ).toBe(true);
  });

  it('a throwing push aborts the digest: no further mail, no markSent, the failure is recorded', async () => {
    const { dispatcher, send, store } = setup({});
    store.markRecipientSent.mockRejectedValueOnce(new Error('db down'));

    await dispatcher.sweep();

    expect(send).toHaveBeenCalledTimes(1);
    expect(store.markSent).not.toHaveBeenCalled();
    expect(store.markFailed).toHaveBeenCalledWith(
      'g-1',
      expect.objectContaining({ attempts: 1, lastError: 'db down' }),
    );
  });

  it('a digest that fails does not stop the next one', async () => {
    const { dispatcher, send, store } = setup({
      admins: [FR_ADMIN],
      digests: [
        digest({ id: 'g-1', eventIds: ['e-404'] }),
        digest({ id: 'g-2' }),
      ],
    });

    await dispatcher.sweep();

    expect(store.markFailed).toHaveBeenCalledWith(
      'g-1',
      expect.objectContaining({ attempts: 1 }),
    );
    expect(send).toHaveBeenCalledTimes(1);
    expect(store.markSent).toHaveBeenCalledWith('g-2', NOW);
  });

  it('stale rows that just ran out of attempts are logged', async () => {
    const { dispatcher } = setup({
      digests: [],
      exhausted: [{ id: 'g-9', orderId: 'o-9', attempts: NOTICE_MAX_ATTEMPTS }],
    });

    await dispatcher.sweep();

    expect(errorSpy).toHaveBeenCalledWith(
      `Admin production digest g-9 (order o-9) failed ${NOTICE_MAX_ATTEMPTS} times; not retried.`,
    );
  });

  it('a sweep that finds another running only asks it for one more pass', async () => {
    const { dispatcher, store } = setup({});
    const first = dispatcher.sweep();
    const second = dispatcher.sweep();
    await Promise.all([first, second]);
    // The first pass, then the pass the second sweep asked for.
    expect(store.claimDue).toHaveBeenCalledTimes(2);
  });

  it('never throws: a claim that fails is logged', async () => {
    const { dispatcher, store } = setup({});
    store.claimDue.mockReset().mockRejectedValue(new Error('db down'));
    await expect(dispatcher.sweep()).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalled();
  });
});

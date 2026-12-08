import { env } from '../../common/config/env';
import { ClicToPayClient, sessionTimeoutSecs } from './clictopay.client';

/**
 * register.do carries the gateway's order lifetime (sessionTimeoutSecs):
 * our local deadline, so an attempt retired locally can no longer be paid
 * late on a still-open hosted page (ClicToPay's default is ~20 min, past
 * our 15-min TTL: a late payment settled a fee or an installment twice,
 * or at an amount re-priced since).
 */
describe('ClicToPayClient.register: the session lifetime', () => {
  const fetchMock = jest.fn<
    Promise<Response>,
    [RequestInfo | URL, RequestInit?]
  >();
  const savedTtl = env.clicToPay.sessionTtlMs;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock;
    Object.assign(env.clicToPay, {
      apiUrl: 'https://test.example/payment/rest',
      username: 'merchant-user',
      password: 'merchant-password',
      currency: '788',
      returnUrl: 'https://app.example/payment/return',
      failUrl: 'https://app.example/payment/fail',
      timeoutMs: 100,
    });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          orderId: 'provider-1',
          formUrl: 'https://pay.example/form',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
  });

  afterEach(() => {
    env.clicToPay.sessionTtlMs = savedTtl;
  });

  const registeredBody = async (): Promise<URLSearchParams> => {
    await new ClicToPayClient().register({
      orderNumber: 'ORA-1',
      amount: 10000,
      returnUrl: 'https://app.example/payment/return?p=1',
      failUrl: 'https://app.example/payment/fail?p=1',
    });
    const body = fetchMock.mock.calls[0][1]?.body;
    if (typeof body !== 'string' && !(body instanceof URLSearchParams)) {
      throw new Error('register.do must post a form body');
    }
    return new URLSearchParams(body);
  };

  it('sends sessionTimeoutSecs = the local session TTL (15 min by default)', async () => {
    env.clicToPay.sessionTtlMs = 15 * 60_000;
    expect((await registeredBody()).get('sessionTimeoutSecs')).toBe('900');
  });

  it('follows CLICTOPAY_SESSION_TTL_MS', async () => {
    env.clicToPay.sessionTtlMs = 10 * 60_000 + 999;
    expect((await registeredBody()).get('sessionTimeoutSecs')).toBe('600');
  });

  it('whole seconds, never below 60', () => {
    expect(sessionTimeoutSecs(900_000)).toBe(900);
    expect(sessionTimeoutSecs(900_999)).toBe(900);
    expect(sessionTimeoutSecs(5_000)).toBe(60);
    expect(sessionTimeoutSecs(0)).toBe(60);
  });
});

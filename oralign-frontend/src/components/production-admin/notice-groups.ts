import type {
  ProductionNoticeChannel,
  ProductionNoticeKind,
  ProductionNoticeView,
} from '@/lib/types/production';

/**
 * The Notifications view reads one block per delivery: a delivery entered
 * writes one notice per channel (in the app, by e-mail), so the outbox
 * holds them in pairs. Pure helpers, tested in notice-groups.test.mjs.
 */

/** One delivery (or the correction of one) and its notices, one per channel. */
export interface NoticeGroup {
  key: string;
  orderId: string;
  orderCode: string;
  kind: ProductionNoticeKind;
  /** When the first notice of the group was written: the delivery's time. */
  createdAt: string;
  notices: ProductionNoticeView[];
}

const CHANNEL_ORDER: Record<ProductionNoticeChannel, number> = { in_app: 0, email: 1 };

/**
 * The page's notices by delivery and kind, in the order the server sent
 * them (newest first); inside a group, the app before the e-mail. A pair
 * split by the page edge shows one channel on each page.
 */
export function groupNotices(notices: readonly ProductionNoticeView[]): NoticeGroup[] {
  const groups = new Map<string, NoticeGroup>();
  for (const notice of notices) {
    const key = `${notice.declarationId}:${notice.kind}`;
    const group = groups.get(key);
    if (group) {
      group.notices.push(notice);
      if (notice.createdAt < group.createdAt) group.createdAt = notice.createdAt;
    } else {
      groups.set(key, {
        key,
        orderId: notice.orderId,
        orderCode: notice.orderCode,
        kind: notice.kind,
        createdAt: notice.createdAt,
        notices: [notice],
      });
    }
  }
  const list = [...groups.values()];
  for (const group of list) {
    group.notices.sort((a, b) => CHANNEL_ORDER[a.channel] - CHANNEL_ORDER[b.channel]);
  }
  return list;
}

/** What a stored send error means, in words a lab admin can act on. */
export type NoticeErrorKind =
  | 'interrupted'
  | 'auth'
  | 'blocked'
  | 'full'
  | 'recipient'
  | 'network'
  | 'temporary';

// Checked in this order: the first that matches wins (a 554 that names
// spam is "blocked", a 535 is a login problem before anything else).
const ERROR_PATTERNS: ReadonlyArray<readonly [NoticeErrorKind, RegExp]> = [
  ['auth', /\b535\b|\b5\.7\.8\b|\bEAUTH\b|authenticat|invalid login|username and password/i],
  ['blocked', /\b554\b|\b5\.7\.1\b|spam|blocked|blacklist|blocklist|policy/i],
  ['full', /\b552\b|\b5\.2\.2\b|mailbox (is )?full|over quota|quota exceeded|insufficient storage/i],
  [
    'recipient',
    /\b55[013]\b|\b5\.1\.\d\b|user unknown|unknown user|no such user|recipient address rejected|address rejected|mailbox (unavailable|not found|does not exist)|does not exist|invalid recipient/i,
  ],
  [
    'network',
    /\bE(TIMEDOUT|CONNREFUSED|CONNRESET|NOTFOUND|AI_AGAIN|SOCKET|HOSTUNREACH|CONNECTION|DNS)\b|greeting never received|timed? ?out|connection closed/i,
  ],
  ['temporary', /\b4[25][01]\b|\b4\.\d\.\d\b|greylist|try again later|too many|rate limit/i],
];

/**
 * The kind of a notice's lastError, or null when it is not one we can put
 * into words (the raw text is shown alone then). "interrupted" is what the
 * dispatcher writes when a send was cut by a restart.
 */
export function noticeErrorKind(lastError: string | null | undefined): NoticeErrorKind | null {
  const text = lastError?.trim();
  if (!text) return null;
  if (text === 'interrupted') return 'interrupted';
  for (const [kind, pattern] of ERROR_PATTERNS) {
    if (pattern.test(text)) return kind;
  }
  return null;
}

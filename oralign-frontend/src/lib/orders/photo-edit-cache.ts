/**
 * Unsaved photo edits kept in the browser until the doctor saves them.
 *
 * Owner's rule: every rotation / crop stays on this device, and the server
 * is only updated when the doctor presses Save. A draft is the ORIGINAL
 * photo plus its edit state (photo-edit.ts), so reopening the editor goes
 * on from the last edit and "Restore the original" still works; the
 * upload that saves the photo clears it.
 *
 * Where it lives:
 *   - in memory first (instant, survives closing / reopening the editor);
 *   - then in IndexedDB, so a reload or a closed tab loses nothing. Photos
 *     are megabytes: localStorage (5 MB, strings only) cannot hold them.
 * IndexedDB can be missing (old private modes), full (quota) or refuse a
 * Blob (older Safari, retried as raw bytes). Any failure leaves the draft
 * in memory only, logs one warning and never blocks the editor or the
 * upload: a draft is a convenience, the upload is the source of truth.
 *
 * Privacy: drafts are clinical photos at rest on the device. They are
 * keyed by user, expire after PHOTO_DRAFT_TTL_MS, and the sign-out wipes
 * them all (auth-provider.tsx).
 *
 * The store logic runs against a small `DraftBackend`, so
 * photo-edit-cache.test.mjs drives it with a fake one (quota errors
 * included); `photoDrafts` below is the browser instance.
 */

/** A draft not touched for a week is dropped. */
export const PHOTO_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Where the draft's original came from, for the slot's wording. */
export type PhotoDraftOrigin = 'picked' | 'uploaded';

export interface PhotoDraft {
  key: string;
  /** Editor session: only the save of THIS session clears the draft. */
  id: string;
  /** The original photo, as picked (or as fetched from the server). */
  file: File;
  /** Edit state, opaque here: read it with parseEdits (photo-edit.ts). */
  edits: unknown;
  origin: PhotoDraftOrigin;
  /** Last write, ms since epoch. */
  savedAt: number;
}

export type DraftStoreName = 'originals' | 'meta';

/** The storage the store writes through (IndexedDB in the browser). */
export interface DraftBackend {
  get(store: DraftStoreName, key: string): Promise<unknown>;
  put(store: DraftStoreName, key: string, value: unknown): Promise<void>;
  delete(store: DraftStoreName, key: string): Promise<void>;
  keys(store: DraftStoreName): Promise<string[]>;
  clear(): Promise<void>;
}

interface StoredOriginal {
  /** A Blob, or its bytes when the browser refused to store a Blob. */
  data: Blob | ArrayBuffer;
  name: string;
  type: string;
  lastModified: number;
}

interface StoredMeta {
  id: string;
  edits: unknown;
  origin: PhotoDraftOrigin;
  savedAt: number;
}

const KEY_VERSION = 'v1';

/**
 * One draft per user, order and photo slot. Null when a part is missing:
 * no key, no persistence (the editor still works, in memory only).
 */
export function photoDraftKey(
  userId: string | null | undefined,
  orderId: string | null | undefined,
  slotKey: string | null | undefined,
): string | null {
  if (!userId || !orderId || !slotKey) return null;
  return [KEY_VERSION, userId, orderId, slotKey].join('|');
}

export function isDraftExpired(savedAt: number, now: number, ttlMs = PHOTO_DRAFT_TTL_MS): boolean {
  return !Number.isFinite(savedAt) || now - savedAt > ttlMs || savedAt - now > ttlMs;
}

function parseMeta(value: unknown): StoredMeta | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.id !== 'string' ||
    !raw.id ||
    (raw.origin !== 'picked' && raw.origin !== 'uploaded') ||
    typeof raw.savedAt !== 'number'
  ) {
    return null;
  }
  return { id: raw.id, edits: raw.edits ?? null, origin: raw.origin, savedAt: raw.savedAt };
}

function parseOriginal(value: unknown): File | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const data = raw.data;
  const isBytes =
    (typeof Blob !== 'undefined' && data instanceof Blob) || data instanceof ArrayBuffer;
  if (!isBytes || typeof raw.name !== 'string' || typeof raw.type !== 'string') return null;
  return new File([data as Blob | ArrayBuffer], raw.name, {
    type: raw.type,
    lastModified: typeof raw.lastModified === 'number' ? raw.lastModified : Date.now(),
  });
}

const randomId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Every listener hears this key after `clearAll`. */
export const ALL_DRAFTS = '*';

export function createPhotoDraftStore(
  backend: DraftBackend | null,
  {
    now = Date.now,
    ttlMs = PHOTO_DRAFT_TTL_MS,
    newId = randomId,
    warn = (message: string, error?: unknown) => console.warn(message, error),
  }: {
    now?: () => number;
    ttlMs?: number;
    newId?: () => string;
    warn?: (message: string, error?: unknown) => void;
  } = {},
) {
  const memory = new Map<string, PhotoDraft>();
  const listeners = new Set<(key: string) => void>();
  // Sessions whose original is in the backend: their edits may be written
  // (a meta without its original would be a draft a reload cannot open).
  const stored = new Set<string>();
  // Backend writes run one after the other: a clear can never be
  // overtaken by the put it follows, which would bring a draft back.
  let queue: Promise<void> = Promise.resolve();
  let warned = false;
  let pruned = false;
  // Bumped by every start / clear of a key (and every clearAll): a read
  // of the backend that straddles one is stale and must not bring the old
  // draft back into memory.
  const generation = new Map<string, number>();
  let wipes = 0;
  const bump = (key: string) => generation.set(key, (generation.get(key) ?? 0) + 1);

  const notify = (key: string) => {
    for (const listener of [...listeners]) listener(key);
  };
  const fail = (error: unknown) => {
    if (warned) return;
    warned = true;
    warn('[photo drafts] browser storage unavailable, keeping edits in memory only', error);
  };
  const enqueue = (op: (db: DraftBackend) => Promise<void>) => {
    if (!backend) return;
    const db = backend;
    queue = queue.then(() => op(db)).catch(fail);
  };
  const metaOf = (draft: PhotoDraft): StoredMeta => ({
    id: draft.id,
    edits: draft.edits,
    origin: draft.origin,
    savedAt: draft.savedAt,
  });

  const pruneExpired = () => {
    if (pruned) return;
    pruned = true;
    enqueue(async (db) => {
      const [metaKeys, originalKeys] = await Promise.all([db.keys('meta'), db.keys('originals')]);
      const originals = new Set(originalKeys);
      const keep = new Set<string>();
      for (const key of metaKeys) {
        const meta = parseMeta(await db.get('meta', key));
        if (meta && originals.has(key) && !isDraftExpired(meta.savedAt, now(), ttlMs)) keep.add(key);
        else await db.delete('meta', key);
      }
      // Originals whose meta never landed (or was dropped) go too, unless
      // a draft of this tab is still being written.
      for (const key of originalKeys) {
        if (!keep.has(key) && !memory.has(key)) await db.delete('originals', key);
      }
    });
  };

  /**
   * Drops a slot's draft. With an id, only that session's draft: the
   * upload of an old session must not wipe a newer one.
   */
  const clear = (key: string, id?: string): void => {
    const current = memory.get(key);
    if (id && current && current.id !== id) return;
    if (current) {
      memory.delete(key);
      stored.delete(current.id);
    }
    bump(key);
    // Queued BEFORE listeners hear of it: a load they start waits for the
    // deletion instead of reading the record it is about to remove.
    enqueue(async (db) => {
      if (id && !current) {
        const meta = parseMeta(await db.get('meta', key));
        if (meta && meta.id !== id) return;
      }
      if (memory.has(key)) return; // a new draft started meanwhile
      await db.delete('meta', key);
      await db.delete('originals', key);
    });
    notify(key);
  };

  /** The draft of a slot, or null (expired drafts are removed). */
  const load = async (key: string): Promise<PhotoDraft | null> => {
    pruneExpired();
    const inMemory = memory.get(key);
    if (inMemory) {
      if (!isDraftExpired(inMemory.savedAt, now(), ttlMs)) return inMemory;
      clear(key);
      return null;
    }
    if (!backend) return null;
    const gen = generation.get(key) ?? 0;
    const wiped = wipes;
    const stale = () => (generation.get(key) ?? 0) !== gen || wipes !== wiped;
    try {
      // Wait for pending writes so a read sees them.
      await queue;
      if (stale()) return memory.get(key) ?? null;
      const meta = parseMeta(await backend.get('meta', key));
      if (!meta) return null;
      if (isDraftExpired(meta.savedAt, now(), ttlMs)) {
        clear(key);
        return null;
      }
      const file = parseOriginal(await backend.get('originals', key));
      if (!file) return null;
      // Started or cleared while this was read: the read is stale.
      if (stale()) return memory.get(key) ?? null;
      const current = memory.get(key);
      if (current) return current;
      const draft: PhotoDraft = { key, file, ...meta };
      memory.set(key, draft);
      stored.add(draft.id);
      return draft;
    } catch (error) {
      fail(error);
      return null;
    }
  };

  /**
   * Starts a draft from an original (replacing any draft of the slot) and
   * returns its session id. Synchronous: the editor opens at once, the
   * bytes are written in the background.
   */
  const start = (key: string, file: File, origin: PhotoDraftOrigin): string => {
    const previous = memory.get(key);
    if (previous) stored.delete(previous.id);
    const id = newId();
    const draft: PhotoDraft = { key, id, file, edits: null, origin, savedAt: now() };
    memory.set(key, draft);
    bump(key);
    enqueue(async (db) => {
      if (memory.get(key)?.id !== id) return; // already replaced or cleared
      const base = { name: file.name, type: file.type, lastModified: file.lastModified };
      try {
        await db.put('originals', key, { ...base, data: file } satisfies StoredOriginal);
      } catch {
        // Some Safari versions refuse Blobs in IndexedDB: store the bytes.
        const data = await file.arrayBuffer();
        await db.put('originals', key, { ...base, data } satisfies StoredOriginal);
      }
      const current = memory.get(key);
      if (!current || current.id !== id) return;
      stored.add(id);
      await db.put('meta', key, metaOf(current));
    });
    notify(key);
    return id;
  };

  /** Records the latest edits of a session (ignored once it ended). */
  const saveEdits = (key: string, id: string, edits: unknown): void => {
    const current = memory.get(key);
    if (!current || current.id !== id) return;
    memory.set(key, { ...current, edits, savedAt: now() });
    enqueue(async (db) => {
      const latest = memory.get(key);
      if (!latest || latest.id !== id || !stored.has(id)) return;
      await db.put('meta', key, metaOf(latest));
    });
    notify(key);
  };

  /** Drops every draft of this browser (sign-out). */
  const clearAll = (): void => {
    memory.clear();
    stored.clear();
    wipes++;
    enqueue((db) => db.clear());
    notify(ALL_DRAFTS);
  };

  /** Calls `listener(key)` whenever a draft starts, changes or goes. */
  const subscribe = (listener: (key: string) => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  /** Resolves once every pending backend write has run (tests). */
  const flush = (): Promise<void> => queue;

  return { load, start, saveEdits, clear, clearAll, subscribe, flush };
}

export type PhotoDraftStore = ReturnType<typeof createPhotoDraftStore>;

// ── IndexedDB backend ──────────────────────────────────────────────────

const DB_NAME = 'oralign-photo-drafts';
const DB_VERSION = 1;
const STORES: DraftStoreName[] = ['originals', 'meta'];

function indexedDbBackend(factory: IDBFactory): DraftBackend {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => {
    opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        for (const name of STORES) {
          if (!request.result.objectStoreNames.contains(name)) {
            request.result.createObjectStore(name);
          }
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          opening = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('IndexedDB open blocked'));
    }).catch((error) => {
      opening = null;
      throw error;
    });
    return opening;
  };

  const run = <R>(
    stores: DraftStoreName[],
    mode: IDBTransactionMode,
    body: (tx: IDBTransaction) => IDBRequest<R> | void,
  ) =>
    open().then(
      (db) =>
        new Promise<R | undefined>((resolve, reject) => {
          const tx = db.transaction(stores, mode);
          const request = body(tx);
          tx.oncomplete = () => resolve(request ? request.result : undefined);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
        }),
    );

  return {
    get: (store, key) => run([store], 'readonly', (tx) => tx.objectStore(store).get(key)),
    put: async (store, key, value) => {
      await run([store], 'readwrite', (tx) => tx.objectStore(store).put(value, key));
    },
    delete: async (store, key) => {
      await run([store], 'readwrite', (tx) => tx.objectStore(store).delete(key));
    },
    keys: async (store) => {
      const keys = await run([store], 'readonly', (tx) => tx.objectStore(store).getAllKeys());
      return (keys ?? []).filter((key): key is string => typeof key === 'string');
    },
    clear: async () => {
      await run(STORES, 'readwrite', (tx) => {
        for (const name of STORES) tx.objectStore(name).clear();
      });
    },
  };
}

function browserBackend(): DraftBackend | null {
  try {
    return typeof indexedDB === 'undefined' ? null : indexedDbBackend(indexedDB);
  } catch {
    return null;
  }
}

/** The browser's draft store (memory only during SSR / without IndexedDB). */
export const photoDrafts: PhotoDraftStore = createPhotoDraftStore(browserBackend());

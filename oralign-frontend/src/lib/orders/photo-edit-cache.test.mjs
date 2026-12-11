// Run: node --test src/lib/orders/photo-edit-cache.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// Owner's rule: every rotation / crop is kept in the browser and the
// server is only updated on Save. The draft store keeps the original and
// its edits per user, order and slot; these tests drive it with a fake
// IndexedDB (a pair of maps) that can fail like a full or private-mode
// browser does, and check that a failure never loses the draft in this
// tab nor blocks anything.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_DRAFTS,
  PHOTO_DRAFT_TTL_MS,
  createPhotoDraftStore,
  isDraftExpired,
  photoDraftKey,
} from './photo-edit-cache.ts';

function fakeBackend({ failPut = () => false } = {}) {
  const stores = { originals: new Map(), meta: new Map() };
  const calls = [];
  return {
    stores,
    calls,
    async get(store, key) {
      return stores[store].get(key);
    },
    async put(store, key, value) {
      calls.push(['put', store, key]);
      if (failPut(store, value)) {
        const error = new Error('quota');
        error.name = 'QuotaExceededError';
        throw error;
      }
      stores[store].set(key, value);
    },
    async delete(store, key) {
      calls.push(['delete', store, key]);
      stores[store].delete(key);
    },
    async keys(store) {
      return [...stores[store].keys()];
    },
    async clear() {
      stores.originals.clear();
      stores.meta.clear();
    },
  };
}

const photo = (name = 'face.jpg', bytes = 'jpeg-bytes') =>
  new File([bytes], name, { type: 'image/jpeg', lastModified: 1_700_000_000_000 });

const EDITS = { turns: 1, mirrored: false, crop: { x: 0, y: 0, w: 1, h: 1 } };
const KEY = photoDraftKey('user-1', 'order-1', 'front_photo');

let ids = 0;
const store = (backend, opts = {}) =>
  createPhotoDraftStore(backend, { newId: () => `s${++ids}`, warn: () => {}, ...opts });

// What a reload sees: a new store on the same backend (memory is gone).
const reload = (backend, opts) => store(backend, opts);

describe('photoDraftKey', () => {
  it('is per user, order and slot', () => {
    assert.equal(KEY, 'v1|user-1|order-1|front_photo');
    assert.notEqual(photoDraftKey('user-2', 'order-1', 'front_photo'), KEY);
  });

  it('is null when a part is missing (no persistence)', () => {
    assert.equal(photoDraftKey(null, 'order-1', 'front_photo'), null);
    assert.equal(photoDraftKey('user-1', undefined, 'front_photo'), null);
    assert.equal(photoDraftKey('user-1', 'order-1', ''), null);
  });
});

describe('draft lifecycle', () => {
  it('keeps the original and the last edits across a reload', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    const id = a.start(KEY, photo(), 'picked');
    a.saveEdits(KEY, id, EDITS);
    await a.flush();

    const b = reload(backend);
    const draft = await b.load(KEY);
    assert.ok(draft);
    assert.equal(draft.id, id);
    assert.equal(draft.origin, 'picked');
    assert.deepEqual(draft.edits, EDITS);
    assert.equal(draft.file.name, 'face.jpg');
    assert.equal(draft.file.type, 'image/jpeg');
    assert.equal(await draft.file.text(), 'jpeg-bytes');
  });

  it('serves the draft from memory at once, before the backend write', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    const id = a.start(KEY, photo(), 'uploaded');
    const draft = await a.load(KEY);
    assert.equal(draft.id, id);
    assert.equal(draft.edits, null);
  });

  it('writes the original once, then only the small edit record', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    const id = a.start(KEY, photo(), 'picked');
    for (let turns = 0; turns < 4; turns++) a.saveEdits(KEY, id, { ...EDITS, turns });
    await a.flush();
    const puts = backend.calls.filter((c) => c[0] === 'put');
    assert.equal(puts.filter((c) => c[1] === 'originals').length, 1);
    assert.equal(puts.filter((c) => c[1] === 'meta').length, 5);
    assert.equal(backend.stores.meta.get(KEY).edits.turns, 3);
  });

  it('the save of a session clears its draft, everywhere', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    const id = a.start(KEY, photo(), 'picked');
    a.clear(KEY, id);
    await a.flush();
    assert.equal(await a.load(KEY), null);
    assert.equal(backend.stores.meta.size + backend.stores.originals.size, 0);
    assert.equal(await reload(backend).load(KEY), null);
  });

  it('an old session cannot clear a newer draft (late upload)', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    const first = a.start(KEY, photo('one.jpg'), 'picked');
    const second = a.start(KEY, photo('two.jpg'), 'picked');
    a.clear(KEY, first);
    await a.flush();
    assert.equal((await a.load(KEY)).id, second);
    // Same after a reload, where the check reads the stored record.
    const b = reload(backend);
    b.clear(KEY, first);
    await b.flush();
    assert.equal((await reload(backend).load(KEY)).file.name, 'two.jpg');
  });

  it('ignores edits of a session that already ended', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    const id = a.start(KEY, photo(), 'picked');
    a.clear(KEY);
    a.saveEdits(KEY, id, EDITS);
    await a.flush();
    assert.equal(await a.load(KEY), null);
    assert.equal(backend.stores.meta.size, 0);
  });

  it('a load started by the clear notification sees the deletion', async () => {
    // The slot re-reads its draft when told it changed. The deletion must
    // be queued before that re-read, or the re-read finds the record and
    // brings the saved photo's draft back (seen in the browser run).
    const backend = fakeBackend();
    const a = store(backend);
    a.saveEdits(KEY, a.start(KEY, photo(), 'picked'), EDITS);
    await a.flush();
    const b = reload(backend);
    const draft = await b.load(KEY);
    const seen = [];
    b.subscribe(() => b.load(KEY).then((d) => seen.push(d)));
    b.clear(KEY, draft.id);
    await b.flush();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(seen, [null]);
    assert.equal(await b.load(KEY), null);
    assert.equal(await reload(backend).load(KEY), null);
  });

  it('a read that straddles a clear does not bring the draft back', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    a.start(KEY, photo(), 'picked');
    await a.flush();
    const b = reload(backend);
    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    const get = backend.get;
    backend.get = async (s, k) => {
      await gate;
      return get(s, k);
    };
    const pending = b.load(KEY);
    await new Promise((r) => setTimeout(r, 0));
    b.clear(KEY);
    release();
    assert.equal(await pending, null);
    await b.flush();
    assert.equal(await b.load(KEY), null);
  });

  it('notifies listeners of the changed key, and stops when asked', () => {
    const a = store(fakeBackend());
    const heard = [];
    const off = a.subscribe((key) => heard.push(key));
    const id = a.start(KEY, photo(), 'picked');
    a.saveEdits(KEY, id, EDITS);
    a.clear(KEY, id);
    a.clearAll();
    off();
    a.start(KEY, photo(), 'picked');
    assert.deepEqual(heard, [KEY, KEY, KEY, ALL_DRAFTS]);
  });

  it('sign-out wipes every draft of the browser', async () => {
    const backend = fakeBackend();
    const a = store(backend);
    a.start(KEY, photo(), 'picked');
    a.start(photoDraftKey('user-1', 'order-2', 'left_photo'), photo(), 'picked');
    await a.flush();
    a.clearAll();
    await a.flush();
    assert.equal(backend.stores.meta.size + backend.stores.originals.size, 0);
    assert.equal(await a.load(KEY), null);
  });
});

describe('expiry', () => {
  it('drops a draft untouched for a week', async () => {
    let clock = 1_000_000;
    const backend = fakeBackend();
    const a = store(backend, { now: () => clock });
    const id = a.start(KEY, photo(), 'picked');
    a.saveEdits(KEY, id, EDITS);
    await a.flush();
    clock += PHOTO_DRAFT_TTL_MS - 1;
    assert.ok(await reload(backend, { now: () => clock }).load(KEY));
    clock += 2;
    const b = reload(backend, { now: () => clock });
    assert.equal(await b.load(KEY), null);
    await b.flush();
    assert.equal(backend.stores.meta.size + backend.stores.originals.size, 0);
  });

  it('prunes expired and orphan records on first use', async () => {
    const backend = fakeBackend();
    backend.stores.meta.set('old', { id: 'x', edits: null, origin: 'picked', savedAt: 0 });
    backend.stores.originals.set('old', { data: new Blob(['a']), name: 'a.jpg', type: 'image/jpeg' });
    backend.stores.originals.set('orphan', { data: new Blob(['b']), name: 'b.jpg', type: 'image/jpeg' });
    backend.stores.meta.set('no-original', { id: 'y', edits: null, origin: 'picked', savedAt: Date.now() });
    const a = store(backend);
    await a.load(KEY);
    await a.flush();
    assert.deepEqual([...backend.stores.meta.keys(), ...backend.stores.originals.keys()], []);
  });

  it('isDraftExpired refuses nonsense dates', () => {
    assert.equal(isDraftExpired(Number.NaN, 0), true);
    assert.equal(isDraftExpired(10 * PHOTO_DRAFT_TTL_MS, 0), true); // far future
    assert.equal(isDraftExpired(0, PHOTO_DRAFT_TTL_MS), false);
  });
});

describe('storage failures never lose the draft in this tab', () => {
  it('quota exceeded: the draft stays in memory, nothing half-written', async () => {
    const warnings = [];
    const backend = fakeBackend({ failPut: () => true });
    const a = store(backend, { warn: (m) => warnings.push(m) });
    const id = a.start(KEY, photo(), 'picked');
    a.saveEdits(KEY, id, EDITS);
    await a.flush();
    const draft = await a.load(KEY);
    assert.deepEqual(draft.edits, EDITS);
    assert.equal(backend.stores.meta.size, 0);
    assert.equal(warnings.length, 1);
  });

  it('a Blob refused by the browser is stored as bytes', async () => {
    const backend = fakeBackend({ failPut: (store, value) => store === 'originals' && value.data instanceof Blob });
    const a = store(backend);
    const id = a.start(KEY, photo('x.png', 'png-bytes'), 'picked');
    a.saveEdits(KEY, id, EDITS);
    await a.flush();
    assert.ok(backend.stores.originals.get(KEY).data instanceof ArrayBuffer);
    const draft = await reload(backend).load(KEY);
    assert.equal(await draft.file.text(), 'png-bytes');
    assert.deepEqual(draft.edits, EDITS);
  });

  it('a backend that cannot even read answers "no draft"', async () => {
    const backend = fakeBackend();
    backend.get = async () => {
      throw new Error('InvalidStateError');
    };
    assert.equal(await store(backend).load(KEY), null);
  });

  it('works with no backend at all (SSR, no IndexedDB)', async () => {
    const a = store(null);
    const id = a.start(KEY, photo(), 'picked');
    a.saveEdits(KEY, id, EDITS);
    assert.deepEqual((await a.load(KEY)).edits, EDITS);
    a.clear(KEY, id);
    assert.equal(await a.load(KEY), null);
  });

  it('refuses a malformed stored record', async () => {
    const backend = fakeBackend();
    backend.stores.meta.set(KEY, { id: '', origin: 'picked', savedAt: Date.now() });
    backend.stores.originals.set(KEY, { data: 'not bytes', name: 'a.jpg', type: 'image/jpeg' });
    assert.equal(await store(backend).load(KEY), null);
  });
});

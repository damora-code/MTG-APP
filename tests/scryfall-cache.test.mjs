// Run with Node 24: node --test tests/scryfall-cache.test.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// Resolve the app alias and Next's extensionless import outside the Next bundler.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@/lib/scryfall') {
      return next(new URL('../src/lib/scryfall.ts', import.meta.url).href, context);
    }
    return next(specifier === 'next/server' ? 'next/server.js' : specifier, context);
  },
});
const { GET } = await import('../src/app/api/cards/route.ts');
hooks.deregister();

const prints = [
  { id: 'new', oracle_id: 'one', name: 'Sol Ring' },
  { id: 'old', oracle_id: 'one', name: 'Sol Ring' },
];

function setup(t, upstream = () => Response.json({ data: prints })) {
  const entries = new Map();
  const cache = {
    match: async key => entries.get(key)?.clone(),
    put: async (key, value) => entries.set(key, value),
  };
  globalThis.caches = { open: async () => cache };
  t.after(() => { delete globalThis.caches; });
  const fetch = t.mock.method(globalThis, 'fetch', upstream);
  return { entries, cache, fetch };
}

function search(q, picker = false) {
  const nextUrl = new URL('https://app.example/api/cards');
  nextUrl.searchParams.set('q', q);
  if (picker) nextUrl.searchParams.set('prints', '1');
  return GET({ nextUrl });
}

test('exact searches and picker share a three-hour entry before deduplication', async t => {
  const { fetch, entries } = setup(t);
  const q = '!"Sol Ring"';
  assert.deepEqual(await (await search(q)).json(), [prints[0]]);
  assert.deepEqual(await (await search(q, true)).json(), prints);
  assert.equal(fetch.mock.callCount(), 1);
  const [[key, response]] = entries;
  assert.equal(response.headers.get('cache-control'), 'public, max-age=10800');
  assert.deepEqual(Object.fromEntries(new URL(key).searchParams), {
    q, unique: 'prints', order: 'released', direction: 'desc',
  });
  entries.clear();
  await search(q);
  assert.equal(fetch.mock.callCount(), 2);
});

test('browse keys preserve filters, encoding and EDHREC ordering', async t => {
  const { fetch, entries } = setup(t);
  for (const q of [' otag:ramp ', 'otag:ramp', 'pow>=3 o:"+1/+1"']) await search(q);
  assert.equal(fetch.mock.callCount(), 2);
  const params = [...entries.keys()].map(key => new URL(key).searchParams);
  assert.equal(params[0].get('q'), '(otag:ramp)');
  assert.equal(params[1].get('q'), '(pow>=3 o:"+1/+1")');
  assert.equal(params[1].get('order'), 'edhrec');
});

test('empty and oversized queries never reach Scryfall or the cache', async t => {
  const { fetch, entries } = setup(t);
  for (const q of ['  ', 'a'.repeat(4097)]) {
    assert.equal((await search(q)).status, 400);
  }
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(entries.size, 0);
});

test('404 stays uncached, with plain-name fallback only for the grid', async t => {
  const { fetch } = setup(t, url => url.searchParams.get('q') === 'Sol'
    ? Response.json({ data: prints })
    : Response.json({ code: 'not_found' }, { status: 404 }));
  assert.deepEqual(await (await search('!"Sol"')).json(), [prints[0]]);
  assert.deepEqual(await (await search('!"Sol"', true)).json(), []);
  assert.equal(fetch.mock.callCount(), 3);
});

for (const status of [400, 429, 503, 200]) {
  test(`uncached ${status === 200 ? 'malformed success' : status} allows recovery`, async t => {
    const { fetch, entries } = setup(t);
    fetch.mock.mockImplementationOnce(() => Response.json({ details: 'internal detail' }, { status }));
    const failure = await search('!"Sol Ring"');
    assert.equal(failure.status, 502);
    const { error } = await failure.json();
    assert.doesNotMatch(error, /internal detail/);
    if (status === 429) assert.match(error, /busy/);
    assert.equal(entries.size, 0);
    assert.equal((await search('!"Sol Ring"')).status, 200);
    assert.equal(fetch.mock.callCount(), 2);
  });
}

test('cache failures and runtimes without Cache API still return results', async t => {
  const { cache } = setup(t);
  cache.match = cache.put = async () => { throw new Error('unavailable'); };
  assert.deepEqual(await (await search('ramp')).json(), [prints[0]]);
  delete globalThis.caches;
  assert.deepEqual(await (await search('ramp')).json(), [prints[0]]);
});

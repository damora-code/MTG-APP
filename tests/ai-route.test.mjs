import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// Use the real SDK with a fake Worker binding and mocked transport.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@opennextjs/cloudflare') {
      const stub = 'export const getCloudflareContext = () => ({env:{OPENAI_API_KEY:"test-only"}})';
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(stub) };
    }
    if (specifier === '@/lib/translate') {
      return next(new URL('../src/lib/translate.ts', import.meta.url).href, context);
    }
    return next(specifier === 'next/server' ? 'next/server.js' : specifier, context);
  },
});
const { POST } = await import('../src/app/api/ai/route.ts');
hooks.deregister();

function submit(body, type = 'application/json; charset=utf-8') {
  return POST(new Request('https://app.example/api/ai', {
    method: 'POST', body, headers: { 'content-type': type }, duplex: 'half',
  }));
}

test('reject invalid inputs before calling the paid API', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}));
  for (const body of ['{', 'null', '{}', '{"prompt":3}', '{"prompt":"  "}']) {
    assert.equal((await submit(body)).status, 400);
  }
  assert.equal((await submit('{}', 'text/plain')).status, 415);
  assert.equal((await submit(JSON.stringify({ prompt: 'a'.repeat(4097) }))).status, 413);
  const chunks = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"prompt":"ramp"}'));
      controller.enqueue(new TextEncoder().encode(' '.repeat(16384)));
      controller.close();
    },
  });
  assert.equal((await submit(chunks)).status, 413);
  assert.equal(fetch.mock.callCount(), 0);
});

test('SDK returns the existing search response shape', async t => {
  const answer = { query: 'otag:ramp', interpretation: 'Ramp', assumptions: [], noMatchReason: null };
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    choices: [{ message: { content: JSON.stringify(answer) } }],
  }));
  const result = await submit('{"prompt":"ramp"}');
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), answer);
});

test('provider error details stay out of responses and error logs', async t => {
  const log = t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    error: { message: 'private provider detail' },
  }, { status: 401 }));
  const result = await submit('{"prompt":"ramp"}');
  assert.equal(result.status, 500);
  assert.deepEqual(await result.json(), { error: 'Failed to process query', source: 'ai' });
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map(call => call.arguments)), /private provider detail/);
});

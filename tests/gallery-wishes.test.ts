import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { createWishRepository } from '../src/features/gallery/wishRepository.ts';
import { createGuestbookHandler } from '../supabase/functions/guestbook-submit/handler.ts';

const origin = 'https://gallery.example.test';
const clientId = '11111111-1111-4111-8111-111111111111';
const requestId = '22222222-2222-4222-8222-222222222222';
const entry = {
  id: '33333333-3333-4333-8333-333333333333',
  nickname: '익명의 시민',
  message: '모두 건강하기',
  created_at: '2026-12-03T00:00:00Z',
};

test('wish submissions accept omitted or blank authors and validate optional author and message lengths', async () => {
  const names: string[] = [];
  const handler = createGuestbookHandler(
    { origins: [origin], rateSecret: 'test-secret', submission: 'wish' },
    async ({ nickname, message }) => {
      names.push(nickname);
      return { ...entry, nickname, message };
    },
  );
  const submit = (nickname: unknown, message = entry.message) => handler(new Request(origin, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ nickname, message, clientId, requestId }),
  }));
  for (const nickname of [undefined, '   ', ' 동네 주민 '])
    assert.equal((await submit(nickname)).status, 201);
  assert.deepEqual(names, ['익명의 시민', '익명의 시민', '동네 주민']);
  assert.equal((await submit('가'.repeat(31))).status, 400);
  assert.equal((await submit('', ' ')).status, 400);
  assert.equal((await submit('', '가'.repeat(201))).status, 400);
});

test('shared wishes load from the public table and post through the dedicated endpoint', async () => {
  const calls: URL[] = [];
  const client = createClient('https://project.supabase.co', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        calls.push(url);
        let response: unknown = [entry];
        if (init?.method === 'POST') {
          assert.deepEqual(JSON.parse(String(init.body)), {
            nickname: '익명의 시민', message: entry.message, clientId, requestId, website: '', token: '',
          });
          response = { entry };
        }
        return Response.json(response);
      },
    },
  });
  const repo = createWishRepository(client);
  assert.deepEqual(await repo.list(), [entry]);
  assert.deepEqual(await repo.submit({
    nickname: '', message: entry.message, clientId, requestId, website: '', token: '',
  }), entry);
  assert.equal(calls[0].pathname, '/rest/v1/gallery_wishes');
  assert.equal(calls[0].searchParams.get('select'), 'id,nickname,message,created_at');
  assert.equal(calls[1].pathname, '/functions/v1/wish-submit');
});

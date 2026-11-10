import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('two private ledgers, validation, updates, deletion and durable SQLite storage', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'cashatk-'));
  const file = join(dir, 'local.sqlite');
  let server, app;
  async function start() {
    app = createApp(file);
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
  }
  async function stop() {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
  }
  await start();
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true });
  });
  async function call(cookie, method, path, body, status = 200) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status, method + ' ' + path);
    const text = await res.text();
    return { data: text && JSON.parse(text), cookie: res.headers.get('set-cookie')?.split(';')[0] };
  }
  const register = async (name) =>
    (
      await call('', 'POST', 'auth/register', {
        name,
        email: name + '@example.test',
        password: 'test-password',
      })
    ).cookie;
  const a = await register('a'),
    b = await register('b');
  const food = {
    kind: 'expense',
    name: 'Lunch',
    day: '2024-02-29',
    category: 'Food',
    amount: 1099,
    recurring: true,
  };
  const {
    data: { id },
  } = await call(a, 'POST', 'entries', food, 201);
  assert.deepEqual((await call(b, 'GET', 'state')).data.entries, []);
  const query = { question: 'summary', month: '2024-02' };
  await call('', 'POST', 'assistant', query, 401);
  await call(a, 'POST', 'assistant', { ...query, owner: 2 }, 400);
  await call(a, 'POST', 'assistant', { ...query, month: '2024-13' }, 400);
  assert.match((await call(a, 'POST', 'assistant', query)).data.answer, /10\.99/);
  assert.doesNotMatch((await call(b, 'POST', 'assistant', query)).data.answer, /10\.99/);
  await call(b, 'PUT', 'entries/' + id, { ...food, amount: 900 }, 404);
  await call(b, 'DELETE', 'entries/' + id, {}, 404);
  await call(a, 'POST', 'entries', { ...food, amount: -3 }, 400);
  await call(a, 'POST', 'entries', { ...food, day: '2024-02-30' }, 400);
  await call(a, 'PUT', 'entries/' + id, { ...food, amount: 999 });
  await stop();
  await start();
  const [saved] = (await call(a, 'GET', 'state')).data.entries;
  assert.equal(saved.amount, 999);
  assert.equal(saved.recurring, true);
  await call(a, 'DELETE', 'entries/' + id, {}, 204);
  const limit = { ...food, kind: 'budget', recurring: false };
  await call(a, 'POST', 'entries', limit, 201);
  await call(a, 'POST', 'entries', { ...limit, category: 'food' }, 409);
  const {
    data: { id: goal },
  } = await call(a, 'POST', 'entries', { ...limit, kind: 'goal' }, 201);
  const contribution = { ...limit, kind: 'contribution', goal };
  await call(b, 'POST', 'entries', contribution, 404);
  await call(a, 'POST', 'entries', contribution, 201);
  await call(a, 'POST', 'entries', contribution, 400);
  await call(a, 'DELETE', 'entries/' + goal, {}, 204);
  assert.equal((await call(a, 'GET', 'state')).data.entries.length, 1);
  await call(a, 'POST', 'logout', {});
  await call(a, 'GET', 'state', undefined, 401);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';

test('practice ledger survives logout and restart and stays separate by browser', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'practice-'));
  const file = join(dir, 'ledger.sqlite');
  let app = createApp(file, null);
  t.after(() => {
    app.locals.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const cookies = new Map();
  async function request(url, body, status = 200) {
    const req = new IncomingMessage(new Socket());
    Object.defineProperty(req.socket, 'remoteAddress', { value: '127.0.0.1' });
    const res = new ServerResponse(req);
    req.url = '/api/' + url;
    req.method = body ? 'POST' : 'GET';
    req.headers.cookie = [...cookies.values()].join('; ');
    if (body) {
      const data = Buffer.from(JSON.stringify(body));
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(data.length);
      req.push(data);
    }
    req.push(null);
    const result = await new Promise((resolve) => {
      res.end = resolve;
      app(req, res);
    });
    assert.equal(res.statusCode, status);
    for (const value of [res.getHeader('set-cookie') || []].flat()) {
      cookies.set(value.split('=')[0], value.split(';')[0]);
    }
    return result && JSON.parse(result);
  }
  const sampleLogin = { email: 'nour.hassan@example.com', password: 'Cairo2026!', month: '2026-12' };
  await request('auth/preview', { month: sampleLogin.month }, 404);
  await request('auth/login', { ...sampleLogin, password: 'wrong' }, 401);
  await request('auth/register', { ...sampleLogin, name: 'Someone' }, 409);
  await request('auth/login', sampleLogin);
  const preview = await request('session');
  assert.equal(preview.user.name, 'Nour Hassan');
  assert.ok(preview.entries.length > 10);
  await request('logout', {});
  assert.equal(await request('session'), null);
  const login = { email: 'test', password: 'test' };
  await request('auth/register', { ...login, name: 'Test' }, 400);
  await request('auth/login', { ...login, password: 'bad' }, 401);
  const first = await request('auth/login', login);
  assert.deepEqual((await request('session')).entries, []);
  await request(
    'entries',
    { kind: 'income', amount: 75000, day: '2026-12-01', name: 'Work', category: 'Salary' },
    201,
  );
  await request('logout', {});
  assert.equal(await request('session'), null);
  app.locals.db.close();
  app = createApp(file, null);
  assert.deepEqual(await request('auth/login', login), first);
  const state = await request('session');
  assert.equal(state.entries[0].amount, 75000);
  assert.equal(state.user.email, 'test');
  const expense = { kind: 'expense', amount: 1250, day: '2026-12-02', category: 'Food' };
  await request('entries', expense, 201);
  assert.equal((await request('session')).entries[0].name, '');
  await request('entries', { ...expense, kind: 'income' }, 400);
  await request('entries', { ...expense, kind: 'goal' }, 400);
  cookies.clear();
  assert.notDeepEqual(await request('auth/login', login), first);
  assert.deepEqual((await request('session')).entries, []);
});

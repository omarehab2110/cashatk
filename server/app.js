import { answerQuestion, deepseek, questionSchema } from './assistant.js';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { z } from 'zod';
import { sample, sampleAccount } from './sample.js';

const derive = promisify(scrypt);
const random = () => randomBytes(32).toString('hex');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const month = z.string().regex(/^(19|20)\d\d-(0[1-9]|1[0-2])$/);
const label = z.string().trim().min(1).max(64);
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
});
const entry = z
  .object({
    kind: z.enum(['expense', 'income', 'budget', 'goal', 'contribution']),
    name: z.string().trim().max(64).default(''),
    amount: z.int().positive().max(9999999999),
    day: z.iso.date().refine((day) => month.safeParse(day.slice(0, 7)).success),
    category: z.string().trim().max(32).default(''),
    recurring: z.boolean().default(false),
    goal: z.int().positive().nullable().default(null),
  })
  .refine(
    (e) =>
      (e.kind === 'expense' || e.name.length > 0) &&
      (e.kind === 'contribution') === (e.goal !== null) &&
      (!e.recurring || e.kind === 'expense') &&
      (['goal', 'contribution'].includes(e.kind) || e.category.length > 0),
  );

export function createApp(
  filename = ':memory:',
  provider = process.env.DEEPSEEK_API_KEY ? deepseek : null,
) {
  const app = express();
  const db = new DatabaseSync(filename);
  app.locals.db = db;
  db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE,name TEXT NOT NULL,salt TEXT,password BLOB);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner INTEGER REFERENCES users ON DELETE CASCADE, expires INTEGER);
 CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY AUTOINCREMENT,owner INTEGER REFERENCES users ON DELETE CASCADE,kind TEXT,name TEXT,amount INTEGER,day TEXT,category TEXT COLLATE NOCASE, recurring INTEGER,goal INTEGER REFERENCES entries ON DELETE CASCADE);
 CREATE INDEX IF NOT EXISTS by_owner ON entries(owner);
 CREATE UNIQUE INDEX IF NOT EXISTS budgets ON entries(owner,substr(day,1,7),category) WHERE kind='budget';`);
  const get = (sql, ...params) => db.prepare(sql).get(...params);
  const run = (sql, ...params) => db.prepare(sql).run(...params);
  const add = (uid, e) =>
    run(
      'INSERT INTO entries(owner,kind,name,amount,day,category,recurring,goal) VALUES (?,?,?,?,?,?,?,?)',
      uid,
      e.kind,
      e.name,
      e.amount,
      e.day,
      e.category,
      +e.recurring,
      e.goal ?? null,
    ).lastInsertRowid;
  const fail = (res, message, status = 400) => res.status(status).json({ message });
  const ttl = 7 * 86400000;
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'font-src': ["'self'"],
          'img-src': ["'self'", 'data:'],
          // Keep the HTTP demo's same-origin assets on its actual protocol.
          ...(process.env.CASHATK_HTTP_DEMO === '1' ? { 'upgrade-insecure-requests': null } : {}),
        },
      },
    }),
  );
  app.use(
    '/api',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      console.log(req.method, req.path);
      if (
        req.method !== 'GET' &&
        (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site')
      )
        return fail(res, 'Use a same-site JSON request.', 403);
      req.hash = digest(req.headers.cookie?.match(/(?:^|; *)cashatk=([a-f0-9]{64})/)?.[1] ?? '');
      req.user = get(
        'SELECT id,name,email FROM users JOIN sessions ON owner=id WHERE token=? AND expires>?',
        req.hash,
        Date.now(),
      );
      if (req.user?.email?.startsWith('test:')) req.user.email = 'test';
      next();
    },
    express.json({ limit: '8kb' }),
  );
  const limit = rateLimit({
    windowMs: 600000,
    limit: 60,
    message: { message: 'Too many attempts. Try again in ten minutes.' },
  });
  app.post('/api/auth/:mode', limit, async (req, res) => {
    const mode = req.params.mode;
    if (!['register', 'login'].includes(mode)) return fail(res, 'Unknown request.', 404);
    let id;
    if (mode === 'login' && req.body?.email === 'test') {
      if (req.body.password !== 'test')
        return fail(res, 'Check your email and password and try again.', 401);
      const device = req.headers.cookie?.match(/(?:^|; *)cashatk_test=([a-f0-9]{64})/)?.[1] ?? random();
      const account = 'test:' + digest(device);
      run("INSERT OR IGNORE INTO users(email,name) VALUES (?, 'Test')", account);
      id = get('SELECT id FROM users WHERE email=?', account).id;
      res.cookie('cashatk_test', device, {
        httpOnly: true,
        sameSite: 'strict',
        secure: req.secure,
        maxAge: 365 * 86400000,
      });
    } else if (
      typeof req.body?.email === 'string' &&
      req.body.email.toLowerCase() === sampleAccount.email &&
      !get('SELECT id FROM users WHERE email=?', sampleAccount.email)
    ) {
      if (mode === 'register') return fail(res, 'This email is already in use. Try signing in.', 409);
      if (req.body.password !== sampleAccount.password)
        return fail(res, 'Check your email and password and try again.', 401);
      const m = month.parse(req.body.month);
      id = run('INSERT INTO users(name) VALUES (?)', sampleAccount.name).lastInsertRowid;
      for (const e of sample(m)) {
        const goal = add(id, e);
        if (e.kind === 'goal')
          add(id, {
            ...e,
            goal,
            kind: 'contribution',
            amount: e.name === 'Summer trip' ? 1240000 : 840000,
          });
      }
    } else {
      const { email, password } = credentials.parse(req.body);
      const user = get('SELECT * FROM users WHERE email=?', email);
      const salt = user?.salt ?? random();
      const key = await derive(password, salt, 64, { N: 32768, maxmem: 67108864 });
      if (mode === 'register') {
        const name = label.parse(req.body.name);
        if (user) return fail(res, 'This email is already in use. Try signing in.', 409);
        id = run(
          'INSERT INTO users(email,name,salt,password) VALUES(?,?,?,?)',
          email,
          name,
          salt,
          key,
        ).lastInsertRowid;
      } else if (mode === 'login' && user && timingSafeEqual(user.password, key)) id = user.id;
      else return fail(res, 'Check your email and password and try again.', 401);
    }
    run('DELETE FROM sessions WHERE expires<=? OR token=?', Date.now(), req.hash);
    const token = random();
    run('INSERT INTO sessions VALUES (?,?,?)', digest(token), id, Date.now() + ttl);
    run('DELETE FROM users WHERE email IS NULL AND id NOT IN (SELECT owner FROM sessions)');
    res
      .cookie('cashatk', token, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: ttl })
      .json({ id });
  });
  app.get('/api/session', (req, res, next) => (req.user ? next() : res.json(null)));
  app.use('/api', (req, res, next) =>
    req.user ? next() : fail(res, 'Sign in again to continue.', 401),
  );
  app.post('/api/logout', (req, res) => {
    run('DELETE FROM sessions WHERE token=?', req.hash);
    if (!req.user.email) run('DELETE FROM users WHERE id=?', req.user.id);
    res.clearCookie('cashatk').end();
  });
  const ledger = db.prepare(
    'SELECT id,kind,name,day,amount,category,recurring,goal FROM entries WHERE owner=? ORDER BY day DESC,id DESC',
  );
  app.get(['/api/session', '/api/state'], (req, res) =>
    res.json({
      user: req.user,
      cloudAvailable: req.user.email !== 'test' && Boolean(provider),
      entries: ledger.all(req.user.id).map((e) => ({ ...e, recurring: !!e.recurring })),
    }),
  );
  const questions = rateLimit({
    windowMs: 60000,
    limit: 12,
    message: { message: 'Please wait a minute before asking again.' },
  });
  app.post('/api/assistant', questions, async (req, res) => {
    const input = questionSchema.safeParse(req.body);
    if (!input.success)
      return fail(res, 'Choose a valid month and ask a question of up to 500 characters.');
    res.json(
      await answerQuestion(
        input.data,
        ledger.all(req.user.id),
        req.user.email === 'test' ? null : provider,
      ),
    );
  });
  const owned = (uid, id) => get('SELECT * FROM entries WHERE owner=? AND id=?', uid, id);
  function save(req, res) {
    const uid = req.user.id;
    const e = entry.parse(req.body);
    const id = Number(req.params.id);
    if (req.method === 'PUT' && (!Number.isSafeInteger(id) || owned(uid, id)?.kind !== e.kind))
      return fail(res, 'Entry not found.', 404);
    if (e.goal) {
      const goal = owned(uid, e.goal);
      if (goal?.kind !== 'goal') return fail(res, 'Goal not found.', 404);
      if (e.day < goal.day) return fail(res, 'Choose a date on or after the goal start.');
      const sum = get(
        'SELECT coalesce(sum(amount),0) AS total FROM entries WHERE goal=? AND id!=?',
        e.goal,
        id || 0,
      ).total;
      if (sum + e.amount > goal.amount) return fail(res, 'Enter an amount within the remaining goal.');
    }
    if (e.kind === 'goal' && id) {
      const { total, first } = get(
        'SELECT sum(amount) AS total,min(day) AS first FROM entries WHERE goal=?',
        id,
      );
      if (total > e.amount || (first && e.day > first))
        return fail(res, 'Check the target and start against your existing contributions.');
    }
    if (req.method === 'POST') return res.status(201).json({ id: add(uid, e) });
    run(
      'UPDATE entries SET name=?,amount=?,day=?,category=?,recurring=?,goal=? WHERE owner=? AND id=?',
      e.name,
      e.amount,
      e.day,
      e.category,
      +e.recurring,
      e.goal,
      uid,
      id,
    );
    res.json({ id });
  }
  app.post('/api/entries', save);
  app.put('/api/entries/:id', save);
  app.delete('/api/entries/:id', (req, res) => {
    if (!run('DELETE FROM entries WHERE owner=? AND id=?', req.user.id, req.params.id).changes)
      return fail(res, 'Entry not found.', 404);
    res.status(204).end();
  });
  app.use('/api', (_req, res) => fail(res, 'Unknown request.', 404));
  const dist = resolve('dist/cashatk/browser');
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
  app.use((err, req, res, _next) => {
    if (err instanceof z.ZodError || err.status === 400)
      return fail(res, 'Check the fields and try again.');
    if (err.message.includes('UNIQUE constraint'))
      return fail(res, 'Already exists. Edit the existing record instead.', 409);
    console.error(err.message);
    return fail(res, 'Something went wrong. Please try again.', 500);
  });
  return app;
}

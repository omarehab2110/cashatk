import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerQuestion, deepseek } from '../server/assistant.js';

const entries = [
  { kind: 'income', amount: 100000, day: '2025-03-01' },
  { kind: 'expense', amount: 15000, category: 'Food', name: 'Private lunch', day: '2025-03-02' },
  { kind: 'budget', amount: 10000, category: 'Food', day: '2025-03-01' },
  { kind: 'expense', amount: 20000, category: 'Food', day: '2025-02-02' },
];
const query = { month: '2025-03', question: 'Check budgets' };
test('local answers, opt in and failure recovery', async () => {
  let calls = 0;
  const unavailable = async () => {
    calls++;
    throw new Error('offline');
  };
  const local = await answerQuestion(query, entries, unavailable);
  assert.equal(calls, 0);
  assert.match(local.answer, /Food · EGP 50 over/);
  const failed = await answerQuestion({ ...query, cloud: true }, entries, unavailable);
  assert.equal(calls, 1);
  assert.equal(failed.answer, local.answer);
  assert.equal(failed.fallback, true);
});
test('Flash receives grouped EGP figures and returns text', async () => {
  let payload;
  const request = async (_url, options) => {
    payload = JSON.parse(options.body);
    return Response.json({ choices: [{ message: { content: 'Review your food budget.' } }] });
  };
  const result = await answerQuestion({ ...query, cloud: true }, entries, (question, data) =>
    deepseek(question, data, request),
  );
  assert.equal(result.source, 'DeepSeek Flash');
  assert.equal(payload.model, 'deepseek-flash');
  assert.doesNotMatch(JSON.stringify(payload), /Private lunch/);
  const { summary } = JSON.parse(payload.messages[1].content);
  assert.equal(summary.previousMonth.expenses, 200);
  assert.equal(summary.net, 850);
  assert.deepEqual(summary.categories, [{ name: 'Food', spent: 150, limit: 100 }]);
});

test('transaction descriptions stay in local answers', async () => {
  const local = async (question) => (await answerQuestion({ ...query, question }, entries)).answer;
  assert.match(await local('Largest purchase'), /Private lunch · EGP 150/);
  assert.match(await local('Compare last month'), /EGP 50 less/);
  assert.match(await local('How can I spend less?'), /EGP 865/);
  assert.match(await local('Recurring expenses'), /EGP 0/);
});
test('Arabic questions use the same totals and translated categories', async () => {
  const ask = async (question) =>
    (await answerQuestion({ ...query, question, language: 'ar' }, entries)).answer;
  assert.match(await ask('ملخص الشهر'), /850/);
  assert.match(await ask('راجع ميزانياتي'), /الطعام.*50/);
  assert.match(await ask('كيف أقلل مصروفاتي؟'), /865/);
  assert.match(await ask('مصروفات متكررة'), /0/);
});

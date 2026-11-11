import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const button = (p, name) => p.getByRole('button', { name, exact: true });
const nav = async (p, name) => p.getByRole('navigation').getByText(name, { exact: true }).click();
const signInSample = async (p) => {
  await p.locator('[name=email]').fill('nour.hassan@example.com');
  await p.locator('[name=password]').fill('Cairo2026!');
  await button(p, 'Sign in').click();
};
const preview = async (p) => {
  await p.goto('/login');
  await signInSample(p);
  await expect(p.locator('.big')).toContainText('11,000');
};
const fill = async (p, name, amount, category) => {
  const modal = p.locator('dialog[open]');
  if (name) await modal.locator('input[name=name]').fill(name);
  await modal.locator('input[name=amount]').fill(String(amount));
  if (category) await modal.locator('select').selectOption(category);
};
const save = async (p, kind) => {
  await button(p, 'Save ' + kind).click();
  await expect(p.locator('dialog[open]')).toHaveCount(0);
};
const add = async (p, kind, name, amount, category) => {
  await button(p, (['goal', 'budget'].includes(kind) ? 'Create ' : 'Add ') + kind)
    .first()
    .click();
  await fill(p, name, amount, category);
  await save(p, kind);
};
const signOut = async (p) => {
  await button(p, 'Sign out').click();
  await button(p.locator('dialog[open]'), 'Sign out').click();
  await expect(p).toHaveURL(/login/);
};
test('real account, arithmetic, edits, goals, month switching and persistence', async ({ page: p }) => {
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  await p.goto('/register');
  await p.locator('[name=name]').fill('Mona');
  await p.locator('[name=email]').fill('mona@example.test');
  await p.locator('[name=password]').fill('local-test-password');
  await button(p, 'Create account').click();
  await expect(p.locator('.big')).toContainText('EGP 0');
  await add(p, 'income', 'Allowance', 10000, 'Salary');
  await nav(p, 'Budgets');
  await add(p, 'budget', null, 2000, 'Food');
  await nav(p, 'Expenses');
  await add(p, 'expense', 'Lunch', 1250, 'Food');
  await add(p, 'expense', 'Taxi', 500, 'Transport');
  await nav(p, 'Goals');
  await add(p, 'goal', 'Trip', 5000);
  await add(p, 'contribution', null, 1000);
  await nav(p, 'Dashboard');
  await expect(p.locator('.big')).toContainText('8,250');
  await expect(p.locator('.ring')).toContainText('1,750');
  await expect(p.locator('.side-stack')).toContainText('750 left');
  await expect(p.locator('.side-stack')).toContainText('20%');
  await button(p, 'Add expense').click();
  await fill(p, 'Dinner', 900, 'Food');
  await p.getByText('Recurring expense', { exact: true }).click();
  await save(p, 'expense');
  await expect(p.locator('.big')).toContainText('7,350');
  await expect(p.locator('.ring')).toContainText('2,650');
  await expect(p.locator('.side-stack')).toContainText('150 over');
  await nav(p, 'Expenses');
  await p.getByText('Recurring only').click();
  await expect(p.locator('transaction-row')).toHaveCount(1);
  await p.getByText('Dinner').click();
  await p.waitForURL(/edit/);
  await p.reload();
  await expect(p.locator('[name=amount]')).toHaveValue('900');
  await fill(p, null, 600);
  await save(p, 'expense');
  await expect(p.locator('transaction-row')).toHaveCount(1);
  await nav(p, 'Reports');
  for (const val of ['2,350', '7,650', '150 left', 'No limit', '20%'])
    await expect(p.locator('.reports')).toContainText(val);
  await nav(p, 'Dashboard');
  await p.getByText('Dinner').click();
  await button(p, 'Delete entry').click();
  await button(p, 'Delete').click();
  await expect(p.locator('.big')).toContainText('8,250');
  await nav(p, 'Goals');
  await add(p, 'contribution', null, 500);
  await expect(p.locator('.goals')).toContainText('30%');
  await nav(p, 'Income');
  await p.getByText('Allowance').click();
  await fill(p, null, 11000);
  await save(p, 'income');
  await button(p, 'Next month').click();
  await nav(p, 'Reports');
  await expect(p.locator('.summary')).not.toContainText('9,250');
  await button(p, 'Previous month').click();
  await p.reload();
  await expect(p.locator('.summary')).toContainText('9,250');
  await signOut(p);
  await p.goto('/reports');
  await p.locator('[name=email]').fill('mona@example.test');
  await p.locator('[name=password]').fill('local-test-password');
  await button(p, 'Sign in').click();
  await expect(p.locator('.summary')).toContainText('9,250');
  await expect(p.locator('.reports')).toContainText('30%');
  expect(errors).toEqual([]);
});
test('keyboard, validation, failed save and double submission', async ({ page: p }) => {
  await preview(p);
  await button(p, 'Add expense').press('Enter');
  await expect(p.locator('dialog[open] input').first()).toHaveAttribute('name', 'amount');
  await expect(p.locator('dialog[open] input').nth(1)).toHaveAttribute('name', 'name');
  await fill(p, null, '-1', 'Food');
  await button(p, 'Save expense').press('Enter');
  await expect(p.locator('[name=amount]')).toBeFocused();
  await fill(p, null, '12.50');
  await p.route('**/api/entries', (route) => route.abort(), { times: 1 });
  await button(p, 'Save expense').click();
  await expect(p.locator('[role=alert]')).toBeVisible();
  await expect(p.locator('[name=amount]')).toHaveValue('12.50');
  let writes = 0;
  await p.route('**/api/entries', async (route) => {
    writes++;
    await new Promise((r) => setTimeout(r, 150));
    await route.continue();
  });
  await button(p, 'Save expense').evaluate((b) => {
    b.click();
    b.click();
  });
  await expect(p.locator('.big')).toContainText('10,987.5');
  expect(writes).toBe(1);
  await p.reload();
  await expect(p.locator('.big')).toContainText('10,987.5');
  await signOut(p);
  await signInSample(p);
  await expect(p.locator('.big')).toContainText('11,000');
});
test('desktop, laptop and mobile layouts', async ({ page: p }) => {
  await preview(p);
  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [820, 820],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width, height });
    for (const name of ['Dashboard', 'Expenses', 'Income', 'Budgets', 'Goals', 'Reports']) {
      await nav(p, name);
      await expect(p.locator('h1')).toHaveText(name);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        name + ' ' + width,
      ).toBeLessThanOrEqual(width);
    }
  }
  await nav(p, 'Dashboard');
  await add(p, 'expense', 'Mobile expense', 67, 'Transport');
  await expect(p.locator('.big')).toContainText('10,933');
});

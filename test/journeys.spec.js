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
test('WCAG automated checks', async ({ page: p }) => {
  await p.goto('/login');
  const issues = [];
  const audit = async (name) => {
    await p.evaluate(() =>
      Promise.all(document.getAnimations().map((anim) => anim.finished.catch(() => {}))),
    );
    const result = await new AxeBuilder({ page: p })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    for (const v of result.violations)
      issues.push([name, v.id, v.nodes.slice(0, 2).map((n) => n.target)]);
  };
  await audit('login');
  await preview(p);
  await audit('dashboard');
  await button(p, 'Ask Pip').click();
  await audit('assistant');
  await p.keyboard.press('Escape');
  await button(p, 'Preview spending with Pip').click();
  await audit('forecast');
  await p.keyboard.press('Escape');
  await button(p, 'Add expense').click();
  await audit('editor');
  await p.keyboard.press('Escape');
  for (const name of ['Expenses', 'Income', 'Budgets', 'Goals', 'Reports']) {
    await nav(p, name);
    await audit(name);
  }
  expect(issues).toEqual([]);
});
test('category drill-down, month picker and recovery from duplicate budget', async ({ page: p }) => {
  await preview(p);
  await p.locator('.legend').getByText('Food', { exact: true }).click();
  await expect(p.locator('transaction-row')).toHaveCount(4);
  await expect(p.locator('.filters select')).toHaveValue('Food');
  await p.locator('.filters input[type=search]').fill('brunch');
  await expect(p.locator('transaction-row')).toHaveCount(1);
  await p.locator('.transaction').click();
  await button(p, 'Cancel').click();
  await expect(p.locator('transaction-row')).toHaveCount(1);
  await nav(p, 'Budgets');
  await button(p, 'Create budget').click();
  await fill(p, null, 300, 'Food');
  await button(p, 'Save budget').click();
  await expect(p.locator('[role=alert]')).toBeVisible();
  await p.locator('dialog[open] select').selectOption('Health');
  await save(p, 'budget');
  await expect(p.locator('.budget-row').getByText('Health')).toBeVisible();
  await p.locator('.month button').nth(1).click();
  await button(p, 'Previous year').click();
  await button(p, 'Jan').click();
  await expect(p.locator('.empty')).toBeVisible();
  await p.locator('.month button').nth(1).click();
  await button(p, 'This month').click();
  await expect(p.locator('.budget-row').getByText('Health')).toBeVisible();
});

test('desktop commands, sortable ledgers, filters and return focus', async ({ page: p }) => {
  await preview(p);
  await p.keyboard.press('Control+k');
  const field = p.getByRole('combobox', { name: 'Find a page, action or transaction' });
  await expect(field).toBeFocused();
  await field.fill('groceries');
  await expect(p.getByRole('option')).toHaveCount(2);
  await field.press('ArrowDown');
  await field.press('Enter');
  await expect(p.locator('dialog[open] [name=name]')).toHaveValue('Weekly groceries');
  await p.keyboard.press('Escape');
  await expect(p).toHaveURL(/expenses$/);
  await button(p, 'Amount (EGP), sort highest first').click();
  await expect(p.locator('.transaction').first()).toContainText('Apartment rent');
  await button(p, 'Amount (EGP), sort lowest first').click();
  await expect(p.locator('.transaction').first()).toContainText('Ride home');
  await p.locator('.transaction').last().click();
  await button(p, 'Cancel').click();
  await expect(p.locator('.transaction').last()).toBeFocused();
  await p.getByText('Reset filters').click();
  await expect(p.locator('.transaction').first()).toContainText('Fresh groceries');
  await button(p, 'Search Ctrl K').click();
  await field.fill('add income');
  await field.press('Enter');
  await expect(p.locator('dialog[open] h2')).toHaveText('Add income');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+k');
  await field.fill('reports');
  await field.press('Enter');
  await expect(p).toHaveURL(/reports$/);
});

test('chart inspection, theme persistence, motion switch, category forecasts and milestone', async ({
  page: p,
}) => {
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  p.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  await preview(p);
  const food = p.locator('.legend a').filter({ hasText: 'Food' });
  await food.hover();
  await expect(p.locator('.ring')).toContainText('1,920');
  await expect(p.locator('.ring')).toContainText('23.4%');
  await p.mouse.move(8, 8);
  await expect(p.locator('.ring')).toContainText('8,200');
  await button(p, 'Daily').click();
  await expect(button(p, 'Daily')).toHaveAttribute('aria-pressed', 'true');
  await button(p, 'Running').click();
  await button(p, 'Blueprint').click();
  await expect(p.locator('cash-app')).toHaveAttribute('data-scene', 'sea');
  await p.getByRole('switch').click();
  await p.reload();
  await expect(button(p, 'Blueprint')).toHaveAttribute('aria-pressed', 'true');
  await expect(p.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  await p.getByRole('switch').click();
  await button(p, 'Add expense').click();
  await fill(p, 'Dinner', 220, 'Food');
  await expect(p.locator('.impact')).toContainText('EGP 40 over');
  await fill(p, null, 120);
  await expect(p.locator('.impact')).toContainText('EGP 60 left');
  await save(p, 'expense');
  await expect(p.locator('.side-stack')).toContainText('60 left');
  await nav(p, 'Goals');
  const trip = p.locator('.goal').filter({ hasText: 'Summer trip' });
  await expect(p.locator('.goal img, .goal .landscape, .goal-cover')).toHaveCount(0);
  await button(trip, 'Add contribution').click();
  await fill(p, null, 7600);
  await expect(p.locator('.impact')).toContainText('EGP 0 left');
  await save(p, 'contribution');
  await expect(trip).toContainText('Goal reached');
  await expect(p.locator('body > canvas')).toBeAttached();
  await expect(p.locator('body > canvas')).toHaveCount(0, { timeout: 10000 });
  expect(errors).toEqual([]);
});

test('reduced motion preference and keyboard access', async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto('/login');
  await p.locator('.demo-slider').press('End');
  await expect(p.locator('.postcard')).toContainText('Goal reached');
  await expect(p.locator('body > canvas')).toHaveCount(0);
  await signInSample(p);
  await expect(p.getByRole('switch')).toBeDisabled();
  await expect(p.locator('cash-app')).toHaveClass(/still/);
  await button(p, 'Daily').click();
  await button(p, 'Running').click();
  await expect.poll(() => p.evaluate(() => document.getAnimations().length)).toBe(0);
  await p.locator('.legend a').first().focus();
  await expect(p.locator('.ring')).toContainText('Housing');
  await p.keyboard.press('Enter');
  await expect(p.locator('.filters select')).toHaveValue('Housing');
});

test('Pip preview is reversible and local questions reflect the selected month', async ({ page: p }) => {
  await preview(p);
  await button(p, 'Preview spending with Pip').click();
  for (const [index, mood] of ['high', 'steady', 'low', 'negative'].entries()) {
    await p.locator('.states button').nth(index).click();
    await expect(p.locator('.pip-result')).toHaveAttribute('data-mood', mood);
  }
  await button(p, 'Done').click();
  await expect(p.locator('.balance')).toHaveAttribute('data-mood', 'high');
  await button(p, 'Ask Pip').click();
  await button(p, 'Check budgets').click();
  await expect(p.getByRole('log')).toContainText('Shopping · EGP 140 over');
  await p.getByPlaceholder('Ask about your month…').fill('Month summary');
  await p.keyboard.press('Enter');
  await expect(p.getByRole('log')).toContainText('EGP 11,000');
  await p.keyboard.press('Escape');
  await button(p, 'Next month').click();
  await button(p, 'Ask Pip').click();
  await button(p, 'Month summary').click();
  await expect(p.getByRole('log')).toContainText('No income or expenses');
  await expect(p.getByRole('log')).not.toContainText('11,000');
});

test('Arabic locale, keyboard search and localized money entry preserve the ledger', async ({
  page: p,
}) => {
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await preview(p);
  await button(p, 'العربية').click();
  await expect(p.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(p.locator('.big')).toContainText('11,000');
  await button(p, 'إضافة مصروف').click();
  await fill(p, 'طعام', '١٢٣٫٥٠', 'Food');
  await button(p, 'حفظ المصروف').click();
  await expect(p.locator('.big')).toContainText('10,876.50');
  await p.reload();
  await expect(p.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(p.locator('nav')).toBeVisible();
  await p.keyboard.press('Control+k');
  await p.locator('.search-bar input').fill('التقارير');
  await p.keyboard.press('Enter');
  await expect(p).toHaveURL(/reports$/);
  await expect(p.locator('.summary')).toContainText('10,876.50');
  await button(p, 'English').click();
  await expect(p.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(p.locator('h1')).toHaveText('Reports');
  expect(errors).toEqual([]);
});

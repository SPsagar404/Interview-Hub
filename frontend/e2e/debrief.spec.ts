import { type Browser, expect, type Page, type TestInfo, test } from '@playwright/test';
import { ownAddress } from './visitor';

test.beforeEach(({ context }) => ownAddress(context));
const another = async (browser: Browser, info: TestInfo) => {
  const context = await browser.newContext(info.project.use);
  await ownAddress(context);
  return context;
};

// These accounts are made by `pnpm e2e:api` in its throwaway database.
const signIn = async (page: Page, name: string, next: string) => {
  await page.goto(`/sign-in?next=${next}`);
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
};
const check = async (page: Page) => {
  const { overflow, small } = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: innerWidth > 700 ? [] : [...document.querySelectorAll<HTMLElement>('main a, main button, main select, main label:has(input[type=checkbox])')]
      .filter((e) => !e.closest('h3') && !e.closest('p') && e.getBoundingClientRect().height > 1 && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent),
  }));
  expect(overflow).toBeLessThanOrEqual(0);
  expect(small).toEqual([]);
};

test('a debrief goes from a tracked interview to a published question', async ({ page, browser }, info) => {
  const size = info.project.name;
  const company = `Zebra Works ${size} ${Date.now() % 1_000_000}`;
  const good = 'How would you roll back a bad migration without losing writes?';
  const bad = 'Someone Private asked me about the CAP theorem.';
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await signIn(page, `sender_${size}`, '/me/interviews');
  await page.getByLabel('Company').fill(company);
  await page.getByLabel('Role').fill('Backend engineer');
  await page.getByLabel('Round', { exact: true }).selectOption('DOMAIN');
  await page.getByLabel('Date and time').fill('2026-11-20T11:00');
  await page.getByRole('button', { name: 'Add interview' }).click();
  await page.getByRole('listitem').filter({ hasText: company }).getByRole('link', { name: 'Write a debrief' }).click();

  await expect(page.getByLabel('Company')).toHaveValue(company);
  await expect(page.getByLabel('Month')).toHaveValue('2026-11');
  await page.getByRole('textbox', { name: 'Question 1' }).fill('short');
  await page.getByRole('button', { name: 'Send debrief' }).click();
  await expect(page.getByText('Write at least 15 characters.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Question 1' })).toBeFocused();
  await page.getByRole('textbox', { name: 'Question 1' }).fill('This box will be removed again.');
  await page.getByRole('button', { name: 'Add another question' }).click();
  await page.getByRole('textbox', { name: 'Question 2' }).fill(good);
  await page.getByRole('button', { name: 'Add another question' }).click();
  await page.getByRole('textbox', { name: 'Question 3' }).fill(bad);
  await page.getByRole('button', { name: 'Remove question 1' }).click();
  await expect(page.getByRole('textbox', { name: 'Question 1' })).toHaveValue(good);
  await page.getByLabel('Anything else?').fill('Friendly round.');
  await check(page);
  await page.getByRole('button', { name: 'Send debrief' }).click();
  await expect(page.getByText('Thank you.')).toBeVisible();
  await expect(page.getByText('Waiting for review').first()).toBeVisible();
  await check(page);

  // An ordinary account finds nothing at /admin.
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'There is no page here' })).toBeVisible();

  const context = await another(browser, info);
  const admin = await context.newPage();
  admin.on('pageerror', (e) => errors.push(e.message));
  await signIn(admin, `admin_${size}`, '/admin');
  await admin.getByRole('navigation', { name: 'Waiting debriefs' }).getByRole('button', { name: company }).click();
  await expect(admin.getByRole('article')).toContainText('Friendly round.');
  await expect(admin.getByRole('main')).not.toContainText(`sender_${size}`);
  await admin.getByRole('checkbox', { name: bad }).uncheck();
  await admin.getByLabel('Topic').selectOption({ label: 'Databases' });
  await admin.getByLabel('Evidence').selectOption('VERIFIED');
  await admin.getByLabel('I saw proof').check();
  await admin.getByLabel('Add it as a new company').check();
  await check(admin);
  await admin.getByRole('button', { name: 'Publish 1 question' }).click();
  await expect(admin.getByRole('status')).toContainText('Published 1 question');
  await context.close();

  await page.goto('/me/debriefs');
  await expect(page.getByText('1 of 2 questions published.').first()).toBeVisible();
  await page.getByRole('link', { name: good }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(good);
  await expect(page.getByText('Verified', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Nov 2026').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('a rejected debrief says why, and an unconfirmed account is asked to confirm', async ({ page, browser }, info) => {
  const size = info.project.name;
  const company = `Reject Co ${size} ${Date.now() % 1_000_000}`;
  await signIn(page, `sender_${size}`, '/me/debriefs/new');
  await page.getByLabel('Company').fill(company);
  await page.getByLabel('Role').fill('QA engineer');
  await page.getByLabel('Round').selectOption('BEHAVIOURAL');
  await page.getByLabel('Month').selectOption({ index: 1 });
  await page.getByRole('textbox', { name: 'Question 1' }).fill('Tell me about a bug you are proud of finding.');
  await page.getByRole('button', { name: 'Send debrief' }).click();
  await expect(page.getByText('Thank you.')).toBeVisible();

  const context = await another(browser, info);
  const admin = await context.newPage();
  await signIn(admin, `admin_${size}`, '/me/account');
  await admin.getByRole('link', { name: 'Admin', exact: true }).click();
  await admin.getByRole('navigation', { name: 'Waiting debriefs' }).getByRole('button', { name: company }).click();
  await admin.getByRole('button', { name: 'Reject', exact: true }).click();
  await admin.getByLabel('Why are you rejecting it?').fill('Too little detail to use.');
  await admin.getByRole('button', { name: 'Reject debrief' }).click();
  await expect(admin.getByRole('status')).toContainText('Rejected');
  await context.close();
  await page.goto('/me/debriefs');
  await expect(page.getByText('Reason: Too little detail to use.').first()).toBeVisible();

  const visitor = await (await another(browser, info)).newPage();
  const name = `new_${size}_${Date.now() % 1_000_000}`;
  await visitor.goto('/register?next=/me/debriefs/new');
  await visitor.getByLabel('Email').fill(`${name}@example.com`);
  await visitor.getByLabel('Handle').fill(name);
  await visitor.getByLabel('Password').fill('correct horse battery');
  await visitor.getByRole('button', { name: 'Create account' }).click();
  await expect(visitor.getByText('Confirm your email first.')).toBeVisible();
  await visitor.context().close();
});

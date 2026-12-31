import { expect, type Page, test } from '@playwright/test';
import { ownAddress } from './visitor';

test.beforeEach(({ context }) => ownAddress(context));

const PASSWORD = 'correct horse battery';
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('sign up from a save button, save, track an interview, sign out and back in', async ({ page }, info) => {
  const name = `e2e_${info.project.name}_${Date.now() % 1_000_000}`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/company/razorpay');
  await page.getByRole('button', { name: 'Save question' }).first().click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fcompany%2Frazorpay/);
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Handle').fill('a b');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Use 3 to 20 letters')).toBeVisible();
  await expect(page.getByLabel('Handle')).toBeFocused();
  await page.getByLabel('Handle').fill(name);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/company\/razorpay$/);
  const save = page.getByRole('button', { name: 'Save question' }).first();
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  const question = await page.locator('h3').first().textContent();

  await page.reload();
  await expect(page.getByRole('link', { name: 'My interviews' })).toBeVisible(); // the session survives a reload
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Saved', exact: true }).click();
  await expect(page.locator('h3')).toHaveText([question!]);
  await fits(page);

  await page.goto('/company/razorpay');
  await page.getByRole('link', { name: 'Track my interview' }).click();
  await expect(page.getByLabel('Company')).toHaveValue('Razorpay');
  await page.getByLabel('Role').fill('Backend engineer');
  await page.getByLabel('Round').selectOption('SYSTEM_DESIGN');
  const soon = new Date(Date.now() + 9 * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  await page.getByLabel('Date and time').fill(`${soon.getFullYear()}-${pad(soon.getMonth() + 1)}-${pad(soon.getDate())}T11:00`);
  await page.getByRole('button', { name: 'Add interview' }).click();
  await expect(page.getByText('in 9 days')).toBeVisible();
  await expect(page.getByRole('link', { name: 'See what they asked' })).toHaveAttribute('href', '/search?q=Razorpay&round=SYSTEM_DESIGN');
  await fits(page);
  await page.getByRole('button', { name: 'Mark cancelled' }).click();
  await expect(page.getByRole('heading', { name: 'Past and cancelled' })).toBeVisible();

  await page.getByRole('link', { name: 'Account', exact: true }).click();
  await expect(page.getByText('Not confirmed yet')).toBeVisible();
  await fits(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto('/me/saved');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fme%2Fsaved/);
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill('wrong password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('The email or password is wrong.')).toBeVisible();
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('h3')).toHaveText([question!]);
  expect(errors).toEqual([]);
});

test('anonymous visitors never call the auth API', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/auth') && calls.push(r.url()));
  await page.goto('/company/razorpay', { waitUntil: 'networkidle' });
  expect(calls).toEqual([]);
});

test('the Google button appears only when it is set up', async ({ page }) => {
  // Stubbed both ways, so the result does not depend on whether this machine has Google keys.
  let google = false;
  await page.route('**/api/auth/providers', (r) => r.fulfill({ json: { google }, headers: { 'access-control-allow-origin': 'http://localhost:3000', 'access-control-allow-credentials': 'true' } }));
  await page.goto('/sign-in', { waitUntil: 'networkidle' });
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveCount(0);
  google = true;
  await page.goto('/sign-in?next=/me/saved&error=google_cancelled');
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute('href', 'http://localhost:4000/api/auth/google?next=%2Fme%2Fsaved');
  await expect(page.getByText('Google sign-in was cancelled.')).toBeVisible();
  await fits(page);
});

test('bad email links explain themselves', async ({ page }) => {
  await page.goto('/verify-email#token=not-a-real-token-at-all-000');
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('This link has expired or was already used.')).toBeVisible();
  await page.goto('/reset-password');
  await expect(page.getByText('This link is not complete.')).toBeVisible();
});

test('the account prompt comes with the third note, and the note stays visible', async ({ page, request }) => {
  const find = async (q: string) => (await (await request.get(`http://localhost:4000/api/questions?q=${q}`)).json()).items as { id: string }[];
  const ids = (await find('webhook%20slow')).slice(0, 3).map((q) => q.id);
  expect(ids).toHaveLength(3);
  const prompt = page.getByRole('complementary', { name: 'Create an account' });
  for (const [i, id] of ids.entries()) {
    await page.goto(`/question/${id}`, { waitUntil: 'networkidle' });
    await expect(page.getByText('A strong answer separates')).toBeVisible();
    await expect(prompt).toHaveCount(i === 2 ? 1 : 0);
  }
  await prompt.getByRole('button', { name: 'Not now' }).click();
  await expect(prompt).toHaveCount(0);
});

test('a save made before the saved list arrives is kept', async ({ page }, info) => {
  const name = `slow_${info.project.name}_${Date.now() % 1_000_000}`;
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  // The list is read before the save, and arrives after it.
  await page.route('**/api/saved', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  await page.goto('/register?next=/company/razorpay');
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Handle').fill(name);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/company\/razorpay$/);
  const save = page.getByRole('button', { name: 'Save question' }).first();
  const stored = page.waitForResponse((r) => r.url().endsWith('/api/saved') && r.request().method() === 'POST');
  await save.click();
  await stored;
  const list = page.waitForResponse((r) => r.url().endsWith('/api/saved') && r.request().method() === 'GET');
  release();
  await (await list).finished();
  await page.waitForTimeout(300);
  await expect(save).toHaveAttribute('aria-pressed', 'true');
});

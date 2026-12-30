import { expect, type Page, test } from '@playwright/test';
import { ownAddress } from './visitor';

test.beforeEach(({ context }) => ownAddress(context));

const signIn = async (page: Page, size: string, next: string) => {
  await page.goto(`/sign-in?next=${next}`);
  await page.getByLabel('Email').fill(`admin_${size}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
};
const check = async (page: Page) => {
  const { overflow, small } = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: innerWidth > 700 ? [] : [...document.querySelectorAll<HTMLElement>('main a, main button, main select, main input:not([type=checkbox], [type=radio])')]
      .filter((e) => !e.closest('p') && e.getBoundingClientRect().height > 1 && e.getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 80)),
  }));
  expect(overflow).toBeLessThanOrEqual(0);
  expect(small).toEqual([]);
};

test('an admin adds a company and two questions, edits one and merges them', async ({ page, request }, info) => {
  const size = info.project.name;
  const tag = `${size}${Date.now() % 1_000_000}`;
  const company = `Wombat ${tag}`;
  const [first, second] = [`How would you shard the ${tag} orders table?`, `Shard the ${tag} orders table: how?`];
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await signIn(page, size, '/admin/catalog');
  await page.getByLabel('Name', { exact: true }).fill(company);
  await page.getByLabel('Sector').fill('Testing');
  await page.getByRole('button', { name: 'Add company' }).click();
  await expect(page.getByRole('status')).toHaveText(`Added ${company}.`);
  await check(page);
  await page.getByRole('button', { name: 'Topics' }).click();
  await expect(page.getByRole('heading', { name: 'Add a topic' })).toBeVisible();

  await page.goto('/admin/questions/new');
  await page.getByLabel('Company').fill(company);
  await page.getByLabel('Link to the post').fill('https://example.com/post');
  await page.getByLabel('Month asked').selectOption({ index: 2 });
  for (const body of [first, second]) {
    await page.getByRole('textbox', { name: 'Question' }).fill(body);
    await page.getByRole('button', { name: 'Add question' }).click();
    await expect(page.getByRole('status')).toHaveText('Added.');
    await expect(page.getByRole('textbox', { name: 'Question' })).toHaveValue('');
  }
  await check(page);

  await page.getByRole('link', { name: 'Questions', exact: true }).click();
  await page.getByRole('searchbox').fill(tag);
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('2 questions, newest first.')).toBeVisible();
  await check(page);
  await page.getByRole('link', { name: `Edit: ${second}` }).click();
  await page.getByLabel('Topic').selectOption({ label: 'Databases' });
  await page.getByLabel('Round', { exact: true }).selectOption('SYSTEM_DESIGN');
  await page.getByLabel('Backend engineer').check();
  await page.getByLabel('Software engineer (SDE)').check();
  await page.getByRole('button', { name: 'Save labels' }).click();
  await expect(page.getByRole('status').first()).toHaveText('Labels saved.');
  await page.getByLabel('Approach note').fill('word '.repeat(79));
  await expect(page.getByRole('button', { name: 'Save note' })).toBeDisabled();
  await page.getByLabel('Approach note').fill('word '.repeat(90));
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('status').first()).toHaveText('Approach note saved.');
  await page.getByLabel('Full answer').fill(`Use a **shard key** such as \`customer_id\`.\n\n\`\`\`sql\nSELECT 1; -- ${tag}\n\`\`\`\n\n<img src=x onerror=alert(1)>`);
  await page.getByText('Preview').click();
  await expect(page.getByRole('region', { name: 'SQL code' })).toContainText('SELECT 1;');
  await page.getByRole('button', { name: 'Save answer' }).click();
  await expect(page.getByRole('status').first()).toHaveText('Answer saved and marked as checked.');
  await check(page);

  const oldId = new URL(page.url()).searchParams.get('id')!;
  expect((await request.get(`/question/${oldId}`)).status()).toBe(200);
  await page.getByRole('radio', { name: first }).check();
  await page.getByLabel('I know a merge cannot be undone').check();
  await page.getByRole('button', { name: 'Merge', exact: true }).click();
  await expect(page).not.toHaveURL(new RegExp(oldId));
  await expect(page.getByText('2 reports')).toBeVisible();
  const newId = new URL(page.url()).searchParams.get('id')!;
  // The old public address leads to the question that was kept, with the note that moved.
  const old = await request.get(`/question/${oldId}`, { maxRedirects: 0 });
  expect(old.status()).toBe(308);
  expect(old.headers().location).toContain(`/question/${newId}`);
  await page.goto(`/question/${oldId}`);
  await expect(page).toHaveURL(new RegExp(newId));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(first);
  await expect(page.getByRole('link', { name: 'Edit or merge' })).toBeVisible();
  // The answer moved too. HTML in it is shown as text.
  await expect(page.getByRole('region', { name: 'SQL code' })).toContainText(tag);
  await expect(page.getByText('<img src=x onerror=alert(1)>')).toBeVisible();
  await expect(page.getByText('drafted with AI')).toHaveCount(0);
  // The roles moved with the merge, and both are shown.
  for (const role of ['Backend engineer', 'Software engineer (SDE)']) await expect(page.locator('dl').getByRole('link', { name: role })).toBeVisible();
  expect(errors).toEqual([]);
});

test('an admin blocks a person, sees the numbers and opens the API docs', async ({ page }, info) => {
  const size = info.project.name;
  // A person of its own, because other tests use the sender accounts.
  const name = `blk_${size}_${Date.now() % 1_000_000}`;
  expect((await page.request.post('http://localhost:4000/api/auth/register', { data: { email: `${name}@example.com`, handle: name, password: 'correct horse battery' } })).ok()).toBe(true);
  await signIn(page, size, '/admin/people');
  // The search is read before the block, and arrives after it. It must not undo what the page shows.
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await page.route(`**/api/admin/people?*q=${name}`, async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response }).catch(() => undefined);
  }, { times: 1 });
  await expect(page.getByRole('button', { name: `Block ${name}`, exact: true })).toBeVisible();
  const searched = page.waitForRequest((r) => r.url().includes(`q=${name}`));
  await page.getByRole('searchbox').fill(name);
  await page.getByRole('button', { name: 'Search' }).click();
  await searched;
  await page.getByRole('button', { name: `Block ${name}`, exact: true }).click();
  await expect(page.getByRole('status')).toHaveText(`${name} can no longer send debriefs.`);
  release();
  await expect(page.getByText('1 account, newest first.')).toBeVisible();
  await expect(page.getByText('blocked from debriefs')).toBeVisible();
  await check(page);
  await page.getByRole('button', { name: `Unblock ${name}` }).click();
  await expect(page.getByText('blocked from debriefs')).toHaveCount(0);

  await page.getByRole('link', { name: 'Numbers' }).click();
  await expect(page.getByRole('heading', { name: 'Debriefs by week' })).toBeVisible();
  await check(page);
  expect((await page.request.get('http://localhost:4000/api/docs/')).status()).toBe(404);
  await page.getByRole('button', { name: 'API documentation' }).click();
  await expect(page).toHaveURL(/localhost:4000\/api\/docs/);
  await expect(page.getByText('Interview Hub API').first()).toBeVisible();
});

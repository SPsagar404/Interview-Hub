import { expect, test } from '@playwright/test';
import { ownAddress } from './visitor';

test.beforeEach(({ context }) => ownAddress(context));

test('an admin hides a question, it is gone at once, and comes back', async ({ page, request }, info) => {
  const size = info.project.name;
  // A different company for each size, so the two runs do not touch the same question.
  const company = size === 'phone' ? 'zoho' : 'swiggy';
  const { items } = await (await request.get(`http://localhost:4000/api/questions?company=${company}&pageSize=50`)).json();
  const { id, body } = items.at(-1) as { id: string; body: string };
  const status = async (path: string) => (await request.get(path)).status();
  expect(await status(`/question/${id}`)).toBe(200);
  await page.goto(`/question/${id}`);
  await expect(page.getByRole('button', { name: 'Save question' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hide question' })).toHaveCount(0); // visitors never see it

  await page.goto(`/sign-in?next=/question/${id}`);
  await page.getByLabel('Email').fill(`admin_${size}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Hide question' }).click();
  await page.getByLabel('Why hide it?').fill('It names the interviewer.');
  await page.getByRole('button', { name: 'Hide it' }).click();
  await expect(page.getByText('Hidden from everyone.', { exact: true })).toBeVisible();

  await expect.poll(() => status(`/question/${id}`), { timeout: 15_000 }).toBe(404);
  // Every page is built again after a refresh, also the ones that do not come from the API.
  for (const path of ['/practice', '/practice/java-oop', '/topic/java']) expect(await status(path), path).toBe(200);
  expect(await status('/practice/nope')).toBe(404);
  // A copy being built during the hide may appear briefly. The API clears it seconds later.
  await expect.poll(async () => (await request.get(`/company/${company}`)).text(), { timeout: 15_000 }).not.toContain(id);

  await page.goto('/admin/hidden');
  const item = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: body }) });
  await expect(item).toContainText('Reason: It names the interviewer.');
  await expect(item.getByRole('list', { name: 'Round, month asked and verification' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await item.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText('Visible again.')).toBeVisible();
  await expect.poll(() => status(`/question/${id}`), { timeout: 15_000 }).toBe(200);
  await expect.poll(async () => (await request.get(`/company/${company}`)).text(), { timeout: 15_000 }).toContain(id);
});

test('search engine files and structured data', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: http://localhost:3000/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).not.toContain('<url>'); // sample data
  expect((await request.post('/api/revalidate')).status()).toBe(401);

  for (const [path, type] of [['/company/razorpay', 'CollectionPage'], ['/company/razorpay/backend-engineer', 'CollectionPage'], ['/role/backend-engineer', 'CollectionPage'], ['/topic/databases', 'CollectionPage']] as const) {
    const html = await (await request.get(path)).text();
    const data = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)![1]!);
    expect(data['@graph'].map((n: { '@type': string }) => n['@type'])).toEqual([type, 'BreadcrumbList']);
    expect(data['@graph'][0].url).toBe(`http://localhost:3000${path}`);
  }
});

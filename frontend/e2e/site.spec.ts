import { expect, test } from '@playwright/test';

const PAGES = ['/', '/companies', '/company/razorpay', '/company/razorpay/backend-engineer', '/roles', '/role/backend-engineer', '/role/software-engineer', '/topics', '/topic/databases', '/topic/java', '/topic/react', '/rounds', '/search?q=design', '/search?q=sde', '/contribute', '/how-we-verify'];

test('rule 5: thin and unknown pages are a real 404', async ({ request }) => {
  for (const path of ['/company/porter', '/company/nope', '/company/porter/backend-engineer', '/company/razorpay/nope', '/topic/security', '/role/nope', '/question/nope'])
    expect((await request.get(path)).status(), path).toBe(404);
});

test('rule 4: questions are in the HTML before any script runs', async ({ request }) => {
  const html = await (await request.get('/company/razorpay')).text();
  expect(html.match(/<h3/g)!.length).toBeGreaterThanOrEqual(15);
  expect(html).toContain('Verified');
  expect(html).toContain('rel="canonical" href="http://localhost:3000/company/razorpay"');
  expect(html).toMatch(/name="robots" content="noindex/); // sample data
});

for (const path of PAGES) {
  test(`${path} has one h1, no sideways scroll and big enough targets`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    expect((await page.goto(path))!.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    const { overflow, small } = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      // Links inside sentences and headings are exempt under WCAG 2.5.8.
      small: innerWidth > 700 ? [] : [...document.querySelectorAll<HTMLElement>('a, button, select')]
        .filter((e) => !e.closest('h3') && !e.closest('p')?.textContent?.trim().replace(e.textContent!.trim(), '') && e.getBoundingClientRect().height > 1 && e.getBoundingClientRect().height < 43.5 && e.tagName !== 'SELECT')
        .map((e) => e.textContent),
    }));
    expect(overflow).toBeLessThanOrEqual(0);
    expect(small).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('every question shows round, month and tier', async ({ page }) => {
  for (const path of ['/', '/company/razorpay', '/search?q=design']) {
    await page.goto(path);
    await expect(page.locator('h3').first()).toBeVisible();
    const n = await page.locator('h3').count();
    await expect(page.getByRole('list', { name: 'Round, month asked and verification' })).toHaveCount(n);
  }
});

test('home search leads to filtered results, and a question', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search', { exact: true }).fill('PhonePe');
  await page.getByLabel('Round', { exact: true }).selectOption('SYSTEM_DESIGN');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/search\?q=PhonePe&round=SYSTEM_DESIGN/);
  await expect(page.getByRole('status')).toContainText(/\d+ questions?, freshest first/);
  await expect(page.getByLabel('Round', { exact: true })).toHaveValue('SYSTEM_DESIGN');
  await page.locator('h3 a').first().click();
  await expect(page).toHaveURL(/\/question\//);
  await expect(page.getByRole('heading', { name: 'Approach' })).toBeVisible();
});

test('search says so when nothing matches', async ({ page }) => {
  await page.goto('/search?q=zzzznothing');
  await expect(page.getByText('Nothing matches that search.')).toBeVisible();
});

test('round filter works from the keyboard', async ({ page }) => {
  await page.goto('/company/razorpay');
  const all = await page.locator('h3').count();
  const button = page.getByRole('button', { name: /^System design/ });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('h3').count()).toBeLessThan(all);
});

test('people find a role by the name they use', async ({ page }) => {
  for (const [typed, role] of [['sde', 'Software engineer (SDE)'], ['data science', 'Data scientist'], ['ai engineer', 'AI engineer']] as const) {
    await page.goto('/');
    await page.getByRole('searchbox').fill(typed);
    await page.getByRole('button', { name: 'Search' }).click();
    const link = page.getByRole('link', { name: `All ${role} questions` });
    await expect(link).toBeVisible();
    await expect(page.getByRole('main').getByRole('list').filter({ has: page.locator('h3') }).first().getByRole('listitem').first()).toContainText(role);
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(role);
  }
});

test('a study topic has numbered questions with full answers in the HTML', async ({ page, request }) => {
  const html = await (await request.get('/topic/java')).text();
  expect(html).toContain('ConcurrentHashMap');
  expect(html.match(/<article/g)!.length).toBe(8);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Topics' }).click();
  await page.getByRole('link', { name: /^Java/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Java interview questions and answers');
  const index = page.getByRole('navigation', { name: 'Questions on this page' });
  await expect(index.getByRole('link')).toHaveCount(8);
  await index.getByRole('link', { name: /HashMap store/ }).click();
  const article = page.getByRole('article').filter({ hasText: 'How does a HashMap store' });
  await expect(article).toBeInViewport();
  await expect(article.getByRole('region', { name: 'Java code' })).toContainText('record BadKey');
  await expect(article.getByRole('list', { name: 'Round, month asked and verification' })).toBeVisible();
  await expect(article.getByText(/Asked at/)).toBeVisible();
  await expect(article.getByText('drafted with AI')).toBeVisible();
  await expect(article.locator('pre')).toHaveCSS('font-variant-ligatures', 'none');
  await expect(page.getByText('different questions')).toBeVisible();
});

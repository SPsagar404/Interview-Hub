import { expect, test } from '@playwright/test';

const PAGES = ['/', '/companies', '/company/razorpay', '/company/razorpay/backend-engineer', '/roles', '/role/backend-engineer', '/role/software-engineer', '/topics', '/topic/databases', '/topic/java', '/topic/react', '/rounds', '/practice', '/practice/java-oop', '/practice/java-comparisons', '/practice/java-quiz', '/practice/backend-basics', '/practice/system-design-blocks', '/practice/rag-llm', '/practice/system-design-payments', '/practice/system-design-large-apps', '/practice/microservices-kafka', '/practice/networking-devops', '/practice/nodejs-mongodb', '/practice/data-engineering', '/practice/testing', '/search?q=design', '/search?q=sde', '/contribute', '/how-we-verify'];

test('rule 5: thin and unknown pages are a real 404', async ({ request }) => {
  for (const path of ['/company/porter', '/company/nope', '/company/porter/backend-engineer', '/company/razorpay/nope', '/topic/security', '/practice/nope', '/role/nope', '/question/nope'])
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
    // Questions are headings in lists, and plain links in the index of topics.
    const questions = page.locator('h3:has(a[href^="/question/"]), a[href*="#q"]');
    await expect(questions.first()).toBeVisible();
    const n = await questions.count();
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
  expect(html.match(/<details[^>]* id="q/g)!.length).toBe(8);
  expect(html).toContain('drafted with AI');
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Topics' }).click();
  await page.getByRole('link', { name: 'Java interview questions', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Java interview questions and answers');
  const items = page.locator('details[id^=q]');
  // Every answer is open, to read straight through.
  await expect(page.locator('details[open]')).toHaveCount(8);

  const item = items.filter({ hasText: 'How does a HashMap store' });
  await expect(item.getByRole('region', { name: 'Java code' })).toContainText('record BadKey');
  await expect(item.getByRole('region', { name: 'Java code' })).toHaveCSS('font-variant-ligatures', 'none');
  await expect(item.getByRole('list', { name: 'Round, month asked and verification' })).toBeVisible();
  await expect(item.getByText('drafted with AI')).toBeVisible();

  await page.getByRole('button', { name: 'Close all' }).click();
  await expect(page.locator('details[open]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open all' }).click();
  await expect(page.locator('details[open]')).toHaveCount(8);

  await page.getByLabel('Find a question on this page').fill('hashmap BUCKET');
  await expect(page.locator('details[id^=q]:visible')).toHaveCount(1);
  await page.getByLabel('Find a question on this page').fill('nothing like this');
  await expect(page.getByText('No question here matches')).toBeVisible();
  await page.getByLabel('Find a question on this page').fill('');

  // The contents list reaches a closed question and opens it.
  await page.getByRole('button', { name: 'Close all' }).click();
  const jump = page.getByText('Jump to a question');
  if (await jump.isVisible()) await jump.click();
  await page.getByRole('navigation', { name: 'Questions on this page' }).getByRole('link').nth(5).click();
  await expect(items.nth(5)).toHaveAttribute('open');
  await expect(items.nth(5).locator('summary')).toBeInViewport();

  // The index on the home page leads to the same question.
  await page.goto('/');
  const link = page.locator('a[href^="/topic/java#q"]').first();
  const question = await link.innerText();
  await link.click();
  await expect(page.locator('details[id^=q]').filter({ hasText: question }).locator('summary')).toBeInViewport();

  await page.goto('/topic/java#q5');
  await expect(items.nth(4)).toHaveAttribute('open');
  await expect(items.nth(4).locator('summary')).toBeInViewport();
  await page.getByRole('navigation', { name: 'Study topics' }).getByRole('link', { name: /^SQL/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SQL interview questions and answers');
});

test('code can be copied exactly as written', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/topic/java#q1');
  const code = await page.locator('#q1 pre').first().innerText();
  await page.locator('#q1').getByRole('button', { name: 'Copy code' }).first().click();
  await expect(page.locator('#q1').getByRole('button', { name: 'Copied' })).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '').trim()).toBe(code.trim());
});

test('practice pages are study material, with programs, tables and a quiz', async ({ page, request }) => {
  const html = await (await request.get('/practice/java-programs')).text();
  expect(html).toContain('twoSum');
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Practice' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Practice');
  await page.getByRole('navigation', { name: 'Practice topics' }).getByRole('link', { name: 'SQL' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'SQL', exact: true })).toBeInViewport();
  await page.getByRole('link', { name: 'Java comparisons side by side' }).first().click();
  await expect(page.getByRole('row', { name: /Safe to share between threads No Yes, with one lock/ })).toBeVisible();
  await expect(page.getByText('not questions reported from interviews')).toBeVisible();
  // Nothing here may look like a report.
  await expect(page.getByRole('list', { name: 'Round, month asked and verification' })).toHaveCount(0);
  await expect(page.getByText(/Asked at/)).toHaveCount(0);

  await page.goto('/practice/java-quiz');
  const first = page.locator('#p1');
  await expect(first.getByText('Java works from left to right')).toBeHidden();
  await first.getByRole('button', { name: '12345' }).click();
  await expect(first.getByRole('status')).toHaveText('Not quite.');
  await expect(first.getByText('Java works from left to right')).toBeVisible();
  await first.getByRole('button', { name: '3345' }).click();
  await expect(first.getByRole('status')).toHaveText('Correct.');
  const second = page.locator('#p2');
  await second.getByText('Show the answer').click();
  await expect(second.getByText('Java reuses')).toBeVisible();
});

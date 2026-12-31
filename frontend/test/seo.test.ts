import { beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { POST } from '@/app/api/revalidate/route';
import { pageGraph, toScript } from '@/lib/structured-data';

const api = vi.hoisted(() => ({ getStats: vi.fn(), getSitemap: vi.fn() }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => api);
vi.mock('next/cache', () => ({ revalidatePath }));
beforeEach(() => {
  vi.stubEnv('SITE_URL', 'https://hub.example');
  vi.stubEnv('INTERNAL_API_KEY', 'a-long-shared-key-for-tests');
  revalidatePath.mockClear();
});

describe('structured data', () => {
  it('cannot be broken out of by a question', () => {
    const name = '</script><script>alert(1)</script> What does <T> mean?';
    const out = toScript(pageGraph({ type: 'WebPage', path: '/question/a', name, crumbs: [] }));
    expect(out).not.toContain('<');
    expect(JSON.parse(out)['@graph'][0].name).toBe(name);
  });
  it('numbers the breadcrumb and uses full addresses', () => {
    const [page, crumbs] = pageGraph({ type: 'CollectionPage', path: '/company/zoho', name: 'Zoho', crumbs: [{ href: '/companies', label: 'Companies' }] }, 'https://hub.example')['@graph'];
    expect(page).toMatchObject({ '@type': 'CollectionPage', url: 'https://hub.example/company/zoho' });
    expect(crumbs!.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Companies', item: 'https://hub.example/companies' },
      { '@type': 'ListItem', position: 2, name: 'Zoho', item: 'https://hub.example/company/zoho' },
    ]);
  });
});

describe('sitemap and robots', () => {
  const pages = [{ path: '/question/1', lastModified: '2026-12-01T00:00:00.000Z' }, { path: '/company/zoho', lastModified: null }];
  it('offers nothing while sample data is present', async () => {
    api.getStats.mockResolvedValue({ sampleData: true });
    api.getSitemap.mockResolvedValue(pages);
    expect(await sitemap()).toEqual([]);
  });
  it('lists real pages with full addresses, questions last', async () => {
    api.getStats.mockResolvedValue({ sampleData: false });
    api.getSitemap.mockResolvedValue(pages);
    const all = await sitemap();
    expect(all[0]!.url).toBe('https://hub.example/');
    expect(all.slice(-2)).toEqual([{ url: 'https://hub.example/company/zoho' }, { url: 'https://hub.example/question/1', lastModified: '2026-12-01T00:00:00.000Z' }]);
    expect(all.some((e) => /\/(me|admin|sign-in|search)/.test(e.url))).toBe(false);
  });
  it('points crawlers at it', () => {
    expect(robots().sitemap).toBe('https://hub.example/sitemap.xml');
  });
});

describe('refreshing cached pages', () => {
  const ask = (key?: string) => POST(new Request('https://hub.example/api/revalidate', { method: 'POST', headers: key ? { 'x-internal-key': key } : {} })).status;
  it('needs the shared key', () => {
    expect([ask(), ask('wrong'), ask('a-long-shared-key-for-testX')]).toEqual([401, 401, 401]);
    vi.stubEnv('INTERNAL_API_KEY', '');
    expect(ask()).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
    vi.stubEnv('INTERNAL_API_KEY', 'a-long-shared-key-for-tests');
    expect(ask('a-long-shared-key-for-tests')).toBe(204);
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });
});

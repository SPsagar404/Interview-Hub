import { afterEach, describe, expect, it, vi } from 'vitest';

const rewrites = async (site: string, browserApi: string) => {
  vi.resetModules();
  vi.stubEnv('SITE_URL', site);
  vi.stubEnv('NEXT_PUBLIC_API_URL', browserApi);
  vi.stubEnv('API_URL', 'https://api.example/api');
  return (await import('../next.config')).default.rewrites!();
};

describe('passing API calls through the website', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('happens when the browser is told to use this site', async () =>
    expect(await rewrites('https://hub.example', 'https://hub.example/api')).toEqual([{ source: '/api/:path*', destination: 'https://api.example/api/:path*' }]));
  it('stays off when the API has its own address', async () =>
    expect(await rewrites('http://localhost:3000', 'http://localhost:4000/api')).toEqual([]));
});

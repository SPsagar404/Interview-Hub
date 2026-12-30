import { afterEach, describe, expect, it, vi } from 'vitest';
import { SiteService } from '../src/common/site.service';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('website refresh', () => {
  it('asks at once and again later, so a page built during the change does not stay', async () => {
    vi.useFakeTimers();
    vi.stubEnv('INTERNAL_API_KEY', 'test-internal-key-0123456789');
    vi.stubEnv('JWT_SECRET', 'test-secret-test-secret-test-secret');
    const send = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', send);
    expect(await new SiteService().refresh()).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(send).toHaveBeenCalledTimes(3);
  });
});

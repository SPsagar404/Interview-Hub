import { Injectable, Logger } from '@nestjs/common';
import { loadConfig } from './config';

/** A page being built during a change is stored afterwards with the old content, and looks new. These clear it. */
const AGAIN_MS = [2_000, 10_000];

/** Tells the website that its cached pages are out of date. Without this a change takes up to an hour to show. */
@Injectable()
export class SiteService {
  private readonly log = new Logger(SiteService.name);

  /** Never throws: the change is already saved, and the pages will catch up by themselves. */
  async refresh(): Promise<boolean> {
    for (const ms of AGAIN_MS) setTimeout(() => void this.send(), ms).unref();
    return this.send();
  }

  private async send(): Promise<boolean> {
    const { internalKey, webOrigins } = loadConfig();
    if (!internalKey) return false;
    try {
      const res = await fetch(`${webOrigins[0]}/api/revalidate`, {
        method: 'POST', headers: { 'x-internal-key': internalKey }, signal: AbortSignal.timeout(5000), redirect: 'error',
      });
      if (!res.ok) throw new Error(`answered ${res.status}`);
      return true;
    } catch (error) {
      this.log.warn(`The website could not be refreshed: ${(error as Error).message}. Pages update within an hour.`);
      return false;
    }
  }
}

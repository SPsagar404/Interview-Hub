import type { BrowserContext } from '@playwright/test';

const part = () => 1 + Math.floor(Math.random() * 250);

/** Gives a browser its own address, as real visitors have. Sign-ins are limited to 10 a minute for each one. */
export const ownAddress = (context: BrowserContext) => context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${part()}.${part()}.${part()}` });

export interface Config {
  port: number;
  webOrigins: string[];
  trustProxy: number;
  rateLimit: number;
  internalKey: string | null;
}

function integer(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a whole number, got "${raw}"`);
  return value;
}

export function loadConfig(): Config {
  const internalKey = process.env.INTERNAL_API_KEY || null;
  if (internalKey && internalKey.length < 24) throw new Error('INTERNAL_API_KEY must be at least 24 characters.');
  return {
    port: integer('PORT', 4000),
    webOrigins: (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((s) => s.trim()),
    trustProxy: integer('TRUST_PROXY', 0),
    rateLimit: integer('RATE_LIMIT_PER_MINUTE', 120),
    internalKey,
  };
}

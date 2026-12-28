export interface Config {
  port: number;
  webOrigins: string[];
  trustProxy: number;
  rateLimit: number;
  internalKey: string | null;
  jwtSecret: string;
  /** Public address of this API, for the Google redirect. */
  apiUrl: string;
  secureCookies: boolean;
  google: { clientId: string; clientSecret: string } | null;
  smtpUrl: string | null;
  mailFrom: string;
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
  const jwtSecret = process.env.JWT_SECRET ?? '';
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
  const smtpUrl = process.env.SMTP_URL || null;
  if (!smtpUrl && process.env.NODE_ENV === 'production') throw new Error('SMTP_URL is required in production.');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (Boolean(clientId) !== Boolean(clientSecret)) throw new Error('Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither.');
  const apiUrl = (process.env.API_PUBLIC_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
  return {
    jwtSecret, smtpUrl, apiUrl,
    secureCookies: apiUrl.startsWith('https:'),
    google: clientId && clientSecret ? { clientId, clientSecret } : null,
    mailFrom: process.env.MAIL_FROM ?? 'Interview Hub <no-reply@localhost>',
    port: integer('PORT', 4000),
    webOrigins: (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((s) => s.trim()),
    trustProxy: integer('TRUST_PROXY', 0),
    rateLimit: integer('RATE_LIMIT_PER_MINUTE', 120),
    internalKey,
  };
}

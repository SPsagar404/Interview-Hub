const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Throws unless the URL points at this machine. Guards the seed and every destructive command. */
export function assertLocalDatabase(url: string | undefined, nodeEnv = process.env.NODE_ENV): void {
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env.');
  if (nodeEnv === 'production') throw new Error('Refusing to run: NODE_ENV is production.');
  const { hostname, searchParams } = new URL(url);
  // A ?host= parameter overrides the hostname in the URL.
  const host = searchParams.get('host') ?? hostname;
  if (!LOCAL_HOSTS.has(host)) throw new Error(`Refusing to run: ${host} is not a local database.`);
}

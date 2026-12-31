import type { NextConfig } from 'next';

/**
 * When the browser's API address is on this site, pass /api calls on to the API. Browsers then see one site,
 * so the sign-in cookie works on hosts that give the website and the API unrelated addresses.
 * This site's own /api routes are matched first.
 */
const { SITE_URL, NEXT_PUBLIC_API_URL, API_URL } = process.env;
const passOn = Boolean(SITE_URL && API_URL) && NEXT_PUBLIC_API_URL === `${SITE_URL}/api`;

const config: NextConfig = {
  rewrites: async () => (passOn ? [{ source: '/api/:path*', destination: `${API_URL}/:path*` }] : []),
  poweredByHeader: false,
  // Titles and robots tags always go in <head>. Sent late, they could clash with React starting on a page being rebuilt.
  htmlLimitedBots: /.*/,
  eslint: { ignoreDuringBuilds: true }, // `pnpm lint` covers it
  outputFileTracingRoot: __dirname,
  outputFileTracingIncludes: { '/*': ['./content/**/*'] }, // read again when a page is rebuilt
};
export default config;

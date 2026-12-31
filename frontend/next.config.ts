import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Titles and robots tags always go in <head>. Sent late, they could clash with React starting on a page being rebuilt.
  htmlLimitedBots: /.*/,
  eslint: { ignoreDuringBuilds: true }, // `pnpm lint` covers it
  outputFileTracingRoot: __dirname,
  outputFileTracingIncludes: { '/*': ['./content/**/*'] }, // read again when a page is rebuilt
};
export default config;

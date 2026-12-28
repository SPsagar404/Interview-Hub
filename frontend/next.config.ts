import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true }, // `pnpm lint` covers it
  outputFileTracingRoot: __dirname,
};
export default config;

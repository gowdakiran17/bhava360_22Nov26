import { readFileSync } from 'node:fs';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

export default phase => ({
  ...(phase === PHASE_DEVELOPMENT_SERVER && process.env.APP_ENV === 'test' ? { distDir: '.next-screens' } : {}),
  experimental: { cpus: 2 },
  serverExternalPackages: ['@fusionstrings/swisseph-wasi'],
  webpack(config) {
    // The synthetic car gallery runs the same server-side ephemeris as the API.
    config.module.rules.push({
      test: /packages[\\/](?:engine-[^/]+|interpretation|ephemeris-swiss)[\\/]src[\\/].*\.ts$/,
      parser: { url: false, createRequire: false },
    });
    return config;
  },
  transpilePackages: [
    '@bhava360/i18n',
    '@bhava360/ui',
    '@bhava360/interpretation',
  ],
  devIndicators: false,
  outputFileTracingIncludes: {
    '/offline-assets': ['./offline-assets.generated.json'],
  },
  env: {
    BHAVA_THEME_CSS: readFileSync(
      new URL('../../packages/ui/src/tokens.css', import.meta.url),
      'utf8',
    ),
  },
});

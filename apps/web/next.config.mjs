import { readFileSync } from 'node:fs';
export default {
  experimental: { cpus: 2 },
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
};

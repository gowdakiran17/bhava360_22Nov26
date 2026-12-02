export default {
  experimental: { cpus: 2 },
  serverExternalPackages: ['@fusionstrings/swisseph-wasi'],
  webpack(config) {
    // These server modules read local KB exports and WASM relative to their source URLs.
    config.module.rules.push({
      test: /packages[\\/](?:engine-[^/]+|interpretation|ephemeris-swiss)[\\/]src[\\/].*\.ts$/,
      parser: { url: false, createRequire: false },
    });
    return config;
  },
};

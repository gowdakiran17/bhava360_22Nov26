import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['tests/period/*.verify.ts'] },
});

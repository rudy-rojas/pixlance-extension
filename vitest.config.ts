import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    __TARGET__: JSON.stringify('chromium'),
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
  },
});
